"""Low-res Remotion + Manim integration smoke, with audio, SRT, FFmpeg and ffprobe."""
import argparse,json,math,shutil,struct,sys,tempfile,wave
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
from tools.pipeline.core import make_project,build_plan,render_project,PipelineError
from tools.pipeline.approval import approve_manifest
from tools.rendering.assemble_video import assemble
from tools.validation.validate_final_video import validate_project

def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--manim',default=shutil.which('manim') or str(Path.home()/'.local/bin/manim'));p.add_argument('--ffmpeg',default=shutil.which('ffmpeg'));p.add_argument('--ffprobe',default=None);a=p.parse_args()
 if not shutil.which(a.manim) and not Path(a.manim).is_file():print('BLOCKED: Manim Community CLI unavailable',file=sys.stderr);return 2
 if not a.ffmpeg:
  try:import imageio_ffmpeg;a.ffmpeg=imageio_ffmpeg.get_ffmpeg_exe()
  except Exception:print('BLOCKED: install full FFmpeg or pass --ffmpeg',file=sys.stderr);return 2
 if not (ROOT/'remotion/node_modules/@remotion/renderer').is_dir():print('BLOCKED: npm ci in remotion/',file=sys.stderr);return 2
 ffprobe=a.ffprobe or str(ROOT/'remotion/node_modules/@remotion/compositor-linux-x64-gnu/ffprobe')
 with tempfile.TemporaryDirectory(prefix='mixed-render-smoke-') as td:
  root=Path(td)/'mix';make_project(root,'Mixed Renderer Smoke','preview_540p',{'duration_seconds':127/24,'width':270,'height':480,'fps':24},project_type='integration_test')
  cfg=json.loads((root/'project.json').read_text());cfg['render']['manim_executable']=a.manim;cfg['audio']['enabled']=True;cfg['subtitles']={'enabled':True,'format':'srt','file':'07_AUDIO/captions.srt','burn_in':False};(root/'project.json').write_text(json.dumps(cfg,indent=2)+'\n')
  script=root/'02_SCRIPT/script.txt';script.write_text('Why does this matter? Triangle equation explains the key relation.',encoding='utf-8')
  m=build_plan(root,script,'auto');
  manim_shots=[s for s in m['shots'] if s['renderer']=='manim']
  if len(m['shots'])!=2 or len(manim_shots)!=1:raise PipelineError(f"Expected one Remotion and one Manim shot; got {[s['renderer'] for s in m['shots']]}")
  for shot in manim_shots:shot['source']=str((ROOT/'examples/renderer_scenes/manim_geometry.py').resolve());shot['renderer_config']['scene_class']='GeometryBeat'
  for shot in m['shots']:
   if shot['renderer']=='remotion':shot['renderer_config']['props'].update(title='Why does this matter?',body=shot['narration'])
  audio=root/'07_AUDIO/test_tone.wav';audio.parent.mkdir(parents=True,exist_ok=True);rate=48000;count=254000
  with wave.open(str(audio),'wb') as w:
   w.setnchannels(1);w.setsampwidth(2);w.setframerate(rate);w.writeframes(b''.join(struct.pack('<h',int(4500*math.sin(2*math.pi*440*i/rate))) for i in range(count)))
  (root/'07_AUDIO/captions.srt').write_text('1\n00:00:00,000 --> 00:00:02,250\nWhy does this matter?\n\n2\n00:00:02,250 --> 00:00:05,292\nTriangle equation explains the key relation.\n',encoding='utf-8')
  m['audio_tracks']=[{'path':'07_AUDIO/test_tone.wav','kind':'music','gain_db':-12,'start_seconds':0}];m['subtitles']={'enabled':True,'format':'srt','file':'07_AUDIO/captions.srt','burn_in':False};(root/'production_manifest.json').write_text(json.dumps(m,indent=2)+'\n')
  approve_manifest(root,'mixed-render-integration')
  rendered=render_project(root)
  if any(x['status']!='COMPLETED' for x in rendered['results']):print(json.dumps(rendered['results'],indent=2));return 1
  final=assemble(root,a.ffmpeg);qc=validate_project(root,ffprobe,a.ffmpeg)
  print(json.dumps({'shot_renderers':[s['renderer'] for s in m['shots']],'shot_results':rendered['results'],'final_file_bytes':final.stat().st_size,'qc_passed':qc['passed'],'checks':qc['checks']},indent=2))
  return 0 if qc['passed'] else 1
if __name__=='__main__':raise SystemExit(main())
