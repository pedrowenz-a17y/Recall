# Recall no Mistral Apps

Este pacote serve a versão web do Recall. O Voxtral Mini 4B Realtime roda no navegador com WebGPU, em blocos de áudio. O primeiro uso baixa vários GB do Hugging Face. A transcrição local dispensa chave e chamadas à API da Mistral. A hospedagem é um serviço separado e pode ter custos.

## Projeto já preparado

Na pasta do projeto Mistral com o módulo web, use Node 24, Bun, uv e a CLI oficial da Mistral. O modo de desenvolvimento abaixo dispensa o gateway de autenticação da plataforma. A entrada no Recall continua usando Firebase.

```sh
bun run install-all
bun run check
mistral dev --no-open --no-gateway
```

Abra `http://localhost:5173/app`. Em **Capturar reunião**, **Iniciar gravação** ou **Importar áudio ou vídeo**, confira o **Modelo de transcrição** antes de começar. Use falas fictícias para avaliar o reconhecimento na máquina de destino. Verifique nomes próprios, números e negações antes de usar qualquer transcrição.

## Gerar outro pacote a partir do repositório

Na raiz do Recall, gere uma pasta de destino nova. O script recusa um projeto que já possua módulos. Ele copia somente a versão web compilada, o servidor e os cabeçalhos de segurança.

```sh
ONNXRUNTIME_NODE_INSTALL=skip npm ci
npm run build:auth
mistral apps init my-app --caps deployment/apps --no-git --no-save-config
node deploy/mistral/prepare.mjs my-app
```

No projeto gerado, siga os passos acima. O módulo web escuta a porta informada pela plataforma e usa 5173 em desenvolvimento. Após uma atualização de arquivos, reinicie o servidor.

## Publicação

Confirme o preço da hospedagem, a organização e o workspace antes do deploy. Se o requisito for custo zero, publique apenas com um limite de cobrança garantido. Autentique pelo navegador com `mistral login` em um ambiente com armazenamento de credenciais seguro. Nunca inclua chaves no código, no pacote ou no navegador.

Confira a autorização do domínio de publicação no Firebase Authentication, o acesso a WebGPU e o download dos pesos antes de distribuir. Esta versão não altera a extensão nem o instalador nativo de Windows.
