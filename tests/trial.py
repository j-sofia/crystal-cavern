"""Complete a first-person Glimmer Grotto trial in an isolated profile."""
from playwright.sync_api import expect

from helpers import game, seed, state, ready, mine, collected, approach, open_cache, vacuum


with game() as page:
    seed(page, version=2, records=[[1, 1, 900]], levels=[13, 9, 11, 8, 8, 9], steady=True)
    press = page.keyboard.press
    press('j')
    page.locator('[data-act=trial]').click()
    timer = page.locator('#timer')
    expect(timer).to_be_visible()
    ready(page)
    press('p')
    expect(page.locator('#headline')).to_have_text('Game paused')
    frozen = timer.text_content()
    page.wait_for_timeout(350)
    assert timer.text_content() == frozen
    press('p')
    expect(timer).not_to_have_text(frozen)

    # Work entirely from the crosshair, tracker and pack readout. Tilt down
    # over each drop, let it travel to the nozzle, then put the vacuum away.
    def sweep(minimum, finishing=False):
        with vacuum(page):
            page.keyboard.down('ArrowDown')
            page.wait_for_timeout(210)
            page.keyboard.up('ArrowDown')
            expect(page.locator('#vacuum')).to_have_class('active')
            expect(page.locator('#smash')).not_to_have_class('active')
            collected(page, minimum)
            if not finishing:
                page.wait_for_timeout(540)
        expect(page.locator('#vacuum')).not_to_have_class('active')

    mine(page, 1)
    sweep(125)
    open_cache(page, 2)
    sweep(300)
    open_cache(page, 3)
    sweep(430)
    approach(page, 'Rose quartz')
    mine(page, 4)
    if int(page.locator('#gems').inner_text().replace(',', '')) < 600:
        sweep(600, finishing=True)
    expect(page.locator('#headline')).to_contain_text('medal!')
    best = state(page)['bests'][0]
    assert best > 0
    page.reload()
    ready(page)
    press('j')
    expect(page.locator('#modal')).to_contain_text('Time trial')
    assert state(page)['bests'][0] == best
    print('Trial paused, finished and personal best retained after reload in', best, 'ms')
