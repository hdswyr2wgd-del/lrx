#!/usr/bin/env python3
"""检查公开内容包的边界、引用、注音、音频时长与时间标记。"""

from __future__ import annotations

import argparse
import json
import math
import os
import re
import shutil
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path, PurePosixPath
from typing import Any


ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DOCS = ROOT / "docs"
POEM_ORDER = [
    ("yong-e", "咏鹅"),
    ("jing-ye-si", "静夜思"),
    ("chun-xiao", "春晓"),
    ("min-nong-2", "悯农（其二）"),
    ("hua", "画"),
    ("xiao-chi", "小池"),
    ("cun-ju", "村居"),
    ("jiang-nan", "江南"),
    ("chi-shang", "池上"),
    ("suo-jian", "所见"),
]
SECTION_KINDS = ["meaning", "feeling", "interaction"]
SECTION_NAMES = {"meaning": "意思", "feeling": "感受", "interaction": "小互动"}
HAN_RE = re.compile(r"[\u3400-\u4dbf\u4e00-\u9fff]")
PINYIN_RE = re.compile(r"^[a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüńňǹḿ]+$")
TONE_RE = re.compile(r"[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜńňǹḿ]")
NEUTRALS = {"a", "ba", "de", "le", "ma", "me", "men", "na", "ne", "tou", "ya", "zi", "zhe"}


@dataclass(frozen=True)
class Violation:
    """一条可定位到文件与字段的校验失败。"""

    file: str
    field: str
    message: str

    def __str__(self) -> str:
        separator = "" if not self.field else f" {self.field}"
        return f"{self.file}{separator}: {self.message}"


class Collector:
    def __init__(self, root: Path) -> None:
        self.root = root
        self.items: list[Violation] = []

    def add(self, file: Path | str, field: str, message: str) -> None:
        if isinstance(file, Path):
            try:
                file = file.resolve().relative_to(self.root.resolve()).as_posix()
            except ValueError:
                file = file.name
        self.items.append(Violation(str(file), field, message))


def _is_text(value: Any) -> bool:
    return isinstance(value, str) and bool(value.strip())


def _safe_relative(
    collector: Collector,
    *,
    declared_at: Path,
    value: Any,
    field: str,
    base: Path,
    boundary: Path,
    suffix: str,
) -> Path | None:
    """解析站内相对路径，拒绝绝对路径、上跳与越出内容边界。"""
    if not isinstance(value, str) or not value.strip():
        collector.add(declared_at, field, "应为非空站内相对路径")
        return None
    pure = PurePosixPath(value)
    if (
        "\\" in value
        or pure.is_absolute()
        or re.match(r"^[A-Za-z]:", value)
        or "?" in value
        or "#" in value
        or any(part in {"", ".", ".."} for part in pure.parts)
    ):
        collector.add(declared_at, field, f"路径“{value}”不是受限的站内相对路径")
        return None
    if pure.suffix.lower() != suffix:
        collector.add(declared_at, field, f"文件“{value}”应使用 {suffix} 扩展名")
        return None
    candidate = (base / Path(*pure.parts)).resolve()
    try:
        candidate.relative_to(boundary.resolve())
    except ValueError:
        collector.add(declared_at, field, f"路径“{value}”越出了允许的内容目录")
        return None
    if not candidate.is_file():
        collector.add(declared_at, field, f"缺少文件“{value}”")
        return None
    return candidate


def find_ffprobe() -> str | None:
    candidates = [
        os.environ.get("FFPROBE_BIN"),
        shutil.which("ffprobe"),
        str(ROOT / "node_modules" / "@ffprobe-installer" / "win32-x64" / "ffprobe.exe"),
        str(ROOT / ".local" / "tools" / "node_modules" / "@ffprobe-installer" / "win32-x64" / "ffprobe.exe"),
    ]
    for candidate in candidates:
        if candidate and Path(candidate).is_file():
            return candidate
    return None


def probe_duration_ms(ffprobe: str, audio: Path) -> float | None:
    try:
        result = subprocess.run(
            [
                ffprobe,
                "-v",
                "error",
                "-show_entries",
                "format=duration",
                "-of",
                "default=noprint_wrappers=1:nokey=1",
                str(audio),
            ],
            check=False,
            capture_output=True,
            text=True,
            encoding="utf-8",
            timeout=20,
        )
    except (OSError, subprocess.TimeoutExpired):
        return None
    if result.returncode != 0:
        return None
    try:
        seconds = float(result.stdout.strip().splitlines()[0])
    except (ValueError, IndexError):
        return None
    return seconds * 1000 if math.isfinite(seconds) and seconds > 0 else None


def _check_pinyin(
    collector: Collector, declared_at: Path, field: str, text: str, pinyin: Any
) -> None:
    if not isinstance(pinyin, list) or not all(isinstance(x, str) for x in pinyin):
        collector.add(declared_at, field, "应为带调音节字符串数组")
        return
    han = HAN_RE.findall(text)
    if len(han) != len(pinyin):
        collector.add(
            declared_at,
            field,
            f"有 {len(pinyin)} 个音节，但正文有 {len(han)} 个汉字，必须逐字对应",
        )
    for index, syllable in enumerate(pinyin):
        location = f"{field}[{index}]"
        if not PINYIN_RE.fullmatch(syllable):
            collector.add(declared_at, location, f"“{syllable}”不是有效的带调拼音音节")
        elif not TONE_RE.search(syllable) and syllable not in NEUTRALS:
            collector.add(declared_at, location, f"“{syllable}”缺少声调符号（轻声须为核准的轻声）")


def _check_cues(
    collector: Collector,
    declared_at: Path,
    field: str,
    cues: Any,
    expected_refs: list[str],
    duration_ms: float | None,
    ref_label: str,
) -> None:
    if not isinstance(cues, list):
        collector.add(declared_at, field, "应为时间标记数组")
        return
    previous_end = 0
    actual_refs: list[str] = []
    for index, cue in enumerate(cues):
        location = f"{field}[{index}]"
        if not isinstance(cue, dict):
            collector.add(declared_at, location, "应为对象")
            continue
        ref = cue.get("ref")
        if isinstance(ref, str):
            actual_refs.append(ref)
        else:
            collector.add(declared_at, f"{location}.ref", "应为文本")
        start = cue.get("startMs")
        end = cue.get("endMs")
        if type(start) is not int or type(end) is not int:
            collector.add(declared_at, location, "startMs、endMs 必须是整数毫秒")
            continue
        if start < 0:
            collector.add(declared_at, f"{location}.startMs", "不得小于 0")
        if start >= end:
            collector.add(declared_at, location, f"起点 {start} 必须小于终点 {end}")
        if start < previous_end:
            collector.add(
                declared_at,
                f"{location}.startMs",
                f"起点 {start} 与上一段终点 {previous_end} 重叠或错序",
            )
        previous_end = max(previous_end, end)
        if duration_ms is None:
            continue
        if end > duration_ms + 0.5:
            collector.add(
                declared_at,
                f"{location}.endMs",
                f"终点 {end} 超过成品时长 {duration_ms:.1f} 毫秒",
            )
        if start > duration_ms + 0.5:
            collector.add(
                declared_at,
                f"{location}.startMs",
                f"起点 {start} 超过成品时长 {duration_ms:.1f} 毫秒",
            )
    if actual_refs != expected_refs:
        missing = [ref for ref in expected_refs if ref not in actual_refs]
        extra = [ref for ref in actual_refs if ref not in expected_refs]
        duplicates = sorted({ref for ref in actual_refs if actual_refs.count(ref) > 1})
        details = []
        if missing:
            details.append(f"缺少 {', '.join(missing)}")
        if extra:
            details.append(f"多出或无效 {', '.join(extra)}")
        if duplicates:
            details.append(f"重复 {', '.join(duplicates)}")
        if not details:
            details.append("顺序与正文不一致")
        collector.add(
            declared_at,
            f"{field}[].ref",
            f"应依次覆盖全部{ref_label}（{' → '.join(expected_refs)}）：" + "；".join(details),
        )


def validate_content(
    docs_root: Path | str = DEFAULT_DOCS,
    mode: str = "sample",
    *,
    ffprobe_bin: str | None = None,
) -> list[Violation]:
    """返回所有问题；空列表表示内容包通过。"""
    docs = Path(docs_root).resolve()
    content_root = docs / "content"
    catalog_path = content_root / "catalog.json"
    collector = Collector(docs.parent)

    def public(path: Path) -> str:
        try:
            return f"docs/{path.resolve().relative_to(docs).as_posix()}"
        except ValueError:
            return str(path)

    catalog_file = public(catalog_path)
    if not catalog_path.is_file():
        collector.add(catalog_file, "", "缺少诗单文件")
        return collector.items
    try:
        catalog = json.loads(catalog_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        collector.add(catalog_file, "", f"无法读取有效 JSON：{exc}")
        return collector.items
    if not isinstance(catalog, dict) or not isinstance(catalog.get("poems"), list):
        collector.add(catalog_file, "poems", "应为诗单项数组")
        return collector.items
    items = catalog["poems"]
    if not items:
        collector.add(catalog_file, "poems", "诗单为空")
        return collector.items

    expected = [POEM_ORDER[0]] if mode == "sample" else POEM_ORDER
    expected_ids = [entry[0] for entry in expected]
    expected_titles = dict(expected)
    ids: list[str] = []
    for index, item in enumerate(items):
        location = f"poems[{index}]"
        if not isinstance(item, dict):
            collector.add(catalog_file, location, "应为对象")
            continue
        poem_id = item.get("id")
        title = item.get("title")
        if not isinstance(poem_id, str) or not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", poem_id):
            collector.add(catalog_file, f"{location}.id", "应为小写字母、数字与连字符组成的稳定标识")
        else:
            ids.append(poem_id)
        if not _is_text(title):
            collector.add(catalog_file, f"{location}.title", "应为非空文本")
        elif isinstance(poem_id, str) and poem_id in expected_titles and title != expected_titles[poem_id]:
            collector.add(
                catalog_file,
                f"{location}.title",
                f"《{expected_titles[poem_id]}》的题名应为“{expected_titles[poem_id]}”，实际为“{title}”",
            )

        cover = _safe_relative(
            collector,
            declared_at=catalog_path,
            value=item.get("cover"),
            field=f"{location}.cover",
            base=content_root,
            boundary=content_root,
            suffix=".webp",
        )
        detail = _safe_relative(
            collector,
            declared_at=catalog_path,
            value=item.get("detail"),
            field=f"{location}.detail",
            base=content_root,
            boundary=content_root,
            suffix=".json",
        )
        if not isinstance(poem_id, str) or detail is None:
            continue
        _validate_poem(
            collector,
            docs=docs,
            content_root=content_root,
            catalog_file=catalog_file,
            catalog_index=index,
            catalog_item=item,
            detail=detail,
            ffprobe_bin=ffprobe_bin,
        )

    duplicates = sorted({poem_id for poem_id in ids if ids.count(poem_id) > 1})
    if duplicates:
        collector.add(catalog_file, "poems[].id", f"诗单标识重复：{', '.join(duplicates)}")
    if ids != expected_ids:
        if mode == "sample":
            collector.add(catalog_file, "poems", "样本模式必须且只能收录《咏鹅》（yong-e）")
        else:
            missing = [poem_id for poem_id in expected_ids if poem_id not in ids]
            extra = [poem_id for poem_id in ids if poem_id not in expected_ids]
            if missing or extra:
                detail = []
                if missing:
                    detail.append("缺少 " + ", ".join(missing))
                if extra:
                    detail.append("多出 " + ", ".join(extra))
                collector.add(catalog_file, "poems[].id", "；".join(detail))
            else:
                collector.add(
                    catalog_file,
                    "poems[].id",
                    "顺序应为 " + " → ".join(expected_ids),
                )
    return collector.items


def _validate_poem(
    collector: Collector,
    *,
    docs: Path,
    content_root: Path,
    catalog_file: str,
    catalog_index: int,
    catalog_item: dict[str, Any],
    detail: Path,
    ffprobe_bin: str | None,
) -> None:
    try:
        poem_file = "docs/" + detail.relative_to(docs).as_posix()
    except ValueError:
        poem_file = detail.name
    try:
        poem = json.loads(detail.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        collector.add(poem_file, "", f"无法读取有效 JSON：{exc}")
        return
    if not isinstance(poem, dict):
        collector.add(poem_file, "", "单诗文件顶层应为对象")
        return
    for key in ("id", "title", "version", "dynasty", "attribution", "image", "alt"):
        if key not in poem:
            collector.add(poem_file, key, "缺少必填字段")
        elif key == "dynasty":
            if not isinstance(poem[key], str):
                collector.add(poem_file, key, "应为文本（无依据时可为空串）")
        elif not _is_text(poem[key]):
            collector.add(poem_file, key, "应为非空文本")
    for key in ("id", "title"):
        if isinstance(poem.get(key), str) and poem[key] != catalog_item.get(key):
            collector.add(poem_file, key, f"必须与诗单项一致（诗单为“{catalog_item.get(key)}”）")
    if not _is_text(poem.get("attribution")):
        collector.add(poem_file, "attribution", "署名须有作者或可核对的来源")

    poem_dir = detail.parent
    _safe_relative(
        collector,
        declared_at=detail,
        value=poem.get("image"),
        field="image",
        base=poem_dir,
        boundary=poem_dir,
        suffix=".webp",
    )

    lines = poem.get("lines")
    line_ids: list[str] = []
    referenced_audio: set[Path] = set()
    if not isinstance(lines, list) or not lines:
        collector.add(poem_file, "lines", "应为非空短句数组")
        lines = []
    for index, line in enumerate(lines):
        location = f"lines[{index}]"
        if not isinstance(line, dict):
            collector.add(poem_file, location, "应为对象")
            continue
        line_id = line.get("id")
        if not _is_text(line_id):
            collector.add(poem_file, f"{location}.id", "应为非空文本")
        elif line_id in line_ids:
            collector.add(poem_file, f"{location}.id", f"短句标识“{line_id}”重复")
        else:
            line_ids.append(line_id)
        text = line.get("text")
        if not _is_text(text):
            collector.add(poem_file, f"{location}.text", "应为非空文本")
            text = ""
        _check_pinyin(collector, detail, f"{location}.pinyin", text, line.get("pinyin"))
        audio = _safe_relative(
            collector,
            declared_at=detail,
            value=line.get("audio"),
            field=f"{location}.audio",
            base=poem_dir,
            boundary=poem_dir,
            suffix=".mp3",
        )
        if audio is not None:
            referenced_audio.add(audio)

    sections = poem.get("sections")
    section_texts: dict[str, str] = {}
    if not isinstance(sections, list):
        collector.add(poem_file, "sections", "应为讲解段数组")
        sections = []
    if len(sections) != len(SECTION_KINDS):
        collector.add(poem_file, "sections", "必须恰好包含意思、感受和小互动三段，不得缺失或重复")
    for index, section in enumerate(sections):
        location = f"sections[{index}]"
        expected_kind = SECTION_KINDS[index] if index < len(SECTION_KINDS) else None
        if not isinstance(section, dict):
            collector.add(poem_file, location, "应为对象")
            continue
        kind = section.get("kind")
        if expected_kind is None:
            collector.add(poem_file, location, "超出三段讲解范围，不得添加第四段")
        if expected_kind and kind != expected_kind:
            collector.add(
                poem_file,
                f"{location}.kind",
                f"第 {index + 1} 段应为 {expected_kind}（{SECTION_NAMES[expected_kind]}），实际为“{kind}”",
            )
        if kind not in SECTION_KINDS:
            collector.add(poem_file, f"{location}.kind", f"不是允许的讲解类型“{kind}”")
        elif kind in section_texts:
            collector.add(poem_file, f"{location}.kind", f"讲解段“{kind}”重复")
        text = section.get("text")
        if not _is_text(text):
            collector.add(poem_file, f"{location}.text", "应为非空朗读稿")
            text = ""
        elif kind in SECTION_KINDS:
            section_texts[kind] = text
        audio = _safe_relative(
            collector,
            declared_at=detail,
            value=section.get("audio"),
            field=f"{location}.audio",
            base=poem_dir,
            boundary=poem_dir,
            suffix=".mp3",
        )
        if audio is not None:
            referenced_audio.add(audio)

    if ffprobe_bin is None:
        ffprobe_bin = find_ffprobe()
    for track_name, expected_refs, ref_label in (
        ("reading", line_ids, "短句"),
        ("explanation", SECTION_KINDS, "讲解段"),
    ):
        track = poem.get(track_name)
        if not isinstance(track, dict):
            collector.add(poem_file, track_name, "应为含 src 与 cues 的整轨对象")
            continue
        audio = _safe_relative(
            collector,
            declared_at=detail,
            value=track.get("src"),
            field=f"{track_name}.src",
            base=poem_dir,
            boundary=poem_dir,
            suffix=".mp3",
        )
        duration_ms: float | None = None
        if audio is not None:
            referenced_audio.add(audio)
            if ffprobe_bin is None:
                collector.add(poem_file, f"{track_name}.src", "找不到 ffprobe，无法核对成品时长")
            else:
                duration_ms = probe_duration_ms(ffprobe_bin, audio)
                if duration_ms is None:
                    collector.add(poem_file, f"{track_name}.src", "不是可解码的音频，无法取得成品时长")
        _check_cues(
            collector,
            detail,
            f"{track_name}.cues",
            track.get("cues"),
            expected_refs,
            duration_ms,
            ref_label,
        )

    for audio in sorted(referenced_audio):
        if ffprobe_bin is None:
            collector.add(poem_file, "", "找不到 ffprobe，无法核对音频文件")
            break
        duration = probe_duration_ms(ffprobe_bin, audio)
        if duration is None:
            relative = "docs/" + audio.relative_to(docs).as_posix()
            collector.add(relative, "", "不是可解码的音频文件")

    audio_dir = poem_dir / "audio"
    if audio_dir.is_dir():
        extras = sorted(
            "docs/" + item.relative_to(docs).as_posix()
            for item in audio_dir.rglob("*.mp3")
            if item.resolve() not in referenced_audio
        )
        if extras:
            collector.add(poem_file, "audio", "存在未被引用的音频：" + ", ".join(extras))


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--mode", choices=["sample", "release"], default=os.environ.get("POEM_TEST_MODE", "sample"))
    parser.add_argument("--docs", type=Path, default=DEFAULT_DOCS, help="docs 目录（默认项目内 docs）")
    args = parser.parse_args(argv)
    findings = validate_content(args.docs, args.mode)
    if findings:
        print(f"内容校验失败：共 {len(findings)} 项", file=sys.stderr)
        for finding in findings:
            print(f"- {finding}", file=sys.stderr)
        return 1
    print(f"内容校验通过：{args.mode} 模式，{sum(1 for _ in (args.docs / 'content').glob('*/v*/poem.json'))} 首")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
