"""Workflow-hardening tests: planner frame edge, renderer-config sync, re-plan safety,
approval view refresh, and checkpoint robustness."""
from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from tools.pipeline.core import (  # noqa: E402
    PipelineError,
    _run_shot,
    build_plan,
    make_project,
    manifest_path,
    project_config,
    project_status,
    read_manifest,
    validate_manifest,
)
from tools.pipeline.approval import approve_manifest  # noqa: E402
from tools.planning.service import (  # noqa: E402
    create_manifest,
    replan_manifest_scene,
    sync_renderer_config,
)


# ------------------------------------------------------- planner frame edge (0-frame shots)

def test_plan_never_produces_zero_frame_shots(tmp_path):
    """Largest-remainder allocation must keep every shot >= 1 frame (count == frames,
    uneven weights previously produced end<=start and a hard plan failure)."""
    root = tmp_path / "zero"
    make_project(root, "Zero", overrides={"duration_seconds": 10 / 24, "width": 64, "height": 64})
    script = tmp_path / "script.txt"
    singles = " ".join(f"Word{i}." for i in range(9))
    long = " ".join(["deep"] * 50) + " conclusion."
    script.write_text(singles + " " + long, encoding="utf-8")
    manifest = build_plan(root, script, overwrite=True)
    frames = [(s["start_frame"], s["end_frame"]) for s in manifest["shots"]]
    assert all(end > start for start, end in frames), f"zero-length shot: {frames}"
    assert frames[0][0] == 0
    assert frames[-1][1] == json.loads((root / "project.json").read_text())["total_frames"]
    # contiguity is enforced by validate_manifest inside build_plan; re-check cheaply
    assert all(frames[i][1] == frames[i + 1][0] for i in range(len(frames) - 1))


# ------------------------------------------------------- renderer-config sync

def _three_shot() -> dict:
    return {
        "shot_id": "S001", "renderer": "three", "narration": "A crystal spins.",
        "subtitle_text": "A crystal spins.", "scene_purpose": "reveal",
        "renderer_config": {"composition": "ThreeShot", "props": {"title": "T", "body": "old", "scene": {"objects": []}}},
    }


def _remotion_shot() -> dict:
    return {
        "shot_id": "S001", "renderer": "remotion", "narration": "The chart shows growth.",
        "subtitle_text": "The chart shows growth.", "scene_purpose": "evidence",
        "renderer_config": {"composition": "GenericShot", "props": {"title": "T", "body": "old", "components": [
            {"id": "animated_title", "props": {"text": "T"}},
            {"id": "caption", "props": {"text": "old"}},
        ]}},
    }


def test_sync_remotion_to_three_builds_three_shot_config():
    shot = _remotion_shot()
    sync_renderer_config(shot, "three")
    assert shot["renderer_config"]["composition"] == "ThreeShot"
    props = shot["renderer_config"]["props"]
    assert isinstance(props["scene"], dict) and props["scene"]["objects"]
    assert props["body"] == "The chart shows growth."


def test_sync_three_to_remotion_builds_generic_config():
    shot = _three_shot()
    sync_renderer_config(shot, "remotion")
    assert shot["renderer_config"]["composition"] == "GenericShot"
    props = shot["renderer_config"]["props"]
    assert "scene" not in props
    caption = next(c for c in props["components"] if c["id"] == "caption")
    assert caption["props"]["text"] == "A crystal spins."


def test_sync_same_renderer_preserves_custom_scene_and_refreshes_text():
    shot = _three_shot()
    shot["renderer_config"]["props"]["scene"]["objects"] = [{"type": "custom"}]
    shot["narration"] = "Updated narration."
    sync_renderer_config(shot, "three")
    props = shot["renderer_config"]["props"]
    assert props["scene"]["objects"] == [{"type": "custom"}], "hand-authored scene must survive"
    assert props["body"] == "Updated narration."


def test_set_renderer_cli_syncs_composition(tmp_path):
    from tools.pipeline.main import main

    root = tmp_path / "sr"
    make_project(root, "SR", overrides={"duration_seconds": 6, "width": 64, "height": 64})
    script = tmp_path / "s.txt"
    script.write_text("A chart shows the data.\nThen the chart changes.\n", encoding="utf-8")
    build_plan(root, script, overwrite=True)
    assert main(["set-renderer", "--project", str(root), "--shot-id", "S001", "--renderer", "three"]) == 0
    shot = read_manifest(root)["shots"][0]
    assert shot["renderer"] == "three"
    assert shot["renderer_config"]["composition"] == "ThreeShot"
    assert isinstance(shot["renderer_config"]["props"].get("scene"), dict)
    # approval was reset by the renderer change
    assert read_manifest(root)["approval"]["status"] == "PENDING"


def test_replan_syncs_config_when_renderer_changes(tmp_path, monkeypatch):
    root = tmp_path / "rp"
    make_project(root, "RP", overrides={"duration_seconds": 6, "width": 64, "height": 64})
    script = tmp_path / "s.txt"
    script.write_text("First sentence about maps.\nSecond sentence about charts.\n", encoding="utf-8")
    build_plan(root, script, overwrite=True)
    manifest = read_manifest(root)
    scene_id = manifest["shots"][0]["scene_id"]
    # force the replan candidate to flip S001 to three
    real_generate = None
    import tools.planning.service as service_mod
    real_generate = service_mod.generate_storyboard

    def flipped(script_text, config, provider_id, override):
        plan, provider = real_generate(script_text, config, provider_id, override)
        plan["shots"][0]["renderer"] = "three"
        plan["shots"][0]["renderer_config"] = {"composition": "ThreeShot", "props": {"title": "x", "body": "y", "scene": {"objects": []}}}
        return plan, provider

    monkeypatch.setattr(service_mod, "generate_storyboard", flipped)
    manifest = replan_manifest_scene(manifest, project_config(root), scene_id)
    shot = manifest["shots"][0]
    if not shot.get("renderer_override"):
        assert shot["renderer"] == "three"
        assert shot["renderer_config"]["composition"] == "ThreeShot"
    assert manifest["approval"]["status"] == "PENDING"


# ------------------------------------------------------- renderer/composition consistency

def _planned(tmp_path, name: str, script_text: str, **overrides):
    root = tmp_path / name
    base = {"duration_seconds": 6, "width": 64, "height": 64}
    base.update(overrides)
    make_project(root, name, overrides=base)
    script = tmp_path / f"{name}.txt"
    script.write_text(script_text, encoding="utf-8")
    build_plan(root, script, overwrite=True)
    return root


def test_validate_catches_three_with_generic_composition(tmp_path):
    """Hand-editing renderer to three (documented canonical edit) must not silently
    render 2D — validate must fail with an actionable message."""
    root = _planned(tmp_path, "v3", "A chart shows the data.\nThen the chart changes.\n")
    m = read_manifest(root)
    m["shots"][0]["renderer"] = "three"
    m["shots"][0]["renderer_config"] = {"composition": "GenericShot", "props": {"title": "t", "body": "b"}}
    errors = validate_manifest(m, project_config(root))
    assert any("silently render 2D" in e and "S001" in e for e in errors), errors


def test_validate_catches_remotion_with_three_composition(tmp_path):
    root = _planned(tmp_path, "v2", "A chart shows the data.\nThen the chart changes.\n")
    m = read_manifest(root)
    m["shots"][0]["renderer"] = "remotion"
    m["shots"][0]["renderer_config"] = {"composition": "ThreeShot", "props": {"title": "t", "scene": {"objects": []}}}
    errors = validate_manifest(m, project_config(root))
    assert any("would render 3D" in e and "S001" in e for e in errors), errors


def test_validate_allows_default_and_matching_configs(tmp_path):
    root = _planned(tmp_path, "vok", "A crystal turns slowly.\nThe chart reveals data.\n")
    m = read_manifest(root)
    # matching configs (three/ThreeShot, remotion/GenericShot) + explicit scene
    assert validate_manifest(m, project_config(root)) == []
    # renderer three with NO composition is fine: _run_shot defaults to ThreeShot
    m["shots"][0]["renderer_config"] = {"props": {"title": "t"}}
    assert validate_manifest(m, project_config(root)) == []
    # malformed renderer_config caught
    m["shots"][0]["renderer_config"] = "oops"
    assert any("renderer_config must be an object" in e for e in validate_manifest(m, project_config(root)))


def test_run_shot_refuses_mismatch_even_without_validation(tmp_path):
    root = _planned(tmp_path, "rls", "A chart shows the data.\nThen the chart changes.\n")
    m = read_manifest(root)
    shot = dict(m["shots"][0])
    shot["renderer"] = "three"
    shot["renderer_config"] = {"composition": "GenericShot", "props": {"title": "t", "body": "b"}}
    with pytest.raises(PipelineError, match="resolves to GenericShot"):
        _run_shot(root, project_config(root), shot)


def test_plan_with_renderer_three_produces_full_3d_configs(tmp_path):
    """Asking for 3D at plan time must yield three/ThreeShot+scene for every shot."""
    root = tmp_path / "ask3d"
    make_project(root, "ask3d", overrides={"duration_seconds": 6, "width": 64, "height": 64})
    script = tmp_path / "ask3d.txt"
    script.write_text("A chart shows the data.\nThen the chart changes.\n", encoding="utf-8")
    m = build_plan(root, script, renderer="three", overwrite=True)
    cfg = project_config(root)
    assert "three" in cfg["tools"]
    for shot in m["shots"]:
        assert shot["renderer"] == "three"
        assert shot["renderer_config"]["composition"] == "ThreeShot"
        assert isinstance(shot["renderer_config"]["props"].get("scene"), dict)
    assert validate_manifest(m, cfg) == []


# ------------------------------------------------------- professional on-screen text

def test_viewer_facing_titles_never_leak_internal_role_names(tmp_path):
    """On-screen text must be content-derived; HOOK/REVEAL/etc. belong to the storyboard."""
    root = _planned(
        tmp_path, "protext",
        "Why did the ancient artifact vanish?\nThe evidence reveals the hidden mechanism. "
        "Therefore we know the answer. In conclusion, the chart shows the data.\n",
    )
    m = read_manifest(root)
    role_words = {"hook", "reveal", "conclusion", "evidence", "explanation", "contrast", "context", "opening", "development"}
    for shot in m["shots"]:
        rc = shot.get("renderer_config", {})
        props = rc.get("props", {})
        # Eyebrow/title labels only — caption/body text is the sentence itself and may
        # legitimately contain any script word ("...the evidence reveals...").
        texts = [str(props.get("title", ""))]
        for comp in props.get("components", []) or []:
            if comp.get("id") != "caption":
                texts.append(str(comp.get("props", {}).get("text", "")))
        for t in texts:
            if not t:
                continue
            words = {w.strip(" ··").lower() for w in t.replace("·", " ").split() if w}
            assert not (words & role_words), f"role name leaked on screen: {t!r} ({shot['shot_id']})"
        if shot["renderer"] == "remotion":
            ids = [c.get("id") for c in props.get("components", [])]
            assert "section_label" in ids or ids == ["caption"], ids
            assert "animated_title" not in ids


def test_example_manifests_have_no_role_names_on_screen():
    """Shipped fixtures must follow the on-screen text rule too (regression guard)."""
    role_words = {"hook", "reveal", "conclusion", "evidence", "explanation",
                  "contrast", "context", "opening", "development"}
    examples = Path(__file__).resolve().parents[2] / "examples"
    manifests = sorted(examples.glob("*/production_manifest.json"))
    assert manifests, "expected at least one example manifest"
    for mf in manifests:
        data = json.loads(mf.read_text(encoding="utf-8"))
        for shot in data.get("shots", []):
            title = str(((shot.get("renderer_config") or {}).get("props") or {}).get("title", ""))
            words = {w.strip(" ··").lower() for w in title.replace("·", " ").split() if w}
            assert not (words & role_words), f"{mf.parent.name}/{shot.get('shot_id')}: role name on screen: {title!r}"


def test_starter_three_scene_is_cinematic():
    from tools.planning.local_rules import starter_three_scene
    scene = starter_three_scene("A crystal turns.", ["crystal"])
    assert scene["background"] == "#0B0E13"
    assert scene["camera"]["speed"] <= 0.2, "camera drift must be slow and controlled"
    assert len(scene["lights"]) >= 3, "key + fill + ambient/rim lighting expected"
    assert "fog" in scene
    for obj in scene["objects"]:
        assert obj["metalness"] >= 0.4, "restrained studio materials expected, not toy plastic"


# ------------------------------------------------------- re-plan drops stale audio

def test_replan_drops_stale_audio_when_structure_changes():
    cfg = {"width": 64, "height": 64, "fps": 24, "aspect_ratio": "1:1",
           "duration_seconds": 6.0, "total_frames": 144, "tools": ["remotion"],
           "output_dir": "10_EXPORTS"}
    def plan_with(text):
        return {"analysis": {"planning_mode": "DETERMINISTIC_RULES_NOT_AI", "limitations": ["base note"]},
                "scenes": [{"scene_id": "SC001"}],
                "shots": [{"shot_id": "S001", "start_frame": 0, "end_frame": 72, "renderer": "remotion",
                           "narration": text, "output": "08_RENDERS/shots/S001.mp4"},
                          {"shot_id": "S002", "start_frame": 72, "end_frame": 144, "renderer": "remotion",
                           "narration": "second", "output": "08_RENDERS/shots/S002.mp4"}]}
    prior = create_manifest("X", cfg, plan_with("original narration"), "local_rules", "h")
    prior["audio_tracks"] = [{"path": "07_AUDIO/narration/S001.mp3", "kind": "voiceover",
                              "shot_id": "S001", "start_seconds": 0.0}]
    prior["subtitles"] = {"enabled": True, "format": "srt", "file": "07_AUDIO/captions.srt", "burn_in": False}
    # same structure -> audio survives
    same = create_manifest("X", cfg, plan_with("original narration"), "local_rules", "h", prior)
    assert len(same["audio_tracks"]) == 1 and same["subtitles"]["enabled"]
    # changed narration/structure -> audio + subtitles dropped, limitation recorded
    changed = create_manifest("X", cfg, plan_with("REWRITTEN narration"), "local_rules", "h", prior)
    assert changed["audio_tracks"] == []
    assert changed["subtitles"] is None
    notes = changed["planning"]["analysis"]["limitations"]
    assert any("audio_tracks" in n for n in notes), notes


# ------------------------------------------------------- approval refreshes the review view

def test_approve_refreshes_storyboard_status(tmp_path):
    root = tmp_path / "ap"
    make_project(root, "AP", overrides={"duration_seconds": 6, "width": 64, "height": 64})
    script = tmp_path / "s.txt"
    script.write_text("One sentence here.\nTwo sentence here.\n", encoding="utf-8")
    build_plan(root, script, overwrite=True)
    board = root / "03_STORYBOARD/storyboard.md"
    assert "**Status:** PENDING" in board.read_text(encoding="utf-8")
    approve_manifest(root, "tester")
    assert "**Status:** APPROVED" in board.read_text(encoding="utf-8"), \
        "storyboard.md must not stay PENDING after approve"


# ------------------------------------------------------- checkpoint robustness

def test_project_status_survives_corrupt_state(tmp_path):
    root = tmp_path / "st"
    make_project(root, "ST", overrides={"duration_seconds": 6, "width": 64, "height": 64})
    script = tmp_path / "s.txt"
    script.write_text("One sentence here.\nTwo sentence here.\n", encoding="utf-8")
    build_plan(root, script, overwrite=True)
    statefile = root / ".pipeline/state.json"
    statefile.write_text("{corrupt", encoding="utf-8")
    status = project_status(root)
    assert status["shot_count"] == 2
    assert set(status["shots"]) == {"S001", "S002"}
