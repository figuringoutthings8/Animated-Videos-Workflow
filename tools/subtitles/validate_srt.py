"""Validate SRT or WebVTT syntax, ordering and project-duration bounds."""
import argparse,json,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]))
from tools.validation.validate_final_video import validate_caption_file

def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('file',type=Path);p.add_argument('--duration',type=float,required=True);p.add_argument('--format',choices=['srt','vtt'],default=None);a=p.parse_args()
 fmt=a.format or a.file.suffix.lstrip('.').lower();issues=validate_caption_file(a.file,fmt,a.duration)
 print(json.dumps({'valid':not issues,'format':fmt,'file':str(a.file),'issues':issues},indent=2));return 0 if not issues else 2
if __name__=='__main__':raise SystemExit(main())
