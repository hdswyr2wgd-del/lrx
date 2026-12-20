from __future__ import annotations

import copy
import json
import sys
from pathlib import Path
from typing import Any, Callable

import pytest

TESTS_DIR = Path(__file__).resolve().parent
if str(TESTS_DIR) not in sys.path:
    sys.path.insert(0, str(TESTS_DIR))

import check_content  # noqa: E402


def sample_poem() -> dict[str, Any]:
    return {
        "id": "yong-e",
        "title": "咏鹅",
        "version": "1",
        "dynasty": "唐",
        "attribution": "骆宾王",
        "image": "images/scene.webp",
        "alt": "一只大白鹅在清清的池水里唱歌。",
        "lines": [
            {"id": "line-1", "text": "鹅，鹅，鹅，", "pinyin": ["é", "é", "é"], "audio": "audio/line-1.mp3"},
            {
                "id": "line-2",
                "text": "曲项向天歌。",
                "pinyin": ["qū", "xiàng", "xiàng", "tiān", "gē"],
                "audio": "audio/line-2.mp3",
            },
            {
                "id": "line-3",
                "text": "白毛浮绿水，",
                "pinyin": ["bái", "máo", "fú", "lǜ", "shuǐ"],
                "audio": "audio/line-3.mp3",
            },
            {
                "id": "line-4",
                "text": "红掌拨清波。",
                "pinyin": ["hóng", "zhǎng", "bō", "qīng", "bō"],
                "audio": "audio/line-4.mp3",
            },
        ],
        "sections": [
            {"kind": "meaning", "text": "第一段是意思。", "audio": "audio/meaning.mp3"},
            {"kind": "feeling", "text": "第二段是感受。", "audio": "audio/feeling.mp3"},
            {"kind": "interaction", "text": "第三段是互动。", "audio": "audio/interaction.mp3"},
        ],
        "reading": {
            "src": "audio/reading.mp3",
            "cues": [
                {"ref": "line-1", "startMs": 0, "endMs": 1000},
                {"ref": "line-2", "startMs": 1100, "endMs": 2000},
                {"ref": "line-3", "startMs": 2100, "endMs": 3000},
                {"ref": "line-4", "startMs": 3100, "endMs": 4000},
            ],
        },
        "explanation": {
            "src": "audio/explanation.mp3",
            "cues": [
                {"ref": "meaning", "startMs": 0, "endMs": 1000},
                {"ref": "feeling", "startMs": 1100, "endMs": 2000},
                {"ref": "interaction", "startMs": 2100, "endMs": 3000},
            ],
        },
    }


def sample_catalog() -> dict[str, Any]:
    return {
        "poems": [
            {
                "id": "yong-e",
                "title": "咏鹅",
                "cover": "yong-e/v1/images/cover.webp",
                "detail": "yong-e/v1/poem.json",
            }
        ]
    }


@pytest.fixture
def content_package(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> dict[str, Any]:
    """最小结构正确的内容包；测试只改需要验证的字段。"""
    docs = tmp_path / "docs"
    poem_dir = docs / "content" / "yong-e" / "v1"
    (poem_dir / "images").mkdir(parents=True)
    (poem_dir / "audio").mkdir()
    (poem_dir / "images" / "cover.webp").write_bytes(b"RIFF-demo-WEBP")
    (poem_dir / "images" / "scene.webp").write_bytes(b"RIFF-demo-WEBP")
    poem = sample_poem()
    for line in poem["lines"]:
        (poem_dir / line["audio"]).write_bytes(b"ID3-demo")
    for section in poem["sections"]:
        (poem_dir / section["audio"]).write_bytes(b"ID3-demo")
    for track in ("reading", "explanation"):
        (poem_dir / poem[track]["src"]).write_bytes(b"ID3-demo")
    catalog = sample_catalog()
    catalog_path = docs / "content" / "catalog.json"
    poem_path = poem_dir / "poem.json"
    catalog_path.write_text(json.dumps(catalog, ensure_ascii=False, indent=2), encoding="utf-8")
    poem_path.write_text(json.dumps(poem, ensure_ascii=False, indent=2), encoding="utf-8")
    monkeypatch.setattr(check_content, "find_ffprobe", lambda: "ffprobe")
    monkeypatch.setattr(check_content, "probe_duration_ms", lambda _ffprobe, _audio: 30_000.0)

    def save_poem(updated: dict[str, Any] | None = None) -> None:
        poem_path.write_text(
            json.dumps(updated if updated is not None else poem, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )

    return {
        "docs": docs,
        "poem_dir": poem_dir,
        "poem_path": poem_path,
        "catalog_path": catalog_path,
        "poem": poem,
        "catalog": catalog,
        "copy_poem": lambda: copy.deepcopy(poem),
        "save_poem": save_poem,
    }


def messages(package: dict[str, Any], mode: str = "sample") -> list[str]:
    return [str(item) for item in check_content.validate_content(package["docs"], mode)]
