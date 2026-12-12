"""FFmpeg loudness/peak measurement and silence detection. No audio is rewritten."""
import argparse,json,re,shutil,subprocess,sys
from pathlib import Path

def analyze(path:Path,ffmpeg='ffmpeg',target_i=-16.0,target_tp=-1.0,silence_db=-45.0,silence_min=.25):
    if not path.is_file():raise FileNotFoundError(path)
    if not shutil.which(ffmpeg):raise RuntimeError(f"FFmpeg not found: {ffmpeg}")
    filt=f"loudnorm=I={target_i}:TP={target_tp}:LRA=11:print_format=json,silencedetect=noise={silence_db}dB:d={silence_min}"
    cmd=[ffmpeg,'-hide_banner','-nostats','-i',str(path),'-af',filt,'-f','null','-']
    p=subprocess.run(cmd,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
    matches=re.findall(r'\{\s*"input_i".*?\}',p.stderr,re.S)
    if not matches:raise RuntimeError("FFmpeg did not return loudnorm measurements: "+p.stderr[-1000:])
    data=json.loads(matches[-1]);peak=float(data.get('input_tp',0));integrated=float(data.get('input_i',-99))
    starts=[float(x) for x in re.findall(r'silence_start:\s*([0-9.]+)',p.stderr)]
    ends=[float(x) for x in re.findall(r'silence_end:\s*([0-9.]+)',p.stderr)]
    silences=[]
    for i,start in enumerate(starts):silences.append({'start_seconds':start,'end_seconds':ends[i] if i<len(ends) else None})
    return {'file':str(path),'integrated_lufs':integrated,'true_peak_dbtp':peak,'target_lufs':target_i,'target_true_peak_dbtp':target_tp,'clipping_risk':peak>=0,'target_exceeded':peak>target_tp,'silence_intervals':silences,'silence_threshold_db':silence_db,'ffmpeg_returncode':p.returncode,'note':'Measurement only; do not automatically trim/speed-stretch dialogue. Listen and approve changes.'}

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('audio',type=Path);p.add_argument('--ffmpeg',default='ffmpeg');p.add_argument('--target-lufs',type=float,default=-16);p.add_argument('--target-true-peak',type=float,default=-1);p.add_argument('--silence-db',type=float,default=-45);p.add_argument('--silence-min',type=float,default=.25);a=p.parse_args()
    try:r=analyze(a.audio,a.ffmpeg,a.target_lufs,a.target_true_peak,a.silence_db,a.silence_min);print(json.dumps(r,indent=2));return 1 if r['clipping_risk'] else 0
    except Exception as e:print(f"Audio analysis failed: {e}",file=sys.stderr);return 2
if __name__=='__main__':raise SystemExit(main())
