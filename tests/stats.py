"""Check lifetime records, migration and both Stats entry points in isolated Chrome."""
import re

from playwright.sync_api import expect, sync_playwright

from helpers import KEY, ROOT, aim_arrow, mine, ready, state


with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome', headless=True, args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 1280, 'height': 720})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
    page.set_default_timeout(15000)
    click, press = page.click, page.keyboard.press
    play = page.locator('#playSlot')
    headline = page.locator('#headline')
    stats = page.locator('#modal[data-view=stats]')
    keys = [KEY, KEY+'.2', KEY+'.3']

    def check_stats(expected, *, paused=False):
        click('[data-act=stats]' if paused else '[data-menu=stats]')
        expect(stats).to_be_visible()
        expect(headline).to_have_text('All-Time Stats')
        for name, value in expected.items():
            field = stats.locator(f'[data-stat="{name}"]')
            expect(field).to_be_visible()
            actual = field.text_content().strip().replace(',', '')
            assert actual == str(value), (name, actual, value)
        clock = stats.locator('[data-stat=playTime]').text_content().strip()
        assert re.fullmatch(r'\d+:[0-5]\d:[0-5]\d', clock), clock
        return clock

    def check_records():
        for i, time, medal in [(0, '0:10.0', 'Gold'), (1, '0:25.0', 'Silver'), (2, '1:07.4', 'Bronze')]:
            row = stats.locator(f'[data-cave-record="{i}"]')
            expect(row).to_contain_text(time)
            expect(row).to_contain_text(medal)

    def close_stats(*, paused=False, escape=False):
        if escape:
            press('Escape')
        else:
            stats.locator('[data-act=close]').first.click()
        expect(stats).to_be_hidden()
        if paused:
            expect(headline).to_have_text('Game paused')
        else:
            expect(play).to_be_visible()
            expect(page.locator('#overlay')).to_be_hidden()

    def no_saves():
        assert page.evaluate('keys => keys.every(k => localStorage.getItem(k) === null)', keys)

    page.goto((ROOT / 'Crystal Cavern.html').as_uri())
    expect(play).to_have_text('New game')
    empty = dict(smashes=0, gems=0, earned=0, upgrades=0, seals=0, bestSale=0)
    assert check_stats(empty) == '0:00:00'
    close_stats(escape=True)
    no_saves()
    print('PASS Viewing stats before starting a game leaves all slots empty')

    # Seed saves from before lifetime stats. The first seal appears in all
    # three games. Their fastest runs are spread across different slots.
    seals = [[1, 1, 900], [2, 2, 1650], [3, 2, 2300]]
    legacy = [
        dict(version=2, savedAt=30, unlocked=1, smashes=7, gems=1300, earned=2450, coins=200,
             count=400, value=1200, levels=[1, 1, 0, 0, 0, 1], records=seals[:1], bests=[12701]),
        dict(version=2, savedAt=20, unlocked=2, smashes=17, gems=3500, earned=20500,
             levels=[2, 0, 1], records=seals[:2], bests=[9971, 24901]),
        dict(version=2, savedAt=10, unlocked=3, smashes=40, gems=8200, earned=77000,
             levels=[2, 2, 0, 2, 1], records=seals+[[3, 3, 2899]], bests=[11000, 30000, 67301]),
    ]
    page.evaluate("""([keys, saves]) => {
        localStorage.clear();
        keys.forEach((key,i) => localStorage.setItem(key, JSON.stringify(saves[i])));
    }""", [keys, legacy])
    totals = dict(smashes=64, gems=13000, earned=99950, upgrades=13, seals=3, bestSale=0)
    for _ in range(2):
        page.reload()
        expect(play).to_contain_text('Slot 1')
        assert check_stats(totals) == '0:00:00'
        check_records()
        close_stats()
    print('PASS Legacy totals, unique seals, fastest times and medals survive repeated reloads')

    # Sell a known haul with the 5% lens. Lifetime earnings include spent coins.
    play.click()
    ready(page)
    aim_arrow(page, '#bearing', 0)
    page.keyboard.down('w')
    expect(page.locator('#sell.here')).to_be_visible()
    page.keyboard.up('w')
    press('e')
    expect(page.locator('#gems')).to_have_text('0')
    if page.locator('#overlay').is_visible():
        press('Escape')
    page.wait_for_timeout(1100)
    press('p')
    totals.update(earned=101210, bestSale=1260)
    played = check_stats(totals, paused=True)
    assert played != '0:00:00'
    close_stats(paused=True, escape=True)
    page.wait_for_timeout(1100)
    assert check_stats(totals, paused=True) == played
    close_stats(paused=True)
    print('PASS Sale bonus, play time, pause time and return to pause')

    click('[data-act=confirm]')
    click('[data-act=reset]')
    ready(page)
    assert state(page)['smashes'] == 0
    mine(page, 1)
    totals['smashes'] += 1
    press('p')
    click('[data-act=home]')
    played = check_stats(totals)
    check_records()
    close_stats()
    click('[data-menu=slots]')
    for slot in [1, 2, 0]:
        click(f'[data-erase="{slot}"]')
        click('[data-menu=erase]')
    press('Escape')
    no_saves()
    page.reload()
    expect(play).to_have_text('New game')
    assert check_stats(totals) == played
    check_records()
    close_stats()
    no_saves()
    assert not errors, errors
    browser.close()
    print('PASS Stats survive reset, fresh mining, deleting all three saves and reloading')
