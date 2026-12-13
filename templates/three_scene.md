# Three.js scene authoring (`three` renderer)

The `three` renderer is the Blender-free 3D path: a declarative scene JSON rendered by the
`ThreeShot` Remotion composition (three.js + `@remotion/three`), fully deterministic per frame.
No Blender, no GPU, no display required — anything that can run Remotion can run it.

## Where scene config lives

Per shot, in `production_manifest.json`:

```json
{
  "shot_id": "S002",
  "renderer": "three",
  "renderer_config": {
    "composition": "ThreeShot",
    "props": {
      "title": "REVEAL · Pedestal",
      "body": "The artifact rises onto the pedestal.",
      "scene": { "...": "see reference below" }
    }
  }
}
```

The local planner writes a **starter scene** for every auto-routed 3D shot (orbiting camera,
three animated primitives, ground grid). Replace it with real staging before approval: the
starter is a schema-valid placeholder, not a creative decision.

## Scene JSON reference

```jsonc
{
  "background": "#101722",            // canvas clear color
  "fog": {"color": "#101722", "near": 10, "far": 60},   // optional
  "camera": {
    "position": [5.2, 3.4, 6.4],      // start position (world units)
    "look_at": [0, 0.6, 0],           // target
    "fov": 45,
    "motion": "orbit",                // static | orbit | dolly | pan | zoom
    "speed": 0.25,                    // orbit: turns/sec; dolly/pan: unused
    "radius": 7,                      // orbit override (default: horizontal distance)
    "height": 3.4,                    // orbit override
    "from": [6, 3.5, 7],              // dolly/pan start (defaults to position)
    "to": [2.6, 1.7, 3.4]             // dolly/pan end
  },
  "lights": [
    {"type": "directional", "position": [5, 8, 4], "intensity": 1.1, "color": "#ffffff"},
    {"type": "ambient", "intensity": 0.45, "color": "#cfd8ff"},
    {"type": "point", "position": [0, 3, 2], "intensity": 12},
    {"type": "hemisphere", "color": "#dbe9ff", "ground_color": "#22304a", "intensity": 0.6}
  ],
  "ground": {"size": 24, "color": "#1a2333", "grid": true, "y": 0},  // or false to omit
  "objects": [
    {
      "type": "box",                  // box|sphere|cylinder|cone|torus|plane|capsule|octahedron|model
      "position": [0, 0.55, 0],
      "rotation": [0, 0, 0],
      "scale": 1,                     // uniform number or [x,y,z]
      "color": "#F4B544",
      "metalness": 0.3, "roughness": 0.45,
      "wireframe": false, "opacity": 1,
      "animation": {"type": "spin", "axis": "y", "turns": 1}
    },
    {
      "type": "model",
      "model_file": "04_ASSETS/models/pedestal.glb",   // project-relative GLB
      "position": [0, 0, 0],
      "scale": 1,
      "animation": {"type": "none"}
    }
  ]
}
```

### Object animations (all frame-derived, deterministic)

| type | effect | keys |
|---|---|---|
| `spin` | rotate around axis | `axis` (x/y/z), `turns` (per shot) **or** `speed` (per second) |
| `bob` | sine vertical float | `amplitude` (default 0.2), `speed` (Hz, default 1) |
| `orbit` | circle around world origin | `radius` (default: initial distance), `speed` (turns/sec) |
| `pulse` | breathing scale | `amplitude` (default 0.1), `speed` |
| `travel` | eased straight-line move (light pulses, escapes) | `from`, `to` (Vec3), `start_frame`, `end_frame` |
| `none` | static | — |

Object visibility gates (events such as the Sun disappearing):

| key | effect |
|---|---|
| `vanish_frame` | object is hidden from this frame onward (`frame >= vanish_frame`) |
| `appear_frame` | object appears only from this frame on (`frame >= appear_frame`) |

Primitives are unit-sized before `scale` (box 1×1×1, sphere r=0.5, cylinder r=0.5 h=1, …).

## 3D model workflow (Sculta, no Blender)

1. Author a model script (Z-up, metres):

   ```bash
   python3 tools/models/sculta.py build EPISODE/04_ASSETS/models/pedestal.sculta \
       --render EPISODE/04_ASSETS/models/pedestal.png
   ```

2. Register the GLB in `assets/asset_register.json` with provenance: tool `sculta`,
   pinned package version, script path and `script_sha256` from the build output.
3. Reference it from a `three` shot: `{"type": "model", "model_file": "04_ASSETS/models/pedestal.glb"}`.
4. The pipeline embeds the GLB into the ephemeral render props as a data URL; SHA-256
   fingerprints watch the file, so editing the model invalidates only shots that use it.

Example: `examples/models/pedestal.sculta` → `pedestal.glb` (+ `pedestal.png` preview).

## Rendering

```bash
python3 tools/pipeline/main.py doctor --project projects/EPISODE   # node + remotion + three packages
python3 tools/pipeline/main.py render --project projects/EPISODE
```

Manual single-shot render (props file must contain `model_data` data URLs itself; the pipeline
adds those automatically from `model_file`):

```bash
node remotion/render.mjs --output /tmp/three.mp4 --width 540 --height 960 --fps 24 \
    --duration 48 --composition ThreeShot --props-file examples/renderer_scenes/three_shot_demo.json
```

In sandboxes where the Chrome-for-Testing download host is blocked, point the renderer at any
local Chromium: `--browser-executable /path/to/chrome` (or set `REMOTION_BROWSER_EXECUTABLE`).

## Authoring rules

- Everything must derive from `useCurrentFrame()` — never wall-clock, randomness, or async state
  beyond model loading (which is held by `delayRender` until complete).
- Prefer fewer, readable objects over heavy geometry; preview quality preset renders at the
  project's `quality_preset` like every other renderer.
- Narration legibility: keep `title`/`body` overlay text short, or set `"show_overlay": false`
  and let the visuals carry the shot.
- `blender` remains available as an explicit per-shot alternative for workstation-grade
  character/sculpt/lighting work (`set-renderer --renderer blender`), never as a sandbox default.
