from __future__ import annotations

from pathlib import Path

import check_content
from conftest import messages, sample_poem


def test_minimal_package_passes(content_package):
    assert check_content.validate_content(content_package["docs"], "sample") == []


def test_missing_audio_is_reported_with_field(content_package):
    (content_package["poem_dir"] / "audio" / "line-2.mp3").unlink()
    findings = messages(content_package)
    assert any("lines[1].audio" in item and "缺少文件“audio/line-2.mp3”" in item for item in findings)


def test_path_outside_poem_is_rejected(content_package, tmp_path):
    outside = tmp_path / "private.mp3"
    outside.write_bytes(b"ID3-private")
    updated = content_package["copy_poem"]()
    updated["lines"][0]["audio"] = "../../../private.mp3"
    content_package["save_poem"](updated)
    findings = messages(content_package)
    assert any("lines[0].audio" in item and "站内相对路径" in item for item in findings)
    assert not any("private.mp3: 不是可解码" in item for item in findings)


def test_absolute_catalog_path_is_rejected(content_package):
    updated = content_package["catalog"]
    updated["poems"][0]["cover"] = "C:/private/cover.webp"
    content_package["catalog_path"].write_text(
        __import__("json").dumps(updated, ensure_ascii=False), encoding="utf-8"
    )
    findings = messages(content_package)
    assert any("poems[0].cover" in item and "站内相对路径" in item for item in findings)


def test_wrong_line_order_against_cues_is_rejected(content_package):
    updated = content_package["copy_poem"]()
    updated["lines"][1], updated["lines"][2] = updated["lines"][2], updated["lines"][1]
    content_package["save_poem"](updated)
    findings = messages(content_package)
    assert any("reading.cues[].ref" in item and "顺序与正文不一致" in item for item in findings)


def test_duplicate_line_id_is_rejected(content_package):
    updated = content_package["copy_poem"]()
    updated["lines"][1]["id"] = "line-1"
    content_package["save_poem"](updated)
    findings = messages(content_package)
    assert any("lines[1].id" in item and "重复" in item for item in findings)


def test_pinyin_must_match_every_character(content_package):
    updated = content_package["copy_poem"]()
    updated["lines"][1]["pinyin"].pop()
    content_package["save_poem"](updated)
    findings = messages(content_package)
    assert any("lines[1].pinyin" in item and "逐字对应" in item for item in findings)


def test_plain_ascii_pinyin_without_tone_is_rejected(content_package):
    updated = content_package["copy_poem"]()
    updated["lines"][0]["pinyin"][0] = "e"
    content_package["save_poem"](updated)
    findings = messages(content_package)
    assert any("lines[0].pinyin[0]" in item and "缺少声调符号" in item for item in findings)


def test_cue_overlap_and_finished_track_overflow_are_rejected(content_package):
    updated = content_package["copy_poem"]()
    updated["reading"]["cues"][1]["startMs"] = 900
    updated["explanation"]["cues"][-1]["endMs"] = 31_000
    content_package["save_poem"](updated)
    findings = messages(content_package)
    assert any("reading.cues[1].startMs" in item and "重叠或错序" in item for item in findings)
    assert any("explanation.cues[2].endMs" in item and "超过成品时长" in item for item in findings)


def test_unreferenced_audio_is_rejected(content_package):
    (content_package["poem_dir"] / "audio" / "extra.mp3").write_bytes(b"ID3-extra")
    findings = messages(content_package)
    assert any("存在未被引用的音频" in item and "extra.mp3" in item for item in findings)


def test_sample_mode_rejects_second_poem(content_package):
    catalog = __import__("json").loads(content_package["catalog_path"].read_text(encoding="utf-8"))
    second = dict(catalog["poems"][0])
    second.update({"id": "jing-ye-si", "title": "静夜思"})
    catalog["poems"].append(second)
    content_package["catalog_path"].write_text(
        __import__("json").dumps(catalog, ensure_ascii=False), encoding="utf-8"
    )
    findings = messages(content_package, "sample")
    assert any("样本模式必须且只能收录《咏鹅》" in item for item in findings)


def test_real_package_exists_for_sample_cli():
    root = Path(__file__).resolve().parents[1]
    docs = root / "docs"
    # 真实包由后续内容任务补齐；这里防止误把测试夹具当作发布材料。
    assert (docs / "content" / "catalog.json").is_file()

