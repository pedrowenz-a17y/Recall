# Privacidade

## Rascunhos durante a transcrição

No Windows, com uma conta persistente e a extensão 0.5.4, o Recall guarda no cofre SQLCipher o texto, horários, fonte, título, código do paciente e marcações. A cópia entra nos backups criptografados do cofre. O salvamento final, a recuperação ou o descarte removem o rascunho ativo. O banco conserva um identificador aleatório para impedir que uma requisição atrasada recrie o rascunho.

No site e na PWA, o texto da captura normal com conta fica no armazenamento local do perfil do navegador até salvar ou descartar, inclusive após sair da conta. O Recall separa as contas na interface e não cifra esse armazenamento. Use um perfil exclusivo e protegido. Em equipamento compartilhado, prefira a revisão temporária. Limpar os dados do site apaga as cópias locais.

Os rascunhos automáticos não incluem áudio e não são enviados ao Firebase. A fala ainda em processamento pode se perder após uma interrupção. A opção de guardar mídia ao salvar uma conversa é separada.

## Atualização de 13/12/2026

O histórico do estúdio inclui a versão inicial da transcrição, notas, conversas com o assistente, trechos citados de outras fontes, versões de relatórios e mapa. Esses dados podem continuar no navegador após sair de uma conta. As chaves por usuário separam perfis na interface, sem criptografar o armazenamento local. O backup JSON também contém esses dados. Ao excluir uma fonte, verifique as citações, relatórios, links compartilhados e exportações que contenham cópias. Mascarar uma cópia não apaga o original.

O compartilhamento por link exige a chave separada. A cópia pode ser reenviada e não tem expiração ou revogação. O responsável pelo serviço deve informar o contato em privacidade.json e avaliar finalidade, base legal, consentimento aplicável, retenção e eventual transferência internacional antes de usar dados pessoais sensíveis. Para avaliação, use exemplos fictícios.

## Cópias locais na nova versão web

O processamento de fala ocorre no aparelho. O modelo automático pode exigir download. Na revisão normal, o áudio de captura fica temporariamente em memória por até 30 minutos de gravação. Se a pessoa optar por guardar a mídia ao salvar na conta, o IndexedDB guarda uma cópia neste perfil de navegador. Em importações de vídeo essa cópia inclui a imagem original. A cópia não integra o backup JSON nem é cifrada pelo Recall. Use **Remover áudio deste navegador** antes de sair de um dispositivo compartilhado. Limpar dados do site também elimina preferências e cópias locais.

A lixeira e o arquivo são locais. A exclusão definitiva do texto é uma operação separada. O backup inclui conversas arquivadas e na lixeira, motivos de conexão e filtros personalizados. Proteja cópias, exportações e área de transferência. O modo **Só revisar e copiar** não cria cópia persistente de áudio, rascunho nem histórico no Recall. A verificação regulatória e clínica continua pendente.

Ao usar o cofre do aplicativo instalado, conversas, legendas, autorização operacional, perguntas, respostas, anotações, índices e grafos ficam no cofre local. O produto não inclui integração de analytics. A IA envia os trechos recuperados ao serviço Ollama em loopback. Instalar ou atualizar modelos pode exigir Internet por meio do instalador ou do próprio Ollama.

No espaço de conversas online, no site ou no aplicativo instalado, o Firebase Authentication processa o login. O Cloud Firestore recebe os títulos e o texto das conversas que o usuário autenticado salva. As regras de acesso limitam cada conversa ao ID da conta verificada. Os textos no Firestore não têm criptografia de ponta a ponta pelo Recall. No modo visitante, os dados ficam na memória da sessão. O cofre do desktop não é enviado automaticamente.

A consulta extrativa e as exportações locais funcionam sem Gemini. Quando habilitados, o assistente e a geração de relatórios na nuvem podem transmitir a pergunta, os trechos de fontes escolhidas e o contexto de interações anteriores ao provedor após autorização. Confira o conteúdo antes de enviar. Interromper a resposta pode não cancelar o processamento ou o custo no servidor.

Informe os participantes e obtenha a autorização aplicável antes de captar. O registro do aplicativo guarda a data da confirmação, o tipo de captura e a versão do texto aceito pelo operador. Dados fictícios podem ser descartados encerrando a demonstração.

Antes de usar informações pessoais, inclusive dados de saúde, valide os requisitos da LGPD, as normas profissionais, o fundamento para tratamento, a autorização dos participantes, o período de guarda e a revisão das saídas. O Recall oferece apoio documental. Diagnóstico e decisões profissionais cabem a pessoas qualificadas.

Na edição PWA, o Service Worker mantém no cache apenas arquivos públicos identificados no build. A aplicação usa cache de memória para os documentos do Firestore. O Firebase Auth mantém a sessão do titular no navegador até a saída. Em um aparelho compartilhado, use **Sair da conta**. O modo visitante é temporário. Um arquivo de exportação ou backup salvo pelo usuário continua no local escolhido, inclusive após logout ou exclusão da conta.

Em **Meu perfil**, o titular pode exportar seus dados em JSON legível, recuperar transcrições e excluir a conta mediante reautenticação. O Recall guarda as conversas até exclusão individual ou da conta. A exclusão da conta bloqueia novas gravações, remove conversas e preferências e solicita a remoção da identidade no Authentication. Permanece um marcador técnico com o UID e um booleano para bloquear gravações atrasadas. O operador pode removê-lo depois de verificar a exclusão da identidade e a expiração das credenciais emitidas. Backups externos, logs de infraestrutura e regras institucionais de retenção têm administração própria.
