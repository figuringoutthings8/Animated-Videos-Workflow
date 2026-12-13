"""Probe delivered media and produce machine/human-readable QC reports."""
from __future__ import annotations
import argparse, json, re, shutil, subprocess, sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]; sys.path.insert(0,str(ROOT))
from tools.pipeline.core import PipelineError, project_config, read_manifest

def parse_srt(path: Path, duration: float) -> list[str]:
    issues=[]
    text=path.read_text(encoding="utf-8-sig")
    pat=re.compile(r"(?m)^(\d{2}):(\d{2}):(\d{2}),(\d{3})\s+-->\s+(\d{2}):(\d{2}):(\d{2}),(\d{3})$")
    matches=list(pat.finditer(text))
    if text.strip() and not matches: return ["No valid SRT timestamp entries found"]
    prev=-1
    for i,m in enumerate(matches,1):
        a=((int(m[1])*60+int(m[2]))*60+int(m[3]))+int(m[4])/1000
        b=((int(m[5])*60+int(m[6]))*60+int(m[7]))+int(m[8])/1000
        if b<=a: issues.append(f"SRT cue {i}: end must follow start")
        if a<prev: issues.append(f"SRT cue {i}: cues are not time ordered")
        if a>duration or b>duration+0.05: issues.append(f"SRT cue {i}: timestamp exceeds project duration")
        prev=a
    return issues

def _vtt_seconds(value:str)->float:
    value=value.split()[0].replace(',', '.')
    parts=value.split(':')
    if len(parts)==2: h=0; minute=int(parts[0]); sec=float(parts[1])
    elif len(parts)==3: h=int(parts[0]);minute=int(parts[1]);sec=float(parts[2])
    else: raise ValueError(f"invalid WebVTT timestamp: {value}")
    if minute>59 or sec>=60 or sec<0: raise ValueError(f"invalid WebVTT time component: {value}")
    return h*3600+minute*60+sec

def parse_vtt(path:Path,duration:float)->list[str]:
    issues=[];text=path.read_text(encoding='utf-8-sig')
    if not text.lstrip().startswith('WEBVTT'):return ['Missing WEBVTT header']
    matches=[]
    for line in text.splitlines():
        if '-->' in line:
            parts=line.split('-->')
            if len(parts)!=2:issues.append(f"Malformed VTT timestamp line: {line}");continue
            try:matches.append((_vtt_seconds(parts[0]),_vtt_seconds(parts[1]),line))
            except ValueError as e:issues.append(str(e))
    prev=-1
    for i,(start,end,line) in enumerate(matches,1):
        if end<=start:issues.append(f"VTT cue {i}: end must follow start")
        if start<prev:issues.append(f"VTT cue {i}: cues are not time ordered")
        if start>duration or end>duration+.05:issues.append(f"VTT cue {i}: timestamp exceeds project duration")
        prev=start
    return issues

def validate_caption_file(path:Path,fmt:str,duration:float)->list[str]:
    fmt=(fmt or path.suffix.lstrip('.')).lower()
    return parse_vtt(path,duration) if fmt=='vtt' else parse_srt(path,duration)

def validate_project(project_root: Path, ffprobe: str="ffprobe", ffmpeg: str="ffmpeg") -> dict:
    cfg=project_config(project_root); manifest=read_manifest(project_root)
    qc_policy=json.loads((ROOT/"config/quality_control.json").read_text(encoding="utf-8"))
    export=manifest.get("export",{}).get("path","10_EXPORTS/final.mp4")
    path=Path(export); path=path if path.is_absolute() else project_root/path
    checks=[]; errors=[]; warnings=[]; media={}
    def check(name,ok,detail):
        checks.append({"check":name,"passed":bool(ok),"detail":str(detail)})
        if not ok: errors.append(f"{name}: {detail}")
    check("file_exists",path.is_file(),path)
    if not path.is_file():
        report={"passed":False,"file":str(path),"checks":checks,"errors":errors,"warnings":warnings,"human_review_required":True}
    elif not shutil.which(ffprobe):
        check("ffprobe_available",False,f"executable not found: {ffprobe}")
        report={"passed":False,"file":str(path),"checks":checks,"errors":errors,"warnings":warnings,"human_review_required":True}
    else:
        proc=subprocess.run([ffprobe,"-v","error","-show_streams","-show_format","-of","json",str(path)],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
        check("file_probe",proc.returncode==0,proc.stderr.strip() or "ffprobe parsed the file")
        if proc.returncode==0:
            data=json.loads(proc.stdout); media=data.get("format",{}); streams=data.get("streams",[])
            video=next((s for s in streams if s.get("codec_type")=="video"),None)
            audio=next((s for s in streams if s.get("codec_type")=="audio"),None)
            dur=float(media.get("duration",0) or 0); want=float(cfg["duration_seconds"]); tol=float(json.loads((ROOT/"config/quality_control.json").read_text())["duration_tolerance_seconds"])
            check("video_stream",video is not None,"present" if video else "no video stream")
            if video:
                w=int(video.get("width",0)); h=int(video.get("height",0)); check("resolution",(w,h)==(cfg["width"],cfg["height"]),f"actual {w}x{h}; expected {cfg['width']}x{cfg['height']}")
                def rate(x):
                    try:
                        a,b=x.split("/"); return float(a)/float(b)
                    except Exception: return 0.0
                actual_fps=rate(video.get("avg_frame_rate","0/1")); check("frame_rate",abs(actual_fps-float(cfg["fps"]))<0.01,f"actual {actual_fps:g}; expected {cfg['fps']}")
                codec=video.get("codec_name"); wanted=cfg.get("export",{}).get("video_codec","libx264"); expected_codec={"libx264":"h264","h264":"h264","libx265":"hevc","libvpx-vp9":"vp9","libaom-av1":"av1"}.get(wanted,wanted)
                check("video_codec",codec==expected_codec,f"actual {codec}; expected {expected_codec}")
                nb=video.get("nb_frames"); expected=int(cfg.get("total_frames",round(want*float(cfg["fps"]))))
                if nb is not None: check("frame_count",int(nb)==expected,f"actual {nb}; expected {expected}")
                else: warnings.append("ffprobe did not report nb_frames; frame count inferred from duration × frame rate")
            fmtname=str(media.get("format_name","")); expected_container={"mp4":"mov","mov":"mov","mkv":"matroska","webm":"webm"}.get(cfg.get("export",{}).get("container","mp4"),cfg.get("export",{}).get("container","mp4"))
            check("container",expected_container in fmtname,f"actual {fmtname}; expected format containing {expected_container}")
            check("duration",abs(dur-want)<=tol,f"actual {dur:.3f}s; expected {want:.3f}s ± {tol:.3f}s")
            audio_required=bool(cfg.get("audio",{}).get("enabled") or manifest.get("audio_tracks"))
            check("audio_stream",(audio is not None) if audio_required else True,"present" if audio else ("required audio stream missing" if audio_required else "not requested"))
            if audio:
                sr=int(audio.get("sample_rate",0)); desired=int(cfg.get("audio",{}).get("sample_rate",48000)); check("audio_sample_rate",sr==desired,f"actual {sr}; expected {desired}")
                adur=float(audio.get("duration",dur) or dur); check("audio_duration",abs(adur-want)<=tol,f"actual {adur:.3f}s; expected {want:.3f}s")
                desired_audio=cfg.get("export",{}).get("audio_codec","aac"); actual_audio=audio.get("codec_name"); expected_audio={"libopus":"opus","libmp3lame":"mp3"}.get(desired_audio,desired_audio); check("audio_codec",actual_audio==expected_audio,f"actual {actual_audio}; expected {expected_audio}")
            fmt=video.get("pix_fmt") if video else None
            check("pixel_format",fmt==cfg.get("export",{}).get("pixel_format","yuv420p"),f"actual {fmt}; expected {cfg.get('export',{}).get('pixel_format','yuv420p')}")
            media={"duration_seconds":dur,"format_name":media.get("format_name"),"video":video,"audio":audio}
            # Loudness/silence guards: an audio stream that is present but silent or far
            # outside the delivery window must not pass QC (measurement only).
            voiceover_tracks=[t for t in manifest.get("audio_tracks",[]) if t.get("kind")=="voiceover"]
            if audio and audio_required and shutil.which(ffmpeg):
                vd=subprocess.run([ffmpeg,"-hide_banner","-i",str(path),"-af","volumedetect","-f","null","-"],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
                mv=re.search(r"max_volume:\s*(-?(?:[0-9.]+|-inf))\s*dB",vd.stderr,re.I)
                if mv:
                    raw=mv.group(1); maxvol=float("-inf") if raw.lower()=="-inf" else float(raw)
                    floor=float(qc_policy.get("audio_silence_max_volume_db",-50.0))
                    check("audio_silence",maxvol>floor,f"max volume {maxvol:g} dB; expected > {floor:g} dB when audio tracks are present")
                if voiceover_tracks:
                    try:
                        from tools.audio.analyze_audio import analyze
                        lm=analyze(path,ffmpeg=ffmpeg,target_i=float(qc_policy.get("audio_target_lufs",-16.0)),target_tp=float(qc_policy.get("audio_target_true_peak",-1.0)))
                        lufs=float(lm["integrated_lufs"]); tp=float(lm["true_peak_dbtp"])
                        media["loudness"]={"integrated_lufs":lufs,"true_peak_dbtp":tp}
                        lo=float(qc_policy.get("audio_loudness_min_lufs",-19.0)); hi=float(qc_policy.get("audio_loudness_max_lufs",-13.0))
                        check("audio_loudness",lo<=lufs<=hi,f"actual {lufs:g} LUFS; expected {lo:g}..{hi:g} (style guide -16 ±3)")
                        tp_max=float(qc_policy.get("audio_true_peak_max_db",-1.0))
                        check("audio_true_peak",tp<=tp_max,f"actual {tp:g} dBTP; expected <= {tp_max:g} dBTP")
                    except Exception as exc:
                        warnings.append(f"Loudness measurement unavailable: {exc}")
        sub=manifest.get("subtitles") or cfg.get("subtitles",{})
        if sub and sub.get("enabled"):
            sp=Path(sub.get("file") or ""); sp=sp if sp.is_absolute() else project_root/sp
            check("subtitle_file",sp.is_file(),sp)
            if proc.returncode==0 and not sub.get("burn_in"):
                has_sub=any(s.get("codec_type")=="subtitle" for s in data.get("streams",[]))
                check("subtitle_stream",has_sub,"present" if has_sub else "external subtitles are not muxed into final export")
            if sp.is_file() and sub.get("format",sp.suffix.lstrip('.')).lower() in {"srt","vtt"}:
                subissues=validate_caption_file(sp,sub.get("format",sp.suffix.lstrip('.')),float(cfg["duration_seconds"])); check("subtitle_timing",not subissues,"valid" if not subissues else "; ".join(subissues))
                # Caption ↔ speech sync: cues must sit where the voiceover is actually
                # spoken (lead-in silence and pauses make uniform estimates drift).
                voiceovers=sorted([t for t in manifest.get("audio_tracks",[]) if t.get("kind")=="voiceover"],
                                  key=lambda t: float(t.get("start_seconds",0) or 0))
                if proc.returncode==0 and voiceovers and shutil.which(ffmpeg):
                    try:
                        from tools.subtitles.captions import read_cues
                        from tools.audio.analyze_audio import speech_spans
                        cues=read_cues(sp); sync_issues=[]
                        # Attribute each cue to the voiceover whose speech SPAN actually
                        # contains it (nearest span on ties). Window/midpoint heuristics
                        # stole cues whenever an earlier shot's speech ran toward the
                        # next shot's start — spans are exact by construction.
                        rows=[]
                        for track in voiceovers:
                            tp=Path(track.get("path","")); tp=tp if tp.is_absolute() else project_root/tp
                            if not tp.is_file(): continue
                            try: spans=speech_spans(tp,ffmpeg)
                            except Exception: continue
                            if not spans: continue
                            rows.append({"sid":track.get("shot_id","?"),
                                        "t0":float(track.get("start_seconds",0) or 0),
                                        "onset":spans[0][0],"end":spans[-1][1]})
                        assign={i:[] for i in range(len(rows))}
                        for c in cues:
                            if not rows: break
                            best=0; best_d=None
                            for i,r in enumerate(rows):
                                a,b=r["t0"]+r["onset"], r["t0"]+r["end"]
                                d=0.0 if a<=c["start"]<=b else min(abs(c["start"]-a),abs(c["start"]-b))
                                if best_d is None or d<best_d: best,best_d=i,d
                            assign[best].append(c)
                        for i,r in enumerate(rows):
                            win=sorted(assign[i], key=lambda c: c["start"])
                            sid=r["sid"]
                            if not win:
                                sync_issues.append(f"{sid}: no caption cues inside the voiceover window"); continue
                            d_first=win[0]["start"]-(r["t0"]+r["onset"])
                            d_last=win[-1]["end"]-(r["t0"]+r["end"])
                            if d_first < -0.6 or d_first > 0.75:
                                sync_issues.append(f"{sid}: first cue {'leads' if d_first<0 else 'lags'} speech onset by {abs(d_first):.2f}s")
                            if d_last > 1.0 or d_last < -0.75:
                                sync_issues.append(f"{sid}: last cue ends {abs(d_last):.2f}s {'after' if d_last>0 else 'before'} speech ends")
                        check("caption_sync",not sync_issues,"captions aligned to speech within tolerance" if not sync_issues else "; ".join(sync_issues))
                    except Exception as exc:
                        warnings.append(f"caption sync check unavailable: {exc}")
        if qc_policy.get("run_black_gap_scan"):
            if shutil.which(ffmpeg):
                scan=subprocess.run([ffmpeg,"-hide_banner","-i",str(path),"-vf",f"blackdetect=d={qc_policy.get('black_gap_min_duration_seconds',0.5)}:pix_th={qc_policy.get('black_pixel_threshold',0.03)}","-an","-f","null","-"],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
                if scan.returncode==0:
                    spans=re.findall(r"black_start:([0-9.]+)\s+black_end:([0-9.]+)\s+black_duration:([0-9.]+)",scan.stderr)
                    check("black_gap_scan",True,f"FFmpeg scan completed; {len(spans)} potentially black interval(s) ≥ {qc_policy.get('black_gap_min_duration_seconds',0.5)}s")
                    if spans: warnings.append("Potential black intervals detected (intentional fades/black shots can be valid): "+json.dumps(spans))
                else: warnings.append("Black-frame scan unavailable: "+scan.stderr[-500:])
            else: warnings.append("Black-frame scan skipped: FFmpeg not found; visual inspection remains required")
        report={ "passed":not errors,"file":str(path),"checks":checks,"errors":errors,"warnings":warnings,"media":media,"human_review_required":True,"human_review_items":["Inspect the complete video visually for composition, timing, artifacts, black gaps, readability, and creative intent.","Listen through narration, music, and effects for sync, clipping, intelligibility, and licensing.","Review factual accuracy and subtitle wording/timing."]}
    outjson=project_root/"11_DELIVERY/QC_report.json"; outmd=project_root/"11_DELIVERY/QC_report.md"
    outjson.parent.mkdir(parents=True,exist_ok=True); outjson.write_text(json.dumps(report,indent=2)+"\n",encoding="utf-8")
    lines=[f"# Automated QC — {'PASS' if report['passed'] else 'FAIL'}",f"\nFile: `{path}`","\n| Check | Result | Detail |","|---|---|---|"]
    for c in report["checks"]: lines.append(f"| {c['check']} | {'PASS' if c['passed'] else 'FAIL'} | {c['detail']} |")
    if report.get("errors"): lines += ["\n## Errors",*[f"- {x}" for x in report["errors"]]]
    if report.get("warnings"): lines += ["\n## Warnings",*[f"- {x}" for x in report["warnings"]]]
    lines += ["\n## Human review required",*[f"- {x}" for x in report.get("human_review_items",[])] ]
    outmd.write_text("\n".join(lines)+"\n",encoding="utf-8")
    return report

def main():
    p=argparse.ArgumentParser(description=__doc__); p.add_argument("project",type=Path); p.add_argument("--ffprobe",default="ffprobe"); a=p.parse_args()
    try:
        r=validate_project(a.project.resolve(),a.ffprobe); print(json.dumps(r,indent=2)); return 0 if r["passed"] else 2
    except (PipelineError,OSError,ValueError) as e: print(f"QC ERROR: {e}",file=sys.stderr); return 2
if __name__=="__main__": raise SystemExit(main())
