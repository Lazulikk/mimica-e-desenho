@echo off
setlocal
cd /d "%~dp0"
set WRANGLER_SEND_METRICS=false
set WRANGLER_HIDE_BANNER=true
if not exist node_modules\.bin\wrangler.cmd (
  call npm ci --no-fund --no-audit
  if errorlevel 1 goto erro
)
node build.mjs
if errorlevel 1 goto erro
call node_modules\.bin\wrangler.cmd deploy --dry-run
if errorlevel 1 goto erro
call node_modules\.bin\wrangler.cmd deploy --keep-vars --durable-objects-code-update-mode immediate
if errorlevel 1 goto erro
echo Site: https://jogo.example.org
exit /b 0
:erro
echo Falha ao publicar. Confira as mensagens acima.
exit /b 1
