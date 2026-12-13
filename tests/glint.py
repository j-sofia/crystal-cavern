"""A miss keeps the glint in place. A direct hit moves the next bonus."""
from helpers import game, snapshot

with game(clock=True) as page:
    page.set_viewport_size({'width': 1280, 'height': 720})
    page.clock.pause_at(page.evaluate('Date.now()') / 1000 + 1)
    advance = page.clock.run_for
    press = page.keyboard.press

    def tilt(key):
        page.keyboard.down(key)
        advance(144)
        page.keyboard.up(key)

    def hit(expected):
        assert page.locator('#reticle.ready').count()
        press('f')
        advance(656)
        hp = page.locator('#health .meter div').evaluate('el=>el.style.width')
        assert hp == expected, (hp, expected)

    # Aim above the glint but stay on the initial ten-health aquamarine.
    tilt('ArrowUp')
    hit('80%')
    tilt('ArrowDown')
    advance(128)
    snapshot(page, 'glint-held')
    hit('40%')
    snapshot(page, 'glint-moved')
    hit('20%')
    # Once exposed, holding the crosshair at its previous bearing gives
    # ordinary damage. The gem quest then follows the loose gems.
    press('3')
    press('f')
    advance(640)
    assert 'Loose gems' in page.locator('#tracker').inner_text()
    print('PASS Off-glint hit, double damage on original glint, ordinary damage after shift, live gem tracking')
