"""Opt-in integration test; set RUN_MEDIA_INTEGRATION=1 after installing Remotion/FFmpeg."""
import os, subprocess, sys
from pathlib import Path
import pytest
ROOT=Path(__file__).resolve().parents[2]

@pytest.mark.skipif(os.environ.get('RUN_MEDIA_INTEGRATION')!='1',reason='opt-in: renders video, needs Remotion browser and FFmpeg')
def test_remotion_ffmpeg_audio_subtitle_qc():
    command=[sys.executable,str(ROOT/'tools/utilities/run_end_to_end_smoke.py')]
    result=subprocess.run(command,cwd=ROOT,text=True,capture_output=True,timeout=240)
    assert result.returncode==0, result.stdout+'\n'+result.stderr
    assert '"qc_passed": true' in result.stdout
