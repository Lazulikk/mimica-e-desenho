@echo off
setlocal
cd /d "%~dp0"
set WRANGLER_SEND_METRICS=false
set WRANGLER_HIDE_BANNER=true
if not exist node_modules\.bin\wrangler.cmd (
  call npm ci --no-fund --no-audit
  if errorlevel 1 goto erro
)
echo Escolha uma senha longa e exclusiva. Use apenas letras sem acentos, numeros e sinais ASCII.
echo O valor fica oculto. A troca reinicia a sala e encerra as sessoes do anfitriao.
call node_modules\.bin\wrangler.cmd secret put CARTAS_CHAVE
if errorlevel 1 goto erro
echo Senha gravada. Se a sala estava ativa, a troca pode levar ate 5 minutos.
echo Entre pelo site:
echo https://jogo.example.org
pause
exit /b 0
:erro
echo Falha ao gravar a senha. Confira as mensagens acima.
pause
exit /b 1
