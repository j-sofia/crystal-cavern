"""Check the embedded page and WebGL in an isolated, hidden WebView2 build."""
from pathlib import Path
from subprocess import run,STARTUPINFO,STARTF_USESHOWWINDOW
from sys import path
from json import loads
import hashlib
root=Path(__file__).resolve().parents[1]
path.insert(0,str(root/'tools'))
from windows import package
work=root/'build'/'testview'
work.mkdir(exist_ok=True,parents=True)
def literal(p): return '@"'+str(p).replace('"','""')+'"'
game=root/'Crystal Cavern.html'
binary=root/'Crystal Cavern.exe'
assert game.read_bytes() in binary.read_bytes(), 'Rebuild the desktop edition'
print('Checked identical in-memory HTML in the release executable')
source=(root/'tools/Launcher.cs').read_text()
source=source.replace('Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData)',literal(work))
source=source.replace('WindowState = FormWindowState.Maximized;', 'ShowInTaskbar = false; Opacity = 0;')
source=source.replace('MessageBox.Show("Crystal Cavern could not open its game window.', 'File.WriteAllText('+literal(work/'error.log')+',error.ToString()); Environment.Exit(2); MessageBox.Show("Crystal Cavern could not open its game window.')
source=source.replace('page.Navigate(GameUrl);','''
            page.NavigationCompleted += async (sender,args) => {
                try {
                    if (!args.IsSuccess) throw new Exception("Navigation failed");
                    await System.Threading.Tasks.Task.Delay(1400);
                    string info = await page.ExecuteScriptAsync(@"({
                        cave: document.querySelector('#place').innerText,
                        webgl: !!document.querySelector('#cave').getContext('webgl2'),
                        loaded: !document.querySelector('#loading'),
                        width: innerWidth, height: innerHeight,
                        fonts: document.fonts.check('16px Lilita') && document.fonts.check('16px Nunito')
                    })");
                    File.WriteAllText(REPORT,info);
                    using(var output = File.Create(SNAPSHOT))
                        await page.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,output);
                    BeginInvoke(new MethodInvoker(Close));
                } catch(Exception ex) { Launcher.Report(ex); }
            };
            page.Navigate(GameUrl);'''.replace('REPORT',literal(work/'check.json')).replace('SNAPSHOT',literal(work/'view.png')))
(work/'Check.cs').write_text(source)
package(game,root/'tools/game.ico',work/'Check.exe',work/'Check.cs')
opts=STARTUPINFO()
opts.dwFlags|=STARTF_USESHOWWINDOW
opts.wShowWindow=0
run([work/'Check.exe'],cwd=work,startupinfo=opts,timeout=30,check=True)
info=loads((work/'check.json').read_text())
print(info)
assert info['webgl'] and info['loaded'] and info['fonts'] and info['cave']=='Glimmer Grotto'
