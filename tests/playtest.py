"""Exercise first-person controls, progression and saves in the packaged game."""
from playwright.sync_api import expect

from helpers import game, ready, seed, state, snapshot, mine, collected, open_cache, capture, vacuum, KEY, aim_arrow, SWIPE


with game() as page:
    press = page.keyboard.press
    aim = page.locator('#health')

    def row(action, n):
        return page.locator(f'button[data-act="{action}"][data-n="{n}"]')

    def travel(n, label):
        press('m')
        row('travel', n).click()
        expect(page.locator('#place')).to_have_text(label)
        ready(page)
        assert state(page)['cave'] == n
        expect(page.locator('#reticle.ready')).to_be_visible()

    def face_shopkeeper():
        page.evaluate("""async () => {
            const move="""+SWIPE+""";
            move(-300,1500);
            await new Promise(requestAnimationFrame);
            move(0,-600);
            await new Promise(requestAnimationFrame);
        }""")
        page.wait_for_function("""() => {
            if(document.querySelector('#trader.aimed'))return true;
            (""" + SWIPE + """)(35,0);
        }""")
        expect(page.locator('#trader.aimed')).to_be_visible()
        expect(page.locator('#shopLabel')).to_have_text('Upgrades')

    def sell(*, to_shopkeeper=False):
        # Away from the counter, neither E nor U may alter the heading,
        # distance, pack, wallet or HUD route. H requests the shop trail.
        pack, wallet = page.locator('#gems'), page.locator('#coins')
        bearing, distance = page.locator('#bearing'), page.locator('#value')
        expect(bearing).to_be_visible()
        heading = bearing.get_attribute('style'), distance.inner_text()
        before = pack.inner_text(), wallet.inner_text()
        press('u')
        expect(page.locator('#overlay')).to_be_hidden()
        press('e')
        page.evaluate('() => new Promise(resolve => requestAnimationFrame(resolve))')
        expect(page.locator('#overlay')).to_be_hidden()
        expect(page.locator('#sell.guiding')).to_have_count(0)
        assert (bearing.get_attribute('style'), distance.inner_text()) == heading
        press('h')
        expect(page.locator('#sell.guiding')).to_be_visible()
        assert (bearing.get_attribute('style'), distance.inner_text()) == heading
        assert (pack.inner_text(), wallet.inner_text()) == before
        aim_arrow(page, '#bearing', 0)
        page.keyboard.down('w')
        expect(page.locator('#sell.here')).to_be_visible()
        page.keyboard.up('w')
        expect(page.locator('#trader')).to_be_visible()
        if to_shopkeeper:
            face_shopkeeper()
            expect(page.locator('#trader strong')).to_have_text('Sell & upgrade')
        else:
            # Aiming away from the merchant still permits a quick sale.
            page.keyboard.down('ArrowDown')
            expect(page.locator('#trader:not(.aimed)')).to_be_visible()
            page.keyboard.up('ArrowDown')
        press('e')
        page.wait_for_function("k => JSON.parse(localStorage.getItem(k)).count === 0", arg=KEY)
        proceeds = state(page)['coins']
        if to_shopkeeper:
            expect(page.locator('#headline')).to_have_text('Upgrades')
            sale = proceeds - int(before[1].replace(',', ''))
            assert sale > 0
            expect(page.locator('.receipt')).to_have_text(f'Sold gems for {sale:,} coins')
        else:
            expect(page.locator('#overlay')).to_be_hidden()
            # Emptying the bag never turns a second, unaimed sale into a purchase menu.
            press('e')
            expect(page.locator('#overlay')).to_be_hidden()
            press('u')
            expect(page.locator('#overlay')).to_be_hidden()
            assert state(page)['coins'] == proceeds
        return proceeds

    def turn_and_return():
        size = page.viewport_size
        x, y = size['width'] // 2, size['height'] // 2
        page.mouse.move(x + 420, y)
        page.wait_for_function("""() => {
            const aim = document.getElementById('health');
            return aim.hidden || !aim.textContent.includes('Aquamarine');
        }""")
        page.mouse.move(x, y)
        expect(aim).to_be_visible()
        expect(aim).to_contain_text('Aquamarine')

    expect(aim).to_contain_text('Aquamarine')
    snapshot(page, 'opening')
    expect(page.locator('#upgrades')).to_have_count(0)
    page.locator('#guide').click()
    expect(page.locator('.lesson h3')).to_have_text('Locked cache')
    page.locator('button[data-act=track]').click()
    expect(page.locator('#tracker')).to_be_visible()
    press('q')
    expect(page.locator('#tracker')).to_be_hidden()

    # Choose the rare deposit ahead of the first cache, then switch goals.
    quests = page.locator('#questList [data-quest]')
    expect(quests).to_have_count(3)
    cache = page.locator('#questList [data-quest="0"]')
    rare = page.locator('#questList [data-quest="1"]')
    rare.click()
    expect(rare).to_have_attribute('aria-pressed', 'true')
    expect(page.locator('#tracker')).to_contain_text('Rose quartz')
    cache.click()
    expect(cache).to_have_attribute('aria-pressed', 'true')
    expect(rare).to_have_attribute('aria-pressed', 'false')
    expect(page.locator('#tracker')).to_contain_text('Locked cache')
    cache.click()
    expect(page.locator('#tracker')).to_be_hidden()

    # Turn away and back using native relative mouse movement. Verify that
    # keyboard pause and independent loss of pointer capture both release UI.
    page.reload()
    ready(page)
    page.mouse.click(683, 384)
    capture(page, True)
    turn_and_return()
    press('Escape')
    expect(page.locator('#headline')).to_have_text('Game paused')
    capture(page, False)
    page.locator('.action[data-act=close]').click()
    capture(page, True)
    for key in ('Tab', 'Enter', 't'):
        press(key)
        page.evaluate('() => new Promise(resolve => requestAnimationFrame(resolve))')
        capture(page, True)
        expect(page.locator('#overlay')).to_be_hidden()
    # The cursor remains locked during play. Change tracked tasks by number.
    for number in (2, 3, 1):
        press(str(number))
        expect(quests.nth(number - 1)).to_have_attribute('aria-pressed', 'true')
        expect(page.locator('#tracker')).to_be_visible()
    press('1')
    expect(page.locator('#tracker')).to_be_hidden()
    capture(page, True)
    press('p')
    expect(page.locator('#headline')).to_have_text('Game paused')
    capture(page, False)
    press('p')
    capture(page, True)
    with vacuum(page):
        page.mouse.down()
        expect(page.locator('#vacuum.active')).to_be_visible()
        expect(page.locator('#smash.active')).to_be_hidden()
        before = page.locator('#health .meter div').evaluate("el => el.style.width")
        page.wait_for_timeout(620)
        assert page.locator('#health .meter div').evaluate("el => el.style.width") == before
        page.mouse.up()
    page.wait_for_timeout(700)
    assert page.locator('#health .meter div').evaluate("el => el.style.width") == before
    page.evaluate('document.exitPointerLock()')
    expect(page.locator('#headline')).to_have_text('Game paused')
    page.locator('.action[data-act=close]').click()
    capture(page, True)
    print('Mouse look, exclusive tools, pause, capture on resume and capture loss passed', flush=True)

    page.reload()
    ready(page)
    page.mouse.move(683, 384)
    page.mouse.down()
    page.wait_for_function("document.querySelector('#health .meter div').style.width === '60%'")
    assert 'weak spot' not in page.locator('body').inner_text().lower()
    page.wait_for_function("k => JSON.parse(localStorage.getItem(k) || '{}').smashes === 1", arg=KEY)
    page.mouse.up()
    page.wait_for_timeout(1600)
    assert state(page)['count'] == 0

    # Hold over the beam's edge, then aim the inlet at the middle of the pile.
    page.mouse.move(883, 533)
    with vacuum(page):
        collected(page, 10)
        snapshot(page, 'vacuum')
    page.wait_for_timeout(1100)
    partial = state(page)['count']
    assert 0 < partial < 214, partial
    with vacuum(page):
        page.mouse.move(683, 534)
        collected(page, partial + 10)
    page.wait_for_function('([k, n]) => JSON.parse(localStorage.getItem(k)).count >= n',
                           arg=[KEY, partial + 10])
    total = state(page)['count']
    assert partial < total <= 214
    assert sell() == total
    page.reload()
    ready(page)
    expect(page.locator('#coins')).to_have_text(str(total))
    print('Aimed pickup, sweep, sale and reload passed', partial, total, flush=True)

    open_cache(page, 2)
    assert state(page)['records'][0][0] == 1
    expect(page.locator('#questList [data-quest="0"].complete')).to_be_visible()
    with vacuum(page):
        page.keyboard.down('ArrowDown')
        page.wait_for_timeout(285)
        page.keyboard.up('ArrowDown')
        collected(page, 24)
    assert sell() > total
    # The capacity scenario below also checks all purchases with sufficient funds.
    seed(page, version=2, coins=600, count=1, value=1)
    assert sell() == 601
    page.wait_for_timeout(850)
    expect(page.locator('#gems')).to_have_text('0')
    face_shopkeeper()
    press('e')
    expect(page.locator('#headline')).to_have_text('Upgrades')
    expect(page.locator('.receipt')).to_have_count(0)
    row('buy', 0).click()
    row('buy', 2).click()
    assert state(page)['levels'] == [1, 0, 1, 0, 0, 0]
    press('Escape')
    page.wait_for_timeout(300)
    expect(page.locator('#overlay')).to_be_hidden()
    capture(page, True)
    print('Walk to tracked cache, dash lock and two counter upgrades passed', flush=True)

    seed(page, coins=100000000, smashes=4, count=495, value=495, levels=[5, 0, 4])
    press('m')
    assert row('travel', 1).is_disabled()
    press('Escape')
    mine(page, 5)
    expect(page.locator('#surge')).to_have_class('powered')
    assert state(page)['count'] == 495
    with vacuum(page):
        collected(page, 500)
    expect(page.locator('#pack')).to_have_class('counter full')
    assert sell(to_shopkeeper=True) >= 100000500
    for i in [1, 3, 4, 5]:
        row('buy', i).click()
    assert state(page)['levels'] == [5, 1, 4, 1, 1, 1]
    press('Escape')
    print('Seal gate, surge, capacity and all gear passed', flush=True)

    seed(page, coins=1000000, levels=[5, 5, 5], won=True, prisms=3, unlocked=3, cave=3)
    travel(4, 'Frostfall Rift')
    saved = state(page)
    assert saved['levels'] == [5, 5, 5, 0, 0, 0]
    assert saved['coins'] == 845000 and not saved['won']
    print('Original ending migrated and cave 5 unlocked', flush=True)

    seed(page, version=2, coins=100000000, records=[[20, 20, 9000]] * 9 + [[4, 10, 8499]],
         levels=[13, 6, 9, 5, 6, 4])
    press('m')
    snapshot(page, 'map')
    press('Escape')
    for i, label in enumerate(['Ember Depths', 'Jade Hollow', 'Astral Vault', 'Frostfall Rift',
                               'Sunken Reef', 'Clockwork Mine', 'Thunder Peaks', 'Echo Ruins',
                               'Heart of Night'], 1):
        travel(i, label)
        if i == 5:
            snapshot(page, 'reef')
    print('All ten caves rendered and all unlocks purchased', flush=True)
    mine(page, 1)
    with vacuum(page):
        expect(page.locator('#headline')).to_have_text('Master miner!', timeout=15000)
    assert state(page)['won']
    press('Escape')
    travel(0, 'Glimmer Grotto')
    press('b')
    press('p')
    page.locator('[data-setting=sensitivity]').fill('150')
    page.locator('[data-setting=fov]').fill('80')
    for setting in ('steady', 'inverted', 'radar'):
        page.locator(f'[data-act={setting}]').click()
    page.reload()
    ready(page)
    saved = state(page)
    assert saved['muted'] and saved['steady'] and saved['inverted'] and not saved['radar']
    assert saved['sensitivity'] == 150 and saved['fov'] == 80
    expect(page.locator('#radar')).to_be_hidden()
    press('p')
    expect(page.locator('[data-setting=fov]')).to_have_value('80')
    page.locator('[data-act=confirm]').click()
    page.locator('[data-act=reset]').click()
    ready(page)
    saved = state(page)
    assert saved['coins'] == 0 and saved['cave'] == 0 and saved['levels'] == [0] * 6
    assert saved['radar'] and not saved['inverted'] and saved['sensitivity'] == 100
    page.set_viewport_size({'width': 900, 'height': 540})
    expect(aim).to_be_visible()
    snapshot(page, 'small')
    print('Final seal, endless play, free return, camera settings, mute and reset passed', flush=True)

    # A failed capture must not change the camera controls or block a retry.
    capture(page, False)
    for request in ('undefined', '() => Promise.reject(new Error("Denied"))'):
        page.evaluate("() => { document.getElementById('cave').requestPointerLock = " + request + "; }")
        page.mouse.move(450, 270)
        page.mouse.down(button='right')
        page.mouse.move(870, 270)
        page.evaluate('() => new Promise(resolve => requestAnimationFrame(resolve))')
        capture(page, False)
        expect(aim).to_be_visible()
        expect(aim).to_contain_text('Aquamarine')
        hint = page.locator('#controls').evaluate("el => getComputedStyle(el, '::before').content")
        assert 'drag' not in hint.lower() and 'arrows' not in hint.lower()
        page.mouse.up(button='right')
    page.evaluate("delete document.getElementById('cave').requestPointerLock")
    with vacuum(page):
        turn_and_return()
    print('Capture failures leave aim unchanged and the next click restores mouse look', flush=True)
