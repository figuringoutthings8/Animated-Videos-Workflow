"""Build 3D model assets with Sculta — the Blender-free modeling path.

Sculta (`sculta-3d` on npm) is a ~1.7 MB pure-Rust / ~0.8 MB WASM headless 3D polyhedral
modeling engine built for AI agents. Declarative ``Sculta-Pipe`` scripts produce watertight
GLB/OBJ/STL meshes plus zero-GPU studio PNG previews and SVG blueprints. It runs anywhere
Node.js runs — including agent sandboxes where Blender cannot be installed.

Typical use (from the repository root)::

    python3 tools/models/sculta.py build EPISODE/04_ASSETS/models/pedestal.sculta \
        --render EPISODE/04_ASSETS/models/pedestal.png

    python3 tools/models/sculta.py doctor

The generated GLB becomes a shot dependency through ``renderer_config.props.scene.objects[].model_file``
on ``three`` shots; SHA-256 fingerprints then invalidate only the shots that use a changed model.

Notes:
- The Sculta CLI itself is GPL-3.0-or-later; record the tool, version, script path and script
  hash in ``assets/asset_register.json`` provenance when registering a produced model.
- This module has no third-party Python dependencies; it shells out to the pinned npm package.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import shutil
import subprocess
import sys
import time
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]

# Pinned for reproducible model builds. Bump deliberately and re-verify example builds.
SCULTA_PIN = "sculta-3d@0.4.6"


class ScultaError(RuntimeError):
    """Raised when Sculta cannot be resolved or a build fails."""


def resolve_command() -> list[str]:
    """Return the command prefix used to invoke Sculta.

    Preference order: ``SCULTA_EXE`` env override → pinned ``npx`` package (reproducible,
    zero-install) → a locally installed ``sculta`` binary (offline fallback).
    """
    override = __import__("os").environ.get("SCULTA_EXE")
    if override:
        return [override]
    npx = shutil.which("npx")
    if npx:
        return [npx, "-y", SCULTA_PIN]
    local = shutil.which("sculta")
    if local:
        return [local]
    raise ScultaError(
        "Sculta not found: install Node.js (npx) to run the pinned "
        f"{SCULTA_PIN} package, or put `sculta` on PATH, or set SCULTA_EXE."
    )


def build(
    script_path: Path | str,
    out_glb: Path | str | None = None,
    render_png: Path | str | None = None,
    draw_svg: Path | str | None = None,
    strict: bool = True,
    timeout: float = 180.0,
) -> dict:
    """Run one Sculta build: ``.sculta`` script → GLB (+ optional PNG preview / SVG blueprint).

    Returns a provenance dict suitable for logging or ``assets/asset_register.json`` entries.
    Raises :class:`ScultaError` on failure; stdout/stderr tail is included in the message.
    """
    script = Path(script_path).expanduser()
    if not script.is_absolute():
        script = Path.cwd() / script
    if not script.is_file():
        raise ScultaError(f"Sculta script not found: {script}")
    glb = Path(out_glb) if out_glb else script.with_suffix(".glb")
    if not glb.is_absolute():
        glb = Path.cwd() / glb
    png = Path(render_png) if render_png else None
    svg = Path(draw_svg) if draw_svg else None
    if png and not png.is_absolute():
        png = Path.cwd() / png
    if svg and not svg.is_absolute():
        svg = Path.cwd() / svg

    cmd = resolve_command() + ["eval"]
    if strict:
        cmd.append("--strict")
    cmd += ["--out", str(glb)]
    if png:
        cmd += ["--render", str(png)]
    if svg:
        cmd += ["--draw", str(svg)]
    cmd.append(str(script))

    glb.parent.mkdir(parents=True, exist_ok=True)
    if png:
        png.parent.mkdir(parents=True, exist_ok=True)
    if svg:
        svg.parent.mkdir(parents=True, exist_ok=True)

    started = time.time()
    try:
        proc = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            timeout=timeout,
            cwd=str(script.parent),
        )
    except subprocess.TimeoutExpired as exc:
        raise ScultaError(f"Sculta eval timed out after {timeout}s: {script}") from exc
    log = ((proc.stdout or "") + (proc.stderr or "")).strip()
    if proc.returncode != 0:
        raise ScultaError(
            f"Sculta eval exited {proc.returncode} for {script}:\n{log[-1200:]}"
        )
    if not glb.is_file():
        raise ScultaError(
            f"Sculta reported success but produced no GLB at {glb}:\n{log[-800:]}"
        )
    if png and not png.is_file():
        raise ScultaError(f"Sculta reported success but produced no PNG at {png}")
    if svg and not svg.is_file():
        raise ScultaError(f"Sculta reported success but produced no SVG at {svg}")

    script_bytes = script.read_bytes()
    return {
        "tool": "sculta",
        "package": SCULTA_PIN,
        "script": str(script),
        "script_sha256": hashlib.sha256(script_bytes).hexdigest(),
        "glb": str(glb),
        "glb_bytes": glb.stat().st_size,
        "render_png": str(png) if png else None,
        "draw_svg": str(svg) if svg else None,
        "command": cmd,
        "exit_code": proc.returncode,
        "elapsed_seconds": round(time.time() - started, 3),
        "stdout_tail": log[-500:],
    }


def doctor() -> dict:
    """Report whether Sculta can run in this environment (no build performed)."""
    result: dict = {"package": SCULTA_PIN, "available": False, "detail": ""}
    try:
        cmd = resolve_command()
    except ScultaError as exc:
        result["detail"] = str(exc)
        return result
    result["command"] = cmd
    try:
        # `eval` with no script prints usage and exits non-zero; we only need the engine to load.
        probe = subprocess.run(
            cmd + ["spec"], capture_output=True, text=True, timeout=60
        )
        text = ((probe.stdout or "") + (probe.stderr or "")).strip()
        result["available"] = True
        result["detail"] = text.splitlines()[0] if text else "sculta responds"
        result["spec_chars"] = len(probe.stdout or "")
    except (OSError, subprocess.TimeoutExpired) as exc:
        result["detail"] = f"Sculta invocation failed: {exc}"
    return result


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    sub = parser.add_subparsers(dest="command", required=True)

    build_p = sub.add_parser("build", help="Build a GLB (and optional PNG/SVG) from a .sculta script")
    build_p.add_argument("script", type=Path, help="Path to the .sculta model script")
    build_p.add_argument("--out", type=Path, default=None, help="Output .glb path (default: script with .glb suffix)")
    build_p.add_argument("--render", type=Path, default=None, help="Also write a studio PNG preview")
    build_p.add_argument("--draw", type=Path, default=None, help="Also write a dimensioned SVG blueprint")
    build_p.add_argument("--no-strict", action="store_true", help="Disable strict manifold checking")
    build_p.add_argument("--timeout", type=float, default=180.0, help="Seconds before the build is aborted")
    build_p.add_argument("--json", action="store_true", help="Print provenance as JSON only")

    sub.add_parser("doctor", help="Report whether Sculta is runnable here")

    args = parser.parse_args(argv)
    try:
        if args.command == "doctor":
            report = doctor()
            print(json.dumps(report, indent=2))
            return 0 if report["available"] else 2
        provenance = build(
            args.script,
            out_glb=args.out,
            render_png=args.render,
            draw_svg=args.draw,
            strict=not args.no_strict,
            timeout=args.timeout,
        )
        if getattr(args, "json", False):
            print(json.dumps(provenance, indent=2))
        else:
            print(f"OK {provenance['glb']} ({provenance['glb_bytes']} bytes)")
            if provenance["render_png"]:
                print(f"preview: {provenance['render_png']}")
            if provenance["draw_svg"]:
                print(f"blueprint: {provenance['draw_svg']}")
        return 0
    except ScultaError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
