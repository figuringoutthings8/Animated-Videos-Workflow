# Standard Project Workflow

1. **Initialize:** `python tools/pipeline/main.py init --name "Name" --preset <preset>`. The target must be empty; existing content is never overwritten.
2. **Configure:** edit `project.json` for project type, duration, width/height/aspect ratio, fps, total frames, tool selection, quality, audio, subtitles, and output.
3. **Add brief/script:** keep source narration in `02_SCRIPT/`; a blank template is not content.
4. **Draft plan:** `python tools/pipeline/main.py plan --project <dir> --script <txt> --renderer remotion`. This creates a word-weighted sentence-level manifest and storyboard; it does not infer accurate camera or factual information.
5. **Editorial/technical refinement:** edit storyboard and manifest; assign shot renderers and source files, refine per-shot visual descriptions, exact durations, assets, commands, audio tracks and subtitle refs. For Blender/Manim include explicit `command` arrays. Cite research in project docs if facts are present.
6. **Validate:** `python tools/pipeline/main.py validate --project <dir>` checks config/manifest timing and schema.
7. **Check environment:** `python tools/pipeline/main.py doctor --project <dir>` reports selected renderer plus FFmpeg/ffprobe availability. You may still pass explicit binary paths to media commands.
8. **Render:** `render` renders pending/modified shots, `resume` does the same recovery scan, `render --force` intentionally reruns all. Check logs/status.
9. **Assemble:** `assemble` uses FFmpeg. It preserves hard cuts, scales/fits to project dimensions, converts fps, creates the configured export (H.264/AAC MP4 by default), mixes configured audio and can mux SRT subtitles externally or burn them in.
10. **QC:** `qc` uses ffprobe and SRT checks, writes JSON/Markdown reports. Fix machine-detected failures. Manually view and listen through the final export.
11. **Handoff:** archive final output, update project source docs, source/license metadata and status. Keep large output out of Git unless explicitly intended.
