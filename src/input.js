import {actionFor,normalizeKey} from './bindings.js';
import {touchControls} from './touch.js';
import {mouseLook} from './mouselook.js';

// The canvas owns relative mouse input only during play. Menu clicks never
// start a swing, and a browser-initiated unlock (Esc) always pauses the clock.
export function controls(canvas,save,audio,{playing,menu,command,look,dash,jump,slide,clear,bindInput}){
  // Keep each physical input independent, even when both slots are held.
  const keys=new Set();
  let once=false,locked=false,pending=null,wantLock=false;
  let ignoreEscapeUntil=0,closingWithEscape=false,deferredCapture=false;
  const mouse=mouseLook(()=>wantLock&&document.pointerLockElement===canvas&&playing(),look,save);
  const touch=touchControls(canvas,save,{
    release,look,press(id){
      if(!playing())return;
      if(id==='touchMine')once=true;
      if(id==='touchDash')dash();
      if(id==='touchJump')jump();
      if(id==='touchSlide')slide();
    }
  });
  function key(action){
    return save.bindings[action].some(code=>code&&(keys.has(code)||
      (code==='Shift'||code==='Control'||code==='Alt')&&(keys.has(code+'Left')||keys.has(code+'Right'))));
  }
  const shortcuts=['sell','shopRoute','caves','audio','journal','track'];
  function reset(){
    mouse.reset();touch.reset();keys.clear();once=false;
    audio.setVacuum(false);
    clear();
  }
  function requestLock(raw){
    const request=pending={};
    function failed(error){
      if(pending!==request)return;
      if(raw&&wantLock&&!menu()&&(!error||error.name==='NotSupportedError'||error.name==='TypeError')){
        requestLock(false);
        return;
      }
      pending=null;
      if(!locked)wantLock=false;
    }
    try{
      const result=raw?canvas.requestPointerLock({unadjustedMovement:true}):canvas.requestPointerLock();
      // Promise-based browsers can also emit a late pointerlockerror for
      // the raw request. Only legacy requests need that event to settle.
      if(result?.catch)result.catch(failed);
      else request.failed=failed;
    }catch(error){failed(error);}
  }
  function capture(){
    // Resume can restore captured look during the countdown. Movement and
    // tool events remain gated by playing() until the player is back.
    // On Escape the browser may cancel pointer lock after keydown. Wait for
    // release so a menu dismissal cannot also trigger an unlock and pause.
    if(closingWithEscape){deferredCapture=true;return;}
    if(pending||locked||menu()||!canvas.requestPointerLock)return;
    wantLock=true;
    mouse.reset();
    requestLock(true);
  }
  function release(){
    deferredCapture=wantLock=false;
    mouse.reset();
    if(document.pointerLockElement===canvas)document.exitPointerLock();
  }
  document.addEventListener('pointerlockerror',()=>pending?.failed?.());
  document.addEventListener('pointerlockchange',()=>{
    const was=locked;
    locked=document.pointerLockElement===canvas;
    pending=null;
    document.body.classList.toggle('locked',locked);
    if(locked){
      if(!wantLock||menu())release();
      else ignoreEscapeUntil=0; // A new capture ends the previous unlock gesture.
    }else if(was&&wantLock){
      wantLock=false;
      reset();
      ignoreEscapeUntil=performance.now()+160;
      if(!menu())command('pause',true);
    }
  });
  function press(code,action){
    // Directional actions can arrive between the last move and the next frame.
    if(action==='dash'||action==='sell')mouse.update();
    if(action.startsWith('quest')){
      if(playing())command('selectQuest',+action.slice(5));
      return;
    }
    if(action==='pause'){command(menu()?'close':'pause');return;}
    if(shortcuts.includes(action)){
      if(!menu()||menu()===action||action==='audio')command(action);
      return;
    }
    if(action==='fullscreen'){
      const toggle=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();
      toggle?.catch(()=>command('fullscreenFailed'));
      return;
    }
    if(!playing())return;
    // Browsers require a user gesture. Keyboard-only starts capture on
    // the first gameplay key just as a click in the cave does.
    if(!code.startsWith('Mouse'))capture();
    // A second key for a held action keeps it down without a second impulse.
    const held=key(action);
    keys.add(code);
    if(held)return;
    if(action==='dash')dash();
    if(action==='jump')jump();
    if(action==='slide')slide();
    if(action==='mine')once=true;
  }
  addEventListener('keydown',e=>{
    if(e.metaKey)return;
    const code=e.code;
    if(menu()==='bindings'){
      if(bindInput(code,e))e.preventDefault();
      return;
    }
    if(code==='Escape'){
      e.preventDefault();
      if(e.repeat||performance.now()<ignoreEscapeUntil)return;
      closingWithEscape=!!menu();
      command(closingWithEscape?'close':'pause');
      return;
    }
    if((e.ctrlKey&&!actionFor(save.bindings,'Control'))||(e.altKey&&!actionFor(save.bindings,'Alt')))return;
    const action=actionFor(save.bindings,normalizeKey(code));
    if(action==='fullscreen'||!menu()&&(action||['Space','Tab','Enter','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(code)))e.preventDefault();
    if(e.repeat)return;
    audio.unlock();
    if(!action)return;
    if(menu()&&(code==='Tab'||code==='Enter'||code==='Space'||code.startsWith('Arrow')))return;
    press(code,action);
  });
  addEventListener('keyup',e=>{
    keys.delete(e.code);
    if(e.code!=='Escape')return;
    closingWithEscape=false;
    if(deferredCapture){deferredCapture=false;capture();}
  });
  addEventListener('blur',()=>{closingWithEscape=deferredCapture=false;});
  addEventListener('contextmenu',e=>e.preventDefault());
  addEventListener('pointerdown',()=>audio.unlock(),true);
  canvas.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='mouse'||!playing())return;
    canvas.focus({preventScroll:true});
    const action=actionFor(save.bindings,'Mouse'+e.button);
    if(!['pause','fullscreen'].includes(action)&&!shortcuts.includes(action))capture();
  });
  // Mouse events, unlike pointerdown/up, also fire for simultaneous buttons.
  // Consume both edges of side clicks so they don't navigate browser history.
  addEventListener('mousedown',e=>{
    const code='Mouse'+e.button;
    if(e.button>=1)e.preventDefault();
    if(menu()==='bindings'){
      if(bindInput(code,e)){
        e.preventDefault();
        // A left mouse assignment can replace the dialog under the pointer.
        // Consume that click so it cannot also close the menu or pick a slot.
        if(e.button===0){
          const swallow=event=>{event.preventDefault();event.stopPropagation();};
          addEventListener('click',swallow,{capture:true,once:true});
          addEventListener('pointerdown',()=>removeEventListener('click',swallow,true),{capture:true,once:true});
        }
      }
      return;
    }
    if(menu()||!playing()||(!locked&&e.target!==canvas))return;
    const action=actionFor(save.bindings,code);
    if(action)press(code,action);
  });
  addEventListener('mouseup',e=>{
    if(e.button>=1)e.preventDefault();
    keys.delete('Mouse'+e.button);
  });
  addEventListener('auxclick',e=>e.preventDefault());
  addEventListener('pointercancel',e=>{if(e.pointerType==='mouse')reset();});
  return {
    reset,capture,release,key,
    captured:()=>locked||!!pending&&wantLock,
    mine:()=>touch.has('touchMine')||key('mine')||once,
    vacuum:()=>touch.has('touchVac')||key('vacuum'),
    takePress(){const down=once;once=false;return down;},
    axes:()=>touch.has('stick')?touch.axes():[+key('right')-key('left'),+key('forward')-key('back')],
    update(dt){
      mouse.update();
      const yaw=+key('lookLeft')-key('lookRight'),pitch=+key('lookUp')-key('lookDown');
      if(yaw||pitch)look(yaw*dt*2.42,pitch*dt*1.57);
    }
  };
}
