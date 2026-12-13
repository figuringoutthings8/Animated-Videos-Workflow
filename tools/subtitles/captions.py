"""Transcript phrase captions and SRT/VTT helpers; timings are estimates, not ASR/forced alignment."""
from __future__ import annotations
import re
from pathlib import Path

def phrase_units(text:str,max_words:int=7)->list[str]:
    words=re.findall(r"\S+",text.strip());groups=[];current=[]
    for word in words:
        current.append(word)
        if len(current)>=max_words or re.search(r"[.!?;:]$",word):groups.append(' '.join(current));current=[]
    if current:groups.append(' '.join(current))
    return groups

def estimate_caption_cues(transcript:str,audio_duration:float,max_words:int=7)->list[dict]:
    if audio_duration<=0:raise ValueError('audio_duration must be positive')
    phrases=phrase_units(transcript,max_words)
    if not phrases:return []
    weights=[max(1,len(re.findall(r"\S+",p))) for p in phrases];total=sum(weights);cursor=0.0;cues=[]
    for i,(phrase,w) in enumerate(zip(phrases,weights),1):
        start=cursor;end=audio_duration if i==len(phrases) else cursor+audio_duration*w/total
        cues.append({'index':i,'start':start,'end':end,'text':phrase});cursor=end
    return cues

def read_cues(path:Path)->list[dict]:
    """Parse an SRT/VTT file into [{'start','end','text'}] seconds. Empty list on no cues."""
    text=path.read_text(encoding='utf-8-sig')
    pat=re.compile(r'(?m)^(\d{2}):(\d{2}):(\d{2})[,.](\d{3})\s*-->\s*(\d{2}):(\d{2}):(\d{2})[,.](\d{3})\s*$')
    def secs(h,m,s,ms):return ((int(h)*60+int(m))*60+int(s))+int(ms)/1000
    cues=[];lines=text.splitlines()
    for i,line in enumerate(lines):
        m=pat.match(line.strip())
        if not m:continue
        start=secs(*m.groups()[:4]);end=secs(*m.groups()[4:])
        body=[]
        for j in range(i+1,len(lines)):
            if not lines[j].strip():break
            if pat.match(lines[j].strip()):break
            body.append(lines[j].strip())
        cues.append({'start':start,'end':end,'text':' '.join(body)})
    return cues

def stamp_srt(seconds:float)->str:
    ms=round(seconds*1000);h,rem=divmod(ms,3600000);m,rem=divmod(rem,60000);s,ms=divmod(rem,1000)
    return f'{h:02}:{m:02}:{s:02},{ms:03}'
def stamp_vtt(seconds:float)->str:return stamp_srt(seconds).replace(',','.')

def write_captions(cues:list[dict],path:Path,fmt:str='srt')->Path:
    fmt=fmt.lower();path.parent.mkdir(parents=True,exist_ok=True)
    if fmt not in {'srt','vtt'}:raise ValueError('format must be srt or vtt')
    lines=['WEBVTT',''] if fmt=='vtt' else []
    for i,c in enumerate(cues,1):
        lines.append(str(i)) if fmt=='srt' else None
        stamp=stamp_srt if fmt=='srt' else stamp_vtt
        lines.extend([f"{stamp(c['start'])} --> {stamp(c['end'])}",c['text'],''])
    path.write_text('\n'.join(lines).rstrip()+'\n',encoding='utf-8')
    return path
