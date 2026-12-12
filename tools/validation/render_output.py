"""Probe rendered shot outputs; never equate process exit code with a valid render."""
from __future__ import annotations
import json, os, shutil, subprocess
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
def find_ffprobe(explicit: str|None=None) -> str|None:
    candidate=explicit or os.environ.get("ANIM_FFPROBE") or shutil.which("ffprobe")
    if candidate and (Path(candidate).is_file() or shutil.which(candidate)): return str(candidate)
    platform_dirs=["compositor-linux-x64-gnu","compositor-linux-arm64-gnu","compositor-win32-x64-msvc","compositor-darwin-arm64","compositor-darwin-x64"]
    for dirname in platform_dirs:
        path=ROOT/"remotion/node_modules/@remotion"/dirname/("ffprobe.exe" if "win32" in dirname else "ffprobe")
        if path.is_file(): return str(path)
    return None

def probe_output(path: Path, config: dict, shot: dict, ffprobe: str|None=None) -> dict:
    if not path.is_file(): return {"valid":False,"reason":"file missing","path":str(path)}
    size=path.stat().st_size
    if size<128:return {"valid":False,"reason":f"file too small ({size} bytes)","path":str(path)}
    exe=find_ffprobe(ffprobe)
    if not exe:return {"valid":False,"reason":"ffprobe unavailable; cannot verify a rendered clip","path":str(path)}
    p=subprocess.run([exe,"-v","error","-show_streams","-show_format","-of","json",str(path)],capture_output=True,text=True,timeout=45)
    if p.returncode:return {"valid":False,"reason":"ffprobe rejected output: "+p.stderr[-500:],"path":str(path)}
    try:data=json.loads(p.stdout)
    except json.JSONDecodeError as exc:return {"valid":False,"reason":f"invalid ffprobe JSON: {exc}","path":str(path)}
    video=next((s for s in data.get("streams",[]) if s.get("codec_type")=="video"),None)
    if not video:return {"valid":False,"reason":"no video stream","path":str(path)}
    expected_frames=int(shot["end_frame"]-shot["start_frame"]); fps=float(config["fps"]); duration=expected_frames/fps
    actual_duration=float(video.get("duration",data.get("format",{}).get("duration",0)) or 0)
    actual_frames=int(video["nb_frames"]) if str(video.get("nb_frames","")).isdigit() else None
    expected_canvas=shot.get("renderer") not in {"manual","external_video"}
    errors=[]
    if expected_canvas and abs(actual_duration-duration)>max(1.5/fps,.06): errors.append(f"clip duration {actual_duration:.3f}s; expected {duration:.3f}s")
    if expected_canvas and actual_frames is not None and abs(actual_frames-expected_frames)>1: errors.append(f"frame count {actual_frames}; expected {expected_frames}")
    width=int(video.get("width",0)); height=int(video.get("height",0))
    if width<1 or height<1: errors.append("invalid dimensions")
    if expected_canvas and (width!=int(config["width"]) or height!=int(config["height"])): errors.append(f"canvas {width}x{height}; expected {config['width']}x{config['height']}")
    def parse_rate(rate):
        try:a,b=rate.split("/");return float(a)/float(b)
        except Exception:return 0.0
    actual_fps=parse_rate(video.get("avg_frame_rate","0/1"))
    if expected_canvas and abs(actual_fps-fps)>.01:errors.append(f"fps {actual_fps}; expected {fps}")
    return {"valid":not errors,"path":str(path),"size_bytes":size,"duration_seconds":actual_duration,"frame_count":actual_frames,"width":width,"height":height,"fps":actual_fps,"video_codec":video.get("codec_name"),"errors":errors,"ffprobe":exe}
