@echo off
rem TT - Teaching Tools als Windows-App bauen (Electron, ohne Docker).
rem Ergebnis in desktop\dist\ - siehe desktop\build.ps1. Option: -NoInstaller
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0desktop\build.ps1" %*
