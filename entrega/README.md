# Recall AI · avaliação de 13 de dezembro de 2026

[Abertura da fita ao rolar](Recall-Fita.mp4) · [Vídeo geral da versão anterior](Recall-Landing.mp4) · [Comparação e testes](DESIGN.md) · [Vídeo anterior do aplicativo](Recall.mp4) · [Página inicial no computador](landing.png) · [Página inicial no celular](landing-mobile.png) · [Demonstração](demonstracao.png) · [Rodapé no celular](rodape.png) · [Rodapé no computador](rodape-desktop.png)

![Abertura do Recall com onda metálica](landing.png)

O endereço `/` abre a apresentação. Ao rolar, a tela fica fixa enquanto a fita se divide ao meio e revela uma frase. A página começa a descer depois da abertura. Ao voltar ao topo, a fita se fecha. O PWA abre em `/app`. A abertura animada aparece ao entrar no Recall, conforme as preferências. A seção Como funciona permite alternar entre transcrição, resumo, relatório e mapa mental com dados fictícios.

A gravação agora tem um botão próprio abaixo da onda. O símbolo mede 12 px. A área de toque mede 54 px de altura no celular e há 24 px de intervalo até a próxima ação. O menu de perfil mantém a saída da conta. O foco da tela inicial é gravar ou importar, revisar e copiar.

## Pacotes para avaliação

- [Site e PWA para atualizar o Firebase Hosting](Recall-SaaS-PWA.zip). Extraia o ZIP completo e abra **Publicar Recall no Firebase.cmd**. É preciso ter Node.js LTS e uma conta com acesso ao projeto recall-806ea.
- [Frontend desktop e extensão compilados](Recall-Desktop-Frontend-e-Extensao.zip). O pacote exige o núcleo nativo para o desktop. Ainda falta gerar e assinar o instalador no Windows.
- [Exemplo Word](Exemplo.docx) · [PDF](Exemplo.pdf) · [Markdown](Exemplo.md) · [Texto](Exemplo.txt) · [Verificação SHA-256](SHA256SUMS)
- [Arquivos alterados fora desta pasta](arquivos-alterados.txt) · [Arquitetura](../docs/architecture/ARCHITECTURE.md) · [Guia](../docs/USER_GUIDE.md) · [Privacidade](../PRIVACY.md) · [Changelog](../CHANGELOG.md)

A branch de trabalho é **recall-transcricao-inteligente**. Na auditoria inicial, o arquivo principal de recall-806ea.web.app era index-J0mDXLO0.js, igual ao build da base 4ee5672 de recall-saas-pwa. Essa comparação identifica o frontend servido, sem atestar a configuração do projeto remoto. O ZIP atual contém index-SrQj5Rk_.js. A publicação no Firebase fica a cargo de quem executar o comando com a conta autorizada.

## O que dá para usar

| Área | Caminho e comportamento |
|---|---|
| Gravação | Iniciar gravação seleciona microfone. Capturar reunião usa áudio compartilhado e microfone opcional. O navegador pede permissão antes de gravar. |
| Importação | O Whisper roda no dispositivo. O usuário pode usar o modelo Small Q5_1 compatível do PC. O Tiny automático depende do download inicial. Arquivos compatíveis com WebCodecs entram em blocos de até 24 s. |
| [Revisão](editor-mobile.png) | Busca, marcação na revisão, divisão e união de linhas, onda com picos de áudio, reprodução de 0,5× a 2×, saltos, repetição e acesso por horários existentes. O texto é editável. O áudio de uma gravação de até 30 min pode ser guardado neste navegador por escolha explícita. |
| [Revisar e copiar](revisar-mobile.png) | O caminho temporário não cria conversa, rascunho ou histórico. Revise e copie para o sistema profissional autorizado. |
| [Biblioteca e pesquisa](busca.png) | Histórico, favoritos, pastas e um nível de subpastas, arrastar, mover, renomear, duplicar, arquivar, lixeira e restauração. Busca na coleção carregada, com paginação adicional. |
| [Skills](skills.png) | Busca de citações por termos, destaques, palavras no contexto, perguntas, decisões, separação por prefixo, limpeza de repetições simples e filtros salvos. As análises locais usam regras e posições do texto. Os atalhos recentes guardam nomes de ferramentas. |
| [Mapas](mapa.png) e conexões | O usuário compara termos em duas fontes selecionadas e aceita ou rejeita o motivo. Pode ligar as conversas manualmente. React Flow permite zoom, movimento, expansão, seleção, edição temporária de rótulos, reorganização e exportação em PNG e PDF. |
| [Relatórios](relatorio.png) | Dez predefinições, várias fontes, detalhe, capa, assinatura visual, títulos em português ou inglês, três estilos, seleção de seções, [prévia editável](documento.png) e quatro formatos. As citações mantêm o idioma do original. A data exibida é a da alteração da conversa. O modelo de atendimento identifica o documento como rascunho para revisão. |

As versões salvas de relatório são os arquivos baixados. A prévia e a posição dos nós são temporárias. Exporte antes de trocar de aba. A composição é extrativa. Confirme atribuições, contexto e compromissos no original. O modo comparativo mostra termos comuns. A ordem cronológica usa atualização e posição no texto, sem inferir data de atendimento.

## Validação da versão anterior do aplicativo

Para esta atualização, consulte os [resultados da nova página](DESIGN.md).

Usamos exclusivamente exemplos e fala de teste, Chromium no Linux e bancos isolados. O vídeo é uma captura da interface no emulador com o som original da entrada adicionado na edição. Os downloads de exemplo usam material fictício.

| Verificação | Resultado |
|---|---|
| npm test | 16 passaram, incluindo modelos, arquivos longos, backup e restauração |
| TypeScript, build web, frontend desktop e extensão | Passaram. O Vite ignora a diretiva use client do pacote React Flow no build web. |
| PWA e captura | 10 passaram. Inclui shell offline, atualização, instalação opcional, Safari simulado, som, Meet com página de teste e falha de download do modelo. |
| Conta e estúdio | 16 passaram. Inclui cadastro, verificação, senha, encerramento de sessão, importação, captura em duas fontes com fala sintética e Whisper real, reprodução, mapa, conexões, Skills, relatórios e lixeira. Um teste de popup Google ficou de fora. |
| Auth Emulator e Firestore alternativo Hidane | 3 passaram. Duas sessões, backup, exclusão de conta de teste, paginação e cópia opcional de mídia no IndexedDB. Verificado que o documento só continha título, texto e datas. O simulador não comprova aplicação das regras oficiais. |
| Rust | Formatação e Clippy passaram. 16 testes passaram, dois exigem binários empacotados junto ao executável e foram ignorados. |
| Desktop com núcleo Rust via loopback | 13 passaram. Um teste de integração de extensão real com Chrome foi ignorado. |
| Acessibilidade e layout | 8 estados em duas larguras, 375 e 1440 px, com movimento reduzido. Sem excesso de largura nem violações detectadas pelo axe nas regras A/AA avaliadas. Atribuição do mapa corrigida após a primeira rodada. Continua necessária revisão com leitor de tela. |
| Documentos | Arquivo curto de uma página e longo de 14 páginas com 48 fontes. Validação por ZIP, XML, python-docx, pdfinfo, pdftotext e renderização da primeira página. Testados acentos, horários, tabelas e download no navegador. Falta inspeção no Word para Windows. |
| Dependências | npm audit --omit=dev informou zero vulnerabilidades conhecidas na consulta. |

O teste de áudio revelou que a política original bloqueava URLs locais de reprodução. O ajuste adiciona blob: apenas à diretiva media-src. Depois do ajuste, a mídia tocou, respondeu às mudanças de velocidade e aos saltos, reabriu após salvamento opcional e pôde ser removida. Uma importação WebM com Opus a 48 kHz e fala sintética também foi transcrita pelo Small e reproduzida no tema claro.

## Desempenho e dependências

O build web ocupa cerca de 27 MiB, dos quais aproximadamente 2,9 MiB são assets. O JavaScript principal mede cerca de 402 kB e 128 kB em gzip. O pacote da área autenticada mede 485,40 kB e 147,27 kB em gzip. O player, o grafo e os renderizadores usam importações sob demanda. O Service Worker pré-armazena os assets públicos com integridade para uso offline, sem conversas, mídia pessoal nem pesos do Whisper. Esse pré-carregamento gera tráfego mesmo sem abrir cada ferramenta.

A onda usa Canvas, pausa fora de vista e entra em repouso após 5,2 s sem interação na tela inicial. O modo equilibrado limita o desenho a cerca de 30 quadros por segundo. A abertura dura 1,15 s. A medição local registrou 121 chamadas de animação do navegador em 2 s a 1280 px. Esse contador mede disponibilidade do navegador, não quadros efetivamente desenhados pela onda ou desempenho em celulares físicos.

- docx 9.16.2 escreve documentos OOXML com margens, tabela de fontes, hierarquia e paginação.
- jsPDF 4.2.1 produz os arquivos PDF com paginação e os mapas exportados. Caracteres fora da cobertura da fonte exigem DOCX ou texto.
- Mediabunny 1.66.7 extrai a faixa de áudio quando o navegador aceita o codec. O seletor limita arquivos a 512 MiB. O caminho alternativo aceita até 64 MiB e 30 min. A onda da captura é uma representação das amplitudes medidas. Os horários de arquivo marcam blocos, sem alinhamento palavra a palavra.
- Motion 15.0.2 anima a entrada da prévia. A interface preserva as paletas e respeita redução de movimento. O efeito de profundidade usa CSS e Canvas. Three.js não entra na tela de login.

## Limites e próximos testes

- O servidor Motion AI Kit não estava conectado e o acesso a motionsites.ai foi bloqueado. O desenho foi avaliado pelas capturas do Recall. Não houve comparação visual direta com aquela referência.
- A biblioteca e as conexões são locais por conta ou sessão. O histórico de ferramentas não é um histórico persistente de chat. O catálogo não oferece execução de código, tradução universal, diarização automática ou Skills generativas livres. O detector de assuntos usa ocorrências, sem inferência semântica. A revisão profissional precisa de uma pessoa responsável.
- A integração opcional de Gemini tem consentimento, streaming, interrupção, cópia e repetição no cliente. Sem configuração e credenciais de teste autorizadas, a geração real, os custos e o cancelamento no servidor permanecem sem validação. Os relatórios não dependem de IA remota.
- O Firestore mantém o esquema de 100 mil caracteres e a proteção de conflitos existente. Falta fragmentação de conversas maiores e sincronização de áudio, histórico e mapas. A lixeira não apaga o documento remoto. Um dispositivo não limpa o armazenamento local de outro.
- Faltam emulador oficial do Firestore e teste de isolamento por regras. O download do emulador retornou 403. Validar provedores reais, cenários de desconexão e conflito simultâneo, pausa e retomada prolongadas, cancelamento sob carga, arquivos no limite, microfones físicos, codecs de cada plataforma e uso em Safari, Android e Windows. O build desktop preserva o cofre e não recebeu todo o estúdio web. Não há atestado de conformidade com a LGPD.

## Teste, migração e recuperação

1. No checkout desta branch, use Node 24 e Java 21. Execute os comandos de teste do [README](../README.md). Para os testes Small, defina RECALL_TEST_WHISPER_MODEL com o caminho local do ggml-small-q5_1.bin compatível. Use somente o projeto demo-recall-saas nos emuladores. Para validar o núcleo nativo, siga o guia Rust e Tauri do repositório.
2. Antes de qualquer migração, exporte o JSON em Meu perfil e faça backup do cofre local separadamente. Os backups v1 e v2 anteriores continuam legíveis. A restauração não substitui conversas já presentes. O v2 amplia os dados do navegador com campos opcionais. Áudios ficam de fora. A cópia no navegador não tem criptografia própria.
3. Antes de usar dados reais, valide regras, domínios de autenticação, acesso por conta, consentimento, prazos de guarda, perfis de acesso e os dados públicos do responsável em privacidade.json. Confirme com o responsável técnico a política de dados e obtenha aprovação para mudanças sensíveis. Uma prévia em um canal do mesmo projeto pode compartilhar o banco real.
4. Somente após aprovação, gere o build com npm run build:auth. Revise a configuração de Hosting e o identificador do projeto. Para publicar somente o frontend, o comando é npx firebase-tools@15.38.1 deploy --only hosting --project recall-806ea. O workflow manual existente exige main. Não publique regras ou índices nesta etapa.
5. Verifique entrada, saída, sincronização de uma conta de teste e atualização do PWA. No console do Firebase Hosting, reverta à versão anterior se necessário. Feche outras abas e recarregue o PWA. A reversão do Hosting não altera dados locais. Guarde os backups até concluir a validação.
6. Depois da publicação aprovada em HTTPS, abra o site e use **Instalar aplicativo** se desejar o PWA. No iPhone, use **Compartilhar → Adicionar à Tela de Início**.

Não houve ativação de cobrança. O Whisper local usa processamento, memória, bateria e, no modo automático, tráfego de download. Hosting e Firestore podem gerar custos por transferência, armazenamento e operações acima da franquia. Gemini e verificações do App Check podem ter cobrança por uso conforme configuração. Não há estimativa mensal confiável sem volume, região e modelo.
