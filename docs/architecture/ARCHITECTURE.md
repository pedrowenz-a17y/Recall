# Arquitetura do Recall AI

## Histórico da edição Premium

Conversations mantém o texto em edição. Notebook associa cada conversa a um registro local versionado. book-schema.ts valida esse registro na abertura e na restauração. O desfazer de texto vive em memória. A mídia opcional fica separada no IndexedDB. A consulta local em consultation.ts confere a posição e o texto da citação na fonte atual. O mapa, as notas e o editor de relatórios usam o mesmo contexto. O cache do service worker atende intervalos do MP3 público. Não há novo caminho de escrita no Firestore.

[Limites, segurança e recuperação](../../entrega/premium/README.md)

## Estúdio web e PWA em avaliação

A entrada mantém a ponte autenticada de retorno ao Windows. WebApp e Workspace identificam a conta, e Conversations mantém rascunho, autorização e versão para a gravação transacional. A leitura continua paginada em lotes de 40. O Firestore mantém o modelo anterior de título, texto e datas. Para documentos grandes, uma futura migração precisará de fragmentos por conversa e regras próprias antes de ativar escrita.

- WebApp usa a apresentação pública na raiz do navegador quando não há sessão. Links com signin, convites, aplicativo instalado e retorno ao Windows preservam seus próprios fluxos. A entrada como visitante usa persistência em memória. O exemplo público usa dados fictícios e carrega o renderizador de relatório sob demanda.
- WebCapture abre AudioDialog sob demanda. O AudioWorklet recebe as fontes autorizadas. SpeechBuffer separa fala por fonte. O worker Whisper recebe PCM a 16 kHz. Arquivos compatíveis passam pelo decodificador de áudio do navegador e pela fila de blocos do módulo media.ts. A mídia original fica fora do Firestore.
- Playback reproduz um Blob e exibe picos medidos. A chave composta do IndexedDB separa escopo e conversa. O armazenamento local não substitui autenticação nem protege contra acesso ao perfil do navegador.
- passages.ts fornece textos, termos, posições e horários a Insights e studio-tools. ReportPanel monta uma prévia editável e reports.ts converte os dados diretamente em documentos. O grafo usa React Flow sob demanda.
- A biblioteca usa armazenamento por conta ou sessão. O backup de dispositivo valida os novos campos opcionais antes de mesclar. A exclusão remove cópias no navegador em uso. Outros dispositivos precisam de limpeza independente.
- A IA de nuvem depende da configuração existente. O cliente oferece resposta progressiva, cancelamento, cópia e repetição. A revisão local e os relatórios funcionam sem Gemini. O cofre do Windows segue separado.

[Fluxo, dependências, testes e implantação](../../entrega/README.md)

React e TypeScript apresentam o espaço de trabalho. O aplicativo Tauri encaminha comandos tipados para o núcleo Rust. O servidor de desenvolvimento usa o mesmo núcleo por HTTP loopback e é um alvo independente. O aplicativo empacotado acessa o cofre por IPC.

O SQLCipher mantém conteúdo, revisões, autorização, pesquisas e referências no mesmo banco. As migrações transacionais estão em `crates/recall-core/migrations`. A interface nunca abre o arquivo de banco e a proteção vem da senha escolhida pelo usuário. O modo de demonstração usa um banco separado em memória com conteúdo fictício.

A extensão Manifest V3 usa uma ponte separada em loopback, que recusa solicitações sem pareamento, com origem vinculada ao ID da extensão, autenticação e escopo de captura. O Ollama é acessado pelo núcleo usando destino fixo em loopback. O histórico de respostas e as fontes ficam subordinados ao ID da conversa.

## Etapas e aceitação

1. Abrir e bloquear um cofre SQLCipher e recusar a senha incorreta.
2. Criar, editar e reabrir uma conversa com revisão e busca scoped no backend.
3. Persistir legendas de teste com autorização, pausa e tratamento de reenvio. Validar separadamente o DOM do Meet em uma reunião fictícia.
4. Validar integração Ollama, referências e isolamento. Validar separadamente a qualidade de respostas com modelos reais.
5. Validar instalação e atualização em Windows limpo. O pipeline de Windows documenta o comando de build e arquiva o instalador quando gerado.
