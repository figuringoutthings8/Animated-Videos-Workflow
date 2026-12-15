"""Create a new episode project from a saved series profile and generate its draft plan.

This is the repeatable intake step for agent-operated workflows. It never overwrites an
existing episode; review/approval and rendering remain explicit separate pipeline steps.
"""
from __future__ import annotations
import argparse
import json
import re
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO))
from tools.pipeline.core import PipelineError, build_plan, make_project


def _load_profile(path: Path) -> dict:
    try:
        profile = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise PipelineError(f"Cannot read production profile {path}: {exc}") from exc
    if profile.get("profile_schema_version") != 1:
        raise PipelineError("production profile must set profile_schema_version to 1")
    if profile.get("ready") is not True:
        raise PipelineError(f"Production profile is not ready. Complete {path} once and set ready=true; do not guess series settings.")
    required = ["episode_directory", "episode_project_type", "preset", "project"]
    missing = [key for key in required if key not in profile]
    if missing:
        raise PipelineError("Production profile missing: " + ", ".join(missing))
    project = profile["project"]
    needed = ["width", "height", "fps", "duration_seconds", "quality_preset", "language", "animation_style", "tools", "audio", "subtitles", "storyboard", "export"]
    missing = [key for key in needed if key not in project or project[key] is None]
    if missing:
        raise PipelineError("Production profile project settings missing: " + ", ".join(missing))
    rel = Path(profile["episode_directory"])
    if rel.is_absolute() or ".." in rel.parts:
        raise PipelineError("episode_directory must be a safe repository-relative path")
    return profile


def create_episode(repo_root: Path, title: str, script_path: Path, profile_path: Path, renderer: str = "auto") -> tuple[Path, dict]:
    repo_root = repo_root.resolve()
    profile = _load_profile(profile_path)
    script_path = script_path if script_path.is_absolute() else (repo_root / script_path)
    if not script_path.is_file():
        raise PipelineError(f"Script file not found: {script_path}")
    raw = script_path.read_text(encoding="utf-8").strip()
    if not raw:
        raise PipelineError("Script is empty")
    slug = re.sub(r"[^a-zA-Z0-9]+", "-", title.strip().lower()).strip("-")
    if not slug:
        raise PipelineError("Episode title must contain letters or numbers")
    root = (repo_root / profile["episode_directory"] / slug).resolve()
    if repo_root not in root.parents:
        raise PipelineError("Resolved episode path must remain inside the repository")
    p = profile["project"]
    overrides = {key: p[key] for key in ("width", "height", "fps", "duration_seconds", "quality_preset")}
    make_project(root, title.strip(), profile["preset"], overrides, profile["episode_project_type"])
    config_path = root / "project.json"
    cfg = json.loads(config_path.read_text(encoding="utf-8"))
    for key in ("language", "animation_style", "tools", "audio", "subtitles", "storyboard", "render", "export"):
        if key in p:
            cfg[key] = p[key]
    config_path.write_text(json.dumps(cfg, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    # ``agent_enriched`` is a production-profile workflow label, not an installed
    # planner plugin. Use the deterministic local planner as the schema/timing draft;
    # the agent performs the semantic enrichment before the human approval gate.
    provider = p.get("storyboard", {}).get("provider", "local_rules")
    if provider == "agent_enriched":
        provider = "local_rules"
    manifest = build_plan(root, script_path, renderer=renderer, provider_id=provider)
    return root, manifest


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--title", required=True, help="Episode title (agent may infer from the script heading)")
    parser.add_argument("--script", type=Path, required=True, help="Text file containing this episode's script")
    parser.add_argument("--profile", type=Path, default=REPO / "config/production_profile.json")
    parser.add_argument("--renderer", choices=["auto", "remotion", "three", "blender", "manim", "composite", "manual"], default="auto")
    args = parser.parse_args(argv)
    profile = args.profile if args.profile.is_absolute() else (REPO / args.profile)
    try:
        root, manifest = create_episode(REPO, args.title, args.script, profile, args.renderer)
    except (PipelineError, OSError, ValueError, TypeError) as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 2
    print(json.dumps({"project": str(root), "scenes": len(manifest["scenes"]), "shots": len(manifest["shots"]), "planning_mode": manifest["planning"]["mode"], "approval": "PENDING", "next": ["Agent: enrich the draft storyboard and per-shot renderer props", "Human: review/approve storyboard", "Pipeline: validate, doctor, render, assemble, qc"]}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
