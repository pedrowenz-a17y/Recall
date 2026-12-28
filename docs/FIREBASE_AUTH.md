# Configurar o Recall no Firebase

O build web está configurado para o projeto `recall-806ea`. Para usar outro projeto, registre um aplicativo Web no Firebase e ajuste `publicConfig` em `apps/auth/src/main.tsx`. A rota de integração do desktop usa a configuração pública fornecida pelo Hosting do projeto selecionado.

## Métodos de entrada

1. Em **Authentication → Sign-in method**, habilite **E-mail/senha** para permitir o cadastro por e-mail. Habilite **Google**, selecione o e-mail de suporte do projeto e ative **Anonymous** para permitir sessões de visitante.
2. Para ativar **Apple**, crie ou configure o App ID e o Services ID no Apple Developer. Use o domínio `ID-DO-PROJETO.firebaseapp.com` e a URL `https://ID-DO-PROJETO.firebaseapp.com/__/auth/handler` no cadastro da Apple. Preencha os campos do provedor Apple no console do Firebase. Mantenha a chave privada no console.
3. Em **Authentication → Settings → Authorized domains**, confirme o domínio `ID-DO-PROJETO.web.app`. Para restringir a chave pública, mantenha as APIs de Authentication liberadas para o navegador e a verificação no desktop. O verificador do desktop usa o Identity Toolkit sem um referenciador HTTP. [Google](https://firebase.google.com/docs/auth/web/google-signin) · [Apple](https://firebase.google.com/docs/auth/web/apple)

## Publicação do Recall web

No console do projeto, habilite o Hosting no site padrão e crie o banco Cloud Firestore padrão em modo de produção, na região escolhida para o serviço. Use um projeto dedicado ao Recall. O deploy aplica as regras do repositório ao banco padrão e atualiza o site padrão.

Em uma conta autorizada no projeto, execute na raiz do repositório:

```sh
npm ci
npm run build:auth
firebase deploy --only hosting,firestore --project recall-806ea
```

Abra a raiz do site para acessar a entrada web. Confira os métodos habilitados em Authentication e teste o acesso com duas contas fictícias para verificar a separação de conversas. A rota `/recall-auth/` atende a entrada iniciada pelo desktop e usa `/__/firebase/init.json`. [Firebase Hosting do Recall](https://recall-806ea.web.app)

A conta exige e-mail verificado para salvar no Firestore. A importação web traz texto e nomes de participantes. Horários, áudio original, captura automática de reuniões, Whisper e demais ferramentas do desktop ainda dependem da versão instalada. Arquivos do cofre antigo podem ser exportados e importados como texto pelo usuário.

## IA na nuvem

O Recall web usa o Firebase AI Logic com o Gemini no Agent Platform para resumir e responder perguntas sobre a transcrição aberta. O modelo recebe o texto quando uma pessoa com conta verificada solicita o resumo ou a resposta. Os resultados aparecem no painel e podem ser revisados antes de serem reaproveitados. A extensão e o Whisper continuam incluídos no instalador para captura e transcrição.

A configuração é feita uma vez pelo administrador do projeto:

1. Em **Firebase AI Logic**, conclua a configuração do serviço e habilite o provedor **Agent Platform Gemini API (Vertex AI)**. Esse provedor exige um projeto no plano Blaze. Se o projeto ainda estiver no plano gratuito, confirme a conta de faturamento e o orçamento com o responsável antes de ativar. [Configurar Firebase AI Logic](https://firebase.google.com/docs/ai-logic/get-started?api=vertex)
2. Em **App Check**, registre o app Web com reCAPTCHA Enterprise para o domínio público do Recall. Ative a fiscalização de App Check para Firebase AI Logic e confira a cota por usuário oferecida no console. [App Check para Firebase AI Logic](https://firebase.google.com/docs/ai-logic/app-check)
3. Na máquina de publicação, configure `VITE_RECALL_APPCHECK_SITE_KEY` com a chave pública de site do reCAPTCHA e `VITE_RECALL_GEMINI_MODEL` com o ID de um modelo de texto estável disponível no Agent Platform. São variáveis de build públicas. Guarde credenciais de administração fora do repositório. [Modelos disponíveis](https://firebase.google.com/docs/ai-logic/models?api=vertex)
4. Recompile e publique o Hosting. Valide o login, a importação, um resumo e uma pergunta a partir de uma transcrição fictícia antes de liberar o instalador. Em conversas do cofre instalado, use **Exportar texto** e importe o arquivo no Recall web para usar a IA.

Quem instala o Recall usa os botões do aplicativo. As etapas de configuração e publicação são responsabilidade de quem administra o serviço.

## Publicar pelo GitHub

[Configurar a identidade do Recall no Google Cloud Shell](https://shell.cloud.google.com/cloudshell/editor?project=recall-806ea&cloudshell_git_repo=https%3A%2F%2Fgithub.com%2Fpedrowenz-a17y%2FRecall.git&cloudshell_git_branch=main&cloudshell_tutorial=docs%2FAUTORIZAR_FIREBASE.md&cloudshell_open_in_editor=scripts%2Fautorizar_firebase.py&show=terminal). O administrador precisa aprovar o acesso uma vez na sua própria conta. [Passos e permissões](AUTORIZAR_FIREBASE.md).

Para revogar o acesso padrão, remova o vínculo Workload Identity User do repositório na conta de serviço dedicada e desative o provedor `github-actions` no pool `recall-github`. Credenciais já emitidas podem continuar válidas até expirar.

O administrador pode publicar pela aba **Actions → Publicar Recall no Firebase → Run workflow**. O destino padrão `both` publica o site, compara o HTML e o service worker públicos com o build e publica as regras e os índices do Firestore. Use `hosting` ou `firestore` para repetir apenas a etapa desejada. Configure uma conta de serviço de publicação em `recall-806ea` e uma identidade federada do Google Cloud que permita a emissão de credenciais para o repositório `pedrowenz-a17y/Recall` somente a partir de `refs/heads/main`. Conceda à conta os acessos necessários a Hosting, regras e índices do Firestore. [Federação de identidade com GitHub Actions](https://cloud.google.com/iam/docs/workload-identity-federation-with-deployment-pipelines#github-actions)

A configuração padrão usa o pool `recall-github`, o provedor `github-actions` no projeto de número `914616856493` e a conta de serviço `recall-github@recall-806ea.iam.gserviceaccount.com`. Crie esses recursos no Google Cloud e conceda a representação da conta somente ao repositório autorizado. A identidade precisa de permissão para publicar o Hosting e aplicar as regras e os índices do Firestore.

Para que a CLI consulte o estado da API do Firestore, inclua **Service Usage Consumer** (`roles/serviceusage.serviceUsageConsumer`) na conta de publicação do projeto. O fluxo reconhece o nome antigo `recall-deploy@recall-806ea.iam.gserviceaccount.com` apenas com o provedor padrão e usa a conta `recall-github` nesse caso.

Para usar outros identificadores, defina as duas primeiras variáveis em conjunto em **Settings → Secrets and variables → Actions → Variables**. Se apenas uma delas existir, o fluxo interrompe a publicação.

| Variável | Valor |
| --- | --- |
| `FIREBASE_WORKLOAD_IDENTITY_PROVIDER` | Identificador completo do provedor de identidade federada |
| `FIREBASE_DEPLOY_SERVICE_ACCOUNT` | E-mail da conta de serviço de publicação |
| `RECALL_APPCHECK_SITE_KEY` | Chave pública do site registrada no App Check |
| `RECALL_GEMINI_MODEL` | ID do modelo de texto do Gemini habilitado no Agent Platform |

As duas variáveis da IA podem ficar vazias para publicar o login e o espaço de conversas antes de ativar o Gemini. Depois do preparo do projeto, as próximas publicações podem ser iniciadas pelo GitHub. O workflow usa credenciais temporárias do Google Cloud.

## Ativar no desktop

No Recall 0.5.11 para Windows, confirme sua identidade no navegador. A janela do aplicativo volta para a frente e abre o cofre na interface clássica. Em **Conversas da conta**, você pode consultar e editar as mesmas transcrições que aparecem no site. **Abrir cópia no cofre local** permite usar as ferramentas do dispositivo com uma cópia independente. Se o Firestore recusar a leitura ou o token expirar, o cofre continua disponível. Para renovar a sessão online, saia e entre novamente.

O instalador usa por padrão o projeto `recall-806ea`. Para selecionar outro projeto no Windows, crie `%LOCALAPPDATA%\com.recallai.desktop\firebase-project.txt` com apenas o ID do projeto na primeira linha e reabra o Recall. É a mesma pasta de dados em que o Recall guarda o cofre. Crie a pasta se estiver ativando o Firebase antes do primeiro uso.

O desenvolvimento e a distribuição também aceitam a variável `RECALL_FIREBASE_PROJECT`. Para uma distribuição com um projeto incorporado, defina a variável durante `cargo tauri build` ou pelo script npm de compilação do desktop.

## Conta e cofre

No Windows, o Recall protege a chave do cofre com a conta do sistema. Escolha um método na tela de entrada. O login normal usa a identidade confirmada pelo Firebase. Cada conta recebe uma pasta própria e uma chave aleatória protegida pelo DPAPI do usuário do Windows. O banco anterior permanece no lugar. O Recall continua usando o banco já vinculado se a chave salva estiver disponível e a conta coincidir. Se a chave antiga estiver ausente, o login usa um perfil separado. A tela **Abrir dados antigos** permite recuperar um banco legado ou backup com sua senha original. A opção **Esqueci a senha** envia a recuperação da conta Firebase por e-mail.

A sessão de visitante fica em memória. As alterações dessa sessão são descartadas ao sair. Para guardar uma cópia portátil do cofre, use **Configurações → Baixar backup criptografado** e escolha uma senha para o backup. Para restaurar a cópia em outro Windows, use essa senha e a conta Firebase vinculada.

A senha do cofre, as transcrições e o banco ficam neste dispositivo. A confirmação de login volta pelo endereço local temporário `127.0.0.1`. O núcleo confirma o token com o Firebase e associa o cofre ao ID da conta sem gravar o token.
