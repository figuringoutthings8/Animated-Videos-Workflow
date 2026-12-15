"""Register agent-synthesized narration: per-shot audio_tracks, loudness report, captions.

Synthesis happens OUTSIDE this module — the agent's platform speech model (the best TTS
available in the agent sandbox) or an installed ``animated_videos.tts_providers`` entry
point writes one file per shot::

    07_AUDIO/narration/<SHOT_ID>.(mp3|wav|m4a|ogg|flac|aac)

This module is the deterministic file-side half: discover those files, probe durations,
register ``audio_tracks`` aligned to each shot's start frame, measure loudness (measurement
only — nothing is auto-normalized or time-stretched), generate phrase-estimate caption cues
from each shot's approved ``subtitle_text``, and warn when narration overruns its window.

Typical use (after storyboard approval, before assemble)::

    python3 tools/audio/narration.py apply --project projects/EPISODE \\
        --provider arena_speech --voice voice-00
    python3 tools/audio/narration.py verify --project projects/EPISODE

Approval note: ``audio_tracks`` and ``subtitles`` are excluded from the approval digest
(see ``tools/pipeline/approval.py``) because they are post-approval production additions
that do not alter approved shots, timing, or visuals.
"""
from __future__ import annotations

import argparse
import json
import math
import shutil
import subprocess
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from tools.pipeline.core import (  # noqa: E402
    PipelineError,
    manifest_path,
    project_config,
    read_manifest,
    validate_config,
    validate_manifest,
)

VOICE_EXTENSIONS = {"mp3", "wav", "m4a", "ogg", "flac", "aac"}
NARRATION_DIR = "07_AUDIO/narration"
CAPTIONS_FILE = "07_AUDIO/captions.srt"
TARGET_LUFS = -16.0
TARGET_TRUE_PEAK = -1.0
OVERRUN_TOLERANCE_SECONDS = 0.15


def _find_ffprobe() -> str | None:
    from tools.validation.render_output import find_ffprobe
    return find_ffprobe()


def probe_duration(path: Path) -> float | None:
    """Return media duration in seconds, or None when ffprobe is unavailable/fails."""
    exe = _find_ffprobe()
    if not exe:
        return None
    try:
        proc = subprocess.run(
            [exe, "-v", "error", "-show_entries", "format=duration", "-of", "json", str(path)],
            capture_output=True, text=True, timeout=30,
        )
        if proc.returncode != 0:
            return None
        value = float(json.loads(proc.stdout).get("format", {}).get("duration") or 0)
        return value if value > 0 else None
    except (OSError, subprocess.TimeoutExpired, ValueError, json.JSONDecodeError):
        return None


def resolve_ffmpeg(explicit: str | None = None) -> str | None:
    if explicit:
        return explicit if (Path(explicit).is_file() or shutil.which(explicit)) else None
    found = shutil.which("ffmpeg")
    if found:
        return found
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        return None


def _shot_window_seconds(shot: dict, fps: float) -> float:
    return (shot["end_frame"] - shot["start_frame"]) / float(fps)


def find_narration_files(project_root: Path, shot_ids: set[str]) -> tuple[dict[str, Path], list[str]]:
    """Map ``<SHOT_ID>`` files in 07_AUDIO/narration to shots; return (found, unmatched_names)."""
    directory = project_root / NARRATION_DIR
    found: dict[str, Path] = {}
    unmatched: list[str] = []
    if not directory.is_dir():
        return found, unmatched
    for path in sorted(directory.iterdir()):
        if not path.is_file() or path.suffix.lstrip(".").lower() not in VOICE_EXTENSIONS:
            continue
        if path.stem in shot_ids:
            found[path.stem] = path
        else:
            unmatched.append(path.name)
    return found, unmatched


def _measure_loudness(path: Path, ffmpeg: str | None) -> tuple[dict | None, str | None]:
    if not ffmpeg:
        return None, "ffmpeg unavailable; loudness not measured"
    try:
        from tools.audio.analyze_audio import analyze
        result = analyze(path, ffmpeg=ffmpeg, target_i=TARGET_LUFS, target_tp=TARGET_TRUE_PEAK)
        return result, None
    except Exception as exc:  # measurement is best-effort; never blocks registration
        return None, f"loudness measurement failed: {exc}"


def _cues_from_spans(text: str, duration: float, offset: float, spans: list[tuple[float, float]] | None) -> list[dict]:
    """Caption cues anchored to real speech spans (falls back to a uniform estimate).

    ``spans`` are speech regions inside the narration file. Phrase boundaries are
    snapped to actual pauses, and lead-in/trailing silence is excluded, so captions
    appear when the words are spoken instead of drifting with a word-count guess.
    """
    from tools.subtitles.captions import estimate_caption_cues, phrase_units

    total = float(duration)
    phrases = phrase_units(text)
    if not phrases:
        return []

    def _fallback() -> list[dict]:
        return [
            {"start": offset + c["start"], "end": min(offset + c["end"], offset + total), "text": c["text"]}
            for c in estimate_caption_cues(text, duration)
        ]

    if not spans:
        return _fallback()
    # Merge blip spans (<0.12 s) into a neighbour so micro-pauses don't split phrases.
    cleaned: list[list[float]] = []
    for s, e in sorted((list(s) for s in spans), key=lambda x: x[0]):
        if cleaned and (e - s) < 0.12:
            cleaned[-1][1] = max(cleaned[-1][1], e)
        elif cleaned and (s - cleaned[-1][1]) < 0.12:
            cleaned[-1][1] = max(cleaned[-1][1], e)
        else:
            cleaned.append([s, e])
    if not cleaned:
        return _fallback()
    # Clamp into the file window (silence detection can round past the very end).
    cleaned = [[max(0.0, min(s, total)), max(0.0, min(e, total))] for s, e in cleaned if e > s]
    if not cleaned or cleaned[0][0] > total - 0.05:
        return _fallback()

    # Allocate phrases to spans: >=1 per span when possible (merge shortest spans if
    # there are more pauses than phrases), otherwise distribute the remainder by span
    # duration (largest remainder) so each segment's phrases sit inside real speech.
    spans_list = [tuple(x) for x in cleaned]
    while len(spans_list) > len(phrases):
        durations_ = [e - s for s, e in spans_list]
        i = durations_.index(min(durations_))
        j = i - 1 if i > 0 else i + 1
        merged = (min(spans_list[i][0], spans_list[j][0]), max(spans_list[i][1], spans_list[j][1]))
        spans_list = [sp for k, sp in enumerate(spans_list) if k not in {i, j}] + [merged]
        spans_list.sort()
    counts = [1] * len(spans_list)
    remaining = len(phrases) - len(spans_list)
    if remaining > 0:
        durs = [e - s for s, e in spans_list]
        total_d = sum(durs) or 1.0
        raw = [remaining * d / total_d for d in durs]
        add = [int(x) for x in raw]
        for idx in sorted(range(len(raw)), key=lambda i: raw[i] - add[i], reverse=True)[: remaining - sum(add)]:
            add[idx] += 1
        counts = [c + a for c, a in zip(counts, add)]

    cues: list[dict] = []
    phrase_i = 0
    for (s, e), count in zip(spans_list, counts):
        group = phrases[phrase_i : phrase_i + count]
        phrase_i += count
        if not group:
            continue
        weights = [max(1, len(p.split())) for p in group]
        span_dur = max(0.01, e - s)
        cursor = s
        for gi, (phrase, w) in enumerate(zip(group, weights)):
            end = e if gi == len(group) - 1 else cursor + span_dur * w / sum(weights)
            start, end = offset + cursor, offset + end
            if end > offset + total:
                end = offset + total
            if start < offset + total and end > start:
                cues.append({"start": start, "end": end, "text": phrase})
            cursor = (end - offset)
    return cues


def _build_cues(
    manifest: dict,
    cfg: dict,
    durations: dict[str, float | None],
    files: dict[str, Path] | None = None,
    ffmpeg: str | None = None,
) -> list[dict]:
    fps = float(cfg["fps"])
    total = float(cfg["duration_seconds"])
    cues: list[dict] = []
    for shot in manifest.get("shots", []):
        text = (shot.get("subtitle_text") or shot.get("narration") or "").strip()
        if not text or shot["shot_id"] not in durations:
            continue
        sid = shot["shot_id"]
        duration = durations[sid] or _shot_window_seconds(shot, fps)
        offset = shot["start_frame"] / fps
        spans = None
        if files and ffmpeg and sid in files:
            try:
                from tools.audio.analyze_audio import speech_spans
                spans = speech_spans(files[sid], ffmpeg)
            except Exception:
                spans = None  # measurement is best-effort; uniform estimate still works
        for cue in _cues_from_spans(text, duration, offset, spans):
            start = cue["start"]
            end = min(cue["end"], total)
            if start >= total:
                continue
            cues.append({"start": start, "end": end, "text": cue["text"]})
    return cues


def apply(
    project_root: Path,
    provider: str | None = None,
    voice: str | None = None,
    captions: bool = True,
    partial: bool = False,
    measure: bool = True,
    ffmpeg: str | None = None,
    force_captions: bool = False,
    auto_gain: bool = False,
) -> dict:
    """Register narration files as voiceover tracks (+ captions). Idempotent per shot.

    Deliberate ``gain_db`` decisions and manually edited ``captions.srt`` files survive
    re-applies; pass ``force_captions=True`` to regenerate cues from ``subtitle_text``.
    Pass ``auto_gain=True`` to opt in to a computed ``gain_db`` that lands the mix on
    the loudness target (speech is otherwise never auto-normalized).
    """
    project_root = Path(project_root)
    cfg = project_config(project_root)
    manifest = read_manifest(project_root)
    fps = float(cfg["fps"])
    shots = manifest.get("shots", [])
    shot_ids = {s["shot_id"] for s in shots}
    narratable = {s["shot_id"] for s in shots if (s.get("subtitle_text") or s.get("narration") or "").strip()}

    files, unmatched = find_narration_files(project_root, shot_ids)
    missing = sorted(narratable - set(files))
    if missing and not partial:
        raise PipelineError(
            f"Missing narration files in {NARRATION_DIR}/ for shots: {', '.join(missing)}. "
            "Synthesize them first (one file per shot, named <SHOT_ID>.<ext>), or pass --partial."
        )

    applicable = narratable & set(files)
    stale = {
        t.get("shot_id")
        for t in manifest.get("audio_tracks", [])
        if t.get("kind") == "voiceover" and (t.get("shot_id") in narratable or str(t.get("path", "")).startswith(NARRATION_DIR))
    }
    kept_tracks = [
        t for t in manifest.get("audio_tracks", [])
        if not (t.get("kind") == "voiceover" and t.get("shot_id") in stale)
    ]

    ffmpeg_exe = resolve_ffmpeg(ffmpeg) if measure else None
    warnings: list[str] = []
    # Preserve deliberate mix decisions across re-applies: gain_db is a human judgment
    # recorded once (see apply warnings) and must survive file re-registration.
    prior_gain = {
        t.get("shot_id"): t.get("gain_db")
        for t in manifest.get("audio_tracks", [])
        if t.get("kind") == "voiceover" and t.get("shot_id") and t.get("gain_db") is not None
    }
    # Same for voice provenance: a re-apply without --voice must not erase it.
    prior_voice = {
        t.get("shot_id"): t.get("voice")
        for t in manifest.get("audio_tracks", [])
        if t.get("kind") == "voiceover" and t.get("shot_id") and t.get("voice")
    }
    resolved_voice = voice or next(iter(prior_voice.values()), None)
    # First-match-wins is silent without this: flag duplicate files for one shot.
    narration_dir = project_root / NARRATION_DIR
    by_shot: dict[str, list[str]] = {}
    if narration_dir.is_dir():
        for p in sorted(narration_dir.iterdir()):
            if p.is_file() and p.suffix.lstrip(".").lower() in VOICE_EXTENSIONS and p.stem in shot_ids:
                by_shot.setdefault(p.stem, []).append(p.name)
    for sid, names in sorted(by_shot.items()):
        if len(names) > 1 and sid in files:
            warnings.append(
                f"{sid}: multiple narration files {names}; using {files[sid].name} — delete the extras"
            )
    durations: dict[str, float | None] = {}
    new_tracks: list[dict] = []
    for shot in shots:
        sid = shot["shot_id"]
        if sid not in applicable:
            continue
        path = files[sid]
        rel = path.relative_to(project_root).as_posix() if path.is_relative_to(project_root) else str(path)
        duration = probe_duration(path)
        durations[sid] = duration
        window = _shot_window_seconds(shot, fps)
        entry = {
            "path": rel,
            "kind": "voiceover",
            "start_seconds": round(shot["start_frame"] / fps, 6),
            "shot_id": sid,
            "provider": provider or "unspecified",
        }
        if duration:
            entry["duration_seconds"] = round(duration, 3)
        track_voice = voice or prior_voice.get(sid)
        if track_voice:
            entry["voice"] = track_voice
        if prior_gain.get(sid) is not None:
            entry["gain_db"] = prior_gain[sid]
        if duration and duration > window + OVERRUN_TOLERANCE_SECONDS:
            warnings.append(
                f"{sid}: narration {duration:.2f}s overruns its {window:.2f}s shot window by "
                f"{duration - window:.2f}s and will overlap the next voiceover — shorten the text or regenerate"
            )
        measured, note = _measure_loudness(path, ffmpeg_exe)
        if note:
            warnings.append(f"{sid}: {note}")
        if measured:
            entry["measured_lufs"] = round(measured["integrated_lufs"], 2)
            entry["measured_true_peak_dbtp"] = round(measured["true_peak_dbtp"], 2)
            if measured.get("clipping_risk"):
                warnings.append(f"{sid}: clipping risk (true peak {measured['true_peak_dbtp']:.2f} dBTP) — regenerate or reduce gain deliberately")
            elif auto_gain:
                # Opt-in: compute the gain that lands this track on target, capped so
                # the true peak still respects the delivery ceiling.
                desired = TARGET_LUFS - measured["integrated_lufs"]
                headroom = TARGET_TRUE_PEAK - measured["true_peak_dbtp"]
                gain = round(min(desired, headroom), 1)
                if gain > 0:
                    entry["gain_db"] = gain
                    if desired - gain > 0.5:
                        warnings.append(
                            f"{sid}: auto-gain capped at {gain:+.1f} dB by true-peak headroom "
                            f"({desired:+.1f} dB requested) — lower the source level for more"
                        )
            elif abs(measured["integrated_lufs"] - TARGET_LUFS) > 2.0:
                warnings.append(
                    f"{sid}: measured {measured['integrated_lufs']:.1f} LUFS vs {TARGET_LUFS:.0f} target — "
                    "set a deliberate gain_db, or rerun with --auto-gain; speech is never auto-normalized by default"
                )
        new_tracks.append(entry)

    # Systematic rate drift: if every shot's narration is consistently longer or
    # shorter than its planned window, the whole video will feel rushed or dragged.
    ratios = [
        (dur / _shot_window_seconds(next(s for s in shots if s["shot_id"] == sid), fps))
        for sid, dur in ((t["shot_id"], t.get("duration_seconds")) for t in new_tracks)
        if dur and sid in {s["shot_id"] for s in shots}
    ]
    if len(ratios) >= 2:
        avg_ratio = sum(ratios) / len(ratios)
        wpm = (cfg.get("storyboard", {}) or {}).get("speaking_rate_wpm", 145)
        if all(r > 1.08 for r in ratios):
            warnings.append(
                f"systematic timing drift: narration runs ~{(avg_ratio - 1) * 100:.0f}% longer than every shot window "
                f"at {wpm} wpm — visuals/captions will feel hurried; consider regenerating speech at a lower rate "
                "or re-planning duration before final delivery"
            )
        elif all(r < 0.92 for r in ratios):
            warnings.append(
                f"systematic timing drift: narration runs ~{(1 - avg_ratio) * 100:.0f}% shorter than every shot window "
                f"at {wpm} wpm — shots will hold dead air; consider regenerating speech at a higher rate "
                "or re-planning duration before final delivery"
            )

    # Projected mix loudness: QC gates the DELIVERED mix, so tell the user now if
    # it will miss the window instead of failing at the end of the pipeline.
    voiced = [t for t in new_tracks if t.get("measured_lufs") is not None]
    if voiced:
        try:
            qc_path = REPO_ROOT / "config" / "quality_control.json"
            qc_policy = json.loads(qc_path.read_text(encoding="utf-8")) if qc_path.is_file() else {}
        except Exception:
            qc_policy = {}
        lo = float(qc_policy.get("audio_loudness_min_lufs", -19.0))
        hi = float(qc_policy.get("audio_loudness_max_lufs", -13.0))
        num = sum(
            (t.get("duration_seconds") or 1.0)
            * 10 ** ((t["measured_lufs"] + float(t.get("gain_db") or 0)) / 10)
            for t in voiced
        )
        den = sum((t.get("duration_seconds") or 1.0) for t in voiced)
        projected = 10 * math.log10(num / den) if den > 0 else None
        if projected is not None and not (lo <= projected <= hi):
            suggested = round(TARGET_LUFS - projected, 1)
            warnings.append(
                f"projected mix {projected:.1f} LUFS falls outside the QC window {lo:g}..{hi:g} — "
                f"rerun with --auto-gain (or set gain_db ≈ {suggested:+.1f} dB on each voiceover track) "
                "before assemble/QC"
            )

    manifest["audio_tracks"] = kept_tracks + new_tracks
    cfg.setdefault("audio", {})["enabled"] = True

    captions_report = None
    if captions and new_tracks:
        from tools.subtitles.captions import write_captions
        cues = _build_cues(manifest, cfg, durations, files=files, ffmpeg=ffmpeg_exe)
        if cues:
            out_path = project_root / CAPTIONS_FILE
            tmp_path = project_root / (CAPTIONS_FILE + ".tmp")
            write_captions(cues, tmp_path, "srt")
            generated = tmp_path.read_text(encoding="utf-8")
            existing = out_path.read_text(encoding="utf-8") if out_path.is_file() else None
            written = False
            if existing is None or force_captions:
                out_path.write_text(generated, encoding="utf-8")
                written = True
            elif existing != generated:
                warnings.append(
                    f"{CAPTIONS_FILE} differs from the phrase-estimate and was preserved "
                    "(manual cue edits are kept); pass --force-captions to regenerate"
                )
            tmp_path.unlink(missing_ok=True)
            burn_in = cfg.get("subtitles", {}).get("burn_in", True)
            manifest["subtitles"] = {"enabled": True, "format": "srt", "file": CAPTIONS_FILE, "burn_in": burn_in}
            cfg.setdefault("subtitles", {}).update({"enabled": True, "format": "srt", "file": CAPTIONS_FILE, "burn_in": burn_in})
            timing = (
                "anchored to measured speech spans; verify against the audio"
                if files and ffmpeg_exe
                else "phrase-estimated from approved subtitle_text (no speech measurement available); verify against the audio"
            )
            captions_report = {"path": CAPTIONS_FILE, "cue_count": len(cues), "written": written, "timing": timing}

    errors = validate_config(cfg) + validate_manifest(manifest, cfg)
    if errors:
        raise PipelineError("Narration registration would produce an invalid project: " + "; ".join(errors))

    (project_root / "project.json").write_text(json.dumps(cfg, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    manifest_path(project_root).write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    report = {
        "project": str(project_root),
        "tracks_registered": new_tracks,
        "captions": captions_report,
        "missing_shots": missing,
        "unmatched_files": unmatched,
        "warnings": warnings,
        "provider": provider or "unspecified",
    }
    # Omit unknown fields rather than emitting JSON nulls.
    if resolved_voice:
        report["voice"] = resolved_voice
    return report


def synthesize(project_root: Path, provider_id: str, voice: str | None = None) -> dict:
    """Generate missing narration files via an installed ``animated_videos.tts_providers`` entry.

    File-side synthesis (the agent's platform speech) stays outside this module; this
    command closes the loop for users who installed a TTS provider package instead.
    Existing files are kept (idempotent); afterwards run ``apply`` to register.
    """
    project_root = Path(project_root)
    cfg = project_config(project_root)
    manifest = read_manifest(project_root)
    shots = manifest.get("shots", [])
    shot_ids = {s["shot_id"] for s in shots}
    narratable = {
        s["shot_id"]: (s.get("subtitle_text") or s.get("narration") or "").strip()
        for s in shots
    }
    narratable = {k: v for k, v in narratable.items() if v}
    found, _ = find_narration_files(project_root, shot_ids)
    missing = sorted(set(narratable) - set(found))
    if not missing:
        return {
            "project": str(project_root), "provider": provider_id,
            "synthesized": [], "already_present": sorted(found), "still_missing": [],
            "hint": "All narration files present; run narration.py apply to register them.",
        }
    from tools.audio.providers import get_tts_provider
    try:
        provider = get_tts_provider(provider_id)
    except LookupError as exc:
        raise PipelineError(str(exc)) from exc
    directory = project_root / NARRATION_DIR
    directory.mkdir(parents=True, exist_ok=True)
    segments = [
        {"shot_id": sid, "text": narratable[sid], "output": str(directory / f"{sid}.mp3")}
        for sid in missing
    ]
    options = {
        "language": cfg.get("language", "en"),
        "voice": voice,
        "speaking_rate_wpm": (cfg.get("storyboard", {}) or {}).get("speaking_rate_wpm"),
    }
    try:
        provider.synthesize(segments, directory, options)
    except NotImplementedError as exc:
        raise PipelineError(f"Provider {provider_id!r} does not implement synthesize(): {exc}") from exc
    except Exception as exc:
        raise PipelineError(f"Provider {provider_id!r} failed to synthesize: {exc}") from exc
    after, _ = find_narration_files(project_root, shot_ids)
    still_missing = sorted(set(narratable) - set(after))
    return {
        "project": str(project_root), "provider": provider_id,
        "synthesized": sorted(set(after) - set(found)),
        "still_missing": still_missing,
        "hint": "Run narration.py apply to register the files." if not still_missing
                else "Some shots still have no file; check the provider's output naming (<SHOT_ID>.<ext>).",
    }


def verify(project_root: Path) -> dict:
    """Check narration coverage, alignment and mix metadata without modifying anything."""
    project_root = Path(project_root)
    cfg = project_config(project_root)
    manifest = read_manifest(project_root)
    fps = float(cfg["fps"])
    tracks = {t.get("shot_id"): t for t in manifest.get("audio_tracks", []) if t.get("kind") == "voiceover" and t.get("shot_id")}
    errors: list[str] = []
    warnings: list[str] = []
    for shot in manifest.get("shots", []):
        text = (shot.get("subtitle_text") or shot.get("narration") or "").strip()
        sid = shot["shot_id"]
        if not text:
            continue
        track = tracks.get(sid)
        if not track:
            errors.append(f"{sid}: narration text approved but no voiceover track registered")
            continue
        path = project_root / track["path"]
        if not path.is_file():
            errors.append(f"{sid}: voiceover file missing: {track['path']}")
            continue
        expected_start = round(shot["start_frame"] / fps, 6)
        if abs(float(track.get("start_seconds", -1)) - expected_start) > 0.001:
            errors.append(f"{sid}: voiceover start_seconds {track.get('start_seconds')} != shot start {expected_start}")
        duration = track.get("duration_seconds") or probe_duration(path)
        window = _shot_window_seconds(shot, fps)
        if duration and duration > window + OVERRUN_TOLERANCE_SECONDS:
            warnings.append(f"{sid}: narration {duration:.2f}s overruns its {window:.2f}s window")
        lufs = track.get("measured_lufs")
        if lufs is not None:
            effective = float(lufs) + float(track.get("gain_db") or 0)
            if abs(effective - TARGET_LUFS) > 2.0:
                warnings.append(f"{sid}: effective {effective:.1f} LUFS (measured {lufs} + gain {track.get('gain_db') or 0} dB) vs {TARGET_LUFS:.0f} target")
    if not cfg.get("audio", {}).get("enabled"):
        warnings.append("project.json audio.enabled is false although voiceover tracks exist")
    if not (manifest.get("subtitles") or {}).get("enabled"):
        warnings.append("captions are not enabled; narration text will not be subtitled")
    return {
        "project": str(project_root),
        "ok": not errors,
        "voiceover_tracks": len(tracks),
        "errors": errors,
        "warnings": warnings,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    sub = parser.add_subparsers(dest="command", required=True)
    apply_p = sub.add_parser("apply", help="Register narration files as voiceover tracks (+captions)")
    apply_p.add_argument("--project", type=Path, required=True)
    apply_p.add_argument("--provider", default="arena_speech", help="Provenance label for the synthesis source (e.g. arena_speech)")
    apply_p.add_argument("--voice", default=None, help="Voice identifier used for the synthesis, recorded for provenance")
    apply_p.add_argument("--no-captions", action="store_true", help="Skip phrase-estimate SRT generation")
    apply_p.add_argument("--force-captions", action="store_true", help="Regenerate captions.srt even if it differs (default: preserve manual edits)")
    apply_p.add_argument("--partial", action="store_true", help="Register whatever files exist instead of failing on missing shots")
    apply_p.add_argument("--no-measure", action="store_true", help="Skip loudness measurement")
    apply_p.add_argument("--ffmpeg", default=None, help="FFmpeg executable for loudness measurement")
    apply_p.add_argument("--auto-gain", action="store_true", help="Compute gain_db per voiceover track to hit the loudness target (opt-in; respects true-peak headroom)")
    syn_p = sub.add_parser("synthesize", help="Generate missing narration files via an installed TTS provider entry point")
    syn_p.add_argument("--project", type=Path, required=True)
    syn_p.add_argument("--provider", required=True, help="Entry-point name under animated_videos.tts_providers")
    syn_p.add_argument("--voice", default=None, help="Voice identifier passed through to the provider")
    verify_p = sub.add_parser("verify", help="Check narration coverage/alignment (read-only)")
    verify_p.add_argument("--project", type=Path, required=True)
    args = parser.parse_args(argv)
    try:
        if args.command == "synthesize":
            report = synthesize(args.project.resolve(), args.provider, voice=args.voice)
            print(json.dumps(report, indent=2))
            return 2 if report["still_missing"] else 0
        if args.command == "apply":
            report = apply(
                args.project.resolve(),
                provider=args.provider,
                voice=args.voice,
                captions=not args.no_captions,
                partial=args.partial,
                measure=not args.no_measure,
                ffmpeg=args.ffmpeg,
                force_captions=args.force_captions,
                auto_gain=args.auto_gain,
            )
            print(json.dumps(report, indent=2))
            return 0
        report = verify(args.project.resolve())
        print(json.dumps(report, indent=2))
        return 0 if report["ok"] else 2
    except PipelineError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
