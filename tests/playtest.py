"""End-to-end checks for the packaged game, using a disposable Chrome profile."""
import math
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
KEY='crystalCavern.save.v1'
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1366,'height':768})
    errors=[]
    page.on('pageerror',lambda error: errors.append(str(error)))
    page.on('console',lambda msg: errors.append(msg.text) if msg.type=='error' else None)
    page.goto((ROOT/'Crystal Cavern.html').as_uri())
    page.set_default_timeout(9000)
    def state():
        return page.evaluate('k=>JSON.parse(localStorage.getItem(k))', KEY)
    def seed(**kwargs):
        page.evaluate('([k,v])=>localStorage.setItem(k, JSON.stringify(v))',[KEY,kwargs])
        page.reload()
        ready()
    def ready():
        page.wait_for_selector('#loading',state='detached')
        page.wait_for_function("document.getElementById('curtain').className===''")
        page.wait_for_timeout(290)
        assert not errors,errors
    press=page.keyboard.press
    def row(action,n):
        return page.locator(f'button[data-act="{action}"][data-n="{n}"]')
    def mines(n):
        page.wait_for_function("([k,n])=>JSON.parse(localStorage.getItem(k)||'{}').smashes>=n",arg=[KEY,n])
    def travel(n,label):
        press('m')
        row('travel',n).click()
        expect(page.locator('#place')).to_have_text(label)
        ready()
        assert state()['cave']==n
    def snap(name):
        page.screenshot(path=str(ROOT/'build'/(name+'.png')))
    def sweep():
        page.mouse.move(935,418)
        page.mouse.down(button='right')
        for i in range(33):
            a=i*math.pi/16
            page.mouse.move(683+246*math.cos(a),418+168*math.sin(a))
            page.wait_for_timeout(48)
        page.mouse.up(button='right')
        page.wait_for_timeout(1020)
    ready()
    snap('opening')
    press('j')
    expect(page.locator('.lesson h3')).to_have_text('Locked cache')
    page.locator('button[data-act=track]').click()
    expect(page.locator('#tracker')).to_be_visible()
    press('q')
    page.keyboard.down('f')
    mines(1)
    page.keyboard.up('f')
    page.wait_for_timeout(1940)
    assert state()['count']==0
    page.mouse.move(942,408)
    page.mouse.down(button='right')
    page.wait_for_timeout(310)
    snap('vacuum')
    page.mouse.up(button='right')
    page.wait_for_timeout(980)
    partial=state()['count']
    assert 0<partial<214
    sweep()
    total=state()['count']
    assert partial<total<=214
    press('e')
    ready()
    assert state()['coins']==total and not state()['count']
    page.reload()
    ready()
    expect(page.locator('#coins')).to_have_text(str(total))
    print('Aimed pickup, sweep, sale and reload',partial,total,flush=True)

    page.mouse.click(963,586)
    expect(page.locator('#clue')).to_contain_text('Dash into the lock')
    page.wait_for_timeout(1020)
    assert state()['smashes']==1
    press('Space')
    expect(page.locator('#clue')).to_contain_text('Smash the wood')
    page.keyboard.down('f')
    mines(2)
    page.keyboard.up('f')
    assert state()['records'][0][0]==1
    page.wait_for_timeout(1110)
    sweep()
    press('e')
    ready()
    assert state()['coins']>=590
    press('u')
    row('buy',0).click()
    row('buy',2).click()
    assert state()['levels']==[1,0,1,0,0,0]
    press('Escape')
    print('Dash-locked cache and two earned upgrades passed',flush=True)

    seed(coins=100000000,smashes=4,count=495,value=495,levels=[5,0,4])
    press('m')
    assert row('travel',1).is_disabled()
    press('Escape')
    page.mouse.click(843,310)
    mines(5)
    page.wait_for_timeout(1100)
    assert state()['count']==495
    page.keyboard.down('Shift')
    page.keyboard.down('ArrowRight')
    expect(page.locator('#pack')).to_have_class('counter full')
    page.keyboard.up('ArrowRight')
    page.keyboard.up('Shift')
    assert state()['count']==500
    press('e')
    ready()
    assert state()['coins']>=100000500
    press('u')
    for i in [1,3,4,5]:
        row('buy',i).click()
    assert state()['levels']==[5,1,4,1,1,1]
    press('Escape')
    print('No bypass of seal gate, directional surge, capacity and all gear passed',flush=True)

    seed(coins=1000000,levels=[5,5,5],won=True,prisms=3,unlocked=3,cave=3)
    travel(4,'Frostfall Rift')
    assert state()['levels']==[5,5,5,0,0,0]
    assert state()['coins']==845000 and not state()['won']
    print('Original ending migrated and cave 5 unlocked',flush=True)
    seed(version=2,coins=100000000,records=[[20,20,9000] for _ in range(9)]+[[4,10,8499]],levels=[13,6,9,5,6,4])
    press('m')
    page.wait_for_timeout(320)
    snap('map')
    press('Escape')
    for i,label in enumerate(['Ember Depths','Jade Hollow','Astral Vault','Frostfall Rift','Sunken Reef','Clockwork Mine','Thunder Peaks','Echo Ruins','Heart of Night'],1):
        travel(i,label)
        if i==5:snap('reef')
    print('All ten caves rendered and all unlocks purchased',flush=True)
    page.keyboard.down('f')
    mines(1)
    page.keyboard.up('f')
    page.wait_for_timeout(860)
    sweep()
    expect(page.locator('#headline')).to_have_text('Master miner!',timeout=11000)
    assert state()['won']
    press('Escape')
    travel(0,'Glimmer Grotto')
    press('b')
    press('Escape')
    page.locator('[data-act=steady]').click()
    assert state()['muted'] and state()['steady']
    page.locator('[data-act=confirm]').click()
    page.locator('[data-act=reset]').click()
    ready()
    assert state()['coins']==0 and state()['cave']==0 and state()['levels']==[0]*6
    page.set_viewport_size({'width':900,'height':540})
    page.wait_for_timeout(380)
    snap('small')
    assert not errors,errors
    print('Final seal, endless play, free return, camera preference, mute and reset passed',flush=True)
    browser.close()
