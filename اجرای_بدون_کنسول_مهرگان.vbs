' ==============================================================================
' Mehregan ERP - Single-Click Silent Desktop Launcher
' اجرای مستقیم، بی‌صدا و بدون تداخل سامانه حسابداری مهرگان روی ویندوز
' ==============================================================================

Option Explicit

Dim WshShell, FSO, CurrentDirectory, WinStartBat, NeedsInstall, WindowMode

Set WshShell = CreateObject("WScript.Shell")
Set FSO = CreateObject("Scripting.FileSystemObject")

CurrentDirectory = FSO.GetParentFolderName(WScript.ScriptFullName)
WinStartBat = CurrentDirectory & "\launcher\win-start.bat"

' Show console ONLY on first-ever setup if node_modules is missing; otherwise run 100% silently (0)
NeedsInstall = Not FSO.FolderExists(CurrentDirectory & "\node_modules\tsx")
If NeedsInstall Then
  WindowMode = 1
Else
  WindowMode = 0
End If

If FSO.FileExists(WinStartBat) Then
  WshShell.Run "cmd.exe /c """ & WinStartBat & """", WindowMode, False
Else
  WshShell.Run "cmd.exe /c """ & CurrentDirectory & "\START_MEHREGAN.bat""", 1, False
End If

Set WshShell = Nothing
Set FSO = Nothing
