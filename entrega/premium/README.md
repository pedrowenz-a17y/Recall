# Recall AI · Candidata Premium

**Atualização posterior ao vídeo** · [Ativar o ElevenLabs na gravação](../../docs/ELEVENLABS.md) · [Ver a nova tela](telas/elevenlabs.png). O ZIP atual carrega index-VNGNW8_f.js e inclui um serviço opcional com dependências isoladas. As medições e o vídeo abaixo se referem à candidata Premium anterior à integração.

13/12/2026 · Cloud Connect · branch `recall-transcricao-inteligente` · base `8da8cd0` · código avaliado `7a70614`

**[Baixar a atualização web](../Recall-SaaS-PWA.zip)** · [Vídeo de 57 segundos](../Recall-Premium.mp4) · [55 capturas](telas/) · [Auditoria e andamento](../../RECALL_PREMIUM_UPDATE_STATUS.md) · [Alterações](../../CHANGELOG.md)

![A abertura da página pública do Recall](telas/landing.png)

A página pública permanece em `/`. A primeira rolagem abre a fita do centro para as bordas. A página só começa a sair da tela depois que a abertura chega ao fim. Ao voltar, o movimento se inverte. A apresentação não exibe a vinheta do aplicativo. O aplicativo e o PWA continuam em `/app`.

## Avaliar em três minutos

1. Em **Ver exemplo**, dê play e selecione uma frase. O áudio de demonstração foi sintetizado em português com eSpeak NG. Use os formatos disponíveis para acompanhar a mesma conversa em texto, resumo, mapa e relatório.
2. No aplicativo, escolha **Nova transcrição**. Teste o microfone ou importe arquivos de exemplo. Confirme a autorização dos participantes antes de captar. Para trabalhar sem guardar o resultado, use **Revisar e copiar**.
3. Abra **Revisar trechos**, confira os tempos e compare o texto com o original. Salve a conversa. Use o **Recall Assistant** para procurar uma decisão e abra a citação. Em **Relatórios**, edite a prévia, marque uma versão e exporte.
4. Abra outra conversa e use **Conexões** para comparar os termos e guardar o motivo da relação. Use Ctrl K para buscar e Ctrl S para salvar. Consulte [o guia](../../docs/USER_GUIDE.md) e [os resultados por fase](../../RECALL_PREMIUM_UPDATE_STATUS.md).

![Aplicativo aberto para nova transcrição](telas/inicio.png)

| Fluxo | Computador | Celular | Tema claro |
|---|---|---|---|
| Apresentação | [Exemplo](telas/exemplo.png) · [Documento](telas/documento.png) | [Capa](telas/landing-mobile.png) · [Exemplo](telas/exemplo-mobile.png) | A página usa a identidade escura |
| Acesso | [Login](telas/login.png) · [Cadastro](telas/cadastro.png) | [Login](telas/login-mobile.png) | [Login](telas/login-light.png) |
| Nova transcrição | [Recolhida](telas/recolhida.png) · [Busca](telas/busca.png) | [Início](telas/inicio-mobile.png) · [Menu](telas/menu-mobile.png) | [Início](telas/inicio-light.png) |
| Captura e revisão | [Gravando](telas/gravacao.png) · [Processando](telas/processamento.png) · [Lote com erro](telas/lote.png) · [Player](telas/player.png) | [Importar](telas/importar-mobile.png) · [Texto](telas/transcricao-mobile.png) | [Texto](telas/transcricao-light.png) |
| Consulta | [Assistente](telas/chat.png) · [Skills](telas/skills.png) | [Assistente](telas/chat-mobile.png) · [Skills](telas/skills-mobile.png) | [Assistente](telas/chat-light.png) |
| Relações | [Mapa](telas/mapa.png) · [Vínculo](telas/vinculos.png) | [Mapa](telas/mapa-mobile.png) | [Mapa](telas/mapa-light.png) |
| Documentos | [Relatório](telas/relatorio.png) · [Prévia](telas/previa.png) | [Prévia](telas/previa-mobile.png) | [Prévia](telas/previa-light.png) |
| Dispositivo | [Configurações](telas/preferencias.png) | [Animações](telas/animacoes-mobile.png) | [Resumo](telas/resumo-light.png) |

O vídeo combina a landing e uma sessão do app em Chromium com dados fictícios, fala sintética e som de abertura. Foi gravado antes dos últimos ajustes de categoria, conexões e fila. As capturas individuais registram a revisão final. Formato H.264 e AAC, 1440 × 900, 57,16 s.

## Arquitetura e limites de uso

- **Áudio.** O AudioWorklet separa as entradas autorizadas. O Whisper roda no aparelho com PCM mono a 16 kHz. Tiny pode exigir rede no primeiro uso. A opção Small aceita o arquivo Q5_1 compatível do computador e confere tamanho e SHA-256. O processador procura pausas antes do corte. A captura alerta sobre silêncio e pode pausar se acumular trabalho. Testamos o motor real com entradas sintéticas, sem validar microfones físicos.
- **Importação.** Até 20 arquivos em série, 512 MB por arquivo em formatos suportados por WebCodecs, até 64 MB pelo caminho alternativo. A revisão temporária aceita um por vez. O navegador determina os codecs. Os resultados válidos ficam acessíveis ao finalizar o lote. A gravação ao vivo mantém mídia temporária para revisão até 30 minutos. Sessões maiores podem ter apenas texto.
- **Editor.** O histórico em memória permite desfazer até 20 alterações de texto. O original corresponde à versão disponível ao iniciar o histórico. O player usa a mídia disponível para acelerar, voltar, avançar e repetir trechos. Rótulos de pessoas são manuais. Capítulos agrupam trechos. A exportação de legendas depende de intervalos completos. Não há identificação automática confiável de falantes.
- **Assistente.** A consulta local ordena frases por termos, decisões e destaques. Aceita a conversa atual mais três fontes escolhidas. Uma pergunta como “e a segunda?” pode retomar a citação anterior. A posição e o texto citado são conferidos na fonte. As últimas três interações compatíveis podem entrar no contexto. Há até 50 interações por chat. Busca lexical e coincidência de termos têm alcance limitado com sinônimos e erros do reconhecimento.
- **IA opcional.** O cliente de Firebase AI Logic depende de App Check, de modelo habilitado e das variáveis públicas `VITE_RECALL_APPCHECK_SITE_KEY` e `VITE_RECALL_GEMINI_MODEL`. A chamada só deve ocorrer com autorização. O cliente limita pergunta a 1.200 caracteres e texto de entrada a 100 mil. As respostas têm limite configurado de 2.048 tokens. Referências e estrutura são conferidas, mas o conteúdo precisa de revisão humana. A tradução, a revisão generativa e a geração remota de relatórios não foram homologadas. Nenhuma cobrança foi habilitada.
- **Skills do Recall.** Pesquisa agrupa citações, termos e contexto. Revisão reúne repetições, máscara de dados e glossário local com pares de substituição. Análise reúne participantes, perguntas, decisões e resumo. Exportação reúne SRT, VTT e o acesso a relatórios. A máscara sugere alterações em uma cópia. Verifique nomes e informações indiretas. Instruções personalizadas para Gemini dependem do provedor.
- **Documentos e mapas.** Há 13 modelos locais. A prévia aceita edição, duplicação e restauração de um ponto salvo. Os mapas usam React Flow sob demanda e guardam posições e rótulos. As conexões guardam um motivo e sugerem termos em comum. Pesquisa e ferramentas atuam sobre as conversas disponíveis no navegador. Carregue mais páginas para ampliar a busca. Faltam busca por embeddings e colaboração em tempo real.

[Arquitetura](../../docs/architecture/ARCHITECTURE.md) · [Arquivos modificados](../arquivos-alterados.txt) · [Privacidade](../../PRIVACY.md)

## Persistência, migração e segurança

| Local | Conteúdo | Limite e recuperação |
|---|---|---|
| Firestore | Título, texto e datas da conversa salva, além das configurações de conta existentes | Mesmo esquema, 100 mil caracteres por texto, leitura em páginas de 40 e controle de versão por transação. Sem fragmentação |
| Navegador da conta | `recall:user:<uid>:studio-v1:<id>` com original, notas, chats, relatórios e mapa. Biblioteca, vínculos, filtros e preferências separados | O registro do estúdio usa esquema 1. JSON da conta inclui o histórico validado. Dados locais podem persistir após sair. Não são cifrados pelo Recall |
| Sessão | Rascunho de texto e título, sessão temporária e histórico de desfazer | Salve a conversa nova para conservar o histórico. O fluxo temporário de revisão dispensa rascunho persistente. Cuidado com a área de transferência |
| IndexedDB | Mídia opcional por usuário e conversa, inclusive imagem de vídeo importado | Somente nesse perfil de navegador. Fora do JSON e do cache público. Remova a mídia antes de deixar um aparelho compartilhado |
| Windows | Cofre SQLCipher com núcleo Rust e integrações próprias | A sincronização do cofre inteiro com a web não é automática |

Ao atualizar, preserve o perfil do navegador. Exporte o backup da conta, guarde a mídia à parte e use **Exportar dados antigos** na busca se houver dados do antigo Organizar. As pastas e as tarefas legadas embutidas permanecem. O backup `recall-account-v2` aceita campos antigos sem histórico. Na restauração, valide a conta e confira as conversas recuperadas. O histórico local existente tem precedência. Não há migração destrutiva. A quota do navegador pode impedir a gravação. Exporte antes de sair se aparecer um aviso.

**Dados sensíveis.** Use exemplos fictícios até validar as regras e o tratamento de dados. O convite AES-GCM gera uma cópia que depende de uma chave separada, sem revogação nem expiração. A lixeira local não exclui dados em outros aparelhos. Um relatório ou chat pode reter cópias de outras fontes. O JSON e as exportações devem ser protegidos. Os campos de responsável e contato em `privacidade.json` ainda estão vazios. Preencha-os com dados aprovados, defina retenção e avalie a LGPD antes de uso clínico. Esta entrega não certifica conformidade.

## Design, movimento e dependências

Inter variável, base grafite e acento cobre. A onda representa som na entrada e dá lugar às linhas do documento na demonstração. O Canvas 2D redesenha a fita em repouso a aproximadamente 30 Hz e responde ao avanço da rolagem. A animação suspende o trabalho quando invisível. O modo de movimento reduzido dispensa a etapa fixa. O exemplo respeita a iniciativa de reprodução da pessoa. O som de abertura no app continua sujeito às políticas do navegador.

Não foram acrescentadas dependências ao manifesto ou ao lockfile do aplicativo. Foram aproveitados React, Vite, React Flow, Firebase, o motor Whisper e os exportadores existentes. As orientações de frontend-design, UI UX Pro Max, React, Web Design Guidelines, Motion, Firebase e documentos apoiaram a revisão. Playwright, axe, FFmpeg, eSpeak NG, Poppler, LibreOffice e um substituto local do Firestore foram usados na avaliação. O servidor Motion AI Kit não estava conectado.

## Testes e evidências

| Conjunto | Resultado e escopo |
|---|---|
| Compilação | TypeScript, produção web e PWA, build de emulador, frontend Tauri e extensão compilados |
| Node | 22 passaram. Inclui fontes, backup, intervalos e relatórios |
| Rust | Formatação e clippy passaram. 16 testes passaram. Dois ignorados exigem detector e Whisper empacotados |
| Chromium, web de produção local | 15 passaram. Cache, intervalo do MP3 offline, instalação opcional, exemplo, impressão, teclado, movimento reduzido, worker e legendas. Dois cenários da landing e do PWA também passaram em duas repetições |
| Firebase Auth local e estúdio | 16 passaram, um ignorado. Cadastro e recuperação, sessão, Google e Apple com credenciais sintéticas, áudio com Whisper, lote com falha individual, revisão, fontes, mapa, conexões e exportação. Ao forçar a janela Google, o script externo recebeu HTTP 403 |
| Integração de dados | Três passaram com Auth emulado e Hidane local. Duas sessões, backup, exclusão, paginação e mídia local. O download do emulador oficial Firestore 1.22.0 recebeu HTTP 403. As regras de segurança não foram executadas contra o emulador oficial |
| Desktop | 13 passaram no conjunto padrão, um ignorado. Ao habilitar o teste da extensão, o Chromium não iniciou o worker. A captura real do Meet e a instalação no Windows precisam de validação |
| Visual | 48 estados sem largura excedente. Em 44 execuções axe, nenhuma violação encontrada pelas regras selecionadas WCAG 2 A/AA, 2.1 A/AA e 2.2 AA. Quatro enquadramentos do exemplo e documento foram conferidos visualmente. Sete capturas complementares. A fita foi aferida em 13 tamanhos entre 320 e 1920 px, inclusive na volta. Falta validação assistiva manual |
| Documentos | [DOCX](../Exemplo.docx), [PDF](../Exemplo.pdf), [Markdown](../Exemplo.md) e [TXT](../Exemplo.txt) com exemplos fictícios. Geração dos 13 modelos, conferência de tabelas e acentos, inspeção de PDF e DOCX renderizado pelo LibreOffice. Caso longo com 48 fontes e 14 páginas em ambos. Prefira DOCX para caracteres fora da cobertura do PDF |

## Medições locais

As medições comparam a base com a candidata. Chromium 156 em Linux, 1440 × 900, servidor local, três contextos limpos por versão, medianas. O tamanho anterior corresponde aos arquivos do ZIP anterior. O tempo de carga usa loadEventEnd. A primeira pintura de conteúdo é medida separadamente. O heap cobre JavaScript da landing, sem áudio ou modelo ativo. A frequência conta redesenhos do Canvas por dois segundos. As exportações usam Node com duas fontes, cinco execuções após aquecimento. Diferenças pequenas podem ser variação do ambiente.

| Medida | Base | Candidata |
|---|---:|---:|
| Build web sem compactação | 28.094.694 B | 28.384.725 B |
| JS principal / gzip | 409,40 / 130,10 kB | 413,01 / 131,23 kB |
| Carregamento local | 82,4 ms | 74,4 ms |
| Primeira pintura de conteúdo | 184 ms | 172 ms |
| Heap JS em uso | 7,10 MB | 6,09 MB |
| Onda em repouso | 29,27 quadros/s | 29,00 quadros/s |
| PDF | 3,89 ms | 1,71 ms |
| DOCX | 6,06 ms | 6,18 ms |

### Reconhecimento de fala

Whisper Small Q5_1 no computador via worker do navegador. Quatro amostras curtas sintetizadas com eSpeak NG pt-BR, PCM mono a 16 kHz. Uma execução por cenário, modelo já carregado. Erros por distância de edição sobre texto em minúsculas sem pontuação. WER usa palavras e CER usa caracteres. Os resultados foram iguais nas duas versões quanto aos erros.

| Amostra | Duração | Processamento anterior | Atual | WER | CER |
|---|---:|---:|---:|---:|---:|
| Base | 6,76 s | 12,08 s | 12,70 s | 58,8% | 29,8% |
| Rápida | 4,00 s | 7,60 s | 8,22 s | 100% | 72,2% |
| Com ruído | 6,76 s | 12,25 s | 12,71 s | 64,7% | 28,7% |
| Sobreposta | 6,76 s | 12,18 s | 12,00 s | 96,6% | 70,7% |

**A precisão continua sendo um risco.** A execução foi mais lenta que a duração do áudio nesta máquina. A divisão por pausa e os horários melhoram a revisão. Estes quatro exemplos não demonstram ganho de reconhecimento nem estimam a precisão em fala humana. O próximo ensaio deve incluir diferentes vozes e microfones consentidos e uma referência transcrita por pessoas.

## Reproduzir, publicar e reverter

Para compilar a partir do código, use as configurações do [guia do Firebase](../../docs/FIREBASE_AUTH.md) e os comandos abaixo. A suíte completa requer Java compatível, acesso aos emuladores e configuração dos testes de áudio. O ambiente de teste usa o projeto de demonstração.

```sh
npm ci
npm test
npm run build:auth
npm run build:desktop
npx playwright install chromium
RECALL_TEST_FIRESTORE=1 RECALL_TEST_GOOGLE_POPUP=1 npx --yes firebase-tools@15.38.1 emulators:exec --only auth,firestore --project demo-recall-saas "bash scripts/check-saas.sh"
```

**A candidata ainda não foi publicada no Firebase.** O projeto continua sendo `recall-806ea`. O pacote [web](../Recall-SaaS-PWA.zip) inclui a compilação de produção. O [pacote desktop](../Recall-Desktop-Frontend-e-Extensao.zip) contém somente frontend e extensão, sem instalador Windows. Confira os [hashes SHA-256](../SHA256SUMS) antes de distribuir.

1. Identifique a última versão boa no histórico do Hosting. Guarde backup e mídia. Extraia o ZIP web inteiro. No Windows, use Node.js LTS e **Publicar Recall no Firebase.cmd** somente quando estiver pronto para publicar. O arquivo executa o login e o deploy de Hosting. Para homologar primeiro, execute os comandos a seguir separadamente em um terminal na pasta extraída.
2. Após o login, a prévia é opcional. Ela publica um endereço temporário e usa os serviços do projeto configurado. Faça testes de dados isolados nos emuladores. Não use dados reais na prévia.

```sh
npx --yes firebase-tools@15.38.1 login --interactive
npx --yes firebase-tools@15.38.1 hosting:channel:deploy premium --expires 1d --project recall-806ea
```

3. Com acesso autorizado e após homologação, publique somente o Hosting. Execute uma vez, pelo arquivo do Windows ou pelo comando abaixo.

```sh
npx --yes firebase-tools@15.38.1 deploy --only hosting --project recall-806ea
```

4. Confirme o término no terminal. Confira [a raiz](https://recall-806ea.web.app/) e [o app](https://recall-806ea.web.app/app) em janela privativa. A candidata original usava `index-w5rhmHr_.js`. O HTML observado antes usava `index-SrQj5Rk_.js`. No PWA, salve o trabalho e feche todas as janelas antes de reabrir. Evite apagar os dados do site.
5. Para reverter, use o histórico de versões do Firebase Hosting e restaure a versão identificada no passo 1. Revalide as duas rotas e a atualização do PWA. Reverter o frontend não restaura documentos apagados. Preserve os backups locais, pois a versão antiga pode ignorar campos novos.

**Custos potenciais.** Hosting e tráfego de mídia, leituras, gravações e armazenamento do Firestore, provedores de autenticação, App Check e tokens da IA conforme plano e volume. O modelo local consome CPU, memória, energia e banda na primeira obtenção. Um instalador Windows assinado envolve certificado e ambiente de empacotamento. Nenhum valor foi estimado sem volume de uso.
