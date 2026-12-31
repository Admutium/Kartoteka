@echo off
setlocal
cd /d "%~dp0"
set "PATH=%LOCALAPPDATA%\Programs\go\bin;%LOCALAPPDATA%\Programs\Wails\bin;%LOCALAPPDATA%\Programs\node-v26.15.1-win-x64;%PATH%"
set "WAILS_DEV_ALLOWED_HOSTS=wails.localhost"
set "GOMAXPROCS=5"
wails build -trimpath -o Kartoteka.exe
if errorlevel 1 pause
