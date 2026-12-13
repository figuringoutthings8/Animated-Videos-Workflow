# Setup — Windows Target and Arena

Current tested snapshot and known gaps: see [`V21_STATUS.md`](V21_STATUS.md). Arena evidence is Linux-only (Python 3.13.18, Node 20.20.2, Remotion 4.0.549, Manim CE 0.22.1); this is not a Windows/Blender/GTX 1650 validation. Target workstation acceptance remains pending.

The pipeline controller uses Python's standard library. Tests use pinned pytest. Remotion uses the pinned npm package set (which includes the `three`/`@remotion/three` packages for Blender-free 3D shots) and downloads/uses a headless Chromium-compatible browser through its supported renderer; on hosts that block that download, pass `--browser-executable /path/to/chrome` to `remotion/render.mjs` or set `REMOTION_BROWSER_EXECUTABLE`/`ANIM_BROWSER_EXE`. The `three` renderer needs no Blender/GPU; Sculta model builds use the pinned `sculta-3d` npm package through `tools/models/sculta.py`. Blender, Manim Community and a full FFmpeg/ffprobe installation are independent applications. No paid tools or online service are required.

## Target Windows workstation

Recommended: Windows 10/11 x64; Python 3.12; Node.js 20 LTS + npm; Git; Blender 4.x; FFmpeg/ffprobe full build on PATH; Manim Community in a Python venv. Check Blender/Manim version compatibility when exchanging project files. Use the same pinned Remotion versions from `remotion/package-lock.json`.

1. Install Python 3.12 and Node.js 20 LTS; restart PowerShell after PATH changes.
2. Install Blender and verify `blender --version`.
3. Install a full FFmpeg build that includes `libx264`, AAC, `amix`, `alimiter`, `tpad`, and `subtitles` (libass) filters; verify `ffmpeg -version`, `ffmpeg -filters`, and `ffprobe -version`.
4. Install Manim Community following its official Windows instructions. Use a venv and install native requirements (Cairo/Pango/FFmpeg) as directed by the current Manim Community docs.
5. From repository root, run `scripts/setup-windows.ps1` in PowerShell. This creates `.venv`, installs pytest/jsonschema, and performs `npm ci` under `remotion/`. To pin/install the optional Manim Community renderer in the venv, run `scripts/setup-windows.ps1 -InstallManim`.
6. Activate `.venv` (`.venv\\Scripts\\Activate.ps1`) before using the `python`/`manim` commands. Run `python tools/check_environment.py`, `.venv\Scripts\python.exe -m pytest -q`, and the Remotion smoke command in `docs/rendering/remotion.md`.

Example commands:
```powershell
python tools/pipeline/main.py init --name "My Animation" --preset vertical_short
python tools/pipeline/main.py plan --project projects\my-animation --script .\script.txt --renderer remotion
python tools/pipeline/main.py validate --project projects\my-animation
python tools/pipeline/main.py doctor --project projects\my-animation
python tools/pipeline/main.py render --project projects\my-animation
python tools/pipeline/main.py assemble --project projects\my-animation
python tools/pipeline/main.py qc --project projects\my-animation
```

For Manim, create a Python venv and install Manim Community using its current installation guide. Example preview is documented in `docs/manim/workflow.md`. The package lock pins Remotion CLI, renderer, bundler and core to `4.0.549`; `npm ci` enforces it. Chromium is retrieved by the supported Remotion browser mechanism on first render. The automatic Node renderer caches bundles by source fingerprint under ignored `remotion/.cache/`.

## Presets and project overrides
Presets live in `config/render_presets.json`: `vertical_short`, `youtube_landscape`, `square_social`, `preview_540p`, `custom`. They are defaults, not restrictions. Edit `project.json` to set project duration, dimensions, derived aspect ratio, frame rate, total frames, tool selection, audio/subtitle options and output. The validator rejects a frame count that does not equal rounded duration × fps.

## Performance and storage
Use preview dimensions/quality and short shot-level tests first. Remotion concurrency defaults to 2; Blender helper defaults to preview scaling when project quality is preview. Prefer Eevee where it meets visual needs; use CPU fallback if GPU drivers/device support are unreliable. Save project files and essential dependencies; do not version large renders/caches. Plan storage before full-resolution image sequences.

## Environment reporting
`python tools/check_environment.py` reports local Python/Node-adjacent tool availability, CPU count, GPU utility and free storage. It is best-effort and not a hardware benchmark. Arena's Linux container is not the target Windows machine; test Blender GPU, driver, Manim native dependencies, Remotion browser, and FFmpeg features on the real workstation.
