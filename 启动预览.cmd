@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo 请先安装 Node.js 24，再重新打开此文件。
  pause
  exit /b 1
)
echo 在浏览器中打开 http://127.0.0.1:4173/
echo 请保持这个窗口打开。退出请按 Ctrl+C。
node tools/preview.mjs
pause

