@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Mimica e Desenho - TESTE
rem Partida de teste: porta e dados proprios, nao mexe na partida de verdade.
set PORT=8341
set CARTAS_DADOS=%~dp0dados\teste
node servidor.mjs --link --robos --abrir
pause
