from pathlib import Path
import json
from tools.rendering.assemble_video import build_command
from tools.validation.validate_final_video import parse_srt,parse_vtt
from tools.subtitles.captions import estimate_caption_cues,write_captions


def test_assemble_command_orders_clips_and_audio(tmp_path):
    (tmp_path/"a.mp4").write_bytes(b"clip")
    (tmp_path/"b.mp4").write_bytes(b"clip")
    (tmp_path/"music.wav").write_bytes(b"audio")
    cfg={"width":270,"height":480,"fps":24,"duration_seconds":2,"audio":{"enabled":True,"sample_rate":48000},"export":{"video_codec":"libx264","audio_codec":"aac","pixel_format":"yuv420p"}}
    m={"shots":[{"output":"a.mp4","start_frame":0,"end_frame":24},{"output":"b.mp4","start_frame":24,"end_frame":48}],"audio_tracks":[{"path":"music.wav","gain_db":-6,"start_seconds":0}],"subtitles":None}
    cmd=build_command(tmp_path,cfg,m,tmp_path/"out.mp4","ffmpeg")
    assert cmd.count("-i")==3
    assert "concat=n=2:v=1:a=0[vbase]" in cmd[cmd.index("-filter_complex")+1]
    assert cmd[-1].endswith("out.mp4")


def test_srt_times_are_bounded(tmp_path):
    p=tmp_path/"captions.srt"
    p.write_text("1\n00:00:00,000 --> 00:00:01,200\nHello\n\n2\n00:00:01,250 --> 00:00:02,000\nWorld\n",encoding="utf-8")
    assert parse_srt(p,2)==[]
    p.write_text("1\n00:00:00,000 --> 00:00:03,000\nToo long\n",encoding="utf-8")
    assert any("exceeds" in x for x in parse_srt(p,2))


def test_vtt_validation_and_transcript_phrase_caption_export(tmp_path):
    cues=estimate_caption_cues('A transcript can become phrase captions. Timings are estimated.',2.5,max_words=4)
    vtt=write_captions(cues,tmp_path/'captions.vtt','vtt')
    assert vtt.read_text().startswith('WEBVTT')
    assert parse_vtt(vtt,2.5)==[]
    srt=write_captions(cues,tmp_path/'captions.srt','srt')
    assert parse_srt(srt,2.5)==[]
    assert len(cues)==3
