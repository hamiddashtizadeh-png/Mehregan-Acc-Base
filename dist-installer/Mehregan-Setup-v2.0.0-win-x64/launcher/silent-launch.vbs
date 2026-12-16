' ==============================================================================
' Mehregan ERP - Backward-Compatible Silent Launcher (Pure ASCII Paths)
' If a legacy Desktop shortcut still invokes this VBS file, delegates directly
' to win-launcher.cjs with full Node detection and clear error reporting.
' ==============================================================================
Option Explicit

Dim WshShell, FSO, AppRoot, DistHtml, TsxDir, WinLauncher, SetupBat, PsLauncher
Dim NodeExe, LocalNode, Pf86Node, ScoopNode, ExitCode, CommandLine

Set WshShell = CreateObject("WScript.Shell")
Set FSO = CreateObject("Scripting.FileSystemObject")

AppRoot = FSO.GetParentFolderName(FSO.GetParentFolderName(WScript.ScriptFullName))
DistHtml = AppRoot & "\dist\index.html"
TsxDir = AppRoot & "\node_modules\tsx"
WinLauncher = AppRoot & "\launcher\win-launcher.cjs"
SetupBat = AppRoot & "\SETUP_MEHREGAN.bat"
PsLauncher = AppRoot & "\launcher\launch-mehregan.ps1"

WshShell.CurrentDirectory = AppRoot

' 1. If first-time setup has not completed yet, run SETUP_MEHREGAN.bat visibly
If (Not FSO.FolderExists(TsxDir)) Or (Not FSO.FileExists(DistHtml)) Then
  If FSO.FileExists(SetupBat) Then
    WshShell.Run "cmd.exe /c """ & SetupBat & """", 1, False
    WScript.Quit 0
  Else
    MsgBox "Setup files missing. Please run SETUP_MEHREGAN.bat.", 16, "Mehregan ERP"
    WScript.Quit 1
  End If
End If

' 2. Locate Node.js across standard Windows paths
NodeExe = ""
LocalNode = WshShell.ExpandEnvironmentStrings("%LOCALAPPDATA%") & "\Programs\node\node.exe"
Pf86Node = "C:\Program Files (x86)\nodejs\node.exe"
ScoopNode = WshShell.ExpandEnvironmentStrings("%USERPROFILE%") & "\scoop\shims\node.exe"

If FSO.FileExists(AppRoot & "\runtime\node.exe") Then
  NodeExe = AppRoot & "\runtime\node.exe"
ElseIf FSO.FileExists("C:\Program Files\nodejs\node.exe") Then
  NodeExe = "C:\Program Files\nodejs\node.exe"
ElseIf FSO.FileExists(Pf86Node) Then
  NodeExe = Pf86Node
ElseIf FSO.FileExists(LocalNode) Then
  NodeExe = LocalNode
ElseIf FSO.FileExists(ScoopNode) Then
  NodeExe = ScoopNode
Else
  NodeExe = "node.exe"
End If

On Error Resume Next
If FSO.FileExists(WinLauncher) Then
  CommandLine = """" & NodeExe & """ """ & WinLauncher & """"
  ExitCode = WshShell.Run(CommandLine, 0, True)
  If Err.Number <> 0 Then
    Err.Clear
    If FSO.FileExists(PsLauncher) Then
      WshShell.Run "powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File """ & PsLauncher & """", 7, False
    Else
      MsgBox "Node.js could not be started (" & NodeExe & "). Please run START_MEHREGAN.bat to diagnose.", 16, "Mehregan ERP"
    End If
  ElseIf ExitCode <> 0 Then
    MsgBox "Mehregan ERP returned exit code " & ExitCode & ". Please run START_MEHREGAN.bat or check .mehregan-data\launcher.log.", 16, "Mehregan ERP"
  End If
Else
  MsgBox "Mehregan launcher file not found. Please run SETUP_MEHREGAN.bat once.", 16, "Mehregan ERP"
End If
On Error GoTo 0

Set WshShell = Nothing
Set FSO = Nothing
