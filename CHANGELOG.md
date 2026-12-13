# Changelog

## 13/12/2026 · Exemplo da landing

- A página pública já inclui a voz Cajó da ElevenLabs no exemplo **Primeiro episódio**. Após o primeiro carregamento completo, o áudio também funciona offline. O aplicativo continua transcrevendo com o Whisper local.
- A seleção de uma frase, o resumo, o mapa mental e o PDF usam a mesma referência de tempo. O destaque termina junto com a reprodução.

## 13/12/2026 · Recall Premium em avaliação

- A barra lateral reúne nova transcrição, pesquisa, pastas e histórico. Os dados antigos de produtividade podem ser exportados pela busca.
- A captura sinaliza silêncio e fila acumulada. A importação em série permite revisar os arquivos válidos mesmo se um deles falhar.
- A revisão conserva horários, texto de origem, anotações e histórico de edição. O player permite repetir um intervalo.
- O assistente local encontra trechos nas fontes selecionadas. Chats, relatórios e mapas editados entram no backup local da conta.
- O catálogo ganhou categorias e glossário. O estúdio oferece 13 modelos, prévia editável e quatro formatos.
- A página pública ganha áudio sincronizado e transição de onda para documento. A reprodução de intervalos pelo PWA funciona offline após preparar o cache.
- [Validação e limites](entrega/premium/README.md). Sem migração do Firestore ou publicação em produção.

## 12/12/2026 · Apresentação e navegação

- Página pública com onda metálica 3D, entrada de visitante, criação de conta e demonstração interativa com PDF.
- Início com ações de áudio, revisão temporária, três conversas recentes e compromissos condicionais.
- Ferramentas do editor agrupadas em Mais. Histórico, exemplos e organização local podem ser recolhidos.

## 12/12/2026 · Candidata da web e PWA

- Início com onda e botão de gravação separados, acesso direto a arquivos e reuniões, paleta monocromática padrão e controles de movimento.
- Biblioteca lateral com pastas, subpastas, arquivo e lixeira locais. Backup v2 ampliado.
- Entrada de mídia por blocos, revisão por trecho, reprodutor e armazenamento opcional no navegador.
- Conexões manuais, mapa interativo, catálogo de análises locais e dez modelos de relatório em quatro formatos.
- Abertura mais curta no site e no frontend desktop. [Relatório de validação e pendências](entrega/README.md).

## 0.5.6

- Entrada Firebase com chave do cofre protegida pelo Windows, área de login redesenhada, recuperação de senha e acesso temporário como visitante.

## 0.5.5

- Integração opcional com Firebase Authentication para Google, Apple, cadastro e entrada por e-mail.
- Vinculação da conta ao cofre criptografado após a autenticação no navegador.

## 0.5.2

- Abertura animada com a marca Recall. O primeiro clique ou toque já aciona o controle escolhido.
- Capa com uma escultura prateada de áudio, tipografia de maior contraste e cartões de acesso rápido nos temas claro e escuro.
- Transições curtas nos painéis e diálogos. A preferência de movimento reduzido do sistema desativa as animações.

## 0.5.1

- Revisão ortográfica offline em português brasileiro, com sugestões por ocorrência, escolha manual e histórico do texto original.

- Transcrição independente do microfone e do áudio da aba, com horários e origem de cada trecho.
- Seleção de microfone, indicadores de nível e ajuste limitado de volume para fala baixa.
- Detecção de voz local com Silero VAD para descartar blocos sem fala antes de acionar o Whisper.

## 0.5.0

- Conexão da extensão com código temporário de oito dígitos e confirmação no aplicativo.
- Interface monocromática com nova forma de onda, tema escuro inicial e controles de instalação no Windows.

## 0.4.1

- Cadastro local de clientes particulares com contatos opcionais, busca e acesso aos atendimentos pelo código da ficha.

## 0.4.0

- Histórico de sessões por código ou apelido e pendências que podem ser retomadas no próximo encontro.
- Marcação de momentos ao vivo e revisão dos trechos com os horários da captura.
- Aba Encerramento com anotações, trechos marcados e próximos passos.
- Glossário pessoal com sugestões por trecho, confirmação manual e histórico de revisões.

## 0.3.1

- Tela inicial e leitura de transcrições redesenhadas.
- Skill nativa de revisão de transcrição com sugestões do Ollama e edição manual.

## 0.3.0

- Transcrição local com Whisper Small multilíngue (Q5_1), preferência por pausas na fala e redução de distorção na mistura da aba com o microfone.

## 0.2.2

- Captura da aba e do microfone com AudioWorklet e envio do último trecho ao pausar.

## 0.2.1

- Corrige o rascunho vazio no Windows quando o Whisper recebe áudio da extensão.

## 0.2.0

- Transcrição local em português da aba do Chrome e do microfone com Whisper Tiny.
- Controle de consentimento, pausa e revisão antes de salvar no cofre.
- Tela inicial e painel de chamadas atualizados.

## 0.1.0

- Fundação desktop em Tauri, com núcleo Rust, cofre SQLCipher e migrações.
- Espaço de trabalho, transcrições, edição, anotações, busca, mapas, Skills e backup.
- Extensão Chromium Manifest V3 e integração inicial com o Ollama local.
