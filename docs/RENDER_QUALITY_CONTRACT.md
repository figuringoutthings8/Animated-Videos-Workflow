# Render quality contract (default for every episode)

This is the persistent production rulebook. Apply it without asking the user to repeat it; project-specific overrides belong in the saved production profile/project manifest.

## Non-negotiable delivery gates

1. **Captions:** When narration is registered, generate/retain timed captions and burn them into the final picture by default. `subtitles.burn_in: false` is an intentional opt-out for a delivery that specifically needs selectable captions. Never silently switch a narrated episode to captions-off. Check that the caption file exists, parses, fits the timeline, and passes the speech-sync check before release.
2. **Alignment:** Use a single project canvas, frame rate, and coordinate system for all shots. Keep text and important objects inside the title-safe area; avoid independent manual scaling/positioning of related elements. Fit/pad/crop rules must be explicit and consistent. Review every cut and composited layer for drift, clipping, unintended overlap, and continuity before delivery.
3. **Image quality:** Final exports use delivery-quality settings (H.264 CRF 18 / slow by default; configurable in project `export.crf` and `export.preset`), target dimensions/FPS, and `yuv420p`. Previews are not deliverables. Re-render stale or invalid shots rather than assembling them.
4. **Validation:** Run the project's QC after assembly. A delivery is not complete if technical checks fail. Inspect the complete rendered video at normal speed and spot-check captions, object alignment, transitions, and fine detail; automated QC cannot judge visual polish. Fix and rerun QC, don't merely report known failures.

## Motion and style selection

Choose motion and visual treatment according to the story and medium, not as decoration. Approved optional styles: Soft 3D, Flat Cartoon, Line Art, Halftone print, 16-bit pixel, Ink silhouette, Vintage comic, 8-bit sprite, Paper cutout, and 90s low poly. Use one only when it strengthens clarity, storytelling, or craft and can be rendered well. Keep it polished and editorial, not childish; never sacrifice readability, factual dignity, continuity, or image quality. Otherwise use the established cinematic hybrid style. Motion examples: restrained fades/position reveals for explanatory text; staged builds and count-up/reveal for data; smooth camera/object movement for 3D; wipes or match cuts only when they clarify a transition. Keep easing, direction, scale, palette, typography, and screen placement coherent across adjacent shots. Avoid competing simultaneous motion, unnecessary bounce, motion that obscures labels, and abrupt changes in camera/scale. Record choices in the storyboard and reuse them consistently unless the user asks for a change.

## Persistent preferences

Save repeated project-wide decisions in `config/production_profile.json` (never just in a one-off prompt), and reuse them for future episodes. Before asking a question, check this contract, `AGENT_WORKFLOW.md`, the project profile, and prior approved work. If a material ambiguity or conflict remains, stop the affected work and ask one focused question; do not guess or produce a speculative result. For details covered by these instructions, proceed without asking again.
