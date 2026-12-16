/**
 * Single-File Graphical Windows Setup Wizard Generator (Mehregan-Setup-Wizard.bat)
 * Embeds a UTF-8 WinForms Persian RTL wizard inside a single Windows .bat file
 * with live 7-step progress tracking, database pre-initialization & verification,
 * Electron binary install recovery, Desktop/StartMenu shortcut verification, and
 * full installation logging.
 */

export const SETUP_WIZARD_PS1 = String.raw`#Requires -Version 5.1
$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch {}

trap {
  $trapErr = $_.Exception.Message
  Write-Host "[MEHREGAN WIZARD ERROR] $trapErr" -ForegroundColor Red
  try {
    Add-Type -AssemblyName System.Windows.Forms -ErrorAction SilentlyContinue
    [System.Windows.Forms.MessageBox]::Show(('خطای اجرای ویزارد نصب:' + [Environment]::NewLine + $trapErr), 'خطای ویزارد مهرگان', 'OK', 'Error') | Out-Null
  } catch {}
  exit 1
}

Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()

$script:AppRoot = $env:MEHREGAN_WIZARD_ROOT
if (-not $script:AppRoot -or -not (Test-Path -LiteralPath $script:AppRoot)) {
  $script:AppRoot = (Get-Location).Path
}
Set-Location -LiteralPath $script:AppRoot

function Find-NodeExe([string]$RootDir) {
  $candidates = @(
    (Join-Path $RootDir 'runtime\node.exe'),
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

function Find-NpmCmd([string]$NodeExe) {
  if ($NodeExe) {
    $nodeDir = Split-Path -Parent $NodeExe
    $npmSibling = Join-Path $nodeDir 'npm.cmd'
    if (Test-Path $npmSibling) { return $npmSibling }
  }
  $cmd = Get-Command npm.cmd -ErrorAction SilentlyContinue
  if ($cmd -and $cmd.Source -and (Test-Path $cmd.Source)) {
    return $cmd.Source
  }
  return 'npm.cmd'
}

$script:NodeExePath = Find-NodeExe $script:AppRoot
$script:NpmCmdPath = Find-NpmCmd $script:NodeExePath
$script:PackageJsonExists = Test-Path (Join-Path $script:AppRoot 'package.json')
$script:DataDir = Join-Path $script:AppRoot '.mehregan-data'
$script:ProfilePath = Join-Path $script:DataDir 'launcher-profile.json'
$script:DbPath = Join-Path $script:DataDir 'mehregan-foundation-db.json'
$script:WizardLogPath = Join-Path $script:DataDir 'setup-wizard.log'

$existingMode = 'WINDOWS_DESKTOP'
$existingPort = '47831'
$existingLan = $false
if (Test-Path $script:ProfilePath) {
  try {
    $profJson = Get-Content -LiteralPath $script:ProfilePath -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($profJson.installMode) { $existingMode = [string]$profJson.installMode }
    if ($profJson.port) { $existingPort = [string]$profJson.port }
    if ($null -ne $profJson.allowLan) { $existingLan = [bool]$profJson.allowLan }
  } catch {}
}

$fontRegular = New-Object System.Drawing.Font('Tahoma', 9, [System.Drawing.FontStyle]::Regular)
$fontBold = New-Object System.Drawing.Font('Tahoma', 9, [System.Drawing.FontStyle]::Bold)
$fontSmall = New-Object System.Drawing.Font('Tahoma', 8.2, [System.Drawing.FontStyle]::Regular)
$fontTitle = New-Object System.Drawing.Font('Tahoma', 12.5, [System.Drawing.FontStyle]::Bold)
$fontMono = New-Object System.Drawing.Font('Consolas', 8.3, [System.Drawing.FontStyle]::Regular)

$form = New-Object System.Windows.Forms.Form
$form.Text = 'ویزارد نصب، بررسی دیتابیس و پیکربندی سامانه حسابداری مهرگان'
$form.Size = New-Object System.Drawing.Size(790, 815)
$form.MinimumSize = New-Object System.Drawing.Size(780, 790)
$form.StartPosition = [System.Windows.Forms.FormStartPosition]::CenterScreen
$form.FormBorderStyle = [System.Windows.Forms.FormBorderStyle]::FixedDialog
$form.MaximizeBox = $false
$form.BackColor = [System.Drawing.Color]::FromArgb(248, 250, 252)
$form.Font = $fontRegular

$icoPath = Join-Path $script:AppRoot 'public\mehregan.ico'
if (-not (Test-Path $icoPath)) { $icoPath = Join-Path $script:AppRoot 'mehregan.ico' }
if (Test-Path $icoPath) {
  try { $form.Icon = New-Object System.Drawing.Icon($icoPath) } catch {}
}

# Header
$header = New-Object System.Windows.Forms.Panel
$header.Location = New-Object System.Drawing.Point(0, 0)
$header.Size = New-Object System.Drawing.Size(790, 68)
$header.BackColor = [System.Drawing.Color]::FromArgb(15, 23, 42)
$form.Controls.Add($header)

$lblTitle = New-Object System.Windows.Forms.Label
$lblTitle.Text = 'ویزارد نصبی و پیکربندی هوشمند سامانه حسابداری مهرگان'
$lblTitle.Font = $fontTitle
$lblTitle.ForeColor = [System.Drawing.Color]::White
$lblTitle.RightToLeft = [System.Windows.Forms.RightToLeft]::Yes
$lblTitle.TextAlign = [System.Drawing.ContentAlignment]::MiddleRight
$lblTitle.Location = New-Object System.Drawing.Point(24, 8)
$lblTitle.Size = New-Object System.Drawing.Size(730, 28)
$header.Controls.Add($lblTitle)

$lblSub = New-Object System.Windows.Forms.Label
$lblSub.Text = 'نصب گام‌به‌گام، ساخت و تست سلامت دیتابیس، ساخت میانبر دسکتاپ و انتخاب حالت اجرای همیشگی'
$lblSub.Font = $fontSmall
$lblSub.ForeColor = [System.Drawing.Color]::FromArgb(148, 163, 184)
$lblSub.RightToLeft = [System.Windows.Forms.RightToLeft]::Yes
$lblSub.TextAlign = [System.Drawing.ContentAlignment]::MiddleRight
$lblSub.Location = New-Object System.Drawing.Point(24, 36)
$lblSub.Size = New-Object System.Drawing.Size(730, 22)
$header.Controls.Add($lblSub)

# System Check Strip + Browse button
$statusPanel = New-Object System.Windows.Forms.Panel
$statusPanel.Location = New-Object System.Drawing.Point(18, 76)
$statusPanel.Size = New-Object System.Drawing.Size(738, 42)
$statusPanel.BorderStyle = [System.Windows.Forms.BorderStyle]::FixedSingle
$form.Controls.Add($statusPanel)

$btnBrowseRoot = New-Object System.Windows.Forms.Button
$btnBrowseRoot.Text = 'انتخاب پوشه پروژه'
$btnBrowseRoot.Font = $fontSmall
$btnBrowseRoot.Location = New-Object System.Drawing.Point(8, 7)
$btnBrowseRoot.Size = New-Object System.Drawing.Size(118, 26)
$statusPanel.Controls.Add($btnBrowseRoot)

$lblSysCheck = New-Object System.Windows.Forms.Label
$lblSysCheck.RightToLeft = [System.Windows.Forms.RightToLeft]::Yes
$lblSysCheck.TextAlign = [System.Drawing.ContentAlignment]::MiddleRight
$lblSysCheck.Location = New-Object System.Drawing.Point(132, 4)
$lblSysCheck.Size = New-Object System.Drawing.Size(596, 32)
$lblSysCheck.Font = $fontSmall
$statusPanel.Controls.Add($lblSysCheck)

function Get-NodeVersionSafe([string]$NodeExe) {
  if (-not $NodeExe) { return '' }
  $prevPref = $ErrorActionPreference
  try {
    $ErrorActionPreference = 'Continue'
    $v = (& $NodeExe -v 2>$null)
    if ($v) { return ([string]$v).Trim() }
  } catch {} finally {
    $ErrorActionPreference = $prevPref
  }
  return ''
}

function Refresh-SystemCheck {
  $script:NodeExePath = Find-NodeExe $script:AppRoot
  $script:NpmCmdPath = Find-NpmCmd $script:NodeExePath
  $script:PackageJsonExists = Test-Path (Join-Path $script:AppRoot 'package.json')
  $script:DataDir = Join-Path $script:AppRoot '.mehregan-data'
  $script:ProfilePath = Join-Path $script:DataDir 'launcher-profile.json'
  $script:DbPath = Join-Path $script:DataDir 'mehregan-foundation-db.json'
  $script:WizardLogPath = Join-Path $script:DataDir 'setup-wizard.log'

  $dbStatusText = 'دیتابیس اولیه هنگام نصب ایجاد می‌شود'
  if (Test-Path -LiteralPath $script:DbPath) {
    $kb = [Math]::Max(1, [Math]::Round(((Get-Item -LiteralPath $script:DbPath).Length) / 1024))
    $dbStatusText = "دیتابیس فعلی یافت شد ($kb KB - بدون حذف اطلاعات)"
  }

  if (-not $script:PackageJsonExists) {
    $statusPanel.BackColor = [System.Drawing.Color]::FromArgb(254, 242, 242)
    $lblSysCheck.Text = 'فایل package.json در این پوشه نیست. پوشه اصلی پروژه مهرگان را با دکمه «انتخاب پوشه پروژه» انتخاب کنید.'
    $lblSysCheck.ForeColor = [System.Drawing.Color]::FromArgb(185, 28, 28)
  } elseif (-not $script:NodeExePath) {
    $statusPanel.BackColor = [System.Drawing.Color]::FromArgb(254, 242, 242)
    $lblSysCheck.Text = 'Node.js روی سیستم یافت نشد. لطفاً Node.js LTS را نصب کنید و مجدداً بررسی نمایید.'
    $lblSysCheck.ForeColor = [System.Drawing.Color]::FromArgb(185, 28, 28)
  } else {
    $nodeVer = Get-NodeVersionSafe $script:NodeExePath
    $statusPanel.BackColor = [System.Drawing.Color]::FromArgb(236, 253, 245)
    $lblSysCheck.Text = "آماده نصب | Node: $nodeVer | $dbStatusText | مسیر: $($script:AppRoot)"
    $lblSysCheck.ForeColor = [System.Drawing.Color]::FromArgb(6, 95, 70)
  }
}

$btnBrowseRoot.Add_Click({
  $dlg = New-Object System.Windows.Forms.FolderBrowserDialog
  $dlg.Description = 'پوشه اصلی پروژه مهرگان (حاوی فایل package.json) را انتخاب کنید'
  $dlg.SelectedPath = $script:AppRoot
  if ($dlg.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {
    $script:AppRoot = $dlg.SelectedPath
    Set-Location -LiteralPath $script:AppRoot
    Refresh-SystemCheck
    $btnInstall.Enabled = [bool]($script:NodeExePath -and $script:PackageJsonExists)
    $btnDownloadNode.Visible = (-not [bool]$script:NodeExePath)
  }
})

# Mode Selection Group
$grpMode = New-Object System.Windows.Forms.GroupBox
$grpMode.Text = '۱. نوع نسخه و حالت اجرای همیشگی برنامه را انتخاب کنید'
$grpMode.Font = $fontBold
$grpMode.ForeColor = [System.Drawing.Color]::FromArgb(15, 23, 42)
$grpMode.RightToLeft = [System.Windows.Forms.RightToLeft]::Yes
$grpMode.Location = New-Object System.Drawing.Point(18, 124)
$grpMode.Size = New-Object System.Drawing.Size(738, 188)
$form.Controls.Add($grpMode)

function New-ModeOption([int]$yPos, [string]$titleText, [string]$descText, [bool]$checked) {
  $card = New-Object System.Windows.Forms.Panel
  $card.Location = New-Object System.Drawing.Point(14, $yPos)
  $card.Size = New-Object System.Drawing.Size(710, 50)
  $card.BorderStyle = [System.Windows.Forms.BorderStyle]::FixedSingle
  $card.BackColor = if ($checked) { [System.Drawing.Color]::FromArgb(240, 249, 255) } else { [System.Drawing.Color]::White }
  $grpMode.Controls.Add($card)

  $rb = New-Object System.Windows.Forms.RadioButton
  $rb.Text = $titleText
  $rb.Font = $fontBold
  $rb.ForeColor = [System.Drawing.Color]::FromArgb(15, 23, 42)
  $rb.RightToLeft = [System.Windows.Forms.RightToLeft]::Yes
  $rb.CheckAlign = [System.Drawing.ContentAlignment]::MiddleRight
  $rb.TextAlign = [System.Drawing.ContentAlignment]::MiddleRight
  $rb.Location = New-Object System.Drawing.Point(10, 3)
  $rb.Size = New-Object System.Drawing.Size(688, 22)
  $rb.Checked = $checked
  $card.Controls.Add($rb)

  $desc = New-Object System.Windows.Forms.Label
  $desc.Text = $descText
  $desc.Font = $fontSmall
  $desc.ForeColor = [System.Drawing.Color]::FromArgb(71, 85, 105)
  $desc.RightToLeft = [System.Windows.Forms.RightToLeft]::Yes
  $desc.TextAlign = [System.Drawing.ContentAlignment]::MiddleRight
  $desc.Location = New-Object System.Drawing.Point(10, 25)
  $desc.Size = New-Object System.Drawing.Size(668, 20)
  $card.Controls.Add($desc)

  $desc.Add_Click({ if ($rb.Enabled) { $rb.Checked = $true } }.GetNewClosure())
  $card.Add_Click({ if ($rb.Enabled) { $rb.Checked = $true } }.GetNewClosure())
  return @{ Card = $card; Radio = $rb }
}

$optWin = New-ModeOption 24 'نسخه ویندوزی دسکتاپ مستقل (Electron + سرور و دیتابیس کامل)' 'نصب Electron، راه‌اندازی دیتابیس محلی و اجرای پنجره مستقل ویندوز بدون نیاز به مرورگر با بکاپ و بازیابی کامل.' ($existingMode -eq 'WINDOWS_DESKTOP')
$optWeb = New-ModeOption 78 'نسخه وب و شبکه محلی (Web Server + مرورگر و PWA)' 'اجرای سرور مرکزی روی پورت دلخواه و باز شدن در مرورگر؛ مناسب شبکه محلی (LAN)، موبایل و نصب PWA.' ($existingMode -eq 'WEB_BROWSER')
$optExe = New-ModeOption 132 'تک‌فایل اجرایی ویندوز (Portable .exe بدون نیاز به نصب)' 'ساخت تک‌فایل .exe در پوشه release با دیتابیس آفلاین مستقل داخلی و اتصال خودکار به سرور در صورت اجرا.' ($existingMode -eq 'PORTABLE_EXE')

$rbWin = $optWin.Radio
$rbWeb = $optWeb.Radio
$rbExe = $optExe.Radio

# Options Group
$grpOpts = New-Object System.Windows.Forms.GroupBox
$grpOpts.Text = '۲. تنظیمات پورت، شبکه و میانبر دسکتاپ'
$grpOpts.Font = $fontBold
$grpOpts.ForeColor = [System.Drawing.Color]::FromArgb(15, 23, 42)
$grpOpts.RightToLeft = [System.Windows.Forms.RightToLeft]::Yes
$grpOpts.Location = New-Object System.Drawing.Point(18, 316)
$grpOpts.Size = New-Object System.Drawing.Size(738, 86)
$form.Controls.Add($grpOpts)

$lblPort = New-Object System.Windows.Forms.Label
$lblPort.Text = 'پورت سرور:'
$lblPort.Font = $fontRegular
$lblPort.RightToLeft = [System.Windows.Forms.RightToLeft]::Yes
$lblPort.TextAlign = [System.Drawing.ContentAlignment]::MiddleRight
$lblPort.Location = New-Object System.Drawing.Point(630, 22)
$lblPort.Size = New-Object System.Drawing.Size(92, 24)
$grpOpts.Controls.Add($lblPort)

$txtPort = New-Object System.Windows.Forms.TextBox
$txtPort.Text = $existingPort
$txtPort.Font = $fontRegular
$txtPort.TextAlign = [System.Windows.Forms.HorizontalAlignment]::Center
$txtPort.Location = New-Object System.Drawing.Point(552, 22)
$txtPort.Size = New-Object System.Drawing.Size(74, 24)
$grpOpts.Controls.Add($txtPort)

$chkLan = New-Object System.Windows.Forms.CheckBox
$chkLan.Text = 'دسترسی از سایر سیستم‌های شبکه محلی (LAN - 0.0.0.0)'
$chkLan.Font = $fontRegular
$chkLan.RightToLeft = [System.Windows.Forms.RightToLeft]::Yes
$chkLan.CheckAlign = [System.Drawing.ContentAlignment]::MiddleRight
$chkLan.TextAlign = [System.Drawing.ContentAlignment]::MiddleRight
$chkLan.Location = New-Object System.Drawing.Point(140, 21)
$chkLan.Size = New-Object System.Drawing.Size(395, 24)
$chkLan.Checked = $existingLan
$grpOpts.Controls.Add($chkLan)

$chkShortcut = New-Object System.Windows.Forms.CheckBox
$chkShortcut.Text = 'ساخت آیکون اجرایی روی دسکتاپ و منوی استارت ویندوز'
$chkShortcut.Font = $fontRegular
$chkShortcut.RightToLeft = [System.Windows.Forms.RightToLeft]::Yes
$chkShortcut.CheckAlign = [System.Drawing.ContentAlignment]::MiddleRight
$chkShortcut.TextAlign = [System.Drawing.ContentAlignment]::MiddleRight
$chkShortcut.Location = New-Object System.Drawing.Point(342, 52)
$chkShortcut.Size = New-Object System.Drawing.Size(380, 24)
$chkShortcut.Checked = $true
$grpOpts.Controls.Add($chkShortcut)

$chkAutoLaunch = New-Object System.Windows.Forms.CheckBox
$chkAutoLaunch.Text = 'اجرای خودکار برنامه بلافاصله پس از اتمام نصب'
$chkAutoLaunch.Font = $fontRegular
$chkAutoLaunch.RightToLeft = [System.Windows.Forms.RightToLeft]::Yes
$chkAutoLaunch.CheckAlign = [System.Drawing.ContentAlignment]::MiddleRight
$chkAutoLaunch.TextAlign = [System.Drawing.ContentAlignment]::MiddleRight
$chkAutoLaunch.Location = New-Object System.Drawing.Point(20, 52)
$chkAutoLaunch.Size = New-Object System.Drawing.Size(310, 24)
$chkAutoLaunch.Checked = $true
$grpOpts.Controls.Add($chkAutoLaunch)

$syncModeUi = {
  $optWin.Card.BackColor = if ($rbWin.Checked) { [System.Drawing.Color]::FromArgb(240, 249, 255) } else { [System.Drawing.Color]::White }
  $optWeb.Card.BackColor = if ($rbWeb.Checked) { [System.Drawing.Color]::FromArgb(240, 249, 255) } else { [System.Drawing.Color]::White }
  $optExe.Card.BackColor = if ($rbExe.Checked) { [System.Drawing.Color]::FromArgb(240, 249, 255) } else { [System.Drawing.Color]::White }
  if ($rbWeb.Checked) {
    if ($txtPort.Text -eq '47831') { $txtPort.Text = '3000' }
    $chkLan.Enabled = $true
    $txtPort.Enabled = $true
  } elseif ($rbWin.Checked) {
    if ($txtPort.Text -eq '3000') { $txtPort.Text = '47831' }
    $chkLan.Enabled = $true
    $txtPort.Enabled = $true
  } else {
    $chkLan.Enabled = $false
    $txtPort.Enabled = $false
  }
}
$rbWin.Add_CheckedChanged($syncModeUi)
$rbWeb.Add_CheckedChanged($syncModeUi)
$rbExe.Add_CheckedChanged($syncModeUi)
& $syncModeUi

# Step-by-Step Detailed Progress Panel (7 Clear Steps)
$grpSteps = New-Object System.Windows.Forms.GroupBox
$grpSteps.Text = '۳. مراحل دقیق نصب و بررسی سلامت سیستم'
$grpSteps.Font = $fontBold
$grpSteps.ForeColor = [System.Drawing.Color]::FromArgb(15, 23, 42)
$grpSteps.RightToLeft = [System.Windows.Forms.RightToLeft]::Yes
$grpSteps.Location = New-Object System.Drawing.Point(18, 408)
$grpSteps.Size = New-Object System.Drawing.Size(738, 178)
$form.Controls.Add($grpSteps)

$stepTitles = @(
  '۱. بررسی پیش‌نیازها، مسیرها و دسترسی نوشتن فایل‌ها',
  '۲. بررسی و نصب پکیج‌های اصلی پروژه (npm dependencies)',
  '۳. ایجاد / راستی‌آزمایی دیتابیس محلی و مخزن اتصال',
  '۴. نصب و بررسی موتور اجرایی دسکتاپ (Electron)',
  '۵. ساخت و بهینه‌سازی نسخه نهایی برنامه (Vite Build / EXE)',
  '۶. ذخیره پروفایل اجرا و ساخت آیکون دسکتاپ و منوی استارت',
  '۷. تست نهایی سرور داخلی، اتصال دیتابیس و آماده‌سازی اجرا'
)

$stepRows = @()
for ($i = 0; $i -lt $stepTitles.Count; $i++) {
  $y = 22 + ($i * 21)
  $lblTitleStep = New-Object System.Windows.Forms.Label
  $lblTitleStep.Text = $stepTitles[$i]
  $lblTitleStep.Font = $fontSmall
  $lblTitleStep.ForeColor = [System.Drawing.Color]::FromArgb(51, 65, 85)
  $lblTitleStep.RightToLeft = [System.Windows.Forms.RightToLeft]::Yes
  $lblTitleStep.TextAlign = [System.Drawing.ContentAlignment]::MiddleRight
  $lblTitleStep.Location = New-Object System.Drawing.Point(340, $y)
  $lblTitleStep.Size = New-Object System.Drawing.Size(382, 19)
  $grpSteps.Controls.Add($lblTitleStep)

  $lblStateStep = New-Object System.Windows.Forms.Label
  $lblStateStep.Text = 'در انتظار'
  $lblStateStep.Font = $fontSmall
  $lblStateStep.ForeColor = [System.Drawing.Color]::FromArgb(100, 116, 139)
  $lblStateStep.RightToLeft = [System.Windows.Forms.RightToLeft]::Yes
  $lblStateStep.TextAlign = [System.Drawing.ContentAlignment]::MiddleLeft
  $lblStateStep.Location = New-Object System.Drawing.Point(14, $y)
  $lblStateStep.Size = New-Object System.Drawing.Size(320, 19)
  $grpSteps.Controls.Add($lblStateStep)

  $stepRows += @{ Title = $lblTitleStep; State = $lblStateStep }
}

function Set-StepStatus([int]$index, [string]$statusType, [string]$detailText) {
  if ($index -lt 0 -or $index -ge $stepRows.Count) { return }
  $row = $stepRows[$index]
  $prefix = switch ($statusType) {
    'RUNNING' { '[در حال انجام]' }
    'DONE'    { '[تکمیل شد]' }
    'WARN'    { '[هشدار]' }
    'ERROR'   { '[خطا]' }
    default   { 'در انتظار' }
  }
  $color = switch ($statusType) {
    'RUNNING' { [System.Drawing.Color]::FromArgb(3, 105, 161) }
    'DONE'    { [System.Drawing.Color]::FromArgb(5, 150, 105) }
    'WARN'    { [System.Drawing.Color]::FromArgb(180, 83, 9) }
    'ERROR'   { [System.Drawing.Color]::FromArgb(185, 28, 28) }
    default   { [System.Drawing.Color]::FromArgb(100, 116, 139) }
  }
  $row.Title.Font = if ($statusType -eq 'RUNNING') { $fontBold } else { $fontSmall }
  $row.Title.ForeColor = if ($statusType -eq 'ERROR') { [System.Drawing.Color]::FromArgb(185, 28, 28) } else { [System.Drawing.Color]::FromArgb(15, 23, 42) }
  $row.State.ForeColor = $color
  $row.State.Text = if ($detailText) { "$prefix $detailText" } else { $prefix }
  [System.Windows.Forms.Application]::DoEvents()
}

function Reset-AllSteps {
  for ($i = 0; $i -lt $stepRows.Count; $i++) {
    Set-StepStatus $i 'PENDING' ''
  }
}

# Progress Bar & Live Detailed Console Log
$progressBar = New-Object System.Windows.Forms.ProgressBar
$progressBar.Location = New-Object System.Drawing.Point(18, 592)
$progressBar.Size = New-Object System.Drawing.Size(738, 16)
$progressBar.Minimum = 0
$progressBar.Maximum = 100
$progressBar.Value = 0
$form.Controls.Add($progressBar)

$txtLog = New-Object System.Windows.Forms.TextBox
$txtLog.Multiline = $true
$txtLog.ReadOnly = $true
$txtLog.ScrollBars = [System.Windows.Forms.ScrollBars]::Both
$txtLog.WordWrap = $false
$txtLog.Font = $fontMono
$txtLog.BackColor = [System.Drawing.Color]::FromArgb(15, 23, 42)
$txtLog.ForeColor = [System.Drawing.Color]::FromArgb(226, 232, 240)
$txtLog.Location = New-Object System.Drawing.Point(18, 614)
$txtLog.Size = New-Object System.Drawing.Size(738, 114)
$txtLog.Text = 'آماده نصب. حالت مورد نظر را انتخاب کرده و روی دکمه «شروع نصب و پیکربندی» کلیک کنید.'
$form.Controls.Add($txtLog)

# Bottom Action Buttons
$btnInstall = New-Object System.Windows.Forms.Button
$btnInstall.Text = 'شروع نصب و پیکربندی'
$btnInstall.Font = $fontBold
$btnInstall.BackColor = [System.Drawing.Color]::FromArgb(5, 150, 105)
$btnInstall.ForeColor = [System.Drawing.Color]::White
$btnInstall.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat
$btnInstall.Location = New-Object System.Drawing.Point(536, 736)
$btnInstall.Size = New-Object System.Drawing.Size(220, 34)
$form.Controls.Add($btnInstall)

$btnCopyLog = New-Object System.Windows.Forms.Button
$btnCopyLog.Text = 'کپی گزارش نصب'
$btnCopyLog.Font = $fontSmall
$btnCopyLog.Location = New-Object System.Drawing.Point(406, 736)
$btnCopyLog.Size = New-Object System.Drawing.Size(120, 34)
$btnCopyLog.Add_Click({
  try {
    [System.Windows.Forms.Clipboard]::SetText($txtLog.Text)
    [System.Windows.Forms.MessageBox]::Show('گزارش کامل نصب در کلیپ‌بورد کپی شد.', 'کپی گزارش', 'OK', 'Information') | Out-Null
  } catch {}
})
$form.Controls.Add($btnCopyLog)

$btnOpenLogs = New-Object System.Windows.Forms.Button
$btnOpenLogs.Text = 'پوشه داده‌ها و لاگ'
$btnOpenLogs.Font = $fontSmall
$btnOpenLogs.Location = New-Object System.Drawing.Point(268, 736)
$btnOpenLogs.Size = New-Object System.Drawing.Size(128, 34)
$btnOpenLogs.Add_Click({
  if (-not (Test-Path $script:DataDir)) { New-Item -ItemType Directory -Path $script:DataDir -Force | Out-Null }
  Start-Process 'explorer.exe' ('"' + $script:DataDir + '"')
})
$form.Controls.Add($btnOpenLogs)

$btnDownloadNode = New-Object System.Windows.Forms.Button
$btnDownloadNode.Text = 'دانلود Node.js'
$btnDownloadNode.Font = $fontSmall
$btnDownloadNode.Location = New-Object System.Drawing.Point(140, 736)
$btnDownloadNode.Size = New-Object System.Drawing.Size(118, 34)
$btnDownloadNode.Add_Click({ Start-Process 'https://nodejs.org' })
$form.Controls.Add($btnDownloadNode)

$btnClose = New-Object System.Windows.Forms.Button
$btnClose.Text = 'بستن'
$btnClose.Font = $fontRegular
$btnClose.Location = New-Object System.Drawing.Point(18, 736)
$btnClose.Size = New-Object System.Drawing.Size(110, 34)
$btnClose.Add_Click({ $form.Close() })
$form.Controls.Add($btnClose)

Refresh-SystemCheck
$btnInstall.Enabled = [bool]($script:NodeExePath -and $script:PackageJsonExists)
$btnDownloadNode.Visible = (-not [bool]$script:NodeExePath)

$NL = [Environment]::NewLine

function Append-Log([string]$msg) {
  if (-not $msg) { return }
  $txtLog.AppendText($NL + $msg)
  $txtLog.SelectionStart = $txtLog.TextLength
  $txtLog.ScrollToCaret()
  try {
    if (Test-Path $script:DataDir) {
      [System.IO.File]::AppendAllText($script:WizardLogPath, ($msg + $NL), (New-Object System.Text.UTF8Encoding($false)))
    }
  } catch {}
  [System.Windows.Forms.Application]::DoEvents()
}

function Run-CmdLive([string]$filePath, [string]$arguments, [hashtable]$extraEnv) {
  $captured = New-Object 'System.Collections.Generic.List[string]'
  $psi = New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName = $filePath
  $psi.Arguments = $arguments
  $psi.WorkingDirectory = $script:AppRoot
  $psi.UseShellExecute = $false
  $psi.CreateNoWindow = $true
  $psi.RedirectStandardOutput = $true
  $psi.RedirectStandardError = $true
  $psi.StandardOutputEncoding = [System.Text.Encoding]::UTF8
  $psi.StandardErrorEncoding = [System.Text.Encoding]::UTF8
  if ($extraEnv) {
    foreach ($k in $extraEnv.Keys) {
      $psi.EnvironmentVariables[$k] = [string]$extraEnv[$k]
    }
  }
  $proc = New-Object System.Diagnostics.Process
  $proc.StartInfo = $psi
  $null = $proc.Start()

  $outTask = $proc.StandardOutput.ReadLineAsync()
  $errTask = $proc.StandardError.ReadLineAsync()
  $outDone = $false
  $errDone = $false

  while (-not $proc.HasExited -or -not $outDone -or -not $errDone) {
    $burst = 0
    while (-not $outDone -and $outTask.IsCompleted -and $burst -lt 40) {
      $line = $outTask.Result
      if ($null -eq $line) {
        $outDone = $true
      } else {
        $captured.Add($line)
        Append-Log $line
        $outTask = $proc.StandardOutput.ReadLineAsync()
        $burst++
      }
    }
    $burstErr = 0
    while (-not $errDone -and $errTask.IsCompleted -and $burstErr -lt 40) {
      $eLine = $errTask.Result
      if ($null -eq $eLine) {
        $errDone = $true
      } else {
        $captured.Add($eLine)
        Append-Log $eLine
        $errTask = $proc.StandardError.ReadLineAsync()
        $burstErr++
      }
    }
    [System.Windows.Forms.Application]::DoEvents()
    Start-Sleep -Milliseconds 30
  }
  $proc.WaitForExit()
  return @{ ExitCode = $proc.ExitCode; Lines = $captured }
}

function New-FallbackDesktopShortcut([string]$targetMode, [string]$portablePath) {
  $wsh = New-Object -ComObject WScript.Shell
  $dirs = New-Object 'System.Collections.Generic.HashSet[string]' ([StringComparer]::OrdinalIgnoreCase)
  foreach ($d in @(
    ([Environment]::GetFolderPath('Desktop')),
    ([Environment]::GetFolderPath('DesktopDirectory')),
    (Join-Path $env:USERPROFILE 'Desktop')
  )) {
    if ($d -and (Test-Path -LiteralPath $d)) { [void]$dirs.Add($d) }
  }
  if ($env:OneDrive -and (Test-Path -LiteralPath (Join-Path $env:OneDrive 'Desktop'))) {
    [void]$dirs.Add((Join-Path $env:OneDrive 'Desktop'))
  }
  if ($env:OneDriveConsumer -and (Test-Path -LiteralPath (Join-Path $env:OneDriveConsumer 'Desktop'))) {
    [void]$dirs.Add((Join-Path $env:OneDriveConsumer 'Desktop'))
  }
  $psLauncher = Join-Path $script:AppRoot 'launcher\launch-mehregan.ps1'
  $winDir = if ($env:WINDIR) { $env:WINDIR } else { 'C:\Windows' }
  $psExe = Join-Path $winDir 'System32\WindowsPowerShell\v1.0\powershell.exe'
  $iconFile = Join-Path $script:AppRoot 'public\mehregan.ico'
  if (-not (Test-Path $iconFile)) { $iconFile = Join-Path $script:AppRoot 'mehregan.ico' }

  $made = New-Object 'System.Collections.Generic.List[string]'
  foreach ($dir in $dirs) {
    $lnk = Join-Path $dir 'سامانه حسابداری مهرگان.lnk'
    try {
      $sc = $wsh.CreateShortcut($lnk)
      if ($targetMode -eq 'PORTABLE_EXE' -and $portablePath -and (Test-Path $portablePath)) {
        $sc.TargetPath = $portablePath
        $sc.Arguments = ''
        $sc.WorkingDirectory = (Split-Path -Parent $portablePath)
        $sc.WindowStyle = 1
      } else {
        $sc.TargetPath = $psExe
        $sc.Arguments = '-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "' + $psLauncher + '"'
        $sc.WorkingDirectory = $script:AppRoot
        $sc.WindowStyle = 7
      }
      if (Test-Path $iconFile) { $sc.IconLocation = ($iconFile + ',0') }
      $sc.Description = 'سامانه حسابداری و مدیریت سازمانی مهرگان'
      $sc.Save()
      if (Test-Path -LiteralPath $lnk) { $made.Add($lnk) }
    } catch {}
  }
  return ,$made
}

$btnInstall.Add_Click({
  $selectedMode = if ($rbWin.Checked) { 'WINDOWS_DESKTOP' } elseif ($rbWeb.Checked) { 'WEB_BROWSER' } else { 'PORTABLE_EXE' }
  $portNum = 47831
  if (-not [int]::TryParse($txtPort.Text.Trim(), [ref]$portNum) -or $portNum -lt 1024 -or $portNum -gt 65535) {
    [System.Windows.Forms.MessageBox]::Show('شماره پورت باید عددی بین 1024 تا 65535 باشد.', 'خطای اعتبارسنجی', 'OK', 'Warning') | Out-Null
    return
  }

  $btnInstall.Enabled = $false
  $btnClose.Enabled = $false
  $btnBrowseRoot.Enabled = $false
  $rbWin.Enabled = $false
  $rbWeb.Enabled = $false
  $rbExe.Enabled = $false
  Reset-AllSteps
  $progressBar.Value = 5
  $txtLog.Text = '=== شروع نصب جدید سامانه حسابداری مهرگان ==='
  [System.Windows.Forms.Application]::DoEvents()

  $currentStep = 0
  try {
    # STEP 1: Pre-checks & Data Vault directory
    $currentStep = 0
    Set-StepStatus 0 'RUNNING' 'در حال بررسی دسترسی پوشه‌ها...'
    if (-not (Test-Path $script:DataDir)) {
      New-Item -ItemType Directory -Path $script:DataDir -Force | Out-Null
    }
    $probeFile = Join-Path $script:DataDir '.write-test.tmp'
    [System.IO.File]::WriteAllText($probeFile, 'ok')
    Remove-Item -LiteralPath $probeFile -Force -ErrorAction SilentlyContinue
    $nodeVerText = Get-NodeVersionSafe $script:NodeExePath
    Append-Log "[1/7] مسیر پروژه: $($script:AppRoot) | Node.js: $nodeVerText | نوشتن در .mehregan-data تأیید شد."
    Set-StepStatus 0 'DONE' "Node $nodeVerText و دسترسی دیسک آماده است"
    $progressBar.Value = 14

    # STEP 2: Base npm dependencies
    $currentStep = 1
    Set-StepStatus 1 'RUNNING' 'بررسی وابستگی‌ها و ماژول‌ها...'
    $tsxCheck = Join-Path $script:AppRoot 'node_modules\tsx\dist\cli.mjs'
    $viteCheck = Join-Path $script:AppRoot 'node_modules\vite\bin\vite.js'
    if (-not (Test-Path $tsxCheck) -or -not (Test-Path $viteCheck)) {
      Append-Log '[2/7] در حال نصب وابستگی‌های npm (--legacy-peer-deps)...'
      $resNpm = Run-CmdLive $script:NpmCmdPath 'install --legacy-peer-deps --no-audit --no-fund' @{}
      if ($resNpm.ExitCode -ne 0) { throw "خطا در اجرای npm install (کد $($resNpm.ExitCode)). اتصال اینترنت یا مخزن npm را بررسی کنید." }
      Set-StepStatus 1 'DONE' 'وابستگی‌های پروژه با موفقیت نصب شد'
    } else {
      Append-Log '[2/7] تمام پکیج‌های اصلی در node_modules آماده هستند.'
      Set-StepStatus 1 'DONE' 'تمام پکیج‌های اصلی آماده هستند'
    }
    $progressBar.Value = 28

    # STEP 3: Database initialization & health verification
    $currentStep = 2
    Set-StepStatus 2 'RUNNING' 'ایجاد و راستی‌آزمایی فایل دیتابیس...'
    $initDbScript = Join-Path $script:AppRoot 'scripts\init-db.ts'
    $tsxCli = Join-Path $script:AppRoot 'node_modules\tsx\dist\cli.mjs'
    $tsxLoader = Join-Path $script:AppRoot 'node_modules\tsx\dist\loader.mjs'
    $dbDetailText = 'دیتابیس آماده است'
    if (Test-Path $initDbScript) {
      Append-Log '[3/7] در حال بررسی و راه‌اندازی دیتابیس محلی مهرگان (scripts\init-db.ts)...'
      $dbArgs = if (Test-Path $tsxCli) {
        ('"' + $tsxCli + '" "' + $initDbScript + '"')
      } else {
        ('--import "' + ([Uri]$tsxLoader).AbsoluteUri + '" "' + $initDbScript + '"')
      }
      $resDb = Run-CmdLive $script:NodeExePath $dbArgs @{}
      if ($resDb.ExitCode -ne 0) {
        throw "خطا در راه‌اندازی یا خواندن دیتابیس محلی (کد $($resDb.ExitCode))."
      }
      $jsonLine = $resDb.Lines | Where-Object { $_ -like 'DB_INIT_JSON=*' } | Select-Object -Last 1
      if ($jsonLine) {
        try {
          $dbObj = ($jsonLine.Substring(13)) | ConvertFrom-Json
          $totalInv = [int]$dbObj.salesInvoicesCount + [int]$dbObj.purchaseInvoicesCount
          $dbDetailText = "متصل ($($dbObj.dbSizeKb) KB | اشخاص:$($dbObj.partiesCount) کالا:$($dbObj.itemsCount) فاکتور:$totalInv)"
        } catch {}
      }
    } else {
      Append-Log '[3/7] اسکریپت init-db.ts یافت نشد؛ دیتابیس هنگام شروع سرور ساخته می‌شود.'
      $dbDetailText = 'هنگام استارت سرور ایجاد می‌شود'
    }
    Set-StepStatus 2 'DONE' $dbDetailText
    $progressBar.Value = 44

    # STEP 4: Mode-specific engine (Electron / Web / Portable Builder)
    $currentStep = 3
    $elecExe = Join-Path $script:AppRoot 'node_modules\electron\dist\electron.exe'
    $elecInstallJs = Join-Path $script:AppRoot 'node_modules\electron\install.js'
    if ($selectedMode -eq 'WINDOWS_DESKTOP') {
      Set-StepStatus 3 'RUNNING' 'بررسی باینری دسکتاپ Electron...'
      if (-not (Test-Path $elecExe)) {
        Append-Log '[4/7] نصب موتور دسکتاپ ویندوزی Electron (--legacy-peer-deps)...'
        $resEl = Run-CmdLive $script:NpmCmdPath 'install -D --legacy-peer-deps --no-audit --no-fund electron' @{}
        if (-not (Test-Path $elecExe) -and (Test-Path $elecInstallJs)) {
          Append-Log '[4/7] تکمیل دانلود باینری Electron از طریق electron\install.js...'
          $null = Run-CmdLive $script:NodeExePath ('"' + $elecInstallJs + '"') @{}
        }
      }
      if (Test-Path $elecExe) {
        Append-Log "[4/7] موتور دسکتاپ Electron آماده است: $elecExe"
        Set-StepStatus 3 'DONE' 'باینری Electron ویندوز آماده اجراست'
      } else {
        Append-Log '[4/7] هشدار: باینری Electron دانلود نشد؛ اجرای مستقل App-Window جایگزین فعال خواهد شد.'
        Set-StepStatus 3 'WARN' 'App-Window مستقل جایگزین فعال شد'
      }
    } elseif ($selectedMode -eq 'WEB_BROWSER') {
      Set-StepStatus 3 'DONE' 'حالت سرور وب و PWA انتخاب شد'
      Append-Log '[4/7] نیازی به دانلود موتور دسکتاپ نیست؛ سرور وب روی مرورگر و PWA آماده می‌شود.'
    } else {
      Set-StepStatus 3 'RUNNING' 'نصب electron و electron-builder...'
      Append-Log '[4/7] نصب پکیج‌های Electron و electron-builder (--legacy-peer-deps)...'
      $resElB = Run-CmdLive $script:NpmCmdPath 'install -D --legacy-peer-deps --no-audit --no-fund electron electron-builder' @{}
      if ($resElB.ExitCode -ne 0) { throw "خطا در نصب electron-builder (کد $($resElB.ExitCode))." }
      if (-not (Test-Path $elecExe) -and (Test-Path $elecInstallJs)) {
        $null = Run-CmdLive $script:NodeExePath ('"' + $elecInstallJs + '"') @{}
      }
      Set-StepStatus 3 'DONE' 'ابزار ساخت تک‌فایل .exe آماده شد'
    }
    $progressBar.Value = 62

    # STEP 5: Build UI Bundle or Portable EXE
    $currentStep = 4
    $portableExeFound = $null
    if ($selectedMode -eq 'PORTABLE_EXE') {
      Set-StepStatus 4 'RUNNING' 'کامپایل و بسته‌بندی تک‌فایل Portable .exe...'
      Append-Log '[5/7] در حال اجرای npm run electron:build (ساخت بیلد و تک‌فایل در پوشه release)...'
      $resExe = Run-CmdLive $script:NpmCmdPath 'run electron:build' @{ CSC_IDENTITY_AUTO_DISCOVERY = 'false' }
      if ($resExe.ExitCode -ne 0) { throw "خطا در ساخت تک‌فایل Portable .exe (کد $($resExe.ExitCode))." }
      $relDir = Join-Path $script:AppRoot 'release'
      if (Test-Path $relDir) {
        $exeObj = Get-ChildItem -LiteralPath $relDir -Filter '*.exe' | Sort-Object LastWriteTime -Descending | Select-Object -First 1
        if ($exeObj) { $portableExeFound = $exeObj.FullName }
      }
      $step4Msg = if ($portableExeFound) { "ساخته شد: $(Split-Path -Leaf $portableExeFound)" } else { 'پوشه release آماده شد' }
      Set-StepStatus 4 'DONE' $step4Msg
    } else {
      Set-StepStatus 4 'RUNNING' 'ساخت باندل تولیدی فرانت‌اند (Vite Build)...'
      Append-Log '[5/7] در حال ساخت نسخه بهینه تولیدی (npm run build)...'
      $resBuild = Run-CmdLive $script:NpmCmdPath 'run build' @{}
      if ($resBuild.ExitCode -ne 0) { throw "خطا در کامپایل رابط کاربری (کد $($resBuild.ExitCode))." }
      Set-StepStatus 4 'DONE' 'باندل تولیدی dist با موفقیت ساخته شد'
    }
    $progressBar.Value = 78

    # STEP 6: Save profile & Create Desktop + Start Menu Shortcuts
    $currentStep = 5
    Set-StepStatus 5 'RUNNING' 'ذخیره تنظیمات و ساخت آیکون دسکتاپ...'
    if (-not (Test-Path $script:DataDir)) {
      New-Item -ItemType Directory -Path $script:DataDir -Force | Out-Null
    }
    $profileObj = @{
      installMode = $selectedMode
      port = $portNum
      allowLan = [bool]$chkLan.Checked
      shortcutCreated = [bool]$chkShortcut.Checked
      portableExePath = if ($portableExeFound) { $portableExeFound } else { $null }
      installedAt = (Get-Date).ToString('o')
      updatedAt = (Get-Date).ToString('o')
    }
    $profileJson = $profileObj | ConvertTo-Json -Depth 4
    [System.IO.File]::WriteAllText($script:ProfilePath, $profileJson, (New-Object System.Text.UTF8Encoding($false)))
    Append-Log "[6/7] پروفایل اجرایی ذخیره شد: $($script:ProfilePath) (حالت: $selectedMode | پورت: $portNum)"

    if ($chkShortcut.Checked) {
      $scCreatedList = New-Object 'System.Collections.Generic.List[string]'
      $shortcutScript = Join-Path $script:AppRoot 'launcher\create-shortcut.cjs'
      if (Test-Path $shortcutScript) {
        $resSc = Run-CmdLive $script:NodeExePath ('"' + $shortcutScript + '"') @{}
        if ($resSc.ExitCode -eq 0) {
          foreach ($ln in $resSc.Lines) {
            if ($ln -like 'Desktop shortcut(s) created:*') {
              $rawPaths = $ln.Substring('Desktop shortcut(s) created:'.Length).Trim()
              foreach ($sp in ($rawPaths -split '\|')) {
                if ($sp.Trim()) { $scCreatedList.Add($sp.Trim()) }
              }
            }
          }
        }
      }
      if ($scCreatedList.Count -eq 0) {
        Append-Log '[6/7] استفاده از سازنده مستقیم PowerShell برای آیکون دسکتاپ...'
        $scCreatedList = New-FallbackDesktopShortcut $selectedMode $portableExeFound
      }
      if ($scCreatedList.Count -gt 0) {
        foreach ($pItem in $scCreatedList) { Append-Log "[6/7] میانبر تایید شد: $pItem" }
        Set-StepStatus 5 'DONE' "آیکون در $($scCreatedList.Count) مسیر ساخته شد"
      } else {
        Append-Log '[6/7] هشدار: میانبر دسکتاپ ایجاد نشد؛ دسترسی پوشه دسکتاپ را بررسی کنید.'
        Set-StepStatus 5 'WARN' 'پروفایل ذخیره شد؛ ساخت آیکون ناموفق بود'
      }
    } else {
      Set-StepStatus 5 'DONE' 'پروفایل اجرا ذخیره شد (بدون ساخت آیکون)'
    }
    $progressBar.Value = 90

    # STEP 7: Verify backend server startup & DB connection
    $currentStep = 6
    $verifiedUrl = $null
    if ($selectedMode -ne 'PORTABLE_EXE') {
      Set-StepStatus 6 'RUNNING' 'تست شروع سرور داخلی و اتصال دیتابیس...'
      $winLauncher = Join-Path $script:AppRoot 'launcher\win-launcher.cjs'
      if (Test-Path $winLauncher) {
        Append-Log '[7/7] در حال راه‌اندازی و تست اتصال سرور داخلی مهرگان و سلامت دیتابیس...'
        $resVerify = Run-CmdLive $script:NodeExePath ('"' + $winLauncher + '" --verify-only --console') @{}
        if ($resVerify.ExitCode -ne 0) {
          throw "سرور داخلی مهرگان هنگام تست استارت با خطا متوقف شد (کد $($resVerify.ExitCode)). گزارش بالا را بررسی کنید."
        }
        $uLine = $resVerify.Lines | Where-Object { $_ -like 'SERVER_READY_URL=*' } | Select-Object -Last 1
        if ($uLine) { $verifiedUrl = $uLine.Substring(17).Trim() }
        Append-Log "[7/7] سرور و دیتابیس با موفقیت تست و تأیید شدند: $verifiedUrl"
        Set-StepStatus 6 'DONE' "سرور و دیتابیس متصل ($verifiedUrl)"
      } else {
        Set-StepStatus 6 'DONE' 'تنظیمات آماده اجراست'
      }
    } else {
      Set-StepStatus 6 'DONE' 'تک‌فایل Portable آماده اجراست'
    }
    $progressBar.Value = 100
    Refresh-SystemCheck

    # Auto launch if checked
    if ($chkAutoLaunch.Checked) {
      if ($selectedMode -eq 'PORTABLE_EXE' -and $portableExeFound -and (Test-Path $portableExeFound)) {
        Start-Process -FilePath $portableExeFound -WorkingDirectory (Split-Path -Parent $portableExeFound)
      } else {
        $winLauncher = Join-Path $script:AppRoot 'launcher\win-launcher.cjs'
        if (Test-Path $winLauncher) {
          Start-Process -FilePath $script:NodeExePath -ArgumentList ('"' + $winLauncher + '"') -WorkingDirectory $script:AppRoot -WindowStyle Hidden
        }
      }
    }

    if ($selectedMode -eq 'PORTABLE_EXE') {
      $relDir = Join-Path $script:AppRoot 'release'
      if (Test-Path $relDir) { Start-Process 'explorer.exe' ('"' + $relDir + '"') }
    }

    $modeLabelFa = switch ($selectedMode) {
      'WINDOWS_DESKTOP' { 'نسخه ویندوزی دسکتاپ مستقل' }
      'WEB_BROWSER'     { "نسخه وب و شبکه محلی (پورت $portNum)" }
      default           { 'تک‌فایل اجرایی Portable .exe' }
    }
    $verifiedUrlLine = if ($verifiedUrl) { "آدرس سرور داخلی: $verifiedUrl" + $NL } else { '' }
    $doneMsg = 'نصب و پیکربندی با موفقیت کامل انجام شد!' + $NL +
      "حالت فعال: $modeLabelFa" + $NL +
      $verifiedUrlLine +
      'از این پس با اجرای آیکون دسکتاپ یا START_MEHREGAN.bat، برنامه مستقیماً در همین حالت اجرا می‌شود.'
    [System.Windows.Forms.MessageBox]::Show($doneMsg, 'تکمیل نصب مهرگان', 'OK', 'Information') | Out-Null
    $form.Close()
  } catch {
    $errMsg = $_.Exception.Message
    Set-StepStatus $currentStep 'ERROR' 'متوقف شد'
    Append-Log "[ERROR] $errMsg"
    [System.Windows.Forms.MessageBox]::Show(('خطا در مرحله نصب:' + $NL + $errMsg + $NL + $NL + 'جزئیات کامل در کادر مشکی پایین و فایل .mehregan-data\setup-wizard.log ثبت شد.'), 'خطای نصب مهرگان', 'OK', 'Error') | Out-Null
  } finally {
    $btnInstall.Enabled = $true
    $btnClose.Enabled = $true
    $btnBrowseRoot.Enabled = $true
    $rbWin.Enabled = $true
    $rbWeb.Enabled = $true
    $rbExe.Enabled = $true
  }
})

[void]$form.ShowDialog()
`;

export function toUtf8Base64(text: string): string {
  const bytes = new TextEncoder().encode('\uFEFF' + text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  if (typeof btoa === 'function') {
    return btoa(binary);
  }
  return Buffer.from(bytes).toString('base64');
}

export function getSetupWizardBatContentCRLF(): string {
  const b64 = toUtf8Base64(SETUP_WIZARD_PS1);
  const lines = [
    '@echo off',
    'setlocal EnableExtensions',
    'chcp 65001 >nul 2>&1',
    'cd /d "%~dp0"',
    'title Mehregan ERP - Graphical Setup Wizard',
    'set "MEHREGAN_WIZARD_ROOT=%~dp0"',
    'if "%MEHREGAN_WIZARD_ROOT:~-1%"=="\\" set "MEHREGAN_WIZARD_ROOT=%MEHREGAN_WIZARD_ROOT:~0,-1%"',
    'set "PS_EXE=%SystemRoot%\\System32\\WindowsPowerShell\\v1.0\\powershell.exe"',
    'if not exist "%PS_EXE%" set "PS_EXE=powershell.exe"',
    'set "PS1_FILE=%TEMP%\\mehregan-setup-wizard-%RANDOM%.ps1"',
    'set "B64_FILE=%TEMP%\\mehregan-setup-wizard-%RANDOM%.b64"',
    '> "%B64_FILE%" (',
  ];

  for (let i = 0; i < b64.length; i += 120) {
    lines.push(`  echo ${b64.slice(i, i + 120)}`);
  }

  lines.push(
    ')',
    'if not exist "%B64_FILE%" (',
    '  echo [ERROR] Failed to write temporary wizard payload.',
    '  pause',
    '  endlocal & exit /b 1',
    ')',
    '"%PS_EXE%" -NoProfile -ExecutionPolicy Bypass -Command "$raw = [IO.File]::ReadAllText($env:B64_FILE) -replace \'\\s+\',\'\'; [IO.File]::WriteAllBytes($env:PS1_FILE, [Convert]::FromBase64String($raw))"',
    'set "DEC_EXIT=%errorlevel%"',
    'if exist "%B64_FILE%" del /f /q "%B64_FILE%" >nul 2>&1',
    'if %DEC_EXIT% NEQ 0 (',
    '  echo [ERROR] Could not decode setup wizard script ^(code %DEC_EXIT%^).',
    '  if exist "%PS1_FILE%" del /f /q "%PS1_FILE%" >nul 2>&1',
    '  pause',
    '  endlocal & exit /b %DEC_EXIT%',
    ')',
    'if not exist "%PS1_FILE%" (',
    '  echo [ERROR] Could not extract graphical setup wizard.',
    '  pause',
    '  endlocal & exit /b 1',
    ')',
    '"%PS_EXE%" -NoProfile -ExecutionPolicy Bypass -STA -File "%PS1_FILE%"',
    'set "WIZ_EXIT=%errorlevel%"',
    'if exist "%PS1_FILE%" del /f /q "%PS1_FILE%" >nul 2>&1',
    'if %WIZ_EXIT% NEQ 0 (',
    '  echo.',
    '  echo [ERROR] Setup wizard exited with error code %WIZ_EXIT%.',
    '  echo Please read the error message above.',
    '  pause',
    ')',
    'endlocal & exit /b %WIZ_EXIT%'
  );

  return lines.join('\r\n') + '\r\n';
}

export function downloadSetupWizardBat(): void {
  const crlfContent = getSetupWizardBatContentCRLF();
  const bytes = new TextEncoder().encode(crlfContent);
  const blob = new Blob([bytes], { type: 'application/x-msdos-program;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'Mehregan-Setup-Wizard.bat';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
