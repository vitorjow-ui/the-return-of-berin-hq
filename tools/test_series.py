"""Regressões de navegação entre séries. API simulada, sem publicar avaliações."""
import json
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

base = os.environ.get("NS_URL", "http://127.0.0.1:4179/")
origins = "video-berin-origens-episodio-01"
second = "video-berin-origens-episodio-02"
third = "video-berin-origens-episodio-03"
series = "serie-berin-origens"
catalog = json.loads((Path(__file__).resolve().parents[1] / "catalogo.json").read_text())
origins_videos = sorted((v for v in catalog["videos"] if v["series"] == series and v.get("number")), key=lambda v: v["number"])
origins_count = len(origins_videos)
latest_origins = origins_videos[-1]["id"]
reviews = {}
requests = []


def review_api(route):
    key = route.request.url.split("/episodios/")[-1].split("/")[0]
    requests.append((route.request.method, key))
    if route.request.method == "POST":
        reviews[key] = route.request.post_data_json
        route.fulfill(json={"saved": True})
        return
    own = reviews.get(key)
    route.fulfill(json={"total": int(bool(own)), "average": own["stars"] if own else None,
                        "comments": [], "next": None, "own": own})


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM", "/usr/bin/chromium"))
    context = browser.new_context(service_workers="block", reduced_motion="reduce")
    context.add_init_script("localStorage.setItem('netscape-tour-seen','1')")
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("https://berin-avaliacoes.vitor-jow.chatgpt.site/episodios/**", review_api)
    page.route("**/*.m3u8", lambda route: route.abort())
    page.route("**/*.mp4*", lambda route: route.abort())
    page.goto(base + "#episodios")
    expect(page.locator(".episode-group:visible")).to_have_count(3)
    expect(page.locator(".video-card:visible")).to_have_count(7 + origins_count)
    expect(page.locator(".series-extras:visible")).to_have_count(0)
    assert page.locator('.episode-group[data-series="serie-berin"] [data-kind="episodio"] .card-link').evaluate_all("links => links.map(a => a.hash)") == [f"#video-episodio-{n}" for n in range(1,7)]
    page.locator("#series-filter").select_option(series)
    expect(page).to_have_url(base + "#episodios/" + series)
    expect(page.locator(".video-card:visible")).to_have_count(origins_count)
    page.locator("#video-filter").select_option("trailer")
    expect(page.locator("#episode-empty")).to_be_visible()
    expect(page.locator(".video-card:visible")).to_have_count(0)
    page.locator("#series-filter").select_option("serie-berin")
    expect(page.locator(".video-card:visible .card-link")).to_have_attribute("href", "#trailer")
    page.locator("#video-filter").select_option("todos")
    expect(page.locator(".video-card:visible")).to_have_count(8)
    page.locator("#series-filter").select_option("todos")
    expect(page.locator(".video-card:visible")).to_have_count(11 + origins_count)

    page.locator("#video-filter").select_option("filme")
    expect(page.locator(".video-card:visible .card-link")).to_have_attribute("href", "#video-episodio-1101")
    page.goto(base + "#serie-berin-filme")
    expect(page.locator("#serie-berin-filme-feature-play")).to_have_text("Assistir ao filme")
    expect(page.locator("#serie-berin-filme-feature-play")).to_have_attribute("href", "#video-episodio-1101")
    page.goto(base + "#video-episodio-1101")
    expect(page.locator("#screen-series")).to_have_text("Berin: O Filme")
    expect(page.locator("#screen-title")).to_have_text("Parte 1")
    expect(page.locator("#play-next-bar")).to_be_hidden()
    expect(page.locator("#player")).to_have_attribute("src", catalog["videos"][-1]["path"])

    page.goto(base + "#" + series)
    expect(page.locator("#" + series)).to_have_class("billboard")
    expect(page.locator(".video-card:visible")).to_have_count(origins_count)
    expect(page.locator("#" + series + " .feature-meta")).to_contain_text(f"{origins_count} episódios em vídeo")
    expect(page.locator("#" + series + ' a[href="#trailer"]')).to_have_count(0)
    expect(page.locator("#all-series-episodes")).to_have_attribute("href", "#episodios/" + series)
    page.get_by_role("button", name="Detalhes de O Incêndio de Lumbridge").click()
    expect(page.locator("#info-meta")).to_contain_text("The Berin Origens")
    expect(page.locator("#info-hq")).to_have_attribute("href", "hq-origens/#ep-01")
    page.locator("#info-play").click()
    expect(page.locator("#screen-series")).to_have_text("The Berin Origens")
    expect(page.locator("#embedded-captions")).to_be_visible()
    expect(page.locator("#reviews")).to_be_visible()
    expect(page.locator("#review-fields")).to_be_enabled()
    page.locator('input[name="stars"][value="3"]').check()
    page.locator("#review-comment").fill("Teste local de Origens")
    page.locator("#review-submit").click()
    expect(page.locator("#review-status")).to_have_text("Sua avaliação foi publicada.")
    assert ("POST", "berin-origens-episodio-01") in requests
    assert "1" not in reviews
    page.locator("#auto-next").uncheck()
    page.locator("#player").dispatch_event("ended")
    expect(page.locator("#next-video")).to_have_attribute("href", "#" + second)
    page.locator("#next-video").click()
    expect(page.locator("#screen-title")).to_have_text("O Duque das Sombras")
    expect(page.locator("#review-comment")).to_have_value("")
    expect(page.locator("#embedded-captions")).to_be_visible()
    page.locator("#player").dispatch_event("ended")
    expect(page.locator("#next-video")).to_have_attribute("href", "#" + third)
    page.locator("#next-video").click()
    expect(page.locator("#screen-title")).to_have_text("O Mago e o Arqueiro")
    expect(page.locator("#review-comment")).to_have_value("")
    expect(page.locator("#embedded-captions")).to_be_visible()
    for episode in origins_videos[3:]:
        page.locator("#player").dispatch_event("ended")
        expect(page.locator("#next-video")).to_have_attribute("href", "#" + episode["id"])
        page.locator("#next-video").click()
        expect(page.locator("#screen-title")).to_have_text(episode["title"])
        expect(page.locator("#embedded-captions")).to_be_visible()
    page.locator("#player").dispatch_event("ended")
    expect(page.locator("#up-next")).to_be_hidden()
    expect(page.locator("#back-series")).to_be_visible()
    page.locator("#back-series").click()
    expect(page).to_have_url(base + "#" + series)
    page.get_by_role("button", name="Detalhes de O Duque das Sombras").click()
    expect(page.locator("#info-hq")).to_have_attribute("href", "hq-origens/#ep-04")
    page.locator("#info-close").click()
    page.get_by_role("button", name="Detalhes de O Mago e o Arqueiro").click()
    expect(page.locator("#info-hq")).to_have_attribute("href", "hq-origens/#ep-10")
    page.locator("#info-close").click()
    page.goto(base + "#minisserie")
    expect(page.locator(".home-releases a[href='#" + latest_origins + "']")).to_be_visible()

    page.goto(base + "#video-episodio-1")
    expect(page.locator("#review-fields")).to_be_enabled()
    expect(page.locator("#review-comment")).to_have_value("")
    expect(page.locator("#screen-series")).to_have_text("The Return of Berin")
    page.locator("#auto-next").uncheck()
    page.locator("#player").dispatch_event("ended")
    expect(page.locator("#next-video")).to_have_attribute("href", "#video-episodio-2")
    page.locator("#close-screen").click()
    expect(page).to_have_url(base + "#serie-berin")

    page.evaluate("""values => localStorage.setItem('netscape-watch-v1', JSON.stringify(values))""", {
        "video-episodio-2": {"time": 100, "duration": 429, "updated": 1},
        origins: {"time": 80, "duration": 204, "updated": 2},
    })
    page.goto(base + "#" + series)
    page.reload()
    expect(page.locator("#" + series + " .feature-play")).to_contain_text("Continuar episódio 1")
    page.goto(base + "#serie-berin")
    expect(page.locator("#feature-play")).to_contain_text("Continuar episódio 2")
    page.goto(base + "#minisserie")
    expect(page.locator("#retomar .personal-card")).to_have_count(2)
    expect(page.locator("#retomar .personal-card").first).to_contain_text("The Berin Origens")
    page.locator("#retomar .personal-card").first.locator(".remove-resume").click()
    expect(page.locator("#retomar .personal-card")).to_have_count(1)
    expect(page.locator("#retomar .personal-card")).to_contain_text("The Return of Berin")
    page.evaluate("key => localStorage.setItem('netscape-finished-v1', JSON.stringify({[key]:100}))", origins)
    page.goto(base + "#" + series)
    page.reload()
    expect(page.locator("#" + series + " .feature-play")).to_have_text("Assistir ao episódio 2")
    page.goto(base + "#serie-berin")
    expect(page.locator("#feature-play")).to_contain_text("Continuar episódio 2")

    page.goto(base + "#busca")
    page.locator("#query").fill("Episódio 01")
    expect(page.locator("#busca > .personal-grid > article")).to_have_count(3)
    labels = page.locator("#busca > .personal-grid small").all_text_contents()
    assert any("The Return of Berin" in label for label in labels)
    assert any("The Berin Origens" in label for label in labels)
    page.locator("#query").fill("Berin Origens")
    expect(page.locator('#found-series a[href="#serie-berin-origens"]')).to_be_visible()
    expect(page.locator("#busca > .personal-grid > article")).to_have_count(origins_count)
    page.locator("#include-hqs").check()
    expect(page.locator('#found-comics a[href="#hqs/serie-berin-origens"]')).to_be_visible()
    page.locator(f'#busca .save-item[data-save="{origins}"]').click()
    page.goto(base + "#lista")
    expect(page.locator("#lista .personal-card")).to_contain_text("The Berin Origens")
    page.locator(f'#lista a[href="#{origins}"]').click()
    page.locator("#close-screen").click()
    expect(page).to_have_url(base + "#lista")
    page.goto(base + "#hqs")
    expect(page.locator('#hqs .comic-cover[href="#hqs/serie-berin-origens"]')).to_be_visible()
    page.goto(base + "#serie-aninha")
    expect(page.locator("#serie-aninha .release-state")).to_have_text("Em breve")
    expect(page.locator("#episodios")).to_be_hidden()

    for width in [320,390,768,1440]:
        page.set_viewport_size({"width":width,"height":900})
        for route in ["minisserie", series,"serie-berin","episodios", "episodios/" + series,"hqs","busca"]:
            page.goto(base + "#" + route)
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), (width, route, "overflow")
        for route in [series,"episodios"]:
            page.goto(base + "#" + route)
            page.screenshot(path=f"/tmp/netscape-{route}-{width}.png",full_page=True)
    assert not errors, errors
    browser.close()
    print("PASS séries, filtros, detalhes/HQ, avaliações, progresso separado, busca/lista, player e layout em 4 larguras")
