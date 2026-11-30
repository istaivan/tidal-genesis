<#
  ubt_build.ps1  --  Agentic UnrealBuildTool compile for a migration payload.

  Standing belt rule (MIGRATION_BATCHING_PLAYBOOK): every game that reaches L2
  MUST have this script run on the real machine before the word "migrated" is
  treated as L3. Authored C++ is not a build. The receipt is
  Binaries\Win64\UnrealEditor-<Module>.dll newer than source.

  Usage:
    powershell -ExecutionPolicy Bypass -File tools\ubt_build.ps1
    powershell -ExecutionPolicy Bypass -File tools\ubt_build.ps1 `
        -ProjectRoot "D:\path\to\game\ue5" -Module ArchipelagoZero -Engine 5.8

  Exit codes:
    0  editor target built; L3 receipt present
    1  missing engine / project / MSVC / build failure
    2  built but receipt missing (unexpected)
#>
param(
  [string]$ProjectRoot = "",
  [string]$Module = "",
  [string]$Engine = "5.8",
  [string]$Config = "Development",
  [string]$Platform = "Win64",
  [switch]$SkipGenerate
)

$ErrorActionPreference = 'Stop'
function Say($m, $c='Gray') { Write-Host $m -ForegroundColor $c }

# ---- resolve project ----
if (-not $ProjectRoot) {
  $here = Split-Path -Parent $PSScriptRoot
  $cand = Join-Path $here 'ue5'
  if (Test-Path (Join-Path $cand '*.uproject')) { $ProjectRoot = $cand }
  else {
    $up = Get-ChildItem $here -Recurse -Filter '*.uproject' -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($up) { $ProjectRoot = $up.Directory.FullName }
  }
}
if (-not $ProjectRoot -or -not (Test-Path $ProjectRoot)) {
  Say "FATAL: no UE project root (-ProjectRoot)." Red; exit 1
}
$uproject = Get-ChildItem $ProjectRoot -Filter '*.uproject' | Select-Object -First 1
if (-not $uproject) { Say "FATAL: no .uproject under $ProjectRoot" Red; exit 1 }
if (-not $Module) { $Module = [IO.Path]::GetFileNameWithoutExtension($uproject.Name) }

# ---- locate engine ----
$engineRoot = $null
$candidates = [System.Collections.Generic.List[string]]::new()
$lid = "$env:ProgramData\Epic\UnrealEngineLauncher\LauncherInstalled.dat"
if (Test-Path $lid) {
  try {
    $j = Get-Content $lid -Raw | ConvertFrom-Json
    foreach ($app in $j.InstallationList) {
      if ($app.AppName -eq "UE_$Engine" -or ($app.InstallLocation -and $app.InstallLocation -match [regex]::Escape("UE_$Engine"))) {
        [void]$candidates.Add($app.InstallLocation)
      }
    }
  } catch {}
}
foreach ($c in @(
  "C:\Program Files\Epic Games\UE_$Engine",
  "D:\Program Files\Epic Games\UE_$Engine",
  "C:\UE_$Engine",
  "D:\UE_$Engine"
)) { [void]$candidates.Add($c) }

foreach ($c in $candidates) {
  if ($c -and (Test-Path (Join-Path $c 'Engine\Build\BatchFiles\Build.bat'))) {
    $engineRoot = $c; break
  }
}
if (-not $engineRoot) {
  Say "FATAL: UE $Engine not found. Install via Epic Launcher." Red
  exit 1
}

$buildBat = Join-Path $engineRoot 'Engine\Build\BatchFiles\Build.bat'
$ubtExe   = Join-Path $engineRoot 'Engine\Binaries\DotNET\UnrealBuildTool\UnrealBuildTool.exe'

Say "==================== AGENTIC UBT BUILD ====================" Cyan
Say "  Project : $($uproject.FullName)"
Say "  Module  : $Module"
Say "  Engine  : $engineRoot"
Say "  Target  : ${Module}Editor  $Config  $Platform"

# ---- MSVC present? (UBT drives cl.exe) ----
$vswhere = "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe"
$msvcOk = $false
if (Test-Path $vswhere) {
  $cl = & $vswhere -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -find '**\Hostx64\x64\cl.exe' 2>$null | Select-Object -First 1
  if ($cl) { $msvcOk = $true; Say "  MSVC    : $cl" Green }
}
if (-not $msvcOk) {
  Say "FATAL: MSVC cl.exe not found. Install VS C++ workload." Red
  exit 1
}

# ---- generate project files ----
if (-not $SkipGenerate) {
  Say "`n-- GenerateProjectFiles --" Yellow
  if (Test-Path $ubtExe) {
    & $ubtExe -projectfiles "-project=$($uproject.FullName)" -game -engine -progress
    if ($LASTEXITCODE -ne 0) {
      Say "WARN: -projectfiles exit $LASTEXITCODE -- continuing; Build.bat may still succeed." Yellow
    } else {
      Say "  project files OK" Green
    }
  } else {
    Say "WARN: UnrealBuildTool.exe missing at $ubtExe" Yellow
  }
}

# ---- build editor target ----
$target = "${Module}Editor"
Say "`n-- UnrealBuildTool: $target $Platform $Config --" Yellow
$logDir = Join-Path $ProjectRoot 'Saved\Logs'
New-Item -ItemType Directory -Path $logDir -Force | Out-Null
$logFile = Join-Path $logDir "ubt_build_$target.log"

$sw = [Diagnostics.Stopwatch]::StartNew()
& $buildBat $target $Platform $Config "-Project=$($uproject.FullName)" -WaitMutex 2>&1 | Tee-Object -FilePath $logFile
$exit = $LASTEXITCODE
$sw.Stop()
Say ("  UBT wall time: {0:N1}s  exit={1}" -f $sw.Elapsed.TotalSeconds, $exit) Cyan

# ---- L3 receipt ----
$dll = Join-Path $ProjectRoot "Binaries\$Platform\UnrealEditor-$Module.dll"

if ($exit -ne 0) {
  Say "`nFAIL: Build.bat exit $exit. See $logFile" Red
  if (Test-Path $dll) { Say "  (stale DLL present at $dll -- do not trust as L3)" Yellow }
  exit 1
}

if (-not (Test-Path $dll)) {
  $binDir = Join-Path $ProjectRoot "Binaries\$Platform"
  if (Test-Path $binDir) {
    $alt = Get-ChildItem $binDir -Filter "UnrealEditor-$Module*.dll" -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($alt) { $dll = $alt.FullName }
  }
}

if (Test-Path $dll) {
  $dllTime = (Get-Item $dll).LastWriteTime
  Say "`n  L3 RECEIPT: $dll" Green
  Say ("           built {0:u}" -f $dllTime) Green
  $receipt = Join-Path $ProjectRoot 'BUILD_RECEIPT_L3.txt'
  @(
    "L3"
    "module=$Module"
    "dll=$dll"
    "built=$($dllTime.ToString('u'))"
    "engine=$engineRoot"
    "config=$Config"
    "platform=$Platform"
  ) | Set-Content -Path $receipt -Encoding utf8
  Say "  receipt file: $receipt" Green
  Say "`n  >>> Machine-certifiable level: L3 of L4 (open editor + Play for L4)" Cyan
  exit 0
} else {
  Say "`nFAIL: build claimed success but no UnrealEditor-$Module.dll under Binaries\$Platform" Red
  Say "  log: $logFile" Yellow
  exit 2
}
