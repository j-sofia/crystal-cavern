"""Play through the first cache using touch only in an emulated phone viewport."""
from playwright.sync_api import sync_playwright, expect

from helpers import ROOT, KEY, ready, state, snapshot, collected


def play(page):
    # Playwright's touchscreen.tap covers buttons. Chrome's touch protocol also
    # supports holding, dragging and keeping two independent fingers down.
    device = page.context.new_cdp_session(page)

    def touch(event, *points):
        device.send('Input.dispatchTouchEvent', {
            'type': 'touch' + event,
            'touchPoints': [dict(id=i, x=x, y=y) for i, (x, y) in enumerate(points)],
        })

    def center(selector):
        element = page.locator(selector)
        expect(element).to_be_visible()
        box = element.bounding_box()
        x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
        assert 0 < x < page.viewport_size['width'] and 0 < y < page.viewport_size['height'], selector
        return x, y

    def tap(selector):
        page.locator(selector).tap()

    def check_controls():
        for control in ('#stick', '#touchMine', '#touchVac', '#touchDash', '#touchJump',
                        '#touchSlide', '#touchTrack', '#questList [data-quest="0"]',
                        '#questList [data-quest="1"]', '#questList [data-quest="2"]'):
            pos = center(control)
            assert page.locator(control).evaluate(
                '(el, p) => el.contains(document.elementFromPoint(...p))', pos), control

    def look_away():
        page.wait_for_function("""() => {
            const aim = document.getElementById('health');
            return aim.hidden || !aim.textContent.includes('Aquamarine');
        }""")

    def menu(selector, title):
        tap(selector)
        expect(page.locator('#headline')).to_have_text(title)
        tap('#modal .exit')
        expect(page.locator('#overlay')).to_be_hidden()

    page.goto((ROOT / 'Crystal Cavern.html').as_uri())
    ready(page)
    expect(page.locator('body.touch')).to_be_attached()
    expect(page.locator('#upgrades')).to_have_count(0)
    check_controls()
    aim = page.locator('#health')
    expect(aim).to_contain_text('Aquamarine')
    snapshot(page, 'touch')

    x, y = center('#cave')
    touch('Start', (x, y))
    touch('Move', (x - 200, y))
    look_away()
    touch('Move', (x, y))
    touch('End')
    expect(aim).to_be_visible()
    expect(aim).to_contain_text('Aquamarine')
    assert not page.evaluate('!!document.pointerLockElement')

    tap('#touchMine')
    page.wait_for_function("""() => {
        const hp = parseFloat(document.querySelector('#health .meter div').style.width);
        return hp > 0 && hp < 100;
    }""")
    mine = center('#touchMine')
    touch('Start', mine)
    touch('Move', (mine[0] - 200, mine[1]))
    look_away()
    touch('Move', mine)
    page.wait_for_function("k => JSON.parse(localStorage.getItem(k) || '{}').smashes === 1", arg=KEY)
    touch('End')
    assert state(page)['count'] == 0
    vacuum = center('#touchVac')
    touch('Start', vacuum)
    touch('Move', (vacuum[0], vacuum[1] + 62))
    collected(page, 80)
    touch('Move', (vacuum[0] - 145, vacuum[1]))
    expect(page.locator('#reticle.suction')).to_be_visible()
    touch('End')
    expect(page.locator('#reticle.suction')).to_be_hidden()
    print('Touch look, tap, hold, drag while mining and vacuum passed', flush=True)

    tap('#guide')
    expect(page.locator('.lesson h3')).to_have_text('Locked cache')
    tap('#modal .exit')
    tap('#questList [data-quest="1"]')
    expect(page.locator('#tracker')).to_contain_text('Rose quartz')
    tap('#questList [data-quest="0"]')
    tap('#touchTrack')
    expect(page.locator('#tracker')).to_contain_text('Locked cache')
    expect(aim).to_contain_text('Locked cache')
    target, (x, y) = center('#touchTrack'), center('#stick')
    touch('Start', target)
    touch('Start', target, (x, y))
    touch('Move', target, (x, y - 68))
    page.wait_for_function(r"""() => {
        const label = document.querySelector('#tracker span').textContent;
        return Number(label.match(/(\d+\.\d+)\s*m/)[1]) <= 4;
    }""")
    touch('End')
    expect(page.locator('#clue')).to_contain_text('Dash into the lock')
    tap('#touchDash')
    expect(page.locator('#clue')).to_contain_text('Smash the wood')
    snapshot(page, 'touch-cache')

    # Two fingers on the two tool buttons must never deal simultaneous damage.
    touch('Start', vacuum)
    expect(page.locator('#reticle.suction')).to_be_visible()
    before = page.locator('#health .meter div').evaluate('el=>el.style.width')
    touch('Start', vacuum, mine)
    page.wait_for_timeout(680)
    assert page.locator('#health .meter div').evaluate('el=>el.style.width') == before
    assert not page.locator('#smash.active').count()
    touch('End')
    expect(page.locator('#reticle.suction')).to_be_hidden()
    touch('Start', mine)
    page.wait_for_function("k => JSON.parse(localStorage.getItem(k)).smashes === 2", arg=KEY)
    touch('End')
    carried = int(page.locator('#gems').text_content())
    touch('Start', vacuum)
    touch('Move', (vacuum[0], vacuum[1] + 64))
    # The cache is worth four per gem. Keep enough for the 240 coin upgrade.
    collected(page, carried + max(12, (243 - carried) // 4))
    touch('End')
    assert state(page)['records'][0][0] == 1
    expect(page.locator('#questList [data-quest="0"].complete')).to_be_visible()
    tap('#sell')
    expect(page.locator('#sell.guiding')).to_be_visible()
    assert state(page)['count'] > 0 and state(page)['coins'] == 0
    touch('Start', target)
    touch('Start', target, (x, y))
    touch('Move', target, (x, y - 68))
    expect(page.locator('#sell.here')).to_be_visible(timeout=15000)
    touch('End')
    expect(page.locator('#trader:not(.aimed)')).to_be_visible()
    tap('#sell')
    page.wait_for_function("k => JSON.parse(localStorage.getItem(k)).count === 0", arg=KEY)
    ready(page)
    proceeds = state(page)['coins']
    assert proceeds >= 240
    expect(page.locator('#overlay')).to_be_hidden()
    tap('#sell')
    expect(page.locator('#overlay')).to_be_hidden()
    assert state(page)['coins'] == proceeds
    print('Journal, tracking, joystick, dash, exclusive tools, shop route and sale passed', flush=True)

    tap('#touchTrack')
    expect(page.locator('#trader.aimed')).to_be_visible()
    expect(page.locator('#shopLabel')).to_have_text('Upgrades')
    tap('#sell')
    expect(page.locator('#headline')).to_have_text('Upgrades')
    tap('button[data-act=buy][data-n="2"]')
    assert state(page)['levels'][2] == 1 and state(page)['coins'] == proceeds - 240
    tap('#modal .exit')
    menu('#caves', 'Cave map')
    menu('#pause', 'Game paused')
    page.set_viewport_size({'width': 390, 'height': 844})
    check_controls()
    snapshot(page, 'touch-portrait')
    menu('#pause', 'Game paused')
    print('Touch purchase, menus and portrait controls passed', flush=True)

    # Reopen the starting lane and clear the vein before building speed.
    page.set_viewport_size({'width': 844, 'height': 390})
    page.reload()
    ready(page)
    first = state(page)['smashes']
    touch('Start', center('#touchMine'))
    page.wait_for_function('([k, n]) => JSON.parse(localStorage.getItem(k)).smashes > n',
                           arg=[KEY, first])
    touch('End')
    x, y = center('#stick')
    jump = center('#touchJump')
    tap('#touchSlide')
    expect(page.locator('#momentum[data-move=slide]')).to_be_visible()
    touch('Start', (x, y))
    touch('Move', (x, y - 62))
    touch('Start', (x, y - 62), jump)
    expect(page.locator('#momentum[data-move=jump]')).to_be_visible()
    expect(page.locator('#momentum[data-move=hop]')).to_be_visible()
    touch('End')
    expect(page.locator('#momentum')).to_be_hidden()
    print('Touch slide, joystick bunnyhop and landing passed', flush=True)


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        channel='chrome', headless=True, args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 844, 'height': 390}, is_mobile=True, has_touch=True)
    page.set_default_timeout(15000)
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
    try:
        play(page)
        assert not errors, errors
    except Exception:
        if errors:
            print('Chrome errors:', errors)
        snapshot(page, 'touch-failure')
        raise
    finally:
        browser.close()
