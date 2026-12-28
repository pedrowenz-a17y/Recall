# Guia do usuário

## Site e aplicativo instalado pelo navegador

Durante a captura do microfone ou do som do computador, entre com sua conta e confira a hora do último rascunho salvo. Para retomar depois de fechar a aba, abra o Recall na mesma conta e no mesmo perfil de navegador. Em **Transcrição interrompida**, clique em **Recuperar cópia**. Revise e use **Salvar conversa**. O rascunho de texto fica neste navegador, sem criptografia própria, até salvar ou descartar. Use um perfil de acesso exclusivo. Limpar os dados do site ou encerrar uma sessão anônima do navegador pode apagar a cópia. Visitantes e o modo **Só revisar e copiar** ficam sem essa recuperação.

No navegador, abra `/` para ver a apresentação ou `/app` para entrar direto no aplicativo. O PWA instalado usa `/app`. Para conhecer o Recall, escolha **Ver exemplo**. Use **Criar conta** para se cadastrar. Use **Entrar** para acessar sua conta. No aplicativo instalado, o login abre diretamente quando a sessão está encerrada. A página pública oferece exemplos de transcrição e resumo e um relatório fictício em PDF.

Use **Nova transcrição** para começar. Em **Mais opções**, importe texto ou crie uma conversa em branco. Ctrl K abre a busca. Os dados antigos do menu Organizar continuam disponíveis para exportação nessa busca quando presentes.

1. Selecione **Iniciar gravação** para o microfone ou **Capturar reunião** para uma aba compatível. Confirme a autorização dos participantes. A captura começa depois de preparar o modelo e aceitar a permissão do navegador.
2. Em **Importar áudio ou vídeo**, escolha os arquivos. Aguarde o fim do lote e confira eventuais erros individuais. **Revisar e copiar** permite levar o texto para outro sistema sem guardar a conversa.
3. Em **Revisar trechos**, busque uma palavra, confira o horário, ajuste o texto e salve. Com o áudio aberto, selecione um horário para escutar o trecho. No modo visitante, baixe o original antes de fechar.
4. Em **Skills**, escolha uma categoria ou procure citações. No **Recall Assistant**, selecione as fontes, faça uma pergunta e abra os trechos citados. **Conexões** permite comparar conversas e registrar o motivo da ligação.
5. Em **Relatórios**, escolha o modelo, as fontes, as seções e o estilo. Clique em **Gerar prévia**, edite e marque uma versão antes de testar outra redação. Exporte PDF, DOCX, Markdown ou texto. O relatório preserva a transcrição.
6. Na barra lateral, abra **Lixeira** para restaurar conversas ocultas neste navegador ou iniciar uma exclusão definitiva. Salve a conversa antes de fechar. Faça backup da conta antes de trocar de computador. A mídia fica fora do arquivo.

## Atualizações no Windows

Para migrar de 0.6.9 ou anterior, feche o Recall e execute o novo instalador uma vez sobre a mesma instalação. Mantenha a pasta de dados. A partir de 0.6.10, abra a engrenagem e escolha **Geral → Verificar atualizações**. Se houver uma nova versão, use **Baixar atualização**. Quando concluir a consulta e salvar seu trabalho, escolha **Atualizar e reiniciar**. O Recall atualiza a mesma instalação e volta a abrir. Quando a extensão mudar de versão, recarregue-a em `chrome://extensions`.

O pacote completo inclui modelos de voz e requer espaço para o download temporário e o instalador. A versão e o conteúdo são verificados pela assinatura de atualização do Tauri. O Windows pode alertar sobre o editor porque o executável não tem assinatura Authenticode.

## Entrada no Windows

No Windows, o Recall oferece entrada com **Google**, **Apple** e **e-mail e senha**. Use **Criar conta** para cadastrar seu e-mail e **Esqueci a senha** para receber o link de recuperação pelo Firebase.

A partir de 0.6.10, escolha seu método de entrada e confirme no navegador. O Windows protege a chave automaticamente. O Recall reutiliza os dados locais já vinculados quando a identidade e a chave correspondem. Se houver um banco antigo com senha manual, ele fica separado. Use **Abrir dados antigos** apenas para consultar esses dados com a senha original. **Sair da conta** fica no rodapé da barra lateral.

**Continuar como visitante** abre uma sessão temporária em memória. Ao sair, as alterações dessa sessão são descartadas. [Configurar métodos de entrada](FIREBASE_AUTH.md)

## Conversas

1. Crie uma conversa vazia, cole texto ou importe uma transcrição. Textos sem horário aparecem numerados por trecho. TXT e Markdown usam linhas em branco para separar trechos.
2. Em **Transcrição**, edite os trechos e consulte o original e as revisões. Use o menu de ações para renomear, fixar, arquivar, exportar ou excluir a conversa.
3. Use **Anotações** para registrar observações. Salve as alterações com o botão da aba.
4. Busque títulos, pastas, tags e conteúdo de transcrição pela navegação. No teclado, Ctrl+K ou ⌘K foca a busca.

## Arquivos de transcrição

Use TXT, Markdown, SRT, WebVTT ou JSON com codificação UTF-8 ou UTF-16 com BOM. O limite é de 4 MB, até 4.000 trechos. No JSON, o primeiro nível é uma lista e cada objeto tem os campos `text`, `speaker`, `start_ms` e `end_ms`. Somente `text` é obrigatório. Horários são inteiros em milissegundos. Um arquivo de exportação JSON de uma conversa pode ser importado de volta.

## Assistente, mapa e Skills

Configure os modelos locais nas configurações. Faça uma pergunta no **Assistente** e use as referências para abrir os trechos citados. Use **Resumo** para gerar e revisar documentos de síntese. Consulte o original para verificar interpretações e conclusões.

Em **Mapa mental**, adicione, mova, renomeie e conecte nós. A geração usa trechos selecionados quando existe um modelo configurado. Vincule cada nó a um trecho e salve o mapa. A exportação JSON contém o grafo e identificadores das referências.

Na **Biblioteca de Skills**, a opção de importar recebe um único `SKILL.md` em texto composto de um cabeçalho com `name`, `description` e `version` entre delimitadores `---`, seguido pelas instruções. O arquivo importa uma instrução para o assistente com o mesmo acesso limitado à conversa atual.

## Comparação de conversas

Em **Conversas recentes**, selecione **Comparar conversas**. Escolha de duas a cinco transcrições, faça uma pergunta e confirme o uso conjunto. As fontes abrem a conversa e o trecho correspondente. O resultado fica no histórico de comparações. Excluir uma conversa de origem remove suas comparações associadas.

## Captura e backup

Antes de iniciar uma reunião de teste, faça o pareamento no aplicativo, abra a extensão e confira se todos foram informados. Marque a autorização, clique em **Iniciar** e ative as legendas do Meet. Use **Pausar**, **Retomar** e **Finalizar** no painel da extensão. Recarregar a página interrompe a captura. A aba de trabalho atualiza periodicamente. Uma captura interrompida pode aparecer como **Captura com lacunas**.

Em **Configurações → Geral**, baixe uma cópia criptografada de até 12 MB. Para restaurar, abra **Restaurar backup existente** na tela de entrada em uma instalação sem cofre e informe a senha do arquivo de origem. Consulte os dados restaurados após desbloquear o cofre.

### Transcrição de áudio com Whisper no Windows

Instale a versão do Recall para Windows x64 disponível na página de downloads do projeto. A partir da versão 0.6.7, o Whisper Large v3 Turbo multilíngue (Q5_0) vem no instalador e é usado automaticamente em português. A transcrição roda no computador e pode levar mais tempo em processadores lentos. O motor usa o Microsoft Visual C++ Redistributable x64. No Chrome, carregue a extensão incluída ou recarregue a sua cópia atualizada em chrome://extensions.

1. Abra o cofre, clique em **Conectar extensão → Gerar código** e digite os oito números na extensão Recall AI do Chrome. O código é de uso único e vale por dois minutos. Ao bloquear o cofre, a conexão é encerrada. Para reconectar, gere outro código.
2. Abra o Meet ou o Click Life em uma aba do Chrome. Na extensão, escolha **Transcrever áudio de uma aba**. Selecione o microfone desejado e confira os indicadores **Microfone** e **Áudio da aba** durante a captura.
3. Confirme a autorização dos participantes. Clique em **Iniciar transcrição**, selecione a aba da chamada com o áudio habilitado e permita o microfone. Use fones para reduzir eco.
4. O Recall processa cada fonte separadamente e exibe os trechos com a origem e o horário. Pessoas que falam pela mesma aba compartilham a identificação **Áudio da aba**. O detector de voz local pula blocos identificados como ruído ou silêncio. O Whisper procura uma pausa na fala entre 8 e 12 segundos para fechar cada trecho em português. O tempo até o texto aparecer depende da velocidade do computador. **Pausar e revisar** libera o microfone e a aba e processa o último bloco. Para retomar, selecione novamente a aba.
5. Revise o rascunho, dê um título e clique em **Salvar texto no cofre**. Se o texto atrasar, a gravação continua. O contador mostra o tempo de captura, a quantidade de trechos e a duração de áudio na fila, somando as duas fontes. Mantenha a aba de gravação e o Recall abertos até a fila esvaziar. Em caso de falha, use **Tentar novamente**. Perto do limite de memória de 448 MiB, a captura pausa por segurança.

Na extensão 0.5.4 com Recall 0.6.9 ou posterior, cada trecho reconhecido é salvo automaticamente no cofre local da conta. Confira o horário da última confirmação. Se o computador travar ou a aba fechar, entre na mesma conta neste computador e escolha **Início → Rascunhos de consulta → Recuperar → Salvar como conversa**. Revise o texto recuperado. Se a extensão ainda estiver transcrevendo, termine por lá. O áudio na fila, a fala em andamento e alterações sem confirmação podem se perder.

A captura exige uma chamada em aba com áudio compartilhável. O texto combina as duas fontes e pode conter omissões ou trocas de palavras. Revise nomes, negações e termos clínicos antes de usar qualquer trecho.

### Conferir a grafia em português

Depois de salvar a conversa, abra **Transcrição**, clique no lápis do trecho e escolha **Revisar grafia**. Clique em uma sugestão para alterar aquela ocorrência ou em **Manter** para conservar a palavra. Você também pode editar diretamente no campo de texto. **Salvar trecho** confirma as mudanças. **Cancelar** descarta a edição. O dicionário brasileiro fica no computador e funciona com o Ollama desligado. Para consultar o texto anterior, abra **Original e revisões**.

### Revisão de transcrição com IA

Na aba **Transcrição**, escolha **Revisar com IA**. Escolha um trecho específico ou mantenha a seleção de trechos da conversa. Confira a pergunta e envie com um modelo local configurado no Ollama. Confira as referências das sugestões e use o lápis no trecho para aplicar uma alteração.

## Acompanhamento das sessões

Ao criar ou importar uma conversa, informe um código ou apelido para o paciente, se desejar. Use o mesmo código nas sessões seguintes. **Histórico por paciente**, na barra lateral, reúne os encontros por data. Para vincular uma conversa antiga ou corrigir o código, abra **Encerramento → Histórico do paciente**. As pendências acompanham a conversa de origem quando o vínculo muda.

Durante a transcrição de áudio, use **Marcar momento** ao ouvir uma fala que queira rever. Depois que o Whisper devolver o bloco, clique no horário para revisar o texto. Uma marca feita em um intervalo sem fala transcrita continua visível com o seu horário. O tempo acompanha apenas os períodos de captura.

Em **Encerramento**, abra um momento para ler a fala na transcrição, salve suas anotações e adicione pendências para retomar. No encontro seguinte, clique no código do paciente para ver as pendências em aberto. Marque a caixa ao concluir ou desmarque para reabrir.

Em **Encerramento → Glossário pessoal**, cadastre a forma que costuma aparecer na transcrição e a grafia que você usa. Confira a sugestão no contexto e escolha **Aplicar neste trecho**. A grafia fica disponível em outras sessões do mesmo cofre. O texto anterior pode ser consultado em **Transcrição → Editar trecho → Original e revisões**.

### Clientes particulares

No cofre aberto, escolha **Clientes particulares → Cadastrar cliente**. Preencha nome ou apelido e um código único. Telefone e e-mail são opcionais. Para reunir consultas antigas, informe o mesmo código usado nelas. A lupa localiza uma ficha por nome ou código. Na ficha, use o lápis para atualizar o contato, **Nova sessão** para começar um atendimento com o código preenchido ou **Ver histórico** para abrir uma consulta anterior.
