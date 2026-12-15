"""Assemble manifest-ordered rendered shots and optional audio/subtitles with FFmpeg."""
from __future__ import annotations
import argparse, json, shutil, subprocess, sys
from pathlib import Path
REPO=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(REPO))
from tools.pipeline.core import project_config, read_manifest, validate_config, validate_manifest, PipelineError

def _resolve(root: Path, raw: str) -> Path:
    p=Path(raw)
    return p if p.is_absolute() else root/p

_AMIX_MODERN: dict[str, bool] = {}

def _amix_has_normalize(ffmpeg: str) -> bool:
    """FFmpeg < 4.2 has no ``amix`` ``normalize`` option (the static 2018 build in this
    sandbox is one of them). Old amix always scales the sum by 1/inputs, so the mix can
    be restored exactly with an explicit ``volume=N`` afterwards."""
    if ffmpeg in _AMIX_MODERN:
        return _AMIX_MODERN[ffmpeg]
    modern = False
    try:
        proc = subprocess.run([ffmpeg, "-hide_banner", "-h", "filter=amix"], capture_output=True, text=True, timeout=20)
        modern = "normalize" in (proc.stdout or "") + (proc.stderr or "")
    except Exception:
        modern = False
    _AMIX_MODERN[ffmpeg] = modern
    return modern

def build_command(root: Path, cfg: dict, manifest: dict, output: Path, ffmpeg: str="ffmpeg") -> list[str]:
    shots=manifest["shots"]
    if not shots: raise PipelineError("Manifest has no shots to assemble")
    cmd=[ffmpeg,"-hide_banner","-y"]
    for shot in shots:
        p=_resolve(root,shot["output"])
        if not p.is_file(): raise PipelineError(f"Shot render missing: {p}")
        cmd += ["-i",str(p)]
    tracks=manifest.get("audio_tracks",[])
    for track in tracks:
        p=_resolve(root,track["path"])
        if not p.is_file(): raise PipelineError(f"Audio track missing: {p}")
        cmd += ["-i",str(p)]
    subs=manifest.get("subtitles") or cfg.get("subtitles",{})
    subtitle_input=None
    if subs and subs.get("enabled") and not subs.get("burn_in"):
        subfile=subs.get("file")
        if not subfile: raise PipelineError("External subtitles enabled but subtitle file is unset")
        sp=_resolve(root,subfile)
        if not sp.is_file(): raise PipelineError(f"Subtitle file missing: {sp}")
        if sp.suffix.lower() not in {".srt",".vtt"}: raise PipelineError("External subtitle mux supports SRT/VTT; convert ASS to a supported format or burn it in")
        subtitle_input=len(shots)+len(tracks); cmd += ["-i",str(sp)]
    filters=[]; vlabels=[]; fps=float(cfg["fps"]); width=int(cfg["width"]); height=int(cfg["height"])
    for i,shot in enumerate(shots):
        dur=(shot["end_frame"]-shot["start_frame"])/fps
        label=f"v{i}"
        # out_range=tv converts full-range (yuvj/pc) shot inputs — e.g. Remotion h264 output —
        # into the limited-range values that export.pixel_format=yuv420p delivery expects.
        filters.append(f"[{i}:v]setpts=PTS-STARTPTS,fps={fps},scale={width}:{height}:force_original_aspect_ratio=decrease:out_range=tv,pad={width}:{height}:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1,format=yuv420p,tpad=stop_mode=clone:stop_duration={dur:.6f},trim=duration={dur:.6f},setpts=PTS-STARTPTS[{label}]")
        vlabels.append(f"[{label}]")
    filters.append("".join(vlabels)+f"concat=n={len(shots)}:v=1:a=0[vbase]")
    vout="vbase"
    if subs and subs.get("enabled") and subs.get("burn_in"): 
        subfile=subs.get("file")
        if not subfile: raise PipelineError("Subtitles are enabled for burn-in but file is unset")
        sp=_resolve(root,subfile)
        if not sp.is_file(): raise PipelineError(f"Subtitle file missing: {sp}")
        escaped=str(sp).replace("\\","\\\\").replace(":","\\:").replace("'","\\'")
        fontsdir=subs.get("fontsdir") or ("/tmp/fonts" if Path("/tmp/fonts").is_dir() else "")
        fdir_opt=f":fontsdir='{fontsdir.replace(chr(92),chr(92)*2).replace(':',chr(92)+':')}'" if fontsdir else ""
        # Modern bold editorial Open Sans styling calibrated for SRT PlayResY=288 on 1080x1920:
        # raises MarginV cleanly above GlobalProgressBar (~80px from bottom).
        default_style=(
            "FontName=Open Sans,Bold=1,FontSize=10.5,"
            "PrimaryColour=&H00FFFFFF,OutlineColour=&H00080E1A,BackColour=&H80000000,"
            "BorderStyle=1,Outline=1.5,Shadow=0.65,Alignment=2,MarginV=26,MarginL=28,MarginR=28"
        )
        style=str(subs.get("force_style") or default_style)
        style_esc=style.replace("'","\\'")
        filters.append(f"[vbase]subtitles=filename='{escaped}'{fdir_opt}:force_style='{style_esc}'[vsub]"); vout="vsub"
    if tracks:
        a_labels=[]; start_index=len(shots)
        sr=int(cfg.get("audio",{}).get("sample_rate",48000)); full=float(cfg["duration_seconds"])
        for j,track in enumerate(tracks):
            ix=start_index+j; label=f"a{j}"; gain=float(track.get("gain_db",0)); delay=max(0,int(round(float(track.get("start_seconds",0))*1000)))
            # Force stereo on every track so mono narration and stereo beds mix in a
            # single layout (otherwise amix negotiates mono and the export is mono).
            chain=f"aresample={sr},aformat=channel_layouts=stereo,asetpts=PTS-STARTPTS,adelay={delay}|{delay},volume={gain}dB"
            norm=track.get("normalization")
            if norm:
                target_i=float(norm.get("target_lufs",-16));target_tp=float(norm.get("target_true_peak",-1));chain+=f",loudnorm=I={target_i}:TP={target_tp}:LRA=11"
            chain+=f",apad,atrim=duration={full:.6f}"
            filters.append(f"[{ix}:a]{chain}[{label}]");a_labels.append(f"[{label}]")
        # Ceiling sits ~1.5 dB under the delivery limit with auto-level OFF: AAC adds
        # inter-sample overshoot, and QC measures the DECODED true peak (<= -1 dBTP).
        amix_opts=f"amix=inputs={len(a_labels)}:duration=longest"
        restore=""
        if _amix_has_normalize(ffmpeg):
            amix_opts+=":normalize=0"
        else:
            restore=f",volume={len(a_labels)}"
        filters.append("".join(a_labels)+amix_opts+f",aresample={sr}"+restore+f",alimiter=limit=0.6683:level=0,atrim=duration={full:.6f}[aout]")
    elif cfg.get("audio",{}).get("enabled"):
        raise PipelineError("Audio is enabled but manifest has no audio_tracks")
    cmd += ["-filter_complex",";".join(filters),"-map",f"[{vout}]"]
    if tracks: cmd += ["-map","[aout]","-c:a",str(cfg.get("export",{}).get("audio_codec","aac")),"-b:a","192k","-ar",str(cfg.get("audio",{}).get("sample_rate",48000))]
    if subtitle_input is not None:
        subtitle_codec={"mp4":"mov_text","mov":"mov_text","mkv":"srt","webm":"webvtt"}.get(output.suffix.lower().lstrip("."),"mov_text")
        cmd += ["-map",f"{subtitle_input}:s:0","-c:s",subtitle_codec]
    vcodec=str(cfg.get("export",{}).get("video_codec","libx264")); cmd += ["-c:v",vcodec]
    # Delivery-oriented encoding: CRF 18 keeps fine text/edges clean while preserving
    # practical file sizes. Preview workflows can still override export.crf explicitly.
    crf=str(cfg.get("export",{}).get("crf",18))
    if vcodec in {"libx264","libx265"}: cmd += ["-preset",str(cfg.get("export",{}).get("preset","slow")),"-crf",crf]
    elif vcodec=="libvpx-vp9": cmd += ["-deadline","good","-cpu-used","2","-b:v","0","-crf",str(cfg.get("export",{}).get("crf",28))]
    cmd += ["-pix_fmt",str(cfg.get("export",{}).get("pixel_format","yuv420p")),"-r",str(fps),"-t",str(cfg["duration_seconds"])]
    if output.suffix.lower() in {".mp4",".mov"}: cmd += ["-movflags","+faststart"]
    cmd += [str(output)]
    return cmd

def _source_audio_warnings(project_root: Path, shots: list[dict]) -> list[str]:
    """Flag shot sources that carry audio the assembler will not mix.

    Imported/manual clips (external_video) often have sound; the assembler mixes only
    registered ``audio_tracks``, so without this warning the source audio would be
    dropped silently.
    """
    from tools.validation.render_output import find_ffprobe
    exe=find_ffprobe()
    if not exe: return []
    warnings=[]
    for shot in shots:
        p=_resolve(project_root,str(shot.get("output","")))
        if not p.is_file(): continue
        try:
            proc=subprocess.run([exe,"-v","error","-show_entries","stream=codec_type","-of","json",str(p)],capture_output=True,text=True,timeout=20)
            streams=json.loads(proc.stdout or "{}").get("streams",[]) if proc.returncode==0 else []
        except Exception:
            continue
        if any(s.get("codec_type")=="audio" for s in streams):
            warnings.append(
                f"Shot {shot.get('shot_id')} ({shot.get('output')}) contains an audio stream that will NOT be "
                "included — the assembler mixes only registered audio_tracks. Extract the audio to 07_AUDIO/ "
                "and register it as an audio_track if you want it in the final mix."
            )
    return warnings

def assemble(project_root: Path, ffmpeg: str="ffmpeg") -> Path:
    cfg=project_config(project_root); manifest=read_manifest(project_root)
    errs=validate_config(cfg)+validate_manifest(manifest,cfg)
    if errs: raise PipelineError("Project invalid: "+"; ".join(errs))
    from tools.pipeline.core import dirty_shot_report
    dirty=[x for x in dirty_shot_report(project_root) if x['status']!='CLEAN']
    if dirty: raise PipelineError("Refusing assembly: shot outputs are incomplete, stale, or invalid: "+", ".join(f"{x['shot_id']} ({x['reason']})" for x in dirty))
    if not shutil.which(ffmpeg): raise PipelineError(f"FFmpeg executable not found: {ffmpeg}")
    out=_resolve(project_root,manifest.get("export",{}).get("path","10_EXPORTS/final.mp4")); out.parent.mkdir(parents=True,exist_ok=True)
    cmd=build_command(project_root,cfg,manifest,out,ffmpeg)
    log=project_root/".pipeline/assemble.log"; log.parent.mkdir(parents=True,exist_ok=True)
    proc=subprocess.run(cmd,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
    log.write_text(proc.stdout or "",encoding="utf-8")
    if proc.returncode: raise PipelineError(f"FFmpeg failed (exit {proc.returncode}); inspect {log}")
    if not out.is_file() or out.stat().st_size<1024: raise PipelineError("FFmpeg returned success but output is absent or unexpectedly small")
    for warning in _source_audio_warnings(project_root,manifest.get("shots",[])):
        print(f"WARNING: {warning}")
    return out

def main():
    p=argparse.ArgumentParser(description=__doc__); p.add_argument("project",type=Path); p.add_argument("--ffmpeg",default="ffmpeg"); a=p.parse_args()
    try: print(assemble(a.project.resolve(),a.ffmpeg))
    except PipelineError as e: p.error(str(e))
if __name__=="__main__": main()
