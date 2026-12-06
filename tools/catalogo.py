"""Atualiza as regiões editoriais de index.html a partir de catalogo.json."""
import json
import re
from html import escape
from pathlib import Path

root = Path(__file__).resolve().parents[1]
data = json.loads((root / "catalogo.json").read_text())
series, videos = data["series"], data["videos"]
esc = escape


def count(series_id):
    return sum(v.get("number", 0) > 0 and v["series"] == series_id for v in videos)


def cover(s):
    name, image, key = map(esc, [s["title"], s["cover"], s["id"]])
    state = "" if s["available"] else '<span class="release-state">Em breve</span>'
    total = count(s["id"])
    label = "1 episódio" if total == 1 else f"{total} episódios"
    action = "Ver episódio" if total == 1 else "Ver episódios"
    foot = f'<span>{label}</span><b>{action} →</b>' if s["available"] else '<span>Conhecer a série →</span>'
    premise = f'<p class="cover-premise">{esc(s["synopsis"])}</p>' if not s["available"] and s["synopsis"] else ""
    if comic := s.get("comic"):
        foot += f'<span>HQ · {int(comic["episodes"])} episódios</span>'
    sizes = "(max-width:680px) 91vw, 31vw" if s["available"] else "(max-width:680px) 44vw, 31vw"
    return f'''<a class="series-cover {"" if s["available"] else "forthcoming"}" href="#{key}">
      <img src="{image}-520.webp" srcset="{image}-320.webp 320w, {image}-520.webp 520w, {image}-640.webp 640w" sizes="{sizes}" width="640" height="900" alt="">
      <div class="cover-copy">{state}<h3>{name}</h3>{premise}{foot}</div></a>'''


def feature(s):
    synopsis = esc(s["synopsis"])
    special = next((v for v in videos if v["series"] == s["id"] and v.get("kind") == "especial"), None)
    bonus = f'<a class="button secondary" href="#{esc(special["id"])}">Assistir ao especial</a>' if special else ""
    return f'''<picture class="billboard-art"><source id="feature-mobile" media="(max-width:680px)"><img id="feature-art" alt="" width="1920" height="800"></picture>
      <div class="billboard-copy"><a class="catalog-back" href="#minisserie">← Catálogo de séries</a><p class="billboard-series">Minissérie · Fantasia sombria</p>
      <h1 id="hero-title">{esc(s["title"])}</h1><p id="feature-meta">{count(s["id"])} episódios</p>
      <p id="feature-synopsis">{synopsis}</p><div class="feature-actions">
      <a class="button primary" id="feature-play" href="#{videos[0]["id"]}">Começar pelo episódio 1</a>
      {bonus}<a class="feature-secondary" href="#trailer">Ver trailer</a><button class="series-save" data-save="{s["id"]}">Salvar na minha lista</button></div></div>'''


def profile(s):
    key = esc(s["id"])
    text = f'<p class="premise">{esc(s["synopsis"])}</p>' if s["synopsis"] else ""
    state = "" if s["available"] else '<p class="release-state">Em breve</p>'
    links = ""
    if s["available"]:
        entries = sorted((v for v in videos if v["series"] == s["id"] and v.get("number")), key=lambda v: v["number"])
        links = "".join(f'<a class="button primary" href="#{esc(v["id"])}">Assistir ao episódio {v["number"]}</a>' for v in entries)
    if comic := s.get("comic"):
        links += f'<a class="button secondary" href="{esc(comic["path"], quote=True)}">Ler HQ · {int(comic["episodes"])} episódios</a>'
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
    rating_key = n if n else "trailer" if v["id"] == "trailer" else None
    rating = f'<p class="card-rating" data-rating-episode="{rating_key}"></p>' if rating_key and v.get("reviews", True) else ""
    return f'''<article class="video-card" data-kind="{esc(kind)}" data-series="{esc(v["series"])}"><a class="card-link" href="#{esc(v["id"])}">
      <div class="still"><img data-src="assets/{image}.webp" loading="lazy" width="480" height="270" alt=""><span class="thumb-play" aria-hidden="true">▶</span><span class="duration">{esc(v["duration"])}</span></div>
      <div class="card-caption"><p class="overline">{esc(label)}</p><h3>{esc(v["title"])}</h3>
      <p class="watch-state"></p><p class="description">{esc(v["synopsis"])}</p>{rating}</div></a></article>'''


target = root / "index.html"
html = target.read_text()
serialized = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")
for marker, body in {
    "catalog-data": f'<script type="application/json" id="catalog-data">{serialized}</script>',
    "covers": "\n".join(map(cover, series)),
    "feature": feature(series[0]),
    "upcoming": "\n".join(map(profile, series[1:])),
    "episodes": "\n".join(map(episode, videos)),
}.items():
    pattern = rf"(<!-- {marker} -->).*?(<!-- /{marker} -->)"
    html, matches = re.subn(pattern, lambda m: m[1] + "\n" + body + "\n" + m[2], html, flags=re.S)
    assert matches == 1, marker
target.write_text(html)
