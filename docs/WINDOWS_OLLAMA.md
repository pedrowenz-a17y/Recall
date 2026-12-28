# Recall para Windows x64

Use o arquivo de instalação `.exe` da versão 0.6.10 ou posterior. O instalador NSIS reúne a interface nativa, o Whisper Large v3 Turbo, a extensão do Chrome e o Ollama para CPU. O aplicativo web instalado pelo navegador continua sendo um PWA. Ele não instala serviços nativos. O WebView2 pode precisar de conexão no primeiro uso em máquinas que não o tenham.

## Atualizações no Windows

Para migrar de 0.6.9 ou anterior, feche o Recall e execute o novo instalador uma vez sobre a mesma instalação. Mantenha a pasta de dados. A partir de 0.6.10, abra a engrenagem e escolha **Geral → Verificar atualizações**. Se houver uma nova versão, use **Baixar atualização**. Quando concluir a consulta e salvar seu trabalho, escolha **Atualizar e reiniciar**. O Recall atualiza a mesma instalação e volta a abrir. Quando a extensão mudar de versão, recarregue-a em `chrome://extensions`.

O pacote completo inclui modelos de voz e requer espaço para o download temporário e o instalador. A versão e o conteúdo são verificados pela assinatura de atualização do Tauri. O Windows pode alertar sobre o editor porque o executável não tem assinatura Authenticode.

## Primeira conversa

1. Instale o Recall, abra o aplicativo e entre na sua conta. Para transcrever, abra **Tutorial** e siga as instruções da extensão. Obtenha autorização antes de gravar. O Whisper Large v3 Turbo já vem no instalador e é usado automaticamente. Se já tiver a extensão, clique em **Recarregar** em `chrome://extensions` e confira se a versão da extensão é 0.5.4. Salve suas revisões antes de atualizar.
2. Para gerar resumos ou fazer perguntas sobre o texto, entre em **Modelos de IA**. Escolha um modelo já instalado ou clique em **Baixar Qwen 2.5 1.5B** (cerca de 1 GB) ou **Baixar IBM Granite 3.3 2B** (cerca de 1,55 GB). Basta um modelo. O download é opcional, requer internet e só começa quando você clica no botão correspondente.
3. Confira o nome no campo **Modelo de linguagem**, clique em **Salvar modelos** e abra a conversa. Confira as respostas na transcrição antes de usá-las.

O Recall inicia seu próprio processo Ollama quando precisa de IA local e o encerra na saída normal. Ele usa uma porta temporária de loopback, desativa a inferência na nuvem e não altera o serviço Ollama que eventualmente já exista no computador. Os modelos ficam na pasta de modelos do usuário utilizada pelo Ollama. Desinstalar o Recall preserva essa pasta. A sincronização de texto pelo Firebase é uma função separada.

## Recuperar uma consulta

Na extensão 0.5.4 com Recall 0.6.9 ou posterior, cada trecho reconhecido é salvo automaticamente no cofre local da conta. Confira o horário da última confirmação. Se o computador travar ou a aba fechar, entre na mesma conta neste computador e escolha **Início → Rascunhos de consulta → Recuperar → Salvar como conversa**. Revise o texto recuperado. Se a extensão ainda estiver transcrevendo, termine por lá. O áudio na fila, a fala em andamento e alterações sem confirmação podem se perder.

## Compilação e verificação

Em **Actions → Validação → Run workflow**, selecione `main` e marque **Gerar e verificar apenas o instalador Windows**. O arquivo fica no artefato `recall-ai-windows-x64`. O resumo da execução informa o SHA-256 do instalador. O pacote não recebe assinatura digital neste fluxo.

A preparação requer Python 3.11 ou posterior. [Ollama v0.40.25](https://github.com/ollama/ollama/releases/tag/v0.40.25) vem do arquivo oficial para Windows AMD64. O script `scripts/prepare-ollama.py` verifica o SHA-256 do ZIP antes de extrair a CLI e os arquivos de CPU. Os pacotes GPU ficam fora. Os avisos MIT do Ollama e do llama.cpp acompanham o executável. [Qwen2.5 1.5B Instruct](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct) (`qwen2.5:1.5b`) e [IBM Granite 3.3 2B Instruct](https://huggingface.co/ibm-granite/granite-3.3-2b-instruct) (`granite3.3:2b`) têm licença Apache 2.0. O cliente Ollama baixa os pesos do modelo selecionado.

O fluxo **Validação** instala o pacote em uma pasta temporária, verifica a extensão, roda uma transcrição sintética, inicia o Ollama instalado e consulta a lista de modelos. Esse fluxo não baixa modelos de texto.

Em **Actions → Testar instalador publicado do Recall**, a opção `test_granite` baixa o IBM Granite no ambiente temporário do GitHub e verifica uma resposta com dados fictícios em português. Essa verificação não mede a qualidade dos resumos.

## Publicar uma atualização assinada

O canal público fica em `releases/windows.json` na branch `main`. A versão do manifesto deve coincidir com a versão assinada. O Recall só aceita um pacote mais recente do repositório oficial. O app verifica a assinatura ao baixar e antes de iniciar o instalador. O download usa um arquivo temporário da sessão. Se sair antes de instalar, baixe novamente.

1. Atualize a versão em `apps/desktop/src-tauri/tauri.conf.json`. Publique a tag correspondente e confirme a validação do instalador em Windows.
2. Baixe `Recall-AI-Setup-Windows-x64.exe` da release pública. Confira o SHA-256 com o resultado do teste de instalação.
3. No ambiente de assinatura, use Python 3.11 ou posterior e as dependências do projeto. A chave de atualização e sua parte pública ficam fora do repositório em `~/.local/share/recall-release/windows.key` e `windows.key.pub`. O caminho também pode ser fornecido em `TAURI_SIGNING_PRIVATE_KEY_PATH`. Para uma chave com senha, use `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`. Guarde uma cópia protegida em local seguro. Nunca envie a chave privada para a release, o Git ou mensagens.
4. Na raiz do projeto, execute `python3 scripts/sign-windows-update.py CAMINHO_DO_EXE SHA256`. Verifique a assinatura e publique somente o manifesto em `main`. A publicação de uma tag sozinha não ativa o canal.
5. Confira se o endereço configurado no aplicativo retorna o manifesto publicado. Sem a chave privada correspondente à chave pública já instalada, uma troca de chave exige outra instalação manual.
