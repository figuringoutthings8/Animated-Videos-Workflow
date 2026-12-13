# Automated QC — PASS

File: `/home/user/Animated-Videos-Workflow/examples/three_e2e/10_EXPORTS/final.mp4`

| Check | Result | Detail |
|---|---|---|
| file_exists | PASS | /home/user/Animated-Videos-Workflow/examples/three_e2e/10_EXPORTS/final.mp4 |
| file_probe | PASS | ffprobe parsed the file |
| video_stream | PASS | present |
| resolution | PASS | actual 540x960; expected 540x960 |
| frame_rate | PASS | actual 24; expected 24 |
| video_codec | PASS | actual h264; expected h264 |
| frame_count | PASS | actual 72; expected 72 |
| container | PASS | actual mov,mp4,m4a,3gp,3g2,mj2; expected format containing mov |
| duration | PASS | actual 3.000s; expected 3.000s ± 0.080s |
| audio_stream | PASS | not requested |
| pixel_format | PASS | actual yuv420p; expected yuv420p |
| black_gap_scan | PASS | FFmpeg scan completed; 0 potentially black interval(s) ≥ 0.5s |

## Human review required
- Inspect the complete video visually for composition, timing, artifacts, black gaps, readability, and creative intent.
- Listen through narration, music, and effects for sync, clipping, intelligibility, and licensing.
- Review factual accuracy and subtitle wording/timing.
