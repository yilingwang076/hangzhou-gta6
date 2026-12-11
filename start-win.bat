@echo off
chcp 65001 >nul
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo 未检测到 Node.js，请先安装 Node.js (18 及以上版本): https://nodejs.org/
  pause
  exit /b 1
)

if "%PORT%"=="" set PORT=3196
echo 正在启动杭州版 GTA6 本地服务 (http://127.0.0.1:%PORT%/) ...
start "" /b cmd /c "timeout /t 1 /nobreak >nul && start http://127.0.0.1:%PORT%/"
node server.mjs
pause
