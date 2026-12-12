# V2.1 implementation status and acceptance evidence

**Snapshot date:** 2026-12-12 (Arena Linux environment)  
**Overall:** Core rendering/recovery is verified, and the portable runbook plus saved-profile intake path are implemented. A profile-created episode reached rendered shots and final QC after the cold Remotion launch was interrupted and resumed. The external agent's semantic storyboard editing/approval interaction is not independently automated or tested, so the full agent workflow is not certified trouble-free. Blender, Windows/GTX 1650, and external-service providers remain unverified.

## Verified environment

- Arena Linux, Python 3.13.18, Node.js 20.20.2, npm 10.8.2.
- Remotion dependencies are locked at 4.0.549 (`remotion/package-lock.json`).
- Manim Community Edition 0.22.1 was installed into the ephemeral Arena user environment and exercised; this does not install or verify Manim on Windows.
- FFmpeg was obtained through `imageio-ffmpeg`; ffprobe came from the Remotion compositor package. A system-wide FFmpeg installation was not present on PATH.
- Blender is not installed in Arena. Windows workstation tests have not been run.

## Acceptance matrix

| Requirement | State | Evidence / remaining limitation |
|---|---|---|
| Preserve V2 in place; configurable resolution, duration, aspect ratio and FPS | Implemented; validated in Arena | Existing project extended. Presets are defaults; 60-second vertical is not forced. |
| Heuristic storyboard generation, editable human approval, optional provider extension | Implemented; unit-tested | Local planner explicitly identifies itself as heuristic/no-AI. Provider plug-in interface is optional; no paid AI assumed. Approval digest gates rendering. |
| Agent-operated repeated episode workflow, saved defaults, paste-script intake | Runbook and intake command implemented; profile→render path integration-tested; LLM-agent interaction not certified | `AGENT_WORKFLOW.md`, `config/production_profile.template.json`, `tools/pipeline/create_episode.py`. The profile-based intake created a project; after a cold-launch interruption, resume completed S001, skipped unchanged S002, assembled the output, and final QC passed. The agent's semantic storyboard editing/approval interaction still needs validation with the user's chosen agent. No agent model/provider is embedded in the ZIP. |
| Per-shot Remotion/Blender/Manim/composite/manual routing | Implemented | Auto-routing and overrides; valid scene/output media requirements enforced. |
| Remotion renderer and reusable component registry/gallery | Implemented and rendered | Gallery composition rendered; TypeScript `npx tsc --noEmit` passed. Remotion 4.0.549 pinned. |
| Manim CE renderer adapter | Implemented and rendered in Arena | CE 0.22.1; actual H.264 output 270×480, nominal 24 fps, 73 frames, ~3.041 s. Windows environment not verified. |
| Blender adapter, linked resources, CPU/GPU selection | Implemented; runtime blocked | Blender unavailable in Arena. No Blender render, GPU, or device fallback claim is made. |
| FFmpeg assembly and project QC | Implemented and exercised | End-to-end, mixed-renderer, and recovery outputs passed their project QC. One mixed smoke reported one possible >=0.5 s black interval while aggregate QC still passed; visually review that clip if using it. |
| Manual import and WebVTT subtitle path | Implemented and retested | Matching 1-second 270×480/24 fps source completed; subtitle file, stream, timing checks passed. Earlier 3-second-source/1-second-shot test correctly failed shot validation and is not counted as success. |
| SRT/VTT validation and phrase-estimated captions | Implemented; exercised | Estimated timing is not transcription and needs human review. |
| Audio analysis and optional loudness normalization | Implemented; exercised | Test tone measured -14.05 LUFS, -10.31 dBTP, no silence/clipping risk. Measurement only; normalization remains optional. |
| Dependency hashes, dirty-shot invalidation, resume/checkpoint | Implemented and integration-tested | Real interruption/resume preserved S001/S002, recovered S003/S004; changing S003-only dependency rerendered only S003. |
| Manifest v1 migration, v2 schema/semantic validation, approval gate | Implemented; covered by tests and smoke workflow | Migration writes a backup; rendering requires approved manifest. |
| Prevent stale output or failed shot from appearing as successful assembly | Implemented and negative-tested | Removed a shot while leaving a prior final MP4 in place; `dirty_shot_report` marked it DIRTY and assembly refused before FFmpeg. Restored the test shot afterward. |
| Windows setup and Ryzen/16 GB/GTX 1650 performance | Documentation implemented; untested | `SETUP.md` documents Windows install, preview/CPU fallback, storage and GPU limitations. Must run on target hardware. |
| TTS/STT | Interface only | Optional provider entry points; no concrete engine/provider is bundled or verified. |

## Checks run on this snapshot

- `python3 -m compileall -q tools tests` — passed.
- `python3 -m pytest -q` — **18 passed, 4 skipped**. Skips are opt-in real-render integration tests; end-to-end, mixed-renderer and recovery utilities are also run separately below.
- `cd remotion && npx tsc --noEmit` — passed.
- `python3 tools/utilities/run_end_to_end_smoke.py` — passed: two Remotion shots, 48 total frames, AAC audio, SRT subtitle stream/timing, final QC true (cold Arena run took about 123 seconds).
- `python3 tools/utilities/run_mixed_renderer_smoke.py` — passed: actual Remotion + Manim shots, audio/subtitles, QC true. Black-gap detector reported one possible interval; inspect visually rather than interpreting the boolean QC as proof of visual quality.
- `python3 tools/utilities/run_recovery_test.py` — passed: interruption observed, resume behavior and dependency invalidation as described above; final QC true.
- WebVTT/manual import probe — passed with duration-matched source; render output validated and final subtitle file/stream/timing checks true.
- Audio measurement probe — passed; sample result recorded in matrix.
- Profile-driven episode e2e — profile intake/manifest validation succeeded, but its first cold Remotion render exceeded the 240-second command window and was interrupted. A subsequent `resume` completed S001, skipped unchanged S002, assembly succeeded, and all final QC checks passed. This verifies recoverability, while also recording a cold-start latency issue to monitor; it does not certify a clean, uninterrupted first run.

## Known limits and exact next steps

1. When the user uploads these files to GitHub and provides the repository URL, inspect that repository and confirm the runbook/profile are present. Validate the actual conversational handoff with the chosen agent: paste a script, agent reuses profile, drafts and presents a storyboard, waits for approval, then renders and reports QC.
2. Monitor cold Remotion startup/render time; the first profile e2e attempt exceeded a 240-second tool window, although resume completed successfully once the browser/bundle was warm. Decide whether a configurable render timeout/progress reporting improvement is needed.
3. Run the full setup and smoke/QC matrix on the target Windows workstation: Python 3.12, Node 20, Blender, Manim CE 0.22.1 (or intentionally update its pin), FFmpeg/ffprobe, Remotion browser. Record exact tested versions and errors.
4. On Windows, verify Blender CPU render first, then test GTX 1650 only if drivers/device support permit; measure memory, disk use, preview/full render time, and CPU fallback.
5. Consider promoting the stale-output negative probe into a permanent automated regression test; this Arena check used a missing shot plus an existing prior final MP4 and verified assembly refusal.
6. Review and resolve the possible black interval in the mixed smoke output; this automated detector currently reports a candidate but does not fail the aggregate QC.
7. The workspace has no GitHub URL and is not a Git repository. No commit, push, or remote changes were made.

**Conclusion:** The engine has Arena evidence for profile-based episode intake, Remotion/Manim rendering, mixed assembly, subtitles/audio, and real resume/invalidation. The cold profile render needed recovery; external agent interaction, Windows, and Blender are not fully verified. Correct status: **reusable workflow implemented and core paths tested; end-to-end agent behavior and target hardware acceptance still pending**.
