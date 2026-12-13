"""Opt-in integration: a single final video combining 2D (remotion) and 3D (three) shots."""
from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

pytestmark = pytest.mark.skipif(
    os.environ.get("RUN_MEDIA_INTEGRATION") != "1",
    reason="opt-in: renders mixed 2D/3D video, needs Remotion browser and FFmpeg",
)


def _run(args, **kwargs):
    return subprocess.run(
        [sys.executable, str(ROOT / "tools/pipeline/main.py"), *args],
        capture_output=True, text=True, cwd=str(ROOT), **kwargs,
    )


def test_mixed_2d_3d_renders_into_one_video(tmp_path):
    from tools.pipeline.core import build_plan, make_project, project_config, read_manifest
    from tools.pipeline.approval import approve_manifest
    from tools.validation.validate_final_video import validate_project

    root = tmp_path / "mixed"
    make_project(root, "Mixed", overrides={"duration_seconds": 6, "width": 270, "height": 480})
    script = tmp_path / "script.txt"
    # deterministic mix: sentence 1 routes to three (character/turns), sentence 2 to remotion (chart)
    script.write_text(
        "A character turns the ancient artifact.\nThe chart reveals the hidden mechanism.\n",
        encoding="utf-8",
    )
    manifest = build_plan(root, script, overwrite=True)
    renderers = {s["renderer"] for s in manifest["shots"]}
    assert renderers == {"three", "remotion"}, f"expected a mixed plan, got {renderers}"
    approve_manifest(root, "integration-test")

    env = dict(os.environ)
    env.setdefault("ANIM_BROWSER_EXE", "/tmp/chromium")
    proc = _run(["render", "--project", str(root)], env=env, timeout=600)
    assert proc.returncode == 0, proc.stdout + proc.stderr
    results = json.loads(proc.stdout[proc.stdout.find("["):])
    assert all(r["status"] == "COMPLETED" for r in results), results
    assert len(results) == 2

    from tools.audio.narration import resolve_ffmpeg
    from tools.validation.render_output import find_ffprobe
    ffmpeg = resolve_ffmpeg() or "ffmpeg"
    ffprobe = find_ffprobe() or "ffprobe"
    proc = _run(["assemble", "--project", str(root), "--ffmpeg", ffmpeg], timeout=300)
    assert proc.returncode == 0, proc.stdout + proc.stderr

    report = validate_project(root, ffprobe, ffmpeg)
    failed = [c["check"] for c in report["checks"] if not c["passed"]]
    assert report["passed"], f"QC failed: {failed} / {report['errors']}"
    # the single export must exist with both renderers' frames concatenated
    final = root / "10_EXPORTS/final.mp4"
    assert final.is_file() and final.stat().st_size > 10_000
