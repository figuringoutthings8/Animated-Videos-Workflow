# Changelog

## V2.1 — 2026-12-12
- Added portable `AGENT_WORKFLOW.md`, a saved production-profile template, and a tested `create_episode.py` intake command. The agent can reuse standing settings across episodes; each episode keeps its own storyboard approval gate, and an existing episode destination is never overwritten.
- Added two unit tests for saved-profile episode intake and refusal to guess from an incomplete profile.
- Extended the existing V2 project in place with deterministic, explicitly heuristic storyboard planning, editable approval-gated manifests, optional provider hooks, per-shot renderer selection, reusable Remotion components, and Blender/Manim/composite/manual adapters.
- Added manifest v1-to-v2 migration, schema/semantic validation, SHA-256 dependency fingerprints, dirty-shot reporting, checkpoints and restart recovery.
- Added subtitle SRT/VTT tools, phrase-estimated captions, audio measurement/optional loudness normalization, FFmpeg assembly and render/QC validation.
- Fixed manual/import shot output duration/frame validation so it can validate against source geometry when the imported clip establishes that geometry. Assembly now refuses incomplete, stale, or invalid shot outputs instead of relying on a possibly stale final artifact.
- Evidence and limitations: see `V21_STATUS.md`. Arena core tests: 16 passed, 4 skipped; Remotion typecheck and end-to-end/mixed-renderer/recovery smoke tests passed. Blender and target Windows/GPU remain untested; overall target acceptance is pending.

## 2.0.0 — 2026-12-12 — in-progress local upgrade
- Audited and preserved the original foundation; recorded classifications and environment in `FOUNDATION_AUDIT.md`.
- Replaced fixed global output assumptions with configurable project presets/schema.
- Added Python CLI, project initialization, shot-plan generation, manifest validation, per-shot checkpoints and resume behavior.
- Added pinned Remotion 4.0.549 React/TypeScript renderer and reusable motion graphics components.
- Added FFmpeg assembly for shot concat, configurable audio mix, and SRT mux/burn-in; added ffprobe QC and SRT validation.
- Added asset registry, Blender shot adapter, Manim helper, audio loudness analyzer, Windows setup script, `.gitignore`, docs and tests.
- Verified actual Remotion rendering, FFmpeg final assembly, audio and subtitle integration, and video QC in Arena; Blender/Manim runtime remains blocked by missing software.
- Set 9:16 as the preferred starter/template aspect ratio while retaining landscape/square/custom profiles.
- Created and integrity-checked `Animated_Videos_V2_Production_System.zip` (source/docs only; caches and generated renders excluded); extracted package passes tests.
- No GitHub repository URL was supplied; all work remains local and unpushed.
