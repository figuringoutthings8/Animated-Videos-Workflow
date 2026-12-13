# Troubleshooting

- **Config invalid / aspect ratio mismatch:** update width and height, set `aspect_ratio` to the reduced ratio (e.g. `1920:1080` reduces to `16:9`), and set `total_frames = round(duration_seconds × fps)`.
- **Manifest gap/overlap:** shot frame ranges are zero-based `[start_frame,end_frame)`; first begins at 0, next begins at prior end, final end equals total frames.
- **Remotion module missing:** run PowerShell setup or `cd remotion; npm ci`; keep all Remotion packages at the same pinned version. First render can require network access to fetch headless Chrome.
- **Remotion browser launch failure:** check supported Node version, browser install permissions, available memory/disk, and system libraries. Try concurrency 1 and small dimensions; inspect `.pipeline/Sxxx.log`.
- **Shot not rerendered:** inspect `.pipeline/state.json`; use `render --force` only intentionally. Fingerprints cover shot payload, key output settings, and source file size/mtime.
- **Blender command not found / engine error:** verify `blender --version`, command array paths, installed Blender version, renderer-specific API and FFmpeg H.264 support. Run headless smoke script inside Blender. If Blender is simply unavailable, keep 3D shots on the `three` renderer (see `13_BLENDER_FREE_3D_WORKFLOW.md`) instead of blocking.
- **`three` renderer / ThreeShot fails or `doctor` reports `three_packages` missing:** run `npm ci` in `remotion/` so `three` and `@remotion/three` are installed at the pinned versions; check `.pipeline/Sxxx.log` for the scene/GLB error.
- **Remotion cannot download its browser (blocked host):** provide a local Chromium via `--browser-executable /path/to/chrome` on the `render.mjs` invocation, or export `REMOTION_BROWSER_EXECUTABLE`/`ANIM_BROWSER_EXE`. Ensure it can start headless (`/path/to/chrome --version`).
- **Sculta build fails (`tools/models/sculta.py`):** requires Node.js `npx` and first-use network for the pinned `sculta-3d` package; run `python3 tools/models/sculta.py doctor`. Use `_`-prefixed names for intermediate parts so only the final part exports, and check the error tail for strict manifold violations.
- **Manim missing native dependency:** use the official Manim Community OS installation instructions; verify Manim CLI output dimensions and generated file naming.
- **FFmpeg filter/codec unavailable:** inspect `ffmpeg -filters` and `ffmpeg -encoders`; install full build with libx264/AAC/libass. Pass `--ffmpeg` or `--ffprobe` full paths where PATH is not set.
- **Subtitle filter failure:** external SRT mux avoids libass; burned subtitles require libass-enabled FFmpeg. Escape unusual path characters or use simple ASCII paths.
- **QC failure:** inspect `11_DELIVERY/QC_report.json`; correct actual export and rerun assembly/QC. A metadata pass does not assess visuals, facts, rights, or listen quality.
- **Out of disk/RAM:** use preview preset, reduce concurrency, render shot-by-shot, avoid uncompressed frame sequences, archive media externally, and inspect free space before finals.
