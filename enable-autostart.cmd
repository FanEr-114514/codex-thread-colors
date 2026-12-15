@echo off
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File "%~dp0launcher.ps1" -Install
if errorlevel 1 pause
