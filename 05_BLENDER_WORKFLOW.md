# Blender Workflow

> **Blender may be unavailable** in agent sandboxes. The default 3D path there is
> [`13_BLENDER_FREE_3D_WORKFLOW.md`](13_BLENDER_FREE_3D_WORKFLOW.md) (Sculta models + `three`
> renderer). Use Blender only when `doctor` confirms it and a workstation render is intended.

## Roles and defaults
Use Blender for 3D objects, characters, environments, reconstructions, camera, lighting, material work, animation and compositing. Prefer Eevee where it meets the brief; choose another engine only with a clear need and hardware test. Scene output, fps, and frame ranges must be read from each project's `project.json` and `production_manifest.json`; shot files document local/global frame convention.

## Scene organization
Collections: `CAMERAS`, `ENVIRONMENT`, `SUBJECTS`, `PROPS`, `LIGHTS`, `FX`, `GUIDES` (non-rendering). Name objects by function; apply transforms where appropriate; use linked duplicates for repeated props. Keep a clean master scene and isolate shots when practical. Store external textures/fonts with clear relative paths and license notes.

## Performance
Use low-poly silhouettes, instances, baked/simple lighting, modest shadow resolution, small textures, and limited volumetrics/transparent layers. Preview at 25–50% resolution and low samples. Render only changed shots. Keep GPU device settings documented; never assume CUDA/OptiX support without checking driver/device. Save incremented versions before major changes.

## Color and output
Use a documented view transform and consistent color management. Export image sequences for robust shot rendering or ProRes-like intermediate only if available/storage allows; encode final master through a documented editor/FFmpeg workflow. Avoid repeated lossy encoding. Verify first/last frames, duration, dimensions, fps and audio after final mux.

## Headless smoke test
`blender -b --python tools/blender_smoke_test.py` where Blender is installed. The test creates a tiny scene and writes to a temporary path; it is not an episode deliverable. Record Blender version and result.
