# Asset Library and Render Recovery

## Reuse and provenance
Global assets are indexed in `assets/asset_register.json`. Each entry has stable `asset_id`, name/type/path/version, explicit license, provenance, tags and dependencies. Register existing files with `python tools/utilities/asset_registry.py add ...`; query with `search`, validate path/license metadata with `check`. Do not register an asset without actual permission/provenance information. Project-specific source assets live in `04_ASSETS/`; reusable approved assets live under `assets/`.

Dependencies should use repository-relative paths where practical. When handing off to another machine, collect `.blend` dependencies (pack/relative textures/fonts/audio), source files, required fonts and license/attribution records. Large source media storage is external/manual; Git LFS or paid storage is not introduced.

## Recovery
`render` and `resume` both scan shot state; they skip a shot only if output exists, is nontrivial, and fingerprint and complete state match. Edits to shot settings invalidate fingerprints. `render --force` reruns all. Logs are `.pipeline/<shot>.log`, state is `.pipeline/state.json`; both are local/ignored. Keep backups for source files and completed renders. Re-render changed shots independently, then rerun assembly and QC.
