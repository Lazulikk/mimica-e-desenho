@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Mimica e Desenho
node servidor.mjs --link --abrir
pause
