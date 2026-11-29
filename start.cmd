@echo off
rem Double-click to run GetPaneled. Passes any arguments through (e.g. start.cmd -Prod).
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start.ps1" %*
if errorlevel 1 pause
