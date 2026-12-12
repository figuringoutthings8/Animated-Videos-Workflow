"""Execute inside Blender: print external data-block file dependencies as JSON."""
import glob,json,sys
from pathlib import Path
import bpy
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
if '--output' not in args:raise SystemExit('dependency_scan.py requires -- --output PATH')
out=Path(args[args.index('--output')+1]).resolve()
values=set()
def add(raw,packed=False,library=None):
    if not raw or packed or str(raw).startswith('<'):return
    try:path=Path(bpy.path.abspath(str(raw),library=library)).resolve()
    except Exception:return
    pattern=str(path)
    matches=glob.glob(pattern) if any(x in pattern for x in ('<UDIM>','*','?','[')) else [pattern]
    for item in matches:
        p=Path(item)
        if p.is_file():values.add(str(p))
for image in bpy.data.images:add(image.filepath,bool(getattr(image,'packed_file',None)),getattr(image,'library',None))
for font in bpy.data.fonts:add(getattr(font,'filepath',''),getattr(font,'packed_file',None) is not None,getattr(font,'library',None))
for clip in bpy.data.movieclips:add(getattr(clip,'filepath',''),False,getattr(clip,'library',None))
for sound in bpy.data.sounds:add(getattr(sound,'filepath',''),False,getattr(sound,'library',None))
for library in bpy.data.libraries:add(library.filepath,False)
for cache in bpy.data.cache_files:add(getattr(cache,'filepath',''),False,getattr(cache,'library',None))
out.parent.mkdir(parents=True,exist_ok=True);out.write_text(json.dumps({'blender_version':bpy.app.version_string,'dependencies':sorted(values)},indent=2),encoding='utf-8')
print(f'DEPENDENCY_SCAN_OK {len(values)}')
