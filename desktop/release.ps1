<#
  TT - Teaching Tools: Windows-App bauen oder veroeffentlichen (nach foliantica).
  Aufruf ueber release.bat im Repo.

    [1] Nur bauen   -> build.ps1 (Installer lokal in desktop\dist, kein Git)
    [2] Release     -> Version in desktop\package.json erhoehen, optional lokal
                       testbauen, committen, Tag vX.Y.Z, pushen. GitHub Actions
                       (.github\workflows\desktop-release.yml) baut dann den
                       Installer und haengt ihn an ein GitHub-Release.

  build.ps1 bleibt ohne Rueckfragen, weil die Actions es direkt aufrufen.
#>

$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot

Write-Host ''
Write-Host '============================================================'
Write-Host '  TT - Teaching Tools  -  Build / Release (Windows-App)'
Write-Host '============================================================'
Write-Host ''
Write-Host '  [1] Nur bauen   -> Installer lokal, kein Versionssprung, kein Push'
Write-Host '  [2] Release     -> Version erhoehen, committen, taggen, pushen'
Write-Host '  [Q] Abbrechen'
Write-Host ''
$choice = Read-Host 'Auswahl [1/2/Q]'
if ($choice -match '^[Qq]$') { exit 0 }
if ($choice -eq '1') {
    & "$PSScriptRoot\build.ps1"
    exit $LASTEXITCODE
}
if ($choice -ne '2') { Write-Host 'Ungueltige Auswahl.'; exit 1 }

foreach ($tool in 'node', 'npm', 'git') {
    if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { Write-Host "[ERROR] $tool fehlt."; exit 1 }
}

Set-Location $Root

# -- Sauberer Stand auf einem Zweig -------------------------------------------
$dirty = git status --porcelain
if ($dirty) {
    Write-Host ''
    Write-Host '[ERROR] Es gibt nicht committete Aenderungen - erst committen:'
    Write-Host ($dirty -join "`n")
    exit 1
}
$branch = (git rev-parse --abbrev-ref HEAD).Trim()
if ($branch -eq 'HEAD') { Write-Host '[ERROR] Kein Zweig ausgecheckt (detached HEAD).'; exit 1 }

# -- Neue Version waehlen ------------------------------------------------------
$pkg = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'package.json') -Raw | ConvertFrom-Json
$current = $pkg.version
$parts = $current -split '\.'
[int]$major = $parts[0]; [int]$minor = $parts[1]; [int]$patch = $parts[2]

Write-Host ''
Write-Host "  Aktuelle Version: v$current   (Zweig $branch)"
Write-Host ''
Write-Host "  [1] Patch  (Fehlerbehebungen)  -> v$major.$minor.$($patch + 1)"
Write-Host "  [2] Minor  (neue Funktionen)   -> v$major.$($minor + 1).0"
Write-Host "  [3] Major  (grosse Umbauten)   -> v$($major + 1).0.0"
Write-Host '  [Q] Abbrechen'
Write-Host ''
switch (Read-Host 'Auswahl [1/2/3/Q]') {
    { $_ -match '^[Qq]$' } { exit 0 }
    '1' { $patch++ }
    '2' { $minor++; $patch = 0 }
    '3' { $major++; $minor = 0; $patch = 0 }
    default { Write-Host 'Ungueltige Auswahl.'; exit 1 }
}
$new = "$major.$minor.$patch"
$tag = "v$new"
if (git tag --list $tag) { Write-Host "[ERROR] Tag $tag gibt es schon."; exit 1 }

Write-Host ''
Write-Host "  Neue Version: $tag"
if ((Read-Host 'Weiter? [J/N]') -notmatch '^[JjYy]$') { exit 0 }
$msg = Read-Host 'Commit-Nachricht (leer = Standard)'
if ([string]::IsNullOrWhiteSpace($msg)) { $msg = "chore(desktop): Release $tag" }

# -- Version setzen (npm schreibt package.json und package-lock.json) ---------
Write-Host ''
Write-Host '[1/4] Version setzen...'
Push-Location $PSScriptRoot
npm version $new --no-git-tag-version --allow-same-version | Out-Null
$rc = $LASTEXITCODE
Pop-Location
if ($rc -ne 0) { Write-Host '[ERROR] npm version fehlgeschlagen'; exit 1 }

# -- Optional: lokal testbauen, bevor der Tag rausgeht --------------------------
Write-Host '[2/4] Testbau...'
if ((Read-Host 'Vorher lokal testbauen (entpackte App, ca. 15 min)? [J/n]') -notmatch '^[Nn]$') {
    & "$PSScriptRoot\build.ps1" -NoInstaller
    if ($LASTEXITCODE -ne 0) {
        Write-Host '[ERROR] Testbau fehlgeschlagen - Version wird zurueckgesetzt.'
        git checkout -- desktop/package.json desktop/package-lock.json
        exit 1
    }
    Set-Location $Root
}

# -- Commit + Tag ----------------------------------------------------------------
Write-Host '[3/4] Commit und Tag...'
git add desktop/package.json desktop/package-lock.json
git commit -m $msg
if ($LASTEXITCODE -ne 0) { Write-Host '[ERROR] Commit fehlgeschlagen'; exit 1 }
git tag -a $tag -m $tag

# -- Push (nur dieser Tag, keine anderen lokalen Tags) ---------------------------
Write-Host '[4/4] Push zu GitHub...'
git push origin $branch
if ($LASTEXITCODE -ne 0) { Write-Host '[ERROR] Push des Zweigs fehlgeschlagen'; exit 1 }
git push origin $tag
if ($LASTEXITCODE -ne 0) { Write-Host "[ERROR] Push des Tags fehlgeschlagen (lokal angelegt: $tag)"; exit 1 }

$repo = ((git remote get-url origin) -replace '\.git$', '') -replace '^git@github\.com:', 'https://github.com/'
Write-Host ''
Write-Host '============================================================'
Write-Host "  $tag veroeffentlicht - GitHub Actions baut jetzt den Installer."
Write-Host "  Fortschritt: $repo/actions"
Write-Host "  Danach:      $repo/releases/tag/$tag"
Write-Host '============================================================'
