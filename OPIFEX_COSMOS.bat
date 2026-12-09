@echo off
title OPIFEX COSMOS DESKTOP
cd /d "%~dp0"
start "" /b "%~dp0node_modules\.bin\electron.cmd" .
exit /b 0
