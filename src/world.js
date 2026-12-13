import * as T from 'three';
import {random, cos, sin, TAU, attr, rgb, Billboards} from './graphics.js';
import {caves} from './crystals.js';
import {decorate,terrainShader} from './biomes.js';
import {floorY,isInside,drapeBillboard,terrainGrid,outlines,isPit,nearCliff,shaftCenters,shaftShader,mapX,mapZ,mapScale,bounds} from './terrain.js';
import {landmarks} from './landmarks.js';
import {vault} from './vault.js';

export const campX=-5.45,campZ=-3.79;
const v=(x,y,z)=>new T.Vector3(x,y,z);
const up=v(0,1,0);

// Batch the carved stone, mine timbers, rails and small props into one mesh.
class Scenery {
  constructor(){ this.p=[]; this.n=[]; this.c=[]; this.e=[]; this.indices=[]; this.faces=[]; }
  face(a,b,c,color,d,emit=0) {
    const normal=new T.Vector3().subVectors(b,a).cross(new T.Vector3().subVectors(c,a)).normalize();
    const col=rgb(color);
    const i=this.e.length;
    this.faces.push(i*3);
    this.indices.push(i,i+1,i+2);
    if(d)this.indices.push(i,i+2,i+3);
    for(const q of d?[a,b,c,d]:[a,b,c]){
      this.p.push(q.x,q.y,q.z);
      this.n.push(normal.x,normal.y,normal.z);
      this.c.push(...col);this.e.push(emit);
    }
  }
  beam(a,b,w,h,col,emit=0){
    const dir=b.clone().sub(a).normalize(),right=dir.clone().cross(Math.abs(dir.y)>.995?v(1,0,0):up).normalize();
    const top=right.clone().cross(dir).normalize();
    let points=(p)=>[-1,1,1,-1].map((x,i)=>p.clone().addScaledVector(right,w*x*.5).addScaledVector(top,h*(i<2?-.5:.5)));
    const A=points(a), B=points(b);
    this.face(A[0],A[1],A[2],col,A[3],emit);
    this.face(B[3],B[2],B[1],col,B[0],emit);
    for(let i=0;i<4;i++)this.face(A[i],B[i],B[(i+1)%4],col,A[(i+1)%4],emit);
  }
  box(x,y,z,w,h,d,col,emit=0){
    this.beam(v(x,y,z+d/2),v(x,y,z-d/2),w,h,col,emit);
  }
  pillar(a,b,ra,rb,col,sides=6,emit=0){
    const dir=b.clone().sub(a).normalize(),side=dir.clone().cross(Math.abs(dir.y)>.99?v(1,0,0):up).normalize();
    const top=dir.clone().cross(side);
    let points=(p,r)=>Array.from({length:sides},(_,i)=>p.clone().addScaledVector(side,cos(i*TAU/sides)*r).addScaledVector(top,sin(i*TAU/sides)*r));
    const A=points(a,ra),B=points(b,rb);
    for(let i=0;i<sides;i++){
      const j=(i+1)%sides;
      this.face(A[i],A[j],B[j],col,B[i],emit);
      if(rb>0)this.face(B[i],B[j],b,col,null,emit);
    }
  }
  geometry(index){
    const g=new T.BufferGeometry();
    // Bend all scenery with the floor in one pass. The unwarped Y coordinate
    // keeps surface shading and biome patterns stable all the way uphill.
    if(index!==undefined){
      const p=this.p,base=new Float32Array(p.length/3);
      this.faces.push(p.length);
      for(let f=1;f<this.faces.length;f++){
        const start=this.faces[f-1],end=this.faces[f];
        const cx=(p[start]+p[start+3]+p[start+6])/3;
        const cz=(p[start+2]+p[start+5]+p[start+8])/3;
        for(let i=start;i<end;i+=3){
          base[i/3]=p[i+1];
          p[i+1]+=floorY(index,p[i],p[i+2],cx,cz);
        }
      }
      g.setAttribute('baseY',new T.BufferAttribute(base,1));
      const a=v(0,0,0),b=v(0,0,0),c=v(0,0,0);
      for(let i=0;i<this.indices.length;i+=3){
        const j=this.indices[i]*3,k=this.indices[i+1]*3,l=this.indices[i+2]*3;
        if(base[j/3]>.015)continue;
        a.fromArray(p,j);b.fromArray(p,k);c.fromArray(p,l);
        b.sub(a).cross(c.sub(a)).normalize();
        for(const m of [j,k,l])b.toArray(this.n,m);
      }
    }
    attr(g,'position',this.p);attr(g,'normal',this.n);attr(g,'tint',this.c);attr(g,'emit',this.e,1);
    g.setIndex(this.indices);
    this.p=this.n=this.c=this.e=this.indices=this.faces=null;
    return g;
  }
}
function caveMaterial(index,nodes,torches,geo) {
  const all=nodes.map(n=>({x:n.x,y:n.y+n.s*1.23,z:n.z,r:5.55*n.s,col:rgb(n.color[1],1.04)})).concat(torches);
  const loc=all.map(l=>new T.Vector4(l.x,l.y,l.z,1/(l.r*l.r)));
  const colors=all.map(l=>new T.Vector3(...l.col));
  // A light can fade as its crystal breaks, but it never moves. Only send
  // the shader the four nearest sources that reach each scenery vertex.
  const pos=geo.attributes.position.array,ids=new Uint8Array(pos.length/3*4);
  const distance=new Float32Array(4);
  for(let j=0,k=0;j<pos.length;j+=3,k+=4){
    const x=pos[j],y=pos[j+1],z=pos[j+2];
    distance.fill(1);
    for(let i=0;i<loc.length;i++){
      const q=loc[i],d=((x-q.x)**2+(y-q.y)**2+(z-q.z)**2)*q.w;
      if(d>=distance[3])continue;
      let n=3;
      while(n>0&&d<distance[n-1]){distance[n]=distance[n-1];ids[k+n]=ids[k+n-1];n--;}
      distance[n]=d;ids[k+n]=i+1;
    }
  }
  geo.setAttribute('lights',new T.BufferAttribute(ids,4));
  const uniforms={shafts:{value:shaftCenters[index]},loc:{value:loc},colors:{value:colors},miner:{value:v(0,1.6,0)},time:{value:0},
    mist:{value:rgb(caves[index].mist,.48)}};
  return new T.ShaderMaterial({uniforms,side:T.DoubleSide,
    vertexShader:`
      attribute vec3 tint;attribute float emit;attribute vec4 lights;attribute float baseY;
      uniform vec4 loc[${all.length}]; uniform vec3 colors[${all.length}]; uniform vec3 miner,mist;
      varying vec3 vcolor; varying float lum,localY;varying vec3 p;
      void main(){
        p=position;localY=baseY;
        vec3 n=normal;
        vec3 sun=vec3(-.52,.8,-.26);
        vec3 view=normalize(cameraPosition-p);
        float nl=dot(n,sun);
        vec3 albedo=tint*(vec3(.23,.23,.36)+vec3(.38,.41,.53)*max(0.,nl)+.13*max(0.,n.z));
        vec3 lit=vec3(0.);
        for(int j=0;j<4;j++){
          int i=int(lights[j])-1;
          if(i<0)break;
          vec3 diff=loc[i].xyz-p;
          float d2=dot(diff,diff);
          float atten=max(0.,1.-d2*loc[i].w);
          atten*=atten/(1.+.27*d2);
          vec3 dir=diff*inversesqrt(d2+.001);
          float diffuse=max(.0,dot(dir,n));
          vec3 h=normalize(view+dir);
          float highlight=pow(max(0.,dot(h,n)),14.);
          lit+=colors[i]*atten*(diffuse*.78+.18+.29*highlight);
        }
        vec3 d=miner-p;
        float ds=dot(d,d);
        lit+=vec3(1.,.69,.31)*max(0.,1.-ds/23.)/(1.+.23*ds)*(.24+.49*max(0.,dot(n,normalize(d))));
        // Cool reflected skylight picks out the upper edges of dark rock
        // against the distant cave. Keep the walkable floor and lamps clear.
        float rim=1.-min(1.,abs(dot(n,view)));
        albedo+=mist*smoothstep(.35,4.,localY)*(.08+.21*max(0.,-n.y)+.24*rim*rim);
        vcolor=mix((albedo+lit*(tint*1.7+.26))*clamp(1.1-(localY-1.)*.1,.67,1.),tint,emit);
        lum=emit;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 vcolor; varying float lum,localY; varying vec3 p;
      uniform float time;uniform vec3 mist;
      ${shaftShader}
      float hash(vec2 q){
        vec3 p3=fract(q.xyx*vec3(.1031,.1030,.0973));
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float noise(vec2 q) {
        vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        if(localY<1.8&&inShaft(p.xz))discard;
        vec2 q=p.xz+localY*vec2(1.21,.24);
        float ao=.84+.16*noise(q*1.3)+.1*noise(q*3.7)+.034*hash(floor(q*45.));
        float fade=.68*smoothstep(7.,38.,distance(cameraPosition,p));
        vec3 color=vcolor*mix(ao,1.,lum);
        ${terrainShader(index)}
        gl_FragColor=vec4(mix(color,mist,fade),1.);
      }`
  });
}
export function createWorld(index,nodes){
  const theme=caves[index], rnd=random(4723+index*3251), between=(a,b)=>a+(b-a)*rnd();
  const g=new Scenery(),root=new T.Group(), torches=[],lamps=[],spores=[],props=[];
  const shadow=new Billboards(root,'shadow',Math.ceil(2100*mapScale),true,-6);
  const height=(x,z)=>floorY(index,x,z);
  drapeBillboard(shadow,index);
  const ink=(x,z,w,d,den=.7)=>shadow.add(x,.016+height(x,z),z,w,d,0x03051c,den);
  const open=(x,z,r)=>!isPit(index,x,z,r+.36)&&!nearCliff(index,x,z,r+.17)&&Math.hypot(x,z)>r+1.45 && Math.hypot(x-campX,z-campZ)>r+2.44 &&
    nodes.every(n=>Math.hypot(n.x-x,n.z-z)>(n.kind?2.98:2.63*n.s)+r) &&
    props.every(([X,Z,R])=>Math.hypot(X-x,Z-z)>R+r);
  function rock(x,y,z,w,h,d,col,n=6,block=false){
    const base=[],mid=[],top=[],a=rnd(),t=between(.46,.89),skew=w*between(-.18,.18);
    const peak=v(x+skew,y+h,z);
    for(let i=0;i<n;i++){
      const theta=(i+rnd()*.38)*TAU/n+a;
      const rx=sin(theta)*w*between(.8,1.15),rz=cos(theta)*d*between(.8,1.15);
      base.push(v(x+rx,y,z+rz));
      mid.push(v(x+rx*.94+skew*.4,y+h*(block?between(.65,.91):t*between(.62,.95)),z+rz*.97));
      top.push(v(x+rx*(block?.68:.48)+skew,y+h*between(.86,1.03),z+rz*(block?.68:.42)));
    }
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      const color=rgb(col,between(.77,1.05));
      g.face(base[i],base[j],mid[j],color,mid[i]);
      g.face(mid[i],mid[j],top[j],color,top[i]);
      g.face(top[i],top[j],peak,color);
    }
    if(y<.12&&h>.11)ink(x,z,w*3.35,d*3.35,.95);
  }
  function debris(x,z,r,size,count){
    for(let i=0;i<count;i++){
      let a=rnd()*TAU,d=r*between(.68,1.25),s=between(.13,1)*size;
      rock(x+sin(a)*d,-.02,z+cos(a)*d,s,s*between(.46,1.1),s*between(.6,1.3),rgb(theme.stone,between(.59,1.48)),5);
    }
  }
  // A continuous, softly faceted floor. Large flagstones break into small chips.
  const {cols,rows,step,x:left,z:back}=terrainGrid;
  const floor=Array.from({length:rows},(_,j)=>Array.from({length:cols},(_,i)=>v(left+i*step,-.008,back+j*step)));
  for(let j=1;j<rows;j++)for(let i=1;i<cols;i++){
    const a=floor[j-1][i-1],b=floor[j-1][i],c=floor[j][i],d=floor[j][i-1];
    const k=between(.95,1.035)+.065*cos(a.x*1.6+a.z*.4)+.06*sin(a.z*1.82)+.061*height(a.x,a.z);
    const col=rgb(theme.ground,k);
    if((i+j)%2){g.face(a,d,c,col);g.face(c,b,a,col);}
    else{g.face(b,a,d,col);g.face(d,c,b,col);}
  }
  for(let i=0;i<840*mapScale*mapScale;i++){
    const x=between(-bounds.x,bounds.x),z=between(bounds.zMin,bounds.zMax),s=between(.06,.61);
    if(!isInside(index,x,z)||nearCliff(index,x,z,1.1*s))continue;
    const col=rgb(theme.ground,between(.82,1.2));
    const poly=[];
    for(let j=0;j<6;j++){
      const a=(j+rnd()*.52)*TAU/6;
      poly.push(v(x+sin(a)*s*between(.8,1.2),.001,z+cos(a)*s*.72));
    }
    for(let j=1;j<5;j++)g.face(poly[0],poly[j],poly[j+1],col);
    if(i%3===0)debris(x,z,s,.12,4);
  }
  // Continuous faceted walls follow the real travel boundary. Cross-sections
  // bevel outward at corners so even a sliding camera never enters the rock.
  const outline=outlines[index],slices=[];
  const normal=(a,b)=>{
    const x=b[1]-a[1],z=a[0]-b[0],d=Math.hypot(x,z);
    return [x/d,z/d];
  };
  for(let i=0;i<outline.length;i++){
    const a=outline[i],b=outline[(i+1)%outline.length];
    const [dx,dz]=normal(a,b),[u,w]=normal(outline[(i+outline.length-1)%outline.length],a);
    const dot=Math.max(.36,1+dx*u+dz*w);
    const count=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])*.83);
    for(let j=0;j<count;j++){
      const t=j/count;
      const x=a[0]+t*(b[0]-a[0]),z=a[1]+t*(b[1]-a[1]);
      const nx=j?dx:(dx+u)/dot,nz=j?dz:(dz+w)/dot;
      // The portal and the molten falls sit in recesses behind the rim.
      let deep=z< -6.9?5.6*Math.max(0,Math.min(1,4.14-Math.abs(x-.65))):0;
      if(index===1&&((z>mapZ(9)&&Math.abs(x)<mapX(4.2))||
         (Math.abs(x)>mapX(15)&&z<mapZ(6.9)&&z>mapZ(-2.6))))deep=2.91*mapScale;
      const at=(d,y)=>v(x+nx*(d+deep),y,z+nz*(d+deep));
      const high=between(7.8,10.8);
      const strip=[at(.24,-.51),at(between(.17,.37),between(.7,1.36)),at(between(.19,.47),between(1.71,3.04)),
        at(between(.32,1.16),between(3.3,5.18)),at(between(1.3,2.37),between(5.34,7.2)),at(2.65,high)];
      slices.push(strip);
      if(deep>0)continue;
      const lower=at(between(1.55,1.94),0);
      const radius=between(.74,1.14);
      const clear=Array.from({length:8},(_,i)=>i*TAU/8).every(a=>
        !isInside(index,lower.x+1.4*radius*sin(a),lower.z+1.4*radius*cos(a)));
      if(clear)rock(lower.x,-.19,lower.z,radius,between(1.16,4.48),radius,rgb(theme.stone,between(.62,1.12)),6,true);
      const edge=at(.46,.13);
      rock(edge.x,-.07,edge.z,.51,between(.27,.72),.51,rgb(theme.stone,between(.76,1.17)),6);
      debris(edge.x,edge.z,.9,.31,8);
    }
  }
  for(let i=0;i<slices.length;i++){
    const a=slices[i],b=slices[(i+1)%slices.length];
    for(let j=1;j<a.length;j++){
      const k=between(.56,1.17);
      g.face(a[j-1],a[j],b[j],rgb(theme.stone,k));
      g.face(b[j],b[j-1],a[j-1],rgb(theme.stone,k*between(.77,1.24)));
    }
  }
  // Islands of rock at the edges of each gallery.
  const islands=[[-10.44,5.4,1.36],[-8.98,6.02,.88],[11.48,-1.86,1.09],[2.6,10.85,1.08],[-8.8,-7.62,1.06],[-1.12,-7.83,1.03]]
    .map(([x,z,r])=>[mapX(x),mapZ(z),r])
    .filter(([x,z,r])=>isInside(index,x,z)&&(Math.abs(x)>1.8||index===6)&&open(x,z,r*1.31+.22));
  for(const [x,z,r] of islands){
    rock(x,-.07,z,r,r*1.63,r,rgb(theme.stone,.9),7,true);
    for(let k=0;k<5;k++){
      const a=TAU*k/5;
      rock(x+r*.95*sin(a),-.05,z+r*.89*cos(a),r*.56,r*between(.4,1.15),r*.48,rgb(theme.stone,between(.6,1.05)),6);
    }
    debris(x,z,r*1.4,.32,19);
  }
  for(const n of nodes) {
    const {x,z,s}=n;
    for(let k=0;k<10;k++){
      let a=k*TAU/10,r=s*between(.3,.7);
      rock(x+sin(a)*s*1.09,-.075,z+cos(a)*s*.9,r,r*between(.55,1.25)*(n.kind?.42:1),r*.85,rgb(theme.stone,between(.65,1.1)));
    }
    debris(x,z,s*1.66,.24,17);
  }
  // A little light left by the miners.
  function lantern(x,y,z,scale=1){
    const s=scale;
    g.box(x,y,z,.3*s,.51*s,.3*s,0xffdb62,1);
    for(const k of [-1,1]){
      g.box(x,y,z+k*.156*s,.19*s,.38*s,.014,0xfff8bd,1);
      g.box(x+k*.156*s,y,z,.014,.38*s,.19*s,0xfff8bd,1);
      g.box(x,y+k*.255*s,z,.41*s,.1*s,.41*s,0x39253b);
      for(const l of [-1,1])g.box(x+k*.15*s,y,z+l*.15*s,.038*s,.44*s,.04*s,0x39253b);
    }
    g.pillar(v(x,y+.3*s,z),v(x,y+.44*s,z),.29*s,.13*s,0x9b5531,4);
    lamps.push([x,y,z,s]);
    torches.push({x,y:y-.1,z:z+.23,col:rgb(0xff8c26,1.48),r:4.4*s});
  }
  function post(x,z){
    props.push([x,z,.54]);
    g.box(x,.77,z,.21,1.55,.22,0xb17552);
    g.box(x,.16,z,.36,.33,.38,0x4d4051);
    g.box(x,1.4,z,.43,.13,.42,0x502e21);
    lantern(x,1.71,z,.95);
    ink(x,z,1.1,.93);
    debris(x,z,.48,.23,6);
  }
  const timber=0x975537,metal=0x797187;
  // A curved narrow-gauge railway disappears into a braced tunnel.
  const rail=index===0||index===6;
  const track=(x,z)=>v(mapX(x),0,mapZ(z));
  const path=new T.CatmullRomCurve3(index===6?
    [v(.65,0,-12.3),v(.65,0,-6.8),v(-.7,0,-2),v(-1.4,0,3.2),track(-3.8,6.2),track(-11.5,7.2),track(-19,7.75)]:
    [v(.65,0,-12.3),v(.65,0,-7.8),v(1.3,0,-5.15),v(4.7,0,-2.56),track(8.02,-.26),track(12.6,5.16),track(14,5.72),track(19,5.82)]);
  const pts=rail?path.getSpacedPoints(Math.ceil(path.getLength()/.64)):[];
  let last;
  for(let i=0;i<pts.length;i++){
    const p=pts[i], side=new T.Vector3().crossVectors(path.getTangentAt(i/(pts.length-1)),up).normalize();
    g.beam(p.clone().addScaledVector(side,-.9),p.clone().addScaledVector(side,.9),.255,.154,rgb(timber,between(.55,.86)));
    ink(p.x,p.z,2.59,1.74,.54);
    const next=[];
    for(let j=0;j<2;j++){
      const q=p.clone().addScaledVector(side,j?.59:-.59);q.y=.145;
      if(last){
        g.beam(q,last[j],.108,.144,0x494156);
        g.beam(q.clone().addScaledVector(up,.064),last[j].clone().addScaledVector(up,.064),.128,.047,metal);
      }
      next.push(q);
    }
    last=next;
  }
  if(rail)g.box(.65,1,-12.29,5.15,7,.21,0x050519,1);
  for(let d=0;rail&&d<3;d++){
    const z=-8.17-d*.88;
    for(const k of [-1,1]){
      const x=.65+k*1.79;
      g.box(x,1.76,z,.39,3.7,.44,rgb(timber,1-d*.21));
      g.beam(v(x,2.25,z),v(x-k*1.22,3.48,z),.33,.39,timber);
      for(let y of [.39,2.23,3.36])g.box(x,y,z,.43,.22,.47,0x575269);
      if(!d){
        const lx=x-k*.29;
        g.beam(v(x,3.06,z),v(lx,3.06,z+.34),.12,.12,metal);
        g.pillar(v(lx,3.06,z+.34),v(lx,2.74,z+.34),.035,.035,metal);
        lantern(lx,2.41,z+.34,.94);
        props.push([x,z,.85]);
      }
    }
    g.box(.65,3.52,z,4.65,.53,.51,timber);
  }
  if(rail){
    // The rails end at a closed lift gate. Brass studs and a faceted
    // enamel badge mirror the detailing on the trader's counter.
    for(const sign of [-1,1]){
      const x=.65+sign*1.79;
      g.box(x,3.52,-8.14,.34,.59,.55,0x5f5361,.3);
      for(const y of [.39,2.23,3.52]){
        g.pillar(v(x,y,-7.95),v(x,y,-7.83),.085,.071,0xffbd52,8,.42);
      }
      g.box(x-sign*.03,1.28,-7.945,.07,1.79,.018,0xc5794c,.14);
      g.box(.65+sign*1.79,1.66,-10.85,.32,3.5,3.66,0x332843);
    }
    g.box(.65,3.42,-10.93,3.7,.41,3.69,0x281f35);
    g.box(.65,3.24,-8.76,3.49,.21,.22,0x503743,.4);
    for(let i=-6;i<=6;i++){
      const x=.65+i*.25;
      g.box(x,1.68,-8.76,.064,3.28,.096,0x6a5b71,.18);
      if(i%2===0)g.box(x,.18,-8.76,.115,.31,.153,0x95795c,.15);
    }
    for(const y of [.34,2.63])g.box(.65,y,-8.76,3.38,.11,.16,0x6b5264,.28);
    g.box(.65,1.06,-8.68,3.41,.341,.164,0x352938,.79);
    for(let i=-4;i<=4;i++){
      const x=.65+i*.365;
      g.face(v(x-.156,.925,-8.593),v(x+.006,.925,-8.593),v(x+.156,1.195,-8.593),0xffb741,v(x-.006,1.195,-8.593),.8);
    }
    for(const [z,r,color] of [[-7.9,.638,0x513146],[-7.86,.575,0xffbe52],[-7.82,.493,0x142753]]){
      g.pillar(v(.65,3.59,z-.071),v(.65,3.59,z),r,r,color,8,.86);
    }
    const diamond=[v(.65,3.98,-7.77),v(.98,3.59,-7.77),v(.65,3.2,-7.77),v(.32,3.59,-7.77)];
    for(let j=0;j<4;j++){
      g.face(diamond[j],diamond[(j+1)%4],v(.59,3.66,-7.68),[0x21f7fc,0x007ce6,0x00b4eb,0xc5ffff][j],null,1);
    }
    torches.push({x:.65,y:1.13,z:-10.39,col:rgb(0x3570ff,2.1),r:3.17});
  }
  const posts=[[-7.76,2.39,.36],[9.3,index===0?-2.29:-3.05,-.03],[-12.4,9.3],[10.4,9.9,.62],[-3.29,11.48]]
    .map(([x,z,angle])=>[mapX(x),mapZ(z),angle]);
  if(rail||index===1)for(let [x,z] of posts)if(open(x,z,.74))post(x,z);
  if(rail)for(let [x,z,angle] of posts){
    if(!angle||!props.some(([X,Z])=>X===x&&Z===z))continue;
    const sign=x>0?1:-1;
    if(!open(x+3.04*sign,z+3.04*angle,.61)||!open(x+1.52*sign,z+1.52*angle,.53))continue;
    let prev=v(x,1.07,z);
    for(let j=1;j<=8;j++){
      const k=x>0?1:-1;
      const pt=v(x+j*.38*k,1.07-.38*sin(j*Math.PI/8),z+j*.38*angle);
      g.pillar(prev,pt,.046,.046,0xba8757,5);prev=pt;
    }
    g.box(prev.x,.61,prev.z,.23,1.33,.24,timber);
    props.push([prev.x,prev.z,.51]);
  }
  ink(campX,campZ,7.15,5.5,.95);
  ink(campX,campZ+.76,5.68,2.83,1);
  torches.push({x:campX+.87,y:1.5,z:campZ+1.59,col:rgb(0xff9737,2),r:4.85});
  for(let j=0;j<4;j++){
    const z=campZ+1.6+j*.33;
    g.beam(v(campX-1.9,.055,z),v(campX+1.62+rnd()*.25,.055,z),.305,.11,rgb(timber,between(.81,1.3)));
    ink(campX,z,5.53,.93,.6);
  }
  // Two old ore wagons resting on the rails.
  for(const pct of rail?(index===6?[.45,.84]:[.63,.89]):[]){
    const base=path.getPointAt(pct),along=path.getTangentAt(pct),side=along.clone().cross(up);
    if(!open(base.x,base.z,1.23))continue;
    props.push([base.x,base.z,1.38]);
    const p=(x,y,z)=>base.clone().addScaledVector(along,x).addScaledVector(up,y).addScaledVector(side,z);
    ink(base.x,base.z,3.65,3.74,.85);
    g.beam(p(-.92,.61,0),p(.92,.61,0),1.24,.22,0x45394b);
    for(let k of [-1,1]){
      for(let j of [-1,1]){
        g.pillar(p(.6*k,.46,.46*j),p(.6*k,.46,.76*j),.264,.266,0x31273b,9);
        g.pillar(p(.6*k,.46,.76*j),p(.6*k,.46,.8*j),.1,.1,0x9891a7,7);
        g.beam(p(.82*k,.63,.57*j),p(.97*k,1.52,.73*j),.134,.131,0x8e93b3);
        for(const y of [.82,1.36]){
          const offset=(.82+(y-.63)*.169)*k;
          g.pillar(p(offset,y,.51*j),p(offset,y,(.65+(y-.63)*.18)*j),.052,.05,0xfdb642,7,.47);
        }
      }
      for(let i=0;i<3;i++){
        let a=.84+i*.24,w=.56+.05*i,r=.81+.05*i;
        g.beam(p(-r,a,k*w),p(r,a,k*w),.11,.218,0x99604a);
        g.beam(p(k*r,a,-w),p(k*r,a,w),.11,.218,0xa4684a);
      }
      g.beam(p(-1,1.51,k*.75),p(1,1.51,k*.75),.155,.14,0x83849c);
      g.beam(p(k*.975,1.51,-.78),p(k*.975,1.51,.78),.155,.14,0x83849c);
    }
    for(let k=0;k<14;k++){
      let pos=p(between(-.64,.64),1.04,between(-.44,.44));
      rock(pos.x,pos.y,pos.z,.35,between(.4,.68),.36,k%3?0x444060:0x3180aa,5);
      if(k%3===0){
        const rim=pos.clone().add(v(0,.63,.03)),tip=rim.clone().add(v(.076,.16,.01));
        g.pillar(pos,rim,.136,.116,0x258eeb,5,.81);
        g.pillar(rim,tip,.116,0,0x8dffff,5,.95);
      }
    }
  }
  // Small wild crystal seams and glowing clusters of cavern mushrooms.
  for(let i=0;i<mapScale**2*(index===0?97:index===2?84:index===3?39:0);i++){
    let x=between(-bounds.x,bounds.x),z=between(bounds.zMin,bounds.zMax);
    if(i<21){x=mapX(between(-17.6,17.6));z=between(-8.3,-7.6);}
    if(i===25){x=-6.9;z=4.71;}
    if(i===26){x=4.94;z=4.04;}
    if(i>=21&&!isInside(index,x,z))continue;
    if(Math.hypot(x,z)<4.8||Math.hypot(x-campX,z-campZ)<2.55||nodes.some(n=>Math.hypot(n.x-x,n.z-z)<2)) continue;
    if(index>0&&z<-6.55&&Math.abs(x-.65)<2.6)continue;
    if(isPit(index,x,z,1)||nearCliff(index,x,z,1))continue;
    if(pts.some(p=>Math.hypot(p.x-x,p.z-z)<1.68))continue;
    const col=nodes[i%3].color;
    ink(x,z,1.95,1.18);
    const size=between(.52,1.02);
    for(let j=0;j<between(3,8);j++){
      let X=x+between(-.64,.64),Z=z+between(-.27,.27),h=size*between(.23,.68);
      if(i%3!==0){
        let top=v(X+between(-.11,.11),h*.78,Z),p=v(X,0,Z);
        g.pillar(p,top,h*.106,.045,0x92ade2);
        g.pillar(top.clone().addScaledVector(up,-.013),top.clone().addScaledVector(up,.032),h*.42,h*.43,col[2],7,.82);
        g.pillar(top.clone().addScaledVector(up,.032),top.clone().addScaledVector(up,h*.32),h*.47,h*.19,col[1],7,.68);
        spores.push([top.x,top.y,top.z,h,col[1]]);
      }else{
        h*=1.48;
        const mid=v(X+(X-x)*.56,h*.63,Z);
        g.pillar(v(X,0,Z),mid,h*.16,h*.23,col[1],5,.35);
        g.pillar(mid,v(X+(X-x)*.82,h,Z),.23*h,0,col[2],5,.6);
      }
    }
  }
  // Distinct geology for the deeper caves.
  const special=[];
  if(index===1){
    // Basalt fissures with a narrow hot core and a darker scorched bank.
    for(let i=0;i<29*mapScale**2;i++){
      const start=mapX(between(-22,20)),depth=mapZ(between(-7,19));
      let a=v(start,.012,depth),yaw=rnd()*TAU;
      for(let j=0;j<between(7,19);j++){
        yaw+=between(-.92,.92);
        const len=between(.37,1.08),w=between(.032,.104);
        const b=v(a.x+sin(yaw)*len,a.y,a.z+cos(yaw)*len);
        if(Math.hypot(b.x,b.z)>2.1&&isInside(index,b.x,b.z)&&!nearCliff(index,b.x,b.z,.44)){
          g.beam(a,b,w*3,.014,0x930e16,.66);
          g.beam(a,b,w*1.5,.024,0xff5a12,1);
          g.beam(a,b,w*.58,.028,0xffcc47,1);
          special.push([a.x,a.z,rnd()*TAU]);
          if(rnd()<.42)debris(b.x,b.z,.39,.21,5);
        }
        a=b;
      }
    }
  }else if(index===2){
    // Jade ferns with folded leaves and long vines draped down the rock faces.
    for(let i=0;i<188*mapScale**2;i++){
      let x=mapX(between(-22,22)),z=mapZ(between(-7,21));
      if(!isInside(index,x,z)||Math.hypot(x,z)<3.4||!open(x,z,.72)||pts.some(p=>Math.hypot(x-p.x,z-p.z)<1.2))continue;
      const size=between(.38,1.14);
      ink(x,z,size*2,size*1.7);
      for(let j=0;j<10;j++){
        const a=j*2.4,r=size*between(.47,.96),h=size*between(.44,.99);
        const point=(d,w,y)=>v(x+r*d*sin(a)+w*cos(a),h*y,z+r*d*cos(a)-w*sin(a));
        const b=point(0,0,0),t=point(1,0,.72),c=point(.55,0,.73);
        const l=point(.52,-.168*r,.62),q=point(.52,.168*r,.62);
        g.face(b,l,c,0x177660,null,.38);g.face(b,c,q,0x0b8455,null,.48);
        g.face(l,t,c,0x36ba75,null,.51);g.face(c,t,q,0x68d884,null,.57);
      }
    }
    for(let i=0;i<62*mapScale;i++){
      const x=mapX(between(-18,18)),z=between(-8.92,-7.99);
      if(x> -1.6&&x<3.03)continue;
      let a=v(x,6,z);
      g.pillar(a,v(x,11.8,z-3.58),.055,.149,0x168a41,5,.36);
      for(let j=0;j<between(7,22);j++){
        const b=v(x+.21*sin(j*.9),6-j*.29,z);
        if(j)g.pillar(a,b,.046,.045,0x22a660,4,.52);
        if(j%2)g.pillar(b,b.clone().add(v(.32*sin(j),-.32,.04)),.157,.023,0x80ed73,5,.72);
        a=b;
      }
    }
  }else if(index===3){
    // Constellations set into the floor of the vault.
    for(const n of nodes){
      for(let k=0;k<44;k++){
        let a=k*TAU/44,b=a+TAU/44;
        const at=(a,r)=>v(n.x+r*n.s*sin(a),.033,n.z+r*n.s*cos(a));
        g.beam(at(a,2.1),at(b,2.1),.021,.02,0x9581df,.83);
        if(k%4!==3)g.beam(at(a,2.2),at(b,2.2),.042,.02,0x9270b3,.66);
        if(k%11===0){
          const p=at(a,2.11);
          g.pillar(p,p.clone().addScaledVector(up,.09),.14,.084,0xffe7ab,4,1);
          special.push([p.x,p.z,rnd()*TAU]);
        }
      }
    }
  }
  const backdrop=decorate(index,{root,g,Scenery,theme,nodes,props,torches,ink,open,islands,posts,campX,campZ});
  const feature=landmarks(index,{g,root,Scenery,torches,theme});
  const roof=vault(index,{root,Scenery,theme});
  for(const t of torches)t.y+=height(t.x,t.z);
  for(const l of lamps)l[1]+=height(l[0],l[2]);
  for(const p of spores)p[1]+=height(p[0],p[2]);
  shadow.sync();
  const geo=g.geometry(index),mat=caveMaterial(index,nodes,torches,geo);
  const mesh=new T.Mesh(geo,mat);
  root.add(mesh);
  function update(time,x,z,fx,eye){
    mat.uniforms.time.value=time;
    mat.uniforms.miner.value.set(x,eye-.33,z+.19);
    nodes.forEach((n,i)=>mat.uniforms.colors.value[i].set(...rgb(n.color[1],n.respawn>0?0:1.13*n.growth)));
    for(const [u,y,w,s] of lamps){
      const f=1+.055*cos(time*8+u)+.032*sin(time*15-w);
      const dx=x-u,dy=eye-y,dz=z-w,k=s*.32/Math.hypot(dx,dy,dz);
      fx.glow.add(u+dx*k,y+dy*k,w+dz*k,3.8*s,3.8*s,0xff7117,.6*f);
      fx.glow.add(u+dx*k,y+dy*k,w+dz*k,1.41*s,1.45*s,0xffc13f,.96*f);
    }
    for(const [x,y,z,h,c] of spores)fx.glow.add(x,y+.15,z+.15,h*2.7,h*2.7,c,.35);
    for(const [x,z,r] of special){
      if(isPit(index,x,z,.12))continue;
      const y=height(x,z);
      if(index===1){
        const p=(time*.65+r)%1;
        fx.pool.add(x,y+.045,z,2.8,2.3,0xff4212,.34+.13*cos(time*3+r));
        fx.star.add(x+.22*sin(time*2+r),y+p*1.65,z,.064,.078,0xffc94f,(1-p)*.93);
      }else{
        const p=.5+.5*sin(time*3.2+r);
        fx.glow.add(x,y+.23,z,.94,.96,0xd590ff,.77*p);
        fx.star.add(x,y+.16,z,.3,.37,0xfff8dc,p);
      }
    }
    fx.glow.add(campX+1.37,2.18,campZ+1.39,2.38,2.38,0xff9226,.68);
    if(rail){
      fx.glow.add(.65,3.59,-7.61,2.34,2.03,0x43f2ff,.32);
      fx.glow.add(.65,1.26,-11.21,4.72,4.78,0x3167ff,.4+.052*cos(time*1.74));
    }
    backdrop.update(time,fx);feature.update(time,fx);
    roof.update(time,x,z,fx,eye);
  }
  function dispose(){feature.dispose();roof.dispose();backdrop.dispose();mesh.geometry.dispose();mat.dispose();shadow.geo.dispose();shadow.mesh.material.dispose();}
  return {root,update,dispose,islands,props};
}
