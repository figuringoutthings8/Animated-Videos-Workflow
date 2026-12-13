"""Run a tiny Blender-free 3D integration test: Sculta model + `three` renderer -> MP4 -> QC.

Opt-in: set RUN_MEDIA_INTEGRATION=1 (the integration tests skip otherwise).

Requirements beyond the unit suite:
- `npm ci` completed in remotion/ (installs three + @remotion/three alongside Remotion),
- a Chromium/Chrome reachable via ANIM_BROWSER_EXE or REMOTION_BROWSER_EXECUTABLE on hosts
  that block Remotion's browser download (or a downloadable browser),
- ffmpeg + ffprobe (PATH, --ffmpeg/--ffprobe, ANIM_FFPROBE, imageio-ffmpeg, or Remotion's
  bundled ffprobe are all discovered automatically),
- network for the pinned `sculta-3d` npx package the first time it is used; without it the
  smoke falls back to a primitive-only scene and says so.

Exit code 0 with `"qc_passed": true` on stdout means the Blender-free 3D path is verified.
"""
from __future__ import annotations

import argparse
import json
import os
import shutil
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))

from tools.pipeline.approval import approve_manifest
from tools.pipeline.core import build_plan, make_project, render_project, validate_config, validate_manifest
from tools.pipeline.doctor import doctor
from tools.rendering.assemble_video import assemble
from tools.validation.validate_final_video import validate_project


def guess_ffprobe() -> str:
    found = shutil.which("ffprobe")
    if found:
        return found
    candidates = [
        ROOT / "remotion/node_modules/@remotion/compositor-linux-x64-gnu/ffprobe",
        ROOT / "remotion/node_modules/@remotion/compositor-linux-x64-musl/ffprobe",
        ROOT / "remotion/node_modules/@remotion/compositor-win32-x64-msvc/ffprobe.exe",
        ROOT / "remotion/node_modules/@remotion/compositor-darwin-arm64/ffprobe",
    ]
    return str(next((p for p in candidates if p.is_file()), "ffprobe"))


def guess_ffmpeg(explicit: str | None) -> str | None:
    if explicit:
        return explicit
    if shutil.which("ffmpeg"):
        return shutil.which("ffmpeg")
    if os.environ.get("ANIM_FFMPEG"):
        return os.environ["ANIM_FFMPEG"]
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        return None


def try_sculta_model(project: Path) -> str | None:
    """Build a small Sculta GLB into the project; return the project-relative path or None."""
    from tools.models.sculta import ScultaError, build
    models = project / "04_ASSETS/models"
    models.mkdir(parents=True, exist_ok=True)
    script = models / "smoke_part.sculta"
    script.write_text(
        "_base = box(1.4, 1.4, 0.3, z0=0) | mat(\"steel\", color=(0.5, 0.6, 0.75), metallic=0.8, roughness=0.3)\n"
        "_post = cyl(0.3, 1.1, z0=0) | mat(\"brass\", color=(0.78, 0.62, 0.32), metallic=0.85, roughness=0.35)\n"
        "smoke_part = _base | add(_post, at=(0, 0, 0.3))\n",
        encoding="utf-8",
    )
    try:
        provenance = build(script, out_glb=models / "smoke_part.glb", render_png=models / "smoke_part.png")
    except ScultaError as exc:
        print(f"NOTE: Sculta unavailable, falling back to primitive-only scene ({exc})", file=sys.stderr)
        return None
    print(f"Sculta model built: {provenance['glb']} ({provenance['glb_bytes']} bytes)")
    return "04_ASSETS/models/smoke_part.glb"


def enrich(project: Path, model_file: str | None) -> None:
    from tools.planning.service import storyboard_markdown
    manifest_path = project / "production_manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    objects = []
    if model_file:
        objects.append({"type": "model", "model_file": model_file, "position": [0, 0, 0], "scale": 1, "animation": {"type": "none"}})
        objects.append({"type": "octahedron", "position": [0, 1.9, 0], "scale": 0.6, "color": "#F4B544",
                        "metalness": 0.55, "roughness": 0.3, "animation": {"type": "spin", "axis": "y", "turns": 2}})
    else:
        objects.extend([
            {"type": "box", "position": [0, 0.6, 0], "scale": [1.6, 1.2, 1.6], "color": "#F4B544",
             "metalness": 0.3, "roughness": 0.45, "animation": {"type": "spin", "axis": "y", "turns": 1}},
            {"type": "sphere", "position": [1.9, 0.5, -0.5], "scale": 0.9, "color": "#5BB8A6",
             "metalness": 0.15, "roughness": 0.6, "animation": {"type": "bob", "amplitude": 0.25, "speed": 0.9}},
        ])
    scene = {
        "background": "#101722",
        "camera": {"position": [5.5, 3.6, 6.8], "look_at": [0, 0.9, 0], "fov": 45, "motion": "orbit", "speed": 0.35},
        "lights": [
            {"type": "directional", "position": [5, 8, 4], "intensity": 1.1, "color": "#ffffff"},
            {"type": "ambient", "intensity": 0.45, "color": "#cfd8ff"},
        ],
        "ground": {"size": 24, "color": "#1a2333", "grid": True},
        "objects": objects,
    }
    for shot in manifest["shots"]:
        if shot["renderer"] == "three":
            shot["renderer_config"] = {"composition": "ThreeShot", "props": {
                "title": "SMOKE · Blender-free 3D",
                "body": shot.get("narration", ""),
                "scene": scene,
            }}
            if model_file:
                shot["dependencies"] = sorted(set(shot.get("dependencies", []) + [model_file]))
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    (project / "03_STORYBOARD/storyboard.md").write_text(storyboard_markdown(manifest), encoding="utf-8")


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--ffmpeg", default=None)
    parser.add_argument("--ffprobe", default=guess_ffprobe())
    args = parser.parse_args(argv)
    ffmpeg = guess_ffmpeg(args.ffmpeg)
    if not ffmpeg or not shutil.which(ffmpeg):
        print("BLOCKED: ffmpeg not found (PATH, --ffmpeg, ANIM_FFMPEG, or imageio-ffmpeg)", file=sys.stderr)
        return 2
    if not shutil.which(args.ffprobe) and not Path(args.ffprobe).is_file():
        print(f"BLOCKED: ffprobe not found: {args.ffprobe}", file=sys.stderr)
        return 2

    work = Path(tempfile.mkdtemp(prefix="three-smoke-"))
    try:
        project = work / "three-smoke"
        make_project(project, "Three Smoke", "preview_540p",
                     {"duration_seconds": 2, "width": 270, "height": 480, "fps": 24})
        script = work / "script.txt"
        script.write_text("A character enters the ancient room and turns the ancient object.", encoding="utf-8")
        manifest = build_plan(project, script)
        three_shots = [s for s in manifest["shots"] if s["renderer"] == "three"]
        if not three_shots:
            print("FAILED: planner did not route any shot to the three renderer", file=sys.stderr)
            return 1

        model_file = try_sculta_model(project)
        enrich(project, model_file)

        cfg = json.loads((project / "project.json").read_text(encoding="utf-8"))
        manifest = json.loads((project / "production_manifest.json").read_text(encoding="utf-8"))
        errors = validate_config(cfg) + validate_manifest(manifest, cfg)
        if errors:
            print("FAILED validation: " + "; ".join(errors), file=sys.stderr)
            return 1
        approve_manifest(project, "three-smoke")

        report = doctor(project)
        print("doctor: " + ", ".join(f"{c['name']}={'ok' if c['available'] else 'MISSING'}" for c in report["checks"]))

        result = render_project(project)
        statuses = {r["shot_id"]: r["status"] for r in result["results"]}
        print("render: " + json.dumps(statuses))
        if any(s != "COMPLETED" for s in statuses.values()):
            print("FAILED: not all shots rendered; inspect .pipeline/*.log", file=sys.stderr)
            return 1

        final = assemble(project, ffmpeg)
        print(f"assembled: {final}")
        qc = validate_project(project, args.ffprobe, ffmpeg)
        failed = [c["check"] for c in qc["checks"] if not c["passed"]]
        if not qc["passed"]:
            print(f"QC FAILED: {failed} errors={qc['errors']}", file=sys.stderr)
            return 1
        print(json.dumps({
            "qc_passed": True,
            "shots": statuses,
            "sculta_model": model_file,
            "final": str(final),
            "failed_checks": failed,
        }))
        return 0
    finally:
        shutil.rmtree(work, ignore_errors=True)


if __name__ == "__main__":
    raise SystemExit(main())
