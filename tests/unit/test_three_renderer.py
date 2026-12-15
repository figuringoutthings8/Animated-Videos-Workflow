"""Unit coverage for the Blender-free 3D path: `three` renderer plumbing + Sculta helper."""
import base64
import json
from pathlib import Path

import pytest

import tools.pipeline.core as pipeline_core
from tools.pipeline.core import PipelineError, build_plan, make_project, validate_config, validate_manifest
from tools.planning.local_rules import recommend_renderer, starter_three_scene


def demo_project(tmp_path):
    root = make_project(tmp_path / "three", "Three Demo", "preview_540p",
                        {"duration_seconds": 2, "width": 270, "height": 480, "fps": 24})
    script = tmp_path / "script.txt"
    script.write_text("A character enters the ancient room and rotates the ancient object.", encoding="utf-8")
    return root, build_plan(root, script)


# ---------------------------------------------------------------- routing

def test_three_router_defaults_and_blender_alternative():
    route = recommend_renderer("A character walks into the room.", "DEVELOPMENT", ["remotion"])
    assert route["renderer"] == "three"
    assert any(a["renderer"] == "blender" for a in route["alternatives"])
    assert "sandbox-safe" in route["reason"]


def test_blender_override_still_wins():
    route = recommend_renderer("A character walks into the room.", "DEVELOPMENT", ["remotion"], override="blender")
    assert route["renderer"] == "blender"
    assert route["alternatives"] == []


def test_starter_three_scene_is_staged_not_empty():
    scene = starter_three_scene("A test sentence.", ["artifact"])
    assert scene["camera"]["motion"] == "orbit"
    assert len(scene["objects"]) >= 3
    assert scene["ground"]["grid"] is True


# ---------------------------------------------------------------- validation & schemas

def test_three_shot_plan_validates_against_schemas(tmp_path):
    import jsonschema
    root, manifest = demo_project(tmp_path)
    cfg = json.loads((root / "project.json").read_text())
    assert "three" in cfg["tools"]
    assert validate_config(cfg) == []
    assert validate_manifest(manifest, cfg) == []
    three = [s for s in manifest["shots"] if s["renderer"] == "three"]
    assert three, "expected at least one three shot"
    for shot in three:
        assert shot["renderer_config"]["composition"] == "ThreeShot"
        assert shot["renderer_config"]["props"]["scene"]["objects"]
    jsonschema.validate(manifest, json.loads((pipeline_core.REPO_ROOT / "config/scene_schema.json").read_text()))
    jsonschema.validate(cfg, json.loads((pipeline_core.REPO_ROOT / "config/project_schema.json").read_text()))


def test_three_requires_tools_entry(tmp_path):
    root, manifest = demo_project(tmp_path)
    cfg = json.loads((root / "project.json").read_text())
    cfg["tools"] = [t for t in cfg["tools"] if t != "three"]
    errors = validate_manifest(manifest, cfg)
    assert any("not enabled in project.json tools" in e for e in errors)


# ---------------------------------------------------------------- render dispatch

def three_shot(root):
    manifest = json.loads((root / "production_manifest.json").read_text())
    return next(s for s in manifest["shots"] if s["renderer"] == "three")


def test_run_shot_uses_three_shot_composition(tmp_path, monkeypatch):
    root, _ = demo_project(tmp_path)
    shot = three_shot(root)
    out = root / shot["output"]
    captured = {}

    class Result:
        returncode = 0
        stdout = "ok"

    def fake_run(cmd, **kwargs):
        captured["cmd"] = [str(c) for c in cmd]
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_bytes(b"x" * 2048)
        return Result()

    monkeypatch.setattr(pipeline_core.subprocess, "run", fake_run)
    run = pipeline_core._run_shot(root, json.loads((root / "project.json").read_text()), shot)
    assert "--composition" in captured["cmd"]
    assert captured["cmd"][captured["cmd"].index("--composition") + 1] == "ThreeShot"
    props_path = root / ".pipeline" / "props" / f"{shot['shot_id']}.json"
    props = json.loads(props_path.read_text())
    assert props["scene"]["objects"], "scene props must reach the render props file"
    assert props["narration"] == shot["narration"]
    assert props["progressStart"] == shot["start_frame"]
    assert props["progressTotal"] == json.loads((root / "project.json").read_text())["total_frames"]
    assert run["exit_code"] == 0


def test_model_file_is_injected_as_data_url(tmp_path, monkeypatch):
    root, _ = demo_project(tmp_path)
    model = root / "04_ASSETS" / "models" / "demo.glb"
    model.parent.mkdir(parents=True, exist_ok=True)
    model.write_bytes(b"glTF-fake-bytes")
    shot = three_shot(root)
    shot["renderer_config"]["props"]["scene"]["objects"] = [
        {"type": "model", "model_file": "04_ASSETS/models/demo.glb", "position": [0, 0, 0]}
    ]
    # Persist the edit the way the agent workflow does: the manifest is canonical.
    manifest = json.loads((root / "production_manifest.json").read_text())
    for stored in manifest["shots"]:
        if stored["shot_id"] == shot["shot_id"]:
            stored["renderer_config"] = shot["renderer_config"]
    (root / "production_manifest.json").write_text(json.dumps(manifest), encoding="utf-8")
    out = root / shot["output"]

    class Result:
        returncode = 0
        stdout = "ok"

    captured = {}

    def fake_run(cmd, **kwargs):
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_bytes(b"x" * 2048)
        return Result()

    monkeypatch.setattr(pipeline_core.subprocess, "run", fake_run)
    pipeline_core._run_shot(root, json.loads((root / "project.json").read_text()), shot)
    props = json.loads((root / ".pipeline" / "props" / f"{shot['shot_id']}.json").read_text())
    obj = props["scene"]["objects"][0]
    prefix = "data:model/gltf-binary;base64,"
    assert obj["model_data"].startswith(prefix)
    assert base64.b64decode(obj["model_data"][len(prefix):]) == b"glTF-fake-bytes"
    # The manifest keeps only the readable path (fingerprint-friendly, no payload bloat).
    stored = json.loads((root / "production_manifest.json").read_text())
    stored_obj = next(s for s in stored["shots"] if s["shot_id"] == shot["shot_id"])["renderer_config"]["props"]["scene"]["objects"][0]
    assert stored_obj.get("model_file") == "04_ASSETS/models/demo.glb"
    assert "model_data" not in stored_obj


def test_missing_model_file_fails_loudly(tmp_path):
    root, _ = demo_project(tmp_path)
    shot = three_shot(root)
    shot["renderer_config"]["props"]["scene"]["objects"] = [{"type": "model", "model_file": "04_ASSETS/absent.glb"}]
    with pytest.raises(PipelineError, match="model file missing"):
        pipeline_core._inject_model_data(shot["renderer_config"]["props"], root)


# ---------------------------------------------------------------- fingerprints

def test_three_fingerprints_track_source_and_model(tmp_path):
    from tools.pipeline.fingerprints import compute_shot_fingerprint
    root, _ = demo_project(tmp_path)
    cfg = json.loads((root / "project.json").read_text())
    model = root / "04_ASSETS" / "models" / "demo.glb"
    model.parent.mkdir(parents=True, exist_ok=True)
    model.write_bytes(b"version-one")
    shot_a = three_shot(root)
    shot_a["renderer_config"]["props"]["scene"]["objects"] = [
        {"type": "model", "model_file": "04_ASSETS/models/demo.glb"}
    ]
    shot_b = dict(shot_a)
    shot_b["shot_id"] = "OTHER"
    shot_b["renderer_config"] = {"composition": "ThreeShot", "props": {"scene": {"objects": []}}}

    before_a = compute_shot_fingerprint(shot_a, cfg, root)["sha256"]
    before_b = compute_shot_fingerprint(shot_b, cfg, root)["sha256"]
    deps = [d["path"] for d in compute_shot_fingerprint(shot_a, cfg, root)["dependencies"]]
    assert any(p.endswith("ThreeShot.tsx") for p in deps), "ThreeShot composition must be a fingerprint dependency"
    assert any(p.endswith("demo.glb") for p in deps)

    model.write_bytes(b"version-two")
    after_a = compute_shot_fingerprint(shot_a, cfg, root)["sha256"]
    after_b = compute_shot_fingerprint(shot_b, cfg, root)["sha256"]
    assert after_a != before_a, "changing the GLB must invalidate the using shot"
    assert after_b == before_b, "unrelated shot must stay clean"


# ---------------------------------------------------------------- doctor

def test_doctor_reports_three_checks(tmp_path):
    from tools.pipeline.doctor import doctor
    root, _ = demo_project(tmp_path)
    report = doctor(root)
    names = {c["name"] for c in report["checks"]}
    assert {"node", "remotion_packages", "three_packages"} <= names
    three_check = next(c for c in report["checks"] if c["name"] == "three_packages")
    # npm ci has been run in this workspace for the Remotion deps.
    assert three_check["available"] is True


# ---------------------------------------------------------------- Sculta helper

def test_sculta_build_command_and_provenance(tmp_path, monkeypatch):
    from tools.models import sculta
    script = tmp_path / "part.sculta"
    script.write_text("part = box(1, 1, 1)\n", encoding="utf-8")
    out = tmp_path / "part.glb"
    png = tmp_path / "part.png"
    captured = {}

    class Result:
        returncode = 0
        stdout = "OK [1ms] parts=1"
        stderr = ""

    def fake_run(cmd, **kwargs):
        captured["cmd"] = [str(c) for c in cmd]
        Path(captured["cmd"][captured["cmd"].index("--out") + 1]).write_bytes(b"glb")
        Path(captured["cmd"][captured["cmd"].index("--render") + 1]).write_bytes(b"png")
        return Result()

    monkeypatch.setattr(sculta.subprocess, "run", fake_run)
    provenance = sculta.build(script, out_glb=out, render_png=png)
    assert captured["cmd"][0].endswith("npx") or captured["cmd"][0].endswith("sculta")
    assert sculta.SCULTA_PIN in captured["cmd"]
    assert "--strict" in captured["cmd"]
    assert provenance["glb_bytes"] == 3
    assert provenance["script_sha256"]
    assert provenance["render_png"] == str(png)


def test_sculta_build_fails_when_output_missing(tmp_path, monkeypatch):
    from tools.models import sculta
    script = tmp_path / "part.sculta"
    script.write_text("part = box(1, 1, 1)\n", encoding="utf-8")

    class Result:
        returncode = 0
        stdout = "OK"
        stderr = ""

    monkeypatch.setattr(sculta.subprocess, "run", lambda *a, **k: Result())
    with pytest.raises(sculta.ScultaError, match="produced no GLB"):
        sculta.build(script, out_glb=tmp_path / "absent.glb")


def test_sculta_env_override_wins(monkeypatch):
    from tools.models import sculta
    monkeypatch.setenv("SCULTA_EXE", "/opt/custom/sculta")
    assert sculta.resolve_command() == ["/opt/custom/sculta"]
    monkeypatch.delenv("SCULTA_EXE")
    cmd = sculta.resolve_command()
    assert cmd[0].endswith("npx") or cmd[0].endswith("sculta")
