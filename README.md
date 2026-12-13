# Animated Videos — Modular Animation Production System

This repository is a reusable production engine for configurable 2D, 3D, hybrid, motion-graphics, educational, data-driven, and cinematic animation projects. It is not locked to a single channel, subject, duration, aspect ratio, or renderer. Project-level `project.json` settings are authoritative; presets are starting points only.

## Quick start

### Windows PowerShell
```powershell
.\scripts\setup-windows.ps1
python tools/pipeline/main.py init --name "My Animation" --preset vertical_short
python tools/pipeline/main.py plan --project projects\my-animation --script path\to\script.txt --renderer remotion
python tools/pipeline/main.py validate --project projects\my-animation
python tools/pipeline/main.py doctor --project projects\my-animation
python tools/pipeline/main.py render --project projects\my-animation
python tools/pipeline/main.py assemble --project projects\my-animation
python tools/pipeline/main.py qc --project projects\my-animation
```

See [`START_HERE.md`](START_HERE.md) and [`SETUP.md`](SETUP.md) before first production. FFmpeg, Blender, and Manim Community must be installed separately and on PATH for those integrations; Blender applies only to `blender` shots — the default 3D path (`three` renderer + Sculta) needs neither Blender nor a GPU. Remotion dependencies are pinned under `remotion/`.

## Agent-operated repeat use

For repeat episode work, use [`AGENT_WORKFLOW.md`](AGENT_WORKFLOW.md). Complete `config/production_profile.json` once from the template; the agent reuses it on later scripts rather than asking you to restate format, style, audio, or renderer preferences. Each episode gets a new editable storyboard and requires approval before rendering. The intake command is `python3 tools/pipeline/create_episode.py --title "Episode title" --script path/to/script.txt` (use `python` on Windows); it refuses incomplete profiles and never overwrites an existing episode.

## Core workflow priority: plan → route → render → recover

The production engine is organized around one connected loop: create an editable, explicitly heuristic draft storyboard (or use an optional planning provider), let a human review and approve it, route each shot to a suitable renderer, then track the assets and inputs that shot depends on. SHA-256 fingerprints and per-shot checkpoints let a restart reuse clean shots and rerender only changed or invalidated work. This integrated storyboard–renderer–asset-recovery loop is the main V2.1 capability—not three disconnected feature checkboxes.

Storyboards are drafts, not generated truth: deterministic local planning needs no paid AI, and approval is required before rendering. Renderer choices can differ shot by shot. Asset dependency changes invalidate affected shots rather than forcing a full-project rerender.

## Pipeline capabilities
- Configurable project initialization, presets, resolution/aspect ratio, fps, duration and frame count.
- Editable semantic/heuristic storyboard drafts, optional provider plug-ins, manifest migration/validation, and a human approval gate.
- Per-shot Remotion, Three.js (`three`), Blender, Manim, composite, or imported/manual rendering paths. The Blender-free 3D path (`three` + Sculta modeling) is documented in [`13_BLENDER_FREE_3D_WORKFLOW.md`](13_BLENDER_FREE_3D_WORKFLOW.md).
- Resumable per-shot checkpoints and SHA-256 dependency fingerprints for selective invalidation.
- Reusable Remotion components plus Blender and Manim scene adapters.
- FFmpeg ordered assembly, format normalization, multi-track audio mix, SRT/VTT workflows, and final ffprobe/QC checks.
- Agent-synthesized narration via the platform speech model (voice auditioned on the script), registered per shot by `tools/audio/narration.py` with loudness measurement and phrase-estimated captions; optional TTS/STT provider entry points remain available. No paid service is assumed or bundled.
- Global asset register with provenance/license tracking.

See [`V21_STATUS.md`](V21_STATUS.md) for tested evidence and environment-specific limitations.

## Main folders
- `config/`: defaults, presets, JSON schemas, QC policy.
- `tools/pipeline/`: controller and project/timeline/render logic.
- `tools/rendering/`, `tools/validation/`, `tools/audio/`, `tools/subtitles/`: delivery automation.
- `tools/blender/`, `tools/manim/`, `tools/models/`: DCC and Blender-free 3D (Sculta) helpers.
- `docs/three/`, `templates/three_scene.md`: Three.js (`three` renderer) scene authoring.
- `remotion/`: pinned React/TypeScript components and programmatic renderer.
- `assets/`: reusable shared library and asset index.
- `projects/`: future project instances; generated media is ignored by Git.
- `examples/sample_project/`: small end-to-end test fixture; rendered files are intentionally not versioned.
- `docs/`, `templates/`, `tests/`: architecture, workflows, templates, checks.

The original creative/series guides and episode placeholders are preserved as optional legacy project references; they do not impose a global 60-second or vertical-format requirement on this engine.
