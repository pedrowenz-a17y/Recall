# Diagnóstico

- **A interface diz que o núcleo está indisponível.** No modo navegador, confira a execução do Rust e do Vite. Abra o endereço com `127.0.0.1`, conforme o README. Garanta que as portas 47641 e 5173 estejam livres antes de iniciar.
- **A ponte de captura está indisponível.** Confira se há outro processo na porta 47642 e execute apenas uma instância do Recall. Encerre somente processos próprios.
- **A extensão parou de enviar legendas.** Confira o pareamento e o indicador na aba da reunião. Ative as legendas do Meet manualmente. Mudanças na interface, idioma e modo de exibição podem exigir atualização do adaptador.
- **O Ollama não lista modelos.** Verifique se o serviço responde no endereço local configurado e se há um modelo baixado. Confira se o modelo instalado segue o formato de resposta estruturada da API do Ollama.
- **O cofre não abre.** Confira senha, integridade do arquivo e versão do Recall. Preserve o arquivo atual. Para testar um backup, use um novo caminho de cofre ou uma instalação isolada.
- **A compilação desktop falha.** Execute `npm run desktop -- info` para ver as dependências nativas. O build da interface e o núcleo Rust podem ser testados independentemente.
