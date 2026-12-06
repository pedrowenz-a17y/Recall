# Roadmap

Consulte [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) para ver a evidência atual.

1. Verificar o app e o instalador NSIS gerado em um Windows limpo e preparar a assinatura.
2. Validar a extensão em reuniões fictícias autorizadas, com layouts e idiomas representativos.
3. Testar geração, embeddings, resumos e mapas com um modelo Ollama real.
4. Expandir importação local de mídia, documentos, comparação entre conversas e recuperação.
5. Validar retenção, proteção do cofre, desempenho e requisitos profissionais antes do uso com dados reais.

## Próximas atualizações do Recall

| Ordem | Entrega | Critério para avançar |
| --- | --- | --- |
| 0.2 · Áudio local | Whisper multilíngue incluído no instalador, áudio de uma aba e microfone, revisão e salvamento no cofre | Testar uma chamada fictícia em cada plataforma no Windows, com fones. Conferir as duas vozes, pausa, retomada e ausência de áudio de outras abas. |
| 0.2.1 · Confiabilidade | Tratar problemas encontrados nesses dois testes | Reproduzir cada falha com uma amostra fictícia e acrescentar um teste que falhe antes da correção. |
| 0.3 · Qualidade em português | Whisper Small Q5_1 avaliado em 20 gravações públicas em português | Medir o atraso no computador da cliente e a precisão em uma conversa fictícia de duas pessoas. |
| 0.4 · Distribuição | Assinar o instalador e validar a atualização de uma versão anterior | Abrir um cofre de teste após a atualização e conferir a extensão instalada. |

Para economizar tokens de desenvolvimento, abra uma tarefa por linha com o sintoma, os arquivos afetados e o critério de aceite. Registre o resultado em IMPLEMENTATION_STATUS.md e reutilize a mesma amostra fictícia na próxima rodada. A transcrição do Whisper roda no computador e não consome créditos de API.
