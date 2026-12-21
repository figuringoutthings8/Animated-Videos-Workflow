# START HERE — V2 Production System Handoff

## Session start
1. Obtain and verify the current repository URL; inspect remote state and permissions before edits.
2. **Before proceeding with ANY video, read and go through ALL repository instructions thoroughly:** `ARENA_INSTRUCTIONS.md`, `AGENT_WORKFLOW.md`, `docs/RENDER_QUALITY_CONTRACT.md`, `PROJECT_STATUS.md`, `CHANGELOG.md`, troubleshooting logs (`docs/troubleshooting/`), architecture/workflow docs, and current tests.
3. **Minimum quality benchmarks (2026-12-15):** **Episode 05 (`deliveries/ep05-rogue-earth/final.mp4`)** is the **technical/audio/caption floor**, and **Episode 03 (`deliveries/ep03-atmosphere-vanished/final.mp4`)** is the **animation & visual-motion floor** (owner approved EP03's motion quality). No future video may ship below either bar — continuous camera + ambient motion in every shot, layered depth, cut-on-motion at ~5–6 s per shot. Aim higher. **Owner-approved quality reference (2026-12-16): Episode 06 (`deliveries/ep06-volcano-stole-summer/final.mp4`)** — history/earth-science hybrid episodes built from custom component families should match or surpass it (10 shots, CRF 15, 7.41 Mbps, −15.8 LUFS, QC 0/0).
4. Inspect config, manifests, assets, and local modifications. Preserve work; do not infer write access.
5. Confirm environment/tools on the target workstation. Arena and target Windows capabilities are separate.

## Current local state
The V1 foundation audit is in `FOUNDATION_AUDIT.md`. The V2 upgrade has implemented a tested Python pipeline core, config/manifest system, Remotion React/TypeScript renderer, FFmpeg assembly, audio/SRT support, final QC, and an end-to-end sample project. Unit tests and a real low-resolution Remotion→FFmpeg→ffprobe pipeline test passed in the Arena Linux container. Blender and Manim are not installed here; those adapters remain untested. The V2.2 Blender-free 3D path (`three` renderer + Sculta modeling) **is** installed and end-to-end tested here — see [`13_BLENDER_FREE_3D_WORKFLOW.md`](13_BLENDER_FREE_3D_WORKFLOW.md). See `PROJECT_STATUS.md` for precise status.

No GitHub URL was provided in the upgrade request. The local project has not been pushed, committed, or merged. Do not claim repository changes remotely.

## Subject-specific Beverage & Bar direction
For beverage/bar scripts, also read `BEVERAGE_BAR_PRODUCTION_INSTRUCTIONS.md`; it supplements the existing workflow without changing it.

## Agent-operated repeat episode workflow
- Follow `AGENT_WORKFLOW.md`; it is the reusable runbook for Arena Agent and other capable agents.
- Complete `config/production_profile.json` once from `config/production_profile.template.json`; keep it in the source repository so future sessions reuse the same preferences.
- For each episode, provide the script. The agent creates the script file, infers a title, uses `tools/pipeline/create_episode.py`, semantically enriches the generated storyboard, routes shots using available renderers/assets, and asks for storyboard approval before rendering.
- After approval, the agent runs validation, doctor, rendering, assembly, and final QC; it reports any blocked renderer or failed check instead of claiming success.
- Setup details are in `SETUP.md`. No specific Windows/Blender/GPU environment is claimed as verified.
- When the agent cannot access the right GitHub repository in context, provide its URL so the source of truth can be inspected.

## Boundaries
The automatic script planner is a deterministic rough cut (sentence segmentation and word-weighted shot timing), not semantic research, fact-checking, or a replacement for creative review. Remotion has a working automated adapter, and 3D shots default to the Blender-free `three` renderer (Three.js via Remotion, objects modeled with Sculta). Blender and Manim shots require a scene-specific command array and application availability; use `doctor` before routing to them. Do not start an actual episode unless requested.
