# Recall AI

Transforme conversas em conhecimento consultável. O Recall AI reúne transcrições, referências, resumos, anotações e mapas em conversas independentes. A versão web usa o Firebase para contas e conversas. A edição desktop mantém o cofre SQLCipher, o Whisper e a integração com o Ollama.

Veja o [estado da implementação](IMPLEMENTATION_STATUS.md), a [arquitetura](docs/architecture/ARCHITECTURE.md) e o [guia de uso](docs/USER_GUIDE.md).

## Recall no navegador

**Candidata Premium em avaliação, 13/12/2026** · [Vídeo com a voz da ElevenLabs](entrega/Recall-Premium-ElevenLabs.mp4) · [Telas, builds, testes e limitações](entrega/premium/README.md) · [Andamento](RECALL_PREMIUM_UPDATE_STATUS.md)

O tutorial abre automaticamente na primeira visita a cada área com guia. Se fechar antes de concluir, você pode retomá-lo manualmente. O progresso fica neste navegador ou instalação. A opção **Abrir tutoriais na primeira visita a cada área** fica em **Configurações → Geral**.

O botão **Tutorial** acima do perfil acompanha a página e a aba ativa. Use o botão da própria janela em áreas como captura e configurações. Cada guia destaca os controles sem executar as ações. Avance com **Próximo**, feche para continuar depois ou escolha **Concluir**. O progresso fica no navegador ou na instalação do Windows.

Em **Configurações → Geral**, use **Refazer tutorial** para a página atual ou abra **Tutoriais concluídos** para reativar outra área. O botão volta a aparecer quando você visitar essa área.

A apresentação pública fica em `/`, o [tutorial](https://recall-806ea.web.app/tutorial.html) em `/tutorial.html` e o aplicativo em `/app`. Escolha **Criar conta** ou **Entrar** na página inicial. **Ver exemplo** abre a demonstração interativa. Use **Explorar exemplos** para abrir uma conversa fictícia. Abra **Configurações** para escolher o movimento, a paleta e o som. No início, **Iniciar gravação** seleciona o microfone. **Capturar reunião** seleciona o áudio compartilhado onde houver suporte. **Importar áudio ou vídeo** transcreve no aparelho. Em **Modelo de transcrição**, o Recall oferece Voxtral Mini 4B da Mistral em máquinas com WebGPU, Whisper Small ou Tiny e NVIDIA Parakeet v3 experimental em CPU (cerca de 650 MB no primeiro uso). O Voxtral detecta o idioma e baixa vários GB no primeiro uso. Sem WebGPU, a seleção inicial é o Small, de 190 MB. Uma falha de processamento permite escolher outro modelo manualmente. **Mais opções → Importar texto** recebe transcrições prontas.

Em uma conversa, abra **Revisar trechos** para corrigir o texto ou **Relatórios** para escolher fontes, editar e exportar. A conta verificada sincroniza o texto salvo. As cópias de áudio são opcionais e locais. Para usar outro sistema sem criar histórico, escolha **Revisar e copiar**.

Em uma conversa, use **Resumo** para selecionar frases e extrair decisões. No **Mapa mental**, edite os tópicos e baixe PNG ou PDF. Na linha do tempo, selecione um trecho para consultar a transcrição. O áudio só é reproduzido quando há mídia disponível neste aparelho.

**Skills** permite pesquisar citações, identificar decisões e revisar uma cópia do texto. **Relatórios** oferece 13 modelos. Salve a conversa para manter o histórico local deste navegador. Na busca, **Exportar dados antigos** recupera dados de organização quando eles existirem.

[Comparar os modelos de transcrição local](docs/TRANSCRICAO_LOCAL.md)

Essas ferramentas rodam no navegador. O assistente opcional usa Firebase AI Logic quando configurado. O projeto usa Firebase Hosting, Authentication e Cloud Firestore. [Configurar e publicar a versão web](docs/FIREBASE_AUTH.md)

[Preparar o Recall para Mistral Apps](deploy/mistral/README.md)

### Instalar o PWA e mover transcrições

Depois de publicar o build SaaS em HTTPS, abra a página do Recall e escolha **Instalar aplicativo**. No iPhone ou iPad, abra no Safari e use **Compartilhar → Adicionar à Tela de Início**. A página inicial instalada abre offline após o primeiro carregamento completo. Login, leitura dos dados da nuvem, gravação de alterações e IA exigem conexão.

No menu da conta, **Meu perfil** reúne nome, tema, avisos de atualização, exportação, recuperação e exclusão. Em **Migrar do cofre local**, importe os arquivos JSON que você exportou do Recall para Windows. Confira as cópias na lista de conversas antes de decidir o destino dos arquivos locais.

Para testar antes da publicação, instale Node 24, Java 21 e Chromium do Playwright. A suíte usa um projeto de demonstração isolado.

```sh
npm ci
npx playwright install chromium
RECALL_TEST_FIRESTORE=1 RECALL_TEST_GOOGLE_POPUP=1 npx --yes firebase-tools@15.38.1 emulators:exec --only auth,firestore --project demo-recall-saas "bash scripts/check-saas.sh"
```

O comando de produção é `npm run build:auth`. O conteúdo publicado vem de `apps/auth/dist`. Para configuração, custos, limites, implantação e resultados dos testes, consulte o [relatório da migração SaaS](docs/SAAS_PWA.md).

## Download para Windows

O instalador 0.6.10 para Windows x64 inclui o Recall, o Whisper Large v3 Turbo como padrão de transcrição em português, o Ollama para CPU e a extensão Chrome em um único arquivo. [Instalação e primeiro uso](docs/WINDOWS_OLLAMA.md) · [Versões para Windows](https://github.com/pedrowenz-a17y/Recall/releases)

Para usar Google, Apple ou e-mail pelo Firebase, configure um projeto e publique a página de entrada do Recall. [Configurar Firebase Authentication](docs/FIREBASE_AUTH.md)

## Desenvolvimento

Use Node 24, npm e Rust 1.100 ou posterior. Os testes usam arquivos fictícios e dispensam Ollama instalado. Os lockfiles ficam na raiz.

```sh
npm ci
npm run build
npm run extension:build
cargo test --locked
npm test
```

### Aplicativo desktop

No Windows, instale os [pré-requisitos do Tauri 2](https://v2.tauri.app/start/prerequisites/), o Visual Studio Build Tools com C++ e o Microsoft Edge WebView2. A compilação do OpenSSL embutido usa Perl. No Linux instale os pacotes de desenvolvimento de GTK 3, GLib, WebKitGTK 4.1 e as demais dependências da distribuição indicadas pelo Tauri.

```sh
npm run desktop -- dev
```

Para criar o instalador Windows em um runner Windows x64 com a toolchain MSVC:

```sh
npm run desktop -- build --target x86_64-pc-windows-msvc --bundles nsis -- --locked
```

O build Windows incorpora as seis Skills nativas e copia a extensão compilada para a pasta `chrome-extension` da instalação. O NSIS escreve o instalador em `target/x86_64-pc-windows-msvc/release/bundle/nsis/`. O pipeline do repositório inclui uma etapa para empacotar e arquivar esse artefato. Consulte [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) para ver o que foi efetivamente gerado.

### Interface em navegador para desenvolvimento

O servidor Rust reutiliza o núcleo do desktop. Os dois processos são restritos a loopback. Use um caminho de banco exclusivo para desenvolvimento.

```sh
RECALL_DEV_VAULT="$PWD/.dev-recall.sqlite" cargo run --locked -p recall-preview
```

Em outro terminal na raiz:

```sh
npm run dev
```

Abra `http://127.0.0.1:5173` no mesmo computador. A porta `47641` é a API de desenvolvimento. A extensão usa a porta `47642` com autenticação. Use conteúdo fictício nesse fluxo.

### Demonstração na Vercel

A Vercel usa `vercel.json` na raiz para compilar a interface estática com `npm run build:demo` e servir `apps/demo/dist`. A demonstração permite consultar transcrições, linha do tempo e anotações de conversas fictícias. O cofre, a captura do Meet e o Ollama continuam no aplicativo local.

Em uma máquina autenticada na Vercel, execute `npx vercel deploy` a partir da raiz para criar um deploy de prévia.

### Testes

```sh
cargo fmt --all -- --check
cargo clippy --all-targets --locked -- -D warnings
npx playwright install chromium
npm run check:browser
```

O script de navegador inicia processos próprios, monta a extensão e usa um cofre temporário. Execute com as portas locais de desenvolvimento livres. Defina `RECALL_CHROMIUM` apenas para usar um Chromium instalado compatível. Use `RECALL_TEST_EXTENSION=1` para rodar também o teste da extensão em um navegador que permita carregamento sem compactação.

## Extensão Chrome

No aplicativo instalado, abra **Configurações → Chamadas** para ver e copiar o caminho da pasta da extensão. Em `chrome://extensions`, habilite o **Modo do desenvolvedor**, selecione **Carregar sem compactação** e abra essa pasta. Se estiver testando o código-fonte, execute `npm run extension:build` e selecione `apps/browser-extension/dist`.

Com o cofre aberto, escolha **Conectar extensão → Gerar código**. Digite os oito números na extensão Recall AI do Chrome e clique em **Conectar ao Recall**. O aplicativo confirma a conexão. Ao bloquear o cofre, gere outro código depois de desbloquear.

## Ollama

Instale e inicie o serviço local conforme a [documentação do Ollama](https://docs.ollama.com/). Instale um modelo de linguagem compatível com a sua máquina e, se desejar, um modelo de embeddings. Em **Modelos de IA**, verifique o serviço e salve o nome dos modelos instalados. O destino suportado é `127.0.0.1:11434`. A busca textual continua disponível sem Ollama.

Consulte [SECURITY.md](SECURITY.md), [PRIVACY.md](PRIVACY.md) e [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) antes de distribuir ou usar com dados sensíveis.
