# Blender Shot Workflow

> If `doctor` cannot find Blender (common in agent sandboxes), do not block: keep the shot on
> the `three` renderer and follow [`docs/three/workflow.md`](../three/workflow.md) plus
> [`13_BLENDER_FREE_3D_WORKFLOW.md`](../../13_BLENDER_FREE_3D_WORKFLOW.md).

Use Blender only for assigned 3D shots. Author a project/shot `.blend`, keep assets packed or relative, name collections clearly, and save incremental versions. `tools/blender/render_shot.py` is a background render adapter that opens a supplied `.blend`, applies output dimensions/fps and half-open manifest shot frame range, and writes H.264 MP4. Example manifest command array:
```json
["blender", "-b", "{source}", "--python", "{project_root}/../../tools/blender/render_shot.py", "--", "--output", "{output}", "--width", "{width}", "--height", "{height}", "--fps", "{fps}", "--start-frame", "{start_frame}", "--end-frame", "{end_frame}", "--preview-percent", "{preview_percent}"]
```
Adjust the helper path to the repository root on the target workstation; command arrays are project-relative only where you provide a correct absolute/relative path. The helper script itself has not been executed here because Blender/bpy are unavailable. Validate the target Blender version, engine enums, H.264 availability and rendering via `blender -b --python tools/blender_smoke_test.py`, then render one test shot.

Prefer Eevee, modest geometry/texture sizes, reduced preview percentage, short shots, and CPU fallback. Device/GPU settings vary by driver; no CUDA/OptiX assumption is made. Preserve .blend source and logs; caches and renders stay out of Git.
