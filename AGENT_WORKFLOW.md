# Agent-operated episode workflow

This is the operating contract for Arena Agent and other capable coding agents. The goal is: **the user supplies a script; the agent reuses the checked-in production profile and runs the production pipeline without asking the user to repeat saved preferences.** This runbook is portable; the profile and actual repository are the source of truth.

## One-time setup (do not repeat for every episode)

1. Work from the user's supplied GitHub repository, not an old ZIP or an assumed branch. Inspect the repository URL, current branch, working tree, project instructions, existing episodes/assets, `CHANGELOG.md`, and `V21_STATUS.md` before editing. Preserve unrelated work. Do not claim a commit or push unless confirmed.
2. If `config/production_profile.json` does not exist, copy `config/production_profile.template.json` to that path. Ask only for profile values that cannot be safely inferred from existing project config/style guides: output dimensions/FPS/duration policy, language, audience, approved visual language, default audio/subtitle policy, and which renderer applications are expected in the agent environment. Explain that this is a one-time profile setup. Set `ready` to `true` only after required values are complete. Do not put keys, credentials, or private data in the profile.
3. Save the approved preferences in `config/production_profile.json` in the repository. Read that file on later tasks and do not ask again about values it specifies. The checked-in profile may be updated only when the user explicitly changes a standing preference.
4. The default storyboard provider is local deterministic rules, explicitly **not AI**. The agent itself is the semantic planning layer: it enriches that draft using its own capabilities; no separate paid AI/TTS/STT provider is assumed. A configured provider plug-in may be used only if the repo/environment already provides one or the user authorizes it.

## Each episode: script to reviewed export

### A. Intake and safe project creation

- Treat the pasted script as the episode input. Infer a useful episode title from a heading; if none exists, use a short slug derived from the script's first distinctive phrase. Ask only when a consequential ambiguity cannot be resolved from the script/profile.
- Create a temporary UTF-8 script file in `.agent-tmp/` (ignored by Git); do not leave duplicate temporary script copies in the repository.
- Confirm `config/production_profile.json` exists and is `ready: true`. If it is not ready, stop and complete the one-time profile setup; never silently choose a new format/style.
- Create the episode and initial deterministic draft:

  ```bash
  python3 tools/pipeline/create_episode.py --title "Episode title" --script .agent-tmp/episode-script.txt
  ```

  On Windows use `python` instead of `python3`. The command refuses an incomplete profile or a non-empty existing destination. The generated episode directory is under the profile's `episode_directory` (normally `projects/<slug>/`). Do not use `--overwrite` or delete existing work to make it run.
- Remove the temporary input file after confirming `02_SCRIPT/source_script.txt` contains the supplied script.

### B. Intelligent storyboard, asset choice, and routing

The generated storyboard is a timeline/schema draft, not a final creative decision. Before approval, the agent must:

1. Read the full script and the relevant style guide, source register, asset register, and neighboring episodes if they exist. Preserve facts and source attribution; do not invent data, citations, maps, historical evidence, copyrighted assets, or character likenesses.
2. Edit `production_manifest.json` into a meaningful shot plan: narrative purpose, concise visual description, detailed direction, camera/action, transitions, narration/subtitle text, continuity, required assets, and explicit dependencies. Keep all scene/shot IDs, frame coverage, timing, and output paths valid. Prefer existing approved assets when appropriate; record newly referenced files as dependencies so SHA-256 fingerprints can invalidate only shots that use changed assets.
3. Route shots individually to renderers supported by both the project profile and the current environment. Do not select Blender or Manim merely because a keyword matched. **3D shots default to the `three` renderer (Three.js via the pinned Remotion engine): it runs anywhere Remotion runs, including agent sandboxes without Blender. Create 3D objects with Sculta (`python3 tools/models/sculta.py build …`) instead of Blender, and stage them via `renderer_config.props.scene` (see `templates/three_scene.md`). Route a shot to `blender` only when `doctor` confirms Blender is installed and a workstation render is intended; a missing Blender is never a reason to leave a 3D shot unrenderable — keep it on `three` and say so in the plan.** Use `doctor` to check renderer availability. If a preferred renderer is unavailable, select a supported fallback for that shot and explain the tradeoff in the plan; do not leave an unrenderable shot in the project.
4. For Remotion shots, populate shot-specific `renderer_config.props` (title/body, component IDs and valid props) using the registered components in `remotion/src/registry/componentRegistry.tsx`. Avoid generic/placeholder visuals. For `three` shots, replace the planner's starter scene in `renderer_config.props.scene` with real staging — camera motion, lights, objects (primitives or `model_file` GLBs built with Sculta); never ship the placeholder primitives as final visuals. For Blender/Manim, provide a real scene/command configuration and confirm its required files exist. For composite shots, provide actual valid layer sources. Manual/import shots must identify a real source file.
5. If changes were made to the manifest, update the readable storyboard from the canonical manifest:

  ```bash
  python3 -c "import json; from pathlib import Path; from tools.planning.service import storyboard_markdown; p=Path('projects/EPISODE_SLUG'); m=json.loads((p/'production_manifest.json').read_text(encoding='utf-8')); (p/'03_STORYBOARD/storyboard.md').write_text(storyboard_markdown(m),encoding='utf-8')"
  ```

6. Run project validation and summarize the storyboard in the conversation. **Wait for the user's approval of this episode's storyboard before rendering.** This is the only routine per-episode approval; never re-ask saved profile questions. If they request edits, update the manifest and storyboard, revalidate, and present the revised draft.

### C. Approval, rendering, recovery, and QC

After explicit approval of the current storyboard:

```bash
python3 tools/pipeline/main.py approve --project projects/EPISODE_SLUG --by user
python3 tools/pipeline/main.py validate --project projects/EPISODE_SLUG
python3 tools/pipeline/main.py doctor --project projects/EPISODE_SLUG
python3 tools/pipeline/main.py render --project projects/EPISODE_SLUG
python3 tools/pipeline/main.py assemble --project projects/EPISODE_SLUG
python3 tools/pipeline/main.py qc --project projects/EPISODE_SLUG
```

- The approval digest applies to the exact manifest. Any manifest edit after approval invalidates approval; re-present the changed storyboard and get approval again. **Exception:** registering narration (`audio_tracks`) and subtitle configuration does not invalidate approval — they are post-approval production additions that do not alter approved shots, timing, or visuals (shot-level edits still do).
- **Narration:** after approval, synthesize one file per shot into `07_AUDIO/narration/<SHOT_ID>.mp3` using the agent's platform speech model — the best TTS available in the sandbox. Match the sound style to the script: audition candidate voices on the episode's own script excerpt first; keep the profile's language, audience and `speaking_rate_wpm`; deliver per `07_AUDIO_STYLE_GUIDE.md` (clear, close, calm-curious, phone-intelligible, intentional emphasis) and let tone follow each shot's narrative role (intrigue for hooks, measured for evidence, resolved for conclusions). Then register and check:

  ```bash
  python3 tools/audio/narration.py apply --project projects/EPISODE --provider arena_speech --voice <voice-id>
  python3 tools/audio/narration.py verify --project projects/EPISODE
  ```

  `apply` aligns each track to its shot's start frame, measures loudness (measurement only — never auto-normalizes or time-stretchs speech), builds `07_AUDIO/captions.srt` from the approved `subtitle_text`, and warns when narration overruns its shot window. If platform speech is unavailable, supply recorded narration or an installed `animated_videos.tts_providers` entry point — never claim narration that was not generated.
- Check each command's exit code and output. If render has any FAILED shot, **stop before assembly**; inspect that shot's `.pipeline/<shot-id>.log`, fix the cause, revalidate/reapprove if the manifest changed, and retry only failed/dirty shots. Never treat a stale final MP4 or a successful later QC as proof that a failed render succeeded.
- On interruption or a later follow-up, read `status`, `dirty`, and `fingerprints`, then run `resume`; do not rerender clean shots needlessly. A changed dependency should invalidate only the shots that reference it. `assemble` independently refuses incomplete/stale shot renders.
- Review QC checks and report limitations honestly. Automated QC cannot certify visual quality, factual accuracy, legal rights, or good narration. Ask the user to review the finished video, especially any warnings such as black-gap candidates.
- Save outputs and useful reports under the episode folder. Keep generated caches and large media out of Git unless the user explicitly wants them stored and has approved the storage trade-offs.

## Expected repeat-use contract

For a later episode, the user should be able to provide only the script (and repository URL when the agent does not already have the correct repository in its context). The agent reads the saved profile and repo instructions. It must not ask the user to repeat resolution, FPS, style, audience, renderer policy, audio/subtitle policy, or asset conventions already recorded. It may ask for one episode-specific fact that materially changes the storyboard, and it must obtain the required storyboard approval before rendering.

## Truthful capability boundary

The Python/FFmpeg/Remotion pipeline and its Arena Linux checks are documented in `V21_STATUS.md`. Blender, target Windows/GPU, and an external AI-provider integration are not thereby verified. The agent can supply semantic storyboard work using its own reasoning while invoking the deterministic planner for a valid timeline/schema draft; that does not make the local fallback an AI model. If the current agent environment cannot run a selected renderer, route to an available renderer or stop and report the blocker—never claim a finished export.
