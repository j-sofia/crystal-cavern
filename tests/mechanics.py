"""Run mechanics against the actual game modules in a throwaway Chrome profile."""
from pathlib import Path
import shutil
import subprocess

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def main():
    out = ROOT / 'build'
    out.mkdir(exist_ok=True)
    esbuild = shutil.which('esbuild') or out / 'esbuild.exe'
    subprocess.run([
        esbuild, 'tests/mechanics.js', '--bundle', '--alias:three=./vendor/three.js',
        '--outfile=build/mechanics.js',
    ], cwd=ROOT, check=True)
    harness = out / 'mechanics.html'
    harness.write_text('<!DOCTYPE html><meta charset="utf-8"><script src="mechanics.js"></script>',
                       encoding='utf-8')
    with sync_playwright() as p:
        browser = p.chromium.launch(channel='chrome', headless=True)
        try:
            page = browser.new_page()
            page.goto(harness.as_uri())
            result = page.evaluate('runMechanics()')
            for name in result['passed']:
                print('PASS', name)
            if result['failed']:
                raise AssertionError('\n'.join(result['failed']))
            print(f"{result['checks']} assertions passed")
        finally:
            browser.close()


if __name__ == '__main__':
    main()
