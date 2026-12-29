"""Alle Seiten mit Playwright prüfen. Ohne --live werden die Dateien aus docs/ verwendet."""
import os
from playwright.sync_api import sync_playwright
from rundgang_test import DOCS, adresse

SEITEN = ('index.html', 'sehenswertes.html', 'zeitreise.html', 'skyline.html',
          'anleitung.html', 'bauraum.html', 'teileliste.html', 'sortierliste.html', 'projekt.html')


def zeit(p, utc):
    assert p.inner_text('#zeit time') == utc + ' UTC', p.url
    assert p.locator('body.hell').is_visible() == (utc == '11:32'), p.url
    assert p.evaluate('document.documentElement.scrollWidth <= innerWidth'), p.url


def vorschau(p, modell):
    p.click('#zeit')
    p.locator('#stunden').press('Home')
    zeit(p, '00:00')
    if modell:
        p.keyboard.press('Escape')
        bild = p.locator('.raum #meer canvas')
        nacht = bild.screenshot()
        p.click('#zeit')
    p.click('#phasen button:nth-child(2)')
    zeit(p, '11:32')
    p.keyboard.press('Escape')
    assert p.locator('#zeit:focus[aria-expanded=false]').is_visible(), p.url
    if modell:
        assert bild.screenshot() != nacht, p.url


def listen(p, name):
    if name == 'teileliste.html':
        zeilen = p.locator('#zeilen tr:visible')
        alle = zeilen.count()
        p.select_option('#filter', '0')
        assert 0 < zeilen.count() < alle
        assert zeilen.evaluate_all("""rows => rows.every(row =>
            Number(row.querySelector('span').textContent) === Number(row.dataset.n.split(' ')[0]))""")
        p.select_option('#filter', '')
        assert zeilen.count() == alle
        p.fill('#suche', '4159553')
        assert zeilen.count() == 1 and '4159553' in zeilen.inner_text()
        # Die Suche blendet die grünen Platten aus. Der Abgleich muss sie dennoch zählen.
        p.click('#bestellung summary')
        csv = (DOCS / 'daten/pick-a-brick.csv').read_text(encoding='utf-8')
        bestand = csv.replace('346028,24\n', '')
        p.set_input_files('#datei', {'name': 'bestand.csv', 'mimeType': 'text/csv', 'buffer': bestand.encode()})
        p.click('#vergleichen')
        assert p.inner_text('#ergebnis') == '24 Teile fehlen.'
        assert p.locator('#abweichungen li').count() == 1 and '346028' in p.inner_text('#abweichungen')
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
        with p.expect_download() as datei:
            p.click('#fehlteile')
        assert datei.value.path().read_text().splitlines() == ['elementId,quantity', '346028,24']
        p.fill('#eingabe', 'elementId,quantity,error\n346028,24,unavailable')
        assert p.is_hidden('#fehlteile') and not p.inner_text('#abweichungen')
        p.click('#vergleichen')
        assert 'Kopfzeile' in p.inner_text('#ergebnis') and p.is_hidden('#fehlteile')
        p.click('#verwerfen')
        assert not p.input_value('#eingabe') and not p.input_value('#datei')
    if name == 'sortierliste.html':
        haken = p.locator('#liste input[type=checkbox]').first
        haken.check()
        p.reload()
        assert haken.is_checked()
        zeit(p, '11:32')


def fotoarchiv(p):
    assert p.locator('.alben .foto').count() == 47
    for link in p.locator('.register a').all():
        ziel = link.get_attribute('href')
        link.click()
        p.wait_for_selector(ziel + ':visible')
        assert p.locator('.alben .ort:visible').count() == 1
        assert p.locator('.register [aria-current]').get_attribute('href') == ziel
        assert p.locator(ziel + ' .archivtitel a').get_attribute('href') == 'sehenswertes.html' + ziel
    p.locator('.ort:visible .foto img').first.click()
    p.wait_for_selector('#fotofenster[open]')
    p.wait_for_function('document.querySelector("#fotofenster img").naturalWidth > 0')
    erstes = p.locator('#fotofenster img').get_attribute('src')
    p.keyboard.press('ArrowRight')
    assert p.locator('#fotofenster img').get_attribute('src') != erstes
    p.click('#voriges')
    assert p.locator('#fotofenster img').get_attribute('src') == erstes
    p.keyboard.press('Escape')
    assert p.locator('#fotofenster').is_hidden()
    p.go_back()
    p.wait_for_selector('.alben #hafen:visible')


def seiten(browser, url, breite):
    fehler = []
    p = browser.new_page(viewport={'width': breite, 'height': 844}, reduced_motion='reduce',
                         timezone_id='America/Denver', service_workers='block')
    p.on('pageerror', lambda e: fehler.append(str(e)))
    p.clock.set_fixed_time('2026-12-25T22:32:00Z')
    p.goto(url + SEITEN[0])
    for i, name in enumerate(SEITEN):
        p.wait_for_url(url + name)
        p.wait_for_selector('body.seite.bereit')
        zeit(p, '11:32' if i else '22:32')
        p.keyboard.press('Tab')
        assert p.locator('.sprung[href="#inhalt"]:focus').is_visible(), name
        p.keyboard.press('Enter')
        assert p.locator('main#inhalt:focus-within').is_visible(), name
        vorschau(p, name in ('index.html', 'sehenswertes.html'))
        listen(p, name)
        if name == 'zeitreise.html':
            fotoarchiv(p)
        if name == SEITEN[-1]:
            p.click('#zeit')
            p.click('#jetzt')
            p.keyboard.press('Escape')
            zeit(p, '22:32')
        if breite == 390:
            assert p.locator('#seiten').is_hidden(), name
            p.click('#menue')
            assert p.locator('#menue[aria-expanded=true]').is_visible(), name
        assert p.locator('#seiten').is_visible(), name
        assert p.locator('#seiten a[aria-current=page]').get_attribute('href') == name
        assert sorted(p.locator('#seiten a:visible').evaluate_all(
            "links => links.map(a => a.getAttribute('href'))")) == sorted(SEITEN), name
        ziel = SEITEN[(i + 1) % len(SEITEN)]
        p.click(f'#seiten a[href="{ziel}"]')
    p.wait_for_url(url + SEITEN[0])
    p.wait_for_selector('body.seite.bereit')
    zeit(p, '22:32')
    assert not fehler, fehler
    p.close()
    print(f'{breite} px · Alle neun Seiten, Navigation, UTC, 3D, Fotoalben und Listen geprüft.')


if __name__ == '__main__':
    with adresse() as url, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),
                                     args=['--enable-unsafe-swiftshader'])
        try:
            for breite in (390, 1280):
                seiten(browser, url, breite)
        finally:
            browser.close()
