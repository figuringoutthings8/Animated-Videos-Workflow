"""Run the actual per-shot Blender adapter on the included animated cube scene."""
import argparse,json,shutil,sys,tempfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT))
from tools.pipeline.core import make_project,build_plan,render_project,PipelineError
from tools.pipeline.approval import approve_manifest

def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--blender',default=shutil.which('blender'));a=p.parse_args()
 if not a.blender:print('BLOCKED: Blender executable not found. Install Blender and pass --blender or add it to PATH.',file=sys.stderr);return 2
 with tempfile.TemporaryDirectory(prefix='blender-adapter-test-') as td:
  root=Path(td)/'project';make_project(root,'Blender Adapter Smoke','preview_540p',{'duration_seconds':3,'width':270,'height':480,'fps':24},project_type='integration_test')
  cfg=json.loads((root/'project.json').read_text());cfg['render']['blender_executable']=a.blender;(root/'project.json').write_text(json.dumps(cfg,indent=2)+'\n')
  script=root/'02_SCRIPT/brief.txt';script.write_text('A cube rotates in space.',encoding='utf-8');m=build_plan(root,script,'blender')
  m['shots'][0]['source']=str((ROOT/'examples/renderer_scenes/blender_cube.py').resolve());m['shots'][0]['renderer_config'].update(engine='eevee',device='auto');(root/'production_manifest.json').write_text(json.dumps(m,indent=2)+'\n');approve_manifest(root,'blender-smoke-test')
  result=render_project(root);print(json.dumps(result['results'],indent=2));return 0 if result['results'] and all(x['status']=='COMPLETED' for x in result['results']) else 1
if __name__=='__main__':
 try:raise SystemExit(main())
 except Exception as e:print(f'BLENDER SMOKE FAILED: {e}',file=sys.stderr);raise
