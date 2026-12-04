# Segurança

## Proteções implementadas

- O núcleo abre o banco com SQLCipher e verifica a disponibilidade do cifrador. A senha fica com o usuário e não é persistida pelo Recall. As migrações são transacionais. O banco usa chaves estrangeiras, diário padrão e arquivos temporários SQLite em memória.
- O bloqueio encerra a sessão do banco, revoga o pareamento e solicita cancelamento de respostas e resumos ativos. Mapas e comparações descartam a resposta se a sessão mudou. A demonstração usa uma sessão SQLCipher em memória independente.
- A ponte de captura escuta apenas em IPv4 loopback. Cada solicitação exige origem correspondente ao ID autorizado no Chrome, token de pareamento, versão, sessão e sequência verificadas. Há limites de corpo e de eventos. A confirmação ocorre depois do commit.
- A extensão só acessa Google Meet e a ponte local. A observação começa após ação explícita do operador. O worker mantém token e metadados em armazenamento de sessão. Legendas em trânsito usam memória.
- O HTTP de desenvolvimento escuta em loopback e valida Host e Origin. Use o desktop nativo para validar a integração e o isolamento do WebView.
- A recuperação de IA ocorre apenas sobre trechos da conversa selecionada. A resposta do modelo é interpretada como dado e as referências são aceitas apenas dentro do conjunto recuperado. Skills não recebem ferramentas de shell, rede, leitura de arquivos ou exportação automática.
- O backup mantém o arquivo cifrado. A restauração valida senha, integridade, esquema e chaves estrangeiras e usa uma operação que preserva um cofre preexistente.

## Limitações e condições de uso

- Até terminar a validação profissional, regulatória e de segurança, use dados fictícios. O build Windows, a validação clínica e a revisão independente de ameaças têm estado próprio no relatório de implementação.
- A criptografia protege dados em repouso. A sessão desbloqueada, o sistema operacional, capturas de tela, arquivos exportados e backups copiados exigem proteção adicional. TXT, JSON, o grafo exportado e a mídia original seguem a proteção do destino escolhido.
- A confirmação de captura é a declaração do operador. Mudanças nos participantes e nas estruturas internas do Meet exigem convenções de operação e validação adicional.
- Uma referência válida indica que o trecho pertence ao contexto recuperado. A precisão de cada afirmação depende da conferência humana. Um serviço diferente do Ollama pode ocupar a mesma porta no computador.
- A exclusão remove dados lógicos do cofre atual. Backups, cópias exportadas e snapshots do sistema seguem seus próprios ciclos. Rotação de chave, recuperação de senha, políticas automáticas de retenção e bloqueio por inatividade permanecem pendentes.
