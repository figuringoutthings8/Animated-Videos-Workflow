# Narration Demo

6 s / 144-frame `preview_540p` episode proving the agent-synthesized narration flow:

- **Script** → plan → enrich (S001 `three` + Sculta pedestal, S002 `remotion`) → approve → render (browser-rendered, no Blender).
- **Narration**: per-shot speech synthesized by the platform TTS with voice `voice-01` (auditioned against `voice-02` on the script's own text), saved to `07_AUDIO/narration/`, registered via `python3 tools/audio/narration.py apply --provider arena_speech --voice voice-01` — shot-aligned `audio_tracks` with measured loudness + deliberate `gain_db` (3.38 dB → -15.9 LUFS final), phrase-estimated `07_AUDIO/captions.srt`.
- **Evidence**: `11_DELIVERY/QC_report.*` — QC 18/18 (AAC 48 kHz, subtitle stream + timing, no black gaps); `verify` clean.
- **Comparison outputs** (gitignored): `10_EXPORTS/final.mp4` (voice-01 canonical), `narrated_voice-01.mp4`, `narrated_voice-02.mp4` (loudness-matched A/B cuts).
