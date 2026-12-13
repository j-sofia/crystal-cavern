"""Check the title, WebGL, tools and movement in an isolated, hidden WebView2 build."""
from pathlib import Path
from subprocess import run,STARTUPINFO,STARTF_USESHOWWINDOW
from sys import path
from json import loads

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
                    // Wait on the rendered HUD, allowing for slow WebGL startup.
                    Func<string, System.Threading.Tasks.Task> waitFor = async condition => {
                        for(int i=0;i<80;i++){
                            if(await page.ExecuteScriptAsync(condition)=="true")return;
                            await System.Threading.Tasks.Task.Delay(50);
                        }
                        throw new Exception("WebView2 timed out waiting for " + condition);
                    };
                    await waitFor("!!document.querySelector('#titleScreen:not([hidden]) #playSlot:enabled')?.offsetWidth && !document.pointerLockElement");
                    await page.ExecuteScriptAsync("document.querySelector('#playSlot').click()");
                    await waitFor("document.querySelector('#titleScreen').hidden && !document.querySelector('#loading,#curtain.fade') && !!document.querySelector('#reticle.ready') && !document.pointerLockElement");
                    await page.CallDevToolsProtocolMethodAsync("Input.dispatchMouseEvent", @"{""type"":""mousePressed"",""x"":400,""y"":250,""button"":""left"",""buttons"":1,""clickCount"":1}");
                    await System.Threading.Tasks.Task.Delay(85);
                    await page.CallDevToolsProtocolMethodAsync("Input.dispatchMouseEvent", @"{""type"":""mouseReleased"",""x"":400,""y"":250,""button"":""left"",""buttons"":0,""clickCount"":1}");
                    await System.Threading.Tasks.Task.Delay(800);
                    string info = await page.ExecuteScriptAsync(@"({
                        haslock: !!document.pointerLockElement,
                        focused: document.hasFocus(),

                        target: document.querySelector('#health span').textContent,
                        health: document.querySelector('#health .meter div').style.width,
                        reticle: document.querySelector('#reticle').className,
                        cave: document.querySelector('#place').innerText,
                        webgl: !!document.querySelector('#cave').getContext('webgl2'),
                        loaded: !document.querySelector('#loading'),
                        width: innerWidth, height: innerHeight,
                        fonts: document.fonts.check('16px Lilita') && document.fonts.check('16px Nunito')
                    })");
                    File.WriteAllText(REPORT,info);
                    using(var output = File.Create(SNAPSHOT))
                        await page.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,output);
                    await page.ExecuteScriptAsync(@"window.buttonsSeen=[];
                        addEventListener('mousedown', e => {
                            if(e.isTrusted) buttonsSeen.push(e.button);
                        }, true);
                        window.suction=()=>!!document.querySelector('#vacuum.active') && !!document.querySelector('#reticle.suction');
                        window.released=()=>!document.querySelector('#vacuum.active, #reticle.suction');");
                    await page.CallDevToolsProtocolMethodAsync("Input.dispatchMouseEvent", @"{""type"":""mousePressed"",""x"":400,""y"":250,""button"":""right"",""buttons"":2,""clickCount"":1}");
                    await waitFor("suction()");
                    await page.ExecuteScriptAsync("window.heldVacuum=suction() && !document.querySelector('#smash.active')");
                    await page.CallDevToolsProtocolMethodAsync("Input.dispatchMouseEvent", @"{""type"":""mouseReleased"",""x"":400,""y"":250,""button"":""right"",""buttons"":0,""clickCount"":1}");
                    await waitFor("released()");
                    await page.ExecuteScriptAsync("window.releasedVacuum=released()");
                    // While standing still the shop arrow tracks horizontal look.
                    // Re-lock with the cursor off-center, simulate a recenter packet
                    // and then move six pixels each way, entirely inside WebView2.
                    await page.ExecuteScriptAsync(@"
                        window.bearingAngle=()=>parseFloat(document.querySelector('#bearing').style.transform.slice(7));
                        window.aimCheck={start:bearingAngle(),deltas:[]};
                        addEventListener('mousemove',e=>{
                            if(e.isTrusted && document.pointerLockElement && e.movementX) aimCheck.deltas.push(e.movementX);
                        },true);");
                    Func<System.Threading.Tasks.Task> journal = async () => {
                        foreach(string edge in new [] {"keyDown","keyUp"})
                            await page.CallDevToolsProtocolMethodAsync("Input.dispatchKeyEvent",
                                @"{""type"":""" + edge + @""",""code"":""KeyJ"",""key"":""j""}");
                    };
                    int centerX = int.Parse(await page.ExecuteScriptAsync("Math.floor(innerWidth/2)"));
                    int centerY = int.Parse(await page.ExecuteScriptAsync("Math.floor(innerHeight/2)"));
                    Func<int,int,System.Threading.Tasks.Task> moveMouse = async (x,y) => {
                        await page.CallDevToolsProtocolMethodAsync("Input.dispatchMouseEvent",
                            @"{""type"":""mouseMoved"",""x"":" + x + @",""y"":" + y + "}");
                        // Wait for the game to apply the movement and draw the HUD.
                        await page.ExecuteScriptAsync("window.drawn=false;requestAnimationFrame(()=>requestAnimationFrame(()=>window.drawn=true))");
                        await waitFor("drawn");
                    };
                    await journal();
                    await waitFor("!document.pointerLockElement && document.querySelector('#modal').dataset.view==='journal'");
                    await moveMouse(64,70);
                    await journal();
                    await waitFor("!!document.pointerLockElement");
                    await moveMouse(centerX,centerY);
                    await page.ExecuteScriptAsync("aimCheck.recenter=bearingAngle()");
                    await moveMouse(centerX+6,centerY);
                    await page.ExecuteScriptAsync("aimCheck.turn=bearingAngle()");
                    await moveMouse(centerX,centerY);
                    await page.ExecuteScriptAsync("aimCheck.restored=bearingAngle()");
                    // Walk into the first shaft with real keys. Measure the displayed
                    // countdown using WebView's clock, independent of the frame rate.
                    await page.ExecuteScriptAsync(@"window.fallTimes = [];
                        new MutationObserver(() => fallTimes.push(performance.now()))
                        .observe(document.querySelector('#respawn'),{attributes:true,attributeFilter:['hidden']});");
                    foreach (string key in new [] {"W","A"})
                        await page.CallDevToolsProtocolMethodAsync("Input.dispatchKeyEvent",
                            @"{""type"":""keyDown"",""code"":""Key" + key + @""",""key"":""" + key.ToLowerInvariant() + @"""}");
                    for(int i=0;i<160;i++){
                        await System.Threading.Tasks.Task.Delay(60);
                        if(await page.ExecuteScriptAsync("fallTimes.length>=2")=="true")break;
                    }
                    foreach (string key in new [] {"W","A"})
                        await page.CallDevToolsProtocolMethodAsync("Input.dispatchKeyEvent",
                            @"{""type"":""keyUp"",""code"":""Key" + key + @""",""key"":""" + key.ToLowerInvariant() + @"""}");
                    File.WriteAllText(FALL,await page.ExecuteScriptAsync(@"({
                        elapsed: fallTimes[1]-fallTimes[0],
                        recovered: document.querySelector('#respawn').hidden && !!document.querySelector('#reticle.ready'),
                        haslock: !!document.pointerLockElement
                    })"));
                    // A held jump must land and settle before the key comes up.
                    await page.ExecuteScriptAsync(@"window.moves=new Set();
                        new MutationObserver(()=>moves.add(document.querySelector('#momentum').dataset.move))
                        .observe(document.querySelector('#momentum'),{attributes:true,attributeFilter:['data-move']});");
                    Func<bool, System.Threading.Tasks.Task> space = down =>
                        page.CallDevToolsProtocolMethodAsync("Input.dispatchKeyEvent", down
                            ? @"{""type"":""keyDown"",""code"":""Space"",""key"":"" ""}"
                            : @"{""type"":""keyUp"",""code"":""Space"",""key"":"" ""}");
                    await space(true);
                    await waitFor("moves.has('jump') && document.querySelector('#momentum').hidden");
                    await page.ExecuteScriptAsync("window.heldLanded=!moves.has('hop'); moves.clear()");
                    await space(false);
                    // Forward is the fifth mouse button (DOM button 4, buttons bit 16).
                    // Strafe, slide with the side button and tap once per jump.
                    await page.CallDevToolsProtocolMethodAsync("Input.dispatchKeyEvent", @"{""type"":""keyDown"",""code"":""KeyD"",""key"":""d""}");
                    await page.CallDevToolsProtocolMethodAsync("Input.dispatchMouseEvent", @"{""type"":""mousePressed"",""x"":400,""y"":250,""button"":""forward"",""buttons"":16,""clickCount"":1}");
                    await page.CallDevToolsProtocolMethodAsync("Input.dispatchMouseEvent", @"{""type"":""mouseReleased"",""x"":400,""y"":250,""button"":""forward"",""buttons"":0,""clickCount"":1}");
                    await waitFor("moves.has('slide')");
                    // Count the simulated flight time using the game's frame cap.
                    // Aim the second press at the landing buffer, even at low FPS.
                    await page.ExecuteScriptAsync(@"window.airtime=0;
                        let lastFrame=performance.now();
                        requestAnimationFrame(function measure(now) {
                            if(document.querySelector('#momentum').dataset.move==='jump')
                                airtime+=Math.min(58,now-lastFrame);
                            lastFrame=now;
                            if(airtime<420)requestAnimationFrame(measure);
                        });");
                    await space(true);
                    await space(false);
                    await waitFor("airtime>=420");
                    await space(true);
                    await space(false);
                    await waitFor("moves.has('hop')");
                    await page.CallDevToolsProtocolMethodAsync("Input.dispatchKeyEvent", @"{""type"":""keyUp"",""code"":""KeyD"",""key"":""d""}");
                    // Keep Shift held long enough to catch a duplicate vacuum binding.
                    await page.ExecuteScriptAsync("moves.delete('dash')");
                    await page.CallDevToolsProtocolMethodAsync("Input.dispatchKeyEvent", @"{""type"":""keyDown"",""code"":""ShiftLeft"",""key"":""Shift"",""windowsVirtualKeyCode"":16,""modifiers"":8}");
                    await waitFor("moves.has('dash')");
                    await System.Threading.Tasks.Task.Delay(480);
                    File.WriteAllText(MOVES,await page.ExecuteScriptAsync(@"({
                        buttons: buttonsSeen, moves: Array.from(moves), heldLanded,
                        vacuum: heldVacuum, released: releasedVacuum,
                        shiftVacuum: !released(), haslock: !!document.pointerLockElement, aimCheck
                    })"));
                    await page.CallDevToolsProtocolMethodAsync("Input.dispatchKeyEvent", @"{""type"":""keyUp"",""code"":""ShiftLeft"",""key"":""Shift"",""windowsVirtualKeyCode"":16}");
                    BeginInvoke(new MethodInvoker(Close));
                } catch(Exception ex) { Launcher.Report(ex); }
            };
            page.Navigate(GameUrl);'''.replace('REPORT',literal(work/'check.json')).replace('SNAPSHOT',literal(work/'view.png')).replace('MOVES',literal(work/'moves.json')).replace('FALL',literal(work/'fall.json')))
(work/'Check.cs').write_text(source)
package(game,root/'tools/game.ico',work/'Check.exe',work/'Check.cs')
opts=STARTUPINFO()
opts.dwFlags|=STARTF_USESHOWWINDOW
opts.wShowWindow=0
run([work/'Check.exe'],cwd=work,startupinfo=opts,timeout=30,check=True)
info=loads((work/'check.json').read_text())
print(info)
assert info['webgl'] and info['loaded'] and info['fonts'] and info['cave']=='Glimmer Grotto'
assert info['target']=='Aquamarine' and info['reticle']=='ready'
assert 0 < float(info['health'].rstrip('%')) < 100
assert info['haslock'], 'WebView2 did not grant mouse capture'
controls=loads((work/'moves.json').read_text())
aim=controls['aimCheck']
print('WebView2 mouse look',aim)
assert len(aim['deltas'])>=3 and aim['deltas'][0]>100 and aim['deltas'][-2:]==[6,-6], 'Missing trusted recenter and aim packets'
assert abs(aim['recenter']-aim['start'])<.0001, 'Camera jumped when WebView2 recentered on relock'
assert abs(aim['turn']-aim['start']+6*.0025)<.0001, 'Small mouse movement lost or applied twice after relock'
assert abs(aim['restored']-aim['start'])<.0001, 'Opposite mouse moves caused aim drift'
fall=loads((work/'fall.json').read_text())
print('WebView2 respawn',fall)
assert fall['recovered'] and fall['haslock'] and abs(fall['elapsed']-3000)<200
print('WebView2 controls',controls)
assert controls['haslock'], 'Lost mouse capture during input checks'
assert 2 in controls['buttons'] and controls['vacuum'] and controls['released'], 'Right mouse vacuum hold or release failed'
assert 4 in controls['buttons'], 'Forward mouse button did not reach WebView2 as DOM button 4'
assert controls['heldLanded'], 'Holding Space launched a second jump'
assert all(action in controls['moves'] for action in ('slide','jump','hop')), 'Side-button slide and bunnyhop sequence failed'
assert 'dash' in controls['moves'] and not controls['shiftVacuum'], 'Shift must dash without using the vacuum'
