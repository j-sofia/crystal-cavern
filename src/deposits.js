import * as T from 'three';
import {random,TAU,sin,cos,rgb,attr} from './graphics.js';

// Ordinary veins in the same cave share geology. The tier still determines
// the mineral colour, yield and objective, independent of the host rock.
const geology=[
  ['geode','seam','geode'], ['chimney','seam','geode'],
  ['bloom','seam','bloom'], ['star','geode','star'],
  ['ice','geode','ice'], ['whorl','bloom','whorl'],
  ['pyrite','seam','pyrite'], ['fulgurite','geode','fulgurite'],
  ['tablet','whorl','tablet'], ['crown','geode','crown']
];
export function depositType(index,site,tier){
  if(site===0&&index===0||[3,5,9,11].includes(site))return 'shard';
  const [signature,minor,rich]=geology[index];
  return tier===2?rich:[4,6,8,12].includes(site)?minor:signature;
}

const mix=(a,b,f)=>a.map((v,i)=>v+(b[i]-v)*f);
const polar=(a,y,r)=>[sin(a)*r,y,cos(a)*r];
const row=(n,point)=>Array.from({length:n},(_,j)=>point(j*TAU/n,j));

// Every outcrop, from its weathered matrix to the smallest druse, is one
// draw call. Faces retain the parent crystal's hit, fissure and mist shader.
export function depositGeometry(kind,seed,colors,stone){
  const rng=random(seed+2177),span=(min,max)=>min+(max-min)*rng();
  const positions=[],tints=[],facets=[],edges=[];
  const [dark,body,glint]=colors.slice(0,3).map(c=>rgb(c));
  const host=mix(rgb(stone,1.42),dark,.23),ash=mix(host,glint,.24);
  const white=mix(glint,[1,1,1],.52),deep=mix(dark,body,.21);
  const tri=(a,b,c,color,lit=false,shade=1)=>{
    const k=span(.89,1.05)*shade;
    for(const p of [a,b,c]){
      positions.push(...p);
      tints.push(...color);
      facets.push(k,lit?1:0,2);
    }
    edges.push(1,0,0,0,1,0,0,0,1);
  };
  function join(A,B,c,lit=false,k=1){
    for(let i=0;i<A.length;i++){
      const j=(i+1)%A.length;
      const tone=typeof c==='function'?c(i):c;
      tri(A[i],A[j],B[j],tone,lit,k);tri(A[i],B[j],B[i],tone,lit,k);
    }
  }
  const cap=(ring,center,col,lit=false)=>ring.forEach((v,i)=>tri(v,ring[(i+1)%ring.length],center,col,lit));
  // Grow a pointed crystal along an arbitrary vector. The bevel and slant
  // are cut in a plane perpendicular to its axis.
  function splinter(base,tip,r,n=5,bright=false){
    const axis=new T.Vector3(...tip).sub(new T.Vector3(...base)).normalize();
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis);
    const angle=rng()*TAU,warp=span(.67,.82);
    const ring=(h,w)=>row(n,a=>{
      const v=new T.Vector3(cos(a+angle)*r*w,0,sin(a+angle)*r*w).applyQuaternion(q);
      return mix(base,tip,h).map((f,i)=>f+v.getComponent(i));
    });
    const bottom=ring(0,.91),bevel=ring(warp,1);
    join(bottom,bevel,i=>i%3?bright?glint:body:deep,true);
    cap(bevel,tip,bright?white:glint,true);
  }
  function bed(radius,height,n){
    const profile=row(n,a=>({a:a+span(-.074,.074),r:radius*span(.84,1.12),y:height*span(.7,1.14)}));
    const ring=(k,h)=>profile.map(({a,r,y})=>polar(a,(y+.15)*h-.15,r*k));
    const middle=ring(1,.63),top=ring(.8,1);
    join(ring(.94,0),middle,i=>i%3?host:ash);
    join(middle,top,i=>i%2?host:ash);
    cap(top,[0,height,0],ash);
  }
  // The same mineral threads emerge around the back of a deposit. Each seam
  // follows a rough polygon loop and branches instead of repeating decals.
  function fault(width,height,n=11,jagged=false){
    const outline=row(n,a=>({a:a+span(-.09,.09),r:span(.83,1.11),drift:span(-.08,.08)}));
    const ring=(t,r,h=.04)=>outline.map(({a,r:w,drift})=>{
      const p=polar(a+t*drift,height*(t+span(-h,h))-.08,width*r*w);
      p[0]+=t*.16;p[2]=p[2]*.89-.18*t;
      return p;
    });
    const foot=ring(0,1.04),mid=ring(.53,1.04,.09),lip=ring(.92,.74,.066);
    const seam=(start,end,t)=>{
      const line=start.map((p,i)=>mix(p,end[i],t+span(-.26,.26)));
      const lower=line.map((p,i)=>mix(p,start[i],span(.04,.17)));
      const upper=line.map((p,i)=>mix(p,end[i],span(.035,.15)));
      join(start,lower,i=>i%4?host:ash);
      join(lower,line,deep,true);join(line,upper,body,true,1.23);
      join(upper,end,i=>i%3?host:ash);
    };
    seam(foot,mid,.52);seam(mid,lip,.45);
    cap(lip,[.033,height+.09,-.24],ash);
    for(let i=0;i<n;i+=jagged?2:3){
      const a=outline[i].a;
      splinter(mix(foot[i],mid[i],.26),polar(a,height*span(.62,1.02),width*1.24),width*.161,5,i%3===1);
    }
  }
  function geode(star){
    const n=star?20:21;
    const edge=row(n,(angle,i)=>({angle:angle+span(-.048,.048),r:span(.93,1.07),tip:star&&i%2?.63:1,d:span(-.08,.08)}));
    // Concentric agate bands form a deep cavity with irregular teeth.
    const ring=(width,z,fac=0)=>edge.map(({angle:a,r,tip,d})=>{
      const w=r*width*(1-fac*(1-tip));
      return [1.27*w*sin(a),1.58+1.47*w*cos(a),z+d-.22*w*cos(a)];
    });
    const sections=[[.33,-1.1,0,host],[.74,-.9,0,host],[1,-.41,0,ash],[1,.09,0,host],
      [.96,.39,0,ash],[.914,.513,.23,dark],[.875,.58,.52,body],[.855,.59,.72,white],
      [.81,.586,.85,deep],[.78,.59,1,glint],[.739,.55,1,body],
      [.72,.29,1,deep],[.6,.061,1,dark],[.37,-.125,.5,deep]];
    let prev;
    sections.forEach(([w,z,fac,col],j)=>{
      const rim=ring(w,z,fac);
      if(prev)join(prev,rim,col,j>=5);
      else cap(rim,[0,1.57,-1.16],host);
      prev=rim;
    });
    cap(prev,[0,1.57,-.26],dark,true);
    const wall=ring(.677,.126,.9);
    for(const [i,base] of wall.entries()){
      const t=span(.19,.45);
      const tip=mix(base,[0,1.62,1.04],t);tip[2]+=.17;
      splinter(base,tip,span(.115,.19),5,i%3===0);
    }
    if(star){
      for(let i=0;i<10;i++){
        const a=i*TAU/10,r=i%2?.287:.633;
        splinter([0,1.56,.05],[r*sin(a),1.56+r*cos(a),.7],.135,4,i%2===0);
      }
      splinter([0,1.56,.21],[0,1.56,.94],.27,8,true);
    }else{
      for(let i=0;i<9;i++){
        const a=i*TAU/9;
        splinter([.355*sin(a),1.54+.36*cos(a),-.34],[.32*sin(a),1.53+.37*cos(a),span(.13,.58)],.152);
      }
      splinter([0,1.5,-.3],[-.037,1.65,.48],.24,6,true);
    }
    bed(1.26,.58,11);
  }
  // The segmented whorl gradually widens into a half-open shell. Dark
  // septa and iridescent ribs trace the logarithmic spiral down to the centre.
  function whorl(){
    bed(1.29,.71,13);
    const cross=(turn,size)=>{
      const a=turn*TAU*2.13-1.53;
      const r=.079+.85*turn**1.7,w=size*(.074+.412*turn**1.24);
      return row(10,v=>[(r+w*cos(v))*cos(a),1.62+(r+w*cos(v))*sin(a),.23+w*1.37*sin(v)]);
    };
    let ring=cross(0,1);
    cap(ring,[0,1.6,.21],glint,true);
    for(let i=0;i<63;i++){
      const t=i/63;
      const next=cross(t+.0124,1.036),rib=cross(t+1/63,.976);
      join(ring,next,j=>j>5?host:j===1?body:j%3===0?deep:mix(body,glint,.35),true);
      join(next,rib,i%3?glint:white,true);
      ring=rib;
    }
    const lip=cross(1.006,.86);
    join(ring,lip,white,true);cap(lip,[.68,.94,.042],dark,true);
    // Backing slab and fossilised ribs, also visible from the far side.
    for(let i=0;i<11;i++){
      const a=i*TAU/11;
      splinter([.33*sin(a),1.46+.43*cos(a),-.54],[1.24*sin(a),1.57+1.31*cos(a),-.03],.29,5,i%4===0);
    }
    fault(.838,2.44,9);
  }
  function bloom(crown){
    bed(1.29,.66,11);
    fault(.98,1.94,10);
    for(let k=0;k<2;k++)for(let i=0;i<9;i++){
      const a=i*TAU/9+k*.34;
      const h=span(-.17,.24)+1.76+.95*k;
      const leaf=(t,r,w)=>[r*sin(a)+w*cos(a),t,r*cos(a)-w*sin(a)];
      const base=leaf(.38,.31,0),mid=leaf(h*.61,1.19-.28*k,0);
      const left=leaf(h*.68,1.014-.23*k,-.396),right=leaf(h*.68,1.014-.23*k,.396);
      const tip=leaf(h,crown?1.4-.25*k:1.59-.76*k,0);
      const inside=leaf(h*.6,.77-.22*k,0);
      for(const p of [left,right]){
        const bevel=mix(mid,p,.18);
        tri(base,p,mid,deep,true);tri(bevel,p,tip,crown?dark:body,true);
        tri(inside,p,tip,body,true);tri(base,p,inside,dark,true);
        tri(mid,bevel,tip,glint,true);
      }
    }
    splinter([0,1.41,0],[0,3.35,0],.56,8,true);
  }
  function pyrite(){
    bed(1.35,.57,10);
    const cube=(x,y,z,size)=>{
      const q=new T.Quaternion().setFromEuler(new T.Euler(span(-.51,.55),rng()*TAU,span(-.5,.5)));
      const p=(i,j,k)=>new T.Vector3(i*size,j*size,k*size).applyQuaternion(q).add(new T.Vector3(x,y,z)).toArray();
      for(let side=0;side<6;side++){
        const sign=side%2?1:-1;
        const face=(r,h)=>[[-1,-1],[-1,1],[1,1],[1,-1]].map(([i,j])=>side<2?p(i*r,sign*h,j*r):side<4?p(i*r,j*r,sign*h):p(sign*h,i*r,j*r));
        const outer=face(1,1),bevel=face(.887,1.075),flute=face(.62,1.079);
        join(outer,bevel,glint,true);join(bevel,flute,body,true);
        join(flute,face(.59,1.083),deep,true);cap(face(.59,1.083),mix(bevel[0],bevel[2],.5),body,true);
      }
    };
    cube(0,1.08,0,.795);cube(.086,2.17,-.124,.669);
    for(let i=0;i<8;i++){
      const a=i*TAU/8;
      cube(...polar(a,span(.52,1.41),.939),span(.3,.438));
    }
  }
  function tablet(){
    bed(1.36,.61,13);
    const corners=[[-1,-.59],[-.72,-1],[.65,-1],[1,-.67],[1,.73],[.76,1],[-.82,1],[-1,.64]];
    const ring=(w,y)=>corners.map(([x,z])=>[x*w,y,z*.77*w]);
    let prev=ring(1.21,.21);
    for(const [w,y,col] of [[1,.72,host],[.94,.81,glint],[.93,2.51,host],[.986,2.563,body],[.91,2.71,ash],[.64,3,host],[.43,3.15,glint]]){
      const layer=ring(w,y);
      join(prev,layer,col,col===glint||col===body);prev=layer;
    }
    cap(prev,[.028,3.204,0],body,true);
    for(const s of [-1,1]){
      const rune=(x,y)=>[x,y,s*.736];
      const cuts=[[-.43,1.47,0,2.33],[0,2.33,.43,1.47],[.43,1.47,0,1.057],[0,1.057,-.43,1.47],[0,1.05,0,1.88],[-.24,1.69,0,1.47],[0,1.47,.24,1.69],[-.53,2.21,-.53,1.936],[.53,2.21,.53,1.936]];
      for(const [x,y,x2,y2] of cuts){
        const a=Math.atan2(y2-y,x2-x),dx=.056*sin(a),dy=-.056*cos(a);
        tri(rune(x-dx,y-dy),rune(x+dx,y+dy),rune(x2+dx,y2+dy),body,true);
        tri(rune(x-dx,y-dy),rune(x2+dx,y2+dy),rune(x2-dx,y2-dy),glint,true);
      }
      splinter([s*.83,.16,.14],[s*1.23,1.94,.26],.326);
      splinter([s*1.17,.16,.33],[s*1.51,1.19,.28],.175,5,true);
    }
  }
  switch(kind){
    case 'geode':case 'star':geode(kind==='star');break;
    case 'bloom':case 'crown':bloom(kind==='crown');break;
    case 'whorl':whorl();break;
    case 'tablet':tablet();break;
    case 'pyrite':pyrite();break;
    default:{
      const ice=kind==='ice',volcanic=kind==='chimney',storm=kind==='fulgurite';
      bed(1.35,.54,12);
      fault(volcanic?1.046:1.21,volcanic?2.97:2.37,ice?8:12,storm||ice);
      for(let j=0;j<7;j++){
        const a=j*TAU/7,r=span(.63,.84);
        if(ice)splinter(polar(a,.39,.59),polar(a+.26,span(2.22,3.87),1.23),.347,4,j%2===0);
        else if(storm){
          const heel=polar(a,1.64,.48),knee=polar(a+.47,2.328,1.095),tip=polar(a,span(2.764,3.495),1.19);
          splinter(heel,knee,.23,4);splinter(mix(knee,heel,.19),tip,.17,4,true);
        }else if(volcanic){
          const bottom=polar(a,.09,.92),top=polar(a,span(1.31,2.56),1.13);
          const section=(at,r)=>row(6,v=>[at[0]+cos(v)*r,at[1],at[2]+sin(v)*r]);
          const lip=section(top,.33),band=section(mix(top,bottom,.074),.34);
          join(section(bottom,.427),band,host);join(band,lip,body,true);cap(lip,top,deep,true);
        }else splinter(polar(a,1.73,.48),polar(a+.38,span(2.37,3.14),r),span(.18,.33),6);
      }
      break;
    }
  }
  for(let j=0;j<11;j++){
    const a=j*TAU/11;
    splinter(polar(a,.05,1.08),polar(a+.103,span(.45,.91),1.485),span(.093,.201),5,j%3===0);
  }
  const g=new T.BufferGeometry();
  attr(g,'position',positions);attr(g,'info',tints);attr(g,'facet',facets);attr(g,'bary',edges);
  return g;
}
