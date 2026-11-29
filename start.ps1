<#
  GetPaneled one-step launcher (Windows PowerShell 5.1+).
  Installs dependencies, creates .env, starts Docker + Postgres, applies migrations, then runs the app.

    .\start.ps1           # development server (hot reload)
    .\start.ps1 -Prod     # production build + server
    .\start.ps1 -Port 3001
    .\start.ps1 -Stop     # stop the database container
    .\start.ps1 -NoBrowser
#>
param([switch]$Prod, [int]$Port = 3000, [switch]$Stop, [switch]$NoBrowser)

# Not "Stop": in PowerShell 5.1 that turns native commands' stderr output into fatal errors. Failures go through Run/Fail.
$ErrorActionPreference = "Continue"
Set-Location -Path $PSScriptRoot

function Step($msg) { Write-Host "`n==> $msg" -ForegroundColor Cyan }
function Fail($msg) { Write-Host "`nERROR: $msg" -ForegroundColor Red; exit 1 }
function Has($cmd) { [bool](Get-Command $cmd -ErrorAction SilentlyContinue) }
# Native commands don't throw on failure; check their exit code.
function Run($exe, [string[]]$argv) { & $exe @argv; if ($LASTEXITCODE -ne 0) { Fail "'$exe $($argv -join ' ')' failed (exit $LASTEXITCODE)." } }

if ($Stop) { Step "Stopping the database"; Run docker @("compose", "stop", "db"); exit 0 }

Step "Checking prerequisites"
if (-not (Has node)) { Fail "Node.js is not installed. Get Node 22+ from https://nodejs.org" }
if (-not (Has pnpm)) {
  Write-Host "pnpm not found; enabling it through corepack..."
  Run corepack @("enable", "pnpm")
  if (-not (Has pnpm)) { Fail "Couldn't enable pnpm. Install it with: npm install -g pnpm" }
}
if (-not (Has docker)) { Fail "Docker is not installed. Get Docker Desktop from https://www.docker.com/products/docker-desktop" }

if (-not (Test-Path ".env")) {
  Step "Creating .env from .env.example"
  Copy-Item ".env.example" ".env" -ErrorAction Stop
}

# Reinstall when dependencies are missing or the lockfile changed since the last install.
$stamp = "node_modules\.pnpm\lock.yaml"
if (-not (Test-Path $stamp) -or (Get-Item "pnpm-lock.yaml").LastWriteTime -gt (Get-Item $stamp).LastWriteTime) {
  Step "Installing dependencies"
  Run pnpm @("install", "--frozen-lockfile")
}

Step "Starting Docker"
docker info *> $null
if ($LASTEXITCODE -ne 0) {
  $desktop = "$env:ProgramFiles\Docker\Docker\Docker Desktop.exe"
  if (-not (Test-Path $desktop)) { Fail "Docker isn't running and Docker Desktop wasn't found. Start Docker manually and re-run." }
  Start-Process $desktop
  Write-Host "Waiting for Docker Desktop (up to 3 minutes)..."
  $deadline = (Get-Date).AddMinutes(3)
  do { Start-Sleep -Seconds 3; docker info *> $null } until ($LASTEXITCODE -eq 0 -or (Get-Date) -gt $deadline)
  if ($LASTEXITCODE -ne 0) { Fail "Docker didn't start in time. Open Docker Desktop, wait until it says 'running', then re-run." }
}

Step "Starting the database"
Run docker @("compose", "up", "-d", "db")
$deadline = (Get-Date).AddSeconds(60)
do { Start-Sleep -Seconds 1; docker compose exec -T db pg_isready -U getpaneled *> $null } until ($LASTEXITCODE -eq 0 -or (Get-Date) -gt $deadline)
if ($LASTEXITCODE -ne 0) { Fail "The database didn't become ready. See: docker compose logs db" }

Step "Applying database migrations"
Run pnpm @("exec", "prisma", "migrate", "deploy")
Run pnpm @("exec", "prisma", "generate")

# AI check (warning only: the app runs, but analysis needs a working provider).
$provider = (Select-String -Path ".env" -Pattern '^\s*AI_PROVIDER\s*=\s*"?([^"\s]+)' -ErrorAction SilentlyContinue | Select-Object -First 1)
$provider = if ($provider) { $provider.Matches[0].Groups[1].Value } else { "claude-cli" }
if ($provider -eq "claude-cli" -and -not (Has claude)) {
  Write-Host "WARNING: AI_PROVIDER is claude-cli but the 'claude' CLI wasn't found. Install Claude Code and sign in, or set AI_PROVIDER=anthropic with an API key in .env." -ForegroundColor Yellow
}
if ($provider -eq "anthropic" -and -not (Select-String -Path ".env" -Pattern '^\s*ANTHROPIC_API_KEY\s*=\s*"?sk-' -Quiet)) {
  Write-Host "WARNING: AI_PROVIDER is anthropic but ANTHROPIC_API_KEY isn't set in .env." -ForegroundColor Yellow
}

$url = "http://localhost:$Port"
# Open the browser once the server answers, without blocking the server's console output.
if (-not $NoBrowser) {
  Start-Job -ScriptBlock {
    param($u)
    for ($i = 0; $i -lt 180; $i++) {
      try { Invoke-WebRequest -Uri "$u/login" -UseBasicParsing -TimeoutSec 2 | Out-Null; Start-Process $u; return } catch { Start-Sleep -Seconds 1 }
    }
  } -ArgumentList $url | Out-Null
}

if ($Prod) {
  Step "Building for production"
  Run pnpm @("build")
  Step "GetPaneled is starting at $url (Ctrl+C to stop; the database keeps running, stop it with .\start.ps1 -Stop)"
  Run pnpm @("start", "-p", "$Port")
} else {
  Step "GetPaneled is starting at $url (Ctrl+C to stop; the database keeps running, stop it with .\start.ps1 -Stop)"
  Run pnpm @("dev", "-p", "$Port")
}
