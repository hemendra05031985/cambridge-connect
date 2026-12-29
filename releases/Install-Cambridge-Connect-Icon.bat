@echo off
setlocal
set "DIR=%~dp0"
set "HTML=%DIR%CambridgeConnect.html"
if not exist "%HTML%" set "HTML=%USERPROFILE%\Downloads\CambridgeConnect.html"
if not exist "%HTML%" (
  echo Could not find CambridgeConnect.html in this folder or Downloads.
  pause
  exit /b 1
)
set "ICO=%DIR%CambridgeConnect.ico"
if not exist "%ICO%" set "ICO=%USERPROFILE%\Downloads\CambridgeConnect.ico"
set "BROWSER="
for %%B in ("%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" "%LocalAppData%\Google\Chrome\Application\chrome.exe") do (
  if not defined BROWSER if exist %%B set "BROWSER=%%~B"
)
powershell -NoProfile -Command "$ws=New-Object -ComObject WScript.Shell; $s=$ws.CreateShortcut([Environment]::GetFolderPath('Desktop') + '\Cambridge Connect.lnk'); if ('%BROWSER%' -ne '') { $s.TargetPath='%BROWSER%'; $s.Arguments='--app=file:///' + ('%HTML%'.Replace('\','/')) } else { $s.TargetPath='%HTML%' }; if (Test-Path '%ICO%') { $s.IconLocation='%ICO%' }; $s.Description='Cambridge Connect - Multilingual WhatsApp Broadcast Desk'; $s.Save()"
echo Desktop shortcut "Cambridge Connect" created with app icon!
pause
