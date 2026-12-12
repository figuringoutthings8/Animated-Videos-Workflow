"""Optional provider boundaries for TTS and transcription; no network/paid provider is bundled."""
from __future__ import annotations
from dataclasses import dataclass
from importlib.metadata import entry_points

class TTSProvider:
    provider_id=''
    def synthesize(self,segments:list[dict],output_dir,options:dict)->list[dict]:raise NotImplementedError

class TranscriptionProvider:
    provider_id=''
    def transcribe(self,audio_path,options:dict)->dict:raise NotImplementedError

@dataclass
class ImportedRecording:
    provider_id:str='imported_recording'
    def accept(self,path,transcript_path=None):
        from pathlib import Path
        p=Path(path)
        if not p.is_file():raise FileNotFoundError(p)
        return {'audio_path':str(p),'transcript_path':str(transcript_path) if transcript_path else None,'timing_source':'imported recording; verify actual duration'}

def _load(group:str,provider_id:str):
    eps=entry_points(); found=eps.select(group=group,name=provider_id) if hasattr(eps,'select') else [e for e in eps.get(group,[]) if e.name==provider_id]
    for ep in found:
        instance=ep.load()()
        if provider_id!=getattr(instance,'provider_id',provider_id):raise ValueError('Provider ID mismatch')
        return instance
    names=[e.name for e in (eps.select(group=group) if hasattr(eps,'select') else eps.get(group,[]))]
    raise LookupError(f"No provider {provider_id!r} installed for {group}; available providers: {', '.join(names) or '(none)'}. Supply recorded narration or transcript instead.")

def get_tts_provider(provider_id:str):return _load('animated_videos.tts_providers',provider_id)
def get_transcription_provider(provider_id:str):return _load('animated_videos.transcription_providers',provider_id)
