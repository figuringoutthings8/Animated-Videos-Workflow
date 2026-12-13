# FFmpeg Assembly and QC

## Assembly behavior
`python tools/pipeline/main.py assemble --project <dir>` reads the manifest order and each shot's half-open frame range. It rescales while preserving aspect ratio, pads to the configured canvas, sets fps/pixel format, trims/pads each shot to its planned duration, and concatenates hard cuts. It mixes external audio tracks with per-track gain/start delay, limits peaks conservatively, resamples to configured rate, and trims to exact project duration. H.264/AAC output is fast-start MP4. SRT can be muxed using container-appropriate text subtitle codecs (MP4/MOV `mov_text`, MKV `srt`, WebM `webvtt`) or burned in (requires FFmpeg's `subtitles`/libass filter). ASS burn-in is supported if libass is built in. H.264/AAC MP4 is the tested default; other container/codec combinations are configurable but need a target-specific test.

The assembler does not create voice, music, or sound effects. Supply licensed audio paths in `production_manifest.json`; audio sources are not inferred. No crossfade transitions are inserted automatically. Do not re-encode final exports repeatedly.

## FFmpeg requirements
Use a full FFmpeg build with `libx264`, AAC, `amix`, `alimiter`, `tpad`, scale/pad/fps/concat, and (for burn-in) `subtitles` filter. Use `--ffmpeg` to override executable path. On Windows keep the executable accessible through PATH or pass its full path. Confirm filters with `ffmpeg -filters`.

## QC
`qc` runs ffprobe on final export; checks file parse, codec, resolution, fps, frame count (if probe supplies it), duration tolerance, pixel format, required audio stream/sample rate/duration, and SRT timing/stream presence. When audio tracks are present it also measures the delivered mix: `audio_silence` (max-volume floor — a present-but-silent stream fails), and, for voiceover, `audio_loudness` (style-guide window) and `audio_true_peak`; thresholds live in `config/quality_control.json`. Automated black-gap detection runs per the same config (`run_black_gap_scan`). It writes `11_DELIVERY/QC_report.json` and `.md`. A human must inspect complete video and listen to audio; machine pass is not a creative/factual release approval.

Audio loudness measurement (measurement only):
```powershell
python tools/audio/analyze_audio.py narration_mix.wav --target-lufs -16 --target-true-peak -1
```
SRT syntax/time check:
```powershell
python tools/subtitles/validate_srt.py captions.srt --duration 60
```
