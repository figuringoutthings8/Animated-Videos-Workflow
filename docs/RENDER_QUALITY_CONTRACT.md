# Render quality contract (default for every episode)

This is the persistent production rulebook. Apply it without asking the user to repeat it; project-specific overrides belong in the saved production profile/project manifest.

## Non-negotiable delivery gates

1. **Captions:** When narration is registered, generate/retain timed captions and burn them into the final picture by default. `subtitles.burn_in: false` is an intentional opt-out for a delivery that specifically needs selectable captions. Never silently switch a narrated episode to captions-off. Check that the caption file exists, parses, fits the timeline, and passes the speech-sync check before release.
2. **Alignment:** Use a single project canvas, frame rate, and coordinate system for all shots. Keep text and important objects inside the title-safe area; avoid independent manual scaling/positioning of related elements. Fit/pad/crop rules must be explicit and consistent. Review every cut and composited layer for drift, clipping, unintended overlap, and continuity before delivery.
3. **Image quality:** Final exports use delivery-quality settings (H.264 CRF 18 / slow by default; configurable in project `export.crf` and `export.preset`), target dimensions/FPS, and `yuv420p`. Previews are not deliverables. Re-render stale or invalid shots rather than assembling them.
4. **Validation:** Run the project's QC after assembly. A delivery is not complete if technical checks fail. Inspect the complete rendered video at normal speed and spot-check captions, object alignment, transitions, and fine detail; automated QC cannot judge visual polish. Fix and rerun QC, don't merely report known failures.
5. **Minimum worst-case quality benchmark (EP05 floor, user directive 2026-12-15):** `deliveries/ep05-rogue-earth/final.mp4` (`1080×1920@30`, `1800` frames / `60.000 s`, H.264 CRF 18/slow `yuv420p` `5.30 Mbps`, AAC `48 kHz` `−15.9 LUFS` / `−3.5 dBTP`, `qc_passed: true` with `0` errors and `0` warnings) is the **minimum worst acceptable quality** for all future episodes — no video may ship below this bar. Technical defaults locked in from EP05:
   - Read all repository instructions thoroughly **before** starting any video.
   - Burned-in captions default to bold `Open Sans` (`fontsdir=/tmp/fonts`, `FontSize=10.5`, `MarginV=26`, `MarginL=28`, `MarginR=28`, `Alignment=2`) via `tools/rendering/assemble_video.py`, clearing `GlobalProgressBar` with balanced 2-line wraps.
   - Embedded GLB loading in custom Three.js/Remotion compositions calls `delayRender()` in `useState` **outside** `<ThreeCanvas>` and decodes via `GLTFLoader.parse(ArrayBuffer)` so Sculta assets never vanish on frame capture.
   - Shader/geometry hygiene: round star sprites (`getStarTexture()`), seamless `BackSide` Fresnel halos (`pow(clamp(-dot(N, V), 0.0, 1.0), ...)`), exact `2π` longitude UV wrap (`6.2831853 * k`), feathered ray planes (`getRayTexture()`) offset past coplanar faces, fog-blended ceilings, and hidden cone UV seams.
   - Future episodes should exceed EP05 further (tighter 120–135 word scripts for `atempo ~1.0–1.10×`, higher-detail organic geometry/foliage, richer basalt/soil textures, deeper parallax & multi-layer transitions).
6. **Animation & visual-motion benchmark (EP03, user directive 2026-12-15):** `deliveries/ep03-atmosphere-vanished/final.mp4` was approved for its animation and visual motion and is now the **motion floor**: `1080×1920@30`, `1800` frames, 10–11 shots at ~5–6 s, H.264 CRF 15/slow `yuv420p` **`5.73 Mbps`**, AAC **stereo** `48 kHz`, `−16.3 LUFS` / `−3.5 dBTP`, 22 speech-anchored cues, `qc_passed: true`. Craft rules to reproduce:
   - One eased primary camera move per shot **plus** secondary ambient motion (dust, vapour, currents, waves, dissolving clouds) — no locked-off frames.
   - Cut on motion: boundaries land at the peak of a move or on a visual beat.
   - Silhouette-first staging for dark scenes against a graded sky, with a single motivated warm accent light; layered depth in every frame; no empty black regions.
   - Ground light uses radial glow sprites, never hard additive rectangles; emissive rims separate forms from the sky; texture scale must stay readable at the shot's closest distance (no moiré window grilles).
   - Diagrams build in narration-synced stages then dissolve, with the lower third lit so caption space is never dead space.
   - Full-length synthesized ambient bed + shot-synced stinger on significant cuts.
   - Reuse the authored modes in `remotion/src/components/cosmic/AtmosphereScenes.tsx` (`AtmosphereScene3D`) and `AtmosphereDiagram2D.tsx` before authoring new scenes.
   - Preferred export for dark, motion-heavy content: `export.crf: 15` so bitrate clears the `5.30 Mbps` floor.

## Motion and style selection

Choose motion and visual treatment according to the story and medium, not as decoration. Approved optional styles: Soft 3D, Flat Cartoon, Line Art, Halftone print, 16-bit pixel, Ink silhouette, Vintage comic, 8-bit sprite, Paper cutout, and 90s low poly. Use one only when it strengthens clarity, storytelling, or craft and can be rendered well. Keep it polished and editorial, not childish; never sacrifice readability, factual dignity, continuity, or image quality. Otherwise use the established cinematic hybrid style. Motion examples: restrained fades/position reveals for explanatory text; staged builds and count-up/reveal for data; smooth camera/object movement for 3D; wipes or match cuts only when they clarify a transition. Keep easing, direction, scale, palette, typography, and screen placement coherent across adjacent shots. Avoid competing simultaneous motion, unnecessary bounce, motion that obscures labels, and abrupt changes in camera/scale. Record choices in the storyboard and reuse them consistently unless the user asks for a change.

## Persistent preferences

Save repeated project-wide decisions in `config/production_profile.json` (never just in a one-off prompt), and reuse them for future episodes. Before asking a question, check this contract, `AGENT_WORKFLOW.md`, the project profile, and prior approved work. If a material ambiguity or conflict remains, stop the affected work and ask one focused question; do not guess or produce a speculative result. For details covered by these instructions, proceed without asking again.
