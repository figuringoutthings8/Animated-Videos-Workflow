# Pipeline Architecture

## Data flow
`project.json` (project-level settings) → supplied script/creative input → deterministic draft `production_manifest.json` + storyboard → per-shot source and renderer → `.pipeline/state.json` checkpoints → ordered FFmpeg assembly → ffprobe/subtitle QC reports in `11_DELIVERY/`.

## Responsibilities
- Python controller: initialization, validation, manifest planning, dependency-agnostic command dispatch, fingerprinted shot recovery and status.
- Remotion: reusable React/TypeScript frame-accurate motion graphics. Python invokes the Node renderer without Remotion Studio.
- Three.js (`three` renderer): Blender-free 3D shots through the same Remotion engine — the `ThreeShot` composition consumes a declarative scene JSON, embeds Sculta-built GLB `model_file` dependencies as data URLs at render time, and derives all motion from `useCurrentFrame()`.
- Sculta (`tools/models/`): pinned `sculta-3d` npm package for headless, GPU-free mesh modeling (GLB + preview PNG + SVG blueprint) with provenance output for the asset register.
- Blender: headless scene rendering helper and project-specific Blender scene scripts (workstation opt-in; `doctor`-gated).
- Manim: Community Edition scenes and explicit scene commands.
- FFmpeg: normalize, join clips, mix audio, mux/burn captions, encode final delivery.
- ffprobe: inspect actual media stream metadata; human review covers subjective/factual criteria.

## Extension model
Add a renderer by declaring a renderer ID, renderer command adapter, schema validation, dependencies, and integration test. The `three` renderer is the reference example of this cycle (renderer ID in `core.py`/schemas/CLI, dispatch branch, `doctor` checks, fingerprint inputs, `ThreeShot` composition, planner routing, tests). Do not make the Python controller depend on renderer-specific packages. Commands for Blender/Manim are arrays stored per shot; `{project_root}`, `{shot_id}`, `{source}`, `{output}`, `{width}`, `{height}`, `{fps}`, `{start_frame}`, `{end_frame}`, `{duration_frames}`, and `{preview_percent}` substitutions are supported. Commands are executed without shell interpolation.

## Single sources of truth
- `project.json`: duration, width/height/aspect ratio, fps, frame total, enabled tools, audio/subtitle/export settings.
- `production_manifest.json`: ordered shot source/render outputs, half-open frame ranges `[start_frame,end_frame)`, asset/audio references and final export path.
- `assets/asset_register.json`: global asset identity/provenance/license.
- `.pipeline/state.json`: local untracked execution state, fingerprints and per-shot outcome.

No scene may overlap/gap timeline ranges unless a future schema explicitly adds layers. Current assembler performs hard cuts in manifest order; transition renders must be baked into adjacent shots or implemented in a future compositor stage.

## Failure isolation / recovery
Each shot runs separately. Successful outputs are reused only when output exists, exceeds the minimum size, prior state is complete, and the shot/settings fingerprint matches. Failed and changed shots rerun without deleting other renders. `--force` intentionally reruns all shots. Assemble/QC are separate steps. Back up project sources and completed outputs externally; generated media is Git-ignored.

## Current boundaries
The built-in planner is intentionally deterministic, sentence-based, and not an AI storyboarder or factual researcher. It weights shot duration by word count and uses text as a placeholder visual brief. Editors must refine timing, camera, assets, complexity, and renderer-specific source before final use. It does not synthesize narration. External audio files are supplied through manifest. No automated system can certify creative quality, factual truth, permissions, or visual defects without review.
