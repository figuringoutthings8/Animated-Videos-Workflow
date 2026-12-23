# Project Status — V2.0 Upgrade

**Project:** Animated Videos (technical production engine)  
**Status:** V2.16. V2.5/V2.5.1 first real delivery + automatic link; V2.6 Episode 01 delivered (historical certified below-bar negative reference); V2.6.1/V2.6.2 text budget, engagement principle, style north stars; V2.7 Episode 05 (`deliveries/ep05-rogue-earth/final.mp4`) delivered and certified as the NEW MINIMUM WORST-CASE quality benchmark for all future videos; **V2.8 Episode 06 (`deliveries/ep06-volcano-stole-summer/final.mp4`) delivered — custom Volcano comps, 10 shots, QC 0/0.** V2.12 Episode 10 (`deliveries/ep10-cleopatra-timeline/final.mp4`) delivered — Cleopatra timeline, 11 shots, 2-pass 6.06 Mbps, QC 0/0. V2.13 Episode 11 (`deliveries/ep11-monty-hall/final.mp4`) delivered — Monty Hall game show, 10 shots, 2-pass 5.99 Mbps, QC 0/0. V2.14 Episode 12 (`deliverables/ep12-birthday-paradox` → `deliveries/ep12-birthday-paradox/final.mp4`) delivered — birthday paradox, 10 shots, 2-pass 6.21 Mbps, QC 0/0. V2.15 Episode 13 (`deliveries/ep13-simpsons-paradox/final.mp4`) delivered — Simpson's paradox hospitals, 10 shots, 2-pass 6.17 Mbps, QC 0/0. V2.16 Episode 14 (`deliveries/ep14-hilbert-hotel/final.mp4`) delivered — Hilbert's Hotel infinite-rooms, 10 shots, 2-pass 6.06 Mbps, QC 0/0. (V2.9–V2.11 = EP07–EP09; their records were lost with the deleted session branch.)  
**Updated:** 2026-12-18


## Episode 17 — Could You Survive on Venus?

Delivered `deliveries/ep17-survive-venus/final.mp4`: 60 seconds, 1080×1920@30, 5.90 Mbps H.264, stereo AAC, −15.89 LUFS / −3.44 dBTP. Ten shots/six scenes; user-approved storyboard, auto-assigned voice-04, 28 caption cues. Final automated QC passed 21 checks with no errors or warnings; human audiovisual and factual review remains recommended. TypeScript clean; pytest 75 passed, 6 skipped.

## V2.16 addendum — Episode 14 delivered, 2026-12-18

**Why:** Episode 14 (*The Hotel With Infinite Rooms Is Always Full*) was produced end to end from the user-supplied 6-beat Hilbert's-hotel script on branch `arena/ca7e15de-…`: fresh-sandbox environment rebuild (venv, npm ci, sparticuz Chromium + `/tmp` toolchain), init/plan, agent enrichment to a 10-shot/6-scene storyboard, one user approval before render, TTS (voice-01 auto-assigned), window fit + narration apply, synthesized bed + 23 script-cued SFX, deliver, caption-sync rebuild (mp3 slot overflow fix), 2-pass bitrate fix, QC 0/0, 10-frame review grid, GitHub delivery. New `HotelScene3D`/`HotelDiagram2D` families (midnight blue / gold / white).

## V2.15 addendum — Episode 13 delivered, 2026-12-18
- `deliveries/ep13-simpsons-paradox/final.mp4`: 60.000 s / 1800 f, 1080×1920@30, 2-pass `6M` 6.17 Mbps (46.3 MB), AAC 48 kHz, −15.87 LUFS / −3.48 dBTP, QC passed 0/0, 27 caption cues.
- 10 shots / 6 scenes; approval digest `ef4d2116…`; atempo 1.137 (raw Σ65.20 s → Σ1800); voice-00 (auto-assigned); synth bed + 42 SFX (all six user beat cues); all hospital numbers labeled FICTIONAL ILLUSTRATIVE DATA.
- New `SimpsonScene3D` (6 modes) + `SimpsonDiagram2D` (3 modes), navy/white/teal handoff palette; 4 still-review rounds (portrait-FOV fixes, corridor narrowing, title/panel layout).

## V2.14 addendum — Episode 12 delivered, 2026-12-18
- `deliveries/ep12-birthday-paradox/final.mp4`: 60.000 s / 1800 f, 1080×1920@30, 2-pass `6M` 6.21 Mbps, AAC 48 kHz, −15.8 LUFS / −3.47 dBTP, QC passed 0/0, 27 caption cues.
- 10 shots / 6 scenes from the user's 6-beat script; approval digest `bf2d578d…`; atempo 1.05 (raw Σ58.93 s → Σ1800); voice-00 (auto-assigned); synth mystery bed + 34 SFX.
- New `BirthdayScene3D` (6 modes) + `BirthdayDiagram2D` (equation_build, probability_meter); still-review fixes: pinned hero pair, calendar arc repositioned + texture pre-mirrored, equation "=" overlap, chart z-fight.

## V2.13 addendum — Episode 11 delivered, 2026-12-18

**Why:** Episode 11 (*The Game Show That Punishes Your Intuition* — the Monty Hall problem) was produced end to end from the user-supplied 6-beat script following `AGENT_WORKFLOW.md`: full instruction re-pass, init/plan, agent enrichment to a 10-shot storyboard (consolidated from the planner's 17-shot draft so the entire TTS batch fit one synthesis turn), one user approval before render, TTS (voice-00), narration apply, synthesized bed + 17 SFX, deliver, 2-pass bitrate fix, QC, 30-frame review grid, GitHub delivery.

| Requirement | Status | Evidence / limitation |
|---|---|---|
| Episode 11 delivered & published | VERIFIED | `deliverables/ep11-monty-hall/10_EXPORTS/final.mp4` and `deliveries/ep11-monty-hall/final.mp4` — `1080×1920@30`, `1800` frames (`60.000 s`), H.264 2-pass `6M`/slow `yuv420p` `5.99 Mbps` (`44.9 MB`), AAC stereo `48 kHz` `−15.7 LUFS` / `−3.49 dBTP`, **`qc_passed: true` (0 errors, 0 warnings, 21 checks)**; delivery commit `32f970b`. |
| One-time storyboard approval before render | DONE | 10-shot / 6-scene agent-enriched storyboard approved once via arena ask; approval digest `4e9aa20ab9fa1c1fb6e48401b9a41b7261bf4115a3c13a8676e785132b45d7b8`; TTS-measured windows (atempo 1.110, Σ1800) finalized before the ask. |
| Visual review | DONE | 30-frame portrait grid inspected from the delivered MP4: all six beats read (x-ray preview with backlit car/goats, door-3 goat reveal, 50/50 fracture, 33%/67% transfer diagram, collapse zoom, 23-silhouette match cut); 2 pre-render still rounds fixed preview camera/panel opacity, goat backlight, and crowd door removal. |
| Reusable GameShow components | IMPLEMENTED & TESTED | `remotion/src/components/cosmic/GameShowScene3D.tsx` (5 modes) + `GameShowDiagram2D.tsx` (2 modes), registered in `GenericShot.tsx`; `pathPhase` half-phases for stage_doors / spotlight_pair / probability_transfer pairs; `tsc --noEmit` clean. |
| Audio chain | VERIFIED | 10 voiceover tracks (voice-00 — auto-assigned, only suitable voice in this session's pool; canonical voice-01 not present), uniform atempo ×1.110 with originals in `07_AUDIO/narration_original/`, 29 speech-anchored cues, `narration verify` 0 errors/0 warnings; 60 s bed + 17 SFX registered as `music`/`sfx`. |
| Verification | VERIFIED | `pytest -q`: `75 passed, 6 skipped`; `tsc --noEmit`: `TSC_OK`; validate + narration verify clean; standalone QC 0/0 after 2-pass re-encode (CRF15 first pass was 4.89 Mbps, below the 5.30 floor). |

## V2.12 addendum — Episode 10 delivered, 2026-12-18

**Why:** Episode 10 (*Cleopatra Was Closer to the Moon Landing Than the Pyramids*) was produced end to end from the user-supplied 6-beat script following `AGENT_WORKFLOW.md` on the new session branch: instruction review, env rebuild (incl. headless-Chromium WebGL fix), init/plan, agent enrichment to an 11-shot storyboard, one user approval before render, TTS (voice-00), narration apply, synthesized bed + 19 SFX, deliver, 2-pass bitrate fix, QC, 30-frame review grid, GitHub delivery. Version jumps to V2.12 to continue the user-visible sequence (EP07=V2.9, EP08=V2.10, EP09=V2.11 on the lost branch); V2.9–V2.11 records are unrecoverable with that branch.

| Requirement | Status | Evidence / limitation |
|---|---|---|
| Episode 10 delivered & published | VERIFIED | `deliverables/ep10-cleopatra-timeline/10_EXPORTS/final.mp4` and `deliveries/ep10-cleopatra-timeline/final.mp4` — `1080×1920@30`, `1800` frames (`60.000 s`), H.264 2-pass `6M`/slow `yuv420p` `6.06 Mbps` (`45.5 MB`), AAC stereo `48 kHz` `−15.96 LUFS` / `−3.47 dBTP`, **`qc_passed: true` (0 errors, 0 warnings, 21 checks)**; delivery commit `61ad735`. |
| One-time storyboard approval before render | DONE | 11-shot / 6-scene agent-enriched storyboard approved once via arena ask; approval digest `52fb786490953c59045207ad3613f66df8e882c4fcbe97d44d913aa8b1d29082`; TTS-measured windows (atempo 1.224, Σ1800) finalized before the ask. |
| Visual review | DONE | 30-frame portrait grid (1080×2304) reviewed via ASCII fallback (image viewer cache was stale in-session); all 11 shots also reviewed across 3 still rounds pre-render; full-res spot frame confirmed burned captions + progress bar. |
| Reusable Cleopatra components | IMPLEMENTED & TESTED | `remotion/src/components/cosmic/CleopatraScene3D.tsx` (5 modes) + `CleopatraDiagram2D.tsx` (2 modes), registered in `GenericShot.tsx`; `pathPhase` prop gives same-mode shot pairs continuous half-phases of one camera path; `tsc --noEmit` clean. |
| Audio chain | VERIFIED | 11 voiceover tracks (voice-00 — auto-assigned, only suitable voice in this session's pool; canonical voice-01 not present), uniform atempo ×1.224 with originals in `07_AUDIO/narration_original/`, 26 speech-anchored cues, `narration verify` 0 errors/0 warnings; 60 s bed + 19 SFX registered as `music`/`sfx`. |
| Verification | VERIFIED | `pytest -q`: `75 passed, 6 skipped`; `tsc --noEmit`: `TSC_OK`; validate + narration verify clean; standalone QC 0/0 after 2-pass re-encode (CRF15 first pass was 4.73 Mbps, below the 5.30 floor). |

## V2.8 addendum — Episode 06 delivered, 2026-12-16

**Why:** Episode 06 (*The Volcano That Stole Summer*) was produced end to end from the user-supplied 6-beat script following `AGENT_WORKFLOW.md`: instruction review, init, plan, agent enrichment to a 10-shot storyboard, one user approval before render, TTS, narration apply, synthesized bed + SFX, deliver, QC, ≥3-frame visual review, GitHub delivery. **The owner then approved EP06's video quality as good (2026-12-16)** and directed recording it in the instructions (`AGENT_WORKFLOW.md` §1, `ARENA_INSTRUCTIONS.md`, `START_HERE.md`, `docs/RENDER_QUALITY_CONTRACT.md` gate 7, `config/production_profile.json` `quality_bar.approved_reference`) — EP06 is now the owner-approved reference for history/earth-science hybrid episodes built from custom component families; EP05 (technical/audio) and EP03 (motion/staging) remain the floors.

| Requirement | Status | Evidence / limitation |
|---|---|---|
| Episode 06 delivered & published | VERIFIED | `deliverables/ep06-volcano-stole-summer/10_EXPORTS/final.mp4` and `deliveries/ep06-volcano-stole-summer/final.mp4` — `1080×1920@30`, `1800` frames (`60.000 s`), H.264 CRF 15/slow `yuv420p` `7.41 Mbps` (`55.6 MB`), AAC `48 kHz` stereo `−15.8 LUFS` / `LRA 3.5` / `−3.5 dBTP`, **`qc_passed: true` (0 errors, 0 warnings)**. |
| One-time storyboard approval before render | DONE | 10-shot / 6-scene agent-enriched storyboard approved once by the user via arena ask; approval digest `1f09159d5fbcc162e9f73e3cdfbabb025811b24a523b1686723087d7b67354b9`; timing finalized (TTS-measured) before the ask. |
| Visual review ≥3 frames/shot | DONE | 30 frames extracted from the delivered MP4 into 2 labeled review sheets (`EP06 REVIEW R3`); every shot reads correctly with burned captions, progress bar, and evident motion. |
| Reusable Volcano components | IMPLEMENTED & TESTED | `remotion/src/components/cosmic/VolcanoScene3D.tsx` (8 modes) + `VolcanoDiagram2D.tsx` (2 modes), registered in `GenericShot.tsx`; two fix rounds on staging (snow texture, crater glow, market brightness, veil, boat silhouette, diagram label gating); `tsc --noEmit` clean. |
| Audio chain | VERIFIED | 10 voiceover tracks (voice-00 — auto-assigned, only suitable voice in this session's pool; canonical voice-01 not present), uniform ×1.22 atempo (~155 wpm) with originals in `07_AUDIO/narration_original/`, shot windows re-fit to exact 1800 frames, 26 speech-anchored cues, `narration verify` 0 errors/0 warnings; 60 s synthesized ambient bed + 11 shot-synced SFX registered as `music`/`sfx`. |
| Verification | VERIFIED | `pytest -q`: `75 passed, 6 skipped`; `tsc --noEmit`: `TSC_OK`; `validate` + `narration verify` clean; QC 0/0; delivery push verified via GitHub API (55,551,861 bytes). |

## V2.7 addendum — Episode 05 delivered + NEW MINIMUM QUALITY BENCHMARK, 2026-12-15

**Why:** Episode 05 (*What If Earth Was Thrown Out of the Solar System?*) was produced end to end and approved by the owner as the **minimum worst acceptable quality floor** for all future videos (no future video may fall below EP05's animation, visual, audio, caption, or technical quality). The owner also reaffirmed reading/reviewing ALL repository instructions thoroughly before proceeding with any video, and updating and pushing these instructions to GitHub.

| Requirement | Status | Evidence / limitation |
|---|---|---|
| Episode 05 delivered & published | VERIFIED | `deliverables/ep05-rogue-earth/10_EXPORTS/final.mp4` and `deliveries/ep05-rogue-earth/final.mp4` — `1080×1920@30`, `1800` frames (`60.000 s`), H.264 CRF 18/slow `yuv420p` `5.30 Mbps` (`38 MB`), AAC `48 kHz` stereo `−15.9 LUFS` / `LRA 1.9 LU` / `−3.5 dBTP`, **`qc_passed: true` (`0` errors, `0` warnings)**. |
| New minimum quality floor locked in | DONE | `AGENT_WORKFLOW.md` §1, `ARENA_INSTRUCTIONS.md`, `START_HERE.md`, and `docs/RENDER_QUALITY_CONTRACT.md` declare EP05 as the minimum worst-case benchmark (future videos must meet or surpass EP05; EP01 stays strictly below-bar). |
| Reusable Remotion cosmic & subtitle upgrades | IMPLEMENTED & TESTED | `remotion/src/components/cosmic/` (`CosmicScene3D.tsx`, `CosmicDiagram2D.tsx`, `textures.ts`), registered in `GenericShot.tsx`; outer-DOM `delayRender()` + `GLTFLoader.parse(ArrayBuffer)` fix for Sculta GLBs; seamless `BackSide` Fresnel halos, pinpoint star sprites, zero-seam UV thermal shader, feathered ray planes, bold `Open Sans` SRT burn-in defaults in `tools/rendering/assemble_video.py`. |
| Verification | VERIFIED | `pytest -q`: `74 passed, 6 skipped`; `tsc --noEmit`: `TSC_OK`; visual spot-check of all 10 shots inside final assembled `final.mp4`. |

## 2026-12-15 instruction update
The canonical instructions now include the user's ten optional visual styles (quality-first, polished, not childish), improved script rewriting for requested word ranges (hook, story, truthful open loop, payoff, final count), and a clear stop-and-ask rule for unresolved material ambiguity. Captions burn in by default for registered narration; final H.264 encoding defaults to CRF 18/slow. Python compilation passed. Unit tests were not run: `pytest` is not installed in this environment.

## V2.6 addendum — Episode 01 + delivery hardening + raised quality bar, 2026-12-13

**Why:** Episode 01 ("What If the Sun Disappeared?") was produced end to end; the owner then directed (a) documented delivery of every video via a GitHub file-page link when sandbox access fails, (b) recorded that EP01 visuals fell short of expectations, and (c) merged the instruction updates.

| Requirement | Status | Evidence / limitation |
|---|---|---|
| Episode 01 delivered | VERIFIED | `deliverables/ep01-sun-disappeared/10_EXPORTS/final.mp4` — 60.000 s, 1080×1920@30, 14 shots, QC passed; also `deliveries/ep01-sun-disappeared/EP01-What-If-the-Sun-Disappeared-1080x1920-60s.mp4` in-repo. |
| Standing GitHub delivery link | IMPLEMENTED | `AGENT_WORKFLOW` §E + `ARENA_INSTRUCTIONS.md`: every delivery includes `**File page (click → Download button):** …/blob/<branch>/deliveries/<tag>/<asset>`; `publish_github_release.sh` prints it (release-asset path with `deliveries/` fallback — `uploads.github.com` is egress-blocked here). |
| Delivery 403 root-caused | FIXED + DOCUMENTED | Private-traffic sandbox (`e2b-traffic-access-token` header required; browsers cannot send it; create-only setting). Log: `docs/troubleshooting/ep01-production-issues.md` §F. |
| Every EP01 issue documented | DONE | Same file, §A–§G (staging, toolchain, verification ladder, audio/timeline, checker recipe, delivery, quality verdict). |
| Quality feedback captured | BAR RAISED | `AGENT_WORKFLOW` §1: frame-filling depth, textured3D objects, rich backgrounds, VFX energy, mandatory pre-delivery visual review (≥3 frames/shot by eye). |
| Verification | VERIFIED | unit 74/74, compileall, script `bash -n`; PR #12 merged to main. |

## V2.5 addendum — first real delivery: QC bug fixes + canonical playbook, 2026-12-13

**Why:** the owner required a finished studio-quality MP4 from the sandbox plus a workflow that encodes all standing instructions so they never have to repeat them.

| Requirement | Status | Evidence / limitation |
|---|---|---|
| Complete video delivered | VERIFIED AND TESTED | `deliverables/sleep_and_memory/10_EXPORTS/final.mp4` — 1080×1920@30, 60.000 s, 1800 frames, mixed 7×2D + 3×3D, voice-01 narration, **QC 22/22** (−16.68 LUFS, −3.43 dBTP, captions aligned). |
| Bugs from the real run fixed | FIXED AND TESTED | Caption cue stealing → speech-span attribution (regression test); true-peak overshoot → assembler limiter `level=0` at −3.5 dBFS after resample (QC-measured). |
| Workflow usable without re-instructions | IMPLEMENTED AND TESTED | `AGENT_WORKFLOW.md` rewritten as the canonical playbook (quality bar, standing decisions, sandbox env, runbook, fixed-bug table, pitfalls); `ARENA_INSTRUCTIONS.md` points to it; new `deliver` command collapses finish-stage into one fail-fast command (3 preflight unit tests). |
| Verification matrix | VERIFIED | unit 71 passed, `tsc`/`compileall` clean, deliverable QC 22/22. |

## V2.4 addendum — pipeline integrity + studio quality pass, 2026-12-13

**Why:** delivery review asked to confirm every pipeline stage works (no empty/null outputs), hunt remaining bugs, and raise visuals to studio/anime-grade quality with no compromises.

| Requirement | Status | Evidence / limitation |
|---|---|---|
| Every pipeline stage works, no empty/null output | VERIFIED AND TESTED | Fresh-project e2e audit init→qc: all stages asserted non-empty (manifest fields, storyboard, audio tracks, captions, renders >1 KB, final.mp4 with video+audio+subtitle streams, 22 QC checks with non-null details). Edge cases: empty script → graceful error, 1-sentence → 1 shot, unicode/emoji → plans correctly. |
| No dead-end failures | FIXED AND TESTED | Fresh project QC `audio_loudness` failure now has a path: projected-mix warning names the exact dB fix pre-assembly; `apply --auto-gain` (opt-in) computes true-peak-capped `gain_db` → −15.81 LUFS → QC 22/22. Report omits unknown fields (no `null` voice/duration). |
| Remaining bugs fixed | FIXED AND TESTED | Hung renders no longer freeze the pipeline (1800 s default timeout on Remotion/Blender/Manim with logged `RENDER_TIMEOUT`); post-render `version()` probe can no longer fail a successful shot. |
| Studio-grade visuals | IMPLEMENTED AND TESTED | Bundled Inter typeface (deterministic, delayRender-gated); RoomEnvironment IBL reflections; soft key-light shadows; emissive dust motes; subtler grid; color grade on both renderers; ease-out motion easing. Verified on re-rendered stills + fixtures. |
| Sync maintained | VERIFIED | `caption_sync` passes on all fixtures; duration/frame-count checks pass; drift warning fires when applicable. |

### V2.4 test evidence (this sandbox)
- `python -m pytest -q` → **71 passed, 6 skipped**.
- `RUN_MEDIA_INTEGRATION=1` → **3 passed**; `RUN_V21_MEDIA_TESTS=1` → **1 passed**; `tsc --noEmit`/`compileall` clean.
- Fresh-project e2e (init→qc) **22/22**; `examples/three_e2e` **12/12**; `examples/narration_demo` **22/22**.

### V2.4 known limitations
1. Blender/Manim adapters remain environment-gated (binaries unavailable here) — timeout/version fixes are code-reviewed, not executed against real binaries.
2. Auto-gain targets per-track loudness energy-weighted projection; multi-source mixes (music + voice) should still be reviewed by ear before delivery.

## V2.3 addendum — audio-locked captions + studio-grade visuals, 2026-12-13

**Why:** delivery review found captions/audio/video drifting apart (uniform word-count cue estimates) and default visuals reading as childish. V2.3 locks captions to measured speech and upgrades the default look to studio grade.

| Requirement | Status | Evidence / limitation |
|---|---|---|
| Captions anchored to real speech | IMPLEMENTED AND TESTED | `speech_spans()` (FFmpeg silencedetect) + `_cues_from_spans` phrase anchoring in `narration.py apply`; systematic-drift warning with speaking-rate hint. Unit tests: cue snapping, pause-pattern span detection. |
| QC catches caption drift | IMPLEMENTED AND TESTED | New `caption_sync` check (21 → **22** checks): first cue within [-0.6, +0.75] s of onset, last cue within [-0.75, +1.0] s of speech end, midpoint cue→track attribution. Fixture passes; shifted SRT fails (unit test). |
| No internal role names on screen | IMPLEMENTED AND TESTED | Eyebrow titles (`ARTIFACT`/`MECHANISM`) from sentence keywords with role/generic blocklist; `section_label` replaces `animated_title`. Unit test asserts no role word in any viewer-facing title. |
| Studio-grade default visuals | IMPLEMENTED AND TESTED | Cinematic `three` starter scene + `ThreeShot` `DEFAULT_SCENE` (near-black stage, key/fill/ambient/rim, fog, metallic materials, slow camera); vignette on every shot; refined title/caption typography. Unit test asserts lighting/material/camera constraints. |
| Element alignment in rendered output | IMPLEMENTED AND TESTED | Centered charts/SVG maps (were flex-start left-shifted), StatPill hugs content (was stretched full-width), WipeReveal wash fades (left a gray slab), single clean title underline (was per-line slicing), 3D caption clears the progress line (vertical % padding resolves against width), `safe center` layout prevents top clipping. Verified on re-rendered stills and fixture frames. |
| Studio film look (flatness fix) | IMPLEMENTED AND TESTED | Deterministic grain overlay (fixed tile, per-frame scroll), drifting warm glow, caption/label rise entrances, rim-light breathing + dust motes in 3D, ground past fog far plane (no visible edge), progress line in both renderers. |
| End-to-end proof | IMPLEMENTED AND TESTED | `examples/narration_demo` re-approved → re-rendered → assembled → **QC 22/22** (incl. `caption_sync`); `examples/three_e2e` → **QC 12/12**; mix -15.90 LUFS / -3.04 dBTP. |

### V2.3 test evidence (this sandbox)
- `.venv`: `python -m pytest -q` → **67 passed, 6 skipped** (incl. example-manifest on-screen-text regression guard).
- `RUN_MEDIA_INTEGRATION=1 python -m pytest -q tests/integration/` → **3 passed, 3 skipped** (full env: `PATH`, `ANIM_BROWSER_EXE`, `LD_LIBRARY_PATH`).
- `RUN_V21_MEDIA_TESTS=1 … test_v21_media.py` → **1 passed, 2 skipped**.
- `remotion/node_modules/.bin/tsc --noEmit -p remotion/tsconfig.json` → clean; `compileall` clean.
- Narration fixture QC: **22/22 checks**, `caption_sync` passing against measured spans.

### V2.3 known limitations
1. Cue alignment measures per narration file, not the final mix — mix-side silence (trimming/gain automation) is not re-measured at QC time.
2. Drift warning is advisory: it never re-times shots (speech is never auto-trimmed); correcting a systematic mismatch means re-recording or re-planning windows.
3. Eyebrow titles are single keywords by design; long multi-clause sentences may get a less-than-perfect label until a real LLM planner is plugged in.

## V2.2 addendum — Blender-free 3D (`three` renderer + Sculta), 2026-12-13

**Why:** Blender is not installable in agent sandboxes, so 3D-routed shots had no runnable renderer there. V2.2 adds a complete alternative: **Sculta** for 3D object creation and **Three.js via Remotion** for 3D video, plus explicit routing/instruction changes so agents never route a 3D shot to an unavailable renderer.

### Acceptance status (evidence-based, 2026-12-13)
| Requirement | Status | Evidence / limitation |
|---|---|---|
| `three` renderer plumbed through plan/validate/CLI/doctor/fingerprints | IMPLEMENTED AND TESTED | Unit tests (`tests/unit/test_three_renderer.py`, 12 tests); schemas accept `three`; planner routes 3D keywords to `three` with `blender` as alternative; `set-renderer --renderer blender` still honored. |
| `ThreeShot` composition (Three.js scene JSON → frames) | IMPLEMENTED AND TESTED | `npx tsc --noEmit` passes; real render verified (below). Deterministic `useCurrentFrame()` motion; GLB loading held by `delayRender`. |
| Sculta modeling helper (Blender-free objects) | IMPLEMENTED AND TESTED | Real builds in sandbox: `examples/models/pedestal.glb` (20,548 B, watertight, preview PNG verified visually) and smoke `smoke_part.glb` (6,192 B); pinned `sculta-3d@0.4.6` via npx; provenance dict for the asset register. |
| End-to-end 3D video without Blender | IMPLEMENTED AND TESTED | `examples/three_e2e`: plan → `three` routing → Sculta GLB → scene enrichment → validate → approve → doctor → render (S001 `ThreeShot` 50 frames + S002 `GenericShot` 22 frames, 540×960@24, 26 s total) → assemble → **QC 12/12 checks passed** (incl. pixel format, frame count, black-gap scan). Frame extracted and visually confirmed (pedestal GLB + spinning octahedron + grid + overlay). Resume re-run: both shots SKIPPED. |
| Runs in a Blender-less, download-blocked sandbox | IMPLEMENTED AND TESTED (environment-specific) | Chrome-for-Testing download host blocked here; `remotion/render.mjs` gained `--browser-executable`/`REMOTION_BROWSER_EXECUTABLE`/`ANIM_BROWSER_EXE`, used with an npm-shipped Chromium 158 + bundled libs. The workaround is documented, not a repository dependency; environments with a normal Remotion browser need no override. |
| Opt-in regression coverage | IMPLEMENTED AND TESTED | `RUN_MEDIA_INTEGRATION=1`: e2e Remotion smoke + new three smoke **2 passed**; `RUN_V21_MEDIA_TESTS=1` recovery/composite/QC test **1 passed** (validates the assembly range fix against existing flows). Default suite: **31 passed, 4 skipped** (Manim/Blender unavailable — unchanged). |
| Assembly honors `export.pixel_format=yuv420p` | IMPLEMENTED AND TESTED | Fixed pre-existing defect: Remotion shots are full-range (`yuvj420p`/pc), assembly relabeled without converting, QC failed `pixel_format`. Added `out_range=tv` conversion; QC now passes on the same inputs. |
| Agent-synthesized narration end-to-end | IMPLEMENTED AND TESTED | `examples/narration_demo`: user-auditioned Arena platform speech (`voice-01`; voices auditioned in male/female pairs on the script's own text) → per-shot MP3s → `narration.py apply` (shot-aligned tracks, captions, loudness) → assemble → **QC 18/18** (AAC 48 kHz, 6.000 s, subtitle stream/timing valid, no black gaps). Final mix **-15.90 LUFS / -3.04 dBTP** — inside the style-guide -14..-16 LUFS / ≤-1 dBTP targets after a deliberate +3.38 dB `gain_db` (pipeline never auto-normalizes speech). `verify` clean; speech anchored at both shot starts with a natural 0.54 s sentence breath at the boundary. Approval digest excludes `audio_tracks`/`subtitles` (unit-tested; shot edits still invalidate). Loudness-matched A/B alternatives for `voice-01`/`voice-02` produced alongside (`10_EXPORTS/narrated_voice-0{1,2}.mp4`, gitignored outputs). |
| Blender path | UNCHANGED — STILL BLOCKED BY ENVIRONMENT | No Blender in sandbox; all `blender` docs/tests behavior preserved (override, doctor check, adapter untouched). |

### V2.2 test evidence (this sandbox)
- `.venv` (pytest 9.0.3, jsonschema 4.26.0): `python -m pytest -q` → **62 passed, 6 skipped** (13 narration + 4 audio-mix/QC-guard + 14 workflow-hardening tests included; mixed 2D+3D single-video test runs under `RUN_MEDIA_INTEGRATION=1`).
- `RUN_MEDIA_INTEGRATION=1 python -m pytest -q tests/integration/` → **2 passed, 3 skipped** (Manim/Blender skips).
- `RUN_V21_MEDIA_TESTS=1 python -m pytest -q tests/integration/test_v21_media.py` → **1 passed, 2 skipped**.
- `cd remotion && npx tsc --noEmit` → passed (four pinned 3D packages added to `package.json`/lockfile).
- `python tools/utilities/run_three_smoke.py` (opt-in) → `qc_passed: true`, Sculta model built, 4.5 s warm.
- Full pipeline e2e recorded above under `examples/three_e2e/` (generated media git-ignored; fixture sources tracked).

### V2.2 known limitations
1. Visual quality still requires human review: the planner's starter scene is a placeholder, overlay titles can overlap geometry at long word counts, and scene lighting defaults are starting points.
2. Sculta is GPL-3.0-or-later tooling; record tool/version/script-hash provenance for produced models in `assets/asset_register.json`. Model faces/materials come from the GLB as authored.
3. The npm-shipped Chromium workaround is host-specific and not bundled; on normal hosts Remotion downloads its own browser.
4. Windows/GPU/Blender workstation acceptance remains pending exactly as stated for V2.1.



## Audit and preservation
- Audited the local `Animated-Videos/` folder and original ZIP. Local tree and ZIP file list matched. The ZIP wraps files in one `THE_MISSING_PIECE/` directory; extract its contents into the GitHub repository root if root-level placement is wanted.
- Full keep/improve/extend/missing classification: `FOUNDATION_AUDIT.md`.
- Preserved legacy series/creative guides, episode skeleton, and human production templates. Updated technical docs to make output specs project-configurable, not globally fixed.
- GitHub URL was not supplied. No remote repository or branches were inspected; nothing has been committed, pushed, or merged.

## V2 implementation delivered
- JSON project configuration, aspect-ratio/frame validation, presets, schemas and QC policy. The default preference and project templates use 9:16; landscape remains an optional preset.
- Python CLI: `init`, `plan`/`storyboard`, `validate`, `doctor`, `status`, `render`, `resume`, `assemble`, `qc`.
- Deterministic sentence/word-weighted draft plan and machine manifest with half-open frame ranges.
- Fingerprinted per-shot checkpoints; force rerender option; refuses accidental project init/plan overwrite.
- Remotion 4.0.549/React/TypeScript component library + automated headless renderer; exact Remotion package versions synchronized and lockfile checked in. Browser bundle caches and `node_modules` are excluded from Git/ZIP.
- FFmpeg ordered assembly; clip normalization; optional multitrack audio, SRT mux/burn-in; ffprobe video/audio/subtitle checks; SRT timing validation; optional FFmpeg black-interval scan (warnings, not definitive editorial judgment).
- Asset provenance/license register, Blender render helper, Manim timing/config helper, audio loudness analyzer, PowerShell setup script, `.gitignore`, docs and tests.
- Original source-only sample fixture at `examples/sample_project/`. Test renders, generated caches, and checkpoints are not packaged/versioned.

## Acceptance status (evidence-based)
| Requirement | Status | Evidence / limitation |
|---|---|---|
| Initialize a project from config | IMPLEMENTED AND TESTED | Python unit tests; sample project initialized through CLI/core. |
| Create/validate project manifest | IMPLEMENTED AND TESTED | Unit tests and schema validation with jsonschema 4.26.0. |
| Turn supplied script into structured draft plan | IMPLEMENTED AND TESTED | Unit tests; deterministic sentence segmentation and word-weighted timing only—not semantic analysis, research, fact checking, or final storyboard judgment. |
| Manim scene rendered | BLOCKED BY ENVIRONMENT | Manim not installed; helper/command adapter not executed. |
| Blender scene rendered | BLOCKED BY ENVIRONMENT | Blender/bpy not installed; Blender helper syntax-checked only, not runtime-tested. |
| Assemble scenes through FFmpeg | IMPLEMENTED AND TESTED | Real two-shot H.264 assembly via FFmpeg static binary from imageio-ffmpeg 0.8.2. System FFmpeg not on PATH in Arena. |
| Audio integration | IMPLEMENTED AND TESTED | Generated test tone mixed and output AAC 48 kHz/duration probed. Loudness measurement utility not part of that e2e test. |
| Subtitle integration | IMPLEMENTED AND TESTED (external SRT) | SRT muxed as MP4 subtitle stream and timing checked. Burn-in code exists but was not separately tested. |
| Validate final video | IMPLEMENTED AND TESTED | ffprobe passed 270×480, 24 fps, 48 frames/2 s (and a separate 4 s sample), H.264, AAC 48 kHz, yuv420p, subtitle stream. |
| Identify failed/missing shots | PARTIALLY IMPLEMENTED | Missing outputs and command failures stop render and generate per-shot logs/status; broader dependency/asset diagnostics via `doctor` and validators. |
| Resume without rerendering unchanged successful shots | IMPLEMENTED AND TESTED (unit/mock) | Unit test verifies skip and changed-shot invalidation. Full real-render failure/recovery cycle not run. |
| Update project docs/status and handoff | IMPLEMENTED LOCALLY | Audit, status, changelog, setup and workflow guides updated. Not synchronized to GitHub. |

## Test evidence
- `python3 -m pytest -q`: **10 passed** (unit/config/manifest/assembly command/SRT/recovery tests). Media integration test is opt-in.
- `npx tsc --noEmit`: passed on Remotion source.
- Actual Remotion 4.0.549 headless render: passed, including first-time Chromium download; 24-frame 270×480 H.264 smoke clip.
- `python tools/utilities/run_end_to_end_smoke.py ...`: passed end-to-end with two Remotion shots, FFmpeg concat, a generated tone, SRT mux, ffprobe and QC. Actual export reported 48 frames, 2.000 seconds, H.264, AAC 48 kHz, yuv420p; all automated checks passed, including black scan (0 candidate intervals with configured threshold). Temporary output was removed after the test.
- Audio loudness analyzer was run against the test tone: -14.05 LUFS / -10.31 dBTP; no clipping risk. This is a measurement check, not a final mix approval.
- Upgrade ZIP: `Animated_Videos_V2_Production_System.zip` contains 118 source/documentation files, passes `unzip -t`, excludes `node_modules`, browser/render caches and generated videos, and its extracted contents pass the same Python suite (10 passed, 1 opt-in integration test skipped).
- GitHub remote repository verification: not applicable; no URL was provided.

## Arena environment vs target workstation
- Arena: Python 3.13.18; Node 20.20.2; npm 10.8.2; Remotion 4.0.549; pytest 9.0.3; jsonschema 4.26.0.
- Blender and Manim unavailable. `ffmpeg`/`ffprobe` are not system PATH commands; the e2e test used imageio-ffmpeg's full static FFmpeg and Remotion's bundled ffprobe. No `nvidia-smi`; GPU/device/driver and RAM not verified. Linux container has 2 logical CPUs and about 20 GiB workspace at initial check.
- This does not verify the owner's Windows Ryzen/16 GB/GTX 1650. Test Blender/Manim versions, FFmpeg filters/codecs, GPU/CPU fallback, Remotion headless browser, and storage on that workstation.

## Known limitations / next work
1. Add tested Blender and Manim renderer adapters and target-machine integration tests.
2. Expand script analysis/storyboard to richer structured input while keeping AI-dependent research/creative judgment explicit; current planner is only a draft utility.
3. Add failure injection and a real renderer resume integration test.
4. Test subtitles burn-in and audio loudness/clipping analysis in FFmpeg; black-frame scan needs reviewed thresholds and always requires human review.
5. Improve asset packaging/dependency collection and add integration coverage for missing asset paths.
6. Provide repository URL; compare this local upgrade with current GitHub contents before any upload/merge.

## Immediate next action
Run `SETUP.md` on the target Windows workstation, then `python tools/check_environment.py`, `python tools/pipeline/main.py doctor --project examples/sample_project`, `python -m pytest -q`, and the opt-in smoke test. Share the GitHub repository URL before future modifications.

## EP03 delivered — 2026-12-15
- `deliverables/ep03-atmosphere-vanished/10_EXPORTS/final.mp4` — 11 shots, 1800 frames, 60.000 s, 1080×1920@30, H.264 CRF 15 `5.73 Mbps`, AAC stereo 48 kHz, `−16.26 LUFS`, `−3.54 dBTP`, QC PASS.
- Storyboard: 10 authored `three` compositions (`AtmosphereScene3D`) + 1 `remotion` diagram (`AtmosphereDiagram2D`) — doorway sky collapse, aftermath, layered shells, magnetosphere, vacuum chamber, boiling ocean, descent, silent city, Rayleigh scatter, dark Earth, abyss handoff.
- Reusable fixes landed in code: `amix` normalize-probe fallback + forced stereo layout in `tools/rendering/assemble_video.py`, larger facade windows, radial lamp pools, abyss cross-section backdrop.
- Visual review: ≥3 frames per shot inspected at full resolution before `deliver`; weakest shots (street/city/vacuum/abyss) were rebuilt after review rather than shipped.

## Motion benchmark recorded — 2026-12-15 (EP03)
- The owner approved EP03's animation and visual motion, so **EP03 (`deliveries/ep03-atmosphere-vanished/final.mp4`) is now the animation & visual-motion floor**, alongside **EP05** (`deliveries/ep05-rogue-earth/final.mp4`) as the technical/audio/caption floor.
- Standing rules written into `AGENT_WORKFLOW.md` §1, `ARENA_INSTRUCTIONS.md`, `START_HERE.md`, `docs/RENDER_QUALITY_CONTRACT.md` (gate 6) and `config/production_profile.json`: one eased camera move + secondary ambient motion per shot, cut-on-motion at ~5–6 s per shot, silhouette-first staging for dark scenes with one motivated warm accent, layered depth with no empty black regions, radial ground light (never hard additive rectangles), readable texture scale, narration-synced diagram builds, and an ambient bed with shot-synced stingers.
- Reusable implementations to extend rather than replace: `AtmosphereShared.tsx`, `AtmosphereScenes.tsx` (`AtmosphereScene3D`, 11 modes), `AtmosphereDiagram2D.tsx`.

## EP04 delivered — 2026-12-15 — ocean conveyor belt
- Project: `deliverables/ep04-what-if-the-ocean-conveyor-belt-stopped/` (generated project folder is excluded from Git by the existing `deliverables/` ignore rule). The final MP4 is included at `deliveries/ep04-ocean-conveyor-belt/final.mp4` ([direct download](https://raw.githubusercontent.com/figuringoutthings8/Animated-Videos-Workflow/arena/39099595-animated-videos-workflow/deliveries/ep04-ocean-conveyor-belt/final.mp4)).
- Final video: 12 approved five-second shots, 60.000 s / 1,800 frames, 1080×1920@30, H.264 `yuv420p`, AAC stereo 48 kHz, burned-in captions. Container duration is 60.010 s because of AAC packet padding, within the configured tolerance.
- Implemented `OceanScene3D` and `OceanDiagram2D`; all 12 rendered shots completed and visually sampled in the assembled export. Twelve narration cues fit their shot windows. Final audio measures −16.38 LUFS integrated / −1.67 dBTP.
- Final machine QC: PASS, no errors/warnings; captions synchronize within tolerance, zero potentially black intervals ≥0.5 s, full FFmpeg decode successful. QC report: `deliverables/ep04-what-if-the-ocean-conveyor-belt-stopped/11_DELIVERY/QC_report.json`; readable summary: `11_DELIVERY/EP04_FINAL_QC_SUMMARY.md`.
- Science guardrails: distinguish AMOC/regional sinking processes from wider global circulation, qualify changes to some major components, and do not suggest all currents stop together. The ending preserves the ocean-to-space Episode 5 handoff.
- Verification: Python suite **75 passed, 6 skipped**; TypeScript check, project validation, and manifest approval passed. The repository QC policy still recommends a complete subjective listen-through; automated checks cannot judge subjective mix balance.

## EP16 delivered — 2026-12-19 — Could You Survive on Mars Without a Spacesuit?
- `deliveries/ep16-survive-mars/final.mp4` — 10 shots, 1800 frames, 60.000 s, 1080×1920@30, H.264 2-pass `6.13 Mbps`, AAC stereo 48 kHz, `−15.79 LUFS`, `−3.47 dBTP`, QC PASS (0/0), 28 burned-in cues.
- Storyboard: 8× `MarsScene3D` three shots + 2× `MarsDiagram2D` blueprint diagrams (approved digest `43e7bcdd…`); voice-03 auto-assigned, uniform atempo 1.26; music bed + 28 SFX.
- Two still-review rounds fixed framing/cropping/build-timing defects (hook readability, orbital compare, CO₂ chip, diagram builds, droplet/sublimation ending, S010 sun-flare blob).
- Release tag `ep16-survive-mars` on branch `arena/ca7e15de-animated-videos-workflow` (commit `e7015b8`).
