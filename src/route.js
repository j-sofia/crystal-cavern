// Search only after a click. Find the nearest reachable point within tool
// range, then merge straight runs so movement isn't locked to a grid.
export function approach(hero,goal,range,blocked,bounds){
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
    for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
      const j=i+dx+dz*cols;
      if(j<0||j>=len||seen[j]||Math.abs(j%cols-i%cols)>1)continue;
      const cost=g[i]+step*(dx&&dz?1.414:1);
      if(g[j]<=cost)continue;
      const v=pos(j);
      if(blocked(v.x,v.z,.08)){seen[j]=1;continue;}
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
