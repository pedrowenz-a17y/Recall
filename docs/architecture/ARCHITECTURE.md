# Arquitetura do Recall AI

React e TypeScript apresentam o espaço de trabalho. O aplicativo Tauri encaminha comandos tipados para o núcleo Rust. O servidor de desenvolvimento usa o mesmo núcleo por HTTP loopback e é um alvo independente. O aplicativo empacotado acessa o cofre por IPC.

O SQLCipher mantém conteúdo, revisões, autorização, pesquisas e referências no mesmo banco. As migrações transacionais estão em `crates/recall-core/migrations`. A interface nunca abre o arquivo de banco e a proteção vem da senha escolhida pelo usuário. O modo de demonstração usa um banco separado em memória com conteúdo fictício.

A extensão Manifest V3 usa uma ponte separada em loopback, que recusa solicitações sem pareamento, com origem vinculada ao ID da extensão, autenticação e escopo de captura. O Ollama é acessado pelo núcleo usando destino fixo em loopback. O histórico de respostas e as fontes ficam subordinados ao ID da conversa.

## Etapas e aceitação

1. Abrir e bloquear um cofre SQLCipher e recusar a senha incorreta.
2. Criar, editar e reabrir uma conversa com revisão e busca scoped no backend.
3. Persistir legendas de teste com autorização, pausa e tratamento de reenvio. Validar separadamente o DOM do Meet em uma reunião fictícia.
4. Validar integração Ollama, referências e isolamento. Validar separadamente a qualidade de respostas com modelos reais.
5. Validar instalação e atualização em Windows limpo. O pipeline de Windows documenta o comando de build e arquiva o instalador quando gerado.
