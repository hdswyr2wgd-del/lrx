from __future__ import annotations

import copy

from conftest import messages


def test_three_sections_in_approved_order(content_package):
    updated = content_package["copy_poem"]()
    assert [item["kind"] for item in updated["sections"]] == ["meaning", "feeling", "interaction"]
    assert messages(content_package) == []


def test_missing_interaction_is_located(content_package):
    updated = content_package["copy_poem"]()
    del updated["sections"][2]
    content_package["save_poem"](updated)
    findings = messages(content_package)
    assert any("sections" in item and "恰好包含" in item for item in findings)


def test_duplicate_interaction_and_wrong_slot_are_located(content_package):
    updated = content_package["copy_poem"]()
    updated["sections"][1]["kind"] = "interaction"
    content_package["save_poem"](updated)
    findings = messages(content_package)
    assert any("sections[1].kind" in item and "应为 feeling" in item for item in findings)
    assert any("sections[2].kind" in item and "重复" in item for item in findings)


def test_missing_section_audio_is_located_at_exact_section(content_package):
    updated = content_package["copy_poem"]()
    updated["sections"][1]["audio"] = "audio/not-there.mp3"
    content_package["save_poem"](updated)
    findings = messages(content_package)
    assert any("sections[1].audio" in item and "缺少文件" in item for item in findings)


def test_explanation_cue_must_match_section_kind(content_package):
    updated = content_package["copy_poem"]()
    updated["explanation"]["cues"][2]["ref"] = "feeling"
    content_package["save_poem"](updated)
    findings = messages(content_package)
    assert any(
        "explanation.cues[].ref" in item and "缺少 interaction" in item and "重复 feeling" in item
        for item in findings
    )


def test_non_integer_cue_time_is_located(content_package):
    updated = content_package["copy_poem"]()
    updated["explanation"]["cues"][0]["endMs"] = "1000"
    content_package["save_poem"](updated)
    findings = messages(content_package)
    assert any("explanation.cues[0]" in item and "整数毫秒" in item for item in findings)


def test_section_text_and_audio_count_remain_three(content_package):
    updated = content_package["copy_poem"]()
    updated["sections"].append({"kind": "meaning", "text": "重复。", "audio": "audio/meaning.mp3"})
    content_package["save_poem"](updated)
    findings = messages(content_package)
    assert any("sections" in item and "恰好包含" in item for item in findings)
    assert any("sections[3]" in item and "超出三段讲解范围" in item for item in findings)
