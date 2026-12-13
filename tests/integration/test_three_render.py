"""Opt-in integration test for the Blender-free 3D path (set RUN_MEDIA_INTEGRATION=1)."""
import os
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]


@pytest.mark.skipif(
    os.environ.get("RUN_MEDIA_INTEGRATION") != "1",
    reason="opt-in: renders Three.js video, needs Remotion browser and FFmpeg",
)
def test_three_renderer_smoke():
    command = [sys.executable, str(ROOT / "tools/utilities/run_three_smoke.py")]
    result = subprocess.run(command, cwd=ROOT, text=True, capture_output=True, timeout=600)
    assert result.returncode == 0, result.stdout + "\n" + result.stderr
    assert '"qc_passed": true' in result.stdout
