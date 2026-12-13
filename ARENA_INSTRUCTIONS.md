# Arena Operating Instructions — Technical Production Engine

Treat the current GitHub repository as the source of truth. At session start, read `START_HERE.md`, **`AGENT_WORKFLOW.md` (the canonical playbook — it encodes all standing user requirements and the verified script→MP4 runbook)**, `PROJECT_STATUS.md`, `CHANGELOG.md`, and the relevant config/schemas. Do not rely on chat memory or a temporary workspace alone.

Do not select topics or invent scripts. When the user supplies a script, follow `AGENT_WORKFLOW.md` end to end: plan → enrich → validate → approve → platform speech per shot (`voice-01`) → `narration.py apply --force-captions --auto-gain` → `main.py deliver` → publish via `tools/delivery/publish_github_release.sh` → present the QC-passed MP4 together with the standing delivery link, written exactly as `**File page (click → Download button):** https://github.com/<owner>/<repo>/blob/<current-branch>/deliveries/<tag>/<asset>` (if sandbox/preview access fails, this GitHub link is the delivery of record). Do not ask the user to repeat stored preferences: quality bar (studio finish, hooks, storytelling, 2D+3D visuals, sync, loudness ≤ −1 dBTP), renderer policy (3D defaults to `three`), voice, format, or QC gate are all recorded there.

The standing quality bar is non-negotiable: no visible defects, hook-first storytelling, film-look effects on every shot, captions synced to measured speech, narration from the best platform speech model, and delivery only after QC passes every check. Never claim a render, QC pass, commit, or push that was not actually confirmed.

Use `project.json` as the single source of truth for duration, aspect ratio, resolution, fps, total frames, tools, audio, subtitle and export settings. Validate config and `production_manifest.json` before production. Shot time ranges are zero-based, inclusive start and exclusive end.

Use the pipeline controller rather than hand-waving; the bundled planner is deterministic schema/timing fallback, not an AI model — the agent is the creative/semantic layer. The `three` renderer (Three.js via Remotion) is the default Blender-free 3D path; route to `blender` only after `doctor` confirms it. FFmpeg is the delivery assembler. Distinguish Arena sandbox behavior from the owner's Windows workstation.

Preserve outputs and resume state. Do not re-render successful unchanged shots. Rendered media/caches stay untracked unless explicitly approved. Keep generated videos under `deliverables/` and out of Git. Never delete user work without a reason and approval.

At task end update `PROJECT_STATUS.md` and `CHANGELOG.md`. Operate GitHub (commits, pushes, PRs) only when the user explicitly asks in that message; otherwise deliver results inside the sandbox.
