"""Blender background render adapter. Usage: blender -b scene.blend --python tools/blender/render_shot.py -- --output shot.mp4 --width 1080 --height 1920 --fps 30 --start-frame 0 --end-frame 90 --preview-percent 50"""
import argparse, json, sys
from pathlib import Path
import bpy

def args_after_double_dash():
    values=sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
    p=argparse.ArgumentParser()
    p.add_argument("--output",required=True); p.add_argument("--width",type=int,required=True); p.add_argument("--height",type=int,required=True); p.add_argument("--fps",type=float,required=True); p.add_argument("--start-frame",type=int,default=0); p.add_argument("--end-frame",type=int,required=True,help="Exclusive end frame, zero-based")
    p.add_argument("--preview-percent",type=int,default=100); p.add_argument("--engine",choices=["keep","eevee","cycles"],default="keep")
    return p.parse_args(values)

a=args_after_double_dash(); scene=bpy.context.scene
scene.render.resolution_x=a.width; scene.render.resolution_y=a.height; scene.render.resolution_percentage=max(1,min(100,a.preview_percent)); scene.render.fps=int(round(a.fps)); scene.render.fps_base=scene.render.fps/a.fps
scene.frame_start=a.start_frame+1; scene.frame_end=a.end_frame
scene.render.image_settings.file_format='FFMPEG'; scene.render.ffmpeg.format='MPEG4'; scene.render.ffmpeg.codec='H264'; scene.render.ffmpeg.constant_rate_factor='MEDIUM'; scene.render.ffmpeg.ffmpeg_preset='REALTIME'; scene.render.filepath=str(Path(a.output).resolve())
if a.engine=='eevee':
    try: scene.render.engine='BLENDER_EEVEE_NEXT'
    except TypeError: scene.render.engine='BLENDER_EEVEE'
elif a.engine=='cycles': scene.render.engine='CYCLES'
Path(a.output).resolve().parent.mkdir(parents=True,exist_ok=True)
bpy.ops.render.render(animation=True)
print(json.dumps({"status":"rendered","output":scene.render.filepath,"blender":bpy.app.version_string,"frames":[scene.frame_start,scene.frame_end]}))
