"""Atualiza as regiões editoriais de index.html a partir de catalogo.json."""
import json
import re
from html import escape
from pathlib import Path

root = Path(__file__).resolve().parents[1]
data = json.loads((root / "catalogo.json").read_text())
series, videos = data["series"], data["videos"]
esc = escape

# Reject ambiguous episode identities before generating navigation and progress UI.
assert len({s["id"] for s in series}) == len(series), "Série duplicada"
assert len({v["id"] for v in videos}) == len(videos), "Vídeo duplicado"
assert all(v["series"] in {s["id"] for s in series} for v in videos), "Série desconhecida"
numbered = [(v["series"], v["number"]) for v in videos if v.get("number")]
assert len(set(numbered)) == len(numbered), "Número de episódio repetido na mesma série"
review_keys = [v["reviewKey"] for v in videos if v.get("reviewKey")]
assert len(set(review_keys)) == len(review_keys), "Chave de avaliação compartilhada entre vídeos"
comic_ids = []
for show in series:
    if comic := show.get("comic"):
        chapters = comic["chapters"]
        assert len(chapters) == comic["episodes"], "Contagem de capítulos divergente"
        assert [c["number"] for c in chapters] == list(range(1,len(chapters)+1)), "Ordem de capítulos inválida"
        comic_ids.extend(c["id"] for c in chapters)
assert len(set(comic_ids)) == len(comic_ids), "ID de capítulo duplicado"


def episode_count(total):
    return "1 episódio em vídeo" if total == 1 else f"{total} episódios em vídeo"


def count(series_id):
    return sum(v.get("number", 0) > 0 and v["series"] == series_id for v in videos)


def cover(s):
    name, image, key = map(esc, [s["title"], s["cover"], s["id"]])
    trailer = next((v for v in videos if v["series"] == s["id"] and v.get("kind") == "trailer"), None)
    state = "" if s["available"] else '<span class="release-state">Estreia em janeiro de 2027</span>' if trailer and s["id"] == "serie-last-scape" else '<span class="release-state">Em breve</span>'
    total = count(s["id"])
    label = "Filme · Parte 1" if s.get("kind") == "filme" else episode_count(total)
    action = "Ver filme" if s.get("kind") == "filme" else "Ver episódio" if total == 1 else "Ver episódios"
    foot = f'<span>{label}</span><b>{action} →</b>' if s["available"] else '<span>Ver trailer →</span>' if trailer else '<span>Conhecer a série →</span>'
    premise = f'<p class="cover-premise">{esc(s["synopsis"])}</p>' if not s["available"] and s["synopsis"] else ""
    if comic := s.get("comic"):
        foot += f'<span>HQ · {int(comic["episodes"])} capítulos</span>'
    sizes = "(max-width:680px) 44vw, 32vw"
    return f'''<a class="series-cover {"" if s["available"] else "forthcoming"}" href="#{key}">
      <img src="{image}-520.webp" srcset="{image}-320.webp 320w, {image}-520.webp 520w, {image}-640.webp 640w" sizes="{sizes}" width="640" height="900" {"fetchpriority=low" if s["available"] else "loading=lazy"} decoding="async" alt="">
      <div class="cover-copy">{state}<h4>{name}</h4>{premise}{foot}</div></a>'''


def main_slider():
    editorial = [
        ("serie-last-scape", "Live action", "Janeiro de 2027", None),
        ("serie-berin-origens", "Nova série", "O início da lenda",
         "Após o incêndio de Lumbridge, Berin descobre o que se esconde por trás das promessas de reconstrução."),
        ("serie-berin", "Fantasia sombria", "A lenda desperta", None),
    ]
    featured = {s["id"]: s for s in series if s["available"] or any(v["series"] == s["id"] and v.get("kind") == "trailer" for v in videos)}
    slides, dots = [], []
    for key, label, tagline, teaser in editorial:
        if key not in featured:
            continue
        s = featured[key]
        n = len(slides)
        title = esc(s["title"])
        art = s.get("art", {"wide": s["cover"] + "-640.webp", "mobile": s["cover"] + "-640.webp"})
        source = f'<source media="(max-width:680px)" srcset="{esc(art["mobile"])}">' if art["mobile"] != art["wide"] else ""
        priority = 'fetchpriority="high"' if n == 0 else 'fetchpriority="low"'
        episodes = sorted((v for v in videos if v["series"] == key and v.get("number")), key=lambda v: v["number"])
        trailer = next((v for v in videos if v["series"] == key and v.get("kind") == "trailer"), None) if s.get("trailerFirst") else None
        if not episodes and not trailer:
            continue
        episode_href = esc(episodes[0]["id"]) if episodes else ""
        call = "Assistir ao filme" if s.get("kind") == "filme" else "Assistir ao episódio 1"
        primary = f'<a class="button primary" href="#{esc(trailer["id"])}">Ver trailer</a>' if trailer else f'<a class="button primary" href="#{episode_href}">{call}</a>'
        secondary = f'<a class="button secondary" href="#{episode_href}">Assistir ao episódio 1</a>' if trailer else f'<a class="button secondary" href="#{key}">Sobre a série</a>'
        if trailer and not episodes:
            primary = f'<a class="button primary" href="#{esc(trailer["id"])}">Ver trailer</a>'
            secondary = f'<a class="button secondary" href="#{key}">Sobre o filme</a>'
        elif s.get("kind") == "filme" and trailer:
            primary = f'<a class="button primary" href="#{episode_href}">{"Acesso restrito" if episodes[0].get("locked") else "Assistir à Parte 1"}</a>' 
            secondary = f'<a class="button secondary" href="#{esc(trailer["id"])}">Ver trailer</a>'
        slides.append(f'''<article class="main-slide" data-main-slide data-feature="{key}" id="main-slide-{n}"{' inert' if n else ' data-active'} aria-labelledby="main-slide-title-{n}">
          <picture class="main-slide-art">{source}<img src="{esc(art["wide"])}" alt="" {priority} decoding="async"></picture>
          <div class="main-slide-copy">
            <p class="main-slide-kicker"><span>{esc(label)}</span> {esc(tagline)}</p>
            <h2 id="main-slide-title-{n}">{title}</h2>
            <p class="main-slide-teaser">{esc(teaser or s["synopsis"])}</p>
            <div class="main-slide-actions">
              {primary}
              {secondary}
            </div>
          </div>
        </article>''')
        dots.append(f'<button class="main-slide-dot" type="button" data-main-index="{n}" aria-label="{title}" aria-controls="main-slide-{n}"{" aria-current=true" if n == 0 else ""}><span></span></button>')
    if not slides:
        return ""
    controls = '<div class="main-slide-controls" data-main-controls hidden><div class="main-slide-dots">' + "".join(dots) + '</div><button class="main-slide-rotation" type="button" data-main-rotation aria-label="Pausar rotação" title="Pausar rotação"><span data-rotation-icon aria-hidden="true">Ⅱ</span></button></div>' if len(slides) > 1 else ""
    return '<section class="main-slider" aria-label="Séries em destaque" data-main-slider>' + "".join(slides) + controls + '</section>'


def home_releases():
    cards = []
    for key in ("serie-last-scape", "serie-berin-origens", "serie-berin"):
        show = next((s for s in series if s["id"] == key), None)
        trailer = next((v for v in videos if v["series"] == key and v.get("kind") == "trailer"), None)
        latest = max((v for v in videos if v["series"] == key and v.get("number")), key=lambda v: v["number"], default=None) if show and show["available"] else trailer
        if not show or not latest:
            continue
        title, route = esc(latest["title"]), esc(latest["id"])
        poster = esc(latest["poster"])
        category = "Trailer" if latest.get("kind") == "trailer" else "Filme" if show.get("kind") == "filme" else f'EP {int(latest["number"]):02}'
        cards.append(f"""<a class="home-release" href="#{route}">
          <div class="home-release-art"><img src="assets/thumb-{poster}.webp" width="480" height="270" loading="lazy" decoding="async" alt="">
            <span class="home-release-play" aria-hidden="true"><svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor"><path d="M5 3v10l8-5z"></path></svg></span><span class="home-release-duration">{esc(latest["duration"])}</span>
          </div>
          <div class="home-release-copy"><p>{esc(show["title"])} · {category}</p><h3>{title}</h3></div>
        </a>""")
    if not cards:
        return ""
    return '<section class="series-wrap home-releases" aria-labelledby="home-release-title"><div class="home-shelf-head"><h2 id="home-release-title">Últimos lançamentos</h2><a href="#episodios">Ver todos <span aria-hidden="true">→</span></a></div><div class="home-release-grid">' + "".join(cards) + '</div></section>'


def feature(s):
    synopsis = esc(s["synopsis"])
    key = esc(s["id"])
    legacy = s["id"] == "serie-berin"
    ident = lambda name: name if legacy else key + "-" + name
    entries = sorted((v for v in videos if v["series"] == s["id"] and v.get("number")), key=lambda v: v["number"])
    assert entries, f"Série disponível sem episódios: {key}"
    special = next((v for v in videos if v["series"] == s["id"] and v.get("kind") == "especial"), None)
    bonus = f'<a class="button secondary" href="#{esc(special["id"])}">Assistir ao especial</a>' if special else ""
    trailer = next((v for v in videos if v["series"] == s["id"] and not v.get("number") and v.get("kind", "trailer") == "trailer"), None)
    trailer_first = bool(trailer and s.get("trailerFirst") and s.get("kind") != "filme")
    intro = f'<a class="button primary" href="#{esc(trailer["id"])}">Ver trailer</a>' if trailer_first else ""
    episode_style = "secondary" if trailer_first else "primary"
    label = "Filme com acesso restrito" if entries[0].get("locked") else "Parte 1 disponível" if s.get("kind") == "filme" else episode_count(len(entries))
    call = "Acesso restrito" if entries[0].get("locked") else "Assistir ao filme" if s.get("kind") == "filme" else "Começar pelo episódio 1"
    extra = f'<a class="feature-secondary" href="#{esc(trailer["id"])}">Ver trailer</a>' if trailer and not trailer_first else ""
    if comic := s.get("comic"):
        extra += f'<a class="feature-secondary" href="{esc(comic["path"])}">Ler HQ · {int(comic["episodes"])} capítulos</a>'
    art = s.get("art", {"wide": s["cover"] + "-640.webp", "mobile": s["cover"] + "-640.webp"})
    return f'''<section hidden class="billboard" id="{key}" aria-labelledby="{ident("hero-title")}">
      <picture class="billboard-art"><source id="{ident("feature-mobile")}" data-art="{esc(art["mobile"])}" media="(max-width:680px)"><img id="{ident("feature-art")}" data-art="{esc(art["wide"])}" alt="" width="1920" height="800"></picture>
      <div class="billboard-copy"><a class="catalog-back" href="#minisserie">← Catálogo de séries</a><p class="billboard-series">{esc(s.get("format", "Série"))} · Fantasia sombria</p>
      <h1 id="{ident("hero-title")}">{esc(s["title"])}</h1><p class="feature-meta" id="{ident("feature-meta")}">{label} · Português</p>
      <p class="feature-synopsis" id="{ident("feature-synopsis")}">{synopsis}</p><div class="feature-actions">
      {intro}<a class="button {episode_style} feature-play" id="{ident("feature-play")}" href="#{esc(entries[0]["id"])}">{call}</a>
      {bonus}{extra}<button class="series-save" data-save="{key}">Salvar na minha lista</button></div></div></section>'''


def profile(s):
    key = esc(s["id"])
    text = f'<p class="premise">{esc(s["synopsis"])}</p>' if s["synopsis"] else ""
    state = "" if s["available"] else '<p class="release-state">Em breve</p>'
    trailer = next((v for v in videos if v["series"] == s["id"] and v.get("kind") == "trailer"), None)
    links = f'<a class="button primary" href="#{esc(trailer["id"])}">Ver trailer</a>' if trailer else ""
    if trailer and s["id"] == "serie-last-scape": state = '<p class="release-state">Estreia em janeiro de 2027</p>'
    if comic := s.get("comic"):
        links += f'<a class="button secondary" href="{esc(comic["path"], quote=True)}">Ler HQ · {int(comic["episodes"])} capítulos</a>'
    save = f'<button class="button {"secondary" if links else "primary"} series-save" data-save="{key}">Salvar na minha lista</button>'
    actions = f'<div class="feature-actions">{links}{save}</div>' if links else save
    return f'''<section id="{key}" class="upcoming-profile" hidden><div class="profile-poster"><img data-poster="{esc(s["cover"])}" alt="" width="640" height="900"></div>
      <div class="profile-copy"><a class="catalog-back" href="#minisserie">← Catálogo de séries</a>{state}
      <h1>{esc(s["title"])}</h1>{text}{actions}</div></section>'''


def episode(v):
    image = esc(v["poster"])
    n = v.get("number")
    kind = "episodio" if n else v.get("kind", "trailer")
    label = "Trailer" if kind == "trailer" else v["label"]
    rating_key = esc(v.get("reviewKey", ""))
    rating = f'<p class="card-rating" data-rating-episode="{rating_key}"></p>' if rating_key and v.get("reviews", True) else ""
    return f'''<article class="video-card" data-kind="{esc(kind)}" data-series="{esc(v["series"])}"><a class="card-link" href="#{esc(v["id"])}">
      <div class="still"><img data-src="assets/{image}.webp" loading="lazy" width="480" height="270" alt=""><span class="thumb-play" aria-hidden="true">▶</span><span class="duration">{esc(v["duration"])}</span></div>
      <div class="card-caption"><p class="overline">{esc(label)}</p><h3>{esc(v["title"])}</h3>
      <p class="watch-state"></p><p class="description">{esc(v["synopsis"])}</p>{rating}</div></a></article>'''


def episode_group(s):
    entries = [v for v in videos if v["series"] == s["id"]]
    if not entries:
        return ""
    regular = sorted((v for v in entries if v.get("number")), key=lambda v: v["number"])
    extras = [v for v in entries if not v.get("number")]
    key = esc(s["id"])
    body = '<div class="video-grid" data-video-section="episodios">' + "\n".join(map(episode, regular)) + '</div>'
    if extras:
        heading = "Trailer oficial" if s.get("trailerFirst") else "Trailers e especiais"
        bonus_body = f'<div class="series-extras"><h4>{heading}</h4><div class="video-grid extras-grid">' + "\n".join(map(episode, extras)) + '</div></div>'
        body = bonus_body + body if s.get("trailerFirst") else body + bonus_body
    return f'''<section class="episode-group" data-series="{key}" aria-labelledby="group-{key}">
      <div class="episode-group-head"><h3 id="group-{key}"><a href="#{key}">{esc(s["title"])}</a></h3><p>{("Estreia em janeiro de 2027" if s["id"] == "serie-last-scape" and not regular else "Filme · Parte 1" if s.get("kind") == "filme" else episode_count(len(regular)))}</p></div>
      {body}</section>'''


def comic_cover(s):
    key, title, cover = map(esc, [s["id"], s["title"], s["cover"]])
    total = len(s["comic"]["chapters"])
    return f'''<a class="comic-cover" href="#hqs/{key}">
      <img src="{cover}-520.webp" width="640" height="900" loading="lazy" alt="">
      <div><p class="overline">HQ · {total} capítulos</p><h2>{title}</h2><p class="comic-cover-action">Ver capítulos</p><p class="comic-cover-progress" data-comic-progress="{key}" hidden></p></div></a>'''


def comic_collection(s):
    key, title = esc(s["id"]), esc(s["title"])
    comic = s["comic"]
    chapters = comic["chapters"]
    count = len(chapters)
    pages = (count + 9) // 10
    controls = ""
    if pages > 1:
        controls = '<nav class="chapter-ranges" aria-label="Grupos de capítulos">' + "".join(
            f'<a href="#hqs/{key}/{p}" data-comic-page="{p}" aria-label="Capítulos {(p-1)*10+1} a {min(p*10,count)}">{(p-1)*10+1:02}–{min(p*10,count):02}</a>'
            for p in range(1,pages+1)) + '</nav>'
    links = ""
    for ch in chapters:
        n = ch["number"]
        heading = esc(ch.get("title", f"Capítulo {n:02}"))
        label = f'Capítulo {n:02}' if ch.get("title") else 'Ler capítulo'
        links += f'''<article class="comic-card" data-comic-key="{esc(ch["id"])}" data-chapter="{n}" data-page="{(n-1)//10+1}">
          <a class="comic chapter-link" href="{esc(ch["href"])}"><span class="chapter-number" aria-hidden="true">{n:02}</span><div><p class="overline">{label}</p><h3>{heading}</h3><p class="chapter-status"></p></div></a></article>'''
    extra = ""
    if item := comic.get("extras"):
        extra = f'<aside class="comic-extras"><div><p class="overline">Extras da HQ</p><h3>{esc(item["title"])}</h3><p>{esc(item["description"])}</p></div><a class="button secondary" href="{esc(item["href"])}">Ver guia</a></aside>'
    resume_id = ' id="resume"' if key == "serie-berin" else ""
    return f'''<section class="comic-collection" data-comic-series="{key}" hidden aria-labelledby="comic-title-{key}">
      <a class="comic-back" href="#hqs">← Catálogo de quadrinhos</a>
      <header class="comic-collection-header"><img src="{esc(s["cover"])}-320.webp" width="160" height="225" loading="lazy" alt="">
      <div><p class="overline">HQ · {count} capítulos</p><h1 id="comic-title-{key}">{title}</h1><p class="comic-intro">{esc(s["synopsis"])}</p>
      <div class="feature-actions"><a class="button primary comic-resume"{resume_id} href="{esc(chapters[0]["href"])}"><span>Começar pelo capítulo 1</span></a><a class="feature-secondary" href="#{key}">Ver série em vídeo</a></div></div></header>
      <div class="chapter-list-head"><h2>Capítulos</h2><p class="chapter-range-status" role="status"></p></div>{controls}
      <div class="chapter-grid">{links}</div>{extra}</section>'''


target = root / "index.html"
html = target.read_text()
serialized = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")
for marker, body in {
    "catalog-data": f'<script type="application/json" id="catalog-data">{serialized}</script>',
    "main-slider": main_slider(),
    "home-releases": home_releases(),
    "covers": "\n".join(
        f'<section class="catalog-group" aria-labelledby="catalog-{slug}"><h3 id="catalog-{slug}">{title}</h3>'
        + '<div class="catalog-cards">' + "\n".join(cover(s) for s in series if s["available"] == available)
        + '</div></section>'
        for available, slug, title in [(True, "now", "Disponíveis agora"), (False, "soon", "Em breve")]
        if any(s["available"] == available for s in series)
    ),
    "feature": "\n".join(feature(s) for s in series if s["available"]),
    "upcoming": "\n".join(profile(s) for s in series if not s["available"]),
    "series-options": '<option value="todos">Todas as séries</option>' + "\n".join(f'<option value="{esc(s["id"])}">{esc(s["title"])}</option>' for s in series if s["available"] or any(v["series"] == s["id"] and v.get("kind") == "trailer" for v in videos)),
    "episodes": "\n".join(map(episode_group, series)),
    "comic-covers": "\n".join(comic_cover(s) for s in series if s.get("comic")),
    "comic-collections": "\n".join(comic_collection(s) for s in series if s.get("comic")),
}.items():
    pattern = rf"(<!-- {marker} -->).*?(<!-- /{marker} -->)"
    html, matches = re.subn(pattern, lambda m: m[1] + "\n" + body + "\n" + m[2], html, flags=re.S)
    assert matches == 1, marker
target.write_text(html)
