import * as T from 'three';
import {random,TAU,sin,cos,rgb,attr} from './graphics.js';

// A mineral has a recognizable silhouette, independent of its site and tier.
const geology={
  Aqua:'shard',Iris:'geode',Ruby:'opal',Lime:'bloom',Ice:'moon',Star:'star',
  Frost:'ice',Boreal:'aurora',Coral:'coral',Pearl:'pearl',Brass:'pyrite',
  Volt:'fulgurite',Bolt:'spire',Sand:'whorl',Rune:'tablet',Dark:'crown',Nova:'nova'
};
export function depositType(mineral,index){
  if(mineral==='Rose')return index===3?'orbit':index===9?'moth':'rosette';
  if(mineral==='Amber')return index===1?'chimney':index===6?'sunwheel':'sunflower';
  return geology[mineral];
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
  // The curved stones share the same draw call and raycast as their matrix.
  // Their info attribute stores the ellipsoid normal instead of a flat tint.
  function cabochon(center,radii,polish,n=20){
    const vertex=(latitude,a)=>{
      const dir=polar(a,sin(latitude),cos(latitude));
      positions.push(...dir.map((v,i)=>v*radii[i]+center[i]));
      tints.push(...dir.map((v,i)=>v/radii[i]));
      facets.push(polish,1,3);edges.push(0,0,0);
    };
    const bands=n/2;
    for(let j=0;j<bands;j++)for(let i=0;i<n;i++){
      const lo=TAU*(j/bands-.5)/2,hi=lo+TAU/(2*bands),a=TAU*i/n,b=TAU*(i+1)/n;
      if(j){vertex(lo,a);vertex(lo,b);vertex(hi,b);}
      if(j<bands-1){vertex(lo,a);vertex(hi,b);vertex(hi,a);}
    }
  }
  // Double-sided mineral blades with a raised spine and pale leading edge.
  function blade(foot,left,tip,right,ridge,back){
    const belt=[foot,left,tip,right];
    for(let i=0;i<4;i++){
      const a=belt[i],b=belt[(i+1)%4];
      tri(a,b,ridge,[deep,glint,body,dark][i],true);
      tri(b,a,back,[deep,body,glint,dark][i],true);
    }
  }
  // A rose of overlapping, spiralled plates. The base of each plate is
  // embedded behind the next whorl and the tips curl toward the viewer.
  function rosette(){
    bed(1.28,.7,12);
    fault(.92,2.23,10);
    for(let layer=0;layer<3;layer++){
      const n=10-2*layer,r=1.52-layer*.46,z=.16+layer*.42;
      const spin=span(0,TAU);
      for(let i=0;i<n;i++){
        const a=spin+TAU*i/n;
        const p=(angle,w,h)=>[sin(a+angle)*w*r,1.69+cos(a+angle)*w*r,z+h];
        blade(p(0,.21,-.41),p(-.54,.81,.09),p(.11,span(.94,1.08),.37),
          p(.42,.78,.17),p(-.1,.64,.48),p(-.04,.76,-.27));
      }
    }
    splinter([0,1.63,.73],[.08,1.68,1.61],.28,6,true);
  }
  function orbit(){
    bed(1.31,.57,12);
    fault(.68,1.37,9);
    cabochon([0,1.81,0],[1.03,1.07,1.03],.28,24);
    const tilt=span(.33,.58)*(seed%2?1:-1);
    const path=(a,r,h=0)=>{
      const x=cos(a)*r,y=-.28*sin(a)*r+h;
      return [x*cos(tilt)-y*sin(tilt),1.81+y*cos(tilt)+x*sin(tilt),r*sin(a)];
    };
    for(const [inner,outer,tone] of [[1,1.26,body],[1.26,1.34,white],[1.46,1.61,glint]]){
      const track=(r,h)=>row(32,a=>path(a,r,h));
      const top=track(outer,.044),base=track(outer,-.044);
      join(track(inner,.044),top,tone,true);
      join(top,base,deep,true);join(base,track(inner,-.044),tone,true);
    }
    for(let j=0;j<12;j++){
      const a=j*TAU/12;
      splinter(path(a,1.53,-.02),path(a+.04,1.62,span(.12,.34)),.12,5,j%3===0);
    }
  }
  function moth(){
    bed(1.35,.68,10);
    fault(.74,2.35,8);
    const tilt=span(.86,.99);
    for(const s of [-1,1]){
      const wing=(x,y,z)=>[x*s*tilt,y,z];
      for(const [outline,x,y] of [
        [[[.09,1.57],[.58,2.87],[1.56,3.51],[1.79,3.01],[1.53,2.11],[1.04,1.76]],1.07,2.52],
        [[[.13,1.61],[1.25,1.96],[1.66,1.56],[1.43,.63],[.65,.86]],1.08,1.32]
      ]){
        const rim=outline.map(([u,h])=>wing(u,h,.03));
        const inner=rim.map(p=>mix(p,wing(x,y,.45),.13));
        join(rim,inner,glint,true);
        cap(inner,wing(x,y,.61),body,true);cap(rim,wing(x,y,-.53),deep,true);
        for(const point of inner)splinter(wing(x,y,.61),point,.051,4);
        cabochon(wing(x,y,.55),[.21,.24,.14],.68,12);
      }
      splinter(wing(.1,2.11,0),wing(.62,3.16,.27),.164,5,true);
      splinter(wing(.32,.14,.1),wing(.93,1.49,.96),.24,6);
    }
    splinter([0,.4,.4],[0,3.06,.23],.36,6,true);
  }
  function sun(wheel){
    bed(1.27,.69,11);
    fault(.73,1.4,9);
    const center=1.83,p=(a,r,z)=>[r*sin(a),center+r*cos(a),z];
    const n=wheel?12:17,spin=span(0,.44);
    for(let i=0;i<n;i++){
      const a=i*TAU/n+spin;
      const w=TAU/n*.53,tip=i%2?1.36:1.69;
      const skew=wheel?.09:.28;
      blade(p(a,.45,0),p(a-w,.96,.02),p(a+skew,tip,0),p(a+w,1.01,.02),
        p(a,1.07,.34),p(a,1.07,-.34));
    }
    // Both sides of the brass sun have recessed copper and enamel rings.
    if(wheel)for(const side of [-1,1]){
      const ring=(r,z)=>row(24,a=>p(a,r,z*side));
      let rim=ring(1.04,0);
      for(const [r,z,tone] of [[1.04,.26,dark],[.99,.32,glint],[.79,.32,deep],
        [.75,.38,white],[.7,.43,body],[.65,.45,dark]]){
        const next=ring(r,z);
        join(rim,next,tone,true);rim=next;
      }
      for(let i=0;i<n;i++){
        const a=i*TAU/n+spin;
        splinter(p(a,.894,.3*side),p(a,.894,.416*side),.073,6,true);
      }
    }
    const radius=wheel?.81:.94;
    cabochon([0,center,0],[radius,radius,.94],.06,24);
  }
  function moon(){
    bed(1.26,.7,12);
    // A sweep of widening bands gives the crescent its two sharp horns.
    let previous;
    for(let j=0;j<=24;j++){
      const t=j/24,a=-.33+t*3.97,w=.018+.48*sin(t*Math.PI);
      const rim=row(8,b=>[-(1.07+w*cos(b))*sin(a),1.81+(1.21+w*cos(b))*cos(a),w*1.38*sin(b)]);
      if(previous)join(previous,rim,i=>[deep,body,glint,white,body,glint,body,dark][i],true);
      previous=rim;
    }
    cabochon([.23,1.69,0],[.916,.916,.916],.68);
    for(let i=0;i<6;i++){
      const a=i*.57-.7;
      splinter([.42,.14,0],[.52+sin(a)*.95,span(1.03,1.57),cos(a)*.91],.215,5,i%2===0);
    }
  }
  function opal(pearl){
    bed(1.31,.7,13);
    if(pearl){
      for(let i=-6;i<=6;i++){
        const a=i*.208;
        splinter([0,.42,-.19],[1.55*sin(a),1.1+1.94*cos(a),-.68],.31,5,i%2===0);
      }
      cabochon([0,1.71,.31],[1.02,1.02,1.02],.98,24);
      for(const s of [-1,1])cabochon([s*.83,.78,.67],[.446,.446,.446],.86,14);
    }else{
      fault(1.09,1.54,10);
      cabochon([0,1.84,0],[1.06,1.45,1.06],0,24);
      for(let i=0;i<8;i++){
        const a=i*TAU/8,h=span(1.54,2.28);
        blade(polar(a,.18,.79),polar(a-.44,1,1.19),polar(a+.33,h,1.07),
          polar(a+.35,1,1.19),polar(a,1,1.43),polar(a,1,.84));
      }
    }
  }
  function coral(){
    bed(1.32,.7,13);fault(.78,2.19,9);
    splinter([0,1.28,0],[0,3.03,0],.35,7);
    cabochon([0,3.03,0],[.33,.41,.33],.43,12);
    for(let i=0;i<7;i++){
      const a=i*TAU/7,h=span(1.8,3.03);
      const joint=polar(a,h*.56,.94);
      splinter(polar(a,.18,.32),joint,.37,7);
      for(const side of [-1,1]){
        const bud=polar(a+side*.21,h+(side===1?.24:-.25),side===1?.96:1.34);
        splinter(polar(a,h*.4,.81),bud,.23,6);
        cabochon(bud,[.216,.262,.216],.43,8);
      }
    }
  }
  function spire(){
    bed(1.33,.68,12);
    for(let j=0;j<4;j++){
      const y=.73+j*.68,r=1.43-j*.19;
      const rim=(w,h)=>row(6,a=>polar(a+j*.28,y+h,r*w));
      const lip=rim(1,0),edge=rim(.97,.066);
      join(rim(.44,-.45),lip,i=>i%2?deep:dark,true);
      join(lip,edge,glint,true);join(edge,rim(.49,.32),i=>i%2?body:glint,true);
    }
    splinter([0,2.22,0],[0,3.69,0],.45,6,true);
  }
  function aurora(){
    bed(1.29,.62,13);fault(.78,1.65,8);
    for(let j=-5;j<=5;j++){
      const x=j*.279,z=.39*sin(j*.73),h=2.88+.46*sin(j*.67+1.2)+span(-.18,.18);
      const p=(w,y,d)=>[x*(.7+.41*y/h)+w,y,z+d];
      const section=(y,r)=>row(5,a=>p(r*sin(a),y,r*1.59*cos(a)));
      const base=section(.21,.22),edge=section(h-.39,.27);
      join(base,edge,i=>i%2?deep:body,true);
      cap(edge,p(0,h,.02),glint,true);
    }
  }
  function nova(){
    bed(1.26,.66,10);fault(.64,1.31,8);
    const p=(a,r,z)=>[sin(a)*r,1.85+cos(a)*r,z];
    const rim=row(16,(a,j)=>p(a,j%2?.72:j%4?1.28:1.78,0));
    for(const s of [-1,1]){
      const cut=(r,z)=>row(16,(a,j)=>p(a,j%2?r*.92:r,z*s));
      const shell=cut(.81,.59),band=cut(.73,.72),core=cut(.46,1.02);
      join(rim,shell,i=>i%2?deep:body,true);
      join(shell,band,glint,true);
      join(band,core,i=>i%2?dark:body,true);
      cap(core,[0,1.85,s*1.36],white,true);
    }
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
    case 'rosette':rosette();break;
    case 'orbit':orbit();break;
    case 'moth':moth();break;
    case 'sunwheel':case 'sunflower':sun(kind==='sunwheel');break;
    case 'moon':moon();break;
    case 'opal':case 'pearl':opal(kind==='pearl');break;
    case 'coral':coral();break;
    case 'spire':spire();break;
    case 'aurora':aurora();break;
    case 'nova':nova();break;
    case 'geode':case 'star':geode(kind==='star');break;
    case 'bloom':case 'crown':bloom(kind==='crown');break;
    case 'whorl':whorl();break;
    case 'tablet':tablet();break;
    case 'pyrite':pyrite();break;
    case 'ice':case 'chimney':case 'fulgurite':{
      const ice=kind==='ice',volcanic=kind==='chimney',storm=kind==='fulgurite';
      bed(1.35,.54,12);
      fault(volcanic?1.046:1.21,volcanic?2.97:2.56,ice?8:12,storm||ice);
      for(let j=0;j<7;j++){
        const a=j*TAU/7;
        if(ice)splinter(polar(a,.39,.59),polar(a+.26,span(2.22,3.87),1.23),.347,4,j%2===0);
        else if(storm){
          const heel=polar(a,1.64,.48),knee=polar(a+.47,2.328,1.095),tip=polar(a,span(2.764,3.495),1.19);
          splinter(heel,knee,.23,4);splinter(mix(knee,heel,.19),tip,.17,4,true);
        }else{
          const bottom=polar(a,.09,.92),top=polar(a,span(1.31,2.56),1.13);
          const section=(at,r)=>row(6,v=>[at[0]+cos(v)*r,at[1],at[2]+sin(v)*r]);
          const lip=section(top,.33),band=section(mix(top,bottom,.074),.34);
          join(section(bottom,.427),band,host);join(band,lip,body,true);cap(lip,top,deep,true);
        }
      }
      break;
    }
  }
  // Satellite druses grow in uneven groups around each larger formation.
  const satellites=5+seed%7;
  for(let j=0;j<satellites;j++){
    const a=j*TAU/satellites+span(-.18,.18);
    const h=span(.41,.91);
    if(kind==='pearl'||kind==='coral')cabochon(polar(a,h*.44,1.19),[.25,.25,.25],.72,10);
    else splinter(polar(a,.05,1.08),polar(a+.103,h,1.485),span(.093,.201),5,j%3===0);
  }
  const g=new T.BufferGeometry();
  attr(g,'position',positions);attr(g,'info',tints);attr(g,'facet',facets);attr(g,'bary',edges);
  return g;
}
