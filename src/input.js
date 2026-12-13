import {actionFor,normalizeKey} from './bindings.js';
import {touchControls} from './touch.js';

// The canvas owns relative mouse input only during play. Menu clicks never
// start a swing, and a browser-initiated unlock (Esc) always pauses the clock.
export function controls(canvas,save,audio,{playing,menu,command,look,focus,dash,jump,slide,clear,bindInput}){
  // Keep each physical input independent, even when both slots are held.
  const keys=new Set();
  let once=false,locked=false,pending=false,wantLock=false;
  let ignoreEscapeUntil=0,drag=false;
  const touch=touchControls(canvas,save,{
    release,look,press(id){
      if(!playing())return;
      if(id==='touchMine')once=true;
      if(id==='touchDash')dash();
      if(id==='touchJump')jump();
      if(id==='touchSlide')slide();
      if(id==='touchTrack')focus();
    }
  });
  function key(action){
    if(action==='focus'&&touch.has('touchTrack'))return true;
    return save.bindings[action].some(code=>code&&(keys.has(code)||
      (code==='Shift'||code==='Control'||code==='Alt')&&(keys.has(code+'Left')||keys.has(code+'Right'))));
  }
  const shortcuts=['sell','shopRoute','caves','audio','journal','track'];
  function reset(){
    touch.reset();keys.clear();once=false;
    audio.setVacuum(false);
    clear();
  }
  function failed(){
    pending=false;
    if(!locked&&wantLock){
      wantLock=false;drag=true;
      document.body.classList.add('drag');
    }
  }
  function capture(){
    // Resume can restore captured look during the countdown. Movement and
    // tool events remain gated by playing() until the player is back.
    if(pending||locked||menu())return;
    wantLock=true;
    if(!canvas.requestPointerLock){failed();return;}
    pending=true;
    try{canvas.requestPointerLock()?.catch(failed);}catch{failed();}
  }
  function release(){
    wantLock=false;
    if(document.pointerLockElement===canvas)document.exitPointerLock();
  }
  document.addEventListener('pointerlockerror',failed);
  document.addEventListener('pointerlockchange',()=>{
    const was=locked;
    locked=document.pointerLockElement===canvas;
    pending=false;
    document.body.classList.toggle('locked',locked);
    if(locked){
      document.body.classList.remove('drag');
      drag=false;
      if(!wantLock||menu())release();
    }else if(was&&wantLock){
      wantLock=false;
      reset();
      ignoreEscapeUntil=performance.now()+160;
      if(!menu())command('pause',true);
    }
  });
  document.addEventListener('mousemove',e=>{
    if(!playing()||(!locked&&!(drag&&e.buttons)))return;
    const k=.0025*save.sensitivity/100;
    look(-e.movementX*k,e.movementY*k*(save.inverted?1:-1));
  });
  function press(code,action){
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
    if(!locked&&!pending&&!drag&&!code.startsWith('Mouse'))capture();
    // A second key for a held action keeps it down without a second impulse.
    const held=key(action);
    keys.add(code);
    if(held)return;
    if(action==='dash')dash();
    if(action==='jump')jump();
    if(action==='slide')slide();
    if(action==='focus')focus();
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
      if(!e.repeat&&performance.now()>=ignoreEscapeUntil)command(menu()?'close':'pause');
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
  addEventListener('keyup',e=>keys.delete(e.code));
  addEventListener('contextmenu',e=>e.preventDefault());
  addEventListener('pointerdown',()=>audio.unlock(),true);
  canvas.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='mouse'||!playing())return;
    canvas.focus({preventScroll:true});
    const action=actionFor(save.bindings,'Mouse'+e.button);
    if(!locked&&!drag&&!['pause','fullscreen'].includes(action)&&!shortcuts.includes(action))capture();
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
    captured:()=>locked||pending&&wantLock,
    mine:()=>touch.has('touchMine')||key('mine')||once,
    vacuum:()=>touch.has('touchVac')||key('vacuum'),
    jump:()=>key('jump')||touch.has('touchJump'),
    takePress(){const down=once;once=false;return down;},
    axes:()=>touch.has('stick')?touch.axes():[+key('right')-key('left'),+key('forward')-key('back')],
    update(dt){
      const yaw=+key('lookLeft')-key('lookRight'),pitch=+key('lookUp')-key('lookDown');
      if(yaw||pitch)look(yaw*dt*2.42,pitch*dt*1.57);
    }
  };
}
