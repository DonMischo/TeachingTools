<#
  TT - Teaching Tools als Windows-App bauen (Electron, ohne Docker).
  Aufruf ueber build.bat im Repo. Ergebnis:
    desktop\dist\win-unpacked\TT - Teaching Tools.exe   (zum Ausprobieren)
    desktop\dist\TT - Teaching Tools Setup *.exe          (Installer, pro Benutzer)

  Schritte
    1. Electron-Abhaengigkeiten (inkl. PostgreSQL-Binaries fuer Windows x64)
    2. Next.js standalone bauen und nach desktop\stage\web legen
    3. Python 3.12 (x64, portabel) + api\requirements.txt nach desktop\stage\python
    4. api\, data\, features.yml aus dem letzten Commit nach desktop\stage\server
    5. Electron-App entpackt bauen, dann den Installer

  Voraussetzungen: Node.js 20+, git, uv (wird bei Bedarf installiert).
  -NoInstaller hoert nach Schritt 5a (entpackte App) auf.
#>
param([switch]$NoInstaller)

$ErrorActionPreference = 'Stop'
$Desktop = $PSScriptRoot
$Root = Split-Path -Parent $Desktop
$Stage = Join-Path $Desktop 'stage'
# Muss zu API_PORT in desktop\main.js passen: next build schreibt die /api-Rewrites fest.
$ApiPort = 18339

function Write-Step($m) { Write-Host "`n==> $m" -ForegroundColor Cyan }
function Fail($m) { Write-Host "ERROR: $m" -ForegroundColor Red; exit 1 }
function Invoke-Checked($what) { if ($LASTEXITCODE -ne 0) { Fail "$what fehlgeschlagen (Code $LASTEXITCODE)" } }

foreach ($tool in 'node', 'npm', 'git') {
    if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { Fail "$tool fehlt. Node.js 20+ und git installieren." }
}
$uv = Get-Command uv -ErrorAction SilentlyContinue
if (-not $uv) {
    Write-Step 'uv fehlt - installiere uv (https://astral.sh/uv)'
    Invoke-RestMethod 'https://astral.sh/uv/install.ps1' | Invoke-Expression
    $env:PATH = "$env:USERPROFILE\.local\bin;$env:PATH"
    $uv = Get-Command uv -ErrorAction SilentlyContinue
    if (-not $uv) { Fail 'uv konnte nicht installiert werden.' }
}
if (git -C $Root status --porcelain -- api data features.yml frontend) {
    Write-Host 'WARN: Nicht committete Aenderungen in api/data/frontend. api und data kommen aus dem letzten Commit, das Frontend aus dem Arbeitsstand.' -ForegroundColor Yellow
}

if (Test-Path $Stage) { Remove-Item -Recurse -Force $Stage }
New-Item -ItemType Directory $Stage | Out-Null

# --- 1. Electron-Abhaengigkeiten -------------------------------------------------
Write-Step '[1/5] Electron-Abhaengigkeiten'
Set-Location $Desktop
# --cpu/--os: auch auf ARM-Windows die x64-Binaries von PostgreSQL holen (die App ist x64)
npm install --cpu=x64 --os=win32 --no-audit --no-fund
Invoke-Checked 'npm install (desktop)'

# --- 2. Next.js standalone ------------------------------------------------------
Write-Step '[2/5] Next.js standalone bauen (dauert einige Minuten)'
Set-Location (Join-Path $Root 'frontend')
npm install --legacy-peer-deps --no-audit --no-fund
Invoke-Checked 'npm install (frontend)'
node scripts/fetch-snap.mjs
if ($LASTEXITCODE -ne 0) { Write-Host 'WARN: Snap! nicht geladen - /tools/snap bleibt in der App leer.' -ForegroundColor Yellow }
$env:NEXT_STANDALONE = '1'
$env:API_HOST = '127.0.0.1'
$env:API_PORT = "$ApiPort"
$env:NEXT_SKIP_TYPECHECK = '1'
try {
    npx next build
    Invoke-Checked 'next build'
}
finally {
    Remove-Item Env:NEXT_STANDALONE, Env:API_HOST, Env:API_PORT, Env:NEXT_SKIP_TYPECHECK -ErrorAction SilentlyContinue
}
$sa = '.next\standalone'
if (Test-Path "$sa\frontend\server.js") { $sa = "$sa\frontend" }   # verschachtelt, falls Next die Repo-Wurzel als Workspace nimmt
if (-not (Test-Path "$sa\server.js")) { Fail 'server.js fehlt in .next\standalone' }
$web = Join-Path $Stage 'web'
Copy-Item $sa $web -Recurse
Copy-Item '.next\static' "$web\.next\static" -Recurse
# public\ nur mit Dateien aus dem Repo (keine schuleigenen Logos), dazu Snap! (nicht im Repo)
New-Item -ItemType Directory "$web\public" | Out-Null
$tarFile = Join-Path $Stage 'public.tar'
git -C $Root archive -o $tarFile HEAD frontend/public
Invoke-Checked 'git archive (public)'
tar -xf $tarFile -C $web --strip-components=1
Invoke-Checked 'public entpacken'
Remove-Item $tarFile
if (Test-Path 'public\snap') { Copy-Item 'public\snap' "$web\public\snap" -Recurse }
# Der Standalone-Build soll nicht von einem spaeteren nativen Start weiterbenutzt werden.
Remove-Item '.next\BUILD_ID' -ErrorAction SilentlyContinue

# --- 3. Python ------------------------------------------------------------------
Write-Step '[3/5] Python 3.12 (x64) mit den API-Paketen'
$pyVersion = 'cpython-3.12-windows-x86_64-none'
& $uv.Source python install $pyVersion
Invoke-Checked 'uv python install'
$pyExe = (& $uv.Source python find --managed-python $pyVersion).Trim()
Invoke-Checked 'uv python find'
$py = Join-Path $Stage 'python'
Copy-Item (Split-Path $pyExe) $py -Recurse
# Die uv-Python ist als "extern verwaltet" markiert; unsere Kopie gehoert uns.
Get-ChildItem $py -Recurse -Filter 'EXTERNALLY-MANAGED' | Remove-Item -Force
& "$py\python.exe" -m ensurepip --upgrade
Invoke-Checked 'ensurepip'
# pypandoc_binary: pandoc fuer die DOCX-Exporte gleich mit (im Container kommt es per apt)
& "$py\python.exe" -m pip install --no-cache-dir --disable-pip-version-check -r (Join-Path $Root 'api\requirements.txt') pypandoc_binary
Invoke-Checked 'pip install'

# --- 4. Server-Vorlage ----------------------------------------------------------
Write-Step '[4/5] api, data, features.yml, Modul-Manifeste (aus HEAD - keine lokalen Schuldaten)'
$server = Join-Path $Stage 'server'
New-Item -ItemType Directory $server | Out-Null
$tarFile = Join-Path $Stage 'server.tar'
git -C $Root archive -o $tarFile HEAD api data features.yml frontend/src/module
Invoke-Checked 'git archive (server)'
tar -xf $tarFile -C $server
Invoke-Checked 'Server-Dateien entpacken'
Remove-Item $tarFile
Remove-Item -Recurse -Force "$server\api\tests" -ErrorAction SilentlyContinue
# Kennung des Builds: neue api\ wird beim naechsten App-Start uebernommen
"$(git -C $Root rev-parse --short HEAD) $(Get-Date -Format s)" | Set-Content "$server\BUILD" -Encoding ascii

# --- 5. Electron ----------------------------------------------------------------
Set-Location $Desktop
# App-Symbol aus frontend\src\app\icon.svg (sharp liegt im Frontend)
node -e "require(process.argv[1])(process.argv[2], { density: 600 }).resize(512, 512).png().toFile(process.argv[3])" (Join-Path $Root 'frontend\node_modules\sharp') (Join-Path $Root 'frontend\src\app\icon.svg') (Join-Path $Stage 'icon.png')
Invoke-Checked 'Symbol rendern'
Write-Step '[5/5] Electron-App (entpackt)'
npx electron-builder --win --x64 --dir --publish never
Invoke-Checked 'electron-builder --dir'
Write-Host "  > $Desktop\dist\win-unpacked\TT - Teaching Tools.exe"
if ($NoInstaller) { exit 0 }

Write-Step '[5/5] Installer'
npx electron-builder --win --x64 --publish never
Invoke-Checked 'electron-builder'
Write-Host ''
Write-Host 'Fertig:' -ForegroundColor Green
Write-Host "  App        $Desktop\dist\win-unpacked\TT - Teaching Tools.exe"
Write-Host "  Installer  $Desktop\dist\*.exe"
