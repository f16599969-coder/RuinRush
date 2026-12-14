@echo off
chcp 65001 >nul
cd /d "%~dp0"
title RUIN RUSH - Mobile
node tools\serve.mjs --phone
if errorlevel 1 pause
