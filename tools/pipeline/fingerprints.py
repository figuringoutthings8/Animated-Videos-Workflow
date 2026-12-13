"""Dependency inventory and content-based SHA-256 shot fingerprints."""
from __future__ import annotations
import ast, hashlib, json, os, re, shutil, subprocess
from functools import lru_cache
from pathlib import Path
from tools.pipeline.core import REPO_ROOT

PATH_KEYS={"path","file","src","source","asset_path","font_file","texture","image","video","audio","data_file","scene_file","model_file","map_file","component_file"}

def _registry_by_id() -> dict[str,dict]:
    p=REPO_ROOT/"assets/asset_register.json"
    try:return {x["asset_id"]:x for x in json.loads(p.read_text(encoding="utf-8")).get("assets",[]) if x.get("asset_id")}
    except Exception:return {}

def _resolve(raw: str, project_root: Path) -> Path:
    p=Path(raw).expanduser()
    if p.is_absolute(): return p.resolve()
    for base in (project_root,REPO_ROOT):
        candidate=(base/p).resolve()
        if candidate.is_file(): return candidate
    return (project_root/p).resolve()

def _resolve_module(module:str,roots:list[Path])->Path|None:
    if not module:return None
    rel=Path(*module.split('.'))
    for root in roots:
        for candidate in (root/rel.with_suffix('.py'),root/rel/'__init__.py'):
            if candidate.is_file():return candidate.resolve()
    return None

def _expand_source_imports(paths:list[Path],project_root:Path)->list[Path]:
    roots=[project_root,REPO_ROOT]
    queue=list(paths);seen=set(paths)
    for _ in range(8):
        if not queue:break
        current=queue.pop(0)
        if current.suffix.lower() not in {'.py','.js','.jsx','.ts','.tsx','.css'}:continue
        try:text=current.read_text(encoding='utf-8')
        except (OSError,UnicodeDecodeError):continue
        candidates=[]
        if current.suffix.lower()=='.py':
            try:tree=ast.parse(text)
            except SyntaxError:continue
            for node in ast.walk(tree):
                if isinstance(node,ast.Import):
                    candidates.extend(_resolve_module(alias.name, [current.parent,*roots]) for alias in node.names)
                elif isinstance(node,ast.ImportFrom) and node.module:
                    candidates.append(_resolve_module(node.module,[current.parent,*roots]))
        else:
            for rel in re.findall(r"(?:from|import)\s+['\"](\.[^'\"]+)['\"]",text):
                base=(current.parent/rel).resolve()
                for path in [base,*(Path(str(base)+ext) for ext in ('.tsx','.ts','.jsx','.js','.css','.json','.svg','.png','.jpg','.jpeg','.webp','.woff','.woff2')),(base/'index.tsx'),(base/'index.ts'),(base/'index.js')]:
                    if path.is_file():candidates.append(path);break
        for candidate in candidates:
            if candidate and candidate.is_file() and candidate not in seen:seen.add(candidate);queue.append(candidate)
    return sorted(seen,key=lambda p:str(p).casefold())

def dependency_inventory(shot: dict, project_root: Path,config:dict|None=None) -> tuple[list[Path],list[str]]:
    raw=[]; registry=_registry_by_id()
    def take(items,required=True):
        for item in items or []:
            if isinstance(item,str):
                entry=registry.get(item); raw.append(entry.get("path") if entry else item)
            elif isinstance(item,dict):
                if item.get("path"):raw.append(item["path"])
                elif item.get("asset_id") in registry:raw.append(registry[item["asset_id"]].get("path"))
                elif item.get("asset_id"):raw.append(item["asset_id"])
    if shot.get("source"):raw.append(shot["source"])
    take(shot.get("assets")); take(shot.get("dependencies"))
    for layer in shot.get("layers",[]):
        if isinstance(layer,dict) and layer.get("path"):raw.append(layer["path"])
        elif isinstance(layer,str):raw.append(layer)
    def walk(value,key=""):
        if isinstance(value,dict):
            for k,v in value.items():
                if k.casefold() in PATH_KEYS and isinstance(v,str):raw.append(v)
                else:walk(v,k)
        elif isinstance(value,list):
            for x in value:walk(x,key)
    walk(shot.get("renderer_config",{})); walk(shot.get("props",{}))
    for token in shot.get("command",[]):
        if isinstance(token,str):
            p=Path(token)
            if p.suffix and not p.name.startswith("-") and not token.startswith("-"):raw.append(token)
    renderer=shot.get("renderer")
    if renderer in {"remotion","three"}:
        raw.extend(["remotion/package.json","remotion/package-lock.json"])
        raw.extend(str(p.relative_to(REPO_ROOT)) for p in (REPO_ROOT/"remotion/src").rglob("*") if p.is_file())
        raw.append("remotion/render.mjs")
    elif renderer=="blender":raw.extend(["tools/blender/runner.py","tools/blender/dependency_scan.py","tools/pipeline/renderers/blender.py"])
    elif renderer=="manim":raw.extend(["tools/pipeline/renderers/manim.py","tools/manim/scene_config.py"])
    elif renderer=="composite":raw.extend(["tools/pipeline/renderers/composite.py"])
    paths=[]; missing=[]; seen=set()
    for ref in raw:
        if not ref:continue
        path=_resolve(str(ref),project_root)
        if path in seen:continue
        seen.add(path)
        if path.is_file():paths.append(path)
        else:missing.append(str(ref))
    source=Path(shot.get('source') or '')
    if not source.is_absolute():source=project_root/source
    if shot.get('renderer')=='blender' and source.suffix.lower()=='.blend' and source.is_file():
        requested=(config or {}).get('render',{}).get('blender_executable') or os.environ.get('BLENDER_EXE') or shutil.which('blender')
        if requested:
            import tempfile
            scanner=REPO_ROOT/'tools/blender/dependency_scan.py'
            with tempfile.TemporaryDirectory(prefix='blend-deps-') as tmp:
                output=Path(tmp)/'deps.json'
                try:
                    scan=subprocess.run([str(requested),'--background',str(source.resolve()),'--python',str(scanner),'--','--output',str(output)],capture_output=True,text=True,timeout=90)
                    if scan.returncode==0 and output.is_file():
                        for raw_path in json.loads(output.read_text(encoding='utf-8')).get('dependencies',[]):
                            p=Path(raw_path).resolve()
                            if p.is_file() and p not in paths:paths.append(p)
                    else:missing.append(f"Blender linked-resource scan failed for {source}: {(scan.stderr or scan.stdout)[-250:]}")
                except Exception as exc:missing.append(f"Blender linked-resource scan failed for {source}: {exc}")
    paths=_expand_source_imports(paths,project_root)
    return sorted(paths,key=lambda p:str(p).casefold()),sorted(set(missing))

def collect_dependency_paths(shot:dict,project_root:Path)->list[Path]:return dependency_inventory(shot,project_root)[0]

@lru_cache(maxsize=32)
def _version_for_executable(executable:str,renderer:str)->str:
    try:
        p=subprocess.run([executable,"--version"],capture_output=True,text=True,timeout=15)
        return f"{renderer}:{(p.stdout or p.stderr).strip()}"
    except Exception as e:return f"{renderer}:version-error:{type(e).__name__}"

def renderer_version(renderer:str,config:dict|None=None)->str:
    if renderer=="composite":
        exe=(config or {}).get('render',{}).get('ffmpeg_executable') or shutil.which('ffmpeg')
        return _version_for_executable(str(exe),"ffmpeg") if exe else "ffmpeg:unavailable"
    if renderer in {"remotion","three"}:
        try:
            p=json.loads((REPO_ROOT/"remotion/package.json").read_text()); node=shutil.which("node") or os.environ.get("NODE_EXE","missing")
            node_ver=subprocess.run([node,"--version"],capture_output=True,text=True,timeout=10).stdout.strip() if shutil.which(node) else "unavailable"
            three_ver=f";three:{p['dependencies'].get('three')};@remotion/three:{p['dependencies'].get('@remotion/three')}" if renderer=="three" else ""
            return f"node:{node_ver};remotion:{p['dependencies'].get('remotion')};renderer:{p['dependencies'].get('@remotion/renderer')}{three_ver}"
        except Exception:return "remotion-version-unavailable"
    executable=(config or {}).get("render",{}).get(f"{renderer}_executable") or os.environ.get(f"{renderer.upper()}_EXE") or shutil.which(renderer)
    if not executable:return f"{renderer}:unavailable"
    return _version_for_executable(str(executable),renderer)

def file_fingerprint(path:Path)->dict:
    h=hashlib.sha256(); size=0
    with path.open("rb") as f:
        for block in iter(lambda:f.read(1024*1024),b""):
            size+=len(block);h.update(block)
    st=path.stat()
    try:relative=path.resolve().relative_to(REPO_ROOT.resolve()).as_posix()
    except ValueError:relative=str(path.resolve())
    return {"path":relative,"size_bytes":size,"mtime_ns":st.st_mtime_ns,"sha256":h.hexdigest()}

def compute_shot_fingerprint(shot:dict,config:dict,project_root:Path)->dict:
    paths,missing=dependency_inventory(shot,project_root,config)
    if missing:raise FileNotFoundError("Missing shot dependencies: "+", ".join(missing))
    clean={k:v for k,v in shot.items() if k not in {"render_status","status","checkpoint","fingerprint"}}
    keys=("width","height","aspect_ratio","fps","animation_style","quality_preset","render")
    relevant={k:config.get(k) for k in keys}
    deps=[file_fingerprint(p) for p in paths]; renderer=shot.get("renderer","unknown"); version=renderer_version(renderer,config)
    if renderer=="composite" and shot.get("renderer_config",{}).get("ffmpeg"):
        version=_version_for_executable(str(shot["renderer_config"]["ffmpeg"]),"ffmpeg")
    payload={"shot":clean,"project_settings":relevant,"renderer_version":version,"dependencies":deps}
    canonical=json.dumps(payload,sort_keys=True,separators=(",",":"),ensure_ascii=False).encode("utf-8")
    return {"sha256":hashlib.sha256(canonical).hexdigest(),"renderer_version":version,"dependencies":deps}

def project_fingerprints(manifest:dict,config:dict,project_root:Path)->dict:
    return {shot["shot_id"]:compute_shot_fingerprint(shot,config,project_root) for shot in manifest.get("shots",[])}
