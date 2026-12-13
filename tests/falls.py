"""Walk off real ledges in the offline build, then time the recovery by frame."""

from helpers import game, seed, snapshot, state


with game(clock=True) as page:
    page.set_viewport_size({'width': 1024, 'height': 576})
    press, down, up = page.keyboard.press, page.keyboard.down, page.keyboard.up
    advance = page.clock.run_for
    overlay = page.locator('#respawn')
    seconds = page.locator('#seconds')
    momentum = page.locator('#momentum')

    def heading():
        assert page.locator('#reticle.ready').count()
        return page.locator('#health span').inner_text(), page.locator('#value').inner_text()

    def walk_off(cave, movement, turn_right_ms=0):
        page.clock.resume()
        seed(page, version=2, cave=cave, unlocked=cave, levels=[13], muted=True,
             coins=1234, count=86, value=257, gems=86, smashes=2)
        page.clock.pause_at(page.evaluate('Date.now()') / 1000 + 1)
        home = heading()
        assert overlay.is_hidden()
        page.mouse.move(512, 288)
        if turn_right_ms:
            down('ArrowRight')
            advance(turn_right_ms)
            up('ArrowRight')
        page.mouse.down(button='right')
        for key in movement:
            down(key)
        advance(512)
        assert overlay.is_hidden() and page.locator('#vacuum.active').count()
        assert page.evaluate("document.pointerLockElement?.id === 'cave'")
        # No jump input. The first airborne frame is when the feet leave the rim.
        for _ in range(160):
            advance(16)
            assert overlay.is_hidden(), 'Recovery started before we could fall'
            if momentum.is_visible():
                return home
        raise AssertionError(('Missed pit', cave, movement, turn_right_ms))

    def check_fall(cave, movement, turn_right_ms=0):
        home = walk_off(cave, movement, turn_right_ms)
        # At 30 m/s², falling five metres from rest takes about 577 ms.
        # Count live frames under the lip separately from the recovery timer.
        advance(400)
        assert overlay.is_hidden() and momentum.get_attribute('data-move') == 'fall'
        assert page.locator('#vacuum.active').count()
        if not cave:
            snapshot(page, 'shaft')
        for delay in range(416, 657, 16):
            advance(16)
            if overlay.is_visible():
                break
        assert overlay.is_visible() and 544 <= delay <= 608, (cave, delay)
        # Keep the original keys down, then press more during the countdown.
        # None of these should be applied to the freshly respawned player.
        down('Space')
        down('f')
        down('Shift')
        elapsed = 0
        for left in (3, 2, 1):
            assert seconds.is_visible() and seconds.inner_text() == str(left)
            if not cave and left == 2:
                snapshot(page, 'fall')
            if cave and left == 2:
                # Pausing counts neither toward the delay nor toward movement.
                press('p')
                advance(1280)
                assert page.locator('#overlay').is_visible()
                press('p')
                assert seconds.inner_text() == '2'
            # Bracket each second boundary to within one and a half frames.
            boundary = (4 - left) * 1000
            advance(boundary - 24 - elapsed)
            assert overlay.is_visible() and seconds.inner_text() == str(left)
            advance(48)
            elapsed = boundary + 24
        assert overlay.is_hidden()
        advance(512)
        assert heading() == home
        assert page.evaluate("document.pointerLockElement?.id === 'cave'")
        assert momentum.is_hidden()
        assert not page.locator('#vacuum.active, #smash.active, #dash.cool').count()
        assert page.locator('#coins').inner_text() == '1,234'
        assert page.locator('#gems').inner_text() == '86'
        page.mouse.up(button='right')
        for key in ['f', 'Space', 'Shift', *movement]:
            up(key)
        page.mouse.down(button='right')
        advance(320)
        assert page.locator('#vacuum.active').count()
        assert not page.locator('#smash.active, #dash.cool').count()
        page.mouse.up(button='right')
        advance(320)
        assert not page.locator('#vacuum.active').count()
        # An actual strike proves the player has control, and forces the game
        # to write the live save, so stale local storage cannot mask a penalty.
        down('f')
        advance(864)
        up('f')
        save = state(page)
        assert save['smashes'] == 3
        assert (save['cave'], save['coins'], save['count'], save['value']) == (cave, 1234, 86, 257)
        print('PASS', home[0], delay, 'ms free fall, three-second return and preserved loot', flush=True)

    # From the Glimmer Grotto entrance, walk diagonally toward the lift shaft.
    check_fall(0, 'wa')

    # Take the same approach but dash-jump at the rim. The shop distance
    # should continue to increase as we clear the shaft and land beyond it.
    down('w')
    down('a')
    advance(704)
    press('ShiftRight')
    press('Space')
    advance(272)
    assert momentum.get_attribute('data-move') == 'jump'
    up('w')
    up('a')
    advance(720)
    assert overlay.is_hidden() and momentum.is_hidden()
    assert float(page.locator('#value').inner_text().split()[0]) >= 11
    print('PASS Glimmer Grotto dash-jump clears the shaft', flush=True)

    # Step inside the same rim again, this time waiting until the normal
    # jump grace period has expired. A single jump should kick off the wall.
    walk_off(0, 'wa')
    page.mouse.up(button='right')
    advance(112)
    assert momentum.get_attribute('data-move') == 'fall' and overlay.is_hidden()
    press('Space')
    advance(48)
    assert momentum.get_attribute('data-move') == 'wall'
    assert page.locator('#moveState').text_content() == 'Wall jump'
    snapshot(page, 'wall-jump')
    advance(832)
    up('w')
    up('a')
    advance(624)
    assert overlay.is_hidden() and momentum.is_hidden()
    assert float(page.locator('#value').inner_text().split()[0]) >= 10
    assert state(page)['smashes'] == 2
    print('PASS Glimmer Grotto wall jump escapes the shaft', flush=True)

    # Turn away from the entrance ore, then strafe into the deeper central
    # pit in Heart of Night. Respawning must reset the heading as well.
    check_fall(9, 'd', turn_right_ms=128)
