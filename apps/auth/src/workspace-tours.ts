import type { TourPage } from '../../shared/tour'

export const conversationsTour: TourPage = {
  id:'conversations', label:'Conversas', steps:[
    {target:'search-list', title:'Encontre uma conversa', place:'Conversas → Buscar conversas',
      body:'Busque pelo título ou por um trecho. Se você veio de Ferramentas, abra uma conversa para usá-la na ferramenta escolhida.'},
    {target:'import-text', title:'Traga um texto pronto', place:'Conversas → Importar texto',
      body:'Escolha um arquivo de texto ou de legendas. O editor permite conferir o conteúdo e corrigir o título antes de salvar.'},
    {target:'new-text', title:'Comece do zero', place:'Conversas → Nova conversa',
      body:'Abra o editor para escrever ou colar uma transcrição. Quando a lista estiver vazia, você também pode explorar os exemplos para praticar.'}
  ]
}
export const editorTour: TourPage = {
  id:'text', label:'Transcrição', steps:[
    {target:'edit-title',title:'Dê um título à conversa',place:'Transcrição → Título',
      body:'Use um título fácil de encontrar pela busca. Evite incluir nomes e dados pessoais desnecessários.'},
    {target:'edit-text',title:'Confira o que foi dito',place:'Transcrição → Texto',
      body:'Edite diretamente no texto. Confira números, nomes e trechos sinalizados. Use Baixar TXT para manter uma cópia autorizada.'},
    {target:'edit-tools',title:'Explore as outras abas',place:'Transcrição → Mais',
      body:'Abra Resumo, Mapa mental ou Relatórios para trabalhar com o texto. Em Mais há outras ferramentas. Cada aba tem seu próprio tutorial.'},
    {target:'edit-assistant',title:'Consulte o texto',place:'Transcrição → Recall Assistant',
      body:'Abra o assistente para encontrar uma fala nas fontes escolhidas. Confira a resposta no trecho original.'},
    {target:'save-text',title:'Confirme o salvamento',place:'Transcrição → Salvar conversa',
      body:'Ao salvar na conta, confirme a autorização e espere a confirmação. Como visitante, baixe uma cópia antes de sair. Fechar a edição pode descartar alterações.'}
  ]
}
export const searchTour: TourPage = {
  id:'search',label:'Busca',steps:[
    {target:'search-term',title:'Pesquise em todo o Recall',place:'Buscar → Busca global',
      body:'Digite parte de uma fala, um título ou uma etiqueta. A busca inclui as conversas carregadas e comandos como Abrir configurações.'},
    {target:'search-help',title:'Escolha um resultado',place:'Buscar → Resultados',
      body:'Use as setas para percorrer os resultados e Enter para abrir. Confira se escolheu uma conversa ou um comando antes de confirmar.'}
  ]
}
export const settingsTour: TourPage = {
  id:'settings',label:'Configurações',steps:[
    {target:'pref-reading',title:'Ajuste a leitura',place:'Configurações → Geral',
      body:'Oculte trechos da lista, aumente o texto e organize os títulos em ordem alfabética. Aqui também é possível reativar os tutoriais concluídos.'},
    {target:'pref-motion',title:'Escolha o movimento',place:'Configurações → Animações',
      body:'Ajuste as animações do início e da entrada. Para uma interface mais tranquila, reduza o movimento.'},
    {target:'pref-device',title:'Prepare a transcrição',place:'Configurações → Áudio e dados',
      body:'Defina o idioma padrão do Whisper e confira os atalhos e o espaço usado neste navegador.'},
    {target:'pref-privacy',title:'Veja onde ficam os dados',place:'Configurações → Privacidade e LGPD',
      body:'Confira o que fica neste dispositivo, o que vai para a conta e como excluir seus registros.'}
  ]
}
export const assistantTour: TourPage = {
  id:'assistant',label:'Recall Assistant',steps:[
    {target:'chat-source',title:'Confira as fontes',place:'Recall Assistant → Chats e fontes',
      body:'Escolha quais conversas serão consultadas. Confira a seleção antes de enviar uma pergunta.'},
    {target:'chat-question',title:'Faça uma pergunta',place:'Recall Assistant → Pergunta ao Recall',
      body:'Na busca local, use palavras da conversa. Se optar pelo Gemini, leia a autorização de envio antes de confirmar. Confira as citações no texto original.'}
  ]
}

export const chooseSourceTour:TourPage={
  id:'choose-source',label:'Escolher conversa',steps:[
    {target:'search-list',title:'Qual conversa você quer usar?',place:'Ferramentas → Escolha uma conversa',
      body:'Procure pelo título ou por uma palavra do texto. Abra um resultado para ver a ferramenta escolhida e seu tutorial.'},
    {target:'import-text',title:'Trabalhe com outro texto',place:'Escolha uma conversa → Importar texto',
      body:'Se ainda não tiver uma conversa, importe uma transcrição e escolha a aba no editor. Também dá para praticar com os exemplos quando a lista está vazia.'}
  ]
}
export const emptyToolTour:TourPage={
  id:'empty-tool',label:'Preparar texto',steps:[
    {target:'text-tab',title:'Adicione a transcrição',place:'Editor → Transcrição',
      body:'Abra Transcrição e digite ou cole o texto que deseja analisar. O guia não modifica o conteúdo.'},
    {target:'edit-tools',title:'Escolha uma ferramenta',place:'Editor → Abas',
      body:'Depois de inserir o texto, volte à ferramenta. Você verá um passo a passo específico para ela.'}
  ]
}
export const prepareLinksTour:TourPage={
  id:'prepare-links',label:'Conexões',steps:[
    {target:'links-source',title:'O que é uma conexão?',place:'Conexões → Conversas salvas',
      body:'Conexões permite relacionar duas conversas salvas e comparar os assuntos. Para começar, guarde os textos que você tem autorização para salvar.'},
    {target:'save-text',title:'Guarde esta conversa',place:'Editor → Salvar conversa',
      body:'Confira o título e o texto antes de salvar. Depois, reabra a conversa em Conexões para ver como comparar os registros. No modo visitante, a sessão é temporária.'}
  ]
}
