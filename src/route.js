import {sin,cos} from './graphics.js';

// Search for an unobstructed walking route, then merge consecutive clear runs.
export function approach(hero,goal,range,blocked,bounds,ground=()=>0){
  const step=.4,cols=1+Math.ceil(bounds.x*2/step),rows=1+Math.ceil((bounds.zMax-bounds.zMin)/step);
  const pos=i=>({x:(i%cols)*step-bounds.x,z:Math.floor(i/cols)*step+bounds.zMin});
  const first=Math.round((hero.x+bounds.x)/step)+Math.round((hero.z-bounds.zMin)/step)*cols;
  const len=cols*rows;
  const prev=new Int32Array(len).fill(-1),seen=new Uint8Array(len),g=new Float32Array(len).fill(Infinity);
  const dist=p=>Math.hypot(p.x-goal.x,p.z-goal.z);
  if(dist(hero)<=range)return [];
  const open=[{i:first,f:0}];let near=first,min=Infinity;g[first]=0;
  while(open.length){
    let next=0;
    for(let k=1;k<open.length;k++)if(open[k].f<open[next].f)next=k;
    const i=open.splice(next,1)[0].i;
    if(seen[i])continue;
    seen[i]=1;
    const p=pos(i),d=dist(p);
    if(d<min){near=i;min=d;}
    if(d<range)break;
    // The player can stand inside a route's safety margin. Let the first
    // step reach clear ground, without hopping the grid over a cliff.
    const span=i===first&&blocked(hero.x,hero.z,.08)?2:1;
    for(let dz=-span;dz<=span;dz++)for(let dx=-span;dx<=span;dx++){
      const j=i+dx+dz*cols;
      if(j<0||j>=len||seen[j]||Math.abs(j%cols-i%cols)>span)continue;
      const cost=g[i]+step*(span>1?Math.hypot(dx,dz):dx&&dz?1.414:1);
      if(g[j]<=cost)continue;
      const v=pos(j);
      if(blocked(v.x,v.z,.08)){seen[j]=1;continue;}
      if(i===first){
        const length=Math.hypot(v.x-hero.x,v.z-hero.z),steps=Math.ceil(length/.1);
        let y=ground(hero.x,hero.z),clear=true;
        for(let k=1;k<=steps;k++){
          const nextY=ground(hero.x+(v.x-hero.x)*k/steps,hero.z+(v.z-hero.z)*k/steps);
          if(Math.abs(nextY-y)>.17){clear=false;break;}
          y=nextY;
        }
        if(!clear)continue;
      }
      prev[j]=i;g[j]=cost;open.push({i:j,f:cost+dist(v)*1.07});
    }
  }
  const chain=[];
  for(let j=near;j!==first&&j>=0;j=prev[j])chain.unshift(pos(j));
  let p=hero;
  const path=[];
  for(let j=0;j<chain.length;j++){
    const v=chain[j];
    if(j<chain.length-1){
      const end=chain[j+1],d=Math.ceil(Math.hypot(end.x-p.x,end.z-p.z)/.22);
      let clear=true;
      for(let n=1;n<=d;n++)if(blocked(p.x+(end.x-p.x)*n/d,p.z+(end.z-p.z)*n/d,.025)){clear=false;break;}
      if(clear)continue;
    }
    path.push(v);p=v;
  }
  return path;
}

// The tracker paints a moving trail without taking control of the player.
// Anchor the spacing to the destination so motes don't slide with the camera.
export class Guide{
  constructor(blocked,bounds){
    this.blocked=blocked;this.bounds=bounds;this.path=[];
  }
  update(t,h,goal,fx,ground=()=>0){
    if(!goal||Math.hypot(goal.x-h.x,goal.z-h.z)<(goal.shop?1.9:3.2)){
      this.path=[];this.goal=null;
      return;
    }
    const replan=goal.shop&&this.blocked(h.x,h.z,.22)?.23:.68;
    if(this.goal!==goal||Math.hypot(h.x-this.x,h.z-this.z)>replan||t>this.next){
      this.goal=goal;this.x=h.x;this.z=h.z;this.next=t+.6;
      this.path=approach(h,goal,goal.shop?1.15:2.76,this.blocked,this.bounds,ground);
    }
    let end=goal,dist=0,step=goal.shop ? .6 : 2.54;
    for(let i=this.path.length-1;i>=-1;i--){
      const start=i<0?h:this.path[i];
      const dx=start.x-end.x,dz=start.z-end.z,d=Math.hypot(dx,dz);
      for(;step<dist+d;step+=.54){
        const p=(step-dist)/d,x=end.x+dx*p,z=end.z+dz*p;
        if((x-h.x)**2+(z-h.z)**2<1.3)continue;
        const wave=t*4.8+step*1.8,pulse=.63+.37*sin(wave),floor=ground(x,z),y=floor+.30+.065*cos(wave);
        fx.star.add(x,y,z,.16,.19,0xfff3ad,pulse);
        fx.glow.add(x,y,z,.61,.56,0xffb634,pulse*.9);
        fx.pool.add(x,floor+.052,z,.88,.88,0xffb13b,pulse*.56);
      }
      dist+=d;end=start;
    }
  }
}
