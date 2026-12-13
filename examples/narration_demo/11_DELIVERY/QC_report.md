# Automated QC — PASS

File: `/home/user/Animated-Videos-Workflow/examples/narration_demo/10_EXPORTS/final.mp4`

| Check | Result | Detail |
|---|---|---|
| file_exists | PASS | /home/user/Animated-Videos-Workflow/examples/narration_demo/10_EXPORTS/final.mp4 |
| file_probe | PASS | ffprobe parsed the file |
| video_stream | PASS | present |
| resolution | PASS | actual 540x960; expected 540x960 |
| frame_rate | PASS | actual 24; expected 24 |
| video_codec | PASS | actual h264; expected h264 |
| frame_count | PASS | actual 144; expected 144 |
| container | PASS | actual mov,mp4,m4a,3gp,3g2,mj2; expected format containing mov |
| duration | PASS | actual 6.000s; expected 6.000s ± 0.080s |
| audio_stream | PASS | present |
| audio_sample_rate | PASS | actual 48000; expected 48000 |
| audio_duration | PASS | actual 6.000s; expected 6.000s |
| audio_codec | PASS | actual aac; expected aac |
| pixel_format | PASS | actual yuv420p; expected yuv420p |
| audio_silence | PASS | max volume -3 dB; expected > -50 dB when audio tracks are present |
| audio_loudness | PASS | actual -15.9 LUFS; expected -19..-13 (style guide -16 ±3) |
| audio_true_peak | PASS | actual -3.04 dBTP; expected <= -1 dBTP |
| subtitle_file | PASS | /home/user/Animated-Videos-Workflow/examples/narration_demo/07_AUDIO/captions.srt |
| subtitle_stream | PASS | present |
| subtitle_timing | PASS | valid |
| caption_sync | PASS | captions aligned to speech within tolerance |
| black_gap_scan | PASS | FFmpeg scan completed; 0 potentially black interval(s) ≥ 0.5s |

## Human review required
- Inspect the complete video visually for composition, timing, artifacts, black gaps, readability, and creative intent.
- Listen through narration, music, and effects for sync, clipping, intelligibility, and licensing.
- Review factual accuracy and subtitle wording/timing.
