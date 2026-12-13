"""Exercise momentum with real keyboard controls and the packaged game's HUD."""

from helpers import game, mine, seed, snapshot


with game(clock=True) as page:
    # Advance animation frames explicitly so an input one frame before a landing
    # works the same on a fast gaming PC and on software-rendered Chrome.
    page.set_viewport_size({'width': 1024, 'height': 576})
    press, down, up = page.keyboard.press, page.keyboard.down, page.keyboard.up
    advance = page.clock.run_for
    momentum = page.locator('#momentum')

    def fresh_lane():
        page.clock.resume()
        seed(page, version=2, levels=[2], smashes=1, muted=True)
        mine(page, 2)
        page.clock.pause_at(page.evaluate('Date.now()') / 1000 + 1)
        press('q')
        advance(32)
        assert momentum.is_hidden()

    def distance():
        label = page.locator('#tracker span').inner_text()
        return float(label.split()[-2])

    def moving(kind):
        assert momentum.is_visible() and momentum.get_attribute('data-move') == kind, (
            kind, momentum.text_content(), momentum.is_visible())
        return float(page.locator('#speed').text_content())

    fresh_lane()
    start = distance()
    down('Space')
    advance(160)
    assert moving('jump') == 0
    # Repeated keydowns from holding Space must not buffer another jump.
    advance(320)
    down('Space')
    advance(720)
    assert momentum.is_hidden() and distance() == start
    up('Space')
    down('w')
    advance(192)
    press('Space')
    advance(96)
    first = moving('jump')
    advance(368)
    press('Space')
    advance(160)
    second = moving('hop')
    assert page.locator('#moveState').text_content() == 'Hop ×2'
    advance(384)
    down('Space')
    advance(160)
    third = moving('hop')
    assert page.locator('#moveState').text_content() == 'Hop ×3'
    assert 4 < first < second < third, (first, second, third)
    snapshot(page, 'bunnyhop')
    print('Single jump on hold and three-tap acceleration passed', first, second, third, flush=True)

    # Pause with both keys still held. Resuming must clear jump and movement
    # inputs even if the browser missed the physical release while paused.
    press('p')
    advance(256)
    press('p')
    advance(1280)
    assert momentum.is_hidden()
    settled = distance()
    advance(480)
    assert distance() == settled
    up('Space')
    up('w')
    print('No stuck keys after pausing mid-hop', flush=True)

    # A manual jump is forgiving on both sides of the landing. Release the key
    # before impact on hop two, then tap just after touching down for hop three.
    fresh_lane()
    down('w')
    press('Space')
    advance(464)
    moving('jump')
    press('Space')
    advance(144)
    moving('hop')
    advance(528)
    press('Space')
    advance(48)
    moving('hop')
    assert page.locator('#moveState').text_content() == 'Hop ×3'
    up('w')
    print('Manual bunnyhops with early and late jump taps passed', flush=True)

    fresh_lane()
    start = distance()
    down('w')
    advance(160)
    down('Shift')
    advance(80)
    assert moving('dash') > 10
    press('c')
    advance(192)
    # Keep Shift held beyond the full time it takes to equip the vacuum.
    assert not page.locator('#vacuum.active').count()
    up('Shift')
    slide = moving('slide')
    assert slide > 6 and distance() < start - 1
    # This slide follows a dash at high speed, engaging the streak shader.
    assert page.locator('#cave').evaluate("el => el.getContext('webgl2').getError()") == 0
    snapshot(page, 'slide')
    press('Shift')
    advance(32)
    assert moving('slide') <= slide, 'Dash retriggered during cooldown'
    press('Space')
    up('w')
    advance(128)
    # A slide jump should coast even with no direction held.
    airborne = moving('jump')
    assert airborne > slide * .8, (slide, airborne)
    advance(1120)
    assert momentum.is_hidden()
    print('Dash, queued slide, jump cancel and airborne momentum passed', slide, airborne, flush=True)

    fresh_lane()
    down('w')
    advance(192)
    press('Space')
    advance(64)
    straight = moving('jump')
    up('w')
    down('d')
    advance(256)
    assert moving('jump') > straight > 4
    press('c')
    advance(64)
    moving('jump')
    advance(256)
    assert moving('slide') > 5
    up('d')
    advance(1280)
    assert momentum.is_hidden()
    print('Air strafe, slide queued until landing and coast to rest passed', flush=True)

    # Holding jump through a queued landing skid must leave us on the ground.
    # The next fresh press can still launch a second hop out of that skid.
    fresh_lane()
    down('w')
    press('c')
    advance(48)
    moving('slide')
    down('Space')
    advance(48)
    moving('jump')
    press('c')
    advance(544)
    moving('slide')
    advance(128)
    moving('slide')
    up('Space')
    press('Space')
    advance(64)
    moving('hop')
    assert page.locator('#moveState').text_content() == 'Hop ×2'
    up('w')
    print('Slide jump, landing skid and tapped second hop passed', flush=True)
