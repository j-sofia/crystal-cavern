// The locked cursor stays at its capture point, even when the host moves the
// physical pointer to the window center. Some hosts report that warp as input.
function recentered(e,x,y){
  const cx=innerWidth*.5-e.clientX,cy=innerHeight*.5-e.clientY;
  const matches=scale=>Math.abs(x-cx*scale)<=2&&Math.abs(y-cy*scale)<=2;
  return matches(1)||matches(devicePixelRatio);
}

export function mouseLook(active,look,save){
  let dx,dy,first,peak,other,peakX,peakY,previous,last;
  function clearFrame(){
    dx=dy=peak=other=peakX=peakY=0;
  }
  function reset(){
    clearFrame();
    previous=0;last=-Infinity;first=true;
  }
  reset();
  addEventListener('resize',reset);
  function sample(e){
    const x=e.movementX,y=e.movementY,size=Math.max(Math.abs(x),Math.abs(y));
    if(!size||!Number.isFinite(size))return;
    if(first&&size>24&&recentered(e,x,y))return;
    first=false;
    if(e.timeStamp-last>40)previous=0;
    last=e.timeStamp;
    dx+=x;dy+=y;
    if(size>peak){
      other=peak;peak=size;peakX=x;peakY=y;
    }else other=Math.max(other,size);
  }
  // Inspect hardware samples separately when the browser bundles a fast
  // swipe. Listen to one stream only, never its compatibility events too.
  const pointer=window.PointerEvent&&PointerEvent.prototype.getCoalescedEvents;
  document.addEventListener(pointer?'pointermove':'mousemove',e=>{
    if(!active()||(pointer&&e.pointerType!=='mouse')||e.sourceCapabilities?.firesTouchEvents)return;
    const batch=e.getCoalescedEvents?.();
    if(batch?.length>1)for(const part of batch)sample(part);
    else sample(e);
  });
  function update(){
    if(!peak)return;
    // Only discard a lone outlier larger than 480 counts (~69 degrees at
    // default sensitivity) and six times its neighbors. A sustained fast
    // turn can travel any distance within a frame.
    const nearby=Math.max(previous,other);
    if(peak>Math.max(480,nearby*6)){
      dx-=peakX;dy-=peakY;peak=other;
    }
    // A canceling pair says nothing about how quickly the player is turning.
    previous=Math.min(peak,Math.max(Math.abs(dx),Math.abs(dy)));
    // Apply pitch limits once per rendered frame. Opposite reports in the
    // same frame must cancel even if one would have hit the vertical limit.
    if((dx||dy)&&active()){
      const k=.0025*save.sensitivity/100;
      look(-dx*k,dy*k*(save.inverted?1:-1));
    }
    clearFrame();
  }
  return {reset,update};
}
