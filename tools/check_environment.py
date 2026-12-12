#!/usr/bin/env python3
"""Report local animation tools and basic host capacity; does not install anything."""
import os, platform, shutil, subprocess, sys

def run(label, cmd):
    exe = shutil.which(cmd[0])
    if not exe:
        print(f"{label}: NOT FOUND on PATH")
        return
    try:
        p = subprocess.run(cmd, capture_output=True, text=True, timeout=15)
        out = (p.stdout or p.stderr).strip().splitlines()
        print(f"{label}: {out[0] if out else 'present'} (exit {p.returncode})")
    except Exception as e:
        print(f"{label}: present; version check failed: {e}")

print(f"Python: {sys.version.split()[0]} | {platform.platform()}")
print(f"Logical CPUs: {os.cpu_count()}")
for executable, args in [("blender", ["--version"]), ("manim", ["--version"]), ("ffmpeg", ["-version"]), ("ffprobe", ["-version"]), ("node", ["--version"]), ("npm", ["--version"]), ("git", ["--version"]), ("nvidia-smi", [])]:
    run(executable, [executable, *args])
try:
    st = os.statvfs(os.path.expanduser("~"))
    print(f"Free space at home: {st.f_bavail * st.f_frsize / (1024**3):.1f} GiB")
except OSError as e:
    print(f"Free space: unavailable ({e})")
try:
    from importlib.metadata import version
    print(f"Manim Community package: {version('manim')}")
except Exception as e:
    print(f"Manim Community package: unavailable ({e})")
pkg=os.path.join(os.path.dirname(__file__), "..", "remotion", "node_modules", "remotion", "package.json")
try:
    import json
    with open(pkg, encoding="utf-8") as f: print(f"Remotion installed: {json.load(f).get('version','unknown')}")
except Exception:
    print("Remotion installed: not detected in remotion/node_modules")
print("Note: GPU and RAM checks are best-effort; verify on the actual render workstation.")
