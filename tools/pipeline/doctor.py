"""Check project-specific renderer executables, Remotion dependencies and media utilities."""
import shutil, subprocess, sys
from pathlib import Path
from tools.pipeline.core import project_config, read_manifest, REPO_ROOT
from tools.validation.render_output import find_ffprobe

def doctor(project_root:Path)->dict:
    cfg=project_config(project_root);manifest=read_manifest(project_root)
    renderers={s.get('renderer') for s in manifest.get('shots',[])} or set(cfg.get('tools',[]));results=[]
    def add(name,ok,detail):results.append({'name':name,'available':bool(ok),'detail':detail})
    add('python',True,subprocess.run([sys.executable,'--version'],capture_output=True,text=True).stdout.strip() or 'Python available')
    if 'remotion' in renderers:
        node=shutil.which(cfg.get('render',{}).get('node_executable','node'));add('node',bool(node),node or 'Install Node.js and add it to PATH')
        pkg=REPO_ROOT/'remotion/node_modules/@remotion/renderer/package.json';add('remotion_packages',pkg.is_file(),str(pkg) if pkg.is_file() else 'Run npm ci in remotion/')
    if 'three' in renderers:
        if 'remotion' not in renderers:
            node=shutil.which(cfg.get('render',{}).get('node_executable','node'));add('node',bool(node),node or 'Install Node.js and add it to PATH')
            pkg=REPO_ROOT/'remotion/node_modules/@remotion/renderer/package.json';add('remotion_packages',pkg.is_file(),str(pkg) if pkg.is_file() else 'Run npm ci in remotion/')
        three_pkg=REPO_ROOT/'remotion/node_modules/three/package.json';three_r_pkg=REPO_ROOT/'remotion/node_modules/@remotion/three/package.json'
        add('three_packages',three_pkg.is_file() and three_r_pkg.is_file(),'Remotion 3D packages present (three + @remotion/three)' if three_pkg.is_file() and three_r_pkg.is_file() else 'Run npm ci in remotion/ to install three and @remotion/three for Blender-free 3D shots')
    if 'blender' in renderers:
        exe=cfg.get('render',{}).get('blender_executable') or shutil.which('blender');add('blender',bool(exe and (Path(exe).is_file() or shutil.which(str(exe)))),str(exe) if exe else 'Install Blender or set project.json render.blender_executable; otherwise keep 3D shots on the three renderer')
    if 'manim' in renderers:
        exe=cfg.get('render',{}).get('manim_executable') or shutil.which('manim');add('manim',bool(exe and (Path(exe).is_file() or shutil.which(str(exe)))),str(exe) if exe else 'Install Manim Community or set project.json render.manim_executable')
    ffmpeg=shutil.which(cfg.get('render',{}).get('ffmpeg_executable','ffmpeg'));add('ffmpeg',bool(ffmpeg),ffmpeg or 'Install full FFmpeg on PATH or pass --ffmpeg to assembly')
    probe=find_ffprobe(cfg.get('render',{}).get('ffprobe_executable'));add('ffprobe',bool(probe),probe or 'Install ffprobe on PATH; required to validate rendered outputs')
    return {'project':cfg['project_name'],'required_renderers':sorted(x for x in renderers if x),'ready':all(x['available'] for x in results),'checks':results}
