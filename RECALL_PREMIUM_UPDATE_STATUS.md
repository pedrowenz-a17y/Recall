# Recall · atualização de experiência | 13/12/2026

## Auditoria inicial

A referência mais recente de desenvolvimento é recall-transcricao-inteligente, commit 8da8cd0, depois de 8ec9af8 (vídeo) e 8ee36b8 (separação da página pública). Comparei as referências remotas e o histórico local. Os HTML de / e /app entregues por recall-806ea.web.app apontavam para index-SrQj5Rk_.js e index-DasyY_ej.css, iguais ao build local anterior. Isso não atesta o estado dos provedores, regras ou caches dos aparelhos. Antes das mudanças passaram 16 testes Node, fmt, clippy e 16 testes Rust com 2 ignorados. O build anterior ocupava 28.094.694 bytes e o JS principal 409,40 kB (130,10 kB gzip).

Os caminhos curtos abaixo partem de apps/auth/src. A ordem segue as dependências do produto. P0 indica proteção, captura e trabalho essencial. P1 indica melhoria da experiência.

| Fase e prioridade | Evidência inicial | Estado inicial | Critério e ação |
|---|---|---|---|
| 1 · P0 | sidebar.tsx:68, organizer.tsx:203, conversations.tsx, today.tsx | Obsoleta | Eliminar gestão de produtividade, preservar organizer-v1 e tarefas embutidas, substituir Ctrl K. |
| 1 · P1 | library.tsx:49, web-capture.tsx, signal.tsx, settings.tsx | Parcialmente funcional | Preservar arrastar e menu, destacar seleção, lembrar largura, explicar primeiro acesso. |
| 2 · P0 | live-audio.ts:87, audio-dialog.tsx:104, media.ts, public/whisper/audio-v2.js | Parcialmente funcional | Microfone e aba passam por buffers distintos. Testar pausa, conversão Small com SHA-256, modelo Tiny e falha de entrada. Fila de arquivos ausente. |
| 2–3 · P0 | playback.tsx:56, personal.tsx:17, conversations.tsx:146 | Necessita correção | Marcas somem ao dividir, importação perde fim e milissegundos, rascunho de aba não preserva versão inicial. |
| 3 · P0 | web-workspace.tsx:31, live-pages.ts, local-backup.ts, account-data.ts | Funcional com limites | Documento de 100 mil caracteres, páginas de 40 e transação por versão. Não migrar o Firestore sem homologação. |
| 4 · P0 | cloud-assistant.tsx, cloud-ai.ts, main.tsx | Dependente de configuração externa | Há streaming Gemini, sem chat persistente ou verificação de citações. Testar o caminho local sem cobrança. |
| 5 · P1 | studio-tools.tsx:83, passages.ts | Parcialmente funcional | Busca literal, termos e filtros locais. Categorizar e separar a geração remota. |
| 6 · P0 | reports.ts, report-panel.tsx:29, workbench.tsx | Parcialmente funcional | 10 modelos e quatro exportações. Faltam histórico e recuperação de prévia. Validar renderização. |
| 7 · P1 | graph.tsx:9, insights.tsx:75 | Ausente a persistência | React Flow e conexões locais já existem. Reabrir mapa após editar. |
| 8–9 · P1 | voice-form.tsx, landing.tsx:27, landing.css, opening.tsx | Funcional a fita, ausente o áudio | Preservar abertura reversível. Sincronizar áudio sintético, metadados e privacidade. |
| 10 · P0 | web-auth.ts, web-app.tsx, invite.tsx:32, firestore.rules | Implementada, mas não validada em produção | Conta verificada, UID, lista de campos, timestamps, plano e bloqueio de escrita na exclusão. Cópia AES-GCM sem expiração ou revogação. Verificar em ambiente isolado. |
| 11 · P0 | apps/auth/service-worker.js, pwa.tsx, firebase.json, scripts/build-pwa.mjs | Funcional | Shell íntegro, manifesto e atualização adiada. Não guardar mídia privada no cache público. |
| 11 · P1 | apps/desktop/src, src-tauri, Rust, extensão | Parcialmente funcional | Verificar cofre SQLCipher, Ollama, Whisper e frontend com dados fictícios. Empacotamento Windows exige ambiente adequado. |

## Direção

Inter variável, grafite #0c0c0d, superfície #171718, texto #f6f5f1, cinza #a9a8a6 e cobre #ff9465 no tema padrão. Manter as paletas por dispositivo. Em vez de novos indicadores na home, deixar a onda e o botão de gravação no centro. Na leitura, alinhar à esquerda e permitir consulta lateral. Usar as mesmas coordenadas dos trechos no player, na análise e nos documentos. Respeitar teclado, movimento reduzido e telas pequenas.

Plano de validação por fase em Chromium local, testes Node e Rust, emulador de Auth e inspeção visual. O servidor do Motion AI Kit não está conectado. O download oficial do emulador Firestore 1.22.0 retornou 403. Uma alternativa local de banco não comprova regras.
