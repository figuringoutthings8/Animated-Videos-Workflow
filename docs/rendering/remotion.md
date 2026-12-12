# Remotion Integration

## Installed stack
`remotion`, `@remotion/renderer`, `@remotion/bundler`, and `@remotion/cli` are pinned together at 4.0.549 in `remotion/package.json` and `package-lock.json`. React 18.3.1 and TypeScript are pinned. Use `npm ci`, not an unpinned install. Do not commit `node_modules`, `.cache`, or `out`.

## Components
`src/components/Primitives.tsx` provides reusable background, animated title, caption, progress line, stat pill and bar chart components. `src/compositions/GenericShot.tsx` registers a configurable `GenericShot` and a simple demonstration composition. Use props for content, palette and chart/stat data. Add reusable maps, subtitles, transitions, UI elements and additional visuals as components with typed props and safe-area testing.

## Automated rendering
The Python controller invokes `node remotion/render.mjs`, which bundles the entry once per source fingerprint, dynamically selects a composition, overrides dimensions/fps/frame count, renders H.264 through `@remotion/renderer`, and verifies output is present/nontrivial. First run may download a Chromium headless browser through Remotion. It runs without opening Studio.

Manual smoke:
```powershell
cd remotion
npm ci
npx tsc --noEmit
node render.mjs --output out/smoke.mp4 --width 270 --height 480 --fps 24 --duration 48 --composition GenericShot --props-file ..\examples\sample_project\.pipeline\props\S001.json
```

Actual low-resolution render was tested in Arena with Node 20.20.2 and Remotion 4.0.549. Browser install succeeded, a 24-frame 270×480 clip rendered, and the 2-shot sample rendered/assembled/QC-checked. This does not test Windows/browser/GPU performance or GTX 1650 acceleration. Renderer concurrency is capped at 2 to suit modest memory. Remotion's FFmpeg/compositor binary is not used as the general assembler; install full FFmpeg separately.
