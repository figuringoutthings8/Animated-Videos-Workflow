# EP01 production issue log — "What If the Sun Disappeared?"

Every issue hit while producing Episode 01 (14 shots, 60.000 s, 1080×1920@30),
with the fix that is now in force. Recurring pitfalls already covered in
`AGENT_WORKFLOW.md` §5–§6 are not repeated here; this file is the EP01-specific
record. **Read this before producing the next episode.**

## A. 3D staging & framing (the expensive mistakes — all caught before the full render)

### A1. Guessed camera positions put actors outside the frame
- **Symptom:** S001's Sun computed 53° off-axis at shot start / 29.6° at the end
  against a 15.4° half-horizontal-FOV — the hero object would never have appeared.
  S004's Earth was likewise off-frame.
- **Root cause:** camera and object positions were hand-guessed independently.
- **Fix (now mandatory):** derive object positions **from the camera axis**, then
  verify numerically before any render — project every key actor at sampled frames
  (screen angle vs half-FOV, angular size) and require in-frame + visible. The
  projection checker used for EP01 is reproduced in section E below.

### A2. Sun occluded by Earth for the entire shot
- **Symptom:** with the axis-aligned camera from A1, the Sun sat ~1–3° off-axis
  behind Earth's 10–14° disc the whole shot: sunrise impossible, and the
  `vanish_frame` event would fire invisibly.
- **Root cause:** pulling the camera back along the Earth–Sun line makes the two
  bodies converge angularly (parallax → 0); occlusion is guaranteed.
- **Fix:** raise the camera perpendicular to the axis (sunrise-over-the-limb
  staging) and run an **all-frame occlusion sweep**: sun-center separation from
  Earth's center must exceed Earth's angular radius on every pre-vanish frame.
  EP01 final: camera `from [-2.4,1.7,1.7] to [-8,0,5.6]`, look `[3,1.3,-2.1]`,
  `vanish_frame: 80` — sweep passed at every sampled frame.

### A3. Animated pulse travelled behind Earth (invisible action)
- **Symptom:** S004's light-pulse `travel` path ran directly behind Earth from
  the camera's view; mid-shot frames showed a static scene.
- **Also:** the pulse's origin didn't match the Sun's position established in
  S001–S003 (continuity break across shots).
- **Fix:** stage the shot **perpendicular to the true Sun→Earth axis** (camera
  `[9,3.4,6]`, look `[3.25,1.4,-2.25]`, fov 78) so the path crosses the frame,
  and end the travel **camera-side of Earth's face** (`to` point in front of the
  sphere) so arrival is visible instead of occluded. Keep the sun-void position
  (`[6.5,2.4,-4.5]`) identical in every shot that references it.

### A4. Torus rings rendered as chunky donuts / "UFO saucers"
- **Symptom:** orbit rings at scale 5.6 had a 2.0-unit tube (the primitive keeps
  a fixed 36% tube/radius ratio at any uniform scale); S011's pulsing wave tori
  read as solid flying-saucer discs.
- **Fix:** build orbits as **dashed dot rings** (16 emissive spheres on the
  circle) sized to fit the frame (radius ≤ ~2.4 at the chosen camera); render
  waves as **ghost rings** — dark base color (`#0F1B2E`), high emissive
  (`#7FA8D8` × 2.4), `opacity: 0.16`.

### A5. Actors outside the frame (ring wider than viewport, edge-hugging Earth)
- **Symptom:** S010's r=5.6 ring spanned ±31° vs a 14.2° half-FOV (only a bare
  arc visible); Earth sat 0.2° from the frame edge; S007's ice cones at ±19°.
- **Fix:** an **actor-frustum checker** — every key actor (skip star-field
  dots) at sampled frames, `|screen angle| ≤ half-FOV + angular radius`, else
  reposition. Run it after every camera/ring edit.

## B. Text & rendering toolchain

### B1. `→` renders as a tofu box
- **Symptom:** `PHOTOSYNTHESIS → OFF` showed a white rectangle — U+2192 is not
  in the Inter latin subset used by Remotion.
- **Fix:** ASCII-only strings in Inter-rendered text (`:` or words instead of
  arrows; em-dash `—` is fine). Scan manifests for non-latin glyphs before
  render. (EP01: single occurrence, line 1807 of the manifest.)

### B2. `remotion still --frame` beyond the default composition duration
- **Symptom:** `RangeError: Cannot use frame 120: Duration of composition is 90`.
- **Fix:** still samples must be `< 90` (the default comp duration) — the real
  render uses per-shot durations, so this only limits verification stills.

### B3. Enrichment script hazards (partial writes, import path)
- **Symptom:** `ModuleNotFoundError: tools` when running a repo script as
  `python path/script.py` (repo root not on `sys.path`); worse, the manifest was
  written **before** a later import failed, so a re-run would double-split a
  shot (S004 → S014 already existed).
- **Fix:** `sys.path.insert(0, repo_root)` at the top of one-off scripts;
  write the manifest **last**, or guard idempotently
  (`if any(s['shot_id']=='S014'): skip split`); keep helpers at module level so
  skip-paths don't hit `NameError`.

## C. Verification: do not trust a single eyeball on a still

### C1. The image viewer served wrong/shuffled images
- **Symptom:** the same PNG path returned different pictures across reads;
  paired reads came back in unexpected order; a "fresh" still showed another
  shot's content. Several rounds were spent chasing phantom geometry bugs.
- **Fix (verification ladder — use in order):**
  1. `md5sum` the files + copy to fresh filenames (rules out stale files);
  2. ground truth = **subtitle stream** (`ffmpeg -map 0:s:0 -f srt`) — tells
     exactly which text must be on screen at time T;
  3. `signalstats` YAVG / top-half brightness to distinguish bright vs dark
     scenes;
  4. decisive: **pixel correlation** of the final-video frame against the
     individual shot render at the matching local frame (raw gray, subsampled
     Pearson) — correct pairs give `corr ≈ +1.000`, cross-pairs ~0.1.
  EP01: all three spot-checks (1.0 s / 22.5 s / 43.0 s) = +1.000.

## D. Audio & timeline

### D1. Narration longer than its shot window → overlapping voiceover
- **Symptom:** apply warned `S002 +0.50 s`, `S005 +0.29 s`, `S009 +1.00 s`
  overruns — next shot's VO starts at its shot start, so lines would collide.
  (S003/S007 were −2 f, i.e. zero breathing room.)
- **Fix — the re-time procedure (keep total exactly 1800 frames):**
  1. build a slack table: `window_frames − narration_seconds × 30` for every shot;
  2. extend each deficit shot to `narration + ≥4 frames`, take the frames from
     shots with the largest positive slack (EP01: +83 f from S011/S013);
  3. rewrite `start_frame`/`end_frame`/`estimated_duration_seconds` in timeline
     order, recompute each scene's range from its `shot_ids`, assert sum = 1800;
  4. **re-anchor SFX** `start_seconds` by the cumulative shift of each anchor
     shot, and trim any SFX file that would end past 60.0 s;
  5. re-run `apply --force-captions --auto-gain`, require zero overrun warnings,
     then `validate` → `approve` → `deliver`.

### D2. `apply` is not a pipeline subcommand
- **Symptom:** `animation-pipeline: error: argument command: invalid choice: 'apply'`.
- **Fix:** `python3 tools/audio/narration.py apply --project <dir> --provider
  arena_agent_speech --voice voice-01 --force-captions --auto-gain`.

### D3. Speech-tool cap: 10 clips per turn
- **Symptom:** calls 11–14 fail with `Speech generation limit of 10 reached for
  this turn` — the cap spans the whole user turn, not one tool round.
- **Fix:** budget ≤10 `generate_speech` calls per user turn; continue in the
  next turn. List missing shots (`ls 07_AUDIO/narration/`) before retrying.

### D4. SFX peaks and ffmpeg expression syntax
- **Symptom:** synthesized SFX landed at −0.0 dBFS (ceiling window is
  −10…−26 dBFS); `volume='...*(t<0.5)+...'` failed with `Missing ')'`.
- **Fix:** normalize each clip to its target peak with `volume=<x>dB`; write
  envelopes with ffmpeg `if(lt(t,a), x, ...)` — C ternaries are not parsed.

### D5. Approval resets on every manifest edit
- **Symptom:** `Approved manifest has changed since approval` after re-timing /
  adding `audio_tracks`.
- **Fix:** the order is edit → `validate` → `approve --by …` → `deliver`;
  `deliver` preflight rejects a stale approval by design.

## E. Numeric staging checker (copy for the next episode)

```python
# Project every actor from the shot camera at sampled frames; fail when outside
# the frustum or (for occlusion checks) hidden behind a nearer sphere.
# Key formulas: right = normalize(cross(view_dir, up)); up' = cross(right, view_dir);
# h = atan2(dot(v,right), |v|); v = atan2(dot(v,up'), |v|);
# half_h = atan(tan(fov/2) * (1080/1920)); angular radius = atan(radius/|v|).
# All-frame sun/earth sweep: sep(center dirs) > earth_angular_radius for fr < vanish.
```
EP01's full scripts are in session history; the invariants they enforce are:
every hero actor in-frame at every sampled frame, hero-vs-occluder separation
positive while the hero must be visible, and travel endpoints camera-side of
their target sphere.

## F. Delivery (the 403)

### F1. Raw preview link: `403 Missing traffic access token`
- **Symptom:** `https://8000-<sandboxId>.e2b.app/<slug>/10_EXPORTS/final.mp4`
  returns an E2B edge page: *"The sandbox … requires a traffic access token.
  The `e2b-traffic-access-token` header is missing."*
- **Root cause:** the sandbox was created with private traffic
  (`allowPublicTraffic: false` — E2B project default for new projects since
  2026-10-30). Every request to any port URL must carry the per-sandbox token
  header; **browser navigations cannot attach custom headers**. The token is
  minted only in the sandbox-create response (platform side), is never
  available inside the sandbox, has no re-issue API, and the setting is
  create-only — so nothing in-sandbox can fix it.
- **Secondary trap:** a server started with bare bash is invisible to the
  preview proxy even on public-traffic sandboxes — always start servers via the
  platform's background-process tool.
- **Fix (now mandated by AGENT_WORKFLOW §E):** delivery = `present_file` +
  file path + **GitHub release asset URL** published with
  `tools/delivery/publish_github_release.sh` (a plain browser URL, works under
  any sandbox network policy, keeps the binary out of git history). The raw
  e2b.app link is optional-only and must never be the link of record; the
  platform's LIVE PREVIEW badge may relay with the token attached.

## G. Quality verdict (user feedback — governs all future episodes)

The EP01 delivery passed every numeric QC check but the **user judged the visuals
below expectations** ("the video quality and visuals are not that great as i
expected… i thought you could do a better job"). Root cause: the gates measure
*correctness* (framing, sync, loudness, duration), not *richness* — the renders
were technically valid but sparse: large dead-black areas in 9:16, plain smooth
spheres without surface texture, thin star fields, low VFX energy.

**Standing response (now in `AGENT_WORKFLOW.md` §1):**
- fill the frame with depth layers — empty black regions are a defect;
- surface detail on every 3D object (cloud shells, banding/noise, atmosphere rim,
  keyed rim light);
- rich backgrounds (dense stars, nebula haze, glow anchors, color-graded depth);
- VFX energy throughout (particles, streak glows, pulsing emissives, lens-flare
  accents, eased motion);
- **pre-delivery visual review gate:** extract ≥3 frames per shot and look at all
  of them before `deliver`; numeric checks are necessary, not sufficient.

**Text overload (same verdict):** EP01 routinely put eyebrow + big title +
statistic card + caption + subtitles on screen simultaneously ("way more of the
texts on the video screen"). The standing fix is the **on-screen text budget** in
`AGENT_WORKFLOW.md` §1: zero default overlay text, at most one brief informational
element beyond subtitles/progress, never stacked cards — the scene carries the beat.

**Engagement + style directives (same review):** the video's purpose is to keep
the viewer engaged — static frames and text-on-screen are the engagement failure
mode. Standing style north stars (recorded in `AGENT_WORKFLOW.md` §1): The
Infographics Show, 3Blue1Brown, MinuteEarth, The Armchair Historian, Kurzgesagt —
translated into the series' cinematic identity (navy/black + solar gold): kinetic
diagrams building with narration, action-cut transitions, premium motion polish.
Optional styles from the approved list are allowed when they fit and can be executed
with polished, non-childish art direction; see `03_VISUAL_STYLE_GUIDE.md`.

**Delivery response:** every video ships with the standing GitHub file-page link
(`AGENT_WORKFLOW.md` §E) so sandbox/preview access failures never block the user
from the file.
