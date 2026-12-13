@echo off
setlocal
pushd "%~dp0" || exit /b 1
where node.exe >nul 2>nul
if errorlevel 1 (
  echo Instale o Node.js LTS e tente novamente.
  goto finish
)
echo Use somente o exemplo publico Primeiro episodio da ElevenLabs.
echo Nao use gravacoes de clientes. O audio ficara publico ao publicar o site.
if not "%~1"=="" (
  node scripts\landing-voice.mjs "%~f1"
) else (
  node scripts\landing-voice.mjs "voz.mp3"
)
if errorlevel 1 goto finish
echo Se quiser publicar, abra Publicar Recall no Firebase.cmd.
:finish
popd
pause
