# Recall para Windows x64

Use o arquivo de instalação `.exe` da versão 0.6.2 ou posterior. O instalador NSIS reúne a interface nativa, o Whisper Small, a extensão do Chrome e o Ollama para CPU. O aplicativo web instalado pelo navegador continua sendo um PWA. Ele não instala serviços nativos. O WebView2 pode precisar de conexão no primeiro uso em máquinas que não o tenham.

## Primeira conversa

1. Instale o Recall, abra o aplicativo e entre na sua conta. Para transcrever, abra **Tutorial** e siga as instruções da extensão. Obtenha autorização antes de gravar. O Whisper já vem no instalador.
2. Para fazer perguntas sobre o texto, entre em **Modelos de IA**. Escolha um modelo já instalado ou clique em **Baixar Qwen 2.5 1.5B**. O download opcional usa aproximadamente 1 GB e depende da internet. A instalação do Recall não inicia esse download.
3. Confira o nome no campo **Modelo de linguagem**, clique em **Salvar modelos** e abra a conversa. Confira as respostas na transcrição antes de usá-las.

O Recall inicia seu próprio processo Ollama quando precisa de IA local e o encerra na saída normal. Ele usa uma porta temporária de loopback, desativa a inferência na nuvem e não altera o serviço Ollama que eventualmente já exista no computador. Os modelos ficam na pasta de modelos do usuário utilizada pelo Ollama. Desinstalar o Recall preserva essa pasta. A sincronização de texto pelo Firebase é uma função separada.

## Compilação e verificação

Em **Actions → Validação → Run workflow**, selecione `main` e marque **Gerar e verificar apenas o instalador Windows**. O arquivo fica no artefato `recall-ai-windows-x64`. O resumo da execução informa o SHA-256 do instalador. O pacote não recebe assinatura digital neste fluxo.

A preparação requer Python 3.11 ou posterior. [Ollama v0.40.25](https://github.com/ollama/ollama/releases/tag/v0.40.25) vem do arquivo oficial para Windows AMD64. O script `scripts/prepare-ollama.py` verifica o SHA-256 do ZIP antes de extrair a CLI e os arquivos de CPU. Os pacotes GPU ficam fora. Os avisos MIT do Ollama e do llama.cpp acompanham o executável. [Qwen2.5 1.5B Instruct](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct) tem licença Apache 2.0. Seus pesos são obtidos pelo cliente Ollama com a etiqueta `qwen2.5:1.5b` quando o usuário solicita.

O teste Windows instala o pacote em uma pasta temporária, verifica a extensão, roda uma transcrição sintética, inicia o Ollama instalado e consulta a lista de modelos. O teste não baixa o Qwen ou avalia a qualidade das respostas.
