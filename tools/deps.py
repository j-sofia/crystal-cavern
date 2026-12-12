from pathlib import Path
import urllib.request, tarfile,zipfile,io,shutil
v=Path("vendor")
v.mkdir(exist_ok=True)
Path("build").mkdir(exist_ok=True)
def fetch(url):
 print('fetching',url,flush=True)
 return io.BytesIO(urllib.request.urlopen(url,timeout=35).read())
def npm(name,version,files):
 base=name.split('/')[-1]
 f=tarfile.open(fileobj=fetch(f'https://registry.npmjs.org/{name}/-/{base}-{version}.tgz'))
 for source,target in files.items():
  with open(target,'wb') as out:
   shutil.copyfileobj(f.extractfile('package/'+source),out)
npm('three','0.170.0',{'build/three.module.js':v/'three.js','LICENSE':v/'three.LICENSE'})
npm('@esbuild/win32-x64','0.24.2',{'esbuild.exe':'build/esbuild.exe'})
from fontTools.ttLib import TTFont

for name,id,file in [('lilitaone','v17/i7dPIFZ9Zz-WBtRtedDbUEY','lilita'),('nunito','v32/XRXI3I6Li01BKofiOc5wtlZ2di8HDDsmRTM','nunito')]:
 font=TTFont(fetch(f'https://fonts.gstatic.com/s/{name}/{id}.ttf'))
 # Distribute the compressed original font without changing its name or glyphs.
 font.flavor='woff2'
 font.save(v/(file+'.woff2'))
 (v/(file+'.OFL')).write_bytes(fetch(f'https://raw.githubusercontent.com/google/fonts/main/ofl/{name}/OFL.txt').read())

