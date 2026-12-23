import type { TourPage } from '../../shared/tour'

export const captureTour: TourPage = {
  id: 'capture',
  label: 'Transcrever áudio',
  steps: [
    {
      target: 'capture-source', title: 'De onde vem o áudio?', place: 'Transcrever áudio → Fonte de áudio',
      body: 'Use Microfone para falar ou Arquivo para uma gravação pronta. Em uma reunião, escolha Som do PC e inclua seu microfone se quiser registrar sua voz.'
    },
    {
      target: 'capture-model', title: 'Escolha o modelo', place: 'Transcrever áudio → Modelo de transcrição',
      body: 'Para português, experimente o Whisper Small. Em Configurações de áudio, confira o idioma e teste o microfone se for usá-lo. O primeiro uso pode exigir download.'
    },
    {
      target: 'capture-permission', title: 'Decida como revisar', place: 'Transcrever áudio → Só revisar e copiar',
      body: 'Só revisar e copiar abre uma revisão temporária sem rascunho. Para manter o texto, salve ou baixe o TXT antes de fechar. Transcreva apenas com autorização.'
    },
    {
      target: 'capture-prepare', title: 'Comece quando estiver pronto', place: 'Transcrever áudio → Botão de transcrição',
      body: 'Ao vivo, confirme a autorização, prepare o modelo e escolha Iniciar captura. Para uma chamada, compartilhe o áudio da aba. Com um arquivo, o botão já inicia a transcrição.'
    }
  ]
}

export const reviewTour: TourPage = {
  id: 'review',
  label: 'Revisão temporária',
  steps: [
    {
      target: 'review-text', title: 'Confira a transcrição', place: 'Revisão → Texto para revisão',
      body: 'Corrija nomes, datas e números diretamente no texto. Se houver trechos marcados, use Ir ao próximo trecho para conferi-los um a um.'
    },
    {
      target: 'review-actions', title: 'Guarde o texto', place: 'Revisão → Opções abaixo do texto',
      body: 'Baixe o TXT e guarde o arquivo em local protegido. Se Salvar conversa estiver disponível, confira o título e autorize o envio do texto à conta antes de salvar.'
    },
    {
      target: 'review-discard', title: 'Antes de fechar', place: 'Revisão → Descartar e fechar',
      body: 'A revisão não cria rascunho automático. Descartar e fechar apaga as edições. Antes de confirmar, confira se o arquivo baixado ou a cópia tem o texto completo.'
    }
  ]
}

export const profileTour: TourPage = {
  id: 'profile',
  label: 'Meu perfil',
  steps: [
    {
      target: 'profile-save', title: 'Ajuste suas preferências', place: 'Meu perfil → Salvar perfil',
      body: 'Edite seu nome, escolha o tema e decida se quer receber avisos de atualização. Use Salvar perfil para aplicar as mudanças.'
    },
    {
      target: 'profile-export', title: 'Faça um backup', place: 'Meu perfil → Exportar meus dados',
      body: 'A exportação reúne conversas, preferências e dados deste navegador. O áudio fica de fora. O arquivo não tem criptografia própria, então guarde-o em local protegido.'
    },
    {
      target: 'profile-restore', title: 'Recupere conversas', place: 'Meu perfil → Recuperar conversas do backup',
      body: 'Selecione o JSON de um backup do Recall. A recuperação preserva seu perfil e as conversas existentes e combina os dados locais.'
    },
    {
      target: 'profile-migrate', title: 'Traga conversas do Windows', place: 'Meu perfil → Migrar do cofre local',
      body: 'Exporte as conversas em JSON no Recall para Windows. Selecione os arquivos aqui e, com autorização, copie os textos para a conta. Confira o resultado em Conversas.'
    }
  ]
}
