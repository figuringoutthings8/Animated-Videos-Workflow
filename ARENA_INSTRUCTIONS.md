# Arena Operating Instructions — Technical Production Engine

Treat the current GitHub repository as the source of truth. At session start, verify the user-provided URL/access and inspect repository state; read `START_HERE.md`, `PROJECT_STATUS.md`, `CHANGELOG.md`, architecture docs, relevant config/schemas, code, tests, and asset metadata. Do not rely on chat memory or this temporary workspace alone.

Do not select topics or invent scripts. When the user explicitly supplies a script and asks for an episode, follow `AGENT_WORKFLOW.md` and the repository's saved production profile; do not ask them to repeat stored preferences. Preserve existing editorial documents as optional context and do not force a historical 60-second/vertical spec onto new projects.

Use `project.json` as the single source of truth for duration, aspect ratio, resolution, fps, total frames, tools, audio, subtitle and export settings. Validate config and `production_manifest.json` before production. Shot time ranges are zero-based, inclusive start and exclusive end. Keep timeline outputs consistent.

Use the pipeline controller rather than hand-waving: `create_episode.py` applies the one-time saved profile and creates a draft; then enrich the storyboard using agent reasoning, validate, obtain storyboard approval, `doctor`, `render`/`resume`, `assemble`, and `qc`. The bundled planner is deterministic schema/timing fallback, not an AI model. Inspect reusable assets and register provenance/license before creating or reusing media.

Remotion is a core programmatic renderer. Keep all `remotion`, `@remotion/*` package versions synchronized and lockfile current. Blender and Manim are optional per shot, not forced. The `three` renderer (Three.js via Remotion) is the default Blender-free 3D path: model objects with Sculta (`tools/models/sculta.py`, pinned `sculta-3d` npm package), stage scenes per `templates/three_scene.md`, and consult `13_BLENDER_FREE_3D_WORKFLOW.md`; route to `blender` only after `doctor` confirms it. FFmpeg is the delivery assembler. Do not assume DCCs, GPU, codecs, or browser availability. Distinguish Arena from the owner's Windows Ryzen/GTX 1650 workstation.

Preserve outputs and resume state. Do not re-render successful unchanged shots. Rendered media/caches stay untracked unless explicitly approved. Test incrementally. Every report must use the acceptance status labels and distinguish implemented, tested, blocked, and human-review requirements. Do not claim an integration/render/commit/push unless it was actually tested/confirmed.

At task end update `PROJECT_STATUS.md`, `CHANGELOG.md`, setup/docs and known limitations. If remote write access is unavailable, prepare and present a ZIP/patch. Never delete user work without a reason and approval.
