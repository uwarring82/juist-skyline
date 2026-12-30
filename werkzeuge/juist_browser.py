"""Prüfung der 1×-Karte mit und ohne WebGL, Startseite und Dateien."""

import os
from pathlib import Path
import tempfile

from playwright.sync_api import sync_playwright
from rundgang_test import adresse, DOCS


def teste(browser, url, breite, webgl):
    fehler = []
    p = browser.new_page(viewport={"width": breite, "height": 850}, reduced_motion="reduce",
                         service_workers="block")
    # Der Software-Renderer in CI kann für den ersten 3D-Aufbau länger brauchen.
    p.set_default_timeout(90_000)
    p.on("pageerror", lambda e: fehler.append(str(e)))
    if webgl:
        p.goto(url + "1x/")
    else:
        p.goto(url + "index.html")
        p.locator(".startlinks a[href='1x/']").click()
    p.wait_for_url(url+"1x/")
    p.wait_for_selector("#platten rect")
    assert p.locator("#linie").is_visible()
    assert p.locator("#plan").is_visible()
    assert "314 Teile" in p.inner_text("#stand")
    assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")
    p.click("#ufer")
    assert p.locator("#linie").is_hidden()
    p.click("#anfang")
    assert len(p.locator("#teile button").all()) == 3
    assert "3 von 314" in p.inner_text("#stand")
    p.locator("#teile button").first.click()
    assert p.locator("#plan").get_attribute("viewBox") != "0 0 98 24"
    p.click("#plus")
    assert p.input_value("#schritt") == "2"
    assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")
    if p.is_enabled("#ende"):
        p.click("#ende")
    assert p.locator("#anleitung").is_hidden()
    if webgl:
        p.click("#modell")
        p.wait_for_selector("#raum canvas")
        assert p.locator("#plan").is_hidden()
        p.click("#anfang")
        p.locator("#teile button").first.click()
        assert p.locator("#teile button[aria-pressed=true]").count() == 1
        p.click("#reset")
        assert p.locator("#teile button[aria-pressed=true]").count() == 0
        p.click("#karte")
        assert p.locator("#raum").is_hidden() and p.locator("#plan").is_visible()
    else:
        p.wait_for_function("document.getElementById('modell').textContent==='Kein WebGL'")
        assert p.is_disabled("#modell")
    if p.is_enabled("#ende"):
        p.click("#ende")
    with tempfile.TemporaryDirectory() as temp:
        for name in ("juist-1x.ldr", "pick-a-brick.csv", "plan.json", "stabilitaet.json"):
            with p.expect_download() as ev:
                p.click(f'a[href="1x/{name}"]')
            z = Path(temp)/name
            ev.value.save_as(z)
            assert z.read_bytes() == (DOCS/"1x"/name).read_bytes()
    assert not fehler, fehler
    print(breite, "px · WebGL", webgl, "· Karte, Schritte und vier Downloads geprüft")
    p.close()


if __name__ == "__main__":
    with adresse() as url, sync_playwright() as pw:
        for breite, gpu in [(390, False), (1280, True)]:
            browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"),
                args=["--enable-unsafe-swiftshader"] if gpu else ["--disable-webgl"])
            teste(browser, url, breite, gpu)
            browser.close()
