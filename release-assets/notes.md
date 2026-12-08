O Recall 0.5.6 traz uma tela de entrada com formulário minimalista, fundo animado, engrenagem de configurações e acesso como visitante e usa a proteção do Windows para abrir o cofre sem pedir sua senha a cada login. Um cofre já existente pede a senha atual na primeira entrada vinculada.

O arquivo Firebase Hosting contém a página compilada. Extraia e publique de dentro da pasta com `npx.cmd -y firebase-tools@latest deploy --only hosting --project recall-806ea`. Ative Anonymous no Firebase para permitir sessões temporárias de visitante. [Guia de ativação](https://github.com/pedrowenz-a17y/Recall/blob/main/docs/FIREBASE_AUTH.md)

O instalador x64 é distribuído sem assinatura digital.
