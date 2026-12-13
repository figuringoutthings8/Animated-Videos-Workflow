"""Storyboard plan construction, readable rendering, and isolated-scene replanning."""
from __future__ import annotations
import json
from pathlib import Path
from tools.planning.providers import get_provider

RENDERERS={"remotion","three","blender","manim","composite","manual"}

def storyboard_markdown(manifest:dict)->str:
    analysis=manifest.get("planning",{}).get("analysis",{})
    lines=[f"# Storyboard — {manifest.get('project_name','Project')}","",f"**Status:** {manifest.get('approval',{}).get('status','PENDING')} | **Provider:** {manifest.get('planning',{}).get('provider','unknown')} | **Mode:** {manifest.get('planning',{}).get('mode','unknown')}","",f"**Central idea (heuristic):** {analysis.get('central_idea','Review / edit')}",f"**Audience:** {analysis.get('intended_audience','Review / edit')}",f"**Narration estimate:** {analysis.get('estimated_narration_seconds','?')} s / configured {analysis.get('configured_duration_seconds','?')} s",""]
    if analysis.get("timing_warning"):lines.extend([f"> **Timing warning:** {analysis['timing_warning']}",""])
    if analysis.get("limitations"):lines.extend(["**Review note:** "+" ".join(analysis["limitations"]),""])
    fps=float(manifest.get("timeline",{}).get("fps",30))
    for scene in manifest.get("scenes",[]):
        lines.extend([f"## {scene['scene_id']} — {scene.get('title',scene.get('purpose','Scene'))}",f"Purpose: {scene.get('purpose','')} | Frames [{scene['start_frame']},{scene['end_frame']}) | {scene['start_frame']/fps:.2f}–{scene['end_frame']/fps:.2f}s","",scene.get("continuity_notes",""),""])
        for shot in (x for x in manifest.get("shots",[]) if x.get("scene_id")==scene["scene_id"]):
            lines.extend([f"### {shot['shot_id']} · {shot['renderer'].upper()} · {shot.get('scene_purpose','')}",f"Frames [{shot['start_frame']},{shot['end_frame']}) · {shot.get('estimated_duration_seconds',0):.2f}s · route confidence {shot.get('renderer_confidence',0):.2f}",f"**Narration/dialogue:** {shot.get('narration','')}",f"**Visual:** {shot.get('visual_description','')}",f"**Direction:** {shot.get('detailed_visual_direction','')}",f"**Camera:** {shot.get('camera_direction','') or 'Not applicable'}",f"**Characters:** {', '.join(shot.get('character_requirements',[])) or 'None inferred'}",f"**Environment:** {shot.get('background_environment_requirements','')}",f"**Assets:** {json.dumps(shot.get('required_assets',[]),ensure_ascii=False)}",f"**Animation:** {shot.get('animation_instructions','')}",f"**Transitions:** {shot.get('transition_in','')} → {shot.get('transition_out','')}",f"**Renderer rationale:** {shot.get('renderer_reason','')}",f"**Subtitle:** {shot.get('subtitle_text','')}",f"**Audio:** {', '.join(shot.get('audio_requirements',[]))}",f"**Continuity:** {shot.get('continuity_notes','')}",""])
    lines.extend(["---","The manifest is canonical. Edit production_manifest.json for shot/timing/renderer/assets; this Markdown is a review view. Explicit approval is required; any substantive manifest edit invalidates its approval digest."])
    return "\n".join(lines)+"\n"

def sync_renderer_config(shot: dict, renderer: str) -> None:
    """Reconcile ``renderer_config`` after a renderer change (set-renderer / replan).

    - ``three`` needs a ``ThreeShot`` composition with a scene dict; a remotion-era
      GenericShot config would silently render 2D instead of 3D.
    - ``remotion`` needs a ``GenericShot`` composition whose caption/body text matches
      the shot's current narration/subtitle text.
    - Same-renderer syncs only refresh text, preserving hand-authored scenes.
    - Adapter-specific renderers (blender/manim/composite) keep their authored config
      (engine/scene_class/layers) and only get text refreshed when props exist.
    """
    rc = shot.get("renderer_config") if isinstance(shot.get("renderer_config"), dict) else {}
    props = rc.get("props") if isinstance(rc.get("props"), dict) else {}
    text = (shot.get("narration") or shot.get("subtitle_text") or props.get("body") or "").strip()
    title = props.get("title") or f"{str(shot.get('scene_purpose','idea')).title()} · Idea"
    caption_text = (shot.get("subtitle_text") or text).strip()
    if renderer == "three":
        if rc.get("composition") != "ThreeShot" or not isinstance(props.get("scene"), dict):
            from tools.planning.local_rules import keywords, starter_three_scene
            shot["renderer_config"] = {
                "composition": "ThreeShot",
                "props": {"title": title, "body": text, "scene": starter_three_scene(text, keywords(text, 5))},
            }
            return
        props["body"] = text
    elif renderer == "remotion":
        if rc.get("composition") != "GenericShot":
            shot["renderer_config"] = {
                "composition": "GenericShot",
                "props": {
                    "title": title,
                    "body": text,
                    "components": [
                        {"id": "animated_title", "props": {"text": title}},
                        {"id": "caption", "props": {"text": caption_text}},
                    ],
                },
            }
            return
        props["body"] = text
        for comp in props.get("components") or []:
            if isinstance(comp, dict) and comp.get("id") == "caption":
                comp.setdefault("props", {})["text"] = caption_text
    else:
        if isinstance(props, dict) and "body" in props:
            props["body"] = text


def create_manifest(project_name:str,config:dict,plan:dict,provider_id:str,source_hash:str,prior:dict|None=None)->dict:
    prior=prior or {};tools=config.setdefault("tools",[])
    for shot in plan["shots"]:
        renderer=shot["renderer"]
        if renderer in RENDERERS and renderer not in tools:tools.append(renderer)
        shot.setdefault("dependencies",[])
        if "02_SCRIPT/source_script.txt" not in shot["dependencies"]:shot["dependencies"].append("02_SCRIPT/source_script.txt")
    # Re-plan with --overwrite: keep production additions only while shot structure is
    # unchanged. Stale voiceover offsets/captions for a re-timed or re-written script
    # would silently misplace audio — drop them and say so in the storyboard notes.
    audio_tracks=prior.get("audio_tracks",[]);subtitles=prior.get("subtitles");limitations=list(plan.get("analysis",{}).get("limitations",[]))
    if prior.get("shots"):
        def structure(shots):return {(s.get("shot_id"),s.get("start_frame"),s.get("end_frame"),s.get("narration")) for s in shots}
        if structure(prior["shots"])!=structure(plan["shots"]) and (audio_tracks or (subtitles or {}).get("enabled")):
            audio_tracks=[];subtitles=None
            limitations.append("Prior audio_tracks/subtitles were dropped because the shot structure changed on re-plan; re-run narration apply for the new timing.")
    if limitations:plan.setdefault("analysis",{})["limitations"]=limitations
    return {"schema_version":2,"project_name":project_name,"timeline":{k:config[k] for k in ("fps","width","height","aspect_ratio","duration_seconds","total_frames")},"planning":{"provider":provider_id,"mode":plan.get("analysis",{}).get("planning_mode","PROVIDER_DEFINED"),"source_script_sha256":source_hash,"analysis":plan.get("analysis",{})},"approval":{"status":"PENDING","approved_by":None,"approved_at":None,"digest":None},"scenes":plan["scenes"],"shots":plan["shots"],"audio_tracks":audio_tracks,"subtitles":subtitles,"export":prior.get("export",{"path":f"{config.get('output_dir','10_EXPORTS')}/final.mp4"})}

def generate_storyboard(script:str,config:dict,provider_id:str="local_rules",renderer_override:str|None=None)->tuple[dict,str]:
    info=get_provider(provider_id);plan=info.provider.plan(script,config,renderer_override)
    missing={"analysis","scenes","shots"}-set(plan)
    if missing:raise ValueError(f"Storyboard provider returned missing keys: {sorted(missing)}")
    if not plan["shots"]:raise ValueError("Storyboard provider returned no shots")
    plan["analysis"].setdefault("provider_source",info.source)
    return plan,info.provider_id

def replan_scene_fields(scene_shots:list[dict],config:dict,provider_id:str="local_rules")->list[dict]:
    from tools.planning.local_rules import split_units
    script=" ".join(s.get("narration","") for s in scene_shots).strip();units=split_units(script)
    if len(units)!=len(scene_shots):units=[s.get("narration","") for s in scene_shots]
    plan,_=generate_storyboard(script,config,provider_id,None); candidates=plan["shots"]
    keys=("scene_purpose","visual_description","detailed_visual_direction","camera_direction","character_requirements","background_environment_requirements","required_assets","animation_instructions","transition_in","transition_out","audio_requirements","subtitle_text","continuity_notes","recommended_renderer","renderer_confidence","renderer_reason","renderer_alternatives")
    for index,shot in enumerate(scene_shots):
        candidate=candidates[min(index,len(candidates)-1)]
        for key in keys:shot[key]=candidate.get(key,shot.get(key))
        if not shot.get("renderer_override"):shot["renderer"]=candidate["renderer"]
        sync_renderer_config(shot,shot["renderer"])
        shot["render_status"]="DIRTY"
    return scene_shots

def replan_manifest_scene(manifest:dict,config:dict,scene_id:str,provider_id:str|None=None)->dict:
    from tools.planning.providers import get_provider
    shots=[s for s in manifest.get("shots",[]) if s.get("scene_id")==scene_id]
    if not shots:raise ValueError(f"Scene not found: {scene_id}")
    provider=provider_id or manifest.get("planning",{}).get("provider","local_rules")
    replan_scene_fields(shots,config,provider)
    approval=manifest.setdefault("approval",{});approval.update(status="PENDING",approved_by=None,approved_at=None,digest=None)
    manifest["planning"]["mode"]=f"{manifest['planning'].get('mode','')} + REPLANNED_SCENE";manifest["planning"]["provider"]=get_provider(provider).provider_id
    return manifest
