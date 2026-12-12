"""Runs inside Blender via --python. Supports a .blend or a user-authored bpy Python generator."""
import argparse, json, runpy, sys
from pathlib import Path
import bpy

def get_args():
    values=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    p=argparse.ArgumentParser()
    p.add_argument('--source-type',choices=['blend','python'],required=True); p.add_argument('--source',required=True); p.add_argument('--output',required=True)
    p.add_argument('--width',type=int,required=True); p.add_argument('--height',type=int,required=True); p.add_argument('--fps',type=float,required=True)
    p.add_argument('--start-frame',type=int,required=True); p.add_argument('--end-frame',type=int,required=True,help='exclusive, zero based')
    p.add_argument('--preview-percent',type=int,default=100); p.add_argument('--engine',choices=['keep','eevee','cycles'],default='keep'); p.add_argument('--device',choices=['auto','cpu','gpu'],default='auto')
    return p.parse_args(values)

a=get_args(); source=Path(a.source).resolve(); output=Path(a.output).resolve()
if not source.is_file(): raise FileNotFoundError(f'Blender source not found: {source}')
if a.source_type=='blend': bpy.ops.wm.open_mainfile(filepath=str(source))
else:
    # The user's generator is an authored, trusted project script; it runs in Blender's Python with bpy available.
    saved_argv=sys.argv[:]
    try: sys.argv=[str(source)]; runpy.run_path(str(source),run_name='__main__')
    finally: sys.argv=saved_argv
scene=bpy.context.scene
if a.engine=='eevee':
    try: scene.render.engine='BLENDER_EEVEE_NEXT'
    except TypeError: scene.render.engine='BLENDER_EEVEE'
elif a.engine=='cycles': scene.render.engine='CYCLES'
if scene.render.engine=='CYCLES':
    scene.cycles.device='CPU' if a.device=='cpu' else 'GPU'
    if a.device in {'auto','gpu'}:
        try:
            prefs=bpy.context.preferences.addons['cycles'].preferences; prefs.get_devices()
            devices=[d for d in prefs.devices if d.type!='CPU']
            if not devices:
                if a.device=='gpu': raise RuntimeError('GPU requested but Blender reports no non-CPU Cycles device')
                scene.cycles.device='CPU'
            else:
                for d in devices:d.use=True
        except Exception:
            if a.device=='gpu': raise
            scene.cycles.device='CPU'
scene.render.resolution_x=a.width; scene.render.resolution_y=a.height; scene.render.resolution_percentage=max(1,min(100,a.preview_percent))
scene.render.fps=int(round(a.fps)); scene.render.fps_base=scene.render.fps/a.fps
scene.frame_start=a.start_frame+1; scene.frame_end=a.end_frame
scene.render.image_settings.file_format='FFMPEG'; scene.render.ffmpeg.format='MPEG4'; scene.render.ffmpeg.codec='H264'; scene.render.ffmpeg.constant_rate_factor='MEDIUM'; scene.render.ffmpeg.ffmpeg_preset='REALTIME'
scene.render.filepath=str(output); output.parent.mkdir(parents=True,exist_ok=True)
bpy.ops.render.render(animation=True)
print(json.dumps({'status':'RENDER_RETURNED','output':str(output),'blender_version':bpy.app.version_string,'engine':scene.render.engine,'device':getattr(getattr(scene,'cycles',None),'device','not-cycles'),'frames':[scene.frame_start,scene.frame_end]}))
