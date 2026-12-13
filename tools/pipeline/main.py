"""Production pipeline CLI: project, storyboard, renderer, resume, assembly and QC."""
from __future__ import annotations
import argparse, json, re, sys
from pathlib import Path
REPO=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(REPO))
from tools.pipeline.core import (PRESETS,PipelineError,make_project,project_config,manifest_path,read_manifest,
    validate_config,validate_manifest,build_plan,render_project,project_status,dirty_shot_report,project_fingerprints)

def _project_arg(parser):parser.add_argument('--project',type=Path,required=True,help='Project directory containing project.json')
def main(argv=None):
    parser=argparse.ArgumentParser(prog='animation-pipeline',description=__doc__)
    sub=parser.add_subparsers(dest='command',required=True)
    p=sub.add_parser('init',help='Initialize a project from a configurable preset');p.add_argument('--name',required=True);p.add_argument('--destination',type=Path);p.add_argument('--preset',choices=sorted(PRESETS),default='vertical_short');p.add_argument('--project-type',default='general_animation')
    for cmd,help_text in [('plan','Generate an editable, structured storyboard'),('storyboard','Alias for plan')]:
        p=sub.add_parser(cmd,help=help_text);_project_arg(p);p.add_argument('--script',type=Path,required=True);p.add_argument('--renderer',choices=['auto','remotion','three','blender','manim','composite','manual','external_video'],default='auto');p.add_argument('--provider',default=None,help='local_rules (no-network default) or installed provider entry-point');p.add_argument('--model',default=None,help='optional model identifier consumed by an installed provider');p.add_argument('--audience',default=None);p.add_argument('--overwrite',action='store_true')
    p=sub.add_parser('validate',help='Validate config and production manifest');_project_arg(p)
    p=sub.add_parser('approve',help='Approve the exact current manifest for rendering');_project_arg(p);p.add_argument('--by',required=True,help='Reviewer identifier')
    p=sub.add_parser('replan-scene',help='Re-evaluate one scene without replacing other scenes');_project_arg(p);p.add_argument('--scene-id',required=True);p.add_argument('--provider',default=None)
    p=sub.add_parser('set-renderer',help='Override the recommended renderer for one shot');_project_arg(p);p.add_argument('--shot-id',required=True);p.add_argument('--renderer',choices=['remotion','three','blender','manim','composite','manual'],required=True)
    p=sub.add_parser('migrate',help='Back up and migrate a v1 manifest/config to v2.1');_project_arg(p)
    p=sub.add_parser('status',help='Show project/shot checkpoint state');_project_arg(p)
    p=sub.add_parser('fingerprints',help='Print current shot hashes and asset evidence');_project_arg(p)
    p=sub.add_parser('dirty',help='Find shots with missing/stale outputs or dependencies');_project_arg(p)
    p=sub.add_parser('doctor',help='Check selected renderers and media dependencies');_project_arg(p)
    for cmd,help_text in [('render','Render pending, dirty or selected shots'),('resume','Resume unfinished shots')]:
        p=sub.add_parser(cmd,help=help_text);_project_arg(p);p.add_argument('--force',action='store_true',help='Force render selected shots (all if none selected)');p.add_argument('--shot-id',action='append',default=[]);p.add_argument('--scene-id',action='append',default=[]);p.add_argument('--retry-failed',action='store_true')
    p=sub.add_parser('assemble',help='Assemble ordered shots with FFmpeg');_project_arg(p);p.add_argument('--ffmpeg',default='ffmpeg')
    p=sub.add_parser('qc',help='Probe final export and write machine/human QC reports');_project_arg(p);p.add_argument('--ffprobe',default='ffprobe');p.add_argument('--ffmpeg',default='ffmpeg')
    p=sub.add_parser('deliver',help='One-shot finisher: preflight (validate, approval, narration), render, assemble, QC');_project_arg(p);p.add_argument('--ffprobe',default='ffprobe');p.add_argument('--ffmpeg',default='ffmpeg');p.add_argument('--force',action='store_true')
    a=parser.parse_args(argv)
    try:
        if a.command=='init':
            dest=a.destination or (REPO/'projects'/re.sub(r'[^A-Za-z0-9]+','-',a.name).strip('-').lower())
            root=make_project(dest.resolve(),a.name,a.preset,project_type=a.project_type);print(f'Initialized: {root}\nPreset: {a.preset}\nReview and edit project.json before planning.');return 0
        root=a.project.resolve()
        if a.command in {'plan','storyboard'}:
            m=build_plan(root,a.script.resolve(),a.renderer,a.overwrite,a.provider,a.audience,a.model)
            print(f"Generated {len(m['scenes'])} scenes / {len(m['shots'])} shots via {m['planning']['provider']}; approval is PENDING.\nReview: {root/'03_STORYBOARD/storyboard.md'}\nCanonical edits: {root/'production_manifest.json'}")
            if m['planning'].get('analysis',{}).get('timing_warning'):print('TIMING WARNING: '+m['planning']['analysis']['timing_warning'])
            return 0
        if a.command=='validate':
            cfg=project_config(root);errors=validate_config(cfg)
            m=read_manifest(root);errors+=validate_manifest(m,cfg)
            if cfg.get('storyboard',{}).get('require_approval',True):
                if m.get('approval',{}).get('status')!='APPROVED': print('NOTE: storyboard is structurally valid but still requires explicit human approval before render.')
                else:
                    from tools.pipeline.approval import validate_approval
                    errors+=validate_approval(m)
            if errors:print('VALIDATION FAILED');[print(' - '+x) for x in errors];return 2
            print('VALIDATION PASSED: config, v2 manifest, scene references, timing and schemas are consistent');return 0
        if a.command=='approve':
            from tools.pipeline.approval import approve_manifest
            result=approve_manifest(root,a.by);print(json.dumps(result,indent=2));return 0
        if a.command=='replan-scene':
            from tools.planning.service import replan_manifest_scene,storyboard_markdown
            m=read_manifest(root);m=replan_manifest_scene(m,project_config(root),a.scene_id,a.provider)
            manifest_path(root).write_text(json.dumps(m,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
            (root/'03_STORYBOARD/storyboard.md').write_text(storyboard_markdown(m),encoding='utf-8')
            print(f"Replanned {a.scene_id}; unrelated scenes retained. Approval reset to PENDING.");return 0
        if a.command=='set-renderer':
            m=read_manifest(root);match=next((s for s in m['shots'] if s['shot_id']==a.shot_id),None)
            if match is None:raise PipelineError(f"Unknown shot ID: {a.shot_id}")
            match['renderer']=a.renderer;match['renderer_override']=a.renderer;match['renderer_confidence']=1.0;match['render_status']='DIRTY'
            from tools.planning.service import sync_renderer_config
            sync_renderer_config(match,a.renderer)
            cfg=project_config(root);cfg.setdefault('tools',[])
            if a.renderer not in cfg['tools']:cfg['tools'].append(a.renderer)
            (root/'project.json').write_text(json.dumps(cfg,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
            m['approval'].update(status='PENDING',approved_by=None,approved_at=None,digest=None)
            manifest_path(root).write_text(json.dumps(m,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
            from tools.planning.service import storyboard_markdown
            (root/'03_STORYBOARD/storyboard.md').write_text(storyboard_markdown(m),encoding='utf-8')
            print(f"{a.shot_id} renderer set to {a.renderer}; approval reset to PENDING.");return 0
        if a.command=='migrate':
            from tools.pipeline.migrations import migrate_project
            backup=migrate_project(root);print('Already current; no changes.' if backup is None else f'Migrated manifest. Original preserved at {backup}');return 0
        if a.command=='status':print(json.dumps(project_status(root),indent=2));return 0
        if a.command=='fingerprints':print(json.dumps(project_fingerprints(read_manifest(root),project_config(root),root),indent=2));return 0
        if a.command=='dirty':
            report=dirty_shot_report(root);print(json.dumps(report,indent=2));return 1 if any(x['status']=='DIRTY' for x in report) else 0
        if a.command=='doctor':
            from tools.pipeline.doctor import doctor
            report=doctor(root);print(json.dumps(report,indent=2));return 0 if report['ready'] else 1
        if a.command in {'render','resume'}:
            result=render_project(root,force=a.force,shot_ids=a.shot_id or None,scene_ids=a.scene_id or None,retry_failed=a.retry_failed)
            print(json.dumps(result['results'],indent=2));return 1 if any(x['status']=='FAILED' for x in result['results']) else 0
        if a.command=='assemble':
            from tools.rendering.assemble_video import assemble
            print(f'Assembled: {assemble(root,a.ffmpeg)}');return 0
        if a.command=='qc':
            from tools.validation.validate_final_video import validate_project
            report=validate_project(root,a.ffprobe,a.ffmpeg);print(json.dumps(report,indent=2));return 0 if report['passed'] else 2
        if a.command=='deliver':
            # Fail-fast preflight so a broken run stops BEFORE the expensive render.
            cfg=project_config(root);m=read_manifest(root)
            errors=validate_config(cfg)+validate_manifest(m,cfg)
            if errors:
                print('PREFLIGHT FAILED',file=sys.stderr);[print(' - '+e,file=sys.stderr) for e in errors];return 2
            if cfg.get('storyboard',{}).get('require_approval',True):
                if m.get('approval',{}).get('status')!='APPROVED':
                    print('ERROR: storyboard is not APPROVED. Review 03_STORYBOARD/storyboard.md, edit production_manifest.json if needed, then run approve.',file=sys.stderr);return 2
                from tools.pipeline.approval import validate_approval
                errs=validate_approval(m)
                if errs:print('ERROR: approval does not match the current manifest: '+'; '.join(errs),file=sys.stderr);return 2
            if not any(t.get('kind')=='voiceover' for t in m.get('audio_tracks',[])):
                print('ERROR: no voiceover tracks registered. Synthesize one file per shot into 07_AUDIO/narration/<SHOT_ID>.mp3 with the platform speech tool, then run narration.py apply --force-captions --auto-gain.',file=sys.stderr);return 2
            result=render_project(root,force=a.force)
            print(json.dumps(result['results'],indent=2))
            if any(x['status']=='FAILED' for x in result['results']):
                print('RENDER FAILED: inspect .pipeline/<shot-id>.log, fix, then rerun deliver (clean shots are not re-rendered).',file=sys.stderr);return 1
            from tools.rendering.assemble_video import assemble
            out=assemble(root,a.ffmpeg);print(f'Assembled: {out}')
            from tools.validation.validate_final_video import validate_project
            report=validate_project(root,a.ffprobe,a.ffmpeg)
            print(json.dumps({'qc_passed':report['passed'],'qc_errors':report['errors'],'qc_warnings':report.get('warnings',[])},indent=2))
            if not report['passed']:
                print('QC FAILED: see 11_DELIVERY/QC_report.json; fix and rerun deliver.',file=sys.stderr);return 2
            print(f'Download path: {out}')
            print('Auto-delivery: (1) present_file this MP4; (2) publish a plain download URL with '
                  'tools/delivery/publish_github_release.sh <mp4> <tag> "<title>" (works in any browser); '
                  '(3) optional preview: background-process server on 0.0.0.0:8000 root deliverables/ — '
                  'raw https://8000-<sandboxId>.e2b.app links 403 ("Missing traffic access token") on '
                  'private-traffic sandboxes and cannot be fixed in-sandbox.')
            return 0
    except (PipelineError,OSError,ValueError,TypeError,AttributeError,KeyError,IndexError) as exc:
        print(f'ERROR: {exc}',file=sys.stderr);return 2
    return 0
if __name__=='__main__':raise SystemExit(main())
