"""Full-frame FFmpeg composite adapter for pre-rendered transparent media layers."""
from __future__ import annotations
import json, shutil, subprocess
from pathlib import Path
from tools.pipeline.core import PipelineError

def resolve_path(project_root:Path,raw:str)->Path:
    p=Path(raw); return p if p.is_absolute() else project_root/p

def render(project_root:Path,cfg:dict,shot:dict,output:Path,log_path:Path,ffmpeg:str='ffmpeg')->dict:
    if not shutil.which(ffmpeg): raise PipelineError(f"FFmpeg not found for composite shot: {ffmpeg}")
    layers=shot.get('layers',[])
    if len(layers)<2: raise PipelineError("Composite shot requires a base layer and at least one overlay layer")
    cmd=[ffmpeg,'-hide_banner','-y']; paths=[]
    for layer in layers:
        raw=layer.get('path') if isinstance(layer,dict) else str(layer)
        path=resolve_path(project_root,raw)
        if not path.is_file(): raise PipelineError(f"Composite layer is missing: {path}")
        paths.append(path); cmd += ['-i',str(path)]
    fps=float(cfg['fps']); w=int(cfg['width']); h=int(cfg['height']); frames=shot['end_frame']-shot['start_frame']; duration=frames/fps
    filters=[f"[0:v]fps={fps},scale={w}:{h}:force_original_aspect_ratio=decrease,pad={w}:{h}:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1,format=rgba,trim=duration={duration:.6f},setpts=PTS-STARTPTS[base0]"]
    current='base0'
    for i,layer in enumerate(layers[1:],1):
        spec=layer if isinstance(layer,dict) else {'path':str(layer)}
        ow=int(spec.get('width',w)); oh=int(spec.get('height',h)); x=int(spec.get('x',0)); y=int(spec.get('y',0)); opacity=float(spec.get('opacity',1.0)); label=f'lay{i}'; out=f'base{i}'
        opacity=max(0,min(1,opacity))
        vf=f"[{i}:v]fps={fps},scale={ow}:{oh}:force_original_aspect_ratio=decrease,format=rgba"
        if opacity<1:vf+=f",colorchannelmixer=aa={opacity:.4f}"
        vf+=f",trim=duration={duration:.6f},setpts=PTS-STARTPTS[{label}]"
        filters.append(vf); filters.append(f"[{current}][{label}]overlay=x={x}:y={y}:eof_action=pass:shortest=1:format=auto[{out}]"); current=out
    filters.append(f"[{current}]tpad=stop_mode=clone:stop_duration={duration:.6f},trim=duration={duration:.6f},format=yuv420p[vout]")
    output.parent.mkdir(parents=True,exist_ok=True); log_path.parent.mkdir(parents=True,exist_ok=True)
    cmd += ['-filter_complex',';'.join(filters),'-map','[vout]','-an','-c:v','libx264','-preset','medium','-crf','20','-pix_fmt','yuv420p','-r',str(fps),'-t',f'{duration:.6f}']
    if output.suffix.lower() in {'.mp4','.mov'}: cmd += ['-movflags','+faststart']
    cmd += [str(output)]
    p=subprocess.run(cmd,capture_output=True,text=True)
    log_path.write_text((p.stdout or '')+'\n'+(p.stderr or ''),encoding='utf-8',errors='replace')
    if p.returncode: raise PipelineError(f"FFmpeg composite returned {p.returncode}; see {log_path}")
    return {'command':cmd,'exit_code':p.returncode,'layers':[str(x) for x in paths],'log':str(log_path)}
