"""Run real inputs against the offline build with an isolated Chrome profile."""
from contextlib import contextmanager
from pathlib import Path

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
KEY = 'crystalCavern.save.v1'


@contextmanager
def game(*, clock=False):
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            channel='chrome', headless=True, args=['--enable-unsafe-swiftshader'])
        page = browser.new_page(viewport={'width': 1366, 'height': 768})
        if clock:
            page.clock.install()
        page.set_default_timeout(15000)
        errors = []
        page.on('pageerror', lambda err: errors.append(str(err)))
        page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
        try:
            page.goto((ROOT / 'Crystal Cavern.html').as_uri())
            ready(page)
            yield page
            assert not errors, errors
        except Exception:
            if errors:
                print('Chrome errors:', errors)
            snapshot(page, 'failure')
            raise
        finally:
            browser.close()


def snapshot(page, name):
    path = ROOT / 'build' / (name + '.png')
    path.parent.mkdir(exist_ok=True)
    page.screenshot(path=str(path))


def ready(page):
    page.wait_for_function("""() => {
        const message = document.getElementById('loading');
        if (message?.textContent.includes('Could not start')) throw Error(message.textContent);
        return !message;
    }""")
    page.wait_for_function("""() => {
        const curtain = document.getElementById('curtain');
        return !curtain.classList.contains('fade') && getComputedStyle(curtain).opacity === '0';
    }""")
    page.evaluate('document.fonts.ready')


def state(page):
    return page.evaluate('k => JSON.parse(localStorage.getItem(k))', KEY)


def seed(page, **data):
    # Freeze pickups before switching scenarios so the outgoing page's final
    # autosave cannot overwrite the next fixture.
    if page.locator('#overlay').is_hidden():
        page.keyboard.press('p')
        expect(page.locator('#overlay')).to_be_visible()
    page.evaluate('([k, v]) => localStorage.setItem(k, JSON.stringify(v))', [KEY, data])
    page.reload()
    ready(page)


def mine(page, count):
    page.keyboard.down('f')
    page.wait_for_function("([k, n]) => JSON.parse(localStorage.getItem(k) || '{}').smashes >= n",
                           arg=[KEY, count])
    page.keyboard.up('f')


def collected(page, minimum):
    page.wait_for_function("""n => Number(document.getElementById('gems').textContent.replaceAll(',', '')) >= n""",
                           arg=minimum)


def capture(page, active):
    # pointerLockElement changes before the browser fires pointerlockchange.
    page.wait_for_function("""active =>
        document.body.classList.contains('locked') === active &&
        (document.pointerLockElement === document.getElementById('cave')) === active
    """, arg=active)


@contextmanager
def vacuum(page):
    # The initial right-click needs to land on the canvas. Once captured,
    # moving the pointer to the center would turn the player away from the pile.
    if not page.evaluate('!!document.pointerLockElement'):
        size = page.viewport_size
        page.mouse.move(size['width'] // 2, size['height'] // 2)
    page.mouse.down(button='right')
    try:
        capture(page, True)
        yield
    finally:
        page.mouse.up(button='right')


def approach(page, name, stop_at=4):
    """Face a tracked goal and walk into range using just its visible distance."""
    page.keyboard.press('t')
    expect(page.locator('#tracker')).to_contain_text(name)
    page.keyboard.down('w')
    page.wait_for_function(r"""limit => {
        const text = document.querySelector('#tracker span').textContent;
        const distance = text.match(/(\d+(?:\.\d+)?)\s*m\b/);
        return distance && Number(distance[1]) <= limit;
    }""", arg=stop_at)
    page.keyboard.up('w')
    # Recenter after sliding around obstacles on the way to the relic.
    page.keyboard.press('t')
    expect(page.locator('#health')).to_contain_text(name)


def open_cache(page, count):
    approach(page, 'Locked cache')
    clue = page.locator('#clue')
    expect(clue).to_contain_text('Dash into the lock')
    page.keyboard.press('Shift')
    expect(clue).to_contain_text('Smash the wood')
    mine(page, count)
