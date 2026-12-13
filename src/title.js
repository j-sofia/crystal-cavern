import {icon} from './icons.js';
import {caves,cleared} from './expedition.js';
import {number} from './progress.js';

const glyphs={
  play:'<path d="M9 5q0-3 3-1l17 10q3 2 0 4L12 28q-3 2-3-1Z"/>',
  settings:'<path fill-rule="evenodd" d="M13 1h6l1 4 3 1 4-1 3 5-3 3v6l3 3-3 5-4-1-3 1-1 4h-6l-1-4-3-1-4 1-3-5 3-3v-6l-3-3 3-5 4 1 3-1Zm3 9a6 6 0 1 0 .01 12A6 6 0 0 0 16 10"/>',
  delete:'<path d="M5 10h22l-2 18q0 2-3 2H10q-3 0-3-2ZM3 5h8l2-3h6l2 3h8v3H3Z"/><path d="M12 14v11m8-11v11" stroke="#202b48" stroke-width="2.7" stroke-linecap="round"/>',
  plus:'<path d="M13 4h6v9h9v6h-9v9h-6v-9H4v-6h9Z"/>',
  back:'<path d="M16 2v8h13v12H16v8L2 16Z"/>',
  exit:'<path d="M5 3h13v4H8v18h10v4H5Q3 29 3 27V5Q3 3 5 3Zm16 5 10 8-10 8v-6H12v-4h9Z"/>'
};
const svg=name=>'<svg aria-hidden="true" class="symbol" viewBox="0 0 32 32" fill="currentColor">'+glyphs[name]+'</svg>';

// Two faces of cut stone, each with a bright bevel above a deep shaded edge.
function logo(){
  function word(name,y,width,fill,shadow,edge){
    const text='<text x="300" y="'+y+'" textLength="'+width+'" lengthAdjust="spacingAndGlyphs">'+name+'</text>';
    return '<g stroke-linejoin="round" paint-order="stroke" text-anchor="middle">'+
      '<g transform="translate(0 13)" stroke="#060f2e" stroke-width="24">'+text+'</g>'+
      '<g stroke="#0b1539" stroke-width="23">'+text+'</g>'+
      '<g transform="translate(0 9)" stroke="'+shadow+'" stroke-width="10">'+text+'</g>'+
      '<g stroke="'+edge+'" stroke-width="7" fill="url(#'+fill+')">'+text+'</g></g>';
  }
  return `<h1 id="wordmark" aria-label="Crystal Cavern"><svg viewBox="0 0 600 345" aria-hidden="true">
    <defs>
      <linearGradient id="iceFace" x2="0" y2="1"><stop stop-color="#fff"/><stop offset=".48" stop-color="#beffff"/>
       <stop offset=".505" stop-color="#6af5ff"/><stop offset="1" stop-color="#18b5ff"/></linearGradient>
      <linearGradient id="sunFace" x2=".1" y2="1"><stop stop-color="#fffac0"/><stop offset=".51" stop-color="#ffe269"/>
       <stop offset=".53" stop-color="#ffcb3c"/><stop offset="1" stop-color="#ff871d"/></linearGradient>
      <path id="glint" d="M0-25C2-4 5-3 20 0 5 2 2 4 0 25-3 4-5 2-20 0-5-3-3-4 0-25Z" fill="white"/>
      <g id="prism"><path d="M0 0 33 26 23 80 0 102-24 80-33 26Z" fill="#6a50ff" stroke="#131c50" stroke-width="9" stroke-linejoin="round"/>
        <path d="M0 0-33 26-10 34 18 27Z" fill="#ffecff"/><path d="M0 0 18 27 33 26Z" fill="#bea3ff"/>
        <path d="M-33 26-10 34-6 91-24 80Z" fill="#856cff"/><path d="M-10 34 18 27 0 97Z" fill="#da94ff"/>
        <path d="M33 26 18 27 0 97 23 80Z" fill="#8444f6"/>
        <path d="M-23 80-33 26 0 0 33 26 23 80M-33 26-10 34 18 27 33 26M-10 34 0 0" stroke="#f9deff" stroke-width="3" fill="none"/></g>
    </defs>
    <g transform="rotate(-3 300 180)">
      <path fill="#ffcd42" d="M77 85 220 70 251 87ZM523 85 380 70 349 87Z"/>
      <use href="#prism" transform="translate(230 38) rotate(-33) scale(.69)"/>
      <use href="#prism" transform="translate(370 38) rotate(33) scale(.69)"/>
      <use href="#prism" x="300" y="6"/>
      ${word('CRYSTAL',184,546,'iceFace','#215abb','#dcffff')}
      ${word('CAVERN',299,477,'sunFace','#b34a1e','#fff198')}
      <g transform="translate(102 91)"><use href="#glint" class="twinkle"/></g>
      <g transform="translate(515 214)"><use href="#glint" class="twinkle late"/></g>
      <use href="#glint" x="320" y="32"/>
    </g></svg></h1>`;
}

function slotRow(entry,i,active){
  const n=i+1;
  let label='New game',summary='Empty slot',color='#b3ccec',art=svg('plus');
  if(entry?.save){
    const s=entry.save,c=caves[s.cave],seals=caves.filter((_,j)=>cleared(s,j)).length;
    label=c.name;color=c.color;art=icon('crystal');
    summary=icon('coin')+number(s.coins)+'<span>·</span>'+seals+' / '+caves.length+' seals';
  }else if(entry?.damaged){label='Unreadable save';summary='Choose another slot or delete this save.';}
  return `<div class="slotRow ${entry?'filled':''}" style="--tint:${color}">
    <button class="slotPick" data-play="${i}" ${entry?.damaged?'disabled':''}>
      <span class="slotStone">${art}</span>
      <span><small>Slot ${n}${entry?.save&&active===i?' &nbsp;·&nbsp; Last played':''}</small>
        <strong>${label}</strong><span class="slotStats">${summary}</span></span>
      ${entry?.save?svg('play'):''}
    </button>
    ${entry?'<button class="slotTrash" data-erase="'+i+'" title="Delete slot '+n+'" aria-label="Delete slot '+n+'">'+svg('delete')+'</button>':''}
  </div>`;
}

export function titleScreen(root,library,save,command){
  const desktop=location.hostname==='crystal-cavern.invalid';
  root.onclick=e=>{
    const el=e.target.closest('button');
    if(!el||el.disabled)return;
    const {play,erase,menu}=el.dataset;
    if(play!=null)command('play',+play);
    else if(erase!=null)command('askErase',+erase);
    else if(menu==='exit')window.close();
    else command(menu);
  };
  function audioButton(){
    const button=root.querySelector('[data-menu="audio"]');
    if(!button)return;
    button.innerHTML=icon(save.muted?'mute':'audio');
    button.ariaLabel=button.title=save.muted?'Unmute':'Mute';
  }
  function show(page,active,erase){
    const entry=library.slots[active],resume=!!entry?.save;
    let html;
    if(page==='slots'){
      html=`<section class="savePanel"><h1>Save slots</h1>
        ${library.slots.map((s,i)=>slotRow(s,i,active)).join('')}
        <button class="titleBack" data-menu="close">${svg('back')} Main menu</button></section>`;
    }else if(page==='askErase'){
      const target=library.slots[erase];
      html=`<section class="savePanel erasePanel"><h1>Delete slot ${erase+1}?</h1>
        <p>${target.save?caves[target.save.cave].name+' · '+number(target.save.smashes)+' smashed<br>':''}
          This permanently deletes the slot. All-time stats stay on this device.</p>
        <button class="action blue" data-menu="close">Cancel</button>
        <button class="eraseConfirm" data-menu="erase">Delete save</button></section>`;
    }else{
      html=`<div class="titleMain">${logo()}
        <nav aria-label="Main menu">
          <button class="action gold" id="playSlot" data-play="${active}">
            ${svg('play')}<span>${resume?'Continue':active<0?'Choose slot':'New game'}
            ${resume?'<small>Slot '+(active+1)+' · '+caves[save.cave].name+'</small>':''}</span>
          </button>
          <button class="titleOption" data-menu="slots">${icon('book')}Save slots</button>
          <button class="titleOption" data-menu="settings">${svg('settings')}Settings</button>
          <button class="titleOption" data-menu="stats">${icon('trophy')}All-Time Stats</button>
        </nav></div>
        <div class="titleTools"><button class="square" data-menu="audio"></button>
        ${desktop?'<button class="square" data-menu="exit" aria-label="Quit game" title="Quit game">'+svg('exit')+'</button>':''}</div>`;
    }
    root.innerHTML=html+'<div class="titleNotice" role="status" hidden></div>';
    root.hidden=false;root.inert=false;
    audioButton();
    if(!library.available)notice('Storage is unavailable. Progress will only last until you close the game.');
    const initial=root.querySelector(page==='askErase'?'[data-menu="close"]':'button:enabled');
    initial?.focus({preventScroll:true});
  }
  function notice(message){
    const el=root.querySelector('.titleNotice');
    el.textContent=message;el.hidden=false;
  }
  return {show,notice,audioButton};
}

// Look across the first seam without advancing the mining simulation.
export function titleCamera(camera,ore,fx,t){
  const vertical=camera.aspect<=1;
  const angle=.14+.16*Math.sin(.22*t);
  camera.position.set(ore.x-5.1*Math.cos(angle),1.89+.14*Math.sin(.36*t),ore.z-5.1*Math.sin(angle));
  camera.lookAt(ore.x,1.78,ore.z);
  camera.fov=vertical?72:55;
  camera.setViewOffset(innerWidth,innerHeight,vertical?0:-innerWidth*.213,vertical?-innerHeight*.05:0,innerWidth,innerHeight);
  camera.updateMatrixWorld();
  // Suspended gem dust drifts in front of and behind the aquamarine.
  for(let i=0;i<74;i++){
    const a=i*2.4+t*.074,r=1.8+i%12*.19;
    const x=ore.x+Math.sin(a)*r,z=ore.z+Math.cos(a)*r;
    const y=(i*1.37+t*(.08+i%3*.03))%5.6;
    const pulse=Math.max(0,Math.sin(t*1.25+i*8.1))**3;
    const tint=i%4?0xa6faff:0xffca66;
    fx.glow.add(x,y,z,.34,.34,tint,.4*pulse);
    fx.star.add(x,y,z,.07+.1*pulse,.09+.14*pulse,tint,.1+.84*pulse);
  }
}
