@echo off
setlocal
cd /d "%~dp0"
set "RUNTIME=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies"
if exist "%RUNTIME%\native\git\cmd\git.exe" set "PATH=%RUNTIME%\native\git\cmd;%PATH%"
if exist "%RUNTIME%\python\python.exe" (
  "%RUNTIME%\python\python.exe" -I "%~dp0tools\journey_editor.py"
) else (
  py -3 -I "%~dp0tools\journey_editor.py"
)
if errorlevel 1 pause
