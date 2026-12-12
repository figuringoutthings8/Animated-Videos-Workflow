# Manim Community Workflow

## Role
Use Manim for math, scientific diagrams, graphs, data, timelines, map overlays, labels, annotations, abstract demonstrations, and explanatory transitions. Use the Community Edition (`manim` CLI), not a proprietary API assumption.

## Vertical frame
Configure a portrait camera/frame (9:16) and test actual renderer/version behavior. Keep text large and within safe margins. Build reusable helpers for palette, label styles, timing and transitions; avoid positioning by fragile pixel assumptions. Use vector assets where practical and note external dependencies.

## Code quality
One scene per class or logically related module; explicit names/constants; comments for non-obvious timing; deterministic data; no uncited factual numbers. Avoid excessive object counts and unnecessary high frame rates. A low-quality preview is mandatory before final rendering. Cache thoughtfully; clean only generated cache, never source assets.

## Commands
Check with `manim --version`. Preview a scene using `manim -pql path/to/file.py SceneName`. Full-resolution final settings must be explicitly read from the project's validated config; confirm duration and total frames in the manifest and assembled output. Use `templates/manim_scene_template.py` as a starting point.
