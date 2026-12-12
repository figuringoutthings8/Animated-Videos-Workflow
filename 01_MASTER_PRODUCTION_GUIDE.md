# Master Production Guide

## Mission
Make concise animated documentaries that begin with a question, follow evidence, explain a mechanism, and end with a meaningful change in perspective. Be accessible without flattening uncertainty. Originality, accuracy, clarity, and repeatable production outrank spectacle.

## Project-driven technical spec (V2)
Duration, aspect ratio, resolution, frame rate, total frames, language, audio, subtitle and export requirements are selected per project in `project.json`; no single format is mandatory. The former 60-second vertical 1080×1920/30 fps specification remains available as the `vertical_short` preset. Every project must still use a frame-accurate manifest, readable safe areas, and validated final export. Audio may have a deliberate tail only if project duration/export settings allow it.

## Editorial principles
Hook in first 1–3 s; pose a central mystery; reveal evidence progressively; explain the causal mechanism; distinguish fact from interpretation; resolve with insight and a strong final image. Avoid generic intros, filler, overclaiming, false suspense, and dense on-screen copy. Narration is not a substitute for visual explanation.

## Repeatable gates
1. Intake & continuity scan.
2. Research / claim ledger / uncertainty review.
3. Narration and timing lock.
4. Storyboard and technical plan.
5. Asset search and creation.
6. Shot-level animation / preview.
7. Editorial assembly and sound.
8. Technical + factual QC.
9. Delivery, source credits, and memory updates.

Do not advance a consequential factual claim with unresolved sourcing. Escalate factual corrections to the owner before changing their supplied narration. Use original assets or assets with documented licenses. Cite research in companion materials; do not overload video with citations.

## File naming
`EP###_S##_##_shot-description_v###.blend`, `EP###_S##_##_scene.py`, `EP###_S##_##_preview.mp4`, `EP###_master_v###.mp4`. Keep renders and sources separate; never overwrite approved masters. Track version, frame range, software, dependencies, and provenance.

## Performance
Start with storyboard animatic and proxy render. Render individual shots where possible. Use Eevee for most stylized scenes; simplify lights/shadows, geometry and textures; render at reduced percentage for previews. Keep audio at 48 kHz. Archive only useful intermediates; protect storage headroom. A 60s frame sequence at 1080×1920 can be large; estimate before rendering.
