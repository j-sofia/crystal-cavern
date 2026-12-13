"""Bundle the game as one offline HTML page with the fonts and notices included."""
from base64 import b64encode
from html import escape
from pathlib import Path
import os
import subprocess
import shutil
ROOT=Path(__file__).resolve().parents[1]
os.chdir(ROOT)
Path('build').mkdir(exist_ok=True)
esbuild=shutil.which('esbuild') or 'build/esbuild.exe'
subprocess.run([esbuild,'src/game.js','--bundle','--minify','--legal-comments=none',
 '--alias:three=./vendor/three.js','--outfile=build/bundle.js'],check=True)
def read(path): return Path(path).read_text(encoding='utf-8-sig')
css=read('src/style.css')
for font in ('lilita','nunito'):
 data=b64encode(Path('vendor',font+'.woff2').read_bytes()).decode()
 css=css.replace(font.upper()+'_DATA',data)
licenses=('LICENSE','vendor/three.LICENSE','vendor/lilita.OFL','vendor/nunito.OFL')
notices='\n'.join(escape(read(path)) for path in licenses)
html=read('src/index.html').replace('GAME_STYLE',css).replace('GAME_CODE',read('build/bundle.js')).replace('</body>','<pre hidden>'+notices+'</pre></body>')
mark=b64encode(Path('tools/icon.svg').read_bytes()).decode()
html=html.replace('</head>',f'<link rel="icon" href="data:image/svg+xml;base64,{mark}"></head>')
out=Path('Crystal Cavern.html')
out.write_text(html,encoding='utf-8',newline='\n')
print('Created',out,out.stat().st_size,'bytes')
