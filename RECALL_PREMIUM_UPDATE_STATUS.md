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

## Segunda passagem · versão 7a70614

Candidata para avaliação. A coluna de aceite delimita o que foi efetivamente exercitado. O código está na branch recall-transcricao-inteligente. [Resultados, custos e recuperação](entrega/premium/README.md) · [Capturas](entrega/premium/telas) · [Vídeo de avaliação](entrega/Recall-Premium.mp4). Os arquivos abaixo complementam os da auditoria. As suítes ficam em tests/saas, tests/e2e e tests/*.test.ts.

| Fase · prioridade | Mudança e arquivos | Estado | Dependência, critério e evidência | Bloqueio ou próxima ação |
|---|---|---|---|---|
| 0 · P0 | Base 8da8cd0, HTML remoto, manifestos, pacote e ferramentas | Validado | Comparação acima e pacote anterior | Reconfirmar revisão ativa antes do deploy |
| 1 · P0 | Navegação, busca e legado em organizer.tsx, library.tsx e sidebar.tsx | Validado | account.spec, nova barra, busca, pastas, preservação e teclado. Capturas busca e menu-mobile | Testar leitores de tela em aparelhos reais |
| 1 · P1 | Atalhos e preferências em settings.tsx e device-preferences.ts | Implementado | Configuração local, capturas preferencias e animacoes | Completar cobertura por teclado e sincronização de preferências |
| 2 · P0 | Entradas separadas, pausa e lotes em live-audio.ts, media.ts e audio-dialog.tsx | Validado | Chromium com mídia de teste e modelo local. account.spec exercitou dois válidos e um ilegível. Capturas gravacao, processamento, lote | Validar codecs e duração em hardware diverso |
| 2 · P0 | Whisper, divisão por pausas, tempos e reprodução em audio-v2.js, segments.ts e playback.tsx | Parcialmente concluído | Modelo Small real, teste de trechos, quatro medições e captura player | Sem ganho de precisão demonstrado. Avaliar fala humana, sobreposição e longas sessões |
| 3 · P0 | Original, marcações e backup em notebook.tsx, book-schema.ts, local-backup.ts | Validado | Testes Node, restauração, recusa de estrutura inválida e edição local. account.spec, revisão temporária e desfazer | Rascunho novo precisa ser salvo para persistir o histórico |
| 3 · P0 | Sincronização em web-workspace.tsx e live-pages.ts | Parcialmente concluído | Três casos de integração com substituto local do banco | Faltam banco oficial, fragmentação e sincronização do estúdio |
| 4 · P0 | Consultas locais em cloud-assistant.tsx e consultation.ts | Validado | Testes de fonte, contexto e histórico. Captura chat | Manter conferência humana. Busca lexical |
| 4–6 · P0 | Gemini em cloud-ai.ts, cloud-assistant.tsx, report-panel.tsx | Bloqueado | Cliente tipado, seleção de fontes, consentimento e validações locais | Configurar App Check, modelo, acesso, orçamento e homologar respostas, interrupção e consumo |
| 5 · P1 | Catálogo, categorias, glossário e revisão em studio-tools.tsx | Parcialmente concluído | account.spec filtra Revisão e navega até a citação. Captura skills | Conferir casos de dados sensíveis manualmente. Tradução depende do provedor |
| 6 · P0 | Documentos em reports.ts e report-panel.tsx | Validado | Montagem de 13 modelos, versão restaurada, quatro formatos, documentos de exemplo curto e longo | Revisar idiomas e fontes fora do alfabeto latino |
| 7 · P1 | Mapa e relações em graph.tsx e studio-tools.tsx | Validado | account.spec, renomear, adicionar, reabrir, PDF e vínculo com motivo. Capturas mapa e vinculos | Sugestões por termos. Faltam pesquisa vetorial e sincronização do grafo |
| 8–9 · P1 | Fita, voz e documento em voice-form.tsx, landing.tsx, landing.css e premium.css | Validado | pwa.spec, medição da abertura em 13 tamanhos e vídeo | Conferir GPUs móveis de baixo desempenho e Safari |
| 10 · P0 | Conta, convite e isolamento em web-auth.ts, invite.tsx, firestore.rules | Parcialmente concluído | Cadastro, confirmação, recuperação, saída e convite no emulador de Auth | Bloqueados os testes das regras no emulador oficial e da janela Google. Sem teste de provedor real |
| 11 · P0 | Web e PWA em service-worker.js, firebase.json | Validado | Produção local, 15 testes web, MP3 com intervalo offline, manifesto e cache | Instalar e testar atualização em Android e iOS físicos |
| 11 · P1 | Desktop e extensão em apps/desktop e apps/browser-extension | Parcialmente concluído | Frontend e extensão compilados, testes de cofre, áudio, ponte e retorno com autenticação simulada | Carregamento real da extensão, Windows, assinatura e dois testes Rust com motor empacotado bloqueados |
| 12 · P0 | Pacotes, vídeo, documentos e telas em entrega | Implementado | Verificação ZIP, arquivos e SHA-256. Procedimento de publicação e reversão no relatório | Homologar antes da produção. Sem alteração de cobrança |

## Continuidade

1. Rodar o conjunto oficial de regras no projeto de demonstração, validar acesso cruzado e exclusão e testar OAuth nas janelas reais de um ambiente de homologação.
2. Medir áudio consentido com falantes reais e aparelhos modestos. Comparar WER e CER com a mesma referência. Priorizar falas simultâneas e limites de memória.
3. Definir retenção e contato de privacidade. Só então avaliar uma migração versionada para dados adicionais e revogação de compartilhamentos.
4. Repetir a instalação em Windows e dispositivos móveis, validar a extensão, rever o custo da IA opcional e solicitar autorização de produção.
