"""Pack the hand-authored SVG mark at multiple sizes for Windows."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from struct import pack
import os
os.chdir(Path(__file__).resolve().parent)
sizes=(16,20,24,32,40,48,64,96,128,256)
header=pack('<HHH',0,1,len(sizes))
entries=bytearray()
images=bytearray()
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome',headless=True)
    page=browser.new_page()
    page.set_content('<style>body{margin:0}svg{display:block;width:100%}</style>'+Path('icon.svg').read_text(encoding='utf-8-sig'))
    for size in sizes:
        page.set_viewport_size({'width':size,'height':size})
        data=page.screenshot(omit_background=True)
        entries+=pack('<BBBBHHII',size%256,size%256,0,0,1,32,len(data),6+16*len(sizes)+len(images))
        images+=data
    browser.close()
Path('game.ico').write_bytes(header+entries+images)
