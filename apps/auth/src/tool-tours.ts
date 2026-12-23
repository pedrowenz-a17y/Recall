import type { TourPage } from '../../shared/tour'
import type { View } from './views'

// A tool can change its controls without changing tabs (e.g. report preview).
// The same step points to the corresponding control in each state.
export const toolTours: Record<Exclude<View, 'text'>, TourPage> = {
  summary: {
    id: 'summary', label: 'Resumo',
    steps: [
      { target: 'insight-source', title: 'Confira um destaque', place: 'Resumo → Trecho',
        body: 'O resumo reúne trechos da transcrição. Selecione uma fala para voltar ao texto original e conferir o contexto.' },
      { target: 'summary-actions', title: 'Encontre os combinados', place: 'Resumo → Decisões e tarefas',
        body: 'Ative o filtro para ver possíveis decisões e tarefas. Confira quem ficou responsável e desative o filtro para voltar aos destaques.' },
      { target: 'insight-download', title: 'Guarde a seleção', place: 'Resumo → Baixar TXT',
        body: 'Baixe os trechos do filtro atual em um arquivo de texto. Se o resultado estiver vazio, desative o filtro primeiro.' },
    ],
  },
  reports: {
    id: 'reports', label: 'Relatórios',
    steps: [
      { target: 'reports-model', title: 'Escolha o formato', place: 'Relatórios → Modelo',
        body: 'Dê um nome ao relatório e escolha um modelo, como Reunião. Ajuste o detalhamento. Se já abriu a prévia, use Alterar opções para voltar.' },
      { target: 'reports-sources', title: 'Delimite o conteúdo', place: 'Relatórios → Fontes',
        body: 'Em Fontes, use a conversa inteira ou apenas trechos marcados. Confira as fontes na prévia. Só autorize o envio ao Gemini se tiver permissão.' },
      { target: 'reports-sections', title: 'Revise as seções', place: 'Relatórios → Seções',
        body: 'Marque as seções desejadas antes de gerar a prévia. Nela, edite o texto, ajuste a ordem e retire dados pessoais desnecessários.' },
      { target: 'reports-build', title: 'Exporte o documento', place: 'Gerar prévia → PDF ou DOCX',
        body: 'Clique em Gerar prévia e confira o documento. Na parte superior da prévia, escolha PDF para compartilhar ou DOCX para continuar editando no Word.' },
    ],
  },
  skills: {
    id: 'skills', label: 'Skills',
    steps: [
      { target: 'skills-category', title: 'Escolha uma categoria', place: 'Skills → Categoria',
        body: 'Filtre por Pesquisa, Revisão, Análise ou Exportação para encontrar uma ferramenta. Escolha Todas para ver a lista completa.' },
      { target: 'skills-example', title: 'Experimente uma Skill', place: 'Skills → Ferramentas locais',
        body: 'Selecione uma ferramenta para ver o resultado abaixo da lista. Para localizar uma fala, escolha Pesquisa e depois Buscar citações.' },
      { target: 'skills-result', title: 'Confira o resultado', place: 'Skills → Resultado da ferramenta',
        body: 'Em Buscar citações, digite um termo e clique em uma fala para conferir a origem. Revise o resultado antes de copiar ou exportar.' },
    ],
  },
  links: {
    id: 'links', label: 'Conexões',
    steps: [
      { target: 'links-source', title: 'Escolha outra conversa', place: 'Conexões → Selecionar conversa',
        body: 'Você precisa de duas conversas salvas. Abra uma delas e selecione a outra aqui. Se a lista estiver vazia, confira se já existe uma conexão.' },
      { target: 'links-compare', title: 'Identifique pontos em comum', place: 'Conexões → Comparar termos',
        body: 'Compare os textos neste dispositivo. Se os termos sugeridos fizerem sentido, escolha Usar como motivo. Você também pode escrever o motivo e clicar em Conectar.' },
      { target: 'links-history', title: 'Reabra uma conversa ligada', place: 'Conexões → Por última alteração',
        body: 'Depois de conectar, abra outro registro pelo título abaixo do mapa. Desconectar remove só o vínculo. As conexões ficam neste navegador.' },
    ],
  },
  map: {
    id: 'map', label: 'Mapa mental',
    steps: [
      { target: 'map-branch', title: 'Explore um tópico', place: 'Mapa mental → Tópicos',
        body: 'Na lista, selecione um tópico para ler a fala correspondente. Clique no trecho abaixo do mapa para voltar à transcrição.' },
      { target: 'map-toggle', title: 'Organize as ideias', place: 'Mapa mental → Explorar mapa',
        body: 'Abra o mapa interativo para arrastar os tópicos, editar seus nomes e adicionar nós. Dê dois cliques em um tópico original para encontrar a fala.' },
      { target: 'map-download', title: 'Escolha a imagem certa', place: 'Mapa mental → Baixar PNG',
        body: 'Baixar PNG gera uma imagem dos trechos originais. Para guardar o mapa com as suas edições, use Imagem do mapa ou PDF do mapa na versão interativa.' },
    ],
  },
  timeline: {
    id: 'timeline', label: 'Linha do tempo',
    steps: [
      { target: 'timeline-count', title: 'Percorra a conversa', place: 'Linha do tempo → Trechos',
        body: 'Veja as falas na ordem da transcrição. O horário aparece quando o texto traz essa informação. Em conversas longas, use Mostrar mais no fim da lista.' },
      { target: 'insight-source', title: 'Volte à fala original', place: 'Linha do tempo → Trecho',
        body: 'Clique em um trecho para localizá-lo na transcrição. Assim você pode conferir o que veio antes e depois.' },
      { target: 'insight-download', title: 'Baixe a sequência', place: 'Linha do tempo → Baixar TXT',
        body: 'Exporte todos os trechos em ordem, inclusive os que ainda não aparecem na lista. O arquivo mantém os horários disponíveis.' },
    ],
  },
  study: {
    id: 'study', label: 'Estudar',
    steps: [
      { target: 'study-card', title: 'Complete a frase', place: 'Estudar → Ver resposta',
        body: 'Use uma transcrição com frases de quatro palavras ou mais. Tente lembrar a palavra oculta e toque no cartão para conferir a resposta.' },
      { target: 'study-progress', title: 'Planeje a revisão', place: 'Estudar → Cartões revisados',
        body: 'Depois de ver a resposta, use Rever depois para repetir o cartão nesta sessão ou Lembrei para agendar a próxima revisão. A barra acompanha seu avanço.' },
      { target: 'study-reset', title: 'Pratique de novo', place: 'Estudar → Recomeçar',
        body: 'Use Recomeçar para rever todos os cartões agora, mesmo os que estavam agendados para outro dia.' },
    ],
  },
  report: {
    id: 'report', label: 'Ata e convite',
    steps: [
      { target: 'minutes-format', title: 'Defina o formato', place: 'Ata e convite → Formato',
        body: 'Alterne entre Ata, E-mail e Markdown. Confira os pontos principais, nomes e próximos passos no texto gerado.' },
      { target: 'minutes-invite', title: 'Compartilhe com cuidado', place: 'Ata → Criar convite',
        body: 'Em Ata, crie um convite só se puder compartilhar o conteúdo. Envie link e código por canais separados. Quem tiver ambos poderá ler a cópia sem prazo de validade. O acesso não pode ser revogado.' },
      { target: 'minutes-export', title: 'Guarde uma cópia', place: 'Ata e convite → Imprimir / PDF',
        body: 'Use Copiar para colar o texto em outro aplicativo ou Baixar para salvar o arquivo. Para gerar um PDF, escolha Imprimir / PDF e selecione Salvar como PDF.' },
    ],
  },
}
