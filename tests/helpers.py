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
    title = page.locator('#titleScreen')
    if title.is_visible():
        play = page.locator('#playSlot')
        if page.evaluate("matchMedia('(pointer:coarse)').matches"):
            play.tap()
        else:
            play.click()
        expect(title).to_be_hidden()
        expect(page.locator('#hud')).to_be_visible()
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


# Deliver a swipe in ordinary mouse reports. Wait for a frame between aiming
# at the floor and looking up, since opposite motion in one frame cancels.
SWIPE = """(x,y) => {
    const steps=Math.ceil(Math.max(Math.abs(x),Math.abs(y))/48);
    for(let i=1;i<=steps;i++){
        const step=v=>Math.round(v*i/steps)-Math.round(v*(i-1)/steps);
        document.dispatchEvent(new PointerEvent('pointermove',{
            pointerType:'mouse',movementX:step(x),movementY:step(y)
        }));
    }
}"""

# The shop compass points up and the quest arrow points right at 0.
LOOK = """async (selector, pitch) => {
    const arrow = document.querySelector(selector);
    const angle = parseFloat(arrow.style.transform.slice(7)) + (selector === '#bearing' ? 0 : Math.PI/2);
    const move = """ + SWIPE + """;
    move(angle/.0025, pitch == null ? 0 : 1500);
    if(pitch != null) {
        await new Promise(requestAnimationFrame);
        move(0, -(1.47+pitch)/.0025);
        await new Promise(requestAnimationFrame);
    }
}"""


def aim_arrow(page, selector='#tracker em', pitch=-.12):
    if not page.evaluate('!!document.pointerLockElement'):
        page.keyboard.press('ArrowUp')
        capture(page, True)
    page.evaluate('([selector,pitch]) => ('+LOOK+')(selector,pitch)', [selector, pitch])


def approach(page, name, stop_at=4):
    """Face a tracked goal and walk into range using just its visible distance."""
    if not page.locator('#tracker').is_visible():
        page.keyboard.press('q')
    expect(page.locator('#tracker')).to_contain_text(name)
    aim_arrow(page)
    page.keyboard.down('w')
    page.wait_for_function(r"""limit => {
        (""" + LOOK + r""")('#tracker em');
        const text = document.querySelector('#tracker span').textContent;
        const distance = text.match(/(\d+(?:\.\d+)?)\s*m\b/);
        return distance && Number(distance[1]) <= limit;
    }""", arg=stop_at)
    page.keyboard.up('w')
    # Recenter after sliding around obstacles on the way to the relic.
    aim_arrow(page)
    expect(page.locator('#health')).to_contain_text(name)


def open_cache(page, count):
    approach(page, 'Locked cache')
    clue = page.locator('#clue')
    expect(clue).to_contain_text('Dash into the lock')
    page.keyboard.press('Shift')
    expect(clue).to_contain_text('Smash the wood')
    mine(page, count)
