"""Run against a locally served NetScape with NS_URL and optionally CHROMIUM."""
import os
from playwright.sync_api import expect, sync_playwright

base = os.environ.get("NS_URL", "http://127.0.0.1:4179/")
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.environ.get("CHROMIUM"))
    page = browser.new_page(reduced_motion="reduce")
    page.goto(base + "#serie-berin")
    primary = page.locator("#feature-play")
    expect(primary).to_have_attribute("href", "#video-episodio-1")
    page.evaluate("""localStorage.setItem('netscape-watch-v1', JSON.stringify({
        'video-episodio-2': {time:100, duration:429, updated:1}
    }))""")
    page.reload()
    expect(primary).to_contain_text("Continuar episódio 2")
    page.goto(base + "#minisserie")
    expect(page.locator("#retomar a")).to_have_attribute("href", "#video-episodio-2")
    page.locator(".remove-resume").click()
    expect(page.locator("#retomar")).to_be_hidden()
    page.evaluate("""localStorage.setItem('netscape-finished-v1',
        JSON.stringify({'video-episodio-1': 1}))""")
    page.reload()
    expect(page.locator("#retomar a")).to_have_attribute("href", "#video-episodio-2")
    page.goto(base + "#serie-berin")
    expect(primary).to_have_text("Assistir ao episódio 2")
    page.evaluate("""localStorage.setItem('netscape-finished-v1',
        JSON.stringify(Object.fromEntries([1,2,3,4,5].map(i=>['video-episodio-'+i,i]))))""")
    page.reload()
    expect(primary).to_have_text("Assistir ao episódio 6")
    expect(primary).to_have_attribute("href", "#video-episodio-6")
    page.evaluate("""localStorage.setItem('netscape-finished-v1',
        JSON.stringify(Object.fromEntries([1,2,3,4,5,6].map(i=>['video-episodio-'+i,i]))))""")
    page.reload()
    expect(primary).to_have_text("Rever desde o início")
    browser.close()
