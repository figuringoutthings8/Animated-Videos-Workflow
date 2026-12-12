"""Non-destructive production-manifest migrations for existing V2 projects."""
from __future__ import annotations
import copy, json
from datetime import datetime, timezone
from pathlib import Path
from tools.pipeline.core import manifest_path, PipelineError

LEGACY_STATES={"pending":"PENDING","running":"INTERRUPTED","complete":"DIRTY","completed":"COMPLETED","failed":"FAILED","skipped":"SKIPPED"}

def migrate_manifest(manifest: dict) -> dict:
    version=manifest.get("schema_version",1)
    if version==2:return copy.deepcopy(manifest)
    if version!=1: raise PipelineError(f"Unsupported manifest schema_version {version}; expected 1 or 2")
    m=copy.deepcopy(manifest); old=m.get("shots",[]); groups=[]; scene_map={}
    for idx,shot in enumerate(old):
        sid=shot.get("scene_id") or f"SC{idx//3+1:03d}"; scene_map.setdefault(sid,[]).append(shot)
    normalized=[]
    for scene_i,(sid,items) in enumerate(scene_map.items(),1):
        for shot in items:
            previous=shot.get("render_status","pending")
            state=LEGACY_STATES.get(str(previous).lower(),"PENDING")
            renderer=shot.get("renderer","remotion")
            if renderer=="external_video": renderer="manual"
            desc=shot.get("description",shot.get("visual_description",shot.get("narration","")))
            narration=shot.get("narration","")
            shot.update({"scene_id":sid,"renderer":renderer,"recommended_renderer":shot.get("recommended_renderer",renderer),"renderer_confidence":shot.get("renderer_confidence",1.0),"renderer_override":shot.get("renderer_override"),"scene_purpose":shot.get("scene_purpose","legacy V1 shot; review and refine"),"visual_description":shot.get("visual_description",desc),"detailed_visual_direction":shot.get("detailed_visual_direction",desc),"camera_direction":shot.get("camera_direction","Review camera treatment for this shot"),"character_requirements":shot.get("character_requirements",[]),"background_environment_requirements":shot.get("background_environment_requirements","Review background and environment requirements"),"required_assets":shot.get("required_assets",[]),"assets":shot.get("assets",[]),"dependencies":shot.get("dependencies",[]),"animation_instructions":shot.get("animation_instructions",desc),"transition_in":shot.get("transition_in","Review transition-in"),"transition_out":shot.get("transition_out","Review transition-out"),"audio_requirements":shot.get("audio_requirements",[]),"subtitle_text":shot.get("subtitle_text",narration),"continuity_notes":shot.get("continuity_notes","Review continuity with adjacent shots"),"estimated_duration_seconds":shot.get("estimated_duration_seconds",max(1,(shot.get("end_frame",1)-shot.get("start_frame",0))/max(.01,m.get("timeline",{}).get("fps",30)))),"renderer_config":shot.get("renderer_config",{"composition":shot.get("composition"),"props":shot.get("props",{})}),"render_status":state})
            normalized.append(shot)
        frames=[s for s in items]
        groups.append({"scene_id":sid,"title":f"Migrated scene {scene_i}","purpose":"legacy V1 scene; review required","start_frame":min(s.get("start_frame",0) for s in frames),"end_frame":max(s.get("end_frame",1) for s in frames),"shot_ids":[s.get("shot_id",f"S{scene_i:03d}") for s in frames],"continuity_notes":"Migrated record; confirm sequence and visual continuity."})
    m["shots"]=normalized; m["scenes"]=groups
    m["planning"]={"provider":"legacy_v1","mode":"MIGRATED_NOT_SEMANTIC","analysis":{"notice":"This project was migrated from manifest v1. Review storyboard fields; no semantic analysis was inferred."}}
    m["approval"]={"status":"PENDING","approved_by":None,"approved_at":None,"digest":None}
    m["audio_tracks"]=m.get("audio_tracks",[]); m["export"]=m.get("export",{"path":"10_EXPORTS/final.mp4"})
    m["schema_version"]=2
    return m

def migrate_project(project_root: Path) -> Path|None:
    path=manifest_path(project_root)
    if not path.is_file(): raise PipelineError(f"Manifest missing: {path}")
    original=json.loads(path.read_text(encoding="utf-8")); migrated=migrate_manifest(original)
    cfgpath=project_root/"project.json"; cfg=json.loads(cfgpath.read_text(encoding="utf-8")) if cfgpath.is_file() else {}
    original_cfg=copy.deepcopy(cfg); cfg.setdefault("storyboard",{"provider":"local_rules","model":None,"intended_audience":"general audience (editable)","speaking_rate_wpm":145,"require_approval":True})
    tools=cfg.setdefault("tools",[])
    for shot in migrated.get("shots",[]):
        renderer=shot.get("renderer")
        if renderer=="external_video":renderer="manual"
        if renderer and renderer not in tools:tools.append(renderer)
    cfg_changed=cfg!=original_cfg
    if migrated==original and not cfg_changed:return None
    stamp=datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ"); backup=None
    if migrated!=original:
        backup=project_root/f"production_manifest.v{original.get('schema_version',1)}.{stamp}.bak.json"
        backup.write_text(json.dumps(original,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
        path.write_text(json.dumps(migrated,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
    if cfg_changed:
        cfg_backup=project_root/f"project.pre-v2.1.{stamp}.bak.json"
        cfg_backup.write_text(json.dumps(original_cfg,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
        cfgpath.write_text(json.dumps(cfg,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
    return backup
