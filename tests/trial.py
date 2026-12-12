"""Complete a Glimmer Grotto trial with endgame gear in an isolated profile."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
KEY = 'crystalCavern.save.v1'

with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome', headless=True, args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 1366, 'height': 768})
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.goto((ROOT / 'Crystal Cavern.html').as_uri())
    page.evaluate('''key=>localStorage.setItem(key,JSON.stringify({
        version:2,records:[[1,1,900]],levels:[13,9,11,8,8,9],steady:true
    }))''', KEY)
    page.reload()
    press = page.keyboard.press
    press('j')
    page.locator('[data-act=trial]').click()
    expect(page.locator('#timer')).to_be_visible()
    page.wait_for_timeout(600)

    def open_cache(x, y, delay):
        page.mouse.click(x, y)
        page.wait_for_timeout(delay)
        press('Space')
        expect(page.locator('#clue')).to_contain_text('Smash the wood')
        page.wait_for_timeout(310)
        press('f')
        page.wait_for_timeout(1060)
        page.keyboard.down('Shift')
        for direction in ['ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowUp']:
            page.keyboard.down(direction)
            page.wait_for_timeout(246)
            page.keyboard.up(direction)
        page.keyboard.up('Shift')
        page.wait_for_timeout(1450)

    open_cache(958, 554, 1210)
    press('e')
    page.wait_for_timeout(860)
    open_cache(80, 538, 2190)
    page.mouse.click(780, 662)
    expect(page.locator('#headline')).to_contain_text('medal!', timeout=9000)
    page.reload()
    press('j')
    expect(page.locator('#modal')).to_contain_text('Time trial')
    best = page.evaluate('key=>JSON.parse(localStorage.getItem(key)).bests[0]', KEY)
    assert best > 0 and not errors, errors
    print('Trial completed and best saved after reloading in', best, 'ms')
    browser.close()
