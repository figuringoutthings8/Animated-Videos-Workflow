# START HERE — V2 Production System Handoff

## Session start
1. Obtain and verify the current repository URL; inspect remote state and permissions before edits.
2. Read `ARENA_INSTRUCTIONS.md`, `PROJECT_STATUS.md`, `CHANGELOG.md`, architecture/workflow docs and current tests.
3. Inspect config, manifests, assets, and local modifications. Preserve work; do not infer write access.
4. Confirm environment/tools on the target workstation. Arena and target Windows capabilities are separate.

## Current local state
The V1 foundation audit is in `FOUNDATION_AUDIT.md`. The V2 upgrade has implemented a tested Python pipeline core, config/manifest system, Remotion React/TypeScript renderer, FFmpeg assembly, audio/SRT support, final QC, and an end-to-end sample project. Unit tests and a real low-resolution Remotion→FFmpeg→ffprobe pipeline test passed in the Arena Linux container. Blender and Manim are not installed here; those adapters remain untested. The V2.2 Blender-free 3D path (`three` renderer + Sculta modeling) **is** installed and end-to-end tested here — see [`13_BLENDER_FREE_3D_WORKFLOW.md`](13_BLENDER_FREE_3D_WORKFLOW.md). See `PROJECT_STATUS.md` for precise status.

No GitHub URL was provided in the upgrade request. The local project has not been pushed, committed, or merged. Do not claim repository changes remotely.

## Agent-operated repeat episode workflow
- Follow `AGENT_WORKFLOW.md`; it is the reusable runbook for Arena Agent and other capable agents.
- Complete `config/production_profile.json` once from `config/production_profile.template.json`; keep it in the source repository so future sessions reuse the same preferences.
- For each episode, provide the script. The agent creates the script file, infers a title, uses `tools/pipeline/create_episode.py`, semantically enriches the generated storyboard, routes shots using available renderers/assets, and asks for storyboard approval before rendering.
- After approval, the agent runs validation, doctor, rendering, assembly, and final QC; it reports any blocked renderer or failed check instead of claiming success.
- Setup details are in `SETUP.md`. No specific Windows/Blender/GPU environment is claimed as verified.
- When the agent cannot access the right GitHub repository in context, provide its URL so the source of truth can be inspected.

## Boundaries
The automatic script planner is a deterministic rough cut (sentence segmentation and word-weighted shot timing), not semantic research, fact-checking, or a replacement for creative review. Remotion has a working automated adapter, and 3D shots default to the Blender-free `three` renderer (Three.js via Remotion, objects modeled with Sculta). Blender and Manim shots require a scene-specific command array and application availability; use `doctor` before routing to them. Do not start an actual episode unless requested.
