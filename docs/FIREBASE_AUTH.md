# Configurar Firebase Authentication no Recall

Crie um projeto no console do Firebase e registre um aplicativo Web. O Recall usa o ID público do projeto, o site padrão `ID-DO-PROJETO.web.app` e a configuração pública fornecida pelo próprio Hosting.

## Métodos de entrada

1. Em **Authentication → Sign-in method**, habilite **E-mail/senha** para permitir o cadastro por e-mail. Habilite **Google**, selecione o e-mail de suporte do projeto e ative **Anonymous** para permitir sessões de visitante.
2. Para ativar **Apple**, crie ou configure o App ID e o Services ID no Apple Developer. Use o domínio `ID-DO-PROJETO.firebaseapp.com` e a URL `https://ID-DO-PROJETO.firebaseapp.com/__/auth/handler` no cadastro da Apple. Preencha os campos do provedor Apple no console do Firebase. Mantenha a chave privada no console.
3. Em **Authentication → Settings → Authorized domains**, confirme o domínio `ID-DO-PROJETO.web.app`. Para restringir a chave pública, mantenha as APIs de Authentication liberadas para o navegador e a verificação no desktop. O verificador do desktop usa o Identity Toolkit sem um referenciador HTTP. [Google](https://firebase.google.com/docs/auth/web/google-signin) · [Apple](https://firebase.google.com/docs/auth/web/apple)

## Hospedagem

A página usa o Firebase Hosting. Reserve o site padrão do projeto para o Recall, pois a implantação atualiza esse site. Com a CLI do Firebase autenticada e acesso ao projeto, execute na raiz do repositório:

```sh
npm ci
npm run build:auth
firebase deploy --only hosting --project ID-DO-PROJETO
```

Abra `https://ID-DO-PROJETO.web.app/recall-auth/`. Ela deve orientar você a iniciar a entrada pelo aplicativo. O site precisa fornecer a configuração pública em `/__/firebase/init.json`.

## Ativar no desktop

O instalador 0.5.6 usa por padrão o projeto `recall-806ea`. Para selecionar outro projeto no Windows, crie `%LOCALAPPDATA%\com.recallai.desktop\firebase-project.txt` com apenas o ID do projeto na primeira linha e reabra o Recall. É a mesma pasta de dados em que o Recall guarda o cofre. Crie a pasta se estiver ativando o Firebase antes do primeiro uso.

O desenvolvimento e a distribuição também aceitam a variável `RECALL_FIREBASE_PROJECT`. Para uma distribuição com um projeto incorporado, defina a variável durante `cargo tauri build` ou pelo script npm de compilação do desktop.

## Conta e cofre

No Windows, o Recall protege a chave do cofre com a conta do sistema. Escolha um método na tela de entrada. Se o cofre já existia, informe sua senha atual na primeira vinculação. Depois, entre com a mesma conta Firebase para abrir o cofre. A opção **Esqueci a senha** envia a recuperação da conta Firebase por e-mail.

A sessão de visitante fica em memória. As alterações dessa sessão são descartadas ao sair. Para guardar uma cópia portátil do cofre, use **Configurações → Baixar backup criptografado** e escolha uma senha para o backup. Para restaurar a cópia em outro Windows, use essa senha e a conta Firebase vinculada.

A senha do cofre, as transcrições e o banco ficam neste dispositivo. A confirmação de login volta pelo endereço local temporário `127.0.0.1`. O núcleo confirma o token com o Firebase e associa o cofre ao ID da conta sem gravar o token.
