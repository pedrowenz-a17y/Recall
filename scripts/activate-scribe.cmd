@echo off
setlocal
pushd "%~dp0.." || exit /b 1
echo Recall - Ativacao opcional do ElevenLabs em recall-806ea
echo Requer Firebase Blaze ja ativo. Firebase e ElevenLabs podem gerar custos.
echo Voce vai definir duas versoes de segredos e publicar a funcao recallScribe.
echo A chave deve ser restrita a Speech to Text. Separe tambem o UID do Firebase.
echo Para cancelar, pressione N.
choice /C SN /N /M "Deseja continuar? [S/N] "
if errorlevel 2 goto cancel
if not errorlevel 1 goto cancel
if not exist "firebase.scribe.json" goto fail
node -e "process.exit(Number(process.versions.node.split('.')[0])>=22?0:1)"
if errorlevel 1 goto fail
call npm.cmd ci --ignore-scripts --no-fund --prefix apps\scribe
if errorlevel 1 goto fail
call npm.cmd test --prefix apps\scribe
if errorlevel 1 goto fail
call npx.cmd --yes firebase-tools@15.38.1 login --interactive
if errorlevel 1 goto fail
echo Informe a chave de API apenas no campo seguro do Firebase CLI.
call npx.cmd --yes firebase-tools@15.38.1 functions:secrets:set RECALL_ELEVENLABS_API_KEY --config firebase.scribe.json --project recall-806ea
if errorlevel 1 goto fail
echo Informe o UID autorizado em Firebase Authentication. Separe varios UIDs com virgula.
call npx.cmd --yes firebase-tools@15.38.1 functions:secrets:set RECALL_SCRIBE_UIDS --config firebase.scribe.json --project recall-806ea
if errorlevel 1 goto fail
call npx.cmd --yes firebase-tools@15.38.1 deploy --config firebase.scribe.json --only functions:recall-scribe --project recall-806ea
if errorlevel 1 goto fail
echo Funcao publicada. Atualize o site com Publicar Recall no Firebase.cmd.
echo Valide o resultado no app com uma gravacao ficticia curta.
pause
:cancel
popd
exit /b 0
:fail
echo Ativacao nao confirmada. Confira o Node.js 22, a extracao do ZIP e a mensagem acima.
popd
pause
exit /b 1
