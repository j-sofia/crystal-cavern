import * as T from 'three';
import {floorY,mapScale,mapX,mapZ} from './terrain.js';
import {random, sin, cos, TAU, rgb, clamp} from './graphics.js';

// Non-mineable seams in the high galleries. Keep the colours dimmer and
// cooler than the ore on the floor so that deposits always read first.
const seams=[
  [0x39cfff,0x9172ff,0xd77aff], [0xff6234,0xffc436,0xed313a],
  [0x20e49b,0xbede5a,0x40dfd9], [0x9672ff,0xf685ff,0xffb959],
  [0x7ff9ff,0x4ba1ff,0x57ffc2], [0x22dee2,0xfe678b,0x76ffcc],
  [0xffb546,0xe45526,0xffdb82], [0xb299ff,0x6e5aff,0x47cbff],
  [0xffc051,0x99e75f,0x41ce94], [0xf73180,0x893ffc,0xff845c]
];
const point=(x,y,z)=>new T.Vector3(x,y,z);
const up=point(0,1,0);

export function vault(index,{root,Scenery,theme}){
  const rng=random(43357+index*247),span=(a,b)=>a+rng()*(b-a);
  const stone=theme.stone, mist=rgb(theme.mist,.48), palette=seams[index];
  const batch=new Scenery(),lights=[],lanterns=[],motes=[];
  const {p,c}=batch;
  // Rounded rectangular rings close over the entire walkable floor. The
  // progressively smaller upper rings form a rough dome, seen from below.
  const rim=(a,y,r=1)=>{
    const d=r/Math.pow(sin(a)**6+cos(a)**6,1/6);
    return point(mapX(sin(a)*30.6*d),y,mapZ(7.4+cos(a)*24.9*d));
  };
  let last;
  const sections=Math.round(48*mapScale);
  for(const [y,r,jitter] of [[-5,.97,0],[3.6,1.09,1.2],[8.5,1.13,1.9],[12.5,.97,1.6],
    [14.2,.79,1.3],[15.9,.58,1.6],[17.3,.32,1.2],[19,.12,1.1],[19,0,0]]){
    const ring=[];
    for(let i=0;i<sections;i++){
      const a=(i+span(-.39,.39))/sections*TAU;
      ring.push(rim(a,y+span(-jitter,jitter),r*span(.944,1.05)));
    }
    if(last)for(let i=0;i<sections;i++){
      const j=(i+1)%sections;
      batch.face(last[i],ring[i],last[j],rgb(stone,span(.54,1.1)));
      if(r)batch.face(last[j],ring[i],ring[j],rgb(stone,span(.54,1.1)));
    }
    last=ring;
  }
  // A broad stone collar, a knuckle and an asymmetric point. Reversing
  // the winding when growing down keeps both sets of outward normals lit.
  function needle(base,dy,r){
    const count=6,spin=span(0,TAU),dx=r*span(-.63,.63),dz=r*span(-.68,.68);
    // Keep the new ceiling formations clear of wall jumps on high ledges.
    if(dy<0)dy=Math.max(dy,floorY(index,base.x+dx,base.z+dz)+5.5-base.y);
    const A=[],B=[];
    for(let j=0;j<count;j++){
      const a=spin+Math.sign(dy)*TAU*j/count,w=r*span(.79,1.2);
      A.push(base.clone().add(point(w*sin(a),0,w*cos(a))));
      B.push(base.clone().add(point(w*.65*sin(a)+dx*.47,dy*span(.45,.76),w*.69*cos(a)+dz*.4)));
    }
    const tip=base.clone().add(point(dx,dy,dz));
    const k=span(.74,1.22);
    for(let j=0;j<count;j++){
      const q=(j+1)%count,col=rgb(stone,k*span(.71,1.1));
      batch.face(A[j],A[q],B[q],col,B[j]);
      batch.face(B[j],B[q],tip,col);
      batch.face(A[q],A[j],base,col);
    }
  }
  // Keep large formations outside the playable area. Small clusters on
  // the underside of the dome break up its silhouette from the edges.
  const formations=Math.round(73*mapScale);
  for(let i=0;i<formations;i++){
    const a=(i+span(-.34,.34))*TAU/formations;
    const base=rim(a,span(14,16.5),span(.84,1.04));
    const length=span(4,9);
    needle(base,-length,span(1.09,2.84));
    needle(base.clone().add(point(span(-1.6,1.6),-.34,span(-1.6,1.6))),-length*.86,span(.42,1.67));
    needle(rim(a,-2,span(.99,1.07)),span(4.1,12.6),span(1.6,3.3));
  }
  for(let i=0;i<75*mapScale**2;i++){
    const k=span(.12,.83);
    const base=rim(rng()*TAU,20-5.6*k,k);
    needle(base,-span(3.6,8.2),span(.58,2.87));
  }

  // Paint each prism from a dark attachment to a bright, faceted tip.
  function crystal(base,tip,r,col){
    const axis=tip.clone().sub(base),dir=axis.clone().normalize();
    const u=dir.clone().cross(Math.abs(dir.y)>.92?point(1,0,0):up).normalize();
    const v=dir.clone().cross(u);
    const A=[],B=[];
    const spin=span(0,TAU),sides=5;
    for(let i=0;i<sides;i++){
      const a=spin+i*TAU/sides;
      const side=u.clone().multiplyScalar(r*cos(a)).addScaledVector(v,r*sin(a));
      A.push(base.clone().addScaledVector(side,.78));
      B.push(base.clone().addScaledVector(axis,span(.65,.79)).add(side));
    }
    for(let i=0;i<sides;i++){
      const j=(i+1)%sides,f=span(.36,.98),tint=rgb(col,f);
      batch.face(A[i],A[j],B[j],tint,B[i],1);
      for(let k=c.length-12;k<c.length-6;k++)c[k]*=.26;
      batch.face(B[i],B[j],tip,tint.map(q=>q*.95+.21*f),null,1);
    }
  }
  function bloom(base,dir,scale,col){
    const tip=base.clone().addScaledVector(dir,scale);
    crystal(base,tip,.19*scale,col);
    const count=scale>2.1?6:3;
    for(let i=0;i<count;i++){
      const a=TAU*i/count;
      const out=point(sin(a),0,cos(a)).multiplyScalar(scale*span(.31,.55));
      const p=base.clone().addScaledVector(out,.36),q=base.clone().addScaledVector(dir,scale*span(.42,.92)).add(out);
      crystal(p,q,span(.066,.14)*scale,col);
    }
    const p=base.clone().lerp(tip,.76);
    lights.push({p,col,r:scale});
    for(let j=0;j<6;j++){
      const a=TAU*rng(),r=scale*span(.26,.63);
      motes.push([p.x+r*sin(a),p.y+scale*span(-.49,.56),p.z+r*cos(a),col,span(0,TAU)]);
    }
  }
  const clusters=Math.round(29*mapScale);
  for(let i=0;i<clusters;i++){
    const a=(i+span(-.36,.31))*TAU/clusters,scale=span(1.3,3.32);
    const base=rim(a,span(8.6,10.72),span(.84,.96));
    base.y+=Math.max(0,floorY(index,base.x,base.z)*.72);
    needle(base.clone().addScaledVector(up,5),-6.1,scale*.88);
    const dir=point(-sin(a)*.43,-1,-cos(a)*.43).normalize();
    bloom(base,dir,scale,palette[i%3]);
  }
  for(let i=0;i<13*mapScale**2;i++){
    const a=i*2.4,r=span(.23,.69);
    const base=rim(a,15.1-4.4*r,r);
    needle(base.clone().addScaledVector(up,4.75),-5.42,span(1.53,2.91));
    bloom(base,point(span(-.24,.24),-1,span(-.28,.23)),span(1.78,3.91),palette[i%3]);
  }
  bloom(point(.4,16.6,3.4),point(.18,-1,-.04),5.61,palette[0]);

  // Strings of work lights run high between the old mine supports. In
  // untouched caves these give way to the natural mineral formations.
  function lamp(p,s){
    const at=y=>p.clone().addScaledVector(up,y*s);
    const iron=0x302237;
    batch.pillar(at(-.24),at(.24),.184*s,.207*s,0xffe883,6,1);
    batch.pillar(at(.23),at(.345),.325*s,.135*s,0x9c5427,6,.56);
    batch.pillar(at(.32),at(.4),.149*s,.089*s,iron,6,.45);
    batch.pillar(at(-.34),at(-.22),.13*s,.266*s,iron,6,.5);
    for(let i=0;i<4;i++){
      const offset=point(s*.164*sin(i*TAU/4+.77),0,s*.164*cos(i*TAU/4+.77));
      batch.beam(at(-.27).add(offset),at(.28).add(offset),.033,.033,iron,.54);
    }
    lanterns.push({p,s});
  }
  function cable(a,b,sag,mainLamp=10){
    for(const anchor of [a,b]){
      const {x,z}=anchor;
      anchor.y=Math.max(anchor.y,floorY(index,x,z)+7.2);
      const cap=anchor.clone().addScaledVector(up,.42);
      batch.pillar(anchor.clone().addScaledVector(up,-.21),cap,.134,.12,0x795233,6,.37);
      batch.pillar(cap,point(x,19,z),.047,.047,0x765477,5,.49);
      for(const h of [-.12,.23]){
        const tie=anchor.clone().addScaledVector(up,h);
        batch.pillar(tie,tie.clone().addScaledVector(up,.1),.15,.15,0xc08a48,6,.57);
      }
    }
    let prev=a;
    for(let i=1;i<=20;i++){
      const t=i/20,p=a.clone().lerp(b,t);
      p.y-=4*sag*t*(1-t);
      // Leave room below the lowest lantern for a jump into a wall kick.
      p.y=Math.max(p.y,floorY(index,p.x,p.z)+6.91);
      batch.beam(prev,p,.049,.049,0x7d5039,.59);
      const middle=i===mainLamp;
      if(i===4||middle||i===16){
        const h=middle?.58:.24,s=middle?1.31:.93;
        batch.beam(p.clone().addScaledVector(up,-h),p,.047,.047,0x613c33,.58);
        lamp(p.clone().addScaledVector(up,-h-.4*s),s);
      }
      prev=p;
    }
  }
  if([0,1,6,8].includes(index)){
    for(const sign of [-1,1]){
      cable(point(mapX(12.9*sign),8.82,mapZ(-10.7)),point(mapX(18.4*sign),8.51,mapZ(20.94)),2.32,sign>0?12:10);
      cable(point(mapX(21*sign),8.2,mapZ(16.1)),point(.83+sign*.14,7.67,mapZ(20.27)),1.68);
      cable(point(mapX(18*sign),8.16,mapZ(-6.15)),point(.65+sign*.14,6.74,-9.45),1.4);
    }
  }

  // Bake local bounce into the static stone. The gem lights high above
  // the floor don't need to be evaluated on every vertex of the mine.
  for(const {p:center,r,col} of lights){
    const color=rgb(col,.24),radius2=(r*1.9)**2;
    for(let i=0;i<p.length;i+=3){
      if(batch.e[i/3])continue;
      const d2=(p[i]-center.x)**2+(p[i+1]-center.y)**2+(p[i+2]-center.z)**2;
      if(d2>=radius2)continue;
      const strength=(1-d2/radius2)**3;
      for(let k=0;k<3;k++)c[i+k]+=color[k]*strength;
    }
  }
  const material=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{mist:{value:mist}},
    vertexShader:`
      attribute vec3 tint;attribute float emit;
      varying vec3 color;
      uniform vec3 mist;
      void main(){
        vec3 n=normal;
        float lit=.26+.32*max(0.,dot(n,vec3(-.57,-.65,.48)))+.12*n.y;
        vec3 rock=tint*lit+mist*(.08+.29*max(0.,-n.y));
        vec3 body=mix(rock,tint,emit);
        float distanceFog=smoothstep(7.,38.,distance(cameraPosition,position));
        color=mix(body,mist,.68*distanceFog);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 color;
      void main(){gl_FragColor=vec4(color,1.);}`
  });
  const mesh=new T.Mesh(batch.geometry(),material);
  root.add(mesh);
  return {
    update(t,x,z,fx,eye){
      for(const {p,r,col} of lights){
        const f=.36+.09*sin(t*1.42+p.x);
        fx.glow.add(p.x,p.y-.46*r,p.z,r*3.47,r*3.47,col,f);
      }
      for(const {p,s} of lanterns){
        const f=.9+.049*sin(7*t+p.x)+.056*cos(13*t+p.z);
        const dx=x-p.x,dy=eye-p.y,dz=z-p.z,k=s*.42/Math.hypot(dx,dy,dz);
        fx.glow.add(p.x+k*dx,p.y+k*dy,p.z+k*dz,4.99*s,4.99*s,0xff7017,.5*f);
        fx.glow.add(p.x+k*dx,p.y+k*dy,p.z+k*dz,1.77*s,1.77*s,0xffba46,.79*f);
      }
      for(const [x,y,z,col,a] of motes){
        const f=clamp(sin(a+t*1.73))**6;
        if(f>.05)fx.star.add(x,y+.24*cos(a+t*.76),z,.23,.3,col,f*.83);
      }
    },
    dispose(){mesh.geometry.dispose();material.dispose();}
  };
}
