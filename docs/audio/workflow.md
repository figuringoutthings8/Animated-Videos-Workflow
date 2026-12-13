# Audio and Subtitle Workflow

## Narration (agent speech → tracks → captions)

Narration synthesis is the one generated audio path: the agent uses its platform speech model (the best TTS available in the agent sandbox) or an installed `animated_videos.tts_providers` entry, writing one file per shot to `07_AUDIO/narration/<SHOT_ID>.(mp3|wav|m4a|ogg|flac)`. Style must follow the script: voice auditioned on the episode's own text, profile language/audience/speaking rate, and the delivery in `07_AUDIO_STYLE_GUIDE.md`. Then `python3 tools/audio/narration.py apply --project PROJECT --provider <id> --voice <id>` registers aligned `audio_tracks` entries (provenance, probed durations, measured loudness), generates `07_AUDIO/captions.srt` from approved `subtitle_text`, and warns on shot-window overruns; `narration.py verify` re-checks coverage and alignment read-only. `audio_tracks`/`subtitles` registration does not invalidate storyboard approval; shot edits still do.

## Music and effects

Audio sources are explicit inputs, not auto-generated. Add `audio_tracks` in manifest with `path`, `kind` (`voiceover`, `dialogue`, `music`, `sfx`), optional `gain_db`, and `start_seconds`. The assembler resamples, delays, adjusts gain, pads/trims, sums, limits and muxes tracks; inspect result since automatic summing is not a replacement for a deliberate mix. Required final sample rate defaults to 48 kHz and is project-configurable.

SRT subtitles can be enabled in config/manifest and added as `subtitles.file`. For external subtitles, assembler muxes SRT into MP4 as mov_text. For burned captions set `burn_in: true` and ensure FFmpeg includes libass/subtitles filter. ASS is suitable for styled burn-in, not current MP4 external subtitle mode. Timings should be aligned to actual narration; `tools/subtitles/validate_srt.py` checks syntactic ranges only. Run `tools/audio/analyze_audio.py` for FFmpeg loudness/true-peak measurement. Listening review, rights, pronunciation, intelligibility, pacing, sync, and creative mix remain human checks.
