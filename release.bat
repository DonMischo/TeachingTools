@echo off
rem TT - Teaching Tools: Windows-App nur bauen oder als Release veroeffentlichen
rem (Version erhoehen, Tag pushen, GitHub Actions baut den Installer). Siehe desktop\release.ps1.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0desktop\release.ps1" %*
