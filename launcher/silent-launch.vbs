' ==============================================================================
' Mehregan ERP - Instant Silent Windows Desktop Launcher (Pure ASCII Paths)
' ==============================================================================
Option Explicit

Dim WshShell, FSO, AppRoot, ElectronExe, ElectronMain, DistHtml, TsxDir, WinLauncher, SetupBat

Set WshShell = CreateObject("WScript.Shell")
Set FSO = CreateObject("Scripting.FileSystemObject")

AppRoot = FSO.GetParentFolderName(FSO.GetParentFolderName(WScript.ScriptFullName))
ElectronExe = AppRoot & "\node_modules\electron\dist\electron.exe"
ElectronMain = AppRoot & "\electron-main.cjs"
DistHtml = AppRoot & "\dist\index.html"
TsxDir = AppRoot & "\node_modules\tsx"
WinLauncher = AppRoot & "\launcher\win-launcher.cjs"
SetupBat = AppRoot & "\SETUP_MEHREGAN.bat"

WshShell.CurrentDirectory = AppRoot

' 1. If first-time setup has not completed yet, run SETUP_MEHREGAN.bat visibly
If (Not FSO.FolderExists(TsxDir)) Or (Not FSO.FileExists(DistHtml)) Then
  If FSO.FileExists(SetupBat) Then
    WshShell.Run "cmd.exe /c """ & SetupBat & """", 1, False
    WScript.Quit 0
  End If
End If

' 2. Fast browser-independent launch directly via Electron when installed
If FSO.FileExists(ElectronExe) And FSO.FileExists(ElectronMain) Then
  WshShell.Run """" & ElectronExe & """ """ & ElectronMain & """", 1, False
  WScript.Quit 0
End If

' 3. Fallback via silent Node launcher (if Electron was not installed offline)
Dim NodeExe, LocalNode
NodeExe = ""
LocalNode = WshShell.ExpandEnvironmentStrings("%LOCALAPPDATA%") & "\Programs\node\node.exe"
If FSO.FileExists(AppRoot & "\runtime\node.exe") Then
  NodeExe = AppRoot & "\runtime\node.exe"
ElseIf FSO.FileExists("C:\Program Files\nodejs\node.exe") Then
  NodeExe = "C:\Program Files\nodejs\node.exe"
ElseIf FSO.FileExists(LocalNode) Then
  NodeExe = LocalNode
Else
  NodeExe = "node"
End If

If FSO.FileExists(WinLauncher) Then
  WshShell.Run """" & NodeExe & """ """ & WinLauncher & """", 0, False
Else
  MsgBox "Mehregan launcher file not found. Please run SETUP_MEHREGAN.bat once.", 16, "Mehregan ERP"
End If

Set WshShell = Nothing
Set FSO = Nothing
