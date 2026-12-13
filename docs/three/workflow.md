# Three.js Shot Workflow (Blender-free 3D)

Use the `three` renderer for assigned 3D shots whenever Blender is not confirmed by `doctor`.
It is a first-class renderer id with the same contract as the others: per-shot config,
SHA-256 dependency fingerprints, resumable checkpoints, ffprobe-validated output.

## How it executes

`three` shots run through the pinned Remotion engine (`remotion/render.mjs`) with composition
`ThreeShot` (`remotion/src/compositions/ThreeShot.tsx`, three.js + `@remotion/three` +
`@react-three/fiber`, versions pinned alongside Remotion 4.0.549). The Python side:

1. Reads `renderer_config.props.scene` (see [`templates/three_scene.md`](../../templates/three_scene.md)).
2. Embeds every `scene.objects[].model_file` GLB as a base64 data URL into the ephemeral
   `.pipeline/props/<shot>.json` (the manifest keeps only the readable path, so fingerprints
   stay small and stable).
3. Invokes `node remotion/render.mjs --composition ThreeShot …`; `--browser-executable` /
   `REMOTION_BROWSER_EXECUTABLE` / `ANIM_BROWSER_EXE` select a local Chromium on hosts that
   cannot download Chrome for Testing.

All animation derives from `useCurrentFrame()`; model loading is held with `delayRender` until
complete, so frames are deterministic and repeatable across machines.

## Scene contract

- `camera`: `position`, `look_at`, `fov`, `motion` = `static|orbit|dolly|pan|zoom` (+`from`/`to`/`radius`/`height`/`speed`).
- `lights[]`: `ambient|directional|point|hemisphere` with `color`/`intensity`/`position`.
- `ground`: `size`/`color`/`grid`/`y`, or `false`.
- `objects[]`: primitives `box|sphere|cylinder|cone|torus|plane|capsule|octahedron` with
  `position/rotation/scale/color/metalness/roughness/wireframe/opacity` and
  `animation` = `spin|bob|orbit|pulse|none`; or `type:"model"` with `model_file` (project-relative
  GLB, typically Sculta output).
- Overlay: `title`/`body` are drawn above the canvas (disable with `show_overlay:false`).

## Modeling objects with Sculta (no Blender)

```bash
python3 tools/models/sculta.py build 04_ASSETS/models/part.sculta --render 04_ASSETS/models/part.png
python3 tools/models/sculta.py doctor
```

Sculta is the pinned `sculta-3d` npm package (pure Rust/WASM, ~1.7 MB, zero GPU). Author
Z-up metres, use `_`-prefixed names for intermediate parts (only the final name exports), then
register the GLB in `assets/asset_register.json` with tool/version/script provenance. Reference
it from shots via `model_file`; a changed GLB invalidates only the shots that use it.

## Validation and fallbacks

- `validate` rejects `three` shots unless `three` is in `project.json` `tools` (the planner and
  `set-renderer` add it automatically).
- `doctor` checks `node`, `remotion_packages`, and `three_packages` (`three` + `@remotion/three`
  in `remotion/node_modules`).
- If `doctor` reports `three` blockers (missing `npm ci`), fix the environment or route the shot
  to `remotion` (2D) / `manual` — never claim a render that did not run.
- `blender` remains a per-shot opt-in alternative for workstation renders; see
  [`docs/blender/workflow.md`](../blender/workflow.md).

## Failure isolation

Each shot renders to its own output and log (`.pipeline/<shot-id>.log`), fingerprinted against
scene JSON, model GLBs, and all of `remotion/src/`. A failed ThreeShot render surfaces through
the standard FAILED/resume flow; fix the scene or environment, then `resume` retries only
dirty/failed shots.
