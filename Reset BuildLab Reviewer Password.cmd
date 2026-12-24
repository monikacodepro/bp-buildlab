@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -File "scripts\reset-reviewer-password.ps1"
pause 
