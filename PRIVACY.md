# Privacidade

Ao usar o cofre do aplicativo instalado, conversas, legendas, autorização operacional, perguntas, respostas, anotações, índices e grafos ficam no cofre local. O produto não inclui integração de analytics. A IA envia os trechos recuperados ao serviço Ollama em loopback. Instalar ou atualizar modelos pode exigir Internet por meio do instalador ou do próprio Ollama.

No espaço de conversas online, no site ou no aplicativo instalado, o Firebase Authentication processa o login. O Cloud Firestore recebe os títulos e o texto das conversas que o usuário autenticado salva. As regras de acesso limitam cada conversa ao ID da conta verificada. Os textos no Firestore não têm criptografia de ponta a ponta pelo Recall. No modo visitante, os dados ficam na memória da sessão. O cofre do desktop não é enviado automaticamente.

Ao gerar um resumo ou fazer uma pergunta na versão web, o Recall envia ao Gemini o texto que está aberto e a pergunta digitada. A transcrição por áudio no instalador usa o Whisper no próprio dispositivo. Em usos profissionais, o responsável pelo tratamento deve verificar se o envio à nuvem é permitido para aquele conteúdo.

Informe os participantes e obtenha a autorização aplicável antes de captar. O registro do aplicativo guarda a data da confirmação, o tipo de captura e a versão do texto aceito pelo operador. Dados fictícios podem ser descartados encerrando a demonstração.

Antes de usar informações pessoais, inclusive dados de saúde, valide os requisitos da LGPD, as normas profissionais, o fundamento para tratamento, a autorização dos participantes, o período de guarda e a revisão das saídas. O Recall oferece apoio documental. Diagnóstico e decisões profissionais cabem a pessoas qualificadas.

Na edição PWA, o Service Worker mantém no cache apenas arquivos públicos identificados no build. A aplicação usa cache de memória para os documentos do Firestore. O Firebase Auth mantém a sessão do titular no navegador até a saída. Em um aparelho compartilhado, use **Sair da conta**. O modo visitante é temporário. Um arquivo de exportação ou backup salvo pelo usuário continua no local escolhido, inclusive após logout ou exclusão da conta.

Em **Meu perfil**, o titular pode exportar seus dados em JSON legível, recuperar transcrições e excluir a conta mediante reautenticação. O Recall guarda as conversas até exclusão individual ou da conta. A exclusão da conta bloqueia novas gravações, remove conversas e preferências e solicita a remoção da identidade no Authentication. Permanece um marcador técnico com o UID e um booleano para bloquear gravações atrasadas. O operador pode removê-lo depois de verificar a exclusão da identidade e a expiração das credenciais emitidas. Backups externos, logs de infraestrutura e regras institucionais de retenção têm administração própria.
