# Recall · Auditoria do site e da PWA

11 de dezembro de 2026

## O que mudou

| Prioridade | Constatação | Correção preparada |
| --- | --- | --- |
| Alta | O botão de transcrição aceitava apenas arquivos. O cabeçalho HTTP do site bloqueava o microfone. | O painel permite selecionar o áudio do computador, o microfone ou um arquivo. A política permite captura na própria origem com a autorização do navegador. |
| Alta | O modelo da edição Windows ficava inacessível na web. O download automático dependia de um serviço externo. | O seletor de modelo lê o Small Q5_1 do dispositivo, verifica a integridade e executa o whisper.cpp em WebAssembly. O modo automático usa Tiny. |
| Alta | Sair do editor, recarregar ou abrir o perfil podia descartar o texto. | O editor permanece em memória ao abrir o perfil. O site pede confirmação ao descartar um rascunho e sinaliza ao navegador que existem alterações pendentes. A exportação TXT funciona antes de salvar. |
| Média | O logotipo recarregava a sessão temporária. | A navegação interna preserva os dados do visitante enquanto a aba permanece aberta. |
| Média | A busca exigia acentos e a lista dificultava distinguir conversas parecidas. | A busca aceita termos sem acentos e a lista mostra a última atualização quando disponível. A busca abrange as conversas carregadas. |
| Média | O editor mostrava um painel de IA indisponível. | O site exibe o assistente quando o projeto tem as configurações de IA necessárias. |

## Como usar o áudio do PC

1. Abra **Transcrever áudio** no Chrome ou Edge do computador. Escolha **Som do PC** e marque **Incluir meu microfone** se também quiser transcrever sua voz.
2. Para usar os pesos do instalador Windows 0.6.7 no navegador, selecione **Whisper Large v3 Turbo** e escolha **Usar modelo do PC** em **Configurações de áudio**. Na pasta de instalação, abra **whisper** e selecione **ggml-large-v3-turbo-q5_0.bin**. Para versões anteriores com **ggml-small-q5_1.bin**, selecione **Whisper Small**. O site verifica o arquivo pelo SHA-256 antes de carregá-lo.
3. Depois de obter autorização dos participantes, confirme a opção no painel. Clique em **Preparar Whisper** e aguarde **Iniciar captura**.
4. Escolha a aba ou tela e habilite **Compartilhar áudio**. A opção de tela inteira com som depende do sistema e do navegador. Se ela estiver indisponível, escolha a aba da chamada.
5. Confira os medidores. O áudio é processado em blocos no dispositivo. Os trechos indicam o tempo e a origem do som. O tempo de processamento depende do computador. Com seis trechos pendentes, a captura pausa para concluir a fila. Retome quando quiser continuar.
6. Clique em **Parar captura**, espere os trechos pendentes e abra **Revisar transcrição**. Corrija eventuais erros. Use **Baixar TXT** para obter uma cópia ou **Salvar conversa** para guardar o texto. A sessão de visitante é temporária.

O navegador pede o compartilhamento de tela para obter a faixa de som. O Recall encerra a faixa de vídeo ao receber a seleção. Os fluxos de áudio seguem separados e são processados na memória do navegador. O editor envia o texto ao Firestore quando o titular de uma conta autoriza e salva. A origem do áudio identifica a faixa, sem atribuir nomes aos participantes.

## Referências consultadas

- O Vibe organiza as fontes em um seletor e oferece prévia e exportação. Esses padrões orientaram o painel de entrada e a revisão. [Vibe](https://github.com/thewh1teagle/vibe)
- A demonstração web do whisper.cpp apresenta seleção do modelo, início, parada e resultado na mesma tela. No Recall, a preparação acontece antes do pedido de compartilhamento. [stream.wasm](https://github.com/ggml-org/whisper.cpp/tree/master/examples/stream.wasm)
- O próprio Recall para Windows serviu de referência para os medidores por origem e a divisão da fala por pausas. O navegador reutiliza o processador de áudio e o código de segmentação da extensão.

## Verificação e limites

O site público servia o script index-ucFyvdJw.js e a política bloqueava o microfone durante a inspeção. O pacote desta auditoria contém index-De6e83qt.js e a configuração de Hosting atualizada.

Passaram sete testes unitários e dez cenários no Chromium, incluindo conta de teste, navegação, instalação opcional, atualização, captura de legendas simuladas e transcrição local. O teste de áudio usou voz sintética em português, duas fontes simuladas e o modelo real da edição Windows. Verificou a interrupção das duas faixas, a revisão, a exportação TXT, o salvamento como visitante e a busca sem acento. Também foram verificados o arquivo WAV, a falta de som na seleção, a recusa de permissão e o layout em larguras de 320 a 1440 pixels.

O teste de sincronização entre contas no Firestore e o popup real do provedor Google ficaram fora da execução. O acesso à Hugging Face recebeu HTTP 403 no ambiente de teste. O modo automático foi testado no cenário de falha. A captura em uma chamada física no Windows, o comportamento em segundo plano no celular e a sincronização da conta de produção continuam pendentes. O site precisa de internet para carregar os recursos de áudio sob demanda. Os testes de funcionamento offline cobrem a interface básica da PWA.
