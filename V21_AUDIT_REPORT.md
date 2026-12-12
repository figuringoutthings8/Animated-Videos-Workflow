# V2.1 Repository Audit and Gap Analysis

**Audit performed:** 2026-12-12, before V2.1 code changes.  
**Repository state:** Local `/home/user/Animated-Videos` tree inspected. It is not a Git working tree (`git rev-parse` reports no repository), no GitHub URL was included in this request, and no remote/branch can be inspected. Treat this local V2 ZIP-derived project as the available source and produce a local upgrade package; do not claim a remote update.

## Existing architecture worth preserving
- Python pipeline under `tools/pipeline/`: project initialization, v1 JSON config/manifest validation, deterministic sentence/word-weighted planner, CLI, and checkpoint state.
- Existing project-specific Remotion integration: pinned 4.0.549 packages, headless render script with bundle cache, shared primitives, generic shot composition.
- Existing FFmpeg assembly and ffprobe QC for H.264/AAC MP4, external audio tracks and SRT, plus SRT validation and audio loudness measurement.
- Existing asset register utility, Blender background-render helper, Manim config/timing helper, Windows setup script, and low-resolution Remotion/audio/SRT sample fixture.
- Existing unit suite (10 passing before V2.1); e2e media smoke was previously run on Remotion + static FFmpeg. Preserve these paths and evolve them instead of starting a parallel pipeline.

## Classification and gaps

| Area | Classification | Actual finding |
|---|---|---|
| Config/presets and project initialization | KEEP + EXTEND | Supports variable geometry/timing and 9:16 default. Manifest schema is v1 and has no explicit migration workflow. |
| Storyboard planner | IMPROVE | `build_plan()` splits punctuation/newlines and distributes by token count. It has no semantic/narrative labels, scene grouping, visual requirements, confidence, provider interface, or human approval gate. Its current docstring correctly calls it deterministic. |
| Renderer routing | IMPROVE | `plan` takes one renderer for the whole plan. Schema/dispatch supports Remotion, Blender, Manim and external-video only; no recommendation engine, per-shot auto routing, composite or manual renderer. |
| Remotion | KEEP + EXTEND | Real renderer is implemented and was previously rendered. Library currently has generic typography/caption, chart/stat, route, lower-third and wipe primitives; no component registry/typed catalogue, narration highlighting, dialogue layouts, transitions/visual test gallery or component-selection integration. |
| Blender | IMPROVE / BLOCKED FOR RUNTIME | `render_shot.py` is a small bpy helper for opening an existing .blend and outputting a video. No Python scene-generation adapter, version/device discovery, output probing/recovery adapter or real Blender render evidence. Blender absent in this environment. |
| Manim | IMPROVE / BLOCKED FOR RUNTIME | `scene_config.py` provides frame-size/timing helpers only. There is no Manim CLI adapter/output locator/normalizer, example rendered scene or real render evidence. Manim absent. |
| Composite/manual routing | MISSING | No schema/adapter for renderer layers or human-rendered asset handoff. Current FFmpeg joins full-frame shots with hard cuts, not synchronized layers. |
| Audio/subtitles | EXTEND | FFmpeg mixes supplied tracks and supports SRT mux/burn. Audio analysis is a separate measurement utility. No TTS/STT provider interface, imported VTT parsing, transcript-to-captions, word-level timing or narration-duration planning. |
| Asset/fingerprint system | IMPROVE | Global register validates a basic path/license entry. `_fingerprint()` hashes shot JSON/settings plus limited source/command/Remotion code paths; it does not content-hash all `assets`/`dependencies`, enumerate references, store per-file evidence, include actual renderer versions, or invalidate dependants comprehensively. |
| Render recovery | IMPROVE | Per-shot state records status/size/mtime/fingerprint. A successful process is accepted on file size alone (not media probe). States are lowercase and no explicit interrupted/dirty transition is present. Resume behavior has unit/mock coverage, not a real kill/restart/asset-change integration test. |
| QC / assembly | KEEP + EXTEND | Tested FFmpeg path currently normalizes/joins MP4 shots, mixes supplied tracks and checks final media. Mixed-renderer *full-frame* shots can be joined; multi-layer composite is absent. Technical and human QC are clearly separated. |
| Tests/docs | KEEP + UPDATE | Unit tests and a Remotion+FFmpeg smoke are useful. Integration test is opt-in and does not include Blender/Manim/mixed output or recovery interruption. Docs currently disclose limitations; update only to match new tested features. |

## Environment evidence
- Python 3.13.18, Node 20.20.2, npm 10.8.2, pytest 9.0.3; Remotion dependencies exist in the local workspace and its previous test used downloaded headless Chromium.
- Blender, Manim, system FFmpeg and system ffprobe are not available on PATH in Arena. Prior end-to-end assembly used a separately installed static FFmpeg binary and Remotion's bundled ffprobe; that does not establish Windows setup.
- Arena hardware is not the owner's Windows Ryzen / 16 GB / GTX 1650. GPU driver and target device cannot be verified here.

## Upgrade sequencing
1. Preserve current core and define a V2 manifest migration.
2. Add deterministic semantic/story-structure planning and a provider plug-in boundary, with human approval before rendering.
3. Route each shot independently and support manual/composite status honestly.
4. Add genuine dependency manifests, SHA-256 evidence, renderer/tool versions, dirty detection and validated output state transitions.
5. Implement renderer adapters/examples that can be executed where software exists; test Remotion deeply and explicitly mark Blender/Manim runtime integration blocked if still unavailable.
6. Expand Remotion catalogue, audio/subtitle interfaces, and recovery integration tests as environment permits.

This audit is the baseline. No implementation files were changed before it was written. User script content was not supplied; no episode or subject is being created.
