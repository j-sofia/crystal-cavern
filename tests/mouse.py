"""Replay mouse jumps against the shipped page, using the compass as a yaw meter."""
import math
from playwright.sync_api import expect
from helpers import game, capture

with game() as page:
    # The hero stands still, so the angle of the shop arrow changes only on turn.
    def heading():
        return page.evaluate("""async () => {
            await new Promise(requestAnimationFrame);
            await new Promise(requestAnimationFrame);
            return parseFloat(document.querySelector('#bearing').style.transform.slice(7));
        }""")

    def turned(counts):
        angle = heading()
        error = math.remainder(angle - start + counts * .0025, 2 * math.pi)
        assert abs(error) < .00003, (counts, angle, start, error)

    page.evaluate("""() => {
        const report = ([movementX,movementY]) => new PointerEvent('pointermove',
            {pointerType:'mouse', movementX, movementY});
        window.replay = (pairs,bundle=false) => {
            const samples=pairs.map(report);
            if(!bundle){
                for(const e of samples)document.dispatchEvent(e);
                return;
            }
            const total=pairs.reduce(([x,y],[u,v])=>[x+u,y+v],[0,0]);
            const event=report(total);
            Object.defineProperty(event,'getCoalescedEvents',{value:()=>samples});
            document.dispatchEvent(event);
        };
    }""")
    page.mouse.click(337, 390)
    capture(page, True)
    start = heading()
    page.mouse.move(683, 384)  # exact host recenter, not an intentional turn
    turned(0)
    page.mouse.move(689, 384)
    turned(6)
    page.mouse.move(683, 384)
    turned(0)

    # Opposite vertical reports used to hit a pitch limit and leave a tilt.
    page.evaluate("replay([[0,1000],[0,-1000]])")
    turned(0)
    expect(page.locator('#health')).to_be_visible()
    expect(page.locator('#health')).to_contain_text('Aquamarine')
    page.evaluate("replay([[1,0],[2,0],[1,0],[-682,384],[2,0],[1,0],[2,0]],true)")
    turned(9)
    page.evaluate("replay([[-9,0]])")
    turned(0)
    print('PASS Recenter, six-count nudge, vertical cancellation and isolated jump')

    # A quick turn can be a single report or dozens delivered together.
    page.evaluate("replay([[1,0],[420,0]])")
    turned(421)
    page.evaluate("replay([[-421,0]])")
    turned(0)
    page.evaluate("replay(Array(30).fill([36,0]),true)")
    turned(1080)
    page.evaluate("replay(Array(30).fill([-36,0]))")
    turned(0)
    print('PASS Precise quick turns and coalesced swipes')

    # Queued motion must not leak through a menu or a capture transition.
    page.evaluate("""() => {
        replay([[160,0]]);
        document.exitPointerLock();
        replay([[120,0]]);
    }""")
    capture(page, False)
    expect(page.locator('#headline')).to_have_text('Game paused')
    page.evaluate("""() => {
        const canvas=document.querySelector('#cave'),lock=canvas.requestPointerLock.bind(canvas);
        window.requests=[];
        canvas.requestPointerLock=options=>{
            requests.push(!!options?.unadjustedMovement);
            if(!options)return lock();
            return Promise.reject(new DOMException('No raw input','NotSupportedError'));
        };
    }""")
    page.keyboard.press('p')
    capture(page, True)
    assert page.evaluate('requests') == [True, False]
    turned(0)
    page.evaluate("replay([[5,0]])")
    turned(5)
    page.keyboard.press('j')
    capture(page, False)
    page.mouse.move(390, 500)
    page.keyboard.press('Escape')
    capture(page, True)
    page.mouse.move(683, 384)
    turned(5)
    print('PASS Unlock cleanup, raw-input fallback and journal relock')

