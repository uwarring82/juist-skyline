"""Optionale Browserprüfung mit Playwright. Standardmäßig lokale Dateien aus docs/."""
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import sys
import threading
from playwright.sync_api import sync_playwright

DOCS = Path(__file__).resolve().parents[1] / 'docs'
SEITE = 'sehenswertes.html'


@contextmanager
def adresse():
    if '--live' in sys.argv:
        yield 'https://uwarring82.github.io/juist-skyline/'
        return
    handler = partial(SimpleHTTPRequestHandler, directory=DOCS)
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            yield f'http://127.0.0.1:{server.server_port}/'
        finally:
            server.shutdown()


def rundgang(browser, url):
    fehler = []
    p = browser.new_page(viewport={'width': 1366, 'height': 800}, reduced_motion='reduce',
                         timezone_id='America/Denver', service_workers='block')
    p.on('pageerror', lambda e: fehler.append(str(e)))
    p.clock.install(time='2026-12-25T22:32:00Z')
    p.goto(url + SEITE)
    p.wait_for_selector('.raum canvas')
    assert p.inner_text('#zeit time') == '22:32 UTC'
    assert '23:32' in p.inner_text('#zeit small')
    assert p.locator('#auswahl a').count() == 8
    assert p.locator('.ort:visible').count() == 0
    p.click('#pins')
    p.wait_for_selector('#marken a')
    assert p.locator('#marken a:visible').count() == 8
    p.click('#marken [data-ort=kurhaus]')
    assert p.url.endswith('#kurhaus')
    for nr in range(8):
        id_ort = p.locator('#auswahl a').nth(nr).get_attribute('data-ort')
        assert p.url.endswith('#' + id_ort)
        assert p.locator('.ort:visible').count() == 1
        assert p.inner_text('#titel') == p.inner_text(f'#{id_ort} h2')
        assert p.locator(f'#{id_ort} .wissen a').get_attribute('href').startswith('https://')
        assert p.locator(f'#{id_ort} .wege a').first.get_attribute('href') == 'zeitreise.html#' + id_ort
        p.click('#weiter')
    p.click('#alle')
    print('Alle acht Kameraziele, Fotoleiste, Markierungen und Begleittexte erreichbar.')
    p.click('#zeit')
    p.click('#phasen button:nth-child(2)')
    assert 'hell' in p.get_attribute('body', 'class') and '11:32' in p.inner_text('#zeit time')
    p.locator('#stunden').press('Home')
    assert '00:00' in p.inner_text('#zeit time') and 'hell' not in p.get_attribute('body', 'class')
    p.click('#jetzt')
    assert '22:32' in p.inner_text('#zeit time')
    p.keyboard.press('Escape')
    p.click('#vollbild')
    assert p.locator('body.gross').count() == 1
    p.keyboard.press('Escape')
    assert p.locator('body.gross').count() == 0
    p.click('#groesser')
    p.click('#kleiner')
    p.click('#reset')
    p.locator('canvas').press('ArrowRight')
    p.locator('canvas').press('Home')
    p.click('#auswahl [data-ort=wasserturm]')
    p.locator('#wasserturm sup a').first.click()
    p.wait_for_selector('#quellen[open] li:target')
    p.go_back()
    p.wait_for_selector('#wasserturm:visible')
    assert p.url.endswith('#wasserturm')
    print('UTC und Ortszeit, Vorschau, Jetzt, Ansichten, Tastatur, Quellen und Zurück geprüft.')
    p.set_viewport_size({'width': 390, 'height': 844})
    p.reload()
    p.wait_for_selector('.raum canvas')
    p.wait_for_timeout(300)
    assert p.evaluate('scrollY') == 0, 'Direktlink überspringt das Modell'
    assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
    p.click('#menue')
    assert p.locator('#seiten').is_visible()
    p.keyboard.press('Escape')
    p.click('#alle')
    p.click('#rechts')
    p.wait_for_function('document.getElementById("auswahl").scrollLeft > 0')
    print('Mobilansicht, Direktlink, Menü und horizontales Blättern geprüft.')
    p.goto(url+'anleitung.html#blatt-220')
    p.wait_for_selector('#regler[max="220"]')
    assert 'Blatt 220' in p.inner_text('#stand')
    p.click('#drei')
    p.wait_for_selector('#raum canvas')
    p.wait_for_selector('#raummeldung', state='hidden')
    assert not fehler, fehler
    p.close()
    print('3D-Bauanleitung weiterhin verfügbar.')


def ersatz(browser, url):
    for js in (True, False):
        p = browser.new_page(java_script_enabled=js, service_workers='block', viewport={'width': 390, 'height': 844})
        if js:
            p.route('**/js/insel.js', lambda route: route.abort())
        p.goto(url + SEITE)
        p.wait_for_selector('.modellkarte')
        p.locator('.modellkarte a[href="#bill"]').click()
        p.wait_for_selector('#bill:visible')
        assert p.url.endswith('#bill')
        assert p.locator('#bill .wissen').is_visible()
        p.close()
    print('Statische Karte mit und ohne JavaScript geprüft.')


if __name__ == '__main__':
    with adresse() as url, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),
                                     args=['--enable-unsafe-swiftshader'])
        try:
            rundgang(browser, url)
            ersatz(browser, url)
        finally:
            browser.close()
