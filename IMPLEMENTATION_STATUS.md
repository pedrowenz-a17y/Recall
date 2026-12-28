# Estado da implementação

## Entrada no Windows e atualizações · 0.6.10

A [prévia 0.6.10 para Windows x64](https://github.com/pedrowenz-a17y/Recall/releases/download/v0.6.10/Recall-AI-Setup-Windows-x64.exe) tem 557.311.388 bytes e SHA-256 `1821c7a7d296123fa8645886e9ed5b4814eb613eea99e042c3a3bbc15d21b62f`. O [build](https://github.com/pedrowenz-a17y/Recall/actions/runs/52336174850) verificou a instalação limpa. O [teste do download público](https://github.com/pedrowenz-a17y/Recall/actions/runs/52342464878) instalou a versão 0.6.9 e atualizou para a 0.6.10 com NSIS na mesma pasta. A janela abriu, o Ollama iniciou e o Whisper transcreveu uma fala sintética em português. A assinatura do canal Tauri foi validada com o arquivo público pelo minisign-verify. Uma alteração de um byte foi rejeitada. O executável não tem assinatura Authenticode.

Passaram 19 testes da interface desktop e os 18 da PWA com o botão de instalação atualizado. O teste opcional da extensão descompactada foi omitido. O login com credenciais externas e o ciclo completo de atualização por clique entre duas versões com o novo atualizador ainda precisam de validação. Esta é a primeira versão com o recurso. A liberação das próximas versões requer a [assinatura do manifesto](docs/WINDOWS_OLLAMA.md#publicar-uma-atualização-assinada) pelo responsável pela publicação.

Os botões de entrada enviam apenas o método ao núcleo do Windows. A autenticação Firebase ocorre antes de escolher o banco. O Recall reutiliza o banco antigo se a chave protegida pelo Windows e a conta corresponderem. Um arquivo antigo sem chave fica separado, preservado. Novos perfis são isolados por projeto e usuário. O acesso manual aos dados antigos e a restauração de backups continuam disponíveis como ações separadas. Os backups da conta aberta usam o caminho do banco ativo.

Em **Configurações → Geral** é possível verificar atualizações, baixar o pacote assinado e escolher quando reiniciar. O atualizador Tauri confere a versão assinada e o conteúdo antes de instalar sobre a mesma instalação. O reinício é bloqueado durante capturas de legenda, processamento de IA registrado ou trechos recentes. A checagem não detecta toda a atividade de uma aba externa. Encerre as consultas antes de reiniciar. Quem usa uma versão anterior precisa executar o novo instalador uma vez.

O TypeScript, a compilação desktop, 40 testes JavaScript, 25 testes Rust, Clippy e a verificação cruzada para Windows x64 passaram. Dois testes de binários empacotados ficaram de fora no Linux. O Chromium testou a interface com respostas simuladas para instalação nova e antiga, autenticação por provedor, recusa de assinatura e consentimento para reiniciar. O núcleo testou o isolamento de contas, o arquivo antigo com e sem chave e o backup do perfil ativo. Nenhuma conta de cliente foi utilizada.

## Salvamento durante a consulta · 0.6.9

O [instalador para Windows x64](https://github.com/pedrowenz-a17y/Recall/releases/download/v0.6.9/Recall-AI-Setup-Windows-x64.exe) é uma [prévia sem assinatura digital](https://github.com/pedrowenz-a17y/Recall/actions/runs/52225738607) de 557.032.879 bytes. A [segunda instalação no Windows](https://github.com/pedrowenz-a17y/Recall/actions/runs/52228471591) confirmou o download público e o SHA-256 `25361995e54cf96845079605cf4f69442da3f09ad25d0237a5770d8d162de3dd`. O [Firebase Hosting recebeu a recuperação de rascunhos](https://github.com/pedrowenz-a17y/Recall/actions/runs/52226110781), sem alterações nas regras do Firestore. Os 18 testes da PWA passaram novamente com o link do instalador atualizado.

Com a extensão 0.5.4, o Windows guarda o texto reconhecido, as edições, os horários, a origem, o título, o código do paciente e os marcadores no cofre SQLCipher da conta. Em **Início → Rascunhos de consulta**, recuperar cria uma conversa local e remove o rascunho na mesma transação. O descarte pede confirmação. Uma versão antiga não pode apagar ou substituir uma versão mais recente. Atualize o aplicativo e recarregue a extensão antes do atendimento. Após a migração, versões anteriores não abrem o cofre atualizado.

Na PWA, capturas de microfone e som do computador em contas persistentes mantêm o texto no mesmo navegador até salvar ou descartar. A recuperação usa **Transcrição interrompida → Recuperar cópia**. Essa cópia não tem criptografia própria, persiste após sair da conta e depende do espaço disponível no perfil. Veja [Privacidade](PRIVACY.md). Visitantes e a revisão temporária não recebem essa persistência. Nenhuma das versões inclui o áudio pendente no rascunho ou envia o rascunho à nuvem. Trechos sem confirmação podem se perder.

Em Linux passaram 23 testes Rust, 40 testes JavaScript, a compilação desktop, a formatação e o Clippy. Dois testes Rust de binários empacotados são exclusivos do ambiente de instalação. Em um ensaio com o servidor de desenvolvimento, um cofre temporário e mensagens sintéticas enviadas à ponte de captura, encerramos o processo com SIGKILL após a confirmação de 100 trechos. Ao reabrir o cofre, os 100 foram recuperados em ordem, com marcador e sem duplicação. O ensaio não simula falha física do disco ou corte de energia e não usou uma consulta real.

Passaram a compilação web, 17 testes da interface desktop e 28 do site e da PWA no Chromium. As simulações conferiram gravação em duas fontes, isolamento entre contas, disputa entre abas, recuperação após fechar a aba, pouco espaço, falha ao salvar no Firebase simulado e descarte. Três testes opcionais da web com modelos reais não foram executados. O carregamento opcional da extensão descompactada foi bloqueado pela política administrativa do Chromium. Testamos separadamente a tela da extensão com áudio sintético e o servidor de captura com um cofre real de teste.

## Captura contínua e Turbo adaptativo · 0.6.8

O [instalador x64 de 557.008.387 bytes](https://github.com/pedrowenz-a17y/Recall/releases/download/v0.6.8/Recall-AI-Setup-Windows-x64.exe) foi [publicado como prévia sem assinatura digital](https://github.com/pedrowenz-a17y/Recall/actions/runs/52218852341). A [verificação do download no Windows](https://github.com/pedrowenz-a17y/Recall/actions/runs/52222032012) confirmou o SHA-256 `9b0efe19f603f1176a925c8098b6698d90eebfd6700ce0ad73ec359f0e003d94`, a versão da extensão, o funcionamento do modelo local e a abertura do aplicativo. Os 18 testes da PWA passaram com o link atualizado. Após atualizar, recarregue a extensão em `chrome://extensions` e confira se a versão é 0.5.3.

Na [comparação direta com a versão anterior](https://github.com/pedrowenz-a17y/Recall/actions/runs/52218845759), os 13,24 segundos de áudio limpo foram reconhecidos em 12,41 s em vez de 38,08 s, sem erros em ambas as versões. Com ruído branco a 10 dB foram 25,72 s em vez de 37,83 s e nenhum erro em vez de três. A 7 dB restaram sete erros em 41 palavras, antes nove. Com 15 dB ambas acertaram todas as palavras. Os resultados não garantem transcrição em tempo real. [Metodologia e limitações](docs/TRANSCRICAO_LOCAL.md).

A extensão 0.5.3 guarda os trechos pendentes em RAM até a resposta do motor. A fila é limitada a 448 MiB com 2 MiB de reserva para finalizar as duas fontes. O Chrome pode pausar a captura perto do limite, ao perder um dispositivo ou ao encerrar o compartilhamento. Fechar a aba pode descartar trechos e texto não salvo. A recuperação mantém a ordem e exige confirmação se o pareamento mudar.

Passaram 40 testes JavaScript, 15 testes no Chromium, 21 testes de núcleo em Linux e o Clippy. O Chromium simulou o atraso, duas falhas, a recuperação e o salvamento de 12 trechos de duas fontes. Um ensaio separado de 90 minutos simulados colocou 900 blocos de 12 segundos na fila e retirou todos em ordem, sem inferência. O teste opcional de carregamento da extensão no Chrome foi omitido.

O motor roda o detector de voz no sinal original. A [primeira comparação](https://github.com/pedrowenz-a17y/Recall/actions/runs/52217227434) mostrou que encurtar muito o contexto prejudicava o áudio ruidoso. A [avaliação dos filtros](https://github.com/pedrowenz-a17y/Recall/actions/runs/52218326663) orientou a escolha de uma atenuação suave por frequência e contexto mínimo de 1024 posições em blocos com ruído estacionário. Para blocos limpos, o contexto cobre toda a fala mais pelo menos um segundo de margem, com mínimo de 384 posições. Os testes usam áudio sintético e não estimam o desempenho em consultas reais.

## Whisper Large v3 Turbo no Windows · 0.6.7

O instalador passa a incluir o modelo multilíngue Q5_0 de 574.041.195 bytes. A preparação valida o SHA-256 e remove pesos antigos da pasta de empacotamento. O núcleo usa o Turbo em português para as duas fontes, verifica o tamanho e informa o modelo à extensão na conexão. O modelo do navegador continua selecionável. Não há download adicional nem cobrança por minuto. O consumo de memória e a latência podem aumentar. A precisão em atendimentos reais permanece sem medição.

O [GitHub publicou a prévia 0.6.7](https://github.com/pedrowenz-a17y/Recall/actions/runs/52142548733) após verificar o detector de voz e a transcrição em português pelo núcleo Rust com os binários instalados. A [segunda instalação no Windows](https://github.com/pedrowenz-a17y/Recall/actions/runs/52145845162) verificou o download público, o modelo e a abertura do aplicativo. O [instalador x64 sem assinatura digital](https://github.com/pedrowenz-a17y/Recall/releases/download/v0.6.7/Recall-AI-Setup-Windows-x64.exe) tem 556.999.677 bytes e SHA-256 `8b8b4303cde99500e62b42031ed9702fab8146b6be44ba38551e39bc5c6b762e`.

Passaram 17 testes do núcleo em Linux e o Clippy, 38 testes JavaScript, 14 testes da interface desktop e 18 testes da PWA. O teste opcional com extensão carregada no Chrome foi omitido. A captura de duas fontes foi testada com áudio sintético no Chromium. Na [comparação no Windows](docs/TRANSCRICAO_LOCAL.md), o Turbo e o Small acertaram as 41 palavras sem ruído. Com ruído branco o Turbo teve três erros e o Small dois. A captura pode pausar em computadores que não acompanham a conversa.

## Distribuição 0.6.6

O [instalador para Windows x64](https://github.com/pedrowenz-a17y/Recall/releases/download/v0.6.6/Recall-AI-Setup-Windows-x64.exe) é uma prévia sem assinatura digital de 221.921.441 bytes. SHA-256 `b7327f9e3edb43404d84b03da5aadfc763ec3cd297fe1d444d7f49365753c609`. Passaram a [compilação e os testes no Windows](https://github.com/pedrowenz-a17y/Recall/actions/runs/52137179924) e a [verificação após o download](https://github.com/pedrowenz-a17y/Recall/actions/runs/52139968111) com o teste opcional do Granite habilitado. O site recebeu a [atualização dos tutoriais e do Whisper Turbo pelo Firebase Hosting](https://github.com/pedrowenz-a17y/Recall/actions/runs/52137367449). As regras do Firestore permaneceram inalteradas.

Em Chromium, os 14 guias exercitados abriram automaticamente e destacaram os controles em 1280 e 320 px. Na suíte local passaram 25 testes da web, 19 com o emulador de autenticação, 14 da interface desktop e 17 do núcleo Rust. Os testes específicos de cadastro, reabertura e conclusão também passaram no build final. Foram omitidos os cenários opcionais com a janela externa do Google, extensão carregada no navegador, Parakeet real e os binários instalados no Linux. O Turbo foi validado separadamente no GitHub. Os testes utilizaram conteúdo fictício.

## Tutoriais por área e opções de IA local · 0.6.6

O Recall abre o guia na primeira visita a cada área que tem tutorial. Ao fechar, inclusive no primeiro passo, a retomada é manual. Ao concluir, o botão some. Configurações → Geral permite desativar a abertura automática ou reativar um guia concluído. O progresso antigo é preservado e fica por navegador ou instalação, sem conteúdo da conversa. A limpeza dos dados locais reinicia os guias.

O [teste em Chromium com os pesos do Whisper Large v3 Turbo Q5](https://github.com/pedrowenz-a17y/Recall/actions/runs/52136793485) passou com uma amostra sintética em português e ruído isolado. O modelo é opcional na web (574 MB), requer mais memória que o Small e não foi avaliado com consultas reais. O mesmo fluxo verificou o catálogo do IBM Granite 3.3 2B, uma opção de texto para o Ollama do Windows (1,55 GB). A seleção e o controle de downloads passaram em teste de interface com a ponte do Windows simulada.

Passaram os 38 testes unitários JavaScript e o teste do tutorial na interface do Windows com dados fictícios e o backend de desenvolvimento. O fluxo de verificação do instalador permite também baixar o Granite no runner Windows e testar uma pergunta fictícia.

## Distribuição 0.6.5

O [GitHub publicou a versão 0.6.5](https://github.com/pedrowenz-a17y/Recall/actions/runs/51460085608). Em uma [segunda verificação no Windows](https://github.com/pedrowenz-a17y/Recall/actions/runs/52017888008), o download público passou na verificação de integridade, na instalação, na abertura da janela, na consulta ao Ollama e na transcrição de uma amostra sintetizada em português. A pré-release para Windows x64 tem 221931356 bytes, sem assinatura digital. SHA-256 `7962cf2c360f2dfe63c379343c6a4f8f228209454ac238dcd13507ee03e25db9`.

O [Hosting recebeu os guias por página](https://github.com/pedrowenz-a17y/Recall/actions/runs/51460557165). O build de produção com o botão de download atualizado passou nos quatro testes de tutorial público, retomada independente, navegação móvel e link do instalador. A suíte web e captura teve 21 aprovações e um teste opcional do Parakeet não executado. Testes de interface usaram dados fictícios.

## Guias por página · 0.6.5

Os guias acompanham a página, aba ou janela aberta. A barra lateral não força mais a navegação para o início. O marcador numérico anterior continua válido para o início. Cada outra área persiste apenas rótulo estático, etapa e total em armazenamento local. O botão some ao concluir e a reativação individual fica em Configurações → Geral. Quando um controle depende de uma ação prévia, o guia mostra o caminho sem executá-la.

O teste desktop com o backend descartável passou para troca de aba, progresso e fechamento por Esc. Em Chromium com API simulada foram percorridos os 22 guias novos da interface desktop, incluindo os sete painéis de conversa e as janelas de configurações e edição. A versão web compilou e foi percorrida com exemplos fictícios. A verificação do instalador em Windows é uma etapa separada.

Na web, selecionar uma ferramenta antes de abrir um registro mostra o guia de escolha de conversa. Um texto vazio recebe instruções de preparação e Conexões explica como salvar registros ainda não guardados. Testei no Chromium com acesso fictício, preservando um texto alterado e sem iniciar a captura ao concluir o guia. Verifiquei 13 áreas com largura de 320 px, incluindo a abertura e o fechamento dos guias dentro de diálogos, sem tela mais larga que o dispositivo. O teste de retomada na web passou após a geração completa dos arquivos da versão.

## Distribuição 0.6.4

O [instalador x64](https://github.com/pedrowenz-a17y/Recall/releases/download/v0.6.4/Recall-AI-Setup-Windows-x64.exe) foi [compilado e publicado](https://github.com/pedrowenz-a17y/Recall/actions/runs/51455269225) pelo GitHub. O arquivo tem 221782295 bytes e SHA-256 `48f4af6fa0398878903ef0df5e6549a989220aa63da8accba689ac6b1649f2b3`. Uma [segunda instalação no Windows](https://github.com/pedrowenz-a17y/Recall/actions/runs/51458114248) verificou o hash do download público, consultou o Ollama local, transcreveu fala sintética em português e confirmou que a janela do Recall abriu e respondeu. O instalador é uma pré-release sem assinatura. O Qwen opcional requer download. O teste de uma sessão real continua pendente.

O [Firebase Hosting](https://github.com/pedrowenz-a17y/Recall/actions/runs/51455268276) publicou a conclusão do tutorial. A opção de baixar o instalador pelo site foi acrescentada depois da validação do arquivo. Passaram 38 testes Node, 20 testes web e um teste adicional com Silero, ruído de 60 Hz, fala sintética e o Whisper Small extraído do instalador de teste. A validação separada do Parakeet continua abaixo da meta de precisão em uma das amostras.

## Conclusão do tutorial · 0.6.4

Após concluir o tutorial, os atalhos desaparecem do início e da barra lateral. A opção **Refazer tutorial** passa para **Configurações → Geral** e zera o progresso apenas ao ser acionada. O mesmo marcador local é lido para quem já terminou as seis etapas na versão anterior. O teste de interface desktop passou, incluindo o reinício por Configurações. O [teste da extensão no Chromium do Playwright](https://github.com/pedrowenz-a17y/Recall/actions/runs/51454485525) passou com o fluxo de pareamento, recusa sem autorização e gravação de legendas fictícias.

## Tutorial no app · 0.6.3

O tutorial fica acima do perfil com seis etapas específicas da web ou do Windows. O guia destaca os controles reais. Se um controle não estiver na tela, mostra o caminho sem descartar um editor aberto. Apenas o número da etapa é guardado no armazenamento local do dispositivo, separado por versão web ou desktop. Pode-se fechar, continuar ou refazer. O tutorial público de cinco seções permanece em /tutorial.html.

Testei a versão web em Chromium com acesso fictício, inclusive após encerrar e reabrir uma sessão de visitante. Os testes de interface passaram na web e no frontend do Windows, com retomada, conclusão e destaque do menu. Verifiquei larguras de 320, 375 e 1280 px sem estouro horizontal. A validação do pacote Windows em máquina nativa é uma etapa separada.

O [deploy do tutorial](https://github.com/pedrowenz-a17y/Recall/actions/runs/51454218966) confirmou a publicação no Hosting. O fluxo manual verify-extension.yml permite testar a extensão com o Chromium distribuído pelo Playwright. Usa uma página fictícia, permissões de leitura e um banco temporário.

## Windows e publicação 0.6.2

O GitHub publicou o Hosting em [51395789927](https://github.com/pedrowenz-a17y/Recall/actions/runs/51395789927) e conferiu HTML, tutorial, sitemap e service worker. Passaram 38 testes Node e 21 testes web. No teste separado [51395399928](https://github.com/pedrowenz-a17y/Recall/actions/runs/51395399928), a quantidade de erros do Parakeet permaneceu em 5/15 e 0/26 inclusive com silêncio adicional. A primeira voz ainda ultrapassa a meta. O teste opcional da extensão descompactada não detectou o service worker no Chromium disponível.

O teste do Windows [51393922955](https://github.com/pedrowenz-a17y/Recall/actions/runs/51393922955) detectou que o delimitador das skills não era reconhecido em arquivos CRLF. O leitor aceita ambos os formatos e ganhou um teste de regressão. O teste de fala considera o numeral 3 equivalente a três. Passaram 17 testes Rust e o Clippy em Linux, com os dois testes do binário Windows ignorados nessa máquina. A compilação cruzada da tag 0.6.1 com fontes LF produziu um NSIS de 250028071 bytes. O executável contém as seis skills e os arquivos extraídos de Ollama, Whisper, WebView2 e extensão correspondem aos originais. A 0.6.2 será compilada pelo fluxo nativo para validação no Windows.

## Avaliação do reconhecimento local

O teste manual [51394759955](https://github.com/pedrowenz-a17y/Recall/actions/runs/51394759955) no Chromium executou o Parakeet v3 com pesos reais em CPU. Sem pausas extras, a distância por palavra foi de 5/15 e 0/26 nas duas amostras sintéticas. Na primeira amostra, acrescentar um segundo de silêncio digital em cada ponta elevou os erros para 9/15. A versão experimental agora remove silêncio digital nas bordas e sinaliza incerteza. A meta de no máximo 15% de erros por amostra não foi atingida nessa avaliação. Mantemos o Whisper Small como recomendação para português. Essa medição não prevê resultados de chamadas reais.

O build web, o build do desktop e da extensão, 16 testes do núcleo Rust e o Clippy passaram no Linux. Houve dois testes ignorados pelo Rust. O tutorial passou no Chromium nos dois aplicativos. A captura foi verificada com fontes sintéticas. Foram usados 320, 375 e 1280 pixels nas verificações de layout sem contas reais.

## Ajuste 0.6.1

A inspeção em Chromium mostrou que o ícone do tutorial cobria o rótulo da ação. A regra de tamanho da onda agora se aplica somente ao fundo e há uma asserção sobre o ícone. A fila da 0.6.0 foi cancelada antes da distribuição. Passaram 37 testes Node, 11 do Python e o build web. O Whisper Small reconheceu “A reunião” na amostra sintética com zumbido de 60 Hz após a filtragem. O acento em “áudio” ainda se perdeu nessa amostra.

## Recall 0.6.0 · transcrição local e Windows

A edição Windows inclui o runtime CPU do Ollama verificado por SHA-256 e mantém o download do modelo Qwen opcional. O instalador passa por testes de execução dos dois motores no workflow Windows. Na web, o Parakeet v3 é experimental. Foram exercitados o pré-processamento local, as proteções contra trechos inválidos e o filtro de áudio com dados sintéticos. Os testes de empacotamento cobrem a integridade do ZIP e a seleção do runtime. O tutorial está integrado nas duas edições e possui uma página pública. Essas verificações locais não confirmam o desempenho com vozes reais nem a instalação em PCs de terceiros.

## Compatibilidade com a configuração inicial do Firebase

Na execução 51390542803, o Hosting publicou a versão 04e4af6 e a comparação do HTML e do service worker passou. O Firestore parou na consulta ao Service Usage. A execução 51390871029 recebeu 404 ao tentar usar a conta do guia antigo. O fluxo agora corrige essa combinação específica de conta e provedor. O assistente inclui Service Usage Consumer e mostra os papéis antes da confirmação. Após a atualização do IAM, a [execução 51391363518](https://github.com/pedrowenz-a17y/Recall/actions/runs/51391363518) da main em 125f62b autenticou e publicou as regras e os índices do Firestore com sucesso. Não houve mudanças nos arquivos do site desde a verificação no Hosting. Passaram nove testes locais do assistente, seis cenários de configuração e quatro simulações da CLI. A publicação não valida o login ou a sincronização de uma conversa em uma conta real.

## Publicação e verificação por serviço

A execução 51390064863 confirmou a autenticação federada e a compilação, mas a etapa conjunta de publicação falhou. O fluxo agora separa Hosting e Firestore, confere o HTML e o service worker públicos e permite repetir um único destino. Foram validados o YAML, a sintaxe do shell e quatro cenários locais de sucesso e falha da CLI simulada.

## Conta de publicação do Recall

O fluxo manual e a configuração assistida usam a conta de serviço recall-github do projeto recall-806ea. O pool tem o mesmo nome e requer um provedor OIDC próprio. A validação local passou em cinco cenários do fluxo e nove testes de autorização com Google Cloud simulado, incluindo recursos criados no console e conta desativada. O resultado local não atesta a autorização no Google Cloud.

## Autorização inicial pelo Google Cloud Shell

Na execução [51385670129](https://github.com/pedrowenz-a17y/Recall/actions/runs/51385670129), a verificação dos parâmetros e a compilação da main passaram. O serviço STS do Google recusou o destino da federação antes da publicação. O assistente em scripts/autorizar_firebase.py permite que um administrador crie a identidade dedicada no próprio Google Cloud. Sete testes com gcloud simulado passaram, incluindo cancelamento, projeto divergente, conta com privilégios adicionais e provedor irrestrito. A configuração real de IAM e o deploy continuam sem confirmação.

## Identidade do GitHub Actions para publicar no Firebase

O fluxo manual da main aceita a identidade federada padrão do projeto Recall quando as duas variáveis de identidade estão vazias. A configuração explícita tem precedência. O fluxo verifica o dono, o repositório e a branch, e solicita um token de curta duração ao Google. O YAML foi lido e o script passou nos cinco testes locais de configuração, incluindo variáveis parciais e Gemini sem App Check. O teste local não valida a relação de confiança no IAM nem comprova publicação.

## Gravação contínua e salvamento na revisão temporária

A captura web não desliga as fontes quando a fila chega a seis trechos. Cada trecho de voz permanece em PCM de 16 bits até o reconhecimento terminar. Atrasos aparecem no painel. Em caso de erro do reconhecedor, a captura pode continuar e a pessoa pode repetir o processamento da fila. Interrupções físicas, suspensão do dispositivo e encerramento da aba ainda podem parar a captura. A fila é temporária, usa recursos proporcionais ao atraso e não resiste ao fechamento da aba.

No modo normal, o áudio deixou de ser descartado ao ultrapassar 30 minutos. Após parar, é possível baixar uma cópia WAV antes de terminar a transcrição. Um arquivo de uma hora ocupa aproximadamente 115 MB. O leitor em blocos reconhece o WAV mono PCM de 16 kHz gerado pelo Recall, inclusive sem WebCodecs. O arquivo baixado não é criptografado. O texto continua limitado a 100 mil caracteres por conversa. A captura ao vivo oferece TXT completo acima desse limite. A reprodução e a fila dependem dos recursos do dispositivo.

Na revisão temporária, salvar na conta exige autorização explícita e envia o título e texto revisados. A tela aguarda a confirmação do Firebase e preserva a edição em caso de erro. Sem essa ação, não cria rascunho nem cópia de áudio para revisão. O TXT está disponível inclusive ao visitante. A versão não recupera gravações ausentes nem revisões descartadas.

O corte entre blocos prioriza pausas sustentadas. A revisão permite avançar entre alertas de baixa confiança. Os tempos finais além do áudio são limitados sem perder os alertas anteriores. O Whisper Small ainda cometeu erros com ruído sintético. Não há medida de precisão em consultas reais.

Passaram o build de produção, 29 testes Node, 18 testes de navegador da PWA, captura e editor, um teste adicional de reimportação de WAV e cinco testes com o emulador de Auth e Hidane. Os testes usaram dados fictícios. Em Chromium, uma simulação acelerada de 3.600 segundos manteve a captura durante falha injetada no reconhecedor. O WAV incluiu a primeira e a última amostras, a reprodução durou uma hora e os 300 blocos chegaram à revisão em ordem. A reimportação recuperou as 57.600.000 amostras em 150 blocos. A integração real do Whisper Small foi testada com fala sintética curta em português. A simulação de uma hora usou reconhecedor simulado. O teste de conta cobriu erro offline, download, nova tentativa e reabertura após recarregar. O simulador não validou regras oficiais do Firestore. Sem publicação em produção.

## Confirmação de gravação e reconhecimento de voz no app web

Após a confirmação da gravação pelo Firebase, o Recall abre Conversas sem filtros e permite reabrir a versão salva. Se a lista demorar, o recibo oferece atualização e download do TXT. Falhas de gravação preservam a edição. A opção “Procurar originais neste navegador” consulta, sob demanda, os originais locais desta conta que não constam na lista carregada. Um original pode preceder edições ou corresponder a um documento excluído em outro dispositivo. A recuperação abre uma cópia e não a publica automaticamente. Não há garantia de recuperação se o original nunca foi gravado ou se os dados do navegador foram removidos.

O Whisper Small e o Tiny passam o áudio pelo Silero VAD 6.2 local antes do reconhecimento. O detector agrupa falas próximas, descarta blocos sem voz e preserva a posição dos trechos no áudio. Há um filtro de graves no microfone e um aviso [Revisar áudio] para repetições anormais, excesso de palavras ou baixa confiança do Small. A transcrição exige revisão humana. O modelo Silero distribuído com sua licença MIT foi conferido com o hash definido em scripts/prepare-whisper.py.

Passaram o build web, 27 testes Node, 18 testes de navegador (incluindo voz sintética em português, silêncio e ruído de 60 Hz com Small) e três de conta com Auth Emulator e Hidane 0.7.0 (reabertura após recarregar, sincronização entre sessões, paginação e áudio opcional). Passou também o teste de captura compartilhada com fala sintética, microfone silencioso e revisão no navegador. O simulador não verifica regras oficiais do Firestore. Não houve consulta à conta real, recuperação de dados pessoais nem publicação. O modelo Tiny não foi executado de ponta a ponta.

## Transcrição no navegador e pacote para Mistral Apps

O Recall web oferece o Voxtral Mini 4B Realtime da Mistral, com processamento local em WebGPU e download de vários GB no primeiro uso. A escolha inicial considera a disponibilidade do adaptador. O modelo recebe blocos de áudio mono a 16 kHz, reconhece o idioma e mantém a referência de início de cada bloco. Erros deixam a escolha de outro modelo com a pessoa. Sem WebGPU, o Recall oferece o Whisper Small com download validado de 190 MB ou arquivo local. Tiny continua disponível por escolha explícita. O instalador nativo e a extensão não mudaram nesta etapa.

A compilação web, a verificação de tipos, 24 testes Node, 13 testes de PWA, 3 testes de captura web e 5 testes com autenticação emulada passaram. Os testes do Voxtral cobrem o processamento de áudio sintético com o extrator real, a detecção de compatibilidade simulada e a interrupção sem troca de modelo. A rede do ambiente bloqueou o Hugging Face e a máquina não tem GPU WebGPU habilitada. A execução completa do Voxtral, o tempo de resposta e a precisão em português aguardam validação. O Whisper Small reconheceu a amostra sintética em português na captura compartilhada, revisão temporária, lote e leitura do cache.

O [pacote para Mistral Apps](deploy/mistral/README.md) usa o build do PWA e os cabeçalhos do Firebase. A CLI 0.26.0 reconheceu o módulo web, e o servidor em modo de desenvolvimento sem gateway respondeu em /app na porta 5173. O ZIP extraído passou em install-all e check. O ambiente bloqueou os serviços de login e API da Mistral e não ofereceu armazenamento seguro de credenciais para a CLI. Nenhuma chave da Mistral foi usada. O deploy e a confirmação de preço da hospedagem permanecem pendentes.

## Ícone do Recall e tela de transcrição

O ícone preto com balão e onda laranja aparece na aba do navegador, na instalação web, na extensão Chrome e no executável Windows. O manifesto mantém o mesmo identificador da instalação web.

A tela de transcrição reúne Som do PC, Microfone e Arquivo em um único seletor. Idioma, entrada, teste de microfone e modelo Whisper ficam em **Configurações de áudio**. A revisão temporária, a autorização e o aviso de armazenamento permanecem visíveis.

Os builds web e desktop, a extensão, os 22 testes Node e os 15 testes de PWA e captura passaram. O Chromium confirmou a disposição em 360, 880 e 1120 pixels nos temas claro e escuro, incluindo seleção de fonte, navegação por teclado e autorização antes da captura. Os testes de revisão temporária e lote com Whisper passaram. O teste de som compartilhado passou na repetição, após uma diferença no reconhecimento de “áudio” na primeira execução.

O instalador NSIS x64 foi gerado sem assinatura e extraído para conferir o ícone no executável, o ícone da extensão e o modelo Whisper. A execução em Windows ainda precisa de confirmação. O ZIP web foi montado com o manifesto e as novas imagens. A publicação no Firebase segue pendente.

## Vídeo da landing e do aplicativo com a voz da ElevenLabs

[Baixar o MP4](entrega/Recall-Premium-ElevenLabs.mp4) · 56,27 s · 1440 × 900 · 30 quadros por segundo

Gravação do código da revisão `3fc1cd6` em Chromium com autenticação emulada e exemplos fictícios. A voz Cajó da ElevenLabs começa em 00:08 e o som de abertura do aplicativo em 00:30,67. O vídeo usa a gravação de 8,8 segundos incluída na landing.

Conferimos os destaques das três frases e as telas do aplicativo. A decodificação integral passou sem erros. A comparação do áudio AAC com as duas fontes confirmou os tempos de reprodução observados no navegador. A gravação não testa autenticação em produção nem captura com microfone físico. O site e o pacote web não foram alterados nesta etapa.

## 13/12/2026 · Voz do exemplo da landing

O exemplo fictício **Primeiro episódio**, em `/#recursos`, usa a gravação de 8,8 segundos da voz Cajó da ElevenLabs. O MP3 está incluído no site e no cache do PWA. A reprodução começa por ação do visitante. O gravador do aplicativo continua usando o Whisper local. O vídeo de apresentação permanece igual.

As três falas começam nos pontos de reprodução 0, 2,80 e 5,76 segundos. Os dois últimos ficam nas pausas medidas do arquivo, antes da primeira sílaba de cada frase. A transcrição, o resumo, o mapa e o PDF usam a mesma referência. As três frases recebem destaque durante a reprodução. Ao final, o destaque desaparece.

A compilação de produção, os 22 testes Node e os 15 testes web passaram. No ZIP extraído, dois testes do Playwright passaram novamente, incluindo a navegação pelos trechos, o PDF e a reprodução offline após o primeiro acesso. O arquivo recebido, o MP3 do pacote e a cópia lida offline no Chromium têm o mesmo SHA-256, `f4b7a9bee7f5d1735dcdf2ec794161205669a8e09a8dd2243afae70d2546a83e`. O comando de publicação não foi executado no Windows. O Firebase permanece sem atualização nesta etapa.

## 13/12/2026 · Candidata Premium

[Auditoria e progresso por fase](RECALL_PREMIUM_UPDATE_STATUS.md) · [Testes, medições e bloqueios](entrega/premium/README.md) · [Vídeo](entrega/Recall-Premium.mp4)

A versão de desenvolvimento inclui a revisão local, a consulta com citações, o estúdio de documentos e mapas persistentes no navegador. A sincronização continua limitada aos dados do esquema existente. A homologação remota e o instalador Windows seguem pendentes. Os registros seguintes são históricos.

## 13/12/2026 · Abertura da fita ao rolar

Na página pública, o cabeçalho e a primeira tela ficam fixos enquanto a fita se divide ao meio. Depois da abertura, a frase permanece visível por mais um trecho da rolagem antes de a próxima seção entrar. Ao voltar para o topo, o movimento se inverte. Quem prefere movimento reduzido pode rolar diretamente. Veja o [vídeo da interação](entrega/Recall-Fita.mp4).

Passaram a checagem TypeScript, a compilação web, 16 testes unitários e 15 testes de PWA e captura. Em 13 tamanhos de janela do Chromium no Linux, de 320 a 1920 px de largura, a posição da primeira tela permaneceu estável durante a abertura. Em oito larguras, o axe não apontou violações nas regras selecionadas. Não houve teste em aparelhos físicos, Safari ou publicação no Firebase nesta etapa.

## 12/12/2026 · Página pública e acesso direto ao aplicativo

A página pública em `/` abre sem vinheta. A onda revela uma fala do exemplo ao rolar. O aplicativo em `/app` mantém preferências, login e sessão. O manifesto preserva o identificador anterior. Veja o [vídeo](entrega/Recall-Landing.mp4), a [comparação e os testes](entrega/DESIGN.md) e os [arquivos](entrega/arquivos-alterados.txt).

Passaram typecheck, build:auth, build:desktop, 16 testes unitários, 12 de PWA e captura e 3 de conta em ambiente de teste. A suíte desktop passou em 13 cenários com cofre de teste vazio após uma execução com cofre já inicializado. No teste opcional executado à parte, o Chromium local não iniciou o service worker da extensão no prazo. A extensão não integra o ZIP web. Não houve teste de login em produção, instalação física ou publicação no Firebase.

## 12/12/2026 · Cloud Connect e perfis no rodapé

O crédito da Cloud Connect leva diretamente a https://cloudconnectweb.com.br/ sem o redirecionamento do Instagram. Os links com ícones levam ao Instagram @cloudconnectweb e ao GitHub de Pedro Wenz. Eles abrem em outra aba, sem enviar o endereço da página de origem.

O build web, 16 testes unitários e 10 testes de PWA e captura passaram. A verificação do rodapé com axe em nove larguras de 320 a 1440 px nos temas claro e escuro não detectou violações nem conteúdo fora da tela. Os testes conferem os três endereços e o texto do Instagram. O proxy do ambiente bloqueou a consulta ao domínio da Cloud Connect com erro 403, por isso a disponibilidade externa não foi confirmada. A atualização do Firebase Hosting depende da publicação do ZIP.

## 12/12/2026 · Cadastro e autoria na página pública

A página inicial destaca **Criar conta** e **Ver exemplo**. O exemplo usa conteúdo fictício e abre sem autenticar. O rodapé identifica Pedro Wenz e leva ao seu perfil público no GitHub. A página deixou de oferecer o teste sem conta, mas a tela de login mantém **Continuar como visitante**.

O build web passou, assim como 16 testes unitários, 10 testes de PWA e captura e 2 de entrada com emuladores. A conferência em 320, 375 e 1440 px não identificou rolagem lateral nem violações nas regras verificadas pelo axe. O ZIP contém a atualização do Hosting. A publicação no Firebase ainda depende de uma conta autorizada.

## 12/12/2026 · Landing direta e pacote para atualização

A página pública abre sem a tela de abertura. A abertura animada fica no acesso à área de trabalho, na tela de entrada e no PWA instalado conforme as preferências. A demonstração interativa agora inclui mapa mental com acesso à fala de origem. A seção de privacidade distingue transcrição local de texto sincronizado pela conta.

O build web e os 10 testes de PWA e captura passaram. A landing foi conferida em 320, 375 e 1440 px, sem rolagem lateral ou violações detectadas pelo axe na verificação. O ZIP contém o build e um comando de publicação exclusiva do Hosting para Windows. A publicação depende de autenticação com uma conta que tenha acesso ao projeto.

## 12/12/2026 · Entrada do site e simplificação do aplicativo

Candidata para avaliação. A página pública inclui entrada sem conta, login, cadastro, exemplos interativos e PDF. O aplicativo instalado mantém o acesso direto. Os filtros ficam na lista completa, o início mostra até três conversas e a agenda só ocupa espaço quando há reunião ou prazo. A abertura usa uma onda tridimensional de blocos metálicos desenhada em Canvas. O ponteiro altera a perspectiva e a preferência de movimento reduzido mantém a cena estática. A seção de exemplo foi inspirada visualmente na prévia de Quantum Lucid e usa transcrições fictícias. A composição e os componentes foram criados no projeto.

O TypeScript e os builds web, desktop e extensão passaram. Foram aprovados 16 testes de unidade, 10 de PWA e captura, 16 de conta e estúdio, além de 3 com Auth Emulator e Hidane. A janela real do Google não foi testada. O banco alternativo não verifica as regras oficiais. Com dados fictícios, os dez estados avaliados pelo axe em 375 e 1440 px não apresentaram violações automáticas nem excesso de largura. Sem publicação em produção.

## 12/12/2026 · Branch recall-transcricao-inteligente

Candidata para avaliação, derivada de 4ee5672. Os registros abaixo desta seção descrevem versões anteriores. A abertura web agora dura 1,15 segundo. A tela inicial apresenta a onda separada de Iniciar gravação, e a biblioteca preserva o acesso à revisão sem histórico. Novos testes cobrem mídia local, relatórios, conexões, restauração, player e navegação.

Veja [evidências e limites](entrega/README.md), [arquitetura](docs/architecture/ARCHITECTURE.md) e [privacidade](PRIVACY.md). Sem publicação no Firebase, troca de regras, cobrança ou novo instalador. Faltam validação das regras oficiais, provedores reais, IA configurada e paridade com o desktop.

## Abertura do Recall no site e no PWA

Na raiz do site, a abertura de 2,7 segundos antecede o login e usa a gravação original do Windows. A animação combina o símbolo de cinco barras com uma órbita em cobre. A opção de som vem ligada em novos perfis. O navegador pode exigir um toque em **Entrar com som**. As preferências existentes continuam válidas. Sessões autenticadas e aparelhos em modo de movimento reduzido pulam a abertura.

O build de produção e os oito testes de PWA passaram no Chromium. O teste de bloqueio simulado confirmou o fim da reprodução após um toque. Com reprodução automática permitida, o áudio tocou por 0,9 segundo. A abertura foi conferida em 1152 × 648 e 390 × 844. A publicação em produção depende de uma sessão autorizada do Firebase.

## Paletas do site e do PWA

Em **Animações → Cor**, escolha laranja, preto e branco, azul, verde, violeta ou rosa. A escolha é local ao navegador e se aplica à abertura, ao login, à interface, às animações e à exportação PNG do mapa mental. Restaurar o padrão recupera o laranja. O tema claro ou escuro continua independente.

A compilação de produção, nove testes de PWA e nove testes unitários passaram. A verificação incluiu persistência após recarregar, restauração, prévia em 320 px e inspeção das telas no Chromium. O pacote para Hosting foi conferido com o build de produção. A publicação no Firebase depende de sessão autorizada.

## Visão geral

O Recall AI tem um fluxo utilizável de criação, importação, edição, consulta e reabertura de conversas. A interface em português usa React, TypeScript, Vite e React Flow. O núcleo Rust atende tanto a interface de desenvolvimento quanto a aplicação Tauri 2. O armazenamento usa SQLCipher com sete migrações.

## Entrada, animações e ferramentas de trabalho no PWA

A [auditoria do site](docs/AUDITORIA_RECALL_WEB.md) documenta as referências, o fluxo de demonstração sem conta, os limites e as verificações comerciais pendentes. A tela de entrada e a inicial têm estilos de animação independentes e não exibem controle de pausa. Os efeitos decorativos entram em repouso após alguns segundos sem interação. As ondas da captura seguem o medidor. A aba Animações oferece prévia, velocidade, transições e som opcional.

Tarefas com responsável e prazo são gravadas junto com a conversa em uma seção Markdown legível no cliente antigo. A aba Tarefas mostra pendências das conversas carregadas. A exportação de prazos gera um ICS. As abas Estudar e Documentos oferecem cartões de revisão e modelos locais. A busca destaca a correspondência e abre o trecho.

Passaram 9 testes unitários e 15 de navegador, incluindo captura com Whisper Small e fontes simuladas, atualização do PWA com formulário em edição, navegação em tela estreita, persistência de preferências, busca, agenda e revisão. Os dois testes opcionais de janela Google e sincronização entre contas Firestore ficaram fora da execução. A inspeção em Chromium usou larguras de 320 a 1440 px e dados fictícios. A impressão em PDF foi conferida por extração de texto. Compilaram a interface web, a interface desktop e a extensão. Não houve nova compilação do instalador Windows. A publicação do Hosting requer acesso ao projeto Firebase.

## Leitura de conversas no site e no PWA

A barra lateral recolhível abre **Resumo**, **Mapa mental** e **Linha do tempo**. No celular, use o menu ou as abas da própria conversa. As ondas respondem ao ponteiro na tela inicial e ao nível do áudio durante a captura. A animação aceita pausa e respeita a preferência de movimento reduzido.

O resumo seleciona até cinco frases por recorrência de termos, diversidade e indicações de ação. O filtro de decisões e tarefas usa palavras-chave em português e pode errar. O mapa automático liga o título a até seis trechos, com exportação PNG. O editor de mapas do Windows continua separado. A linha do tempo usa a ordem da transcrição e mostra horários disponíveis, inclusive nas novas importações de SRT, VTT e JSON. Selecionar o texto de um trecho destaca a passagem original. O cálculo local usa somente a conversa aberta, sem solicitar serviços de IA ou criar coleções no Firestore.

Passaram 7 testes TypeScript e 12 de navegador com dados fictícios, incluindo Whisper Small com fontes simuladas, exportação, navegação até a frase original e importação VTT. As verificações de janela Google e do Firestore entre contas ficaram fora desta execução. As compilações web, interface desktop e extensão passaram. A inspeção no Chromium cobriu larguras de 320 a 1440 px. O pacote para Hosting foi comparado arquivo por arquivo com o build de produção. A publicação depende de uma sessão Firebase autorizada.

## SaaS individual e PWA

A versão web recebeu instalação opcional, cache público versionado para abertura offline, atualização controlada, perfil por conta e migração explícita das transcrições do cofre. A validação local aprovou o build, quatro testes de PWA e dois de autenticação com o emulador. O parser e o lint oficial passaram nas regras. Os testes comportamentais do Firestore, o popup real do Google e a instalação pelo sistema operacional dependem de um ambiente com acesso e política de instalação apropriados. [Relatório técnico e procedimento de homologação](docs/SAAS_PWA.md)

## Cofre e conta na interface clássica · 0.5.11

A entrada pelo navegador abre o cofre vinculado à identidade Firebase e mostra as conversas da conta na página inicial do aplicativo. Cada conversa online pode ser editada no Firestore ou copiada para o cofre para uso com as ferramentas locais. Sair da conta fecha o cofre e descarta o token. Uma falha de leitura do Firestore deixa as ferramentas locais disponíveis.

O teste de interface simulou o retorno dos provedores, editou uma conversa online, abriu a cópia no editor local e verificou a criação local e a recuperação da lista após uma recusa de leitura. Passaram 13 testes de navegador, 7 testes TypeScript e 16 testes Rust. A suíte pulou o caso opcional da extensão e dois testes Rust que requerem o Whisper ao lado do executável de teste. Os builds desktop e web, Clippy e a formatação passaram. O instalador x64 foi extraído, os modelos Whisper foram conferidos e o arquivo recuperado por download em partes apresentou o mesmo SHA-256 do instalador. O pacote de teste foi produzido sem assinatura. A execução nativa e a autorização do Firestore com conta real aguardam confirmação no Windows.

## Conversas da conta no aplicativo · 0.5.10

A entrada online usa a página de autenticação no navegador e entrega a confirmação pelo retorno local do Firebase. O Recall solicita o foco da janela ao Windows e abre **Suas conversas** com a conta verificada. A interface permite abrir, pesquisar, importar, criar e editar as transcrições da conta no Firestore. O token fica na memória do núcleo e o usuário pode entrar novamente quando a sessão expirar. O usuário pode abrir o cofre pela opção **Acessar dados deste dispositivo**.

Os builds desktop e web, os sete testes TypeScript e os 16 testes do núcleo Rust passaram. O Clippy e a verificação cruzada para Windows x64 passaram. A suíte de navegador aprovou 13 testes e pulou o teste opcional da extensão. O teste de entrada simulou a confirmação do Firebase, abriu uma conversa fictícia e verificou a edição e a saída da conta. O instalador NSIS para Windows x64 foi compilado em Linux e extraído para conferir o executável, a extensão e os modelos do Whisper por SHA-256. A assinatura do instalador, a execução em Windows e a entrada com uma conta real seguem pendentes.

## Abertura do navegador no Windows · 0.5.9

Os links de entrada agora passam pelo `ShellExecuteW` para abrir no navegador padrão. A versão 0.5.8 chamava diretamente o Explorador de Arquivos, que podia abrir a pasta Documentos ao receber o link. O Recall exibe um aviso se o Windows retornar um erro ao abrir o link.

O executável compilou para Windows x64. O teste de interface verificou os destinos selecionados, e o GitHub instalou a versão empacotada e validou o Whisper no Windows. A abertura do navegador no computador do usuário ainda precisa ser confirmada. [Instalador](https://github.com/pedrowenz-a17y/Recall/releases/tag/v0.5.9) · [Validação no Windows](https://github.com/pedrowenz-a17y/Recall/actions/runs/48614208496)

## Entrada online · 0.5.8

Os botões Google, Apple e e-mail abrem a tela correspondente do Recall no navegador. Cadastro e recuperação de senha seguem pelo mesmo caminho. O acesso ao cofre local fica na opção **Acessar dados deste dispositivo**. Uma chave local ausente ou ilegível não oculta a entrada online.

O teste de interface verificou as chamadas do instalador para cada método e confirmou que o fluxo online não abre o formulário do cofre. A entrada fim a fim com contas reais aguarda a publicação e a habilitação dos provedores no Firebase. [Configuração do Firebase](docs/FIREBASE_AUTH.md)

O instalador 0.5.8 passou pela instalação e pelo teste de transcrição no Windows. A publicação do login parou na verificação da identidade de publicação do Firebase. [Instalador](https://github.com/pedrowenz-a17y/Recall/releases/tag/v0.5.8) · [Teste no Windows](https://github.com/pedrowenz-a17y/Recall/actions/runs/48211873379) · [Publicação do login](https://github.com/pedrowenz-a17y/Recall/actions/runs/48211848936)

## IA na nuvem e instalador único · 0.5.7

O painel web pode resumir a transcrição aberta e responder a perguntas pelo Firebase AI Logic. O pedido requer uma conta verificada na interface e envia o texto ao provedor quando o usuário aciona um dos botões. O App Check usa tokens de uso limitado na integração. O desktop abre o Recall web a partir das abas Assistente e Resumo. A extensão e o Whisper são instalados pelo mesmo arquivo NSIS.

Os builds web e desktop passaram. A suíte de navegador executou 13 testes e pulou o caso opcional de extensão real. Em Chromium, uma conta fictícia verificada no emulador enviou resumo e pergunta a uma resposta simulada do Gemini. O teste verificou o token da conta, o cabeçalho de App Check e o envio apenas da transcrição aberta. O pacote NSIS Windows x64 gerado na nuvem contém o executável, a extensão, o Whisper e o modelo de detecção de voz. A inicialização do AI Logic e a publicação de Hosting e Firestore foram bloqueadas porque a CLI precisa de acesso ao projeto `recall-806ea`. [Configuração e publicação](docs/FIREBASE_AUTH.md) A dependência gRPC usada pelo SDK no Node foi atualizada para a versão corrigida. A auditoria de dependências de produção passou com zero alertas.

A instalação e a transcrição fictícia passaram no runner Windows. A versão pública no GitHub inclui um único instalador. A tentativa de publicação pelo GitHub parou na confirmação da identidade do projeto Firebase. [Instalador](https://github.com/pedrowenz-a17y/Recall/releases/tag/v0.5.7) · [Validação no Windows](https://github.com/pedrowenz-a17y/Recall/actions/runs/48143488420) · [Tentativa de publicação](https://github.com/pedrowenz-a17y/Recall/actions/runs/48143767947)

## Versão web do Recall

A raiz do site Firebase agora contém o login centralizado e o espaço de conversas. O login web usa Firebase Authentication e o Firestore guarda textos no caminho da conta verificada. Cadastro, recuperação e logout estão disponíveis na interface. O acesso anônimo mantém uma sessão temporária. A abertura completa dura 6,5 s e o movimento reduzido do sistema continua disponível. O desktop oferece a opção web na entrada e mantém o acesso ao cofre nas opções do dispositivo.

Os builds web e desktop e os testes unitários de JavaScript passaram. O Chromium confirmou o formulário centralizado em desktop e celular, a abertura, os fluxos de e-mail e visitante no emulador de Authentication e a criação por importação, edição, busca e exclusão de texto na sessão de visitante. Os provedores sociais e a sincronização em produção ainda precisam de validação. A CLI não tem acesso autenticado ao projeto e a rede do ambiente bloqueou o download do emulador do Firestore. [Publicação e escopo](docs/FIREBASE_AUTH.md)

## Entrada e recuperação · 0.5.6

No Windows, a proteção DPAPI vincula a chave do cofre ao usuário do sistema. Um cofre existente pede sua senha atual na primeira vinculação. Nos acessos seguintes, o Recall autentica a conta Firebase vinculada e libera o cofre naquele Windows. O backup portátil usa uma senha própria escolhida no momento da exportação.

O login minimalista apresenta Google, Apple, e-mail e sessão anônima temporária, além de cadastro e recuperação por e-mail. A engrenagem abre Configurações e o formulário entra em sequência e linhas prateadas percorrem o fundo em um ciclo local de oito segundos. A preferência de movimento reduzido desativa esses efeitos. O desktop oferece acesso anônimo no lugar da demonstração. A sessão anônima usa um cofre vazio em memória. O Hosting precisa receber o build desta versão para os novos métodos. O pacote Windows e os testes da tela foram validados no GitHub. [Verificação](https://github.com/pedrowenz-a17y/Recall/actions/runs/48131213107)

## Firebase Authentication · 0.5.5

A entrada opcional abre o navegador do sistema. O Firebase Hosting serve a página de autenticação para Google, Apple, cadastro e entrada por e-mail. O navegador devolve a confirmação por um callback de uso único em loopback. O núcleo confirma o token no Identity Toolkit e vincula o cofre local ao ID da conta e do projeto. O Firebase não recebe a senha do cofre nem os dados armazenados nele.

O instalador passou na validação para Windows x64. Os testes locais verificaram o callback, a rejeição de outras origens e caminhos, e a exigência da conta vinculada e da senha do cofre. Ainda falta configurar e implantar um projeto Firebase do Recall para verificar o login com os provedores reais. [Configuração](docs/FIREBASE_AUTH.md) · [Validação no Windows](https://github.com/pedrowenz-a17y/Recall/actions/runs/48093654000)

## Conta local e abertura · 0.5.4

O desktop abre na tela de entrada. O cadastro guarda o e-mail no banco SQLCipher e usa a senha do cofre para acessar as conversas. A conta funciona neste dispositivo. Cofres antigos aceitam a senha anterior e podem vincular um e-mail ao entrar com a senha correta. Sair da conta fecha a sessão do cofre e volta para a tela de entrada.

A abertura completa dura 3,6 segundos. O modo médio dura 2 segundos. O cursor padrão volta ao painel nos dois temas. O login com Google e Apple depende de um serviço de identidade com aplicativos e redirecionamentos registrados.

O teste de navegador verificou cadastro, logout, rejeição de credenciais incorretas e reabertura de uma conversa. Com um cofre fictício criado sem e-mail, a API confirmou acesso com a senha original, associação do e-mail e exigência dele após essa associação. O instalador passou na validação do Windows x64. [Verificação no GitHub](https://github.com/pedrowenz-a17y/Recall/actions/runs/48090650020)

## Preferências de movimento · 0.5.3

A abertura completa dura 2,1 segundos e usa um toque de duas notas sintetizadas localmente. No Windows o som usa a API de reprodução do sistema. Na demonstração web a reprodução automática depende do navegador. Os quatro modos ficam em Configurações → Geral. As escolhas são guardadas no dispositivo. O modo médio encurta a abertura e dispensa a esfera. A opção de movimento reduzido do sistema tem prioridade.

O teste no Chromium confirmou a persistência das escolhas e a saída da esfera ao abrir Configurações. A captura do painel confirmou o círculo claro no tema escuro e escuro no tema claro. O instalador e a interface passaram na validação do Windows x64. [Verificação](https://github.com/pedrowenz-a17y/Recall/actions/runs/47973802545)

## Interface e movimento · 0.5.2

O desktop e a demonstração compartilham a abertura de 1,22 s e a nova capa. O movimento usa CSS. A abertura deixa os controles receberem o primeiro clique e se encerra ao tocar na tela ou usar o teclado. A política de movimento reduzido também desativa as transições de cartões, painéis e diálogos. A imagem WebP de 115 KiB e as fontes são distribuídas com o app.

A inspeção no Chromium cobriu as larguras de 320, 390, 1.366 e 1.440 px, nos temas claro e escuro, sem rolagem horizontal na página inicial. O teste da abertura verificou o primeiro clique em Configurações, a chegada do foco de teclado e a entrada direta com movimento reduzido.

O runner Windows x64 instalou o pacote e validou a abertura no Chromium, a revisão de texto, a transcrição com o Whisper instalado e o pareamento da extensão. A pré-release inclui o instalador, uma captura da tela inicial e um vídeo da abertura. [Teste no Windows](https://github.com/pedrowenz-a17y/Recall/actions/runs/47971141246) · [Arquivos da versão](https://github.com/pedrowenz-a17y/Recall/releases/tag/v0.5.2)

## Captação e reconhecimento de voz · 0.5.1

O AudioWorklet entrega o microfone e a aba em canais separados, com o mesmo relógio. Cada fonte usa blocos de até 12 segundos, mede a energia em janelas de 20 ms, prefere pausas ou quedas de volume e preserva as amostras após o corte. O ganho por trecho é limitado a 6×. O Silero VAD 6.2 verifica se há voz antes da decodificação e encaminha o bloco inteiro ao Whisper quando encontra fala. Se o detector falhar, o Recall tenta transcrever o bloco com o Whisper.

**Comparação com a 0.5.0.** Usamos os áudios públicos 1 a 12 de um locutor brasileiro, reunidos em seis pares consecutivos. Simulamos duas fontes a 16 kHz, com a primeira a 18% de amplitude e a segunda começando 800 ms depois. Com o mesmo Whisper Small Q5_1 e idioma pt, a mistura da versão anterior recuperou 38 das 91 palavras de referência. As fontes separadas recuperaram 85. Contamos as ocorrências em comum em cada par, após normalizar caixa e pontuação, sem exigir ordem entre falas simultâneas. Houve cinco palavras excedentes na mistura e três nas fontes separadas. Com cada fala isolada, a distância de edição total foi de sete palavras nas duas versões. O detector aceitou os 12 trechos e rejeitou três blocos sintéticos de quatro segundos (silêncio, ruído branco e zumbido de 60 Hz). A amostra avalia uma sobreposição simulada. A precisão em consultas reais continua por medir. [Corpus e referências em português](https://github.com/Edresson/TTS-Portuguese-Corpus/tree/6492e5a6b2d55db4060c7c36beb232e90c6d712b)

O teste do Chromium verificou que os sinais de 440 Hz e 660 Hz foram enviados em requisições diferentes e que salvar a revisão conservou as duas origens e os horários. O teste do buffer verificou uma resposta curta e baixa depois de um silêncio e a continuidade das amostras ao dividir um trecho.

### Revisão ortográfica em português brasileiro

Em **Transcrição → Editar trecho → Revisar grafia**, o Hunspell 1.7.3 consulta o dicionário VERO do português brasileiro dentro de um worker local. O dicionário carrega ao solicitar a revisão. Cada alternativa se refere a uma ocorrência no texto e só persiste após salvar o trecho. O teste com o dicionário distribuído cobriu acentos, trocas de letras, ocorrências repetidas, endereços, códigos, um nome próprio e palavras válidas. A grafia por si só não permite detectar uma palavra válida que o Whisper ouviu fora de contexto.

O teste de interface aceitou uma sugestão, cancelou a edição e conferiu o texto anterior. Depois aplicou uma correção a uma de duas ocorrências, manteve a outra e consultou o original e o texto revisado ao reabrir o cofre. O worker compilado também sugeriu “também” e “ansiedade” no Chromium sob a política de conteúdo da aplicação.

No Windows x64, o instalador da 0.5.1 concluiu a instalação e o núcleo transcreveu voz sintética com os recursos instalados. O Chromium carregou a interface de produção e verificou a edição com o dicionário, a reabertura do cofre, o pareamento da extensão e a captação de duas fontes de teste. O GitHub publicou o instalador, a extensão e os hashes SHA-256. [Verificação no Windows](https://github.com/pedrowenz-a17y/Recall/actions/runs/47967463598) · [Pré-release 0.5.1](https://github.com/pedrowenz-a17y/Recall/releases/tag/v0.5.1)

O VERO contém vocabulário e regras de flexão com licença de redistribuição. A API de sinônimos indicada consulta um serviço externo. O dicionário de Cândido de Figueiredo é uma edição de 1913. As listas da USP ficaram como referência. O Recall analisa os trechos localmente. [Dicionário distribuído](https://www.npmjs.com/package/dictionary-pt/v/4.0.0) · [API indicada](https://github.com/atrikx/api-dicionario-ptbr) · [Edição de 1913](https://www.gutenberg.org/ebooks/31552) · [Listas da USP](https://users.ime.usp.br/~pf/dicios/)

## Conexão da extensão e interface monocromática · 0.5.0

O app gera um código de oito dígitos por dois minutos. A extensão o troca uma única vez pela credencial da sessão. A ponte verifica host e origem, limita cada convite a cinco tentativas e invalida o convite ao bloquear o cofre ou revogar a conexão. O teste do núcleo cobriu expiração, limite de tentativas, reuso e bloqueio. O teste da interface confirmou o indicador de conexão e a desconexão. O painel de conexão em 390 px e a página inicial em 1.366 px foram inspecionados.

O runner Windows instalou o pacote, executou o Whisper e carregou a extensão no Chromium. A extensão validou o PIN, iniciou a captura autorizada em uma página fictícia do Meet e persistiu a legenda no cofre local. [Teste do instalador e do pareamento](https://github.com/pedrowenz-a17y/Recall/actions/runs/47890647225)

## Clientes particulares · 0.4.1

O cadastro usa o código da sessão para associar atendimentos anteriores. O nome ou apelido e os contatos opcionais ficam no cofre. O teste do núcleo confirmou o cadastro antes da primeira sessão, a preservação do histórico, a recusa de códigos duplicados e a proteção contra edições desatualizadas.

## Acompanhamento das sessões · 0.4.0

O cofre associa as conversas a um código opcional de paciente. A aba Encerramento reúne marcas, anotações e pendências que podem ser reabertas em outra sessão do mesmo paciente. O glossário pessoal sugere grafias no texto revisado e registra a confirmação no histórico do trecho.

Os testes do núcleo verificaram o isolamento entre pacientes, marcas em blocos de fala e em silêncio, reenvio do mesmo rascunho e restauração de um backup da versão anterior. No teste de áudio do Chromium, uma marca feita com resposta do Whisper atrasada abriu o segundo bloco de fala. A captura foi exercitada com sinais sintéticos e resposta de texto simulada. O painel foi inspecionado a 1.366 e 390 pixels. A validação de ponta a ponta em chamadas reais do Meet e do Click Life segue pendente.

O instalador 0.4.0 foi exercitado em Windows x64 com a extensão empacotada e o modelo Small Q5_1. O runner confirmou os testes de sessão, a migração de backup e a transcrição de voz sintética pelo Whisper instalado. [Verificação no Windows](https://github.com/pedrowenz-a17y/Recall/actions/runs/47721185852)

## Revisão assistida e leitura · 0.3.1

A biblioteca inclui a skill Revisão de transcrição. O assistente pode usar um trecho escolhido pelo identificador dentro da conversa aberta. Um teste com o protocolo do Ollama simulado confirmou a referência e a recusa de um trecho inexistente. A qualidade das sugestões depende do modelo instalado. A tela inicial foi inspecionada em 1366 px e conferida em 390 px.

## Qualidade da transcrição em português · 0.3.0

Em 20 gravações públicas de um locutor brasileiro (148 palavras de referência), o Tiny teve 25 erros de palavra e o Small Q5_1 teve 11. Contamos substituições, omissões e inserções após converter para minúsculas e remover pontuação, preservando acentos. Usamos os áudios originais 1 a 20 de `audio/Esperado` e as referências publicadas pelo projeto, na ordem da página. Cada clipe foi convertido para PCM mono a 16 kHz e transcrito com whisper.cpp 1.9.2 e idioma pt. A amostra avalia fala lida por um locutor. A precisão com vozes sobrepostas e microfones de chamadas ainda precisa de validação. [TTS-Portuguese Corpus, Casanova e colaboradores](https://github.com/Edresson/TTS-Portuguese-Corpus/tree/6492e5a6b2d55db4060c7c36beb232e90c6d712b)

O modelo Small exige mais processamento. O teste de voz sintética também verifica “teste de áudio” e “três horas da tarde”. A extensão procura uma pausa a partir de oito segundos e limita cada bloco a doze segundos.

## Correção 0.2.2

O painel de captura usa AudioWorklet. No Chromium, um teste com a API antiga desabilitada confirmou os sinais de 440 Hz e 660 Hz das duas fontes no mesmo bloco PCM de 12 segundos. A pausa enviou o bloco parcial e o texto revisado chegou à operação de salvamento simulada.

## Correção 0.2.1

O Whisper 1.9.2 abre o dispositivo CON no Windows com a opção de exportar texto para “-”. O Recall agora coleta os segmentos pelo stdout do processo. O teste de regressão usa fala sintética em português e exige palavras reconhecidas pela mesma função usada pela extensão. O fluxo local de transcrição, revisão e salvamento passou com o motor real.

## Funcionalidades

| Recurso | Estado | Evidência ou limitação |
| --- | --- | --- |
| Cofre local, migrações, bloqueio manual e demonstração | Implementado e testado | Senha incorreta recusada, reabertura por novo processo, banco sem texto de teste legível, isolamento da demonstração. Um cofre criado com a versão anterior do SQLCipher abriu e migrou com seus dados. |
| Histórico, pesquisa, organização e edição | Implementado e testado | Busca com FTS, revisão preservada, proteção contra edição em outra conversa, anotações e reabertura verificadas. |
| TXT, Markdown, SRT, WebVTT e JSON | Implementado e testado | Importação em texto e testes de parsing e horários. Exportação de transcrição em TXT e JSON. |
| Linha do tempo, mapas e Skills | Implementado parcialmente | Linha do tempo vinculada aos trechos, mapa editável persistente, consulta de fontes e importação declarativa de Skills. Geração de mapa por modelo real e exportações gráficas ainda precisam de validação ou implementação. |
| Captura autorizada do Google Meet | Implementado parcialmente | A ponte passou em teste com dados fictícios. O Chromium verificou o adaptador de legendas e o painel de pareamento, que orienta onde encontrar o código e aceita colagens com espaços nas extremidades. A extensão Manifest V3 foi incluída no instalador Windows. O carregamento da extensão foi bloqueado por política administrativa neste Chromium. Uma reunião real e compatibilidade com variantes de DOM ainda precisam de teste. |
| Ollama, referências, resumos e comparação | Implementado parcialmente | Requisições HTTP testadas com um servidor de teste. Em Configurações → Modelos, a interface indica o estado da conexão, orienta a instalação e permite consultar novamente pelo teclado. Busca textual e embeddings opcionais têm escopo no backend. Resumos e saídas com referências são persistidos. Geração com modelos reais, qualidade das respostas, embeddings persistentes e texto incremental permanecem pendentes. |
| Backup e restauração | Implementado e testado | Geração e download validados, senha incorreta recusada, arquivo cifrado restaurado em cofre independente. Limite interativo de 12 MB. |
| Tauri no Linux | Compilado; execução bloqueada | O binário com recursos da interface incorporados compilou. O WebKitGTK instalado no diretório de usuário exige processos auxiliares em caminhos de sistema que esta máquina não oferece. |
| Instalador Windows | Gerado e inspecionado | NSIS 0.2.0 para Windows x64, compilado em Linux com MinGW. O instalador foi extraído e os arquivos do Whisper e da extensão foram comparados aos da compilação. O modelo Tiny passou pela verificação SHA-256. Execução em Windows limpo e assinatura permanecem pendentes. |
| Transcrição de áudio local | Implementada para Windows x64 e extensão Chrome | Whisper Small Q5_1 multilíngue, painel de microfone e áudio de aba, pausa, revisão e salvamento no cofre. Inferência real exercitada no Linux com amostra pública. Captura das duas fontes testada no Chromium com mídia sintética. Chamadas em Windows com Meet e Click Life seguem pendentes de validação. |
| Importação de vídeo, documentos avançados, retenção e recuperação de senha | Pendente | Permanecem no roadmap. |

## Testes e compilação

| Comando | Resultado |
| --- | --- |
| `cargo fmt --all -- --check` | Formatação verificada. |
| `cargo clippy --all-targets --locked -- -D warnings` | Núcleo Rust e servidor de desenvolvimento verificados. |
| `cargo test --locked -p recall-core` | 13 testes aprovados, incluindo cadastro de cliente, restauração de um cofre anterior, escopo das pendências, marcas ao vivo e Skills nativas. O teste do motor Whisper requer o pacote Windows. |
| `npm test` | 6 testes aprovados, incluindo correspondências do glossário e recortes de áudio. |
| `RECALL_CHROMIUM=/usr/bin/chromium npm run check:browser` | 10 testes aprovados, incluindo cadastro, edição e abertura de atendimento pela ficha, a revisão de grafias, o histórico por paciente e a marcação com transcrição atrasada. Na execução opcional com carregamento da extensão, o navegador gerenciado bloqueou o registro do service worker. |
| `npm run build` | Interface compilada para `apps/desktop/dist`. |
| `npm run extension:build` | Extensão MV3 compilada para `apps/browser-extension/dist`. |
| `cargo build --locked -p recall-desktop --features tauri/custom-protocol` | Binário de desenvolvimento Linux x86_64 criado em `target/debug/recall-desktop`. |
| `tauri build --target x86_64-pc-windows-gnu` e `tauri bundle --target x86_64-pc-windows-gnu --bundles nsis` | Executável Windows x64 compilado e instalador NSIS extraído para verificar seu conteúdo. |
| `npm audit --audit-level=moderate` | Nenhum aviso retornado no npm. |
| `cargo audit` | Nenhuma vulnerabilidade relatada após atualizar `libsqlite3-sys` para 0.40.0. Permanece um aviso de manutenção sobre `chrono`, presente transitivamente no lockfile. |

Ambiente da execução: Debian 13 x86_64, Rust 1.100.1, Node 24.22.3 e Chromium 156. Nenhuma credencial ou conversa real foi usada.

O Whisper Tiny processou uma amostra de voz sintetizada em português. Reconheceu “teste de áudio”, mas errou várias palavras da mesma frase. A precisão para consultas continua pendente de avaliação com uma conversa fictícia de duas pessoas.

## Segurança e uso real

Os testes exercitam a rejeição de senhas incorretas, o isolamento entre conversas, a recusa de referências fora do contexto, o tratamento de instruções dentro de transcrições como dados, a idempotência de legendas e a remoção dos resultados derivados quando uma conversa é excluída. O arquivo [SECURITY.md](SECURITY.md) lista os controles e riscos residuais. Uso profissional exige validação independente e requisitos de privacidade aplicáveis.

## Continuidade

Valide a instalação e a abertura do WebView em um Windows limpo. Execute a extensão em uma reunião fictícia autorizada e a IA em um Ollama com modelo real. O [roadmap](ROADMAP.md) registra as etapas pendentes.

### Início clássico no site e no PWA
A raiz autenticada abre a capa clássica do Recall, com a arte do aplicativo, acesso rápido a texto e importação, navegação e conversas recentes. A lista completa continua em /conversas. As preferências usam o tema padrão enquanto indisponíveis. A falha de leitura de conversas continua visível e permite repetir a operação.
Validação com Chromium: build de produção, quatro testes de PWA e três de conta e navegação aprovados. O teste de navegação criou uma conversa fictícia e conferiu a lista e o retorno ao início em largura móvel. Popup Google e sincronização com Firestore não foram executados nessa rodada. O Hosting ainda servia o build anterior e a CLI do ambiente estava sem conta autorizada.

### Áudio e legendas no navegador
A tela inicial oferece Whisper Tiny multilíngue para arquivo de áudio em português, com revisão antes de salvar. O worker dedicado usa Transformers.js 2.17.2 e ONNX Runtime Web 1.14.0, distribuídos com as licenças em public/whisper. O modelo Xenova/whisper-tiny é solicitado à Hugging Face na primeira execução. O áudio fica no dispositivo. Os binários de inferência são carregados sob demanda, fora do cache obrigatório da PWA.

O complemento opcional do Meet usa activeTab e scripting após clique no ícone e confirmação na reunião. Ele reutiliza GoogleMeetAdapter para exportar TXT importável no site, sem servidor local. Testes em Chromium exercitaram revisão de segmentos, exclusão das legendas anteriores à autorização e exportação com dados sintéticos. O worker iniciou sob a CSP de produção e apresentou erro recuperável com repositório do modelo indisponível. Passaram o build e os quatro testes PWA. A rede deste ambiente respondeu 403 ao download do modelo real. Inferência com áudio real e captura em reunião real ainda precisam de validação. A CLI do Firebase estava sem conta autorizada para publicar.

### Interface web e PWA · dezembro de 2026
A entrada abre diretamente com a arte sonora do Recall. A página inicial recupera as ações de áudio e nova conversa e os atalhos de texto, importação e Meet. O cabeçalho usa navegação horizontal no computador e um menu compacto no celular. Os diálogos de captura separam a escolha de arquivo e as instruções da lista de conversas.

Build de produção concluído. Passaram 7 testes unitários, 4 de PWA, 3 de autenticação e navegação no emulador e 2 de captura com dados sintéticos. A suíte omitiu o popup Google e o cenário de sincronização Firestore. Inspeção no Chromium de 320 a 1440 px, com temas claro e escuro e dados de visitante. A CLI do Firebase não tinha conta autorizada. O pacote de atualização visual publica apenas Hosting.

### Auditoria web e captura no PC
A nova versão aceita áudio de aba ou sistema, microfone e arquivo. O Whisper Small Q5_1 da edição Windows foi executado em um worker do Chromium com voz sintética em português, captura simulada de duas fontes e arquivo WAV. A geração do site, da interface de desktop e da extensão passou. Foram aprovados 7 testes unitários e 10 de navegador. O teste do modelo requer RECALL_TEST_WHISPER_MODEL apontando para ggml-small-q5_1.bin e o emulador de autenticação. A CLI segue sem sessão Firebase no ambiente. Veja [auditoria e limites dos testes](docs/AUDITORIA_WEB.md).

## Recuperação, organização, revisão e convites na web e na PWA

- Rascunhos usam sessionStorage por usuário e aba. Após uma recarga, recuperar abre uma cópia com título, texto e tarefas. Salvar, descartar ou sair explicitamente limpa a cópia ativa. Fechar a aba pode apagar o rascunho.
- Abra uma conversa salva para marcar como favorita e editar até oito etiquetas. A lista combina filtros e busca. Organização e revisões são locais ao navegador por conta. Demonstração e visitantes usam armazenamento de sessão. Dados locais podem ser acessados por quem controla o perfil do navegador.
- Estudar usa o hash SHA-256 do conteúdo dos trechos. Alterar o conteúdo pode reiniciar o conjunto. Lembrei agenda em 1, 3, 7, 14 e 30 dias. Rever depois reinicia o intervalo. Reabra Estudar para atualizar os cartões disponíveis.
- Documentos → Ata → Criar convite gera uma cópia de leitura criptografada com AES-GCM no fragmento da URL. Envie a chave aleatória por outro canal. A cópia pode conter citações, responsáveis e prazos. Confira a ata antes de enviá-la. Quem possuir os dois elementos pode ler e repassar a cópia. Não há expiração, revogação ou identificação do destinatário. Alguns mensageiros truncam links longos. O leitor não abre a conta e as regras do Firestore permanecem inalteradas.
- Com dados fictícios passaram a compilação, 9 testes unitários e 12 verificações de PWA e captura em Chromium. O cenário em 375 px incluiu recarga, recuperação, filtros, revisão, código incorreto e leitura em outra página. O relógio simulado confirmou os cinco intervalos. O pacote de Hosting foi conferido com o build local. A publicação no Firebase depende de sessão autorizada.
- Mais seis testes passaram com o emulador de autenticação, incluindo o Whisper local. A janela Google e a integração completa com o Firestore foram puladas.

## Configurações no site e PWA

O login e o menu lateral abrem Configurações. O modo de demonstração foi removido. A opção Visitante usa o Firebase Auth e mantém rascunhos na aba até descarte, saída ou fim da sessão. Os testes que usavam a demonstração passaram para o emulador. Animações, Perfil, Sobre, Termos de uso e Privacidade e LGPD ficam no painel. O perfil completo requer conta verificada. A seção Leitura permite ocultar trechos, ampliar a transcrição e ordenar os títulos já carregados no navegador. As transições adicionais respeitam movimento reduzido.

A identificação do controlador, o canal para solicitações de titulares, as bases legais e os prazos de retenção precisam de confirmação e revisão antes de tratar o texto como aviso de privacidade definitivo.

Build de produção e 28 testes aprovados (9 unitários, 8 de PWA e captura, 11 com emulador). A janela externa do Google e a integração com o Firestore ficaram fora da execução. Verificação complementar das três preferências com dados fictícios. O pacote foi validado localmente. Publicação no Firebase pendente de sessão autorizada.

## Organizar no site e na PWA

A barra lateral abre seis abas animadas com suporte a movimento reduzido. Calendário reúne prazos e reuniões locais e avisa sobre horários sobrepostos. Foco usa horário de término e registra ciclos completos. Kanban atualiza a conclusão das tarefas no texto original, com a transação da conversa. Pastas agrupam conversas salvas. Ctrl ou Command + K abre a busca global. Semana soma minutos de foco, reuniões, prazos pendentes e conversas pela última atualização.

Reuniões, pastas, sessões e o estado em andamento são locais por conta e navegador. Visitantes usam armazenamento da aba. As abas de organização que consultam conversas leem toda a coleção do usuário, o que pode aumentar as leituras no Firestore. Não há integração com calendário externo. A implantação do Hosting depende da sessão autorizada do projeto.

Verificação com dados fictícios em Chromium, inclusive largura de 340 px. Conferidos o fluxo pelas seis abas e um ciclo de foco com avanço do relógio. 9 testes unitários, 8 de PWA/captura e 12 com emulador passaram, incluindo a repetição do teste de Whisper com e sem acento no termo áudio. A janela externa Google e o teste completo do Firestore ficaram de fora. O build emitiu aviso de tamanho do módulo da conta. Pacote Hosting conferido com 36 entradas.

## Menu do perfil

O rodapé da barra lateral reúne identificação da sessão e menu de conta. Usuários verificados acessam Meu perfil diretamente. Configurações, instalação quando disponível e saída ficam no mesmo menu. Durante a confirmação de e-mail o menu fica no cabeçalho. O navegador precisa oferecer suporte à API Popover.

Build de produção, 9 testes unitários, 8 de PWA e captura e 4 de conta passaram com dados sintéticos no Chromium. Conferidos abertura do perfil, barra reduzida, menu no celular, fechamento por Esc, instalação e cancelamento da saída com rascunho aberto. A publicação no Hosting requer sessão do Firebase.

## Revisão geral do site e da PWA

Revisão do commit `33e8b36` com dados fictícios. Build, 9 testes unitários, 8 testes de PWA/captura e 12 testes de conta passaram. A janela externa do Google foi omitida. O teste completo do Firestore ficou pendente após o download do emulador receber HTTP 403. O axe-core não sinalizou violações nos 18 estados amostrados, entre telas de 360 px nos temas claro e escuro e a organização com dados fictícios a 1440 px. A revisão manual conferiu a conclusão de tarefas, o registro do foco e o acesso pela busca.

O ZIP do GitHub foi validado e contém o bundle `index-C7b-4ar4.js`, igual ao build local. O endereço público retornou HTTP 200 com `index-DzzAkoBs.js`. A revisão não publicou alterações. O cache inicial tem 19 arquivos e 1.302 KiB brutos. O módulo da área da conta tem cerca de 173 kB com gzip. Os fluxos de exportação e exclusão precisam abranger os dados locais. O próximo lote deve validar a publicação em prévia, sincronização e exclusão com contas fictícias antes de ampliar as funções.

## Hoje, busca por comandos e revisão local

O site e a PWA ganharam a tela Hoje com prazos, última conversa, foco e um atalho para Revisar e copiar quando não há compromisso. Só reuniões em andamento ou futuras ocupam esse espaço. O modo Só revisar e copiar também está no diálogo de áudio e mantém a transcrição fora do editor persistente, dos rascunhos, da IA na nuvem e do histórico. O texto revisado pode ser copiado para outro sistema. O dispositivo pode guardar a área de transferência.

Ctrl ou ⌘ + K abre comandos e resultados com trechos, seleção pelas setas e Enter. Calendário e Kanban ocupam a tela no celular. Os cartões mostram o próximo intervalo ao revelar a resposta. As consultas usam páginas de 40 conversas com um item adicional para detectar continuidade e reposicionam os cursores em mudanças de ordenação. As ferramentas indicam quando há mais conversas. A área da conta e a navegação somaram 165,02 kB comprimidos no build de produção. O visitante usa a navegação compartilhada sem inicializar o Firestore. O cache de instalação da PWA inclui todos os arquivos estáticos.

O backup v2 acrescenta organização, foco, favoritos, etiquetas e revisão deste navegador. A restauração aceita v1 e v2, valida dados, preserva registros existentes e pode ser repetida. A exclusão limpa o armazenamento da conta neste navegador após a confirmação no Firebase. O aviso de privacidade aceita identificação e canal de atendimento pelo arquivo público privacidade.json. Os campos ficam em branco enquanto o responsável não informar os dados públicos.

### Evidências de validação

- Compilação web, desktop e extensão, TypeScript, rustfmt e Clippy passaram. Os lockfiles foram preservados.
- Passaram 13 testes unitários de TypeScript, 9 de PWA e captura, 15 de conta, 2 de integração com banco simulado, 13 de navegador para desktop e 16 de Rust. A janela do Google, o teste da extensão carregada no navegador e dois testes opcionais de Rust ficaram fora da execução.
- O Whisper Small local transcreveu o áudio sintético em português em captura e arquivo. O teste de revisão copiou a edição e confirmou o descarte sem criar conversa ou rascunho. O axe-core não relatou violações nos 24 estados inspecionados em Chromium, incluindo Hoje, busca e captura em computador e celular.
- O emulador oficial de Authentication aceitou as identidades sintéticas de Google e Apple. Com o simulador local Hidane 0.7.0, passaram o teste de duas sessões, exportação, restauração, remoção da conta sintética, além da busca entre 45 conversas. Hidane não implementa as regras de segurança. A verificação das regras continua reservada ao emulador oficial. O ambiente retornou HTTP 403 no download desse emulador e no script do popup Google.
- O build usa index-J0mDXLO0.js. A página pública ainda entregou index-DzzAkoBs.js. A CLI não encontrou uma sessão Firebase autorizada. A prévia, a publicação real, OAuth real e o uso dos lançadores em Windows permanecem sem confirmação. O ZIP do canal de distribuição contém 45 entradas verificadas, inclusive os lançadores de teste por dois dias e publicação apenas do Hosting. O vídeo usa áudio fictício e abrevia o tempo de processamento.
