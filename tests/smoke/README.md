# Smoke Tests

Run `python tools/utilities/run_end_to_end_smoke.py` after `npm ci` in `remotion/` and installing full FFmpeg/ffprobe. It builds a temporary low-resolution, two-shot Remotion test, adds generated tone/SRT, assembles and validates, then deletes temporary outputs. This is an engineering check, not publishable content. Blender and Manim smoke tests require those programs; their availability is checked independently and their runtime stages are not covered by the current end-to-end test.
