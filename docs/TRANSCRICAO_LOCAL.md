# Como escolher o modelo de transcrição

No Windows, o instalador 0.6.9 usa **Whisper Large v3 Turbo** em português. Para começar no navegador com menos memória, escolha **Whisper Small**. Abra **Configurações de áudio**, marque Português e teste o microfone. Em chamadas, use fones, inclua o microfone e compartilhe o áudio da aba. Faça um teste curto com uma frase fictícia e alguns segundos de silêncio.

| Modelo | Onde usar | Quando experimentar |
| --- | --- | --- |
| [Whisper Small](https://huggingface.co/ggerganov/whisper.cpp) | Navegador | Opção mais leve que o Turbo, com download de 190 MB no primeiro uso. |
| [Whisper Large v3 Turbo Q5](https://huggingface.co/ggerganov/whisper.cpp/blob/main/ggml-large-v3-turbo-q5_0.bin) | Windows e navegador | Padrão no instalador Windows, com os 574 MB já incluídos. Opcional no navegador. Requer mais memória que o Small. |
| [Whisper Tiny](https://huggingface.co/Xenova/whisper-tiny) | Navegador | Para computadores com pouca memória. Pode errar mais palavras. |
| [NVIDIA Parakeet TDT 0.6B v3](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3) | Navegador, CPU | Alternativa experimental com idioma automático. A [versão INT8](https://huggingface.co/ysdede/parakeet-tdt-0.6b-v3-onnx) baixa cerca de 650 MB. Confira as falas curtas. |
| Voxtral Mini 4B | Navegador com WebGPU | Para computadores com memória gráfica disponível. O primeiro download usa vários GB. |

Essas opções processam o áudio no aparelho, sem uma API de transcrição paga. Os downloads usam internet e espaço em disco. O Ollama é o motor de texto do aplicativo para Windows. Ele permite consultar uma conversa com um modelo como o Qwen. [Veja a instalação no Windows](WINDOWS_OLLAMA.md).

## Como evitar perdas

Peça autorização para gravar. Depois de parar a captura, aguarde a fila terminar. Confira nomes, datas, valores e trechos marcados para revisão. O reconhecimento automático pode errar mesmo sem uma marcação.

Na extensão 0.5.4 com Recall 0.6.9, cada trecho reconhecido é salvo automaticamente no cofre local da conta. Confira o horário da última confirmação. Se o computador travar ou a aba fechar, entre na mesma conta neste computador e escolha **Início → Rascunhos de consulta → Recuperar → Salvar como conversa**. Revise o texto recuperado. Se a extensão ainda estiver transcrevendo, termine por lá. O áudio na fila, a fala em andamento e alterações sem confirmação podem se perder.

Durante a captura do microfone ou do som do computador, entre com sua conta e confira a hora do último rascunho salvo. Para retomar depois de fechar a aba, abra o Recall na mesma conta e no mesmo perfil de navegador. Em **Transcrição interrompida**, clique em **Recuperar cópia**. Revise e use **Salvar conversa**. O rascunho de texto fica neste navegador, sem criptografia própria, até salvar ou descartar. Use um perfil de acesso exclusivo. Limpar os dados do site ou encerrar uma sessão anônima do navegador pode apagar a cópia. Visitantes e o modo **Só revisar e copiar** ficam sem essa recuperação.

Com uma conta verificada, use **Salvar conversa** e confira o registro em **Conversas**. O texto salvo na conta vai para a nuvem. No modo **Só revisar e copiar**, não há rascunho automático. Use a opção de salvar quando disponível ou baixe o TXT antes de fechar. Proteja os arquivos exportados.

## Desempenho do Turbo no Windows

Faça um teste curto antes da reunião. Instale o Recall 0.6.9 e recarregue a extensão do Chrome em `chrome://extensions`. Confira a versão 0.5.4 da extensão. Seis trechos pendentes já não interrompem a captura.

Se o texto atrasar, mantenha a aba de gravação e o Recall abertos. O áudio pendente fica na memória da aba e é liberado após a resposta. A extensão faz uma nova tentativa automática em caso de erro. Se necessário, restabeleça a conexão com a mesma conta e clique em **Tentar novamente**. Quando terminar, clique em **Pausar e revisar**, aguarde a fila esvaziar, revise e salve. Fechar ou recarregar a aba pode perder áudio pendente e texto não salvo.

A fila reserva até 448 MiB para áudio a processar, cerca de duas horas de atraso com duas fontes contínuas a 16 kHz. Perto desse limite a captura pausa para proteger a memória. Uma falha de dispositivo, o fim do compartilhamento ou a suspensão do computador também podem interrompê-la. A velocidade depende do computador.

### Comparação do Turbo no Windows 0.6.8

O [ensaio no Windows](https://github.com/pedrowenz-a17y/Recall/actions/runs/52218845759) compara duas configurações do mesmo modelo. Cada linha usa os mesmos dois áudios sintéticos em português, com 41 palavras e duração total de 13,24 segundos. O teste mede o processamento do áudio, incluindo a carga do modelo. A captura do Chrome e a detecção de fala ficam fora da medição.

| Áudio | Erros em 0.6.7 | Erros em 0.6.8 | Tempo em 0.6.7 | Tempo em 0.6.8 |
| --- | ---: | ---: | ---: | ---: |
| Limpo | 0 | 0 | 38,08 s | 12,41 s |
| Ruído branco, relação sinal/ruído de 10 dB | 3 | 0 | 37,83 s | 25,72 s |
| Ruído branco, 15 dB | 0 | 0 | 62,89 s | 40,83 s |
| Ruído branco, 7 dB | 9 | 7 | 60,14 s | 40,69 s |

Compare as duas versões dentro da mesma linha. Os testes de 15 e 7 dB usaram outra máquina e outras sementes de ruído. Uma relação sinal/ruído menor significa mais ruído. Usamos os casos limpo e de 10 dB para escolher o ajuste, depois verificamos 15 e 7 dB. Não testamos fala clínica, muitas vozes simultâneas ou sons de uma sala real. Em computadores lentos, o texto pode terminar depois da conversa.

### Resultados da versão 0.6.7

A [comparação no Windows](https://github.com/pedrowenz-a17y/Recall/actions/runs/52142683902) usou duas gravações sintéticas em português que totalizam 13,24 segundos e 41 palavras de referência. O teste mediu o tempo do executável com carregamento dos pesos para cada trecho. Não inclui o detector de voz, a extensão ou a interface. A contagem considera trocas, omissões e inserções, ignorando acentos, caixa e pontuação. O numeral 3 equivale a “três”.

| Modelo em CPU | Erros no áudio limpo | Erros com ruído branco a 10 dB | Tempo no áudio limpo |
| --- | ---: | ---: | ---: |
| Small Q5_1 | 0 | 2 | 15,01 s |
| Large v3 Turbo Q5_0 | 0 | 3 | 60,02 s |

Em [outro teste](https://github.com/pedrowenz-a17y/Recall/actions/runs/52143184930), reduzir o contexto do Turbo diminuiu a latência, mas aumentou os erros com ruído para 7 ou 8. Mantivemos o contexto completo. A velocidade varia conforme a máquina. Essas duas gravações não demonstram ganho de precisão em consultas reais.

## Como os testes foram feitos

O [teste do Turbo no Chromium](https://github.com/pedrowenz-a17y/Recall/actions/runs/52136793485) verificou a integridade dos pesos, o reconhecimento de uma frase em português, os tempos de fala e a rejeição de ruído isolado. Esse teste sintético não mede a precisão em consultas reais.

No Chromium, o Whisper Small com Silero foi exercitado com fala sintética em português e interferência de 50 e 60 Hz. O filtro rejeita uma frequência de rede apenas quando ela tem energia relevante no trecho. O reconhecimento preserva o arquivo original. A redução de taxa de amostragem de arquivos de áudio usa um filtro antes de converter para 16 kHz.

A avaliação manual do Parakeet usa as duas amostras sintéticas do repositório e o Web Worker de produção. Mede substituições, inserções e exclusões de palavras, ignorando caixa, pontuação e acentos, e tratando o numeral 3 como três. A [primeira avaliação com pausas](https://github.com/pedrowenz-a17y/Recall/actions/runs/51394759955) registrou 5 erros em 15 palavras na primeira amostra e nenhum em 26 palavras na segunda, antes das pausas adicionais. A primeira amostra ficou acima da meta experimental de 15%. Isso limita a recomendação do modelo. Duas amostras não estimam a precisão em consultas ou reuniões reais.
