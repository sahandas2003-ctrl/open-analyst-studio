# Launch OpenAnalyst Studio (FastAPI/Starlette API + Modern React Web UI)
$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $RepoRoot

$PythonExe = Join-Path $RepoRoot ".venv\Scripts\python.exe"
if (-not (Test-Path $PythonExe)) {
    $PythonExe = "python"
}

Write-Host "Starting OpenAnalyst Studio at http://127.0.0.1:8000 ..." -ForegroundColor Green
& $PythonExe -m src.api.server
