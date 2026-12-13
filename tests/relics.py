"""Solve one of every relic in first person using only the visible cues and controls."""
import re

from playwright.sync_api import expect

from helpers import game, seed, mine, approach, state, vacuum, KEY, LOOK, aim_arrow


with game() as page:
    clue = page.locator('#clue')
    press, down, up = page.keyboard.press, page.keyboard.down, page.keyboard.up

    def green():
        expect(page.locator('#clue.ok')).to_be_visible(timeout=15000)

    def fresh_pulse():
        # Arrival partway through green would leave an unpredictable time to hit.
        expect(page.locator('#clue.ok')).to_be_hidden(timeout=15000)
        green()

    def dash():
        expect(page.locator('#dash.cool')).to_be_hidden()
        press('Shift')

    def circle():
        expect(clue).to_contain_text(re.compile('→ D|A ←'))
        key = 'd' if '→ D' in clue.text_content() else 'a'
        down(key)
        page.wait_for_function("""() => {
            (""" + LOOK + """)('#tracker em');
            return !!document.querySelector('#clue.ok');
        }""")
        up(key)
        aim_arrow(page)
        green()

    def layer(step, total=3):
        press('f')
        if step < total:
            expect(clue).to_contain_text(f'{step}/{total}')

    def sequence():
        for _ in range(3):
            assert sorted(clue.text_content().split(', ')) == ['Dash', 'Pick', 'Vacuum']
            current = clue.locator('.current')
            action = current.text_content()
            if action == 'Pick':
                press('f')
            elif action == 'Dash':
                dash()
            else:
                with vacuum(page):
                    expect(clue.locator('.current', has_text='Vacuum')).to_have_count(0)
                continue
            expect(clue.locator('.current', has_text=action)).to_have_count(0)
        green()
        mine(page, 2)

    names = ['Locked cache', 'Forge vent', 'Briar pod', 'Star dial', 'Frozen fossil',
             'Giant clam', 'Clockwork safe', 'Storm coil', 'Echo totem', 'Night heart']
    for index, name in enumerate(names):
        # Use endgame gear to isolate the puzzle from the time spent chipping
        # away ordinary hit points. Each cave starts with the opening vein intact.
        seed(page, version=2, cave=index, unlocked=9, levels=[13, 9, 11, 8, 8, 9], steady=True)
        mine(page, 1)
        approach(page, name, stop_at=2.6)
        expect(clue).to_be_visible()
        if name == 'Locked cache':
            dash()
            green()
            mine(page, 2)
        elif name == 'Forge vent':
            with vacuum(page):
                green()
            mine(page, 2)
        elif name == 'Briar pod':
            layer(1)
            for step in (2, 3):
                circle()
                layer(step)
        elif name == 'Star dial':
            fresh_pulse()
            mine(page, 2)
        elif name == 'Frozen fossil':
            for step in (1, 2, 3):
                dash()
                green()
                layer(step)
        elif name == 'Giant clam':
            with vacuum(page):
                expect(clue).to_contain_text('Full · Release and mine')
                assert not page.locator('#clue.ok').count()
            green()
            expect(clue).to_contain_text('Mine while above half')
            page.mouse.down()
        elif name == 'Clockwork safe':
            for step in (1, 2, 3, 4):
                fresh_pulse()
                layer(step, 4)
        elif name == 'Storm coil':
            fresh_pulse()
            dash()
            expect(clue).to_contain_text('Grounded')
            mine(page, 2)
        elif name == 'Echo totem':
            sequence()
        elif name == 'Night heart':
            for step in (1, 2, 3):
                dash()
                expect(clue).to_contain_text('Vacuum')
                with vacuum(page):
                    expect(clue).to_contain_text('Move into')
                circle()
                layer(step)

        page.wait_for_function('k => JSON.parse(localStorage.getItem(k)).smashes === 2', arg=KEY)
        if name == 'Giant clam':
            page.mouse.up()
        assert state(page)['records'][index][0] == 1
        print('PASS', name, flush=True)

    # A mid-tier pick should require two openings. A swing after the shell
    # slips below half must bounce off without undoing earlier progress.
    seed(page, version=2, cave=5, unlocked=5, levels=[7, 4, 4, 3, 3, 2], steady=True)
    mine(page, 1)
    approach(page, 'Giant clam', stop_at=2.6)

    def open_clam():
        with vacuum(page):
            expect(clue).to_contain_text('Full · Release and mine', timeout=10000)
        green()

    def hp():
        return page.locator('#health .meter div').evaluate('el=>parseFloat(el.style.width)')

    open_clam()
    down('f')
    expect(clue).to_contain_text('Vacuum the shell open', timeout=10000)
    up('f')
    partial = hp()
    assert 0 < partial < 100
    expect(page.locator('#smash.active')).to_be_hidden()
    press('f')
    expect(page.locator('#clue.blocked')).to_be_visible()
    assert hp() == partial
    open_clam()
    mine(page, 2)
    assert state(page)['records'][5][0] == 1
    print('PASS Giant clam needs two openings with a mid-tier pick', flush=True)
