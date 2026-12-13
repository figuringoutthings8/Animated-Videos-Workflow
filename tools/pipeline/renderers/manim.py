"""Manim Community CLI shot adapter. Resolution is passed as width,height and explicitly overrides quality presets."""
from __future__ import annotations
import os, shutil, subprocess
from pathlib import Path
from tools.pipeline.core import PipelineError

def executable(cfg:dict):
    requested=cfg.get('render',{}).get('manim_executable') or os.environ.get('MANIM_EXE') or 'manim'
    return shutil.which(requested) or (requested if Path(requested).is_file() else None)

def version(exe:str)->str:
    # Never fail a successful render over a version-probe hiccup.
    try:
        p=subprocess.run([exe,'--version'],capture_output=True,text=True,timeout=20)
    except Exception:
        return 'Manim version unknown'
    if p.returncode: return 'Manim version unknown'
    return (p.stdout or p.stderr).strip().splitlines()[0] if (p.stdout or p.stderr) else 'Manim version unknown'

def render(project_root:Path,cfg:dict,shot:dict,output:Path,log_path:Path)->dict:
    exe=executable(cfg)
    if not exe: raise PipelineError("Manim Community executable not found; install Manim CE and set PATH or project.json render.manim_executable")
    source=Path(shot.get('source') or '')
    if not source.is_absolute(): source=project_root/source
    if not source.is_file() or source.suffix.lower()!='.py': raise PipelineError(f"Manim source must be an existing Python scene file: {source}")
    klass=shot.get('scene_class') or shot.get('renderer_config',{}).get('scene_class')
    if not klass: raise PipelineError(f"{shot['shot_id']} needs renderer_config.scene_class")
    work=project_root/'.pipeline'/'manim'/shot['shot_id']; work.mkdir(parents=True,exist_ok=True)
    quality='l' if cfg.get('quality_preset')=='preview' else 'h'
    if shot.get('command'):
        substitutions={'project_root':str(project_root.resolve()),'shot_id':shot['shot_id'],'source':str(source.resolve()),'output':str(output.resolve()),'width':cfg['width'],'height':cfg['height'],'fps':cfg['fps'],'start_frame':shot['start_frame'],'end_frame':shot['end_frame'],'duration_frames':shot['end_frame']-shot['start_frame']}
        cmd=[str(x).format(**substitutions) for x in shot['command']]
    else:
        cmd=[exe,'render','--format','mp4','--fps',str(cfg['fps']),'-r',f"{cfg['width']},{cfg['height']}",'-q',quality,'--media_dir',str(work),'--output_file',shot['shot_id'],str(source.resolve()),str(klass)]
    log_path.parent.mkdir(parents=True,exist_ok=True)
    timeout=shot.get('renderer_config',{}).get('timeout_seconds') or cfg.get('render',{}).get('shot_timeout_seconds',1800)
    try:p=subprocess.run(cmd,cwd=str(project_root),capture_output=True,text=True,timeout=timeout)
    except subprocess.TimeoutExpired as exc:
        log_path.write_text((exc.stdout or '')+'\nRENDER_TIMEOUT\n'+(exc.stderr or ''),encoding='utf-8',errors='replace'); raise PipelineError(f"Manim shot timed out after {timeout}s: {shot['shot_id']}")
    text=(p.stdout or '')+'\n'+(p.stderr or ''); log_path.write_text(text,encoding='utf-8',errors='replace')
    if p.returncode: raise PipelineError(f"Manim exited {p.returncode}; see {log_path}")
    candidates=[x for x in work.rglob('*.mp4') if x.is_file() and (x.stem==shot['shot_id'] or shot['shot_id'] in x.stem)]
    if not candidates: candidates=[x for x in work.rglob('*.mp4') if x.is_file()]
    if len(candidates)!=1: raise PipelineError(f"Expected one Manim output for {shot['shot_id']}; found {[str(x) for x in candidates]}")
    output.parent.mkdir(parents=True,exist_ok=True); shutil.copy2(candidates[0],output)
    return {'command':cmd,'exit_code':p.returncode,'version':version(exe),'source_output':str(candidates[0]),'log':str(log_path)}
