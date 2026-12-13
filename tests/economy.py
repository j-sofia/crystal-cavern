"""Run a fixed-seed balance simulation against the game's actual JS modules."""
from pathlib import Path
import shutil
import subprocess
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
out = root / 'build'
out.mkdir(exist_ok=True)
subprocess.run([shutil.which('esbuild') or out / 'esbuild.exe', 'tests/economy.js',
                '--bundle', '--alias:three=./vendor/three.js', '--outfile=build/economy.js'],
               cwd=root, check=True)
with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome', headless=True)
    page = browser.new_page()
    # Seed before loading gems.js, which grabs Math.random at import time.
    page.evaluate('''() => {
        let seed=127;
        Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
    }''')
    page.add_script_tag(path=out / 'economy.js')
    print(page.evaluate('simulate()'))
    browser.close()
