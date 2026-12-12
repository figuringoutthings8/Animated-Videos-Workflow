"""Opt-in real media integration checks. Set RUN_V21_MEDIA_TESTS=1 after installing the indicated tools."""
import os,shutil,subprocess,sys
from pathlib import Path
import pytest
ROOT=Path(__file__).resolve().parents[2]

pytestmark=pytest.mark.skipif(os.environ.get('RUN_V21_MEDIA_TESTS')!='1',reason='opt-in integration tests render real media')

def run(script,*args,timeout=360):
 r=subprocess.run([sys.executable,str(ROOT/'tools/utilities'/script),*args],cwd=ROOT,text=True,capture_output=True,timeout=timeout)
 assert r.returncode==0,r.stdout+'\n'+r.stderr
 return r.stdout

def test_mixed_remotion_manim_composition():
 if not (ROOT/'remotion/node_modules/@remotion/renderer').is_dir():pytest.skip('Remotion node_modules not installed')
 manim=os.environ.get('MANIM_EXE') or shutil.which('manim') or str(Path.home()/'.local/bin/manim')
 if not Path(manim).is_file() and not shutil.which(manim):pytest.skip('Manim Community CLI unavailable')
 out=run('run_mixed_renderer_smoke.py','--manim',manim,timeout=300)
 assert '"qc_passed": true' in out

def test_blender_python_scene_adapter():
 blender=os.environ.get('BLENDER_EXE') or shutil.which('blender')
 if not blender:pytest.skip('Blender runtime unavailable')
 out=run('run_blender_smoke.py','--blender',blender,timeout=300)
 assert 'COMPLETED' in out

def test_real_interruption_asset_invalidation_composite_and_qc():
 if not (ROOT/'remotion/node_modules/@remotion/renderer').is_dir():pytest.skip('Remotion node_modules not installed')
 out=run('run_recovery_test.py',timeout=360)
 assert '"interruption_observed": true' in out and '"qc_passed": true' in out
