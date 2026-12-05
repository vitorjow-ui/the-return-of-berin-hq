# The Return of Berin — HQ

Leitor HTML responsivo da HQ de Victor Garcia. Repositório separado de `vitorjow-ui/berinscape`, que não foi modificado nesta migração.

## Conteúdo recuperado

Em 12/11/2026, os arquivos `episode1.jpg` a `episode4.jpg` e suas quatro capas foram baixados do site autenticado https://quadro-hq-victor.alivewasp36.chatgpt.site/ pela exportação de assets do navegador, sem regeneração ou substituição das imagens. O leitor original apresenta uma imagem consolidada por episódio. Títulos preservados: O despertar; A dívida dos deuses; O arqueiro e o ladrão; O preço da honra.

O leitor HTML foi recriado. Inclui leitura vertical, seleção de episódio, navegação, zoom, tela cheia quando suportada e memória do último episódio no navegador.

## Episódio 05

O consolidado `The_Return_of_Berin_Episodio_05_Completo_Webtoon.png` foi fornecido diretamente pelo autor nesta conversa em 12/11/2026. O original tem 1024 × 12288 pixels e excede o limite de envio por arquivo do GitHub. Foi dividido sem perdas em `episode5-part1.png` e `episode5-part2.png`, cada um com 1024 × 6144 pixels, para leitura contínua. A divisão preserva todos os pixels e sua ordem. Título: O preço de um deus. A biblioteca usa o próprio consolidado como miniatura, sem capa gerada.

SHA-256: `bbd116931a1e8caaed10629ae10621ad0d7ebe0a256d1d3dbc0c139c094536f4`.

## Conferência editorial

- Conferir as quatro imagens recuperadas com os originais aprovados; não se afirma validação editorial independente.

Os cinco episódios estão disponíveis. Nenhum episódio substituto foi criado.

## Hospedagem

GitHub Pages: branch `main`, pasta `/ (root)`. Todos os caminhos de assets são relativos, compatíveis com `/the-return-of-berin-hq/`.

## Direitos

Nenhuma licença de redistribuição foi adicionada. A publicação autorizada pelo autor não implica licença aberta das imagens ou da história.

## Catálogo do NetScape

Edite as séries e os vídeos em `catalogo.json`. A ordem das séries determina a ordem das capas. O campo `number` identifica episódios e define a sequência de reprodução. Uma série anunciada usa `available: false` e só recebe uma sinopse depois da aprovação editorial.

Execute `python3 tools/catalogo.py` e inclua o `index.html` gerado no mesmo commit. Para conferir o app, use um servidor HTTP na raiz. O aplicativo mantém a lista e o histórico no navegador. Atualize a versão do cache em `sw.js` ao alterar arquivos do aplicativo para entregar a nova versão às instalações existentes.
