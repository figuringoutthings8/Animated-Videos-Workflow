# Manim Community Workflow

Assign Manim to mathematical/scientific diagrams, graphs, charts, timelines and explanatory vector sequences. Keep a Python scene source in the project, use explicit data sources and timing, and prefer reusable helpers from `tools/manim/scene_config.py`. Configure `pixel_width`, `pixel_height`, and `frame_rate` from `project.json` before constructing scene output. For a CLI shot use a scene-specific command array in the manifest, e.g.:
```json
["manim", "-ql", "--fps", "{fps}", "-r", "{width},{height}", "{source}", "SceneClass"]
```
Manim Community CLI options differ by version; confirm `manim render --help` on the installed version. The example is a starting point, not verified compatibility across releases. The output file path and clipping to shot-local frame range must be explicitly addressed in the command/scene; default Manim CLI output naming may require an adapter/wrapper. Until tested on the target environment, mark Manim render integration unverified.

Run `manim --version` and render a tiny sample before integration. Use low-quality previews, avoid excess VMobjects, ensure phone-size text, and validate dimensions/fps before assembly. This repo does not install Manim as part of the default Python requirements due native OS dependencies.
