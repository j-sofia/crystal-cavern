import * as T from 'three';
import {sin,cos,TAU,clamp} from './graphics.js';
import {signed,bearing} from './motion.js';

// A radial probe finds the surface of a real vein at each new bearing. The
// angular test keeps the far side off limits even through gaps in a cluster.
const heights=[1.83,1.04,2.43,1.55,.89,2.12];
const turns=[1.12,1.85,1.34,2.06,1.49,1.8];
const probe=new T.Raycaster(),origin=new T.Vector3(),toward=new T.Vector3(),hits=[];
function surface(n,spot,angle){
  const x=sin(angle),z=cos(angle),s=n.s;
  const band=heights[spot.index%heights.length];
  const target=n.kind==='clam'?1.39:n.kind?Math.min(1.84,band):band*s;
  n.mesh.updateWorldMatrix(true,true);
  probe.far=3.9;
  for(const y of [target,target*.78,1.1*s,.72*s]){
    origin.set(n.x+x*3,(n.y||0)+y,n.z+z*3);
    toward.set(-x,0,-z);
    probe.set(origin,toward);
    hits.length=0;
    n.mesh.traverseVisible(m=>{if(m.isMesh&&!m.userData.decoration)m.raycast(probe,hits);});
    let dist=3.05;
    for(const hit of hits)dist=Math.min(dist,hit.distance);
    if(dist>2.94)continue;
    spot.point.copy(origin).addScaledVector(toward,dist-.055);
    return;
  }
  spot.point.set(n.x+x*.68,(n.y||0)+1.19,n.z+z*.68);
}

export function nextSide(n,previous,index,blocked){
  const sign=n.seed%2?1:-1,goal=previous+turns[index%turns.length]*sign;
  // Prefer a useful arc on this side. Near a cliff, try the other side.
  for(const offset of [0,.34,-.34,.74,-.74,1.18,1.74,2.21,2.77,3.12,3.56]){
    const a=goal+offset*sign;
    for(const r of [2.84,3.49,2.46]){
      if(!blocked(n.x+r*sin(a),n.z+r*cos(a),.08))return signed(a);
    }
  }
  return signed(previous);
}
export function shiftSpot(n,blocked){
  const w=n.spot;
  if(!n.hp){n.spot=null;return;}
  if(!w)return;
  w.start=w.angle;
  w.goal=n.kind==='pod'&&!n.puzzle.ready?n.puzzle.angle:nextSide(n,w.angle,w.index,blocked);
  w.index++;w.transition=0;
}

// Aiming at a broad patch is deliberate. Requiring the centre pixel of a
// moving marker makes the mechanic impractical during a hop or touch swipe.
export function spotHit(n,hero,ray,radius){
  const w=n.spot;
  if(!w||w.transition<1||n.puzzle&&!n.puzzle.ready)return false;
  if(Math.abs(signed(bearing(n,hero)-w.angle))>1.22)return false;
  return ray.distanceSqToPoint(w.point)<=radius*radius;
}

// A pinprick reflection with tapered diffraction rays, feathered at every
// edge. There is no outline or text on the ore.
function glint(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const g=canvas.getContext('2d');
  g.translate(128,128);
  const glow=g.createRadialGradient(0,0,0,0,0,126);
  for(const [at,color] of [[0,'#ffffff'],[.14,'#fffef2fa'],[.28,'#fff6a5b8'],[.51,'#ffc05261'],[.8,'#ffab1420'],[1,'#ff970000']])
    glow.addColorStop(at,color);
  g.fillStyle=glow;g.fillRect(-128,-128,256,256);
  g.shadowColor='#fff5ad';g.shadowBlur=8;
  g.rotate(.12);
  for(let i=0;i<4;i++){
    g.rotate(Math.PI*.5);
    const end=i%2?121:97;
    const light=g.createLinearGradient(0,0,0,-end);
    light.addColorStop(0,'white');light.addColorStop(.48,'#fffffc');light.addColorStop(1,'#ffffff00');
    g.fillStyle=light;
    g.beginPath();g.moveTo(-27,0);g.bezierCurveTo(-4,-10,-5,-31,0,-end);
    g.bezierCurveTo(5,-31,4,-10,27,0);g.fill();
  }
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  return texture;
}

function questSymbol(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const g=canvas.getContext('2d');
  g.translate(128,128);
  const halo=g.createRadialGradient(0,0,0,0,0,128);
  halo.addColorStop(0,'#fff5aab0');halo.addColorStop(.43,'#ffbc319f');halo.addColorStop(1,'#ff781000');
  g.fillStyle=halo;g.fillRect(-128,-128,256,256);
  function path(points,color,edge,width=4){
    g.beginPath();
    for(const [x,y] of points)g.lineTo(x,y);
    g.closePath();g.fillStyle=color;g.fill();
    if(edge){g.strokeStyle=edge;g.lineWidth=width;g.stroke();}
  }
  g.lineJoin=g.lineCap='round';
  path([[0,-87],[73,-13],[0,76],[-73,-13]],'#451e35','#351a2e',17);
  path([[0,-87],[73,-13],[0,76],[-73,-13]],'#512c56','#fff6af',10);
  path([[-73,-13],[0,76],[73,-13],[0,59]],'#ffae20');
  path([[0,-64],[16,-47],[7,-6],[-7,-6],[-16,-47]],'#ffe269');
  path([[0,1],[12,14],[0,27],[-12,14]],'#fffbd1');
  path([[-21,77],[0,89],[21,77],[0,107]],'#ffdb61','#402639');
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  return texture;
}

// One world marker for the selected goal. When the bag fills, this same
// sprite is placed over the stall until the player sells their haul.
export class QuestMarker{
  constructor(scene){
    const material=new T.SpriteMaterial({map:questSymbol(),transparent:true,depthWrite:false});
    this.flag=new T.Sprite(material);
    this.flag.renderOrder=5;this.hide();scene.add(this.flag);
  }
  hide(){this.flag.visible=false;}
  update(time,hero,target){
    if(!target){this.hide();return;}
    const d=Math.hypot(target.x-hero.x,target.z-hero.z);
    const loose=!target.mesh&&target.worth;
    const size=clamp(d*.102,loose?.46:.84,2.4);
    const y=target.y+(target.mesh?(target.kind?3.72:3.82*target.s):loose?.67:0);
    this.flag.visible=true;
    this.flag.scale.set(size,size,1);
    this.flag.position.set(target.x,y+.12*sin(time*2),target.z);
  }
}

export class WeakSpots{
  constructor(scene){
    this.star=new T.Sprite(new T.SpriteMaterial({map:glint(),transparent:true,depthWrite:false}));
    this.star.visible=false;this.star.renderOrder=5;scene.add(this.star);
  }
  reset(){this.target=null;this.star.visible=false;}
  update(time,dt,hero,camera,nodes,aim,swap,fx){
    this.hot=false;
    const star=this.star;star.visible=false;
    for(const n of nodes){
      if(!n.kind)n.mesh.material.uniforms.goldSpot.value.w=0;
      if(n.spot&&n.spot.transition<1){
        const w=n.spot;
        w.transition=Math.min(1,w.transition+dt*4.4);
        const t=w.transition;
        w.angle=signed(w.start+signed(w.goal-w.start)*t*t*(3-2*t));
      }
    }
    if(aim.inRange&&aim.node?.hp)this.target=aim.node;
    const n=this.target;
    if(!n||!n.hp||swap>0||n.growth<.9||n.puzzle&&!n.puzzle.ready||
        Math.hypot(n.x-hero.x,n.z-hero.z)>aim.reach+.5)return;
    if(!n.spot)n.spot={index:0,angle:bearing(n,hero),transition:1,point:new T.Vector3()};
    const w=n.spot;
    if(w.last===undefined||Math.abs(signed(w.last-w.angle))>.055||w.lastIndex!==w.index){
      surface(n,w,w.angle);w.last=w.angle;w.lastIndex=w.index;
    }
    const turn=signed(w.angle-bearing(n,hero)),angle=Math.abs(turn);
    if(angle>1.22)return;
    const p=w.point,d=p.distanceTo(camera.position);
    if(d<.27)return;
    const size=Math.min(1.54*n.s,d*.5);
    this.hot=aim.node===n&&aim.inRange&&spotHit(n,hero,aim.ray.ray,size*.37);
    const flare=.5+.5*sin(time*4.7);
    if(!n.kind)n.mesh.material.uniforms.goldSpot.value.set(p.x,p.y,p.z,size*(.36+.05*flare));
    star.visible=true;
    star.material.depthTest=aim.node!==n;
    star.position.copy(p).lerp(camera.position,Math.min(.25,.24/d));
    const scale=size*(.66+.22*flare);
    star.scale.set(scale,scale,1);
    star.material.opacity=clamp((1.42-angle)*4,.34,1);
    star.material.rotation=.19*sin(time*1.9);
    fx.glow.add(p.x,p.y,p.z,scale*1.45,scale*1.45,0xffcc59,.28+.23*flare);
    const off=.33*size,twinkle=.03+.23*Math.max(0,sin(time*5.8))**3;
    fx.star.add(p.x+cos(w.angle)*off,p.y+.15,p.z-sin(w.angle)*off,twinkle,twinkle,0xfff9c5,.94);
  }
}
