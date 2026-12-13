# Blender-Free 3D Workflow (Sculta + Three.js)

This is the standard 3D path for agent sandboxes and any machine without Blender. It replaces
the Blender dependency for 3D objects and 3D video shots while keeping Blender available as an
explicit workstation opt-in.

**The two halves:**

| Need | Tool | Output | Command |
|---|---|---|---|
| Create 3D **objects** (models) | **Sculta** (`sculta-3d`, ~1.7 MB, zero-install via npx) | watertight `.glb` + studio `.png` preview + optional `.svg` blueprint | `python3 tools/models/sculta.py build model.sculta --render model.png` |
| Render 3D **videos** (shots) | **Three.js** via the `three` renderer (three.js + `@remotion/three` inside the pinned Remotion engine) | deterministic per-frame H.264 MP4, assembled by the normal pipeline | `python3 tools/pipeline/main.py render --project projects/EPISODE` |

Neither half needs Blender, a GPU, a display server, or any host package installation beyond
Node.js + Python, which every agent sandbox already has.

## Routing policy (what the planner does)

- Auto-routing sends 3D keywords (`character`, `room`, `camera`, `object`, `rotate`, …) to the
  **`three`** renderer by default — it runs anywhere Remotion runs.
- **`blender` stays available** as a listed alternative on every 3D shot for owners who render on
  a Blender workstation. Opt in per shot after `doctor` confirms Blender:

  ```bash
  python3 tools/pipeline/main.py set-renderer --project projects/EPISODE --shot-id S002 --renderer blender
  ```

- Never leave a 3D shot routed to a renderer the current environment cannot run. `doctor` is the
  source of truth for availability.

## Typical episode flow

```bash
# 1. Model any 3D objects the storyboard needs (repeat per model)
python3 tools/models/sculta.py build projects/EPISODE/04_ASSETS/models/artifact.sculta \
    --render projects/EPISODE/04_ASSETS/models/artifact.png
#    → register the .glb in assets/asset_register.json with tool/version/script provenance

# 2. Draft, enrich, approve (per AGENT_WORKFLOW.md — unchanged)
python3 tools/pipeline/create_episode.py --title "Episode" --script .agent-tmp/script.txt
#    → edit production_manifest.json: for each three shot, replace the starter scene
#      in renderer_config.props.scene (camera, lights, objects; model_file → your GLB)

# 3. Validate environment, render, assemble, QC
python3 tools/pipeline/main.py validate --project projects/EPISODE
python3 tools/pipeline/main.py doctor   --project projects/EPISODE   # node + remotion + three packages
python3 tools/pipeline/main.py render   --project projects/EPISODE
python3 tools/pipeline/main.py assemble --project projects/EPISODE
python3 tools/pipeline/main.py qc       --project projects/EPISODE
```

## Scene authoring

Each `three` shot carries a declarative scene in `renderer_config.props.scene`: camera
(`static|orbit|dolly|pan|zoom`), lights, ground, and objects (three.js primitives or
`model_file` GLBs) with frame-derived animations (`spin|bob|orbit|pulse`). Full reference:
[`templates/three_scene.md`](templates/three_scene.md) · technical doc: [`docs/three/workflow.md`](docs/three/workflow.md).

The planner's starter scene (orbiting camera + three primitives) is a schema-valid placeholder —
restage it to the storyboard before requesting approval.

## Sandboxed-browser note (Remotion)

The `three` renderer inherits Remotion's headless-Chrome requirement. On hosts that block
Chrome's download host, provide any local Chromium build:

```bash
node remotion/render.mjs ... --browser-executable /path/to/chromium
# or: export REMOTION_BROWSER_EXECUTABLE=/path/to/chromium   (or ANIM_BROWSER_EXE)
```

`python3 tools/models/sculta.py doctor` and `python3 tools/pipeline/main.py doctor` report what
the current environment is missing; they never install anything.

## When to still use Blender

Choose `blender` per shot only when all of these hold: `doctor` finds Blender, the shot needs
sculpted/organic characters, complex node materials, physics/particle FX, or production lighting
that the declarative Three.js scene does not express, and a human owner approved the workstation
render. Everything else — props, products, staging, camera moves, diagrams in 3D space,
reconstructions from primitives — belongs to the Sculta + Three.js path above.

## Acceptance status

- **Implemented:** `three` renderer (planner, validation, schemas, CLI, doctor, fingerprints,
  `ThreeShot` composition), Sculta helper + example model, routing policy, docs.
- **Tested:** unit suite (routing/validation/command construction/fingerprints), TypeScript
  typecheck, real Sculta builds (GLB + PNG verified), see `PROJECT_STATUS.md` for the render
  e2e result recorded at the end of this change.
- **Not claimed:** Blender-side behavior is unchanged and remains as untested as before; visual
  quality of any generated scene still requires human review.
