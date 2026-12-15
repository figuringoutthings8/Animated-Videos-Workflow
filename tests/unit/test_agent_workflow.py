import json
from pathlib import Path
import pytest
from tools.pipeline.core import PipelineError
from tools.pipeline.create_episode import create_episode


def profile(ready=True):
    return {
        "profile_schema_version": 1,
        "ready": ready,
        "episode_directory": "projects",
        "episode_project_type": "general_animation",
        "preset": "custom",
        "project": {
            "width": 270, "height": 480, "fps": 24, "duration_seconds": 2,
            "quality_preset": "preview", "language": "en", "animation_style": "minimal test graphics",
            "tools": ["remotion"],
            "audio": {"enabled": False, "sample_rate": 48000, "voiceover": None, "music": None, "sound_effects": []},
            "subtitles": {"enabled": False, "format": "srt", "file": None, "burn_in": False},
            "storyboard": {"provider": "local_rules", "model": None, "intended_audience": "test audience", "speaking_rate_wpm": 145, "require_approval": True},
            "render": {"blender_device": "auto"},
            "export": {"container": "mp4", "video_codec": "libx264", "audio_codec": "aac", "pixel_format": "yuv420p"},
        },
    }


def test_episode_intake_uses_saved_profile_and_creates_pending_draft(tmp_path):
    repo = tmp_path / "repo"
    repo.mkdir()
    scripts = repo / ".agent-tmp"
    scripts.mkdir()
    script = scripts / "script.txt"
    script.write_text("A small idea begins. The mechanism becomes clear.", encoding="utf-8")
    profile_path = repo / "profile.json"
    profile_path.write_text(json.dumps(profile()), encoding="utf-8")

    root, manifest = create_episode(repo, "Reusable workflow test", script, profile_path)

    assert root == repo / "projects/reusable-workflow-test"
    assert len(manifest["shots"]) == 2
    assert manifest["approval"]["status"] == "PENDING"
    assert json.loads((root / "project.json").read_text())["width"] == 270
    assert (root / "02_SCRIPT/source_script.txt").read_text().strip() == script.read_text().strip()
    with pytest.raises(PipelineError, match="Destination is not empty"):
        create_episode(repo, "Reusable workflow test", script, profile_path)


def test_episode_intake_maps_agent_enriched_profile_to_local_fallback(tmp_path):
    repo = tmp_path / "repo"
    repo.mkdir()
    script = repo / "script.txt"
    script.write_text("A supplied science script begins. Its mechanism becomes clear.", encoding="utf-8")
    saved_profile = profile()
    saved_profile["project"]["storyboard"]["provider"] = "agent_enriched"
    profile_path = repo / "profile.json"
    profile_path.write_text(json.dumps(saved_profile), encoding="utf-8")

    root, manifest = create_episode(repo, "Agent enriched profile test", script, profile_path)

    assert manifest["planning"]["provider"] == "local_rules"
    assert manifest["approval"]["status"] == "PENDING"
    assert json.loads((root / "project.json").read_text())["storyboard"]["provider"] == "local_rules"


def test_episode_intake_refuses_to_guess_missing_one_time_profile(tmp_path):
    repo = tmp_path / "repo"
    repo.mkdir()
    script = repo / "script.txt"
    script.write_text("A test script.", encoding="utf-8")
    profile_path = repo / "profile.json"
    profile_path.write_text(json.dumps(profile(ready=False)), encoding="utf-8")
    with pytest.raises(PipelineError, match="not ready"):
        create_episode(repo, "Test", script, profile_path)
    assert not (repo / "projects/test").exists()
