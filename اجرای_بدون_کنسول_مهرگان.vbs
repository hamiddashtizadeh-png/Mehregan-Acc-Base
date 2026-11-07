' ==============================================================================
' Mehregan ERP - Silent Native Windows Launcher (Without Command Prompt Window)
' سامانه حسابداری و مدیریت کسب‌وکار مهرگان - اجرای بی‌صدا بدون پنجره سیاه کنسول
' ==============================================================================

Option Explicit

Dim WshShell, FSO, CurrentDirectory, StartBatchPath, AppCmd

Set WshShell = CreateObject("WScript.Shell")
Set FSO = CreateObject("Scripting.FileSystemObject")

' Get directory of this VBS script
CurrentDirectory = FSO.GetParentFolderName(WScript.ScriptFullName)

' 1. Check and start the server in hidden background process (WindowStyle = 0)
StartBatchPath = CurrentDirectory & "\START_MEHREGAN.bat"

' Launch the server silently in the background
WshShell.Run "cmd.exe /c """ & CurrentDirectory & "\شروع_در_پنجره_مستقل.bat""", 0, False

Set WshShell = Nothing
Set FSO = Nothing
