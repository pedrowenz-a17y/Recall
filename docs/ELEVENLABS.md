# Recall · ElevenLabs na gravação

A opção **ElevenLabs · Scribe v2** transcreve a fala do microfone ou do som compartilhado durante a gravação web e PWA. A captura do navegador continua a mesma. O Whisper é a opção inicial. Visitantes, arquivos e **Só revisar e copiar** continuam no aparelho. O cofre nativo do Windows não mudou.

## Ativação no projeto recall-806ea

O ZIP inclui o site compilado, o serviço separado e dois comandos de Windows. O Hosting publica apenas apps/auth/dist. Publicar apenas o site mantém o Whisper disponível. A opção de nuvem exige a função, uma chave válida e um usuário liberado.

1. Use Node.js 22 LTS e extraia o ZIP inteiro. Confirme primeiro se o projeto já tem plano Blaze e se o uso do Google Cloud, Secret Manager e ElevenLabs está autorizado. O script não habilita faturamento. Estabeleça limites de créditos e alertas de uso. Não use dados de pacientes na avaliação.
2. Em [Firebase Authentication](https://console.firebase.google.com/project/recall-806ea/authentication/users), copie o UID da conta de teste com e-mail verificado. Em [ElevenLabs](https://elevenlabs.io/app/settings/api-keys), gere uma chave restrita à transcrição, com limite de créditos. A conexão do chat com ElevenLabs não fornece credenciais ao site.
3. Abra **scripts/activate-scribe.cmd**. A rotina executa os testes do servidor, pede login no Firebase, define ou atualiza dois segredos e publica somente a função. Informe primeiro a chave de transcrição e depois o UID autorizado. Para mais contas, use UIDs separados por vírgula. Nunca cole a chave no chat, no código, em VITE_* ou no GitHub.
4. Abra **Publicar Recall no Firebase.cmd** para atualizar o Hosting. Aguarde a confirmação. Abra [o app](https://recall-806ea.web.app/app), entre na conta liberada e escolha **Iniciar gravação → Transcrição → ElevenLabs · Scribe v2**. Confirme a autorização. A verificação inicial testa o acesso à função sem enviar áudio. Só a transcrição de uma frase fictícia testa a chave, a rede e o saldo do provedor.

Para uma implantação manual, na raiz do pacote, execute uma linha por vez. Executar estes comandos substitui o uso dos dois scripts.

```sh
npm ci --ignore-scripts --prefix apps/scribe
npm test --prefix apps/scribe
npx --yes firebase-tools@15.38.1 login --interactive
npx --yes firebase-tools@15.38.1 functions:secrets:set RECALL_ELEVENLABS_API_KEY --config firebase.scribe.json --project recall-806ea
npx --yes firebase-tools@15.38.1 functions:secrets:set RECALL_SCRIBE_UIDS --config firebase.scribe.json --project recall-806ea
npx --yes firebase-tools@15.38.1 deploy --config firebase.scribe.json --only functions:recall-scribe --project recall-806ea
npx --yes firebase-tools@15.38.1 deploy --only hosting --project recall-806ea
```

## Dados e operação

- O Recall envia trechos de voz de até 12 segundos em PCM mono a 16 kHz, por fonte, durante a gravação. Há atraso até se formar cada trecho. Não é ditado palavra por palavra. Silêncio e teste de microfone não acionam o provedor. Microfone e som compartilhado podem gerar cobranças separadas.
- A função em us-central1 confere o token Firebase, revogação, e-mail verificado, UID autorizado, declaração de consentimento e limites de formato. A função recebe o áudio e o encaminha ao Scribe v2. O aplicativo usa os tempos da primeira e da última palavra de cada trecho quando válidos. O serviço não grava mídia ou texto no Firestore e não registra seu conteúdo em logs próprios. O tratamento e retenção do provedor dependem do contrato. Não há garantia de retenção zero.
- Há um pedido ativo e até 24 pedidos por minuto por usuário em cada instância. Reiniciar a instância reinicia o contador. Essa proteção não constitui um teto de gastos. Mantenha a chave restrita. Antes de abrir o serviço ao público, adicione proteção de aplicação, cotas persistentes e monitoramento e faça uma avaliação de privacidade e transferência internacional.
- Em falha, a gravação pausa. A fila permanece em memória até fechar. Use **Baixar gravação** se a cópia ainda estiver disponível, até 30 minutos. Você pode importá-la com Whisper. **Reenviar trecho** pode consumir novos créditos. O aplicativo não reenvia automaticamente. Fechar a página não cancela cobranças de solicitações já aceitas.
- Para retirar acesso, atualize a lista de UIDs e reimplante a função. Para interromper o uso imediatamente, revogue a chave no painel do provedor. Para reverter a interface, restaure a versão anterior do Hosting. Nenhuma regra ou coleção do Firestore precisa mudar.

## Validação desta entrega

Cinco testes locais do servidor e dois testes de interface com autenticação emulada cobrem autorização, erros, formato PCM, restrição de uso, pausa, recuperação de áudio e tempos. O SDK oficial usou uma resposta fictícia. O serviço não foi implantado. Chave real, créditos, aprovação dos termos, execução dos arquivos CMD no Windows e precisão da transcrição no provedor continuam sem validação.
