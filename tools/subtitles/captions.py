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
