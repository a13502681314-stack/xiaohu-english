@echo off
chcp 65001 >nul
title 三年级英语单词点读
cd /d "%~dp0"
node "scripts\server.js" 8765 --open
pause
