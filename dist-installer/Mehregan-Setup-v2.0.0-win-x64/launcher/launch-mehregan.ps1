$ErrorActionPreference = 'Stop'

$LauncherDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$AppRoot = Split-Path -Parent $LauncherDir
Set-Location $AppRoot

function Show-MehreganError([string]$Message) {
  try {
    Add-Type -AssemblyName PresentationFramework
    [System.Windows.MessageBox]::Show($Message, 'سامانه حسابداری مهرگان', 'OK', 'Error') | Out-Null
  } catch {
    Write-Error $Message
  }
}

function Find-NodeExe {
  $candidates = @(
    (Join-Path $AppRoot 'runtime\node.exe'),
    'C:\Program Files\nodejs\node.exe',
    'C:\Program Files (x86)\nodejs\node.exe',
    (Join-Path $env:LOCALAPPDATA 'Programs\node\node.exe'),
    (Join-Path $env:USERPROFILE 'scoop\shims\node.exe')
  )
  if ($env:NVM_SYMLINK) {
    $candidates += (Join-Path $env:NVM_SYMLINK 'node.exe')
  }
  foreach ($c in $candidates) {
    if ($c -and (Test-Path $c)) { return $c }
  }
  $cmd = Get-Command node -ErrorAction SilentlyContinue
  if ($cmd -and $cmd.Source -and (Test-Path $cmd.Source)) {
    return $cmd.Source
  }
  return $null
}

$TsxCli = Join-Path $AppRoot 'node_modules\tsx\dist\cli.mjs'
$DistHtml = Join-Path $AppRoot 'dist\index.html'
$SetupBat = Join-Path $AppRoot 'SETUP_MEHREGAN.bat'
$WizardBat = Join-Path $AppRoot 'Mehregan-Setup-Wizard.bat'
$ProfileFile = Join-Path $AppRoot '.mehregan-data\launcher-profile.json'

$IsPortableMode = $false
if (Test-Path $ProfileFile) {
  try {
    $prof = Get-Content -LiteralPath $ProfileFile -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($prof.installMode -eq 'PORTABLE_EXE') {
      $IsPortableMode = $true
    }
  } catch {
    # ignore profile parse error
  }
}

if (-not $IsPortableMode -and ((-not (Test-Path $TsxCli)) -or (-not (Test-Path $DistHtml)))) {
  if (Test-Path $WizardBat) {
    Start-Process -FilePath 'cmd.exe' -ArgumentList '/c', "`"$WizardBat`"" -WorkingDirectory $AppRoot
    exit 0
  }
  if (Test-Path $SetupBat) {
    Start-Process -FilePath 'cmd.exe' -ArgumentList '/c', "`"$SetupBat`"" -WorkingDirectory $AppRoot
    exit 0
  }
  Show-MehreganError 'فایل‌های اولیه برنامه یا بیلد آماده نیستند. لطفاً فایل Mehregan-Setup-Wizard.bat را اجرا کنید.'
  exit 1
}

$NodeExe = Find-NodeExe
if (-not $NodeExe) {
  Show-MehreganError 'نرم‌افزار Node.js در این سیستم یافت نشد. لطفاً Node.js LTS را نصب کرده و مجدداً تلاش کنید.'
  exit 1
}

$WinLauncher = Join-Path $LauncherDir 'win-launcher.cjs'
if (-not (Test-Path $WinLauncher)) {
  Show-MehreganError 'فایل launcher\win-launcher.cjs یافت نشد.'
  exit 1
}

$proc = Start-Process -FilePath $NodeExe -ArgumentList "`"$WinLauncher`"" -WorkingDirectory $AppRoot -WindowStyle Hidden -PassThru
$proc.WaitForExit()

if ($proc.ExitCode -ne 0) {
  $logPath = Join-Path $AppRoot '.mehregan-data\launcher.log'
  $tail = ''
  if (Test-Path $logPath) {
    $tail = (Get-Content $logPath -Tail 8 -ErrorAction SilentlyContinue) -join "`n"
  }
  Show-MehreganError ("خطا در اجرای سامانه مهرگان (کد خروج: $($proc.ExitCode)).`n`n" + $tail)
  exit $proc.ExitCode
}

exit 0
