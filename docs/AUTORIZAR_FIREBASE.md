# Conectar o Recall ao Firebase

## Conferir o projeto

Entre com a conta que administra o projeto **recall-806ea**, número **914616856493**. Este tutorial configura o acesso do repositório **pedrowenz-a17y/Recall** no Google Cloud. Não é preciso instalar nada no computador.

A autorização permite que o fluxo manual **Publicar Recall no Firebase**, na branch **main**, publique no Hosting e altere regras e índices do Firestore. Restrinja quem pode modificar o fluxo na main. O script cria ou reutiliza a conta dedicada `recall-github@recall-806ea.iam.gserviceaccount.com` sem chave JSON, configura a federação de identidade e ativa as APIs de identidade necessárias. Ele não altera o plano de faturamento nem publica o site sozinho.

A conta de serviço e o pool de identidade são recursos diferentes, ambos com ID `recall-github`. O pool deve ter o provedor OIDC `github-actions`. Para conferir o vínculo na conta de serviço, abra **Principals with access**. O papel **Workload Identity User** deve ficar restrito a `attribute.repository_id/1483749611` no pool dedicado. Não use a conta do Firebase Admin SDK.

## Autorizar no Google Cloud

Confira o script em **scripts/autorizar_firebase.py**. Clique no botão de executar do bloco abaixo no Cloud Shell. Se o texto aparecer no terminal sem iniciar, pressione Enter.

```sh
python3 scripts/autorizar_firebase.py
```

Quando o Google solicitar permissão para o Cloud Shell, confira a conta e escolha **Autorizar**. Verifique o projeto e os acessos exibidos. Digite **SIM** e pressione Enter para confirmar. Para cancelar, pressione Enter sem digitar nada.

Se surgir um aviso sobre uma conta ou um pool existente com outra configuração, pare aqui. O script evita alterar a confiança de uma identidade desconhecida. Se houver erro, informe apenas a etapa e a mensagem, sem credenciais.

## Publicar

Quando aparecer **Acesso configurado**, aguarde cinco minutos para as permissões se propagarem. Volte ao chat e peça a publicação da main. Se preferir, abra [Publicar Recall no Firebase](https://github.com/pedrowenz-a17y/Recall/actions/workflows/firebase-deploy.yml), selecione **Run workflow**, confira **main** e execute uma vez.

O app só estará atualizado após uma publicação bem-sucedida. Confira o resultado no GitHub e depois abra o [Recall](https://recall-806ea.web.app/). Termine qualquer gravação em andamento antes de atualizar o aplicativo.
