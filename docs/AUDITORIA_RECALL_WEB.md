# Recall no navegador e no PWA

## O que mudou

| Fluxo analisado | Problema observado | Mudança disponível |
| --- | --- | --- |
| Primeiro acesso | Era preciso entrar para conhecer o editor. A lista vazia não demonstrava o produto. | **Explorar demonstração** abre conteúdo fictício de reunião, aula e entrevista. Não cria uma conta, não grava no Firestore e perde as edições ao sair. |
| Aparência | A pausa ocupava a área principal e o site tinha menos opções que o aplicativo de Windows. | **Animações** controla a entrada e o início separadamente. Órbita, ondas e espectro têm prévia. Há ajustes de velocidade, transições, abertura e som opcional. A preferência de movimento reduzido do sistema tem prioridade. |
| Reunião | O filtro de decisões identificava ações sem acompanhar o que foi feito. | Em **Tarefas**, aceite uma sugestão ou crie uma tarefa, defina o responsável e o prazo e salve a conversa. A lista de pendências ordena prazos entre as conversas carregadas. |
| Calendário | Datas precisavam ser copiadas uma a uma. | **Baixar prazos pendentes** gera um arquivo ICS com os itens abertos da conversa que têm data. São eventos de dia inteiro. Importar o mesmo arquivo duas vezes pode duplicar eventos. |
| Entrega | A saída em texto obrigava a refazer a ata e o e-mail. | **Documentos** monta ata, rascunho de e-mail ou Markdown. É possível copiar, baixar e imprimir. Para PDF, escolha **Salvar como PDF** na impressão. Revise antes de compartilhar. O Recall não envia mensagens. |
| Estudo | Releitura passiva de textos longos. | **Estudar** cria até 30 cartões com lacunas em frases originais. **Rever depois** devolve o cartão ao fim da fila. O progresso dura enquanto a aba de estudo estiver aberta. |
| Busca | O resultado mostrava sempre o início do texto. | **Ctrl+K** ou **⌘K** na lista seleciona a busca. A pesquisa ignora acentos, destaca a primeira correspondência e permite abrir a passagem. |

## Referências consultadas

A análise usou documentação e imagens públicas dos projetos. Não houve teste de assinaturas comerciais ou de contas de terceiros.

- [Meetily](https://github.com/Zackriya-Solutions/meeting-minutes) e as telas de [captura](https://github.com/Zackriya-Solutions/meeting-minutes/blob/main/docs/home.png) e [edição](https://github.com/Zackriya-Solutions/meeting-minutes/blob/main/docs/editor1.png) inspiraram o acesso aos modelos de documento na própria conversa.
- [Super Productivity](https://github.com/super-productivity/super-productivity) serviu de referência para capturar uma tarefa, programá-la e acompanhar seu estado.
- [Omnivore](https://github.com/omnivore-app/omnivore) reúne marcações e busca. No Recall, o trecho destacado leva de volta ao original.
- [Docmost](https://github.com/docmost/docmost) inspirou as opções de modelos e exportação em Markdown.
- [AFFiNE](https://github.com/toeverything/AFFiNE) serviu de referência para trocar de representação sem duplicar a fonte.
- [Anarlog](https://github.com/fastrepl/hyprnote) documenta processamento local e exportação legível. As novas ferramentas do Recall funcionam sem ativar IA na nuvem.

## Dados e limites

As sugestões são regras locais sobre termos e frases. Podem deixar passar compromissos ou destacar uma frase irrelevante. Só uma tarefa aceita ou criada manualmente entra no plano. Nenhum nome ou prazo é inferido automaticamente.

Na conta, a ação **Salvar conversa** grava as tarefas em uma seção Markdown ao final do mesmo texto. O editor web separa essa seção da transcrição. A cópia TXT, o backup e os clientes antigos podem mostrar os responsáveis e prazos junto com a conversa. A seção conta no limite de 100 mil caracteres e comporta até 80 tarefas. Nenhuma permissão nova de banco é necessária. A agenda considera somente as conversas já carregadas. Use **Carregar mais conversas** para ampliar a lista.

A demonstração e a sessão visitante são temporárias. Use **Baixar TXT** antes de sair se precisar guardar uma cópia. Os efeitos ficam nas preferências do navegador. A transcrição depende das permissões locais e dos modelos do Whisper. O som ao entrar pode ser bloqueado pelo navegador.

## Antes de vender

- Validar com duas contas reais autorizadas a sincronização, as regras do Firestore e o retorno do login no Windows. Verificar também permissões de áudio e instalação em aparelhos físicos.
- Testar com usuários se conseguem ir do primeiro acesso a uma ata pronta ou à primeira revisão sem ajuda. Medir tempo, tarefas concluídas e retorno ao produto com consentimento.
- Validar disposição a pagar antes de definir preço. Esta atualização não ativa cobrança, renovação, envio de convites nem restrições de plano.
