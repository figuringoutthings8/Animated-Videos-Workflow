"""`deliver` subcommand preflight: fail fast BEFORE the expensive render when the
project is invalid, unapproved, or missing registered narration."""
from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from tools.pipeline.core import make_project  # noqa: E402
from tools.pipeline.approval import approve_manifest  # noqa: E402
from tools.pipeline.main import main  # noqa: E402


def _planned_project(tmp_path: Path) -> Path:
    root = tmp_path / "deliver_proj"
    make_project(root, "Deliver Proj", preset="preview_540p")
    script = tmp_path / "script.md"
    script.write_text("What happens inside your mind while you sleep? Memories replay quietly.", encoding="utf-8")
    rc = main(["plan", "--project", str(root), "--script", str(script)])
    assert rc == 0, "plan must succeed for preflight tests"
    return root


def test_deliver_refuses_unapproved_storyboard(tmp_path, capsys):
    root = _planned_project(tmp_path)
    rc = main(["deliver", "--project", str(root)])
    assert rc == 2
    err = capsys.readouterr().err
    assert "not APPROVED" in err, err
    # preflight must stop before rendering: no export exists yet
    assert not (root / "10_EXPORTS" / "final.mp4").exists()


def test_deliver_refuses_missing_narration_after_approval(tmp_path, capsys):
    root = _planned_project(tmp_path)
    approve_manifest(root, "tester")
    rc = main(["deliver", "--project", str(root)])
    assert rc == 2
    err = capsys.readouterr().err
    assert "voiceover" in err and "narration" in err, err
    assert not (root / "10_EXPORTS" / "final.mp4").exists()


def test_deliver_refuses_invalid_manifest(tmp_path, capsys):
    root = _planned_project(tmp_path)
    approve_manifest(root, "tester")
    # corrupt the manifest so structural validation fails
    from tools.pipeline.core import manifest_path
    mp = manifest_path(root)
    mp.write_text('{"scenes": [], "shots": "not-a-list"}', encoding="utf-8")
    rc = main(["deliver", "--project", str(root)])
    assert rc == 2, "corrupt manifest must exit 2 with a clean error, not a traceback"
    err = capsys.readouterr().err
    assert "PREFLIGHT FAILED" in err or "ERROR" in err, err
