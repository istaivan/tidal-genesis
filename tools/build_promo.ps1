# tools/build_promo.ps1 — Clean End-to-End Promo v4.00 Pack Builder (300s MP4s + 58 Catty + 15 Steam + verify-pack)
$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root
$Ver = (Get-Content -Raw (Join-Path $Root 'VERSION')).Trim()
$PromoDir = Join-Path $Root "promo\v$Ver"

if (Test-Path $PromoDir) {
    Remove-Item -Recurse -Force $PromoDir
}
New-Item -ItemType Directory -Force -Path $PromoDir | Out-Null

node tools/record_take.mjs
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

python "D:/dps phaser projects/tools/gentle.py" release

$Mp4 = Join-Path $PromoDir "TidalGenesis_Gameplay v$Ver - Y8 Itch GameJolt 1280 x 720.mp4"
& "D:\DPS Playthrough Utility\dps-playthrough.cmd" storeart $Root --from-video $Mp4 --out-dir $PromoDir --version $Ver --slug TidalGenesis
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

python tools/build_steam_art.py
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

& "D:\DPS Playthrough Utility\dps-playthrough.cmd" verify-pack $PromoDir
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
