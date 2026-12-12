param([switch]$InstallManim)
$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
Write-Host "Setting up Python test tools in $Root"
py -3.12 -m venv "$Root\.venv"
& "$Root\.venv\Scripts\python.exe" -m pip install --upgrade pip
& "$Root\.venv\Scripts\python.exe" -m pip install -r "$Root\requirements-dev.txt"
if ($InstallManim) {
  Write-Host 'Installing pinned Manim Community renderer dependencies'
  & "$Root\.venv\Scripts\python.exe" -m pip install -r "$Root\requirements-renderers.txt"
}
Write-Host 'Installing pinned Remotion npm dependencies'
pushd "$Root\remotion"
npm ci
popd
Write-Host 'Setup completed. Install Blender, FFmpeg, and Manim separately as described in SETUP.md, then reopen PowerShell so PATH changes apply.'
