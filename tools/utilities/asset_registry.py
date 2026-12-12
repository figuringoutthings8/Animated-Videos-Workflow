"""Small global asset index. Paths are repository-relative; license/provenance are mandatory."""
import argparse, json, re, sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]; REG=ROOT/"assets/asset_register.json"

def load(): return json.loads(REG.read_text(encoding="utf-8"))
def save(data): REG.write_text(json.dumps(data,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
def validate_asset(a, require_file=True):
    issues=[]
    for k in ("asset_id","name","type","path","license","provenance"):
        if not a.get(k): issues.append(f"{k} is required")
    if require_file and a.get("path"):
        p=(ROOT/a["path"]).resolve()
        if ROOT.resolve() not in p.parents and p!=ROOT.resolve(): issues.append("path must remain within repository root")
        elif not p.is_file(): issues.append(f"asset file missing: {a['path']}")
    return issues

def main():
    p=argparse.ArgumentParser(description=__doc__); sub=p.add_subparsers(dest="cmd",required=True)
    a=sub.add_parser("add"); a.add_argument("--id",required=True); a.add_argument("--name",required=True); a.add_argument("--type",required=True); a.add_argument("--path",required=True); a.add_argument("--license",required=True); a.add_argument("--provenance",required=True); a.add_argument("--tags",nargs="*",default=[]); a.add_argument("--version",default="1.0.0")
    s=sub.add_parser("search"); s.add_argument("query")
    sub.add_parser("check")
    args=p.parse_args()
    try: data=load()
    except Exception as e: print(f"Could not read asset register: {e}",file=sys.stderr); return 2
    if args.cmd=="add":
        entry={"asset_id":args.id,"name":args.name,"type":args.type,"path":args.path,"version":args.version,"license":args.license,"provenance":args.provenance,"tags":args.tags,"dependencies":[]}
        issues=validate_asset(entry)
        if any(x["asset_id"]==args.id for x in data["assets"]): issues.append("asset_id already exists")
        if issues: print("INVALID: "+"; ".join(issues),file=sys.stderr); return 2
        data["assets"].append(entry); save(data); print(f"Registered {args.id}"); return 0
    if args.cmd=="search":
        q=args.query.casefold(); found=[a for a in data["assets"] if q in json.dumps(a,ensure_ascii=False).casefold()]
        print(json.dumps(found,indent=2)); return 0
    issues=[]
    ids=set()
    for a in data.get("assets",[]):
        issues += [f"{a.get('asset_id','?')}: {e}" for e in validate_asset(a)]
        if a.get("asset_id") in ids: issues.append(f"duplicate asset_id: {a.get('asset_id')}")
        ids.add(a.get("asset_id"))
    print("ASSET REGISTER OK" if not issues else "ASSET REGISTER INVALID")
    for issue in issues: print(f"- {issue}")
    return 0 if not issues else 2
if __name__=="__main__": raise SystemExit(main())
