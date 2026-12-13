"""Per-shot Blender background adapter; output is subsequently ffprobe-validated."""
from __future__ import annotations
import json, os, shutil, subprocess
from pathlib import Path
from tools.pipeline.core import PipelineError, REPO_ROOT

def executable(cfg:dict):
    requested=cfg.get('render',{}).get('blender_executable') or os.environ.get('BLENDER_EXE') or 'blender'
    return shutil.which(requested) or (requested if Path(requested).is_file() else None)

def version(exe:str)->str:
    # Never fail a successful render over a version-probe hiccup.
    try:
        p=subprocess.run([exe,'--version'],capture_output=True,text=True,timeout=20)
    except Exception:
        return 'Blender version unknown'
    if p.returncode: return 'Blender version unknown'
    return (p.stdout or p.stderr).splitlines()[0] if (p.stdout or p.stderr) else 'Blender version unknown'

def render(project_root:Path,cfg:dict,shot:dict,output:Path,log_path:Path)->dict:
    exe=executable(cfg)
    if not exe: raise PipelineError("Blender executable not found; install Blender and set PATH or project.json render.blender_executable")
    source=Path(shot.get('source') or '')
    if not source.is_absolute(): source=project_root/source
    if not source.is_file(): raise PipelineError(f"Blender source file missing: {source}")
    if shot.get('command'):
        substitutions={'project_root':str(project_root.resolve()),'shot_id':shot['shot_id'],'source':str(source.resolve()),'output':str(output.resolve()),'width':cfg['width'],'height':cfg['height'],'fps':cfg['fps'],'start_frame':shot['start_frame'],'end_frame':shot['end_frame'],'duration_frames':shot['end_frame']-shot['start_frame'],'preview_percent':50 if cfg.get('quality_preset')=='preview' else 100}
        cmd=[str(x).format(**substitutions) for x in shot['command']]
    else:
        source_type='blend' if source.suffix.lower()=='.blend' else 'python' if source.suffix.lower()=='.py' else None
        if not source_type: raise PipelineError("Blender source must be a .blend file or an authored Blender Python scene generator")
        runner=REPO_ROOT/'tools/blender/runner.py'
        cmd=[exe,'--background']
        if source_type=='blend': cmd.append(str(source.resolve()))
        cmd += ['--python',str(runner),'--','--source-type',source_type,'--source',str(source.resolve()),'--output',str(output.resolve()),'--width',str(cfg['width']),'--height',str(cfg['height']),'--fps',str(cfg['fps']),'--start-frame',str(shot['start_frame']),'--end-frame',str(shot['end_frame']),'--preview-percent',str(50 if cfg.get('quality_preset')=='preview' else 100),'--engine',str(shot.get('renderer_config',{}).get('engine','keep')),'--device',str(shot.get('renderer_config',{}).get('device',cfg.get('render',{}).get('blender_device','auto')))]
    output.parent.mkdir(parents=True,exist_ok=True); log_path.parent.mkdir(parents=True,exist_ok=True)
    timeout=shot.get('renderer_config',{}).get('timeout_seconds') or cfg.get('render',{}).get('shot_timeout_seconds',1800)
    try:p=subprocess.run(cmd,cwd=str(project_root),capture_output=True,text=True,timeout=timeout)
    except subprocess.TimeoutExpired as exc:
        log_path.write_text((exc.stdout or '')+'\nRENDER_TIMEOUT\n'+(exc.stderr or ''),encoding='utf-8',errors='replace'); raise PipelineError(f"Blender shot timed out after {timeout}s: {shot['shot_id']}")
    text=(p.stdout or '')+'\n'+(p.stderr or ''); log_path.write_text(text,encoding='utf-8',errors='replace')
    if p.returncode: raise PipelineError(f"Blender exited {p.returncode}; see {log_path}")
    if not output.is_file(): raise PipelineError(f"Blender exited 0 but did not create {output}")
    return {'command':cmd,'exit_code':p.returncode,'version':version(exe),'log':str(log_path)}
