"""Audio mix chain (adelay/gain/amix) and QC loudness/silence guards.

These tests exercise the real FFmpeg filter chain from ``assemble_video.build_command``
plus the QC loudness guards in ``validate_final_video``. They need FFmpeg (PATH or the
imageio-ffmpeg bundled binary) and ffprobe; both resolve via the pipeline's own helpers.
"""
from __future__ import annotations

import json
import math
import re
import struct
import subprocess
import sys
import wave
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from tools.rendering.assemble_video import build_command  # noqa: E402


def _ffmpeg() -> str | None:
    from tools.audio.narration import resolve_ffmpeg
    return resolve_ffmpeg()


def _ffprobe() -> str | None:
    from tools.validation.render_output import find_ffprobe
    return find_ffprobe()


FFMPEG = _ffmpeg()
FFPROBE = _ffprobe()
pytestmark = pytest.mark.skipif(not (FFMPEG and FFPROBE), reason="ffmpeg/ffprobe unavailable")

FPS, DURATION, W, H = 24, 1.0, 64, 64
SHOT_FRAMES = 12  # two shots: [0,12) and [12,24)


def _cfg() -> dict:
    return {
        "project_name": "audio-mix-test",
        "duration_seconds": DURATION,
        "width": W,
        "height": H,
        "fps": FPS,
        "total_frames": int(FPS * DURATION),
        "audio": {"enabled": True, "sample_rate": 48000},
        "subtitles": {"enabled": False, "format": "srt", "file": None, "burn_in": False},
        "export": {"container": "mp4", "video_codec": "libx264", "audio_codec": "aac", "pixel_format": "yuv420p"},
    }


def _manifest(track: dict, subtitles: dict | None = None) -> dict:
    return {
        "schema_version": 2,
        "shots": [
            {"shot_id": "S001", "start_frame": 0, "end_frame": SHOT_FRAMES,
             "output": "08_RENDERS/S001.mp4"},
            {"shot_id": "S002", "start_frame": SHOT_FRAMES, "end_frame": int(FPS * DURATION),
             "output": "08_RENDERS/S002.mp4"},
        ],
        "audio_tracks": [track],
        "subtitles": subtitles,
        "export": {"path": "10_EXPORTS/final.mp4"},
    }


def _make_shots(root: Path) -> None:
    for shot_id, color in (("S001", "red"), ("S002", "blue")):
        out = root / "08_RENDERS" / f"{shot_id}.mp4"
        out.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(
            [FFMPEG, "-hide_banner", "-y", "-f", "lavfi",
             "-i", f"color=c={color}:s={W}x{H}:d={SHOT_FRAMES / FPS}:r={FPS}",
             "-c:v", "libx264", "-pix_fmt", "yuv420p", str(out)],
            check=True, capture_output=True,
        )


def _make_wav(path: Path, seconds: float = 0.35, amp: int = 4000, silent: bool = False) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    rate = 48000
    count = int(rate * seconds)
    with wave.open(str(path), "w") as handle:
        handle.setnchannels(1)
        handle.setsampwidth(2)
        handle.setframerate(rate)
        frames = b"".join(
            struct.pack("<h", 0 if silent else int(amp * math.sin(2 * math.pi * 440.0 * i / rate)))
            for i in range(count)
        )
        handle.writeframes(frames)


def _build(root: Path, track: dict, subtitles: dict | None = None) -> Path:
    (root / "project.json").write_text(json.dumps(_cfg()), encoding="utf-8")
    (root / "production_manifest.json").write_text(json.dumps(_manifest(track, subtitles)), encoding="utf-8")
    _make_shots(root)
    out = root / "10_EXPORTS" / "final.mp4"
    out.parent.mkdir(parents=True, exist_ok=True)
    cmd = build_command(root, _cfg(), _manifest(track, subtitles), out, FFMPEG)
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    assert proc.returncode == 0, f"assemble failed: {proc.stdout[-1500:]}"
    assert out.is_file() and out.stat().st_size > 1024
    return out


def _af(path: Path, af: str, ss: float | None = None, dur: float | None = None) -> str:
    cmd = [FFMPEG, "-hide_banner", "-nostats"]
    if ss is not None:
        cmd += ["-ss", str(ss)]
    if dur is not None:
        cmd += ["-t", str(dur)]
    cmd += ["-i", str(path), "-af", af, "-f", "null", "-"]
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    return proc.stderr


def _volume(af_output: str) -> tuple[float, float]:
    mean = re.search(r"mean_volume:\s*(-?[0-9.]+)\s*dB", af_output)
    peak = re.search(r"max_volume:\s*(-?[0-9.]+)\s*dB", af_output)
    assert mean and peak, af_output[-800:]
    return float(mean.group(1)), float(peak.group(1))


def test_track_is_delayed_to_its_shot_offset(tmp_path):
    root = tmp_path / "proj"
    root.mkdir()
    wav = root / "07_AUDIO/narration/S002.wav"
    _make_wav(wav, seconds=0.35, amp=4000)
    out = _build(root, {"path": "07_AUDIO/narration/S002.wav", "kind": "music",
                        "start_seconds": SHOT_FRAMES / FPS})
    # audio stream present
    probe = subprocess.run(
        [FFPROBE, "-v", "error", "-show_streams", "-of", "json", str(out)],
        capture_output=True, text=True, check=True,
    )
    streams = json.loads(probe.stdout)["streams"]
    assert any(s.get("codec_type") == "audio" for s in streams)
    # before the 0.5 s offset: silence; after: the tone
    _, pre_peak = _volume(_af(out, "volumedetect", ss=0.0, dur=0.42))
    assert pre_peak < -50, f"audio leaked before its start_seconds (max {pre_peak} dB)"
    _, post_peak = _volume(_af(out, "volumedetect", ss=0.58, dur=0.33))
    assert post_peak > -40, f"track missing after its offset (max {post_peak} dB)"


def test_gain_db_shifts_the_mix_level(tmp_path):
    means = {}
    for gain in (0.0, 6.0):
        root = tmp_path / f"gain{int(gain)}"
        root.mkdir()
        wav = root / "07_AUDIO/narration/S002.wav"
        _make_wav(wav, seconds=0.35, amp=4000)
        out = _build(root, {"path": "07_AUDIO/narration/S002.wav", "kind": "music",
                            "start_seconds": SHOT_FRAMES / FPS, "gain_db": gain})
        mean, _ = _volume(_af(out, "volumedetect", ss=0.58, dur=0.33))
        means[gain] = mean
    delta = means[6.0] - means[0.0]
    assert abs(delta - 6.0) <= 1.2, f"gain_db=6 produced {delta:.2f} dB shift (means {means})"


def test_source_audio_of_imported_clips_is_flagged_not_dropped_silently(tmp_path):
    """A shot source that carries audio must produce an explicit assembler warning."""
    from tools.rendering.assemble_video import _source_audio_warnings

    root = tmp_path / "proj"
    root.mkdir()
    out = root / "08_RENDERS" / "S001.mp4"
    out.parent.mkdir(parents=True, exist_ok=True)
    # clip WITH audio
    subprocess.run(
        [FFMPEG, "-hide_banner", "-y",
         "-f", "lavfi", "-i", f"color=c=red:s={W}x{H}:d=0.5:r={FPS}",
         "-f", "lavfi", "-i", "sine=frequency=440:duration=0.5",
         "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", str(out)],
        check=True, capture_output=True,
    )
    warnings = _source_audio_warnings(root, [{"shot_id": "S001", "output": "08_RENDERS/S001.mp4"}])
    assert len(warnings) == 1 and "will NOT be included" in warnings[0] and "S001" in warnings[0]
    # silent clip -> no warning
    out2 = root / "08_RENDERS" / "S002.mp4"
    subprocess.run(
        [FFMPEG, "-hide_banner", "-y", "-f", "lavfi",
         "-i", f"color=c=blue:s={W}x{H}:d=0.5:r={FPS}",
         "-c:v", "libx264", "-pix_fmt", "yuv420p", str(out2)],
        check=True, capture_output=True,
    )
    assert _source_audio_warnings(root, [{"shot_id": "S002", "output": "08_RENDERS/S002.mp4"}]) == []


def test_qc_passes_audible_audio_and_fails_silent_audio(tmp_path):
    from tools.validation.validate_final_video import validate_project

    # audible voiceover project -> silence guard passes, loudness window measured.
    # amp 12000 puts the 440 Hz tone inside the -19..-13 LUFS delivery window.
    loud = tmp_path / "loud"
    loud.mkdir()
    wav = loud / "07_AUDIO/narration/S002.wav"
    _make_wav(wav, seconds=0.35, amp=12000)
    # captions aligned to the track: speech starts at 0.5s (track offset) and ends 0.85s.
    # The SRT must exist before assembly so it is muxed into the export.
    (loud / "07_AUDIO/captions.srt").parent.mkdir(parents=True, exist_ok=True)
    (loud / "07_AUDIO/captions.srt").write_text(
        "1\n00:00:00,500 --> 00:00:00,850\nAligned caption.\n", encoding="utf-8")
    subs = {"enabled": True, "format": "srt", "file": "07_AUDIO/captions.srt", "burn_in": False}
    _build(loud, {"path": "07_AUDIO/narration/S002.wav", "kind": "voiceover",
                  "start_seconds": SHOT_FRAMES / FPS}, subtitles=subs)
    report = validate_project(loud, FFPROBE, FFMPEG)
    by_name = {c["check"]: c for c in report["checks"]}
    assert by_name["audio_silence"]["passed"], by_name["audio_silence"]
    assert "audio_loudness" in by_name and "audio_true_peak" in by_name
    assert by_name["caption_sync"]["passed"], by_name["caption_sync"]
    assert report["passed"], report["errors"]

    # same project with captions shifted 1.5 s late -> QC must fail caption_sync
    (loud / "07_AUDIO/captions.srt").write_text(
        "1\n00:00:02,000 --> 00:00:02,350\nLate caption.\n", encoding="utf-8")
    drifted = validate_project(loud, FFPROBE, FFMPEG)
    assert not drifted["passed"]
    assert any(e.startswith("caption_sync") for e in drifted["errors"]), drifted["errors"]

    # three voiceover tracks with wide gaps: track 1's speech runs past the midpoint
    # toward track 2 — its late cue must stay attributed to track 1 (regression:
    # midpoint splitting stole it and failed caption_sync)
    three = tmp_path / "three_tracks"
    (three / "07_AUDIO/narration").mkdir(parents=True)
    _make_wav(three / "07_AUDIO/narration/S001.wav", seconds=1.6)   # speech 0.0 -> 1.6 s
    _make_wav(three / "07_AUDIO/narration/S002.wav", seconds=0.4)   # speech 2.0 -> 2.4 s
    _make_wav(three / "07_AUDIO/narration/S003.wav", seconds=0.4)   # speech 4.0 -> 4.4 s
    (three / "07_AUDIO/captions.srt").write_text(
        "1\n00:00:00,000 --> 00:00:00,500\nOpening phrase.\n\n"
        "2\n00:00:01,200 --> 00:00:01,600\nLate phrase of track one.\n\n"
        "3\n00:00:02,000 --> 00:00:02,400\nTrack two phrase.\n\n"
        "4\n00:00:04,000 --> 00:00:04,400\nTrack three phrase.\n", encoding="utf-8")
    _build(three, {"path": "07_AUDIO/narration/S001.wav", "kind": "voiceover",
                   "start_seconds": 0.0, "shot_id": "S001"},
           subtitles={"enabled": True, "format": "srt", "file": "07_AUDIO/captions.srt", "burn_in": False})
    mp3t = three / "production_manifest.json"
    man3 = json.loads(mp3t.read_text(encoding="utf-8"))
    man3["audio_tracks"] += [
        {"path": "07_AUDIO/narration/S002.wav", "kind": "voiceover",
         "start_seconds": 2.0, "shot_id": "S002"},
        {"path": "07_AUDIO/narration/S003.wav", "kind": "voiceover",
         "start_seconds": 4.0, "shot_id": "S003"}]
    mp3t.write_text(json.dumps(man3), encoding="utf-8")
    report3 = validate_project(three, FFPROBE, FFMPEG)
    sync3 = [c for c in report3["checks"] if c["check"] == "caption_sync"][0]
    assert sync3["passed"], sync3["detail"]

    # digitally silent voiceover -> QC must FAIL (the pre-fix behaviour passed this)
    silent = tmp_path / "silent"
    silent.mkdir()
    wav = silent / "07_AUDIO/narration/S002.wav"
    _make_wav(wav, seconds=0.35, silent=True)
    _build(silent, {"path": "07_AUDIO/narration/S002.wav", "kind": "voiceover",
                    "start_seconds": SHOT_FRAMES / FPS})
    bad = validate_project(silent, FFPROBE, FFMPEG)
    assert not bad["passed"], "silent audio must not pass QC"
    assert any(e.startswith("audio_silence") for e in bad["errors"]), bad["errors"]
