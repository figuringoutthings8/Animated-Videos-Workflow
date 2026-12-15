"""Unit tests for agent-synthesized narration registration (audio_tracks + captions)."""
import json
import math
import struct
import wave
from pathlib import Path

import pytest

from tools.pipeline.core import PipelineError, build_plan, make_project
from tools.pipeline.approval import approve_manifest, validate_approval


def write_wav(path: Path, seconds: float, rate: int = 16000, freq: float = 440.0, amplitude: int = 9000):
    path.parent.mkdir(parents=True, exist_ok=True)
    count = int(rate * seconds)
    with wave.open(str(path), "w") as handle:
        handle.setnchannels(1)
        handle.setsampwidth(2)
        handle.setframerate(rate)
        frames = b"".join(
            struct.pack("<h", int(amplitude * math.sin(2 * math.pi * freq * i / rate)))
            for i in range(count)
        )
        handle.writeframes(frames)


def narration_project(tmp_path, measure: bool = False):
    root = make_project(
        tmp_path / "narration", "Narration Demo", "preview_540p",
        {"duration_seconds": 6, "width": 270, "height": 480, "fps": 24},
    )
    script = tmp_path / "script.txt"
    script.write_text("A character turns the ancient artifact. The chart reveals the hidden mechanism.", encoding="utf-8")
    manifest = build_plan(root, script)
    approve_manifest(root, "unit-test")
    for shot in manifest["shots"]:
        write_wav(root / "07_AUDIO/narration" / f"{shot['shot_id']}.wav", 1.5)
    return root


def apply(root, **kwargs):
    from tools.audio.narration import apply as apply_narration
    kwargs.setdefault("measure", False)
    return apply_narration(root, **kwargs)


# ---------------------------------------------------------------- registration

def test_apply_registers_voiceover_tracks_aligned_to_shots(tmp_path):
    root = narration_project(tmp_path)
    report = apply(root, provider="arena_speech", voice="voice-00")
    tracks = {t["shot_id"]: t for t in report["tracks_registered"]}
    manifest = json.loads((root / "production_manifest.json").read_text())
    assert set(tracks) == {"S001", "S002"}
    for shot in manifest["shots"]:
        expected = shot["start_frame"] / 24  # fps from the preview_540p overrides
        assert tracks[shot["shot_id"]]["start_seconds"] == pytest.approx(expected)
    assert tracks["S001"]["start_seconds"] == 0.0
    assert all(t["kind"] == "voiceover" for t in report["tracks_registered"])
    assert tracks["S001"]["provider"] == "arena_speech"
    assert tracks["S001"]["voice"] == "voice-00"
    assert tracks["S001"]["path"].startswith("07_AUDIO/narration/")
    cfg = json.loads((root / "project.json").read_text())
    manifest = json.loads((root / "production_manifest.json").read_text())
    assert cfg["audio"]["enabled"] is True
    assert len(manifest["audio_tracks"]) == 2


def test_apply_is_idempotent_per_shot(tmp_path):
    root = narration_project(tmp_path)
    apply(root, provider="arena_speech")
    apply(root, provider="arena_speech", voice="voice-00")
    manifest = json.loads((root / "production_manifest.json").read_text())
    voiceovers = [t for t in manifest["audio_tracks"] if t["kind"] == "voiceover"]
    assert len(voiceovers) == 2, "re-apply must replace, not duplicate"


def test_apply_requires_all_narration_files_unless_partial(tmp_path):
    root = narration_project(tmp_path)
    (root / "07_AUDIO/narration/S002.wav").unlink()
    with pytest.raises(PipelineError, match="S002"):
        apply(root)
    report = apply(root, partial=True)
    assert report["missing_shots"] == ["S002"]
    assert [t["shot_id"] for t in report["tracks_registered"]] == ["S001"]


def test_apply_writes_captions_and_enables_subtitles(tmp_path):
    root = narration_project(tmp_path)
    report = apply(root)
    assert report["captions"] and report["captions"]["cue_count"] >= 2
    srt = (root / "07_AUDIO/captions.srt").read_text(encoding="utf-8")
    assert "artifact" in srt and "mechanism" in srt
    manifest = json.loads((root / "production_manifest.json").read_text())
    assert manifest["subtitles"]["enabled"] is True
    assert manifest["subtitles"]["file"] == "07_AUDIO/captions.srt"
    assert manifest["subtitles"]["burn_in"] is True
    cfg = json.loads((root / "project.json").read_text())
    assert cfg["subtitles"]["enabled"] is True
    # Second shot's cues must be offset to its actual start frame, not at timeline zero.
    from tools.subtitles.captions import stamp_srt
    manifest = json.loads((root / "production_manifest.json").read_text())
    second_start = stamp_srt(manifest["shots"][1]["start_frame"] / 24)
    assert second_start in srt
    assert second_start != stamp_srt(0)


def test_overrun_narration_warns(tmp_path):
    root = narration_project(tmp_path)
    for shot_id in ("S001", "S002"):
        write_wav(root / "07_AUDIO/narration" / f"{shot_id}.wav", 4.0)  # window is 3.0s
    report = apply(root)
    assert any("overruns" in w for w in report["warnings"])


def test_verify_passes_after_apply_and_fails_on_missing_file(tmp_path):
    root = narration_project(tmp_path)
    apply(root)
    from tools.audio.narration import verify
    clean = verify(root)
    assert clean["ok"] is True and clean["voiceover_tracks"] == 2
    (root / "07_AUDIO/narration/S001.wav").unlink()
    broken = verify(root)
    assert broken["ok"] is False
    assert any("S001" in e for e in broken["errors"])


# ---------------------------------------------------------------- loudness workflow

def test_auto_gain_targets_loudness_and_respects_true_peak(tmp_path):
    from tools.audio.narration import apply as apply_narration, resolve_ffmpeg
    if not resolve_ffmpeg():
        pytest.skip("ffmpeg unavailable")
    root = narration_project(tmp_path)
    for p in sorted((root / "07_AUDIO/narration").glob("*.wav")):
        write_wav(p, 1.5, amplitude=3000)
    report = apply_narration(root, measure=True, auto_gain=True)
    tracks = report["tracks_registered"]
    assert tracks, "no tracks registered"
    for t in tracks:
        assert t.get("gain_db", 0) > 0, f"auto-gain produced no gain: {t}"
        assert abs(t["measured_lufs"] + t["gain_db"] - (-16.0)) < 0.6, "gain should land on target"
        assert t["measured_true_peak_dbtp"] + t["gain_db"] <= -1.0 + 1e-6, "true-peak ceiling violated"
    assert not any("projected mix" in w for w in report["warnings"]), report["warnings"]


def test_loudness_warning_is_actionable_without_auto_gain(tmp_path):
    from tools.audio.narration import resolve_ffmpeg
    if not resolve_ffmpeg():
        pytest.skip("ffmpeg unavailable")
    root = narration_project(tmp_path)
    for p in sorted((root / "07_AUDIO/narration").glob("*.wav")):
        write_wav(p, 1.5, amplitude=3000)
    report = apply(root, measure=True)
    assert any("projected mix" in w and "--auto-gain" in w for w in report["warnings"]), report["warnings"]


def test_report_omits_unknown_voice_and_never_null_duration(tmp_path):
    from tools.audio.narration import _find_ffprobe
    root = narration_project(tmp_path)
    report = apply(root)  # no --voice on purpose
    assert "voice" not in report, "unknown voice must be omitted, not null"
    if _find_ffprobe():
        for t in report["tracks_registered"]:
            assert t.get("duration_seconds") is not None, f"null duration: {t}"


def test_reapply_preserves_voice_provenance(tmp_path):
    root = narration_project(tmp_path)
    apply(root, voice="voice-01")
    report = apply(root)  # re-apply without --voice must not erase it
    assert report.get("voice") == "voice-01"
    for t in report["tracks_registered"]:
        assert t.get("voice") == "voice-01", t


# ---------------------------------------------------------------- audio-aligned captions

def test_cues_snap_to_speech_spans():
    from tools.audio.narration import _cues_from_spans
    text = "One two three four. Five six seven eight."
    # two real speech segments with a long pause between them
    cues = _cues_from_spans(text, duration=2.4, offset=0.0, spans=[(0.3, 0.9), (1.5, 2.3)])
    assert len(cues) == 2
    assert abs(cues[0]["start"] - 0.3) < 1e-6, "cue must start at real speech onset, not 0"
    assert abs(cues[1]["start"] - 1.5) < 1e-6, "second cue must snap to the pause boundary"
    assert cues[0]["end"] <= 0.9 + 1e-6
    # fallback without spans: uniform estimate offset by shot start
    fallback = _cues_from_spans(text, duration=2.4, offset=1.0, spans=None)
    assert abs(fallback[0]["start"] - 1.0) < 1e-6


def test_speech_spans_detects_pause_pattern(tmp_path):
    import math
    from tools.audio.analyze_audio import speech_spans
    from tools.audio.narration import resolve_ffmpeg
    ffmpeg = resolve_ffmpeg()
    if not ffmpeg:
        pytest.skip("ffmpeg unavailable")
    path = tmp_path / "spans.wav"
    rate = 16000
    def tone(n, amp=9000):
        return [int(amp * math.sin(2 * math.pi * 440 * i / rate)) for i in range(n)]
    samples = tone(int(0.3 * rate)) + [0] * int(0.4 * rate) + tone(int(0.3 * rate))
    with wave.open(str(path), "w") as handle:
        handle.setnchannels(1); handle.setsampwidth(2); handle.setframerate(rate)
        handle.writeframes(b"".join(struct.pack("<h", s) for s in samples))
    spans = speech_spans(path, ffmpeg, noise_db=-38.0, min_silence=0.2)
    assert len(spans) == 2, spans
    assert abs(spans[0][0]) < 0.12 and abs(spans[0][1] - 0.3) < 0.15, spans
    assert abs(spans[1][0] - 0.7) < 0.15, spans


# ---------------------------------------------------------------- TTS provider wiring

def test_synthesize_via_installed_provider(tmp_path, monkeypatch):
    import tools.audio.providers as providers_mod
    from tools.audio.narration import synthesize

    class FakeTTS:
        provider_id = "fake_tts"
        def synthesize(self, segments, output_dir, options):
            results = []
            for seg in segments:
                p = Path(seg["output"])
                # honor the contract: write <shot_id>.<ext> into output_dir
                write_wav(p, 0.3)
                results.append({"path": p.name, "chars": len(seg["text"])})
            assert options.get("language") == "en"
            return results

    monkeypatch.setattr(providers_mod, "get_tts_provider", lambda pid: FakeTTS() if pid == "fake_tts" else (_ for _ in ()).throw(LookupError(f"no {pid}")))
    root = narration_project(tmp_path)
    # remove one file to force synthesis of exactly that shot
    (root / "07_AUDIO/narration/S002.wav").unlink()
    report = synthesize(root, "fake_tts")
    assert report["synthesized"] == ["S002"]  # shot ids (file stems)
    assert report["still_missing"] == []
    assert (root / "07_AUDIO/narration/S002.mp3").is_file()
    # idempotent: nothing missing now
    again = synthesize(root, "fake_tts")
    assert again["synthesized"] == [] and again["already_present"]


def test_synthesize_unknown_provider_lists_available(tmp_path, monkeypatch):
    import tools.audio.providers as providers_mod
    from tools.audio.narration import synthesize
    monkeypatch.setattr(providers_mod, "get_tts_provider",
                        lambda pid: (_ for _ in ()).throw(LookupError("No provider 'x' installed; available providers: a, b")))
    root = narration_project(tmp_path)
    (root / "07_AUDIO/narration/S002.wav").unlink()  # force the provider path
    with pytest.raises(PipelineError, match="available providers"):
        synthesize(root, "x")


# ---------------------------------------------------------------- approval semantics

def test_audio_registration_does_not_invalidate_storyboard_approval(tmp_path):
    root = narration_project(tmp_path)
    assert validate_approval(json.loads((root / "production_manifest.json").read_text())) == []
    apply(root, provider="arena_speech")
    assert validate_approval(json.loads((root / "production_manifest.json").read_text())) == [], \
        "audio_tracks/subtitles must not re-gate an approved storyboard"
    # Shot-level edits still invalidate.
    manifest = json.loads((root / "production_manifest.json").read_text())
    manifest["shots"][0]["detailed_visual_direction"] = "changed after approval"
    (root / "production_manifest.json").write_text(json.dumps(manifest), encoding="utf-8")
    assert validate_approval(json.loads((root / "production_manifest.json").read_text())) != []


def test_loudness_measured_when_ffmpeg_available(tmp_path):
    root = narration_project(tmp_path)
    from tools.audio.narration import resolve_ffmpeg
    if not resolve_ffmpeg():
        pytest.skip("ffmpeg unavailable for loudness measurement")
    report = apply(root, measure=True)
    entries = report["tracks_registered"]
    assert all("measured_lufs" in t for t in entries), report["warnings"]


# ---------------------------------------------------------------- re-apply safety

def test_reapply_preserves_deliberate_gain(tmp_path):
    root = narration_project(tmp_path)
    apply(root, provider="arena_speech")
    manifest_path = root / "production_manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    for t in manifest["audio_tracks"]:
        if t.get("kind") == "voiceover":
            t["gain_db"] = 3.4
    manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
    apply(root, provider="arena_speech", voice="voice-01")
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    voiceovers = [t for t in manifest["audio_tracks"] if t.get("kind") == "voiceover"]
    assert len(voiceovers) == 2
    assert all(t.get("gain_db") == 3.4 for t in voiceovers), \
        "re-apply must not silently reset the deliberate gain decision"


def test_reapply_preserves_manual_caption_edits(tmp_path):
    root = narration_project(tmp_path)
    apply(root, provider="arena_speech")
    srt = root / "07_AUDIO/captions.srt"
    custom = srt.read_text(encoding="utf-8").replace("artifact", "ARTIFACT-EDIT")
    srt.write_text(custom, encoding="utf-8")
    report = apply(root, provider="arena_speech")
    assert "ARTIFACT-EDIT" in srt.read_text(encoding="utf-8"), "manual cue edit was clobbered"
    assert any("preserved" in w for w in report["warnings"])
    forced = apply(root, provider="arena_speech", force_captions=True)
    assert "ARTIFACT-EDIT" not in srt.read_text(encoding="utf-8"), "--force-captions must regenerate"
    assert forced["captions"]["written"] is True


def test_duplicate_narration_files_warn(tmp_path):
    root = narration_project(tmp_path)
    # second extension for the same shot id must not win silently
    (root / "07_AUDIO/narration/S001.mp3").write_bytes(
        (root / "07_AUDIO/narration/S001.wav").read_bytes()
    )
    report = apply(root, provider="arena_speech")
    dup = [w for w in report["warnings"] if "multiple narration files" in w and "S001" in w]
    assert dup, report["warnings"]
    assert "S001.wav" in dup[0] and "S001.mp3" in dup[0]
