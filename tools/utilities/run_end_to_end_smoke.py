"""Run a tiny Remotion -> FFmpeg audio/SRT assembly -> ffprobe QC integration test."""
import argparse, json, math, shutil, struct, subprocess, sys, tempfile, wave
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]; sys.path.insert(0,str(ROOT))
from tools.pipeline.core import make_project, build_plan, render_project, project_status, PipelineError
from tools.pipeline.approval import approve_manifest
from tools.rendering.assemble_video import assemble
from tools.validation.validate_final_video import validate_project

def guess_ffprobe():
    found=shutil.which('ffprobe')
    if found:return found
    candidates=[ROOT/'remotion/node_modules/@remotion/compositor-linux-x64-gnu/ffprobe',ROOT/'remotion/node_modules/@remotion/compositor-win32-x64-msvc/ffprobe.exe',ROOT/'remotion/node_modules/@remotion/compositor-darwin-arm64/ffprobe']
    return str(next((p for p in candidates if p.is_file()),'ffprobe'))

def main():
    p=argparse.ArgumentParser(description=__doc__); p.add_argument('--ffmpeg',default=shutil.which('ffmpeg')); p.add_argument('--ffprobe',default=guess_ffprobe()); a=p.parse_args()
    if not a.ffmpeg:
        try:
            import imageio_ffmpeg; a.ffmpeg=imageio_ffmpeg.get_ffmpeg_exe()
        except Exception: print('BLOCKED: install full FFmpeg and put ffmpeg on PATH (or pass --ffmpeg)',file=sys.stderr); return 2
    if not (ROOT/'remotion/node_modules/@remotion/renderer').is_dir(): print('BLOCKED: run npm ci in remotion/',file=sys.stderr); return 2
    with tempfile.TemporaryDirectory(prefix='animation-pipeline-smoke-') as td:
        project=Path(td)/'smoke'; make_project(project,'Pipeline Smoke','preview_540p',{'duration_seconds':2,'width':270,'height':480,'fps':24},project_type='integration_test')
        script=project/'02_SCRIPT/smoke.txt'; script.write_text('The picture starts to move. Sound and captions join the frame.',encoding='utf-8')
        build_plan(project,script,'remotion')
        cfg=json.loads((project/'project.json').read_text()); cfg['audio']['enabled']=True; cfg['subtitles']={'enabled':True,'format':'srt','file':'07_AUDIO/captions.srt','burn_in':False}; (project/'project.json').write_text(json.dumps(cfg,indent=2)+'\n')
        audio=project/'07_AUDIO/tone.wav'; audio.parent.mkdir(parents=True,exist_ok=True); rate=48000; count=rate*2
        with wave.open(str(audio),'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); w.writeframes(b''.join(struct.pack('<h',int(5000*math.sin(2*math.pi*440*i/rate))) for i in range(count)))
        sub=project/'07_AUDIO/captions.srt'; sub.write_text('1\n00:00:00,000 --> 00:00:01,000\nThe picture starts to move.\n\n2\n00:00:01,000 --> 00:00:02,000\nSound and captions join the frame.\n',encoding='utf-8')
        m=json.loads((project/'production_manifest.json').read_text()); m['audio_tracks']=[{'path':'07_AUDIO/tone.wav','kind':'music','gain_db':-12,'start_seconds':0,'normalization':{'target_lufs':-16,'target_true_peak':-1}}]; m['subtitles']={'enabled':True,'format':'srt','file':'07_AUDIO/captions.srt','burn_in':False}; (project/'production_manifest.json').write_text(json.dumps(m,indent=2)+'\n')
        approve_manifest(project,'smoke-test')
        render=render_project(project)
        if any(x['status']!='COMPLETED' for x in render['results']): print(json.dumps(render['results'],indent=2)); return 1
        final=assemble(project,a.ffmpeg)
        qc=validate_project(project,a.ffprobe,a.ffmpeg)
        print(json.dumps({'render_shots':render['results'],'final_file_size':final.stat().st_size,'qc_passed':qc['passed'],'qc_checks':qc['checks'],'human_review_required':qc['human_review_required']},indent=2))
        return 0 if qc['passed'] else 1
if __name__=='__main__': raise SystemExit(main())
