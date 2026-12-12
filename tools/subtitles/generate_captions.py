"""Estimate phrase-cue timestamps from a supplied transcript and known audio duration."""
import argparse,json,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]))
from tools.subtitles.captions import estimate_caption_cues,write_captions

def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('transcript',type=Path);p.add_argument('--audio-duration',type=float,required=True,help='Measured recording duration in seconds');p.add_argument('--output',type=Path,required=True);p.add_argument('--format',choices=['srt','vtt'],default='srt');p.add_argument('--max-words',type=int,default=7);a=p.parse_args()
 cues=estimate_caption_cues(a.transcript.read_text(encoding='utf-8'),a.audio_duration,a.max_words);write_captions(cues,a.output,a.format)
 print(json.dumps({'output':str(a.output),'format':a.format,'cue_count':len(cues),'timing':'estimated by text length; inspect against the recording'},indent=2));return 0
if __name__=='__main__':raise SystemExit(main())
