"""Rebind controls in the real UI. Exercise simultaneous slots and both side buttons."""
from playwright.sync_api import expect
from helpers import game, ready, snapshot, state


with game() as page:
    press, down, up = page.keyboard.press, page.keyboard.down, page.keyboard.up
    find = page.locator
    page.set_viewport_size({'width': 1280, 'height': 720})
    cdp = page.context.new_cdp_session(page)

    def side(button):
        for action in ['mousePressed', 'mouseReleased']:
            cdp.send('Input.dispatchMouseEvent', {
                'type': action, 'x': 640, 'y': 360, 'button': button,
                'buttons': (8 if button == 'back' else 16) if action == 'mousePressed' else 0,
                'clickCount': 1
            })

    def editor():
        press('Escape')
        find('[data-act=bindings]').click()
        expect(find('#headline')).to_have_text('Key bindings')

    def slot(name, index=0):
        return find(f'[data-bind="{name}"][data-slot="{index}"]')

    def edit(name):
        find(f'[data-edit="{name}"]').click()

    editor()
    expect(slot('slide')).to_have_text('C')
    expect(slot('slide', 1)).to_have_text('Mouse Forward')
    expect(slot('vacuum')).to_have_text('Right click')
    expect(slot('vacuum', 1)).to_have_text('+')
    expect(slot('dash')).to_have_text('Shift')
    page.wait_for_timeout(250)
    snapshot(page, 'keybindings')
    for i in [0, 1, 2, 3]:
        find(f'[data-tab="{i}"]').click()
        for row in find('.keylist .keyrow').all():
            expect(row.locator('button')).to_have_count(2)
    find('[data-tab="0"]').click()
    slot('slide', 1).click()
    side('back')
    expect(slot('slide', 1)).to_have_text('Mouse Back')
    slot('vacuum', 1).click()
    press('v')
    slot('dash').click()
    press('c')
    edit('cancel')
    expect(slot('dash')).to_have_text('Shift')
    slot('dash').click()
    press('c')
    edit('swap')
    expect(slot('dash')).to_have_text('C')
    expect(slot('slide')).to_have_text('Shift')
    slot('mine', 1).click()
    press('Backspace')
    expect(slot('mine', 1)).to_have_text('+')
    slot('mine', 1).click()
    press('Escape')
    expect(slot('mine', 1)).to_have_text('+')
    slot('jump', 1).click()
    # Left click in the listening panel should capture the input without
    # also activating an underlying button.
    find('.keycapture').click()
    edit('cancel')
    expect(slot('mine')).to_have_text('Left click')
    slot('jump', 1).click()
    side('forward')
    expect(slot('jump', 1)).to_have_text('Mouse Forward')
    find('[data-tab="1"]').click()
    slot('forward', 1).click()
    press('i')
    find('[data-tab="2"]').click()
    slot('sell').click()
    press('g')
    slot('shopRoute').click()
    press('l')
    slot('journal', 1).click()
    press('k')
    find('[data-tab="3"]').click()
    slot('quest1').click()
    press('y')
    edit('done')
    expect(find('#headline')).to_have_text('Game paused')
    press('Escape')
    assert state(page)['bindings']['vacuum'] == ['Mouse2', 'KeyV']
    page.reload()
    ready(page)
    expect(find('#slide kbd')).to_have_text('Shift')
    expect(find('#dash kbd')).to_have_text('C')
    # The route has its own shortcut. Only show the trade key at the stall.
    expect(find('#trader kbd')).to_have_text('G')
    expect(find('#sell kbd')).to_have_text('L')
    press('g')
    expect(find('#sell.guiding')).to_have_count(0)
    press('l')
    expect(find('#sell.guiding')).to_be_visible()
    press('l')
    expect(find('#sell.guiding')).to_have_count(0)
    expect(find('#questList [data-quest="1"] kbd')).to_have_text('Y')
    press('y')
    expect(find('#tracker')).to_contain_text('Rose quartz')
    press('y')
    press('k')
    expect(find('.lesson')).to_be_visible()
    press('k')
    down('v')
    expect(find('#vacuum.active')).to_be_visible()
    page.mouse.down(button='right')
    up('v')
    page.wait_for_timeout(200)
    expect(find('#vacuum.active')).to_be_visible()
    page.mouse.up(button='right')
    expect(find('#vacuum.active')).to_have_count(0)
    side('back')
    expect(find('#momentum')).to_have_attribute('data-move', 'slide')
    side('forward')
    expect(find('#momentum')).to_have_attribute('data-move', 'jump')
    press('c')
    expect(find('#dash.cool')).to_be_visible()
    print('Passed slot editing, conflicts, persistence, HUD, simultaneous vacuum keys, Back slide and Forward jump')
    press('p')
    find('[data-act=bindings]').click()
    edit('restore')
    edit('confirm')
    expect(slot('slide', 1)).to_have_text('Mouse Forward')
    expect(slot('dash')).to_have_text('Shift')
    assert state(page)['bindings']['vacuum'] == ['Mouse2', '']
    assert state(page)['bindings']['sell'] == ['KeyE', '']
    for width, height in [(390, 844), (820, 500), (1920, 1080)]:
        page.set_viewport_size(dict(width=width, height=height))
        for tab in [0, 1, 2, 3]:
            find(f'[data-tab="{tab}"]').click()
            assert find('#modal').evaluate('el=>el.scrollWidth<=el.clientWidth+1')
            assert all(b.evaluate('el=>el.scrollWidth<=el.clientWidth+1') for b in find('.keyslot').all())
    print('Passed reset and responsive layout in all control categories')
