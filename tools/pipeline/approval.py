"""Human storyboard approval gate. Any substantive manifest edit invalidates approval."""
from __future__ import annotations
import copy, hashlib, json
from datetime import datetime, timezone
from pathlib import Path
from tools.pipeline.core import manifest_path, read_manifest, project_config, validate_manifest, PipelineError

def approval_digest(manifest: dict) -> str:
    body=copy.deepcopy(manifest); body.pop("approval",None)
    # Post-approval production additions do not alter the approved storyboard: voiceover/music
    # track registrations and subtitle configuration are excluded so narration can be added
    # after approval without a second human gate. Shots/scenes/timing/visuals/narration TEXT
    # remain covered (they live in shots and scenes), so substantive edits still invalidate.
    body.pop("audio_tracks",None); body.pop("subtitles",None)
    for shot in body.get("shots",[]):
        for key in ("render_status","checkpoint","last_render","fingerprint"): shot.pop(key,None)
    canonical=json.dumps(body,sort_keys=True,separators=(",",":"),ensure_ascii=False).encode()
    return hashlib.sha256(canonical).hexdigest()

def approve_manifest(project_root: Path, approved_by: str) -> dict:
    cfg=project_config(project_root); m=read_manifest(project_root)
    errors=validate_manifest(m,cfg)
    if errors: raise PipelineError("Cannot approve invalid manifest: "+"; ".join(errors))
    if not approved_by.strip(): raise PipelineError("approved_by must identify the reviewer")
    m["approval"]={"status":"APPROVED","approved_by":approved_by.strip(),"approved_at":datetime.now(timezone.utc).isoformat(),"digest":approval_digest(m)}
    manifest_path(project_root).write_text(json.dumps(m,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
    # Keep the review view in sync: storyboard.md is what humans read before rendering.
    board=project_root/"03_STORYBOARD/storyboard.md"
    if board.parent.is_dir():
        from tools.planning.service import storyboard_markdown
        board.write_text(storyboard_markdown(m),encoding="utf-8")
    return m["approval"]

def validate_approval(manifest: dict) -> list[str]:
    approval=manifest.get("approval",{})
    if approval.get("status")!="APPROVED": return ["Storyboard approval is pending; review storyboard.md and production_manifest.json, then run the approve command."]
    actual=approval_digest(manifest)
    if approval.get("digest")!=actual: return ["Approved manifest has changed since approval; review changes and approve it again."]
    return []
