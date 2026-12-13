"""Check the menu and save lifecycle in a fresh offline Chrome profile."""
from playwright.sync_api import expect, sync_playwright
from helpers import KEY, ROOT, snapshot


with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome', headless=True, args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 1280, 'height': 720})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
    page.set_default_timeout(10000)
    page.goto((ROOT / 'Crystal Cavern.html').as_uri())
    title = page.locator('#titleScreen')
    play = page.locator('#playSlot')
    click = page.click
    press = page.keyboard.press

    def saved(i):
        key = KEY if i == 1 else f'{KEY}.{i}'
        return page.evaluate('k => JSON.parse(localStorage.getItem(k))', key)

    def home():
        press('p')
        click('[data-act=home]')
        expect(title).to_be_visible()
        expect(page.locator('#hud')).to_be_hidden()
        assert not page.evaluate('!!document.pointerLockElement')

    def pick(i):
        click('[data-menu=slots]')
        click(f'[data-play="{i-1}"]')
        expect(title).to_be_hidden()
        expect(page.locator('#hud')).to_be_visible()

    expect(play).to_have_text('New game')
    press('Escape')
    press('Space')
    # The focused primary button can also be activated from the keyboard.
    expect(title).to_be_hidden()
    assert saved(1)['coins'] == 0
    home()
    click('[data-menu=slots]')
    click('[data-erase="0"]')
    click('[data-menu=erase]')
    press('Escape')
    click('[data-menu=settings]')
    click('[data-act=bindings]')
    press('Escape')
    expect(page.locator('#headline')).to_have_text('Settings')
    click('[data-act=volume]')
    expect(page.locator('#headline')).to_have_text('Volume')
    expect(page.locator('.mixer input')).to_have_count(9)
    vacuum = page.locator('[data-setting=volume-vacuum]')
    expect(vacuum).to_have_value('60')
    vacuum.fill('19')
    expect(page.locator('.mixer label').nth(1).locator('output')).to_have_text('19%')
    click('[data-act=defaultVolumes]')
    expect(vacuum).to_have_value('60')
    press('Escape')
    expect(page.locator('#headline')).to_have_text('Settings')
    click('[data-act=steady]')
    press('Escape')
    assert all(saved(i) is None for i in [1, 2, 3])
    print('PASS Keyboard navigation, settings and no accidental save creation')

    legacy = dict(version=2, cave=2, unlocked=3, coins=12675, count=66, value=132, gems=101,
                  smashes=8, levels=[2, 1, 4], records=[[1, 1, 900]], bests=[31458])
    page.evaluate('([k,v])=>localStorage.setItem(k,JSON.stringify(v))', [KEY, legacy])
    page.reload()
    expect(play).to_contain_text('Continue')
    expect(play).to_contain_text('Slot 1 · Jade Hollow')
    assert saved(1) == legacy
    snapshot(page, 'continue')
    play.click()
    expect(page.locator('#place')).to_have_text('Jade Hollow')
    expect(page.locator('#coins')).to_have_text('12,675')
    expect(page.locator('#gems')).to_have_text('66')
    home()
    assert saved(1)['volumes']['vacuum'] == 60
    click('[data-menu=settings]')
    click('[data-act=volume]')
    for i, slider in enumerate(page.locator('.mixer input').all()):
        slider.fill(str(90 - i * 8))
    click('[data-act=audio]')
    assert saved(1)['muted']
    click('[data-act=audio]')
    snapshot(page, 'volumes')
    page.reload()
    play.click()
    press('p')
    click('[data-act=volume]')
    for i, slider in enumerate(page.locator('.mixer input').all()):
        expect(slider).to_have_value(str(90 - i * 8))
    press('Escape')
    expect(page.locator('#headline')).to_have_text('Game paused')
    click('[data-act=home]')
    first = saved(1)
    print('PASS Independent volume sliders, defaults, mute, restore and Escape')
    assert first['records'][0] == [1, 1, 900] and first['bests'][0] == 31458
    assert first['levels'][:3] == [2, 1, 4] and first['unlocked'] == 3
    print('PASS Existing slot preserves coins, pack, upgrades, seals, trials and unlocks')

    pick(2)
    expect(page.locator('#place')).to_have_text('Glimmer Grotto')
    expect(page.locator('#coins')).to_have_text('0')
    press('b')
    page.keyboard.down('f')
    page.wait_for_function('k=>JSON.parse(localStorage.getItem(k)).smashes===1', arg=KEY+'.2')
    page.keyboard.up('f')
    home()
    assert saved(2)['muted'] and saved(2)['smashes'] == 1
    pick(3)
    assert saved(3)['smashes'] == 0
    home()
    page.reload()
    expect(play).to_contain_text('Slot 3')
    click('[data-menu=slots]')
    expect(page.locator('.slotRow.filled')).to_have_count(3)
    snapshot(page, 'save-slots')
    click('[data-erase="1"]')
    press('Escape')
    assert saved(2)['smashes'] == 1
    click('[data-erase="2"]')
    click('[data-menu=erase]')
    assert saved(3) is None and saved(1) == first
    press('Escape')
    expect(play).to_contain_text('Slot 2')
    play.click()
    press('p')
    click('[data-act=confirm]')
    click('[data-act=reset]')
    expect(page.locator('#curtain.fade')).to_have_count(0)
    assert saved(2)['smashes'] == 0 and saved(1) == first
    home()
    pick(1)
    expect(page.locator('#place')).to_have_text('Jade Hollow')
    assert not saved(1)['muted'] and saved(1)['count'] == 66
    home()
    print('PASS Switching, auto-continue selection, separate progress, cancellation, deletion and reset')

    # A broken slot must never be treated as a vacant one.
    page.evaluate('k=>localStorage.setItem(k,"{")', KEY+'.2')
    page.reload()
    click('[data-menu=slots]')
    expect(page.locator('[data-play="1"]')).to_be_disabled()
    assert page.evaluate('k=>localStorage.getItem(k)',KEY+'.2') == '{'
    assert not errors, errors
    browser.close()
    print('PASS Invalid files are protected from accidental replacement')
