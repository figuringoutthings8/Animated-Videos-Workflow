import json
from pathlib import Path
import pytest
from tools.pipeline.core import (PipelineError, build_plan, make_project, validate_config, validate_manifest, expected_frames, render_project)
import tools.pipeline.core as pipeline_core


def test_expected_frames_rounding():
    assert expected_frames(2.5, 24) == 60


def test_init_and_plan_cover_exact_timeline(tmp_path):
    root=make_project(tmp_path/"demo","Demo", "preview_540p", {"duration_seconds":3,"width":270,"height":480,"fps":24})
    assert validate_config(json.loads((root/"project.json").read_text())) == []
    script=tmp_path/"script.txt"; script.write_text("A mystery appears. Evidence begins to connect. The mechanism becomes clear.",encoding="utf-8")
    manifest=build_plan(root,script)
    assert manifest["timeline"]["total_frames"] == 72
    assert manifest["shots"][0]["start_frame"] == 0
    assert manifest["shots"][-1]["end_frame"] == 72
    assert validate_manifest(manifest,json.loads((root/"project.json").read_text())) == []


def test_empty_destination_is_not_overwritten(tmp_path):
    root=tmp_path/"occupied"; root.mkdir(); (root/"keep.txt").write_text("keep")
    with pytest.raises(PipelineError): make_project(root,"No overwrite")
    assert (root/"keep.txt").read_text()=="keep"


def test_manifest_rejects_frame_gap(tmp_path):
    root=make_project(tmp_path/"demo","Demo","preview_540p",{"duration_seconds":2,"width":270,"height":480,"fps":24})
    script=tmp_path/"script.txt";script.write_text("First beat. Second beat.",encoding="utf-8")
    manifest=build_plan(root,script)
    manifest["shots"][1]["start_frame"]+=1
    errors=validate_manifest(manifest,json.loads((root/"project.json").read_text()))
    assert any("gap/overlap" in e for e in errors)


def test_plan_folds_sentences_if_frames_are_too_few(tmp_path):
    root=make_project(tmp_path/"demo","Tiny","preview_540p",{"duration_seconds":0.1,"width":270,"height":480,"fps":24})
    script=tmp_path/"many.txt"; script.write_text("One. Two. Three. Four.",encoding="utf-8")
    manifest=build_plan(root,script)
    assert len(manifest["shots"]) <= manifest["timeline"]["total_frames"]
    assert manifest["shots"][-1]["end_frame"] == manifest["timeline"]["total_frames"]


def test_existing_plan_not_overwritten_without_explicit_force(tmp_path):
    root=make_project(tmp_path/"demo","Demo","preview_540p",{"duration_seconds":2,"width":270,"height":480,"fps":24})
    script=tmp_path/"script.txt"; script.write_text("A moving frame.",encoding="utf-8")
    original=build_plan(root,script)
    with pytest.raises(PipelineError,match="refusing to replace"):
        build_plan(root,script)
    assert json.loads((root/"production_manifest.json").read_text())==original


def test_render_resume_skips_unchanged_and_rerenders_changed(tmp_path,monkeypatch):
    root=make_project(tmp_path/"demo","Demo","preview_540p",{"duration_seconds":2,"width":270,"height":480,"fps":24})
    script=tmp_path/"script.txt"; script.write_text("A moving frame.",encoding="utf-8")
    manifest=build_plan(root,script)
    from tools.pipeline.approval import approve_manifest
    approve_manifest(root,"unit-test")
    calls=[]
    def fake_render(project,cfg,shot):
        calls.append(shot['shot_id']); out=project/shot['output']; out.parent.mkdir(parents=True,exist_ok=True); out.write_bytes(b'x'*2048); return {'exit_code':0,'command':['fake']}
    monkeypatch.setattr(pipeline_core,"_run_shot",fake_render)
    monkeypatch.setattr('tools.validation.render_output.probe_output',lambda *args,**kwargs:{'valid':True,'frame_count':48})
    first=render_project(root); second=render_project(root)
    assert first['results'][0]['status']=='COMPLETED'
    assert second['results'][0]['status']=='SKIPPED'
    assert len(calls)==len(manifest['shots'])
    m=json.loads((root/'production_manifest.json').read_text()); m['shots'][0]['renderer_config']['props']['title']='Changed'; (root/'production_manifest.json').write_text(json.dumps(m))
    approve_manifest(root,"unit-test-after-edit")
    third=render_project(root)
    assert third['results'][0]['status']=='COMPLETED'
    assert len(calls)==len(manifest['shots'])+1


def test_generated_project_and_manifest_match_json_schemas(tmp_path):
    import jsonschema
    root=make_project(tmp_path/"schema-demo","Schema Demo","preview_540p",{"duration_seconds":2,"width":270,"height":480,"fps":24})
    script=tmp_path/"script.txt"; script.write_text("Schema-backed plan.",encoding="utf-8")
    manifest=build_plan(root,script)
    project_schema=json.loads((pipeline_core.REPO_ROOT/'config/project_schema.json').read_text())
    manifest_schema=json.loads((pipeline_core.REPO_ROOT/'config/scene_schema.json').read_text())
    jsonschema.validate(json.loads((root/'project.json').read_text()),project_schema)
    jsonschema.validate(manifest,manifest_schema)


def test_auto_router_assigns_different_renderers_per_shot(tmp_path):
    root=make_project(tmp_path/'auto','Auto Routes','preview_540p',{'duration_seconds':3,'width':270,'height':480,'fps':24})
    script=tmp_path/'script.txt';script.write_text('Why does the triangle equation work? A character enters the ancient room. A map shows the migration route.',encoding='utf-8')
    m=build_plan(root,script)
    by_text={s['narration']:s['renderer'] for s in m['shots']}
    assert by_text['Why does the triangle equation work?']=='manim'
    # 3D defaults to the sandbox-safe three renderer; blender is an explicit alternative.
    assert by_text['A character enters the ancient room.']=='three'
    assert by_text['A map shows the migration route.']=='remotion'
    three_shot=next(s for s in m['shots'] if s['narration']=='A character enters the ancient room.')
    assert any(a['renderer']=='blender' for a in three_shot.get('renderer_alternatives',[]))
    assert m['planning']['analysis']['planning_mode']=='DETERMINISTIC_RULES_NOT_AI'


def test_human_approval_is_invalidated_by_manifest_edit(tmp_path):
    from tools.pipeline.approval import approve_manifest,validate_approval
    root=make_project(tmp_path/'approve','Approval','preview_540p',{'duration_seconds':2,'width':270,'height':480,'fps':24})
    script=tmp_path/'script.txt';script.write_text('A moving frame.',encoding='utf-8');build_plan(root,script)
    manifest=json.loads((root/'production_manifest.json').read_text())
    assert validate_approval(manifest)
    approve_manifest(root,'reviewer')
    manifest=json.loads((root/'production_manifest.json').read_text());assert validate_approval(manifest)==[]
    manifest['shots'][0]['detailed_visual_direction']='Changed after approval';(root/'production_manifest.json').write_text(json.dumps(manifest))
    assert validate_approval(json.loads((root/'production_manifest.json').read_text()))


def test_asset_content_hash_invalidates_only_referenced_shot(tmp_path):
    from tools.pipeline.fingerprints import compute_shot_fingerprint
    root=make_project(tmp_path/'hash','Hash','preview_540p',{'duration_seconds':2,'width':270,'height':480,'fps':24})
    asset=root/'04_ASSETS/data.json';asset.write_text('{"value":1}',encoding='utf-8')
    cfg=json.loads((root/'project.json').read_text())
    base={'shot_id':'S1','scene_id':'SC001','renderer':'manual','start_frame':0,'end_frame':24,'output':'out/S1.mp4','source':None,'assets':[],'dependencies':['04_ASSETS/data.json'],'props':{}}
    shot2={'shot_id':'S2','scene_id':'SC001','renderer':'manual','start_frame':24,'end_frame':48,'output':'out/S2.mp4','source':None,'assets':[],'dependencies':[],'props':{}}
    before1=compute_shot_fingerprint(base,cfg,root)['sha256'];before2=compute_shot_fingerprint(shot2,cfg,root)['sha256']
    asset.write_text('{"value":2}',encoding='utf-8')
    after1=compute_shot_fingerprint(base,cfg,root)['sha256'];after2=compute_shot_fingerprint(shot2,cfg,root)['sha256']
    assert before1!=after1
    assert before2==after2


def test_v1_manifest_migrates_without_dropping_narration(tmp_path):
    from tools.pipeline.migrations import migrate_manifest
    old={'schema_version':1,'project_name':'Legacy','timeline':{'fps':30,'width':1080,'height':1920,'aspect_ratio':'9:16','duration_seconds':1,'total_frames':30},'shots':[{'shot_id':'S1','start_frame':0,'end_frame':30,'renderer':'remotion','output':'x.mp4','narration':'Preserve me.'}]}
    migrated=migrate_manifest(old)
    assert migrated['schema_version']==2
    assert migrated['shots'][0]['narration']=='Preserve me.'
    assert migrated['approval']['status']=='PENDING'


def test_project_migration_creates_backup_and_v2_defaults(tmp_path):
    from tools.pipeline.migrations import migrate_project
    root=make_project(tmp_path/'migrate','Migrate','preview_540p',{'duration_seconds':2,'width':270,'height':480,'fps':24})
    script=tmp_path/'script.txt';script.write_text('A legacy shot.',encoding='utf-8');manifest=build_plan(root,script)
    legacy={'schema_version':1,'project_name':manifest['project_name'],'timeline':manifest['timeline'],'shots':[{'shot_id':'S001','start_frame':0,'end_frame':48,'renderer':'remotion','output':'08_RENDERS/shots/S001.mp4','narration':'A legacy shot.','description':'Legacy visual'}],'audio_tracks':[],'subtitles':None,'export':manifest['export']}
    (root/'production_manifest.json').write_text(json.dumps(legacy),encoding='utf-8')
    cfg=json.loads((root/'project.json').read_text());cfg.pop('storyboard',None);(root/'project.json').write_text(json.dumps(cfg),encoding='utf-8')
    backup=migrate_project(root)
    migrated=json.loads((root/'production_manifest.json').read_text());newcfg=json.loads((root/'project.json').read_text())
    assert backup and backup.is_file()
    assert migrated['schema_version']==2 and migrated['approval']['status']=='PENDING'
    assert migrated['shots'][0]['narration']=='A legacy shot.'
    assert newcfg['storyboard']['provider']=='local_rules'
