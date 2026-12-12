"""Real four-shot interruption, resume, dependency invalidation, composite, assembly and QC test."""
from __future__ import annotations
import argparse,json,math,os,signal,shutil,struct,subprocess,sys,tempfile,time,wave
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
from tools.pipeline.core import make_project,build_plan,render_project,PipelineError
from tools.pipeline.approval import approve_manifest
from tools.rendering.assemble_video import assemble
from tools.validation.validate_final_video import validate_project

def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--ffmpeg',default=shutil.which('ffmpeg'));p.add_argument('--ffprobe',default=None);p.add_argument('--timeout',type=int,default=120);a=p.parse_args()
 if not a.ffmpeg:
  try:import imageio_ffmpeg;a.ffmpeg=imageio_ffmpeg.get_ffmpeg_exe()
  except Exception:print('BLOCKED: install full FFmpeg or pass --ffmpeg',file=sys.stderr);return 2
 if not (ROOT/'remotion/node_modules/@remotion/renderer').is_dir():print('BLOCKED: npm ci in remotion/',file=sys.stderr);return 2
 ffprobe=a.ffprobe or str(ROOT/'remotion/node_modules/@remotion/compositor-linux-x64-gnu/ffprobe')
 with tempfile.TemporaryDirectory(prefix='real-recovery-test-') as td:
  root=Path(td)/'four-shot';make_project(root,'Recovery Integration Test','preview_540p',{'duration_seconds':16,'width':270,'height':480,'fps':24},project_type='integration_test')
  script=root/'02_SCRIPT/recovery.txt';script.write_text('Why does this pattern matter? Evidence shows the first hidden connection. A character walks through the ancient room. The final diagram connects both layers.',encoding='utf-8')
  m=build_plan(root,script,'remotion')
  if len(m['shots'])!=4:raise PipelineError(f"Expected four plan shots, received {len(m['shots'])}")
  # Last shot composites two successfully rendered Remotion sources; layers are independently fingerprinted.
  last=m['shots'][-1];last['renderer']='composite';last['recommended_renderer']='composite';last['renderer_override']='composite';last['renderer_config']={'ffmpeg':a.ffmpeg};last['layers']=[{'path':m['shots'][0]['output']},{'path':m['shots'][1]['output'],'opacity':0.48}]
  cfg=json.loads((root/'project.json').read_text());cfg['tools'].append('composite');cfg['audio']['enabled']=True;cfg['subtitles']={'enabled':True,'format':'srt','file':'07_AUDIO/captions.srt','burn_in':False};(root/'project.json').write_text(json.dumps(cfg,indent=2)+'\n')
  m['audio_tracks']=[{'path':'07_AUDIO/recovery_tone.wav','kind':'music','gain_db':-14,'start_seconds':0}];m['subtitles']={'enabled':True,'format':'srt','file':'07_AUDIO/captions.srt','burn_in':False};(root/'production_manifest.json').write_text(json.dumps(m,indent=2)+'\n')
  audio=root/'07_AUDIO/recovery_tone.wav';audio.parent.mkdir(parents=True,exist_ok=True);rate=48000;count=rate*16
  with wave.open(str(audio),'wb') as w:
   w.setnchannels(1);w.setsampwidth(2);w.setframerate(rate);w.writeframes(b''.join(struct.pack('<h',int(3000*math.sin(2*math.pi*330*i/rate))) for i in range(count)))
  (root/'07_AUDIO/captions.srt').write_text('1\n00:00:00,000 --> 00:00:04,000\nWhy does this pattern matter?\n\n2\n00:00:04,000 --> 00:00:08,000\nEvidence reveals a connection.\n\n3\n00:00:08,000 --> 00:00:12,000\nA character enters the room.\n\n4\n00:00:12,000 --> 00:00:16,000\nThe diagram connects the layers.\n',encoding='utf-8')
  approve_manifest(root,'recovery-test')
  first=render_project(root,shot_ids=['S001','S002'])
  if any(x['status']!='COMPLETED' for x in first['results']):raise RuntimeError(f"Initial shots did not render: {first['results']}")
  child_log=root/'.pipeline/recovery-child.log';child_log.parent.mkdir(parents=True,exist_ok=True);fh=child_log.open('w',encoding='utf-8')
  cmd=[sys.executable,str(ROOT/'tools/pipeline/main.py'),'render','--project',str(root)]
  kwargs={'stdout':fh,'stderr':subprocess.STDOUT,'cwd':ROOT}
  if os.name=='nt':kwargs['creationflags']=getattr(subprocess,'CREATE_NEW_PROCESS_GROUP',0)
  else:kwargs['start_new_session']=True
  proc=subprocess.Popen(cmd,**kwargs);target=root/'.pipeline/state.json';interrupted=False;deadline=time.time()+a.timeout
  while time.time()<deadline:
   if target.is_file():
    try:state=json.loads(target.read_text());shots=state.get('shots',{})
    except Exception:shots={}
    if shots.get('S003',{}).get('status')=='RUNNING':
     if os.name=='nt':subprocess.run(['taskkill','/PID',str(proc.pid),'/T','/F'],capture_output=True)
     else:os.killpg(proc.pid,signal.SIGKILL)
     interrupted=True;break
   if proc.poll() is not None:break
   time.sleep(.02)
  if not interrupted:
   if proc.poll() is None:proc.kill()
   fh.close();raise RuntimeError('Could not interrupt during S003; the real recovery test did not reach its checkpoint')
  try:proc.wait(timeout=20)
  except subprocess.TimeoutExpired:proc.kill();proc.wait()
  fh.close()
  state=json.loads(target.read_text());assert state['shots']['S001']['status']=='COMPLETED' and state['shots']['S002']['status']=='COMPLETED';assert state['shots']['S003']['status']=='RUNNING'
  resumed=render_project(root)
  statuses={x['shot_id']:x['status'] for x in resumed['results']}
  recovered_state=json.loads(target.read_text());attempts=recovered_state['shots']['S003'].get('attempt_history',[])
  if not any(x.get('status')=='INTERRUPTED' for x in attempts):raise RuntimeError('The interrupted attempt was not preserved in checkpoint history')
  if statuses.get('S001')!='SKIPPED' or statuses.get('S002')!='SKIPPED' or statuses.get('S003')!='COMPLETED' or statuses.get('S004')!='COMPLETED':raise RuntimeError(f"Unexpected resume results: {statuses}")
  # Change an asset referenced by exactly S003; no unrelated shot should be invalidated.
  dependency=root/'04_ASSETS/only-shot-3.json';dependency.parent.mkdir(parents=True,exist_ok=True);dependency.write_text('{"revision":1}',encoding='utf-8')
  m=json.loads((root/'production_manifest.json').read_text());m['shots'][2]['dependencies'].append('04_ASSETS/only-shot-3.json');(root/'production_manifest.json').write_text(json.dumps(m,indent=2)+'\n');approve_manifest(root,'recovery-test-after-asset-edit')
  before={k:v['attempt_count'] for k,v in json.loads(target.read_text())['shots'].items()};dirty=render_project(root);after=json.loads(target.read_text())['shots']
  if [x for x in dirty['results'] if x['status']=='COMPLETED']!=[x for x in dirty['results'] if x['shot_id']=='S003']:raise RuntimeError(f"Dependency change rerendered unexpected shots: {dirty['results']}")
  if after['S003']['attempt_count']!=before['S003']+1 or any(after[x]['attempt_count']!=before[x] for x in ('S001','S002','S004')):raise RuntimeError('Dependency invalidation did not isolate S003')
  final=assemble(root,a.ffmpeg);qc=validate_project(root,ffprobe,a.ffmpeg)
  report={'interruption_observed':interrupted,'first_two_attempts':{x:after[x]['attempt_count'] for x in ('S001','S002')},'resume_results':statuses,'shot3_attempt_history':[{'status':x.get('status'),'attempt':x.get('attempt')} for x in attempts],'asset_change_rerendered_only':['S003'],'final_bytes':final.stat().st_size,'qc_passed':qc['passed'],'qc_checks':qc['checks'],'child_log':str(child_log),'manual_visual_review_required':True}
  print(json.dumps(report,indent=2));return 0 if qc['passed'] else 1
if __name__=='__main__':
 try:raise SystemExit(main())
 except Exception as exc:print(f"RECOVERY TEST FAILED: {exc}",file=sys.stderr);raise
