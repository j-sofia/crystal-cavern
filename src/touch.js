// Each finger owns one control until it lifts. Tools, jump and slide double
// as look surfaces so the right thumb can aim and steer in the same gesture.
export function touchControls(canvas,save,{look,press,release}){
  const contacts=new Map();
  const pad=document.getElementById('touchPad'),stick=document.getElementById('stick');
  let x=0,y=0;
  const enable=on=>document.body.classList.toggle('touch',on);
  const has=id=>{
    for(const p of contacts.values())if(p.id===id)return true;
    return false;
  };
  function center(){
    x=y=0;
    stick.firstElementChild.style.transform='';
    stick.classList.remove('pressed');
  }
  function reset(){
    contacts.clear();center();
    for(const el of pad.children)el.classList.remove('pressed');
  }
  function move(e){
    const p=contacts.get(e.pointerId);
    if(!p)return;
    if(p.id==='stick'){
      const box=stick.getBoundingClientRect(),r=box.width*.37;
      x=(e.clientX-box.x-box.width*.5)/r;
      y=(e.clientY-box.y-box.height*.5)/r;
      const d=Math.hypot(x,y);
      if(d>1){x/=d;y/=d;}
      if(d<.075)x=y=0;
      stick.firstElementChild.style.transform='translate('+x*r+'px,'+y*r+'px)';
    }else if(p.id!=='touchDash'&&p.id!=='touchTrack'){
      const k=save.sensitivity*.029/Math.min(innerWidth,innerHeight);
      const dx=e.clientX-p.x,dy=e.clientY-p.y;
      if(dx||dy)look(-dx*k,dy*k*(save.inverted?1:-1));
      p.x=e.clientX;p.y=e.clientY;
    }
  }
  function lift(e){
    const p=contacts.get(e.pointerId);
    if(!p)return;
    contacts.delete(e.pointerId);
    if(p.id==='stick')center();
    if(!has(p.id))p.el.classList.remove('pressed');
  }
  enable(matchMedia('(pointer:coarse)').matches);
  addEventListener('pointerdown',e=>{
    if(e.pointerType==='mouse'){
      if(!contacts.size)enable(false);
      return;
    }
    enable(true);
    const el=e.target===canvas?canvas:e.target.closest('#touchPad button, #stick');
    if(!el)return;
    e.preventDefault();
    if(el!==canvas&&has(el.id))return;
    release();
    el.setPointerCapture(e.pointerId);
    const id=el.id;
    contacts.set(e.pointerId,{id,el,x:e.clientX,y:e.clientY});
    if(el!==canvas)el.classList.add('pressed');
    if(id==='stick')move(e);
    else if(el!==canvas)press(id);
  },true);
  addEventListener('pointermove',move);
  addEventListener('pointerup',lift);
  addEventListener('pointercancel',lift);
  addEventListener('lostpointercapture',lift);
  return {reset,has,axes:()=>[x,-y]};
}
