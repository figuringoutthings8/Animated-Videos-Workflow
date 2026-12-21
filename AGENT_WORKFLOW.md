# Agent-operated production workflow — the canonical playbook

This is the **single instruction file** for producing videos from a user-supplied script.

It encodes every standing requirement from the owner's briefs so the agent never has to
be re-told them. The repository code and this file are the source of truth; chat memory
is not. **Before proceeding with ANY video, read and go through ALL repository
instructions thoroughly** (`START_HERE.md`, `ARENA_INSTRUCTIONS.md`, this file,
`docs/RENDER_QUALITY_CONTRACT.md`, `PROJECT_STATUS.md`, `CHANGELOG.md`, and relevant
`docs/` / troubleshooting notes) — never start planning or rendering until all standing
rules are reviewed.

## Beverage & Bar subject-specific instruction
For every new script, automatically inspect the complete narration and determine its central subject without waiting for the user to name a category or repeat these instructions. If it is centrally about bartending, beverages, mixology, spirits, beer, wine, brewing, winemaking, liqueurs, beverage science, hospitality or bar operations, read and follow [`BEVERAGE_BAR_PRODUCTION_INSTRUCTIONS.md`](BEVERAGE_BAR_PRODUCTION_INSTRUCTIONS.md) as creative direction within this existing workflow. Determine relevance from the full narration and central purpose—not a stray keyword. For unrelated scripts, keep using the established general direction. This is instruction-only: do not add or substitute a workflow, change production commands/configuration, or alter the existing approval, renderer, rendering, audio, assembly, QC or continuity systems.

**Contract:** the user provides a script → the agent produces a finished, studio-quality
MP4 in the sandbox. The user does not operate the repo (no commits/merges/PRs unless
they explicitly ask). The repo exists only as the local production workflow.

---

## 1. Standing quality bar (never compromise — applies to every video)

**Enforcement contract:** [`docs/RENDER_QUALITY_CONTRACT.md`](docs/RENDER_QUALITY_CONTRACT.md) is the concise, machine-adjacent checklist for captions, composition alignment, final encoding quality, QC, and motion selection. Apply it to each episode; fixes must become reusable defaults, not one-off chat instructions.

- **MINIMUM QUALITY BENCHMARK — EP05 IS THE NEW FLOOR (user directive, 2026-12-15):**
  **Episode 05 (`deliveries/ep05-rogue-earth/final.mp4` — *What If Earth Was Thrown Out of the Solar System?*) is the MINIMUM WORST acceptable animation and production quality for ALL future videos. No future video may be below EP05's quality — treat EP05 as the floor to match or surpass, never the ceiling.**
  - Reference artifact: `deliveries/ep05-rogue-earth/final.mp4` (and `deliverables/ep05-rogue-earth/10_EXPORTS/final.mp4`).
  - Verified baseline specs to **meet or exceed**: `1080×1920@30`, `1800` frames (`60.000 s`), H.264 (`libx264 -preset slow -crf 18`), `yuv420p` limited range, **`5.30 Mbps`** (`38 MB` — ~2× EP01's 2.70 Mbps), AAC stereo `48 kHz`, **`−15.9 LUFS`**, `LRA 1.9 LU`, True Peak **`−3.5 dBTP`** (≤ −1.0 dBTP), `qc_passed: true` with `0` errors and `0` warnings.
  - Verified craft floors established in EP05 (never regress below these):
    - **Mixed 2D + 3D + custom watertight Sculta GLBs:** `CosmicScene3D` (9 cinematic modes) + `CosmicDiagram2D` (`energy_balance`), watertight `.glb` assets (`vent_chimney.glb`, `habitat_dome.glb`) decoded cleanly via `delayRender()` in `useState` **outside** `<ThreeCanvas>` + `GLTFLoader.parse(ArrayBuffer)` so 3D hero models never vanish under `renderStill` or multi-frame renders.
    - **Zero shader/texture/geometry artifacts:** round pinpoint star sprites (`getStarTexture()`, never square `pointsMaterial`), seamless `BackSide` Fresnel atmosphere halos (`pow(clamp(-dot(N, V), 0.0, 1.0), ...)`, zero hard outer rings), exact integer-`2π` longitude UV wrapping (`vUv.x * 6.2831853 * k`, zero vertical seams), feathered volumetric rays (`getRayTexture()`) offset cleanly past coplanar faces (zero z-fighting), fog-blended underwater ceilings (zero hard horizon cuts), seamless UV seam rotation on displaced cones/calderas.
    - **Clean modern burned-in captions:** bold `Open Sans` (`fontsdir=/tmp/fonts`, `FontSize=10.5`, `MarginV=26`, `MarginL=28`, `MarginR=28`, `Alignment=2`) centered cleanly in 2-line wraps clearing `GlobalProgressBar`, anchored to measured speech spans (`narration.py apply --force-captions --auto-gain`).
    - **Cohesive sound design:** voiceover trimmed + paced with zero shot overlap/overrun warnings + full-length evolving ambient bed + shot-synced impact/wind/ice/rumble/hum/Archive-chime/eruption SFX tracks.
  - **Areas to push *above* EP05 in future episodes** (EP05 is minimum-worst, so aim higher):
    - Keep scripts closer to **120–135 spoken words per 60 s** so narration breathes naturally at `atempo ~1.0–1.10×` instead of `1.24×`.
    - Replace faceted/low-poly organic shapes (e.g., evergreen tiers, furrowed mounds, microbes) with higher-detail procedural/GLB meshes, bark/soil/foliage textures, richer surface shading, and deeper volumetric plumes.
    - Add richer parallax nebula depth, multi-layer foreground framing, and smoother cross-shot match transitions beyond solid-color washes (EP03's `doorway_skyfall` reveal + `silent_city` lateral drift are the current reference for this).
- **MOTION & VISUAL-CRAFT REFERENCE — EP03 IS THE ANIMATION FLOOR (user directive, 2026-12-15):**
  **Episode 03 (`deliveries/ep03-atmosphere-vanished/final.mp4` — *What If Earth's Atmosphere Vanished?*) was approved by the owner for the quality of its *animation and visual motion*; treat its staging, camera work and per-second change as a floor alongside EP05, not a ceiling.** EP05 stays the technical/audio floor; EP03 is the motion-and-staging floor. No future video may be visually less alive than EP03.
  - Reference artifact: `deliveries/ep03-atmosphere-vanished/final.mp4` (and `deliverables/ep03-atmosphere-vanished/10_EXPORTS/final.mp4`).
  - Verified specs to meet or exceed: `1080×1920@30`, `1800` frames (`60.000 s`), **10–11 shots at ~5–6 s each**, H.264 `preset slow` **CRF 15** `yuv420p` **`5.73 Mbps`**, AAC **stereo** `48 kHz`, **`−16.3 LUFS`**, **`−3.5 dBTP`**, 22 speech-anchored caption cues, `qc_passed: true` with `0` errors.
  - **Motion rules that made it read as "good animation" — reproduce these, not just the numbers:**
    - **One continuous camera move per shot, plus secondary life.** Every shot carries an eased primary move (dolly through a doorway, push-in on the gauge, vertical descent, lateral drift down a street, slow orbit) *and* a secondary ambient motion (drifting dust, vapour columns, currents, waves, dissolving clouds). A locked-off static frame is a defect, even for 2 s.
    - **Cut on motion.** Shot boundaries land at the peak of an eased move or on the beat of a visual change (sky collapsing, gauge dropping, cloud dissolving), so the cut inherits momentum instead of stopping it.
    - **Silhouette-first staging for dark scenes.** Night/vacuum beats are built from readable silhouettes (skyline bands, canopy lobes, lamp posts, cliffs) against a graded sky, with **one** motivated warm accent light (street lamp, burning sign, doorway spill, furnace glow). Never unlit boxes floating in a black frame.
    - **Layered depth in every frame:** foreground framing element → mid-ground subject → background field (star field, haze, nebula, distant ridge). Empty black regions are a defect; lift ground/horizon with a subtle gradient or emissive floor tone.
    - **Light behaviour, not just lights:** point lights with distance falloff for wet-road pools; **radial glow sprites for ground light (never hard additive rectangles)**; emissive rims on canopies/hulls so shapes separate from the sky; sun discs locked to a tight bloom so they read as raw sunlight through a vanished atmosphere.
    - **Texture-scale sanity:** window grids, panels and grilles must be readable at the shot's closest distance — sparse large features, never high-frequency grids that moiré into a "speaker grille".
    - **Diagrams build, then release:** sun → beam → scattered molecules → labels, staggered in sync with the narration, ending in a dissolve; keep the lower third lit (ground band) so caption space is not dead space.
    - **Reveal/aftermath pairing:** open inside a real frame (doorway, window, hatch) and move *out* of it; aftermath beats pull back and look up, so the sky is the subject.
    - **Sound carries every cut:** synthesized ambient bed across the full 60 s + a shot-synced stinger (boom / whoosh / ping / rumble) on the significant transitions.
  - **Reuse the code, not just the lesson:** EP03's staging lives in `remotion/src/components/cosmic/AtmosphereShared.tsx` (`SkyDome`, `FresnelShell`, `WaterSheet`, `SoftSprite`, `StarPoints`, `PulseRing`, `GradientBackdrop`, `CityRow`, `StreetLamp`), `AtmosphereScenes.tsx` (`AtmosphereScene3D` — 11 authored modes: doorway reveal/aftermath, layered shells, magnetosphere, vacuum chamber, ocean surface, descent, silent city, dark-Earth pivot, abyss cross-section) and `AtmosphereDiagram2D.tsx`. Reuse and extend these modes before authoring new scenes from scratch.
  - **Areas to push above EP03:** articulated/detail geometry for organic subjects, real foliage/bark/rock textures instead of flat-shaded lobes, deeper parallax and multi-plane transitions between shots, and sub-frame motion blur or optical flow on fast camera moves.

- **OWNER-APPROVED REFERENCE — EP06 QUALITY IS GOOD (user directive, 2026-12-16):**
  **Episode 06 (`deliveries/ep06-volcano-stole-summer/final.mp4` — *The Volcano That Stole Summer*) was approved by the owner for overall video quality. Treat it as the reference for history/earth-science hybrid episodes built from custom component families.** The floors are unchanged: EP05 remains the technical/audio floor, EP03 the motion/staging floor; EP06 is the standard to hit when authoring a new subject from scratch.
  - Reference artifact: `deliveries/ep06-volcano-stole-summer/final.mp4` (and `deliverables/ep06-volcano-stole-summer/10_EXPORTS/final.mp4`).
  - Verified specs to meet or exceed: `1080×1920@30`, `1800` frames (`60.000 s`), **10 shots** (avg 6.0 s, narration-fitted), H.264 `preset slow` **CRF 15** `yuv420p` **`7.41 Mbps`** (`55.6 MB`), AAC stereo `48 kHz`, **`−15.8 LUFS`**, LRA 3.5, **`−3.5 dBTP`**, 26 speech-anchored caption cues, `qc_passed: true` with `0` errors and `0` warnings.
  - **Reusable pattern — author one component family per subject:** `remotion/src/components/cosmic/VolcanoScene3D.tsx` (8 modes: `snow_village`, `frozen_fields`, `tambora_eruption`, `failed_harvest`, `empty_market`, `globe_aerosol`, `ash_to_river`, `victorian_london`) + `VolcanoDiagram2D.tsx` (`aerosol_cross_section`, `sun_reflection`), registered in `GenericShot.tsx`; enrichment edits `production_manifest.json` directly with `renderer_config.composition` + `props.sceneMode/diagramMode` (never `set-renderer`/`plan --overwrite` after approval).
  - **Narration timing discipline (proven on EP06):** measure every TTS clip *before* the storyboard approval ask, apply ONE uniform `atempo` so voice pace stays consistent (EP06: ×1.22, ~155 wpm, originals kept in `07_AUDIO/narration_original/`), then re-fit shot windows to `file duration + 0.2–0.3 s breath` summing to exactly `1800` frames — `narration.py apply` then reports zero overrun warnings.
  - **Sound design:** full-length evolving ambient bed (wind / drone / eruption rumble / somber pad / archive texture) + 11 shot-synced SFX registered as `music`/`sfx` audio_tracks. Sandbox FFmpeg traps: its static build crashes inside `tremolo` (heap corruption) — use `volume` expression LFOs instead — and its `amix` lacks `normalize` — compensate with explicit `volume=N` and pad every input to full length to avoid level pumping.

- **Impeccable studio finish — set the bar really high:** professional, cinematic,
  premium, no visible defects (misaligned objects, clipped text, dead frames,
  placeholder visuals). Every video must **at minimum match EP05 (technical/audio) and EP03 (motion/staging)** and *far surpass*
  Episode 01, which remains the historical certified **below-bar reference** (see the
  EP01 feedback bullet below): sparse, "average" visuals and text-heavy screens are
  exactly what NOT to ship.
- **Storytelling with hooks:** shot 1 must open with a compelling question, surprising
  image, or tension hook. Build a clear story (setup → evidence → complication → reveal
  → payoff), use curiosity and an honest open loop where the subject supports it, and
  close the loop with a satisfying answer. Every beat advances the story; no filler,
  generic intros, fake suspense, or unsupported claims.
- **Script rewrite rule:** when asked to fit a word count or runtime, rewrite for the
  strongest version rather than merely cutting words. Preserve verified facts and the
  user's intended meaning, improve the opening hook, clarity, pacing, storytelling,
  curiosity/open loops, transitions, and ending, then meet the exact requested word
  range. Count spoken words, report the final count, and do not pad. If the requested
  range conflicts with required facts or runtime, explain the conflict and ask before
  making a trade-off. Never claim a rewritten script was researched/fact-checked unless
  that work was done.
- **Attractive visual effects throughout — not flat:** film-look stack on every shot
  (background glow, film grain, vignette, animated progress bar), plus per-shot motion
  (camera orbit, reveals, transitions). 3D shots use the full cinematic stack (IBL
  lighting, cast shadows, emissive accents, subtle grid, color grade).
- **Situation-fit visual styles:** choose from the user's approved catalog when they
  serve the subject — established: Soft 3D, Flat Cartoon, Line Art, Halftone print,
  16-bit pixel, Ink silhouette, Vintage comic, 8-bit sprite, Paper cutout, 90s low poly;
  added (user directive, 2026-12-16): 1980s anime, Studio Ghibli, Pixar style,
  illustrative 2D, painterly 2D, hand-drawn, comic book, stick men, minimal line,
  blueprint, voxel style, clay 3D, isometric, particles, liquid morph, holographic,
  physics-driven motion, split-flap, art deco, and Bauhaus. Deeper per-style prompt
  references (optional): https://github.com/lemomo-ai/lemo-opuscar (99-style library,
  one STYLE.md + demo per style).
  **Selection policy (user directive):** do not randomly add styles to a video — pick
  from the catalog only where the style genuinely improves animation quality,
  storytelling, content, or engagement for that specific script; never add a style for
  the sake of adding one. The goal is studio-grade production quality; a style is a
  storytelling tool, not decoration. An explicit user style demand is honored, executed
  at the same polished bar. Apply only when the renderer/assets can execute it cleanly.
  Keep it editorial, polished, and age-appropriate—not childish
  or toy-like. Do not force a style onto unsuitable material or trade away legibility,
  factual dignity, continuity, or render quality. Prefer restrained/high-quality
  treatments; use another suitable style or the established series look when none fit.
  Record style choices (and the reason they fit) in the storyboard and reuse them
  consistently.
- **2D + 3D combined:** the router mixes renderers — expect both `remotion` (2D) and
  `three` (3D) shots in one project unless the story demands otherwise. Both must look
  finished, not experimental.
- **Proper sync:** narration, captions, visuals, and progress must align. Captions are
  generated from measured speech spans; QC verifies cue timing against actual audio.
- **Quality sound/audio:** platform best TTS only (no paid/external services), canonical
  voice `voice-01` (female; `voice-02` male reserved for comparison auditions),
  per-track auto-gain to the loudness target with true-peak headroom, final mix inside
  the delivery window (−16 LUFS ±3, ≤ −1 dBTP).
- **Content quality:** no invented data/citations; viewer-facing titles are keyword
  eyebrows, never internal role words.
- **QC gate:** a video is deliverable only when `qc` passes **every** check. Never hand
  over a file with a failing or unrun QC.
- **On-screen text budget (user verdict on EP01: "way more of the texts on the
  video screen"):** subtitles are the only constant text. Default shot treatment is
  **zero** additional overlay text — visual storytelling over narration (creative
  rule 5) means the 3D scene, motion, and labels *inside* the scene carry the beat.
  Never stack layers (the EP01 anti-pattern: eyebrow + big title + statistic card +
  caption + subtitles all at once). At most **one** informational text element at a
  time beyond subtitles and the progress bar, shown briefly and only when a precise
  term or number truly must be written (diagram label, unit, quote). Kinetic-type
  "cards" are rare punctuation, not the default shot treatment.
- **Engagement is the whole point (user directive):** "the idea of the video is to
  keep the viewer engaged" — and *static text or more text on screen works against
  that*. Engagement comes from **things moving and changing every second**, not from
  words appearing: continuous motion in every shot (camera, actors, particles,
  diagram build-ups), cut on action, no static holds, no frozen slides. A still
  frame whose main event is text is the failure mode. Diagrams/labels must *build*
  progressively in sync with the narration instead of arriving as finished blocks.
- **Style & animation north stars (the user's inclination — study and channel these):**
  - **The Infographics Show** — bold color-coded kinetic infographics, maps, fast
    scene-to-scene pacing.
  - **3Blue1Brown** — elegant precise animated diagrams on dark grounds, smooth
    camera, ideas constructed step-by-step, restrained signature accent color.
  - **MinuteEarth** — layered scenes that assemble in sync with the narration,
    arrows/labels drawn on as they are spoken, approachable diagrams.
  - **The Armchair Historian** — cinematic zooms over rich illustrations, animated
    maps/routes/timelines, muted period palettes, props/portraits in gentle motion.
  - **Kurzgesagt – In a Nutshell** — premium motion polish: smooth morph/cut
    transitions on action, satisfying VFX (glows, particles, bursts),
    metaphor-driven visuals, gradient-rich color.
  **Guardrail:** translate these into this series' cinematic hybrid identity — deep
  navy/black + solar gold palette, 2D+3D combined. Avoid childish execution, but do not
  reject a visual style by category: the user's approved style catalog (see
  Situation-fit visual styles — includes Flat Cartoon, 1980s anime, Studio Ghibli,
  Pixar style, clay 3D, Bauhaus, and the rest) may be used when they fit and can be
  rendered in a polished, editorial way. Borrow
  motion polish and transitions, not cute characters by default; keep the series'
  existential, suspenseful mood.
- **Visual quality feedback from EP01 (2026-12-13 — the user's verdict governs; EP01
  is the reference for BELOW-par/below-bar quality):**
  the delivered EP01 was judged **below expectations** ("quality and visuals are not
  that great… you could do a better job", "average quality of visuals", "way more of
  the texts on the video screen"). Treat EP01 as the negative reference: its look
  and its text-heavy screens define the floor to beat, not the style to copy. The numeric gates passed, so numbers alone
  are not the bar — the frames must *look* premium. Mandated for every video from now
  on:
  - **No dead space:** fill the 9:16 frame with depth layers (foreground accent,
    mid-ground subject, background field). Large empty black regions are a defect.
  - **Surface detail on every3D object:** planets/spheres get cloud shells, band or
    noise texture, atmosphere rim scattering, keyed rim light — never a plain smooth
    ball.
  - **Rich space/backgrounds:** dense varied star fields, subtle nebula haze or glow
    anchors, color-graded depth — not a flat dark void.
  - **VFX energy throughout:** particles, light streaks/streak glows, pulsing
    emissives, lens-flare accents at light sources; motion with easing on camera and
    actors in every shot.
  - **Pre-delivery visual review gate (mandatory, before `deliver`):** extract ≥3
    frames per shot (start/mid/end) and actually *look* at all of them; numeric
    frustum/occlusion checks are necessary but not sufficient. Any shot that reads
    flat, empty, or untextured gets fixed and re-rendered before delivery.

## 2. Standing decisions (do not re-ask)

| Topic | Decision |
|---|---|
| Narration TTS | Arena platform speech tools only; best available model |
| Canonical voice | `voice-01` (female). `voice-02` = male comparison only |
| 3D routing | auto-router default `three`; `blender` is opt-in via `set-renderer` after `doctor` confirms it |
| Loudness | per-track `apply --auto-gain`, final mix two-pass/limiter ≤ −1 dBTP; never raw gain |
| Caption sync | speech-span anchored (`--force-captions`); midpoint attribution is a fixed bug — never reintroduce it |
| Default preset | `vertical_short` (1080×1920@30, 60 s) unless the user asks otherwise |
| Deliverables | `deliverables/<slug>/10_EXPORTS/final.mp4` (project name from the script) |
| GitHub | never commit/push/PR unless the user explicitly asks in that message |

## 3. Environment (once per fresh sandbox)

```bash
# Python env
python3 -m venv .venv && .venv/bin/pip install pytest==9.0.3 jsonschema==4.26.0 imageio-ffmpeg numpy pillow
# Remotion deps
cd remotion && npm ci && npm i --no-save @sparticuz/chromium@158 && cd ..
# FFmpeg/ffprobe (Remotion's chromium blocks raw.githubusercontent, so static-ffmpeg pip fails)
cd .agent-tmp/toolfix 2>/dev/null || mkdir -p .agent-tmp/toolfix && cd .agent-tmp/toolfix
npm init -y >/dev/null 2>&1; npm i @ffprobe-installer/linux-x64 @ffmpeg-installer/linux-x64
ln -sf "$(node -p "require('@ffprobe-installer/linux-x64').path")" /tmp/bin/ffprobe
ln -sf "$(node -p "require('@ffmpeg-installer/linux-x64').path")" /tmp/bin/ffmpeg; cd ../..
# Headless Chromium: decompress sparticuz assets (bin/*.tar.br) into /tmp
node -e "console.log(require('@sparticuz/chromium').executablePath())" # then brotli-decompress
#   bin/al2023.tar.br  -> /tmp/al2023-libs
#   bin/fonts.tar.br   -> /tmp (+ fonts.conf)
#   bin/swiftshader.tar.br -> /tmp
# Every shell:
export PATH=/tmp/bin:$PATH LD_LIBRARY_PATH=/tmp/al2023-libs/lib:/tmp FONTCONFIG_PATH=/tmp ANIM_BROWSER_EXE=/tmp/chromium
```

- Run tests: `.venv/bin/python -m pytest -q` (bare `pytest` fails — no `tools` module).
- TypeScript: `remotion/node_modules/.bin/tsc --noEmit -p remotion/tsconfig.json`
  (never `npx tsc` — it installs a bogus package).
- `npm i --no-save` PRUMES other no-save packages: re-run the chromium install after
  any fresh `npm ci`.
- Verify readiness with `doctor --project <p>` (rc=1 when not ready — expected).

## 4. Episode runbook (script → MP4)

All commands from repo root unless noted. `.venv/bin/python` on this sandbox.

### A. Create and plan

```bash
mkdir -p deliverables
# write the user's script OUTSIDE the project dir (init refuses non-empty destinations)
python3 tools/pipeline/main.py init --name "<Title>" --destination deliverables/<slug> --preset vertical_short
python3 tools/pipeline/main.py plan --project deliverables/<slug> --script <script-file-outside-project>
```

- The planner splits the script into shots and routes them (THREE_D keywords → `three`,
  MATH → `manim`, DATA → `remotion`, else `remotion`). **Verify the mix**: both
  `three` and `remotion` shots should exist for a mixed-visual story. Force a renderer
  per shot with `set-renderer --shot-id Sxxx --renderer three|remotion|…` (this resets
  approval — re-approve after).

### B. Enrich (the agent is the creative layer)

The deterministic planner is a schema/timing draft, not the creative result. Before
approval, edit `production_manifest.json` so that:

- Shot titles/eyebrows are strong viewer-facing keywords (top keywords minus the
  label blocklist — never role words like NARRATOR/MECHANISM).
- Narration text per shot is the story beat: ~21–28 words for a 12 s window (speech
  ≈ window keeps pacing; warnings fire if ALL shots drift <0.92 ratio).
- 3D shots carry real staging in `renderer_config.props.scene` (camera motion, lights,
  materials, emissive accents) — the starter scene is a base, not a final.
- 2D shots carry meaningful `title`/`body`/component props from
  `remotion/src/registry/componentRegistry.tsx`.

Then:

```bash
python3 tools/pipeline/main.py validate --project deliverables/<slug>
python3 tools/pipeline/main.py approve  --project deliverables/<slug> --by arena-agent
```

Any later shot edit invalidates approval (narration/subtitle registration does not).

### C. Narration (agent-side speech synthesis)

For **each shot**, call the Arena speech tool (`generate_speech`) with the shot's exact
`narration` text, canonical `voice_id` (voice-01), and save to:

```
deliverables/<slug>/07_AUDIO/narration/<SHOT_ID>.mp3
```

(One call per shot; ≤10 calls per turn is fine — shots are short. If the voice is not
registered yet, `add_voice` first. Never fabricate narration files.)

Then register everything in one step:

```bash
python3 tools/audio/narration.py apply --project deliverables/<slug> \
  --provider arena_speech --voice voice-01 --force-captions --auto-gain
```

- `--auto-gain` computes per-track gain toward −16 LUFS capped by true-peak headroom;
  "capped at +x dB" warnings are informational, not failures.
- `--force-captions` regenerates `07_AUDIO/captions.srt` anchored to measured speech
  spans (the only sync-safe mode).
- Expect a report: tracks registered, cue count, gains, timing note. `synthesize`
  (provider entry points) exists for installed TTS plugins but is NOT the default —
  platform speech is.

### D. Finish in one command

```bash
python3 tools/pipeline/main.py deliver --project deliverables/<slug>
```

`deliver` = fail-fast preflight (validate + approval + narration registered) →
`render` (clean shots are not re-rendered) → `assemble` → `qc`. Exit codes: `0` only
when QC passed; `1` a shot failed to render (inspect `.pipeline/<shot-id>.log`,
fix, rerun — clean shots skip); `2` preflight/QC failure with a named reason.

Render budget: ~1800 frames ≈ 10–12 min for a 60 s vertical at 1080×1920@30. The
render timeout is 1800 s per shot by default (`render.shot_timeout_seconds`).

### E. Delivery — automatic, never make the user ask

Delivery is part of the workflow, not a favor the user requests. After `deliver`
exits 0:

1. Confirm the printed `qc_passed: true` (and spot-check `11_DELIVERY/QC_report.json`:
   duration/resolution/frame count exact, loudness inside −19..−13 LUFS, true peak
   ≤ −1 dBTP, caption sync aligned, no silence/black gaps).
2. Visually spot-check 1–2 extracted frames (text legibility, no clipping, 3D staging).
3. **Start the download server if it is not already running** (one per session, serves
   the whole `deliverables/` folder so every future video auto-appears):

   ```bash
   python3 -m http.server 8000 --bind 0.0.0.0 --directory deliverables
   ```
   Run it via the platform's background-process tool (never bare bash — it must outlive
   the turn, and an untracked server is invisible to the preview proxy), bind `0.0.0.0`,
   port **8000**, root **`deliverables/`**. Verify with
   `curl -sI http://127.0.0.1:8000/<slug>/10_EXPORTS/final.mp4` → `200` / `video/mp4`
   before telling the user. If port 8000 is taken by an older root (e.g. a single
   project's `10_EXPORTS`), stop it and restart with the `deliverables/` root so new
   videos need no further setup.
4. **Publish a plain download URL** — this is the link the user actually clicks:

   ```bash
   tools/delivery/publish_github_release.sh deliverables/<slug>/10_EXPORTS/final.mp4 <tag> "<title>"
   ```

   The script prefers a GitHub **release asset**; if `uploads.github.com` is
   egress-blocked (it is in the Arena sandbox — every asset POST dies with `EOF`,
   even tiny files), it falls back automatically: commits the file under
   `deliveries/<tag>/` **on the current branch** (push to `github.com` still
   works) and prints the verified links. Either way the user gets plain GitHub
   URLs that work regardless of sandbox network policy. Re-running replaces the
   asset/file in place.
   **Standing delivery-link format — every video, every time** (the link the user
   clicks; if sandbox/preview access fails, this GitHub link *is* the delivery):

   ```
   **File page (click → Download button):** https://github.com/<owner>/<repo>/blob/<current-branch>/deliveries/<tag>/<asset>
   ```

   Example (EP01):
   `https://github.com/figuringoutthings8/Animated-Videos-Workflow/blob/arena/dc1d7c1d-animated-videos-workflow/deliveries/ep01-sun-disappeared/EP01-What-If-the-Sun-Disappeared-1080x1920-60s.mp4`
   The blob page shows GitHub's Download button; the raw URL (same path under
   `raw.githubusercontent.com`) may be added as a secondary direct link. Both only
   work for logged-in collaborators on the private repo — the user is one.
5. **`present_file` the MP4** and give the user, in the same message:
   - the file path (`deliverables/<slug>/10_EXPORTS/final.mp4`), and
   - the **GitHub file-page link** from step 4, written exactly as:
     `**File page (click → Download button):** <blob-url>`
   Optional extra: the LIVE PREVIEW badge the platform shows for the download-server
   process. **Never hand the user a raw `https://8000-<sandboxId>.e2b.app/...` link**
   as the primary download: sandboxes with private traffic (E2B project default
   since 2026-10-30) reject it at the edge with `403 Missing traffic access token` —
   a browser navigation cannot attach the required `e2b-traffic-access-token`
   header, the token exists only platform-side (minted at sandbox creation, never
   available in-sandbox, and the setting is create-only). If the user reports that
   exact 403, the GitHub link and `present_file` are the fixes; nothing inside the
   sandbox can change the traffic policy. See
   `docs/troubleshooting/ep01-production-issues.md`.
6. Include a short summary (shots, renderers, QC numbers). Never present or link a
   file that failed QC.

The user must never have to ask for a download link — every delivery message contains
path + link + `present_file`, the GitHub release is the link of record, and the
server keeps running for the rest of the session.

## 5. Known issues — FIXED (do not reintroduce)

| Bug | Symptom | Fix (already in code) |
|---|---|---|
| Caption cue stealing | `caption_sync` fails with cues "leading/lagging" by seconds on adjacent shots | cues attributed by **speech-span containment** in `validate_final_video.py` — never revert to midpoint/window splitting |
| True-peak overshoot | QC `audio_true_peak` ~−0.5 dBTP despite loudnorm | assembler `alimiter=limit=0.6683:level=0` **after** `aresample`; `level` (auto) defaults ON and re-boosts — never remove `level=0` or raise the ceiling above 0.7 |
| Auto-gain clipping | gain pushed tracks into clipping | `apply --auto-gain` caps at true-peak headroom and reports it; do not "fix" by removing the cap |
| `document.fonts.add` TS error | `tsc` fails on Fonts.tsx | cast is intentional (`as unknown as {add(...)}`) |
| Role-word eyebrows | internal words on screen | keyword-minus-blocklist rule; example manifests are scanned by tests |

## 6. Pitfalls (verified the hard way)

- `init` requires `--name` and a **non-empty-free** `--destination`; write scripts to
  `.agent-tmp/` or `deliverables/`, never inside the project being created.
- `dirty` exits **rc=1 by design** when any shot is DIRTY (pre-render normal);
  `doctor` rc=1 when not ready. Accept `{0,1}` for those pre-render.
- Any manifest edit after `approve` → approval resets; re-approve before `deliver`.
- QC `subtitle_stream`: the SRT must exist before `assemble` (apply runs before
  deliver — keep that order).
- Integration tests need the full env: `RUN_MEDIA_INTEGRATION=1` plus the exports from
  section 3.
- `edit_file` anchors must match exact bytes — read the region first; use a Python
  replace with `assert old in s` for stubborn blocks.
- Merge/push only when the user asks; check `gh pr view` state first (PRs may already
  be merged).

## 7. Verification matrix (before claiming "done")

```bash
.venv/bin/python -m pytest -q                       # unit: expect all green
RUN_MEDIA_INTEGRATION=1 .venv/bin/python -m pytest -q tests/integration
RUN_V21_MEDIA_TESTS=1   .venv/bin/python -m pytest -q tests/integration/test_v21_media.py
remotion/node_modules/.bin/tsc --noEmit -p remotion/tsconfig.json
.venv/bin/python -m compileall -q tools
```

Update `CHANGELOG.md` and `PROJECT_STATUS.md` when behavior changes. Keep renders and
`.agent-tmp/` out of Git.

## 8. Repeat-use contract

**Decision rule (save time; avoid wrong work):** first check this playbook, the project profile, prior approved assets, and current project files. Use those recorded decisions without asking again. If a material requirement is still unclear or conflicting after checking, stop before doing the affected work and ask one concise, specific question. Do not guess, start a speculative version, or deliver something known to be wrong. For non-blocking details, use the documented defaults and proceed.

For the next video the user should only have to paste the script. Everything else —
voice, format, quality bar, routing, sync rules, QC gate — lives in this file. The
only per-episode question allowed is one that materially changes the story; the only
per-episode approval is the storyboard before render.
