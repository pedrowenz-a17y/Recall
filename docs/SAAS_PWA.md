# Recall AI · relatório da migração SaaS e PWA

## Entrega e recuperação

O código do SaaS foi integrado ao repositório do Recall, no aplicativo web que já atendia o login. A versão de recuperação do projeto anterior está na branch local `backup/recall-pre-saas-0511`, commit `317fff0`. A implementação está em `recall-saas-pwa`. Para comparar no checkout de desenvolvimento, use `git diff backup/recall-pre-saas-0511..recall-saas-pwa`. A distribuição inclui o código e o build web. A publicação em produção continua pendente.

## Diagnóstico inicial

| Área | Situação encontrada | Decisão |
|---|---|---|
| Web | React, TypeScript e Vite. O site autenticava pelo Firebase e escutava todas as transcrições da conta. A interface web tinha login e editor próprios. | Ampliar esse aplicativo e reutilizar o editor, o leitor de transcrições, os componentes de identidade visual e o logotipo do desktop. |
| Desktop | Tauri e Rust. SQLCipher guarda dados locais. A captura da extensão, o retorno de autenticação e o Ollama usam loopback. O Whisper usa executáveis nativos. | Preservar a distribuição Windows. A PWA acessa o Firebase diretamente. A rota especial de login do executável mantém seu retorno local validado. |
| Dados | As transcrições da conta já estavam em `accounts/{uid}/transcripts`. O cofre local contém informações adicionais, como revisões e anotações. | Preservar os IDs e o esquema das transcrições existentes, acrescentar preferências e oferecer importação explícita dos textos. |
| Segurança e sessão | Login persistente no navegador, visitante temporário, verificação de e-mail e isolamento por UID já existiam. Faltavam operações de privacidade e testes reproduzíveis para as novas regras. | Manter validação de identidade no serviço, transações e renderização de texto pelo React. Bloquear gravações concorrentes durante a exclusão. |
| Dispositivos | A tela web tinha CSS responsivo. Faltavam manifesto, instalação, áreas seguras, experiência offline e controle de atualização. | Implementar PWA com recursos públicos versionados e manter as operações privadas no SDK do Firebase. |

Antes da migração, passaram sete testes TypeScript, dezesseis testes Rust e treze testes de navegador. Dois testes Rust que exigem Whisper empacotado e um caso opcional da extensão ficaram fora da execução Linux. Formatação e Clippy passaram.

## Arquitetura e funcionalidades

Firebase Hosting entrega a interface por HTTPS. Authentication gerencia contas e sessões. O SDK acessa o Firestore com o token da conta autenticada. Os documentos permanentes do SaaS ficam na nuvem mesmo quando o computador do proprietário está desligado. Uma pessoa pode usar o mesmo espaço em mais de um dispositivo. A rota `/perfil` exige autenticação e verificação. A conta visitante mantém apenas dados temporários em memória.

O menu recolhível abre conversas e perfil. O perfil permite editar o nome, escolher tema e optar por avisos de atualização. A interface apresenta alterações pendentes, sincronização concluída, falhas e indisponibilidade de rede. A lista recebe mudanças em tempo real e amplia a janela consultada em grupos de 40. A busca filtra as conversas carregadas. Solicitar mais registros amplia o conjunto e pode gerar novas leituras. As alterações em uma conversa comparam a versão recebida do servidor antes de gravar.

O manifesto usa ID e escopo estáveis, ícones 192 e 512, ícone maskable e Apple Touch Icon. O build calcula a versão do cache e a integridade SHA-256 de cada arquivo público. O Service Worker associa o HTML aos recursos da mesma versão, faz limpeza de caches antigos e deixa requisições do Firebase fora do cache. A interface básica pode reabrir sem internet após a primeira instalação do cache. A sessão autenticada do Firebase continua gerenciada pelo SDK. O aplicativo usa cache em memória para os documentos privados.

Uma atualização disponível oferece **Atualizar agora** ou **Mais tarde**. O aplicativo verifica edições e operações em andamento antes da recarga. Outras janelas do Recall precisam ser fechadas para aplicar a nova versão. A instalação só começa após uma ação do usuário. A apresentação pode ser fechada e o aplicativo continua acessível pelo navegador.

### Uso diário e revisão sem histórico

A tela **Hoje** mostra prazos pendentes e a última conversa. Se houver uma reunião em andamento ou futura, o compromisso abre o dia correto no calendário. A agenda é local ao navegador. Ela não envia convites ou lembretes. Em celular, Calendário e Kanban ocupam a tela toda.

Para trabalhar com outro sistema, use **Transcrever áudio → Só revisar e copiar**. Quando a agenda está livre, o atalho **Hoje → Revisar e copiar** já abre essa opção marcada. O Whisper roda no dispositivo. No primeiro uso, a opção automática baixa o modelo. Também é possível selecionar o arquivo do modelo do PC. Na revisão temporária, o texto fica em memória. Fechar descarta a edição sem gerar rascunhos, histórico, cartões ou chamadas ao assistente. A área de transferência pertence ao sistema operacional e pode reter ou sincronizar conteúdo. Antes de usar dados sensíveis, confira as autorizações, o destino das cópias e as condições de sigilo.

Com **Ctrl ou ⌘ + K**, digite uma expressão ou um comando como “abrir calendário” ou “iniciar foco”. Use as setas e Enter para abrir o resultado. A busca considera as conversas carregadas, etiquetas, pastas e reuniões. O Recall mantém páginas de 40 conversas atualizadas e consulta mais um documento para indicar a próxima página. Para revisar todo o histórico, use **Carregar mais conversas** até o fim. Resumos, estudo, perfil e captura são carregados sob demanda. O cache da PWA continua incluindo os arquivos estáticos da versão.

### Dados pessoais, migração e recuperação

- O backup `recall-account-v2` inclui também tarefas, reuniões, pastas, vínculos, andamento, foco, favoritos, etiquetas e progresso de estudo deste navegador. Rascunhos e o texto da revisão temporária ficam fora da exportação. A restauração aceita a versão anterior, mantém o perfil existente e combina os dados do dispositivo sem iniciar um cronômetro importado. Guarde o JSON em local seguro, pois ele contém texto legível.
- A exclusão confirmada limpa as chaves locais e os rascunhos da conta neste navegador. Cópias exportadas, dados de outros dispositivos e o conteúdo copiado para outro sistema exigem remoção separada. Preferências gerais de apresentação e dados de outras contas permanecem.
- O cadastro por e-mail solicita nome. Autenticação por e-mail, Google e Apple, recuperação de senha e verificação de e-mail seguem nos fluxos existentes do Firebase.
- O titular pode exportar nome, e-mail, UID, preferências e conversas em JSON legível. Arquivos exportados contêm informações privadas. O código de recuperação aceita arquivos da mesma conta de até 64 MiB e recria transcrições ausentes. As existentes são preservadas. Timestamps operacionais de documentos recuperados são atribuídos na nova gravação. O arquivo guarda as datas originais. A recuperação não altera o perfil nem as preferências.
- No Recall Windows, use **Exportar JSON** na conversa. Na PWA, abra **Meu perfil → Migrar do cofre local**. Selecione arquivos, confirme autorização e copie. O importador conserva texto, participantes e marcações de tempo presentes. O identificador derivado de título e conteúdo permite repetir a operação após interrupção. Confira as cópias na conta, idealmente em outro dispositivo. O cofre e o backup criptografado continuam disponíveis. Notas, histórico de IA e grafos do cofre não são migrados por esse formato.
- **Excluir minha conta** exige confirmação e reautenticação. Um marcador de exclusão bloqueia novas gravações web e desktop pelas regras. A remoção prossegue em lotes limitados e pode ser repetida após falha. O marcador retém apenas o UID no caminho e o indicador de exclusão. Um operador autorizado pode eliminá-lo após verificar que a identidade foi removida e os tokens anteriores expiraram.
- O titular confirma autorização antes de salvar transcrições na web. As conversas são retidas até exclusão pelo titular. O responsável pela implantação deve definir a base legal, os prazos aplicáveis e a guarda de cópias externas. A exportação legível é uma cópia controlada pelo usuário. Para um backup operacional consistente de grande volume, avalie exportação gerenciada ou recuperação pontual do Firestore e respectivos custos.

### Isolamento, planos e escopo administrativo

Cada conta individual é um espaço privado. As regras conferem UID, provedor, verificação de e-mail, campos permitidos, tamanho e datas do servidor. O usuário pode atualizar apenas os campos autorizados das próprias preferências. Identificadores de outra conta continuam protegidos independentemente da tela utilizada. A confirmação comportamental dessas regras está prevista no teste de dois usuários.

O cliente não pode alterar documentos de plano nem atribuir privilégios. O backend das regras lê a custom claim `recall_plan` e a configuração administrativa em `plans/free`, `plans/pro` ou `plans/business`. O campo inteiro `maxTranscriptChars` pode restringir o tamanho de uma transcrição até o teto de 100.000 caracteres. Com os planos sem configuração, aplica-se o limite anterior. O projeto não tem cobrança, cartões, preços, organizações colaborativas, painel administrativo global ou concessão de cargos por interface. Esta implantação mantém espaços individuais. Colaboração, convites e transferência de propriedade exigem um modelo de dados e permissões próprio antes de serem oferecidos.

A aplicação usa avisos internos. Não solicita notificações push. O armazenamento de objetos não faz parte do fluxo de transcrições. O arquivo de regras de Storage nega todas as operações e fica disponível para uma futura configuração dedicada. O deploy proposto seleciona apenas Hosting e Firestore. Nenhum serviço Cloud Run ou Functions é necessário para este fluxo. A IA em nuvem é opcional. A versão web também oferece [captura e transcrição com o modelo local](AUDITORIA_WEB.md).

## Configurar e publicar

Preencha os valores públicos `responsavel` e `contato` em `apps/auth/public/privacidade.json` antes de compilar. No ZIP de publicação pronto, edite `apps/auth/dist/privacidade.json`. O contato aceita e-mail ou link HTTPS. Confira **Configurações → Privacidade e LGPD**. O arquivo vem sem identificação pessoal. A avaliação jurídica das finalidades, das bases legais e da retenção cabe ao responsável.

No pacote de Windows, extraia a pasta e abra `Testar Recall.cmd` para publicar uma prévia de dois dias no Firebase Hosting. O endereço é público e pode ser autorizado no Firebase Authentication. O projeto e o banco são os mesmos da produção. Teste apenas com contas e conteúdo fictícios. Depois de conferir a versão, use `Publicar Recall.cmd` para atualizar o Hosting. As regras do banco e o aplicativo nativo não são alterados pelo pacote.

1. Use um projeto Firebase de homologação para a primeira validação. Para o projeto definitivo, confira o ID `recall-806ea`, os domínios autorizados e o site de Hosting. Ative e-mail/senha e os provedores que pretende oferecer. Google requer o e-mail de suporte. Apple depende de credenciais do provedor. Ative Anonymous somente se desejar disponibilizar a sessão temporária.
2. Crie ou confira o Firestore padrão, a região e as regras atualmente publicadas. Os índices padrão atendem à ordenação por atualização e por ID. Revise acesso de duas contas sintéticas e faça um backup compatível com a política da implantação antes de substituir regras em um projeto já utilizado.
3. Use Node 24 e o lockfile existente. Para homologação, copie `.env.example` para `apps/auth/.env.production.local` e preencha os quatro campos públicos do aplicativo Firebase de homologação. O build padrão usa a configuração pública de `recall-806ea`. O campo `authDomain` precisa aceitar o domínio de publicação. Se usar domínio OAuth personalizado, ajuste também a diretiva `frame-src` dos cabeçalhos.
4. Execute os testes abaixo e o build. Confirme que a hospedagem respeita os cabeçalhos configurados, o MIME da aplicação, o escopo do Service Worker e o retorno de OAuth. Verifique a atualização mantendo outra janela aberta e uma edição em andamento.
5. Após autorização de publicação, em uma conta com permissões limitadas ao projeto, execute na raiz do repositório:

```sh
npm ci
npm run build:auth
npx --yes firebase-tools@15.38.1 deploy --only hosting,firestore --project recall-806ea
```

O destino esperado após a publicação é https://recall-806ea.web.app/. O workflow manual do repositório usa federação de identidade do GitHub. Use a [configuração de identidade do Recall](FIREBASE_AUTH.md#publicar-pelo-github) ou defina em conjunto `FIREBASE_WORKLOAD_IDENTITY_PROVIDER` e `FIREBASE_DEPLOY_SERVICE_ACCOUNT` para uma identidade personalizada. Restrinja a identidade à branch e ao repositório autorizados. O rollback de Hosting restaura uma versão do site. Regras do Firestore precisam de rollback próprio e alterações nos dados exigem backup.

| Variável pública de build | Uso |
|---|---|
| `VITE_RECALL_FIREBASE_PROJECT_ID`, `VITE_RECALL_FIREBASE_AUTH_DOMAIN`, `VITE_RECALL_FIREBASE_API_KEY`, `VITE_RECALL_FIREBASE_APP_ID` | Substituição completa da configuração do cliente para outro projeto. |
| `VITE_RECALL_APPCHECK_SITE_KEY` | Chave pública do reCAPTCHA Enterprise. Cadastre a aplicação e revise métricas antes de habilitar fiscalização. |
| `VITE_RECALL_GEMINI_MODEL` | Modelo da IA opcional. Requer App Check e ativação prévia do serviço. |

As variáveis `VITE_` são públicas. Não inclua chaves de serviço, segredos Apple, tokens administrativos ou credenciais privadas nesses arquivos. Antes de exigir App Check no Firestore, considere que a versão Windows acessa esse serviço por REST com token de usuário. Ativar fiscalização sem suporte equivalente no desktop pode impedir o acesso dos usuários instalados.

### Custos e limites

Hosting, Authentication e Firestore podem atender o fluxo individual dentro das cotas aplicáveis ao projeto. Listeners, novas consultas, documentos de plano, preferências e verificações de exclusão podem gerar leituras. Exportação e recuperação percorrem documentos em páginas. Custos dependem de região, consumo e plano. A configuração por plano limita o tamanho por transcrição, sem impor um teto global de gasto. O Google Cloud pode cobrar IA, backups gerenciados, recuperação pontual, transferência ou uso acima das cotas. Para ativá-los, primeiro aprove faturamento, cotas, alertas e políticas de uso. Alertas de orçamento notificam consumo e não interrompem a cobrança. Nenhuma dessas ativações fez parte da entrega.

## Instalação nos dispositivos

- Em Chrome ou Edge compatíveis no computador ou Android, abra o site em HTTPS e escolha **Instalar aplicativo**. Confirme o diálogo do navegador. Em um computador gerenciado, a política da organização pode bloquear instalações.
- No iPhone ou iPad, abra no Safari e use **Compartilhar → Adicionar à Tela de Início**. No macOS com Safari compatível, use **Arquivo → Adicionar ao Dock**. Se a instalação estiver indisponível, use o site normalmente.
- Feche e reabra pelo ícone do sistema para conferir o modo independente. Em um dispositivo compartilhado, saia da conta antes de deixá-lo.

## Testes e limites da validação

| Verificação | Resultado nesta execução |
|---|---|
| Build de produção web, build de interface desktop e extensão | Passaram no Linux. O pacote Windows 0.5.11 foi preservado. |
| Regressão anterior e posterior | 7 testes TypeScript passaram. A suíte de navegador desktop passou em 13 casos, com 1 opcional pulado. A linha de base Rust teve 16 aprovados e 2 dependentes do Whisper empacotado pulados. |
| PWA em Chromium | 4 testes aprovados. Cobriram manifesto e tamanho dos ícones, rota privada direta, viewport móvel, offline, conteúdo do cache, atualização com formulário, instruções iOS, detecção simulada de standalone e acionamento de prompt mediante clique. |
| Autenticação | 2 testes aprovados com o emulador oficial de Authentication. Cadastro com nome, verificação usando o código do emulador, recarga da sessão, recuperação e uso da nova senha, logout e emissão de token para uma credencial Google sintética. |
| Regras | Parser oficial do Firebase e lint recomendado do pacote `@firebase/eslint-plugin-security-rules@0.0.2` passaram em Firestore e Storage. O relatório do npm audit de dependências de produção apontou zero vulnerabilidades conhecidas. |
| Firestore comportamental | O download do JAR oficial recebeu HTTP 403. A suíte incluída exercita isolamento, gravação, sincronização em duas sessões, restrições administrativas, perfil, backup, migração e exclusão. Esses casos exigem execução no Emulator Suite ou em homologação antes da liberação. |
| OAuth e instalação real | O script público necessário ao popup Google recebeu HTTP 403 no ambiente. O Chromium reportou zero erros de instalabilidade, mas sua política `WebAppInstallByUserEnabled=false` bloqueou a instalação no sistema. OAuth de produção, instalação por usuário, Windows, Safari, Android e iOS físicos aguardam validação. |

Execute a suíte completa no projeto de demonstração, sem contas reais:

```sh
npm ci
npx playwright install chromium
RECALL_TEST_FIRESTORE=1 RECALL_TEST_GOOGLE_POPUP=1 npx --yes firebase-tools@15.38.1 emulators:exec --project demo-recall-saas --only auth,firestore "bash scripts/check-saas.sh"
```

O CI executa essa suíte em pull requests. Os testes usam apenas usuários e textos sintéticos. Antes de uma liberação ampla, faça revisão das regras e confirme os casos comportamentais. O acesso que falhou anteriormente no Firestore de produção depende das regras, credenciais e configuração daquele projeto.

## Inventário de código

| Área | Criados | Modificados |
|---|---|---|
| PWA | `apps/auth/service-worker.js`, `scripts/build-pwa.mjs`, `apps/auth/public/manifest.webmanifest`, quatro PNG em `apps/auth/public/icons/`, `apps/auth/src/pwa.tsx` | `apps/auth/index.html`, `apps/auth/src/styles.css`, `package.json` |
| Conta e workspace | `apps/auth/src/account-data.ts`, `account-shell.tsx`, `profile.tsx`, `error-screen.tsx`, `emulator.ts` | `main.tsx`, `web-app.tsx`, `web-auth.ts`, `web-workspace.tsx`, `conversations.tsx`, `cloud-ai.ts`, `cloud-assistant.tsx` em `apps/auth/src/` |
| Firebase e publicação | `.firebaserc`, `.env.example`, `storage.rules` | `firebase.json`, `firestore.rules`, `.gitignore`, workflows de validação e publicação |
| Testes | `playwright.saas.config.ts`, `scripts/check-saas.sh`, `tests/saas/{server.mjs,pwa.spec.ts,account.spec.ts,firestore.spec.ts}` | A suíte anterior foi preservada. |
| Documentação | `docs/SAAS_PWA.md` | `README.md`, `PRIVACY.md`, `IMPLEMENTATION_STATUS.md` |
