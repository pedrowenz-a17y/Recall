# Recall · Da voz ao texto

[Assistir à página em movimento](Recall-Landing.mp4) · [Baixar a atualização para o Firebase Hosting](Recall-SaaS-PWA.zip) · [Instruções](README.md)

![Página inicial com o título centralizado e a onda do Recall](landing.png)

## A mudança

A página anterior dividia a tela entre o título e um conjunto de barras metálicas. Agora a frase “Sua voz, em texto.” ocupa o centro. A onda cruza a tela e se abre ao rolar para revelar a primeira fala de uma conversa fictícia. O exemplo logo abaixo mostra a mesma fala em quatro formatos. No mapa, escolha **Teste de microfones** para voltar ao instante 00:37 da transcrição.

| Tela | Antes | Agora |
| --- | --- | --- |
| Computador | [Abertura anterior](landing-antes.png) | [Abertura](landing.png) · [Revelação](revelacao.png) · [Mapa](demonstracao.png) |
| Celular | [Abertura anterior](landing-antes-mobile.png) | [Abertura](landing-mobile.png) · [Rodapé](rodape.png) |
| Tablet | — | [Abertura](landing-tablet.png) |

![Onda aberta com a frase sobre a gravação do episódio](revelacao.png)

## Direção visual

Analisei as fichas, imagens, exemplos de código e os cinco protótipos locais do pacote Creative Web References, incluindo o exemplo separado de shader. As imagens do pacote são estudos autorais. A comparação usa esses estudos e as capturas fornecidas pelo responsável pelo Recall.

- A referência principal foi o estudo de Lando Norris. O recorte que revela uma segunda camada inspirou a passagem do sinal de áudio à frase escrita. A tipografia Inter variável em escala grande e o laranja sobre grafite mantêm o foco na mensagem e na ação **Criar conta**.
- Do estudo de Igloo veio a mudança de profundidade conforme a rolagem. A primeira tela fica fixa enquanto as duas metades da fita se afastam. A frase aparece inteira antes da próxima seção. [Veja o movimento de ida e volta](Recall-Fita.mp4).
- Do estudo de Lusion veio a resposta localizada ao ponteiro. A luz e a inclinação acompanham o movimento com suavização. No toque, o gesto continua disponível para navegar.
- Os estudos de Tsitsipas e Arnav ajudaram a avaliar a escala do objeto e a quantidade de detalhes. A composição final preserva espaço livre em volta do texto. O [rodapé](rodape-desktop.png) separa aplicativo, recursos, informações e autoria.

## Como testar

Abra `/` no navegador para ver a apresentação sem vinheta. O botão **Entrar** e o app instalado abrem `/app`. **Criar conta** abre `/app?signin=register`. A abertura do app respeita as preferências da pessoa. O exemplo público usa dados fictícios, oferece PDF e dispensa login. A demonstração em vídeo foi gravada na versão de produção servida localmente, sem áudio.

A onda usa Canvas 2D, com menos barras em telas pequenas e limite de resolução. A animação busca cerca de 30 quadros por segundo e para fora da tela ou em uma aba oculta. Com movimento reduzido, a onda fica estática. Sem Canvas há uma alternativa em CSS. O título, os links e o exemplo permanecem em HTML. Sem JavaScript, a página oferece orientação básica.

## Atualização de 13 de dezembro

A abertura foi verificada em 13 tamanhos de janela. Passaram 15 testes web, incluindo três novos casos que medem a posição da fita e o avanço da página no computador e no celular em ambas as orientações.

## Verificações da versão de 12 de dezembro

- Compilação web e desktop, checagem TypeScript e 16 testes unitários passaram.
- Passaram 12 testes web de PWA, navegação e captura, além de três cenários de conta em ambiente de teste. Foram verificados teclado, menu móvel, PDF, preferências, instalação opcional e retorno às conversas.
- O Chromium com WebGL desativado exibiu a página em larguras de 320, 360, 390, 768, 820, 1024, 1440 e 1920 px. Nessas verificações não houve rolagem horizontal, erros de console ou violações detectadas pelo axe nas regras WCAG 2 A, AA e 2.1 AA selecionadas.
- Passaram 13 testes de desktop com cofre isolado. Em uma execução separada, o teste opcional de integração da extensão expirou ao aguardar o service worker do Chrome. A extensão fica fora do pacote web.
- O download do Chromium pelo Playwright retornou HTTP 403. Os testes usaram o Chromium do Linux. As verificações automáticas não garantem conformidade completa. Faltam testes em aparelhos físicos, Safari e contas reais.

[Arquivos alterados](arquivos-alterados.txt) · [Estado da implementação](../IMPLEMENTATION_STATUS.md) · [Integridade dos arquivos](SHA256SUMS)

O ZIP contém a versão web compilada, a configuração de Hosting e um script para Windows. A publicação no Firebase é uma etapa separada. Nenhuma regra, coleção ou configuração de autenticação foi publicada.
