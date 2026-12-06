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

### Séries, episódios e HQs

Todas as séries disponíveis usam o mesmo modelo de página, gerado pelo catálogo. A aba `#episodios` agrupa os episódios por série. `#episodios/<id-da-serie>` mantém o filtro em um link compartilhável. Trailers e especiais ficam na seção de extras da própria série.

- `id` de vídeo é único no catálogo e permanece estável para preservar progresso, lista e avisos. `number` só define a ordem dentro de `series`. O gerador rejeita séries, vídeos e números duplicados na mesma série.
- `comic.path` e `comic.episodes` descrevem a HQ, cuja contagem aparece como capítulos. Essa contagem nunca representa vídeos publicados.
- `hq` aponta para os capítulos do leitor original. `hqUrl` liga um vídeo ao capítulo de outro leitor, como `hq-origens/#ep-01`. Sem esses campos, os detalhes não oferecem um link de capítulo.
- `art.wide` e `art.mobile` permitem artes de destaque específicas. Sem elas, a página utiliza a capa da própria série.
- `reviewKey` precisa ser único entre todos os vídeos. As chaves antigas `1` a `6` e `trailer` preservam as avaliações de The Return of Berin. Origens usa `berin-origens-episodio-01`. Antes de habilitar uma nova chave no catálogo, publique sua inclusão em `publishedCatalogEpisodes` no serviço de avaliações. Novas séries usam registros próprios em `catalog_reviews`.
- `captions` é uma faixa opcional de legendas. `captionsEmbedded: true` informa que as legendas já estão incluídas no vídeo, como no primeiro episódio de Origens.

Verificação de navegação: `CHROMIUM=/usr/bin/chromium python tools/test_series.py`, com o site servido em `http://127.0.0.1:4179/` ou definido em `NS_URL`. O teste simula a API de avaliações, sem publicar comentários reais. A continuidade da série original é conferida por `tools/test_continuity.py`.

### Catálogo de quadrinhos

A aba `#hqs` mostra apenas as coleções. Cada HQ abre em `#hqs/<id-da-serie>`, com sua lista de capítulos e seu botão de leitura. Coleções maiores são divididas em grupos de dez, acessíveis também por `#hqs/<id-da-serie>/<grupo>`.

Declare `comic.chapters` no catálogo com `id` estável, `number`, `href` e, quando conhecido, `title`. O campo `image` é opcional para os cartões de busca e lista. O gerador confere IDs, ordem e contagem. `comic.progressKey` e `comic.progressOffset` permitem preservar o histórico de cada leitor sem misturá-lo ao progresso dos vídeos.

The Return of Berin mantém as rotas `#episodio-1` a `#episodio-6` e seu histórico anterior. Origens mantém `hq-origens/#ep-01` a `#ep-40`, salva o último capítulo aberto e separa o guia de personagens em `hq-origens/#extras`.

Execute `python tools/test_comics.py` para verificar catálogo, grupos, leitores, volta aos capítulos, histórico independente e layouts de 320 a 1440 pixels. As imagens da HQ são simuladas nesse teste de navegação.
