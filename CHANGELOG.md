# Changelog

## V2.2 — 2026-12-13 — Blender-free 3D (`three` renderer + Sculta)
- Added a first-class **`three` renderer**: Three.js shots (`three@0.187.0`, `@remotion/three@4.0.549`, `@react-three/fiber@8.18.0`, pinned with Remotion) rendered by the new `ThreeShot` composition — declarative scene JSON (camera motions, lights, ground, primitives and GLB `model_file` objects with frame-derived `spin|bob|orbit|pulse` animation), deterministic per frame, no Blender/GPU/display required. Wired through validation, JSON schemas, CLI (`plan --renderer three`, `set-renderer`), `doctor`, fingerprints, and manifest dependency tracking (GLB changes invalidate only shots that use them; the payload is injected into the ephemeral render props, never the manifest).
- Added **Sculta integration** (`tools/models/sculta.py`): pinned `sculta-3d@0.4.6` npm package builds watertight GLB models plus studio PNG previews/SVG blueprints with provenance output for `assets/asset_register.json`. Example model: `examples/models/pedestal.*`.
- Changed auto-routing so 3D keywords recommend **`three` by default** (sandbox-safe); `blender` is now a listed per-shot alternative for workstation renders gated by `doctor`.
- Added instructions: `13_BLENDER_FREE_3D_WORKFLOW.md`, `docs/three/workflow.md`, `templates/three_scene.md`, updated `AGENT_WORKFLOW.md`/`ARENA_INSTRUCTIONS.md` routing rules, and cross-links from the Blender docs, README, architecture doc, and production-profile template.
- Added `--browser-executable` / `REMOTION_BROWSER_EXECUTABLE` / `ANIM_BROWSER_EXE` support in `remotion/render.mjs` for hosts that block Chrome's download host.
- Fixed assembly pixel format: full-range (`yuvj420p`/pc) shot outputs — including every Remotion render — are now range-converted to the limited-range `yuv420p` that `export.pixel_format` delivery and QC expect.
- Added opt-in integration test `tests/integration/test_three_render.py` + `tools/utilities/run_three_smoke.py`; e2e fixture `examples/three_e2e/`.
- Added agent-synthesized narration: `tools/audio/narration.py apply/verify` registers per-shot platform-speech files (`07_AUDIO/narration/<SHOT_ID>.<ext>`) as shot-aligned `audio_tracks` with provider/voice provenance, probed durations, loudness measurement and deliberate `gain_db` support, and builds `07_AUDIO/captions.srt` from approved `subtitle_text`, warning on shot-window overruns. The approval digest now excludes `audio_tracks`/`subtitles` so post-approval narration never re-gates the storyboard (shot-level edits still do). Voice-audition/style rules added to `AGENT_WORKFLOW.md`, `docs/audio/workflow.md` and `07_AUDIO_STYLE_GUIDE.md`; e2e fixture `examples/narration_demo/` narrated by user-auditioned Arena speech voice `voice-01`.
- Hardened the audio path after a pre-delivery review: **QC now measures the delivered mix** — `audio_silence` (present-but-silent audio fails), `audio_loudness` (style-guide window for voiceover) and `audio_true_peak` checks with thresholds in `config/quality_control.json`; `narration.py apply` preserves deliberate `gain_db` and manually edited `captions.srt` across re-applies (`--force-captions` regenerates) and warns on duplicate per-shot narration files; `doctor` falls back to imageio-ffmpeg like the rest of the pipeline. New tests cover the FFmpeg audio mix chain (adelay/gain/amix) and the QC guards.
- Evidence and limitations: see the V2.2 addendum in `PROJECT_STATUS.md`. Arena: unit suite **45 passed**; integration (opt-in) 3 passed; real ThreeShot→MP4→QC e2e passed (Sculta GLB included) using a Chromium supplied through the new browser-executable override; narration e2e QC 21/21 with final mix -15.90 LUFS / -3.04 dBTP. Blender remains untested (unchanged).

## V2.1 — 2026-12-12
- Added portable `AGENT_WORKFLOW.md`, a saved production-profile template, and a tested `create_episode.py` intake command. The agent can reuse standing settings across episodes; each episode keeps its own storyboard approval gate, and an existing episode destination is never overwritten.
- Added two unit tests for saved-profile episode intake and refusal to guess from an incomplete profile.
- Extended the existing V2 project in place with deterministic, explicitly heuristic storyboard planning, editable approval-gated manifests, optional provider hooks, per-shot renderer selection, reusable Remotion components, and Blender/Manim/composite/manual adapters.
- Added manifest v1-to-v2 migration, schema/semantic validation, SHA-256 dependency fingerprints, dirty-shot reporting, checkpoints and restart recovery.
- Added subtitle SRT/VTT tools, phrase-estimated captions, audio measurement/optional loudness normalization, FFmpeg assembly and render/QC validation.
- Fixed manual/import shot output duration/frame validation so it can validate against source geometry when the imported clip establishes that geometry. Assembly now refuses incomplete, stale, or invalid shot outputs instead of relying on a possibly stale final artifact.
- Evidence and limitations: see `V21_STATUS.md`. Arena core tests: 16 passed, 4 skipped; Remotion typecheck and end-to-end/mixed-renderer/recovery smoke tests passed. Blender and target Windows/GPU remain untested; overall target acceptance is pending.

## 2.0.0 — 2026-12-12 — in-progress local upgrade
- Audited and preserved the original foundation; recorded classifications and environment in `FOUNDATION_AUDIT.md`.
- Replaced fixed global output assumptions with configurable project presets/schema.
- Added Python CLI, project initialization, shot-plan generation, manifest validation, per-shot checkpoints and resume behavior.
- Added pinned Remotion 4.0.549 React/TypeScript renderer and reusable motion graphics components.
- Added FFmpeg assembly for shot concat, configurable audio mix, and SRT mux/burn-in; added ffprobe QC and SRT validation.
- Added asset registry, Blender shot adapter, Manim helper, audio loudness analyzer, Windows setup script, `.gitignore`, docs and tests.
- Verified actual Remotion rendering, FFmpeg final assembly, audio and subtitle integration, and video QC in Arena; Blender/Manim runtime remains blocked by missing software.
- Set 9:16 as the preferred starter/template aspect ratio while retaining landscape/square/custom profiles.
- Created and integrity-checked `Animated_Videos_V2_Production_System.zip` (source/docs only; caches and generated renders excluded); extracted package passes tests.
- No GitHub repository URL was supplied; all work remains local and unpushed.
