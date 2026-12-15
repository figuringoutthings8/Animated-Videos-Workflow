"""Core project, timeline, and resumable render helpers. Standard-library only."""
from __future__ import annotations
import hashlib, json, math, re, shutil, subprocess, time, os, socket
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
PRESETS = json.loads((REPO_ROOT / "config/render_presets.json").read_text(encoding="utf-8"))
PROJECT_DIRS = ["01_RESEARCH", "02_SCRIPT", "03_STORYBOARD", "04_ASSETS", "05_BLENDER", "06_MANIM", "07_AUDIO", "08_RENDERS", "09_EDITING", "10_EXPORTS", "11_DELIVERY", ".pipeline"]

class PipelineError(Exception):
    pass

def slugify(value: str) -> str:
    slug = re.sub(r"[^a-zA-Z0-9]+", "-", value.strip().lower()).strip("-")
    if not slug:
        raise PipelineError("Project name must contain letters or numbers")
    return slug

def project_config(project_root: Path) -> dict:
    path = project_root / "project.json"
    if not path.is_file():
        raise PipelineError(f"Missing project configuration: {path}")
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise PipelineError(f"Invalid project.json: {exc}") from exc

def manifest_path(project_root: Path) -> Path:
    return project_root / "production_manifest.json"

def read_manifest(project_root: Path) -> dict:
    path = manifest_path(project_root)
    if not path.is_file():
        raise PipelineError(f"Missing production manifest: {path}")
    try:
        data=json.loads(path.read_text(encoding="utf-8"))
        if data.get("schema_version",1)==1:
            from tools.pipeline.migrations import migrate_manifest
            return migrate_manifest(data)
        return data
    except json.JSONDecodeError as exc:
        raise PipelineError(f"Invalid production_manifest.json: {exc}") from exc

def expected_frames(duration: float, fps: float) -> int:
    if duration <= 0 or fps <= 0:
        raise PipelineError("duration_seconds and fps must be positive")
    return int(round(duration * fps))

def validate_schema(instance: dict, schema_file: str, label: str) -> list[str]:
    try:
        import jsonschema
    except ImportError:
        return []  # The controller retains dependency-free semantic checks; install requirements-dev for JSON Schema validation.
    schema=json.loads((REPO_ROOT/"config"/schema_file).read_text(encoding="utf-8"))
    validator=jsonschema.Draft202012Validator(schema)
    return [f"{label} schema: {e.message} at {list(e.absolute_path)}" for e in validator.iter_errors(instance)]

def validate_config(config: dict) -> list[str]:
    errors=[]
    for key in ("project_name", "project_type", "duration_seconds", "width", "height", "aspect_ratio", "fps", "total_frames", "language", "animation_style", "tools", "audio", "subtitles", "export", "quality_preset", "output_dir"): 
        if key not in config: errors.append(f"project.json missing required field: {key}")
    if errors: return errors
    if not isinstance(config["project_name"], str) or not config["project_name"].strip(): errors.append("project_name must be a non-empty string")
    if not isinstance(config["duration_seconds"], (int,float)) or config["duration_seconds"] <= 0: errors.append("duration_seconds must be positive")
    for dim in ("width","height"):
        if not isinstance(config[dim], int) or config[dim] < 16: errors.append(f"{dim} must be an integer >= 16")
    if not isinstance(config["fps"], (int,float)) or config["fps"] <= 0 or config["fps"] > 240: errors.append("fps must be > 0 and <= 240")
    if isinstance(config.get("width"),int) and isinstance(config.get("height"),int):
        from math import gcd
        expected_ratio=f"{config['width']//gcd(config['width'],config['height'])}:{config['height']//gcd(config['width'],config['height'])}"
        if config.get("aspect_ratio") != expected_ratio: errors.append(f"aspect_ratio must match resolution ({expected_ratio})")
    allowed={"blender","manim","remotion","three","ffmpeg","composite","manual","external_video"}
    if not isinstance(config["tools"],list) or any(x not in allowed for x in config["tools"]): errors.append(f"tools must be a list from {sorted(allowed)}")
    if isinstance(config.get("output_dir"),str) and (Path(config["output_dir"]).is_absolute() or ".." in Path(config["output_dir"]).parts): errors.append("output_dir must be a project-relative path without '..'")
    if not isinstance(config.get("total_frames"),int) or config.get("total_frames",0)<1: errors.append("total_frames must be a positive integer")
    elif isinstance(config.get("duration_seconds"),(int,float)) and isinstance(config.get("fps"),(int,float)):
        calc=expected_frames(config["duration_seconds"],config["fps"])
        if config["total_frames"] != calc: errors.append(f"total_frames={config['total_frames']} but duration×fps rounds to {calc}")
    if not errors: errors.extend(validate_schema(config,"project_schema.json","project.json"))
    return errors

def validate_manifest(manifest: dict, config: dict) -> list[str]:
    errors=[]
    for key in ("schema_version","project_name","timeline","planning","approval","scenes","shots","audio_tracks","export"):
        if key not in manifest: errors.append(f"manifest missing required field: {key}")
    if manifest.get("schema_version")!=2:errors.append("production manifest must be migrated to schema_version 2")
    if errors: return errors
    tl=manifest["timeline"]
    for key in ("fps","width","height","aspect_ratio","duration_seconds","total_frames"):
        if key not in tl: errors.append(f"manifest timeline missing {key}")
    if errors: return errors
    for key in ("fps","width","height","aspect_ratio","duration_seconds","total_frames"):
        if tl.get(key) != config.get(key): errors.append(f"manifest timeline {key} does not match project.json")
    shots=manifest["shots"]
    if not isinstance(shots,list) or not shots: return errors+["manifest shots must be a non-empty list"]
    cursor=0; ids=set(); outputs=set()
    for i,shot in enumerate(shots):
        label=shot.get("shot_id",f"shot[{i}]")
        for key in ("shot_id","start_frame","end_frame","renderer","output"):
            if key not in shot: errors.append(f"{label}: missing {key}")
        if not all(k in shot for k in ("start_frame","end_frame")): continue
        start,end=shot["start_frame"],shot["end_frame"]
        if not isinstance(start,int) or not isinstance(end,int) or end<=start: errors.append(f"{label}: frame range must be integer [start,end) with end > start"); continue
        if start != cursor: errors.append(f"{label}: timeline gap/overlap: starts {start}, expected {cursor}")
        cursor=end
        if label in ids: errors.append(f"Duplicate shot_id: {label}")
        ids.add(label)
        output=shot.get("output")
        if output in outputs: errors.append(f"Duplicate output path: {output}")
        outputs.add(output)
        if isinstance(output,str) and (Path(output).is_absolute() or ".." in Path(output).parts): errors.append(f"{label}: output must stay inside the project directory: {output}")
        if start < 0 or end > tl["total_frames"]: errors.append(f"{label}: frame range [{start},{end}) is outside timeline [0,{tl['total_frames']})")
        if shot.get("renderer") not in {"remotion","three","blender","manim","composite","manual","external_video"}: errors.append(f"{label}: unsupported renderer {shot.get('renderer')}")
        if shot.get("renderer") not in config.get("tools",[]): errors.append(f"{label}: renderer {shot.get('renderer')} is not enabled in project.json tools")
        # Renderer/composition consistency: a mismatch renders the WRONG medium
        # (renderer three + GenericShot silently produces 2D, and the reverse
        # produces 3D). Manual manifest edits are the documented canonical edit
        # path, so catch this before an expensive render, not after.
        rc=shot.get("renderer_config")
        if rc is not None and not isinstance(rc,dict): errors.append(f"{label}: renderer_config must be an object")
        else:
            if isinstance(rc,dict) and "props" in rc and not isinstance(rc.get("props"),dict):
                errors.append(f"{label}: renderer_config.props must be an object")
            comp=(rc or {}).get("composition") if isinstance(rc,dict) else None
            comp=comp or shot.get("composition")
            if shot.get("renderer")=="three" and comp=="GenericShot":
                errors.append(f"{label}: renderer 'three' with a GenericShot composition would silently render 2D — run set-renderer --shot-id {label} --renderer three, or set renderer_config.composition to 'ThreeShot' (with a scene)")
            if shot.get("renderer")=="remotion" and comp=="ThreeShot":
                errors.append(f"{label}: renderer 'remotion' with a ThreeShot composition would render 3D — run set-renderer --shot-id {label} --renderer remotion, or set renderer_config.composition to 'GenericShot'")
        if shot.get("renderer") in {"manual","external_video"} and not shot.get("source"): errors.append(f"{label}: manual shot needs an imported source file")
        if shot.get("renderer")=="composite" and len(shot.get("layers",[]))<2: errors.append(f"{label}: composite shot requires a base layer and one or more overlays")
        for asset in shot.get("assets",[]):
            aid=asset if isinstance(asset,str) else asset.get("asset_id") if isinstance(asset,dict) else None
            apath=asset.get("path") if isinstance(asset,dict) else None
            if aid:
                registry=REPO_ROOT/"assets/asset_register.json"
                try: known={x.get("asset_id"):x for x in json.loads(registry.read_text(encoding="utf-8")).get("assets",[])}
                except Exception: known={}
                if aid not in known: errors.append(f"{label}: asset id not registered: {aid}")
                elif not (REPO_ROOT/known[aid].get("path","")).is_file(): errors.append(f"{label}: registered asset file missing: {aid}")
            elif apath:
                asset_path=Path(apath); asset_path=asset_path if asset_path.is_absolute() else REPO_ROOT/asset_path
                if not asset_path.is_file(): errors.append(f"{label}: asset file missing: {apath}")
        if shot.get("renderer")=="external_video" and not shot.get("source"): errors.append(f"{label}: external_video needs a source path")
    if cursor != tl["total_frames"]: errors.append(f"Shot timeline ends at frame {cursor}, expected {tl['total_frames']}")
    scene_list=manifest.get("scenes",[]); scene_ids={s.get("scene_id") for s in scene_list if isinstance(s,dict)}
    if len(scene_ids)!=len(scene_list):errors.append("scene_id values must be unique and scene entries must be objects")
    for shot in shots:
        if shot.get("scene_id") not in scene_ids:errors.append(f"{shot.get('shot_id')}: references unknown scene {shot.get('scene_id')}")
    for scene in scene_list:
        if not isinstance(scene,dict):continue
        members=[x for x in shots if x.get("scene_id")==scene.get("scene_id")]
        if members and (scene.get("start_frame")!=members[0].get("start_frame") or scene.get("end_frame")!=members[-1].get("end_frame")):errors.append(f"{scene.get('scene_id')}: scene frame range disagrees with shots")
        if set(scene.get("shot_ids",[]))!={x.get("shot_id") for x in members}:errors.append(f"{scene.get('scene_id')}: shot_ids disagree with scene membership")
    export_path=manifest.get("export",{}).get("path")
    if not isinstance(export_path,str) or not export_path: errors.append("manifest export.path is required")
    elif Path(export_path).is_absolute() or ".." in Path(export_path).parts: errors.append("manifest export.path must stay inside project directory")
    elif Path(export_path).suffix.lower().lstrip(".") != config.get("export",{}).get("container","mp4").lower(): errors.append("manifest export.path extension must match project.json export.container")
    if not errors: errors.extend(validate_schema(manifest,"scene_schema.json","production_manifest.json"))
    return errors

def default_export_path(config: dict) -> str:
    return (Path(config.get("output_dir","10_EXPORTS"))/"final.mp4").as_posix()

def make_project(destination: Path, name: str, preset: str="vertical_short", overrides: dict|None=None, project_type: str="general_animation") -> Path:
    if destination.exists() and any(destination.iterdir()):
        raise PipelineError(f"Destination is not empty; refusing to overwrite: {destination}")
    if preset not in PRESETS: raise PipelineError(f"Unknown preset '{preset}'. Available: {', '.join(PRESETS)}")
    values={**PRESETS[preset], **(overrides or {})}
    frames=expected_frames(float(values["duration_seconds"]),float(values["fps"]))
    from math import gcd
    ratio=f"{int(values['width'])//gcd(int(values['width']),int(values['height']))}:{int(values['height'])//gcd(int(values['width']),int(values['height']))}"
    cfg={"schema_version":1,"project_name":name,"project_type":project_type,"duration_seconds":values["duration_seconds"],"width":values["width"],"height":values["height"],"aspect_ratio":ratio,"fps":values["fps"],"total_frames":frames,"language":"en","animation_style":"configurable","tools":["remotion"],"quality_preset":values.get("quality_preset","preview"),"audio":{"enabled":False,"sample_rate":48000,"voiceover":None,"music":None,"sound_effects":[]},"subtitles":{"enabled":False,"format":"srt","file":None,"burn_in":True},"export":{"container":"mp4","video_codec":"libx264","audio_codec":"aac","pixel_format":"yuv420p"},"output_dir":"10_EXPORTS","preset":preset,"storyboard":{"provider":"local_rules","model":None,"intended_audience":"general audience (editable)","speaking_rate_wpm":145,"require_approval":True},"render":{"blender_device":"auto"}}
    validate=validate_config(cfg)
    if validate: raise PipelineError("Generated invalid config: "+"; ".join(validate))
    destination.mkdir(parents=True,exist_ok=True)
    for d in PROJECT_DIRS: (destination/d).mkdir(parents=True,exist_ok=True)
    (destination/"project.json").write_text(json.dumps(cfg,indent=2)+"\n",encoding="utf-8")
    manifest={"schema_version":2,"project_name":name,"timeline":{k:cfg[k] for k in ("fps","width","height","aspect_ratio","duration_seconds","total_frames")},"planning":{"provider":"local_rules","mode":"DETERMINISTIC_RULES_NOT_AI","analysis":{}},"approval":{"status":"PENDING","approved_by":None,"approved_at":None,"digest":None},"scenes":[],"shots":[],"audio_tracks":[],"subtitles":None,"export":{"path":default_export_path(cfg)}}
    manifest_path(destination).write_text(json.dumps(manifest,indent=2)+"\n",encoding="utf-8")
    (destination/"02_SCRIPT/source_script.txt").write_text("",encoding="utf-8")
    (destination/"README.md").write_text(f"# {name}\n\nProject created from preset `{preset}`. Edit `project.json`; add script and run the production pipeline.\n",encoding="utf-8")
    return destination

def split_script(text: str) -> list[str]:
    chunks=[s.strip() for s in re.split(r"(?<=[.!?])\s+|\n+",text) if s.strip()]
    return chunks

def build_plan(project_root:Path,script_path:Path,renderer:str="auto",overwrite:bool=False,provider_id:str|None=None,audience:str|None=None,model:str|None=None)->dict:
    existing=manifest_path(project_root); prior=None
    if existing.is_file():
        prior=read_manifest(project_root)
        if prior.get("shots") and not overwrite:raise PipelineError("Manifest already contains shots; refusing to replace production work. Pass --overwrite only when intentional.")
    cfg=project_config(project_root); errs=validate_config(cfg)
    if errs:raise PipelineError("Invalid project config: "+"; ".join(errs))
    if renderer=="external_video":renderer="manual"
    override=None if renderer in {"auto",None} else renderer
    if override and override not in {"remotion","three","blender","manim","composite","manual"}:raise PipelineError(f"Unsupported renderer override {override}")
    try:text=script_path.read_text(encoding="utf-8").strip()
    except OSError as exc:raise PipelineError(f"Cannot read supplied script {script_path}: {exc}") from exc
    if not text:raise PipelineError("Script is empty; add narration or a creative brief first")
    cfg.setdefault("storyboard",{"provider":"local_rules","model":None,"intended_audience":"general audience (editable)","speaking_rate_wpm":145,"require_approval":True})
    if audience:cfg["storyboard"]["intended_audience"]=audience
    if provider_id:cfg["storyboard"]["provider"]=provider_id
    if model:cfg["storyboard"]["model"]=model
    selected_provider=provider_id or cfg["storyboard"].get("provider","local_rules")
    from tools.planning.service import generate_storyboard,create_manifest,storyboard_markdown
    try:plan,selected_provider=generate_storyboard(text,cfg,selected_provider,override)
    except Exception as exc:raise PipelineError(f"Storyboard planning failed: {exc}") from exc
    script_dest=project_root/"02_SCRIPT/source_script.txt";script_dest.parent.mkdir(parents=True,exist_ok=True);script_dest.write_text(text+"\n",encoding="utf-8")
    source_hash=hashlib.sha256(text.encode("utf-8")).hexdigest()
    manifest=create_manifest(cfg["project_name"],cfg,plan,selected_provider,source_hash,prior)
    errs=validate_config(cfg)+validate_manifest(manifest,cfg)
    if errs:raise PipelineError("Generated plan invalid: "+"; ".join(errs))
    (project_root/"project.json").write_text(json.dumps(cfg,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
    manifest_path(project_root).write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
    board=project_root/"03_STORYBOARD/storyboard.md";board.parent.mkdir(parents=True,exist_ok=True);board.write_text(storyboard_markdown(manifest),encoding="utf-8")
    return manifest

def _fingerprint(shot:dict,cfg:dict,project_root:Path)->dict:
    from tools.pipeline.fingerprints import compute_shot_fingerprint
    return compute_shot_fingerprint(shot,cfg,project_root)

def _now_iso():
    from datetime import datetime,timezone
    return datetime.now(timezone.utc).isoformat()

def _inject_model_data(props:dict,project_root:Path)->dict:
    """Embed Three.js `model_file` GLBs as data URLs for the ephemeral render props file.

    The manifest keeps only the readable `model_file` path so SHA-256 fingerprints can
    invalidate shots when a model changes; the base64 payload exists only in
    `.pipeline/props/<shot>.json` at render time, never in the manifest.
    """
    import base64
    scene=props.get("scene")
    if not isinstance(scene,dict):return props
    objects=scene.get("objects")
    if not isinstance(objects,list):return props
    out=[];changed=False
    for obj in objects:
        if isinstance(obj,dict) and obj.get("model_file") and not obj.get("model_data"):
            source=Path(str(obj["model_file"]))
            if not source.is_absolute():source=project_root/source
            if not source.is_file():raise PipelineError(f"Three.js model file missing: {obj['model_file']}")
            payload=base64.b64encode(source.read_bytes()).decode("ascii")
            obj={**obj,"model_data":f"data:model/gltf-binary;base64,{payload}"};changed=True
        out.append(obj)
    if not changed:return props
    return {**props,"scene":{**scene,"objects":out}}

def _atomic_json(path:Path,data:dict):
    path.parent.mkdir(parents=True,exist_ok=True);tmp=path.with_suffix(path.suffix+".tmp")
    tmp.write_text(json.dumps(data,indent=2,ensure_ascii=False)+"\n",encoding="utf-8");tmp.replace(path)

def _run_shot(project_root:Path,cfg:dict,shot:dict)->dict:
    out=project_root/shot["output"];out.parent.mkdir(parents=True,exist_ok=True);log=project_root/".pipeline"/f"{shot['shot_id']}.log";renderer=shot["renderer"]
    if renderer in {"remotion","three"}:
        runner=REPO_ROOT/"remotion/render.mjs";props=shot.get("renderer_config",{}).get("props",shot.get("props",{}))
        props={**props,"description":shot.get("visual_description",shot.get("description","")),"narration":shot.get("narration",""),"progressStart":shot.get("start_frame",0),"progressTotal":cfg.get("total_frames",shot.get("end_frame",0))}
        if renderer=="three":props=_inject_model_data(props,project_root)
        props_path=project_root/".pipeline/props"/f"{shot['shot_id']}.json";props_path.parent.mkdir(parents=True,exist_ok=True);props_path.write_text(json.dumps(props,ensure_ascii=False)+"\n",encoding="utf-8")
        comp=shot.get("renderer_config",{}).get("composition") or shot.get("composition") or ("ThreeShot" if renderer=="three" else "GenericShot")
        # Last-line defense: never render the wrong medium even if a caller skipped validation.
        if renderer=="three" and comp=="GenericShot":raise PipelineError(f"{shot['shot_id']}: renderer three resolves to GenericShot (2D); run set-renderer --shot-id {shot['shot_id']} --renderer three to sync the composition")
        if renderer=="remotion" and comp=="ThreeShot":raise PipelineError(f"{shot['shot_id']}: renderer remotion resolves to ThreeShot (3D); run set-renderer --shot-id {shot['shot_id']} --renderer remotion to sync the composition")
        node_exe=cfg.get("render",{}).get("node_executable") or shutil.which("node") or "node"
        cmd=[str(node_exe),str(runner),"--output",str(out.resolve()),"--width",str(cfg["width"]),"--height",str(cfg["height"]),"--fps",str(cfg["fps"]),"--duration",str(shot["end_frame"]-shot["start_frame"]),"--props-file",str(props_path.resolve()),"--composition",comp]
        # A hung browser render must fail the shot, not freeze the pipeline forever.
        timeout=shot.get("renderer_config",{}).get("timeout_seconds") or cfg.get("render",{}).get("shot_timeout_seconds",1800)
        try:
            proc=subprocess.run(cmd,cwd=str(REPO_ROOT),stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,timeout=timeout)
        except subprocess.TimeoutExpired as exc:
            log.parent.mkdir(parents=True,exist_ok=True)
            log.write_text((exc.stdout or "")+"\nRENDER_TIMEOUT\n",encoding="utf-8",errors="replace")
            raise PipelineError(f"Remotion shot timed out after {timeout}s; see {log}") from None
        log.parent.mkdir(parents=True,exist_ok=True);log.write_text(proc.stdout or "",encoding="utf-8",errors="replace")
        if proc.returncode:raise PipelineError(f"Remotion exited {proc.returncode}; see {log}")
        return {"command":cmd,"exit_code":proc.returncode,"log":str(log)}
    if renderer=="blender":
        from tools.pipeline.renderers.blender import render
        return render(project_root,cfg,shot,out,log)
    if renderer=="manim":
        from tools.pipeline.renderers.manim import render
        return render(project_root,cfg,shot,out,log)
    if renderer in {"manual","external_video"}:
        source=Path(shot.get("source") or "");source=source if source.is_absolute() else project_root/source
        if not source.is_file():raise PipelineError(f"Manual/imported source file missing: {source}")
        if source.resolve()==out.resolve():raise PipelineError("Manual source and target output are the same file")
        shutil.copy2(source,out);log.parent.mkdir(parents=True,exist_ok=True);log.write_text(f"Imported source: {source}\nCopied to: {out}\n",encoding="utf-8")
        return {"command":["copy",str(source),str(out)],"exit_code":0,"log":str(log)}
    if renderer=="composite":
        from tools.pipeline.renderers.composite import render
        return render(project_root,cfg,shot,out,log,shot.get("renderer_config",{}).get("ffmpeg","ffmpeg"))
    raise PipelineError(f"Unsupported renderer: {renderer}")

def _state_template():return {"schema_version":2,"shots":{}}

def _normalize_state(state:dict)->dict:
    if not isinstance(state,dict):return _state_template()
    state.setdefault("shots",{})
    aliases={"pending":"PENDING","running":"RUNNING","complete":"COMPLETED","completed":"COMPLETED","failed":"FAILED","skipped":"SKIPPED","dirty":"DIRTY","interrupted":"INTERRUPTED"}
    for entry in state["shots"].values():
        if isinstance(entry,dict):entry["status"]=aliases.get(str(entry.get("status","PENDING")).lower(),entry.get("status","PENDING"))
    state["schema_version"]=2
    return state

def _pid_alive(pid:int)->bool:
    if not isinstance(pid,int) or pid<2:return False
    try:os.kill(pid,0);return True
    except (OSError,ValueError,TypeError):return False

def render_project(project_root:Path,force:bool=False,shot_ids:list[str]|None=None,scene_ids:list[str]|None=None,retry_failed:bool=False)->dict:
    cfg=project_config(project_root);manifest=read_manifest(project_root);errors=validate_config(cfg)+validate_manifest(manifest,cfg)
    if errors:raise PipelineError("Cannot render invalid project: "+"; ".join(errors))
    if cfg.get("storyboard",{}).get("require_approval",True):
        from tools.pipeline.approval import validate_approval
        problems=validate_approval(manifest)
        if problems:raise PipelineError(" ".join(problems))
    statefile=project_root/".pipeline/state.json"
    try:state=_normalize_state(json.loads(statefile.read_text(encoding="utf-8"))) if statefile.is_file() else _state_template()
    except json.JSONDecodeError as exc:raise PipelineError(f"Checkpoint is corrupt; inspect and preserve {statefile}: {exc}") from exc
    selected=set(shot_ids or []);selected_scenes=set(scene_ids or [])
    ids={s["shot_id"] for s in manifest["shots"]};scenes={s.get("scene_id") for s in manifest["shots"]}
    if selected-ids:raise PipelineError(f"Unknown shot IDs: {sorted(selected-ids)}")
    if selected_scenes-scenes:raise PipelineError(f"Unknown scene IDs: {sorted(selected_scenes-scenes)}")
    results=[]
    for shot in manifest["shots"]:
        sid=shot["shot_id"]
        if selected and sid not in selected:continue
        if selected_scenes and shot.get("scene_id") not in selected_scenes:continue
        prior=state["shots"].get(sid,{})
        if prior.get("status")=="RUNNING":
            if prior.get("host")==socket.gethostname() and _pid_alive(prior.get("pid",-1)):raise PipelineError(f"Shot {sid} appears to be running in process {prior['pid']}; refusing concurrent render")
            interrupted_at=_now_iso();prior.setdefault("attempt_history",[]).append({"attempt":prior.get("attempt_count"),"status":"INTERRUPTED","started_at":prior.get("started_at"),"finished_at":interrupted_at,"pid":prior.get("pid"),"renderer":prior.get("renderer"),"render_command":prior.get("render_command"),"fingerprint":prior.get("fingerprint"),"output_path":prior.get("output_path"),"log_path":prior.get("log_path"),"error":"Renderer process was no longer running when resume started"});prior["status"]="INTERRUPTED";prior["interrupted_at"]=interrupted_at;state["shots"][sid]=prior;_atomic_json(statefile,state)
        try:fp=_fingerprint(shot,cfg,project_root);dep_error=None
        except Exception as exc:fp={"sha256":"","renderer_version":"unknown","dependencies":[]};dep_error=str(exc)
        out=project_root/shot["output"];st=out.stat() if out.is_file() else None
        if dep_error:
            item={**prior,"shot_id":sid,"scene_id":shot.get("scene_id"),"renderer":shot.get("renderer"),"status":"FAILED","error":dep_error,"finished_at":_now_iso()};state["shots"][sid]=item;shot["render_status"]="FAILED";results.append({"shot_id":sid,"status":"FAILED","error":dep_error});_atomic_json(statefile,state);manifest_path(project_root).write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+"\n",encoding="utf-8");continue
        if retry_failed and not force and prior.get("status") not in {"FAILED","INTERRUPTED"}:continue
        same_fp=prior.get("fingerprint")==fp["sha256"]
        same_output=bool(st and st.st_size==prior.get("output_bytes") and st.st_mtime_ns==prior.get("output_mtime_ns"))
        if not force and prior.get("status")=="COMPLETED" and same_fp and same_output:
            from tools.validation.render_output import probe_output
            check=probe_output(out,cfg,shot)
            if check.get("valid"):
                results.append({"shot_id":sid,"status":"SKIPPED","reason":"unchanged dependencies and verified output"});continue
            prior["status"]="DIRTY";prior["dirty_reason"]="output failed probe: "+str(check.get("reason") or check.get("errors"))
        elif prior.get("fingerprint") and not same_fp:prior["status"]="DIRTY";prior["dirty_reason"]="render settings or dependency fingerprint changed"
        attempts=int(prior.get("attempt_count",0))+1;started=_now_iso()
        current={"status":"RUNNING","shot_id":sid,"scene_id":shot.get("scene_id"),"renderer":shot["renderer"],"render_command":None,"started_at":started,"finished_at":None,"pid":os.getpid(),"host":socket.gethostname(),"attempt_count":attempts,"exit_code":None,"output_path":shot["output"],"fingerprint":fp["sha256"],"fingerprint_detail":fp,"output_validation":None,"log_path":str(project_root/".pipeline"/f"{sid}.log"),"error":None,"attempt_history":list(prior.get("attempt_history",[]))}
        state["shots"][sid]=current;shot["render_status"]="RUNNING";_atomic_json(statefile,state);manifest_path(project_root).write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
        try:
            run=_run_shot(project_root,cfg,shot)
            from tools.validation.render_output import probe_output
            validation=probe_output(out,cfg,shot)
            if not validation.get("valid"):raise PipelineError("Output validation failed: "+str(validation.get("reason") or validation.get("errors")))
            st=out.stat();current.update(status="COMPLETED",finished_at=_now_iso(),exit_code=run.get("exit_code",0),render_command=run.get("command"),renderer_version=run.get("version",fp.get("renderer_version")),output_bytes=st.st_size,output_mtime_ns=st.st_mtime_ns,output_validation=validation,error=None)
            shot["render_status"]="COMPLETED";result={"shot_id":sid,"status":"COMPLETED","output_validation":validation}
        except Exception as exc:
            current.update(status="FAILED",finished_at=_now_iso(),exit_code=getattr(exc,"returncode",None),error=str(exc));shot["render_status"]="FAILED";result={"shot_id":sid,"status":"FAILED","error":str(exc)}
        current.setdefault("attempt_history",[]).append({"attempt":attempts,"status":current["status"],"started_at":started,"finished_at":current.get("finished_at"),"renderer":shot["renderer"],"render_command":current.get("render_command"),"exit_code":current.get("exit_code"),"fingerprint":fp["sha256"],"output_path":shot["output"],"output_validation":current.get("output_validation"),"log_path":current.get("log_path"),"error":current.get("error")})
        state["shots"][sid]=current;results.append(result);_atomic_json(statefile,state);manifest_path(project_root).write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
    return {"results":results,"state":state}

def project_status(project_root: Path) -> dict:
    cfg=project_config(project_root); manifest=read_manifest(project_root)
    statefile=project_root/".pipeline/state.json"
    try: state=json.loads(statefile.read_text(encoding="utf-8")) if statefile.is_file() else {"shots":{}}
    except (OSError,json.JSONDecodeError,UnicodeDecodeError): state={"shots":{}}
    if not isinstance(state,dict) or not isinstance(state.get("shots"),dict): state={"shots":{}}
    statuses={}
    for shot in manifest.get("shots",[]):
        saved=state.get("shots",{}).get(shot.get("shot_id"),{})
        statuses[shot.get("shot_id")]=saved.get("status",shot.get("render_status","PENDING"))
    return {"project":cfg.get("project_name"),"root":str(project_root),"duration_seconds":cfg.get("duration_seconds"),"resolution":f"{cfg.get('width')}x{cfg.get('height')}@{cfg.get('fps')}","shot_count":len(manifest.get("shots",[])),"shots":statuses}

def dirty_shot_report(project_root: Path) -> list[dict]:
    cfg=project_config(project_root); manifest=read_manifest(project_root)
    statefile=project_root/".pipeline/state.json"
    try: state=_normalize_state(json.loads(statefile.read_text(encoding="utf-8"))) if statefile.is_file() else _state_template()
    except Exception: state=_state_template()
    report=[]
    for shot in manifest.get("shots",[]):
        entry=state.get("shots",{}).get(shot["shot_id"],{}); reason=None
        try: fp=_fingerprint(shot,cfg,project_root)
        except Exception as exc: fp={"sha256":"","dependencies":[]}; reason=str(exc)
        out=project_root/shot.get("output","")
        if not reason and not out.is_file(): reason="render output missing"
        if not reason and entry.get("status")!="COMPLETED": reason=f"checkpoint state is {entry.get('status','PENDING')}"
        if not reason and entry.get("fingerprint")!=fp.get("sha256"): reason="render/dependency fingerprint changed"
        if not reason:
            st=out.stat()
            if st.st_size!=entry.get("output_bytes") or st.st_mtime_ns!=entry.get("output_mtime_ns"): reason="render output changed since completion"
        if not reason:
            from tools.validation.render_output import probe_output
            valid=probe_output(out,cfg,shot)
            if not valid.get("valid"): reason="output probe failed: "+str(valid.get("reason") or valid.get("errors"))
        report.append({"shot_id":shot["shot_id"],"scene_id":shot.get("scene_id"),"status":"DIRTY" if reason else "CLEAN","reason":reason,"fingerprint":fp.get("sha256"),"dependencies":fp.get("dependencies",[])})
    return report

def project_fingerprints(manifest:dict,config:dict,project_root:Path)->dict:
    from tools.pipeline.fingerprints import project_fingerprints as calculate
    return calculate(manifest,config,project_root)
