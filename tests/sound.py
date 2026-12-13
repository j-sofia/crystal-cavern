"""Measure the real stereo Web Audio output of every mixer channel, without speakers."""
from pathlib import Path

from playwright.sync_api import sync_playwright

source = Path(__file__).resolve().parents[1] / 'src' / 'sound.js'
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel='chrome', headless=True)
    page = browser.new_page()
    results = page.evaluate("""async source => {
        const url = URL.createObjectURL(new Blob([source], {type:'text/javascript'}))
        const {Sound, volumes} = await import(url)
        const rate = 24000
        window.AudioContext = function() {
            const ctx = new OfflineAudioContext(2, rate, rate)
            // play() waits for real-time audio permission. Offline contexts
            // accept scheduling before startRendering() but report suspended.
            Object.defineProperty(ctx, 'state', {value:'running'})
            return ctx
        }
        async function render(event, levels, change) {
            let seed = 127
            Math.random = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 2**32
            const sound = new Sound()
            sound.setCave(1)
            // Exercise either half of the background separately.
            if (event !== 'music') sound.music = () => {}
            if (event === 'music') sound.ambience = () => {}
            sound.setVolumes(volumes(levels))
            sound.init()
            clearInterval(sound.timer)
            if (event === 'ambience') sound.ambience(0, sound.theme[0])
            else if (event === 'vacuum' || event === 'boost') sound.setVacuum(true, event === 'boost')
            else if (event === 'skid') sound.setSlide(1)
            else if (event !== 'music') sound.play(event)
            if (change) sound.setVolumes({...sound.levels, ...change})
            const buffer = await sound.ctx.startRendering()
            let squares = 0
            for (let i = 0; i < 2; i++) {
                for (const v of buffer.getChannelData(i)) squares += v * v
            }
            return Math.sqrt(squares / (2 * rate))
        }
        const effects = {
            vacuum: 'vacuum boost', mining: 'hit swing break shield crack critical',
            pickups: 'collect', movement: 'step jump dash wall land slide skid',
            rewards: 'sell unlock upgrade seal travel full win resonance', menus: 'click error',
            music: 'music', ambience: 'ambience'
        }
        const muted = Object.fromEntries(Object.keys(effects).map(id => [id, 0]))
        const results = {}
        for (const [channel, list] of Object.entries(effects)) {
            for (const event of list.split(' ')) {
                const solo = await render(event, {...muted, [channel]:100})
                const leak = await render(event, {[channel]:0})
                if (!(solo > 1e-6 && leak === 0)) throw Error(event + ' solo ' + solo + ' leak ' + leak)
                results[event] = solo
            }
        }
        for (const event of ['vacuum', 'boost']) {
            const ratio = await render(event, {}) / results[event]
            if (Math.abs(ratio - .6) > .0001) throw Error(event + ' default ratio ' + ratio)
            results[event + 'Ratio'] = ratio
        }
        if (await render('break', {master:0}) !== 0) throw Error('Master leaked')
        const ratio = await render('break', {master:50, mining:50}) / results.break
        if (Math.abs(ratio - .25) > .0001) throw Error('Combined gain ' + ratio)
        const adjusted = await render('vacuum', {vacuum:100}, {vacuum:30}) / results.vacuum
        if (Math.abs(adjusted - .3) > .01) throw Error('Live vacuum adjustment ' + adjusted)
        return results
    }""", source.read_text(encoding='utf-8'))
    browser.close()
    print('Isolated', len(results) - 2, 'sounds. Default vacuum ratio',
          round(results['vacuumRatio'], 4), 'boost', round(results['boostRatio'], 4))
