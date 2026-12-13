import {caves} from './expedition.js';
import {createRelic} from './relics.js';
import {depositType,depositGeometry} from './deposits.js';
import {nodeHealth} from './balance.js';
import {sites,floorY} from './terrain.js';
export {caves};
import * as T from 'three';
import {random, TAU, sin, cos, rgb, attr, clamp} from './graphics.js';

// Each palette holds a dark fracture color, a saturated body and a pale glint.
const types={
  Aqua:[0x123eac,0x00d7ff,0xaaffff,'Aquamarine'],
  Iris:[0x4814ab,0xa552ff,0xf5caff,'Amethyst'],
  Rose:[0x961873,0xff439d,0xffdbf6,'Rose quartz'],
  Amber:[0xba3619,0xffac20,0xffffac,'Sunstone'],
  Ruby:[0x921636,0xff4436,0xffda8f,'Fire opal'],
  Lime:[0x076859,0x19f3a5,0xd1ff97,'Emerald'],
  Ice:[0x1754aa,0x70c1ff,0xffffff,'Moonstone'],
  Star:[0x4635a8,0xf08aff,0xfffbcc,'Star prism'],
  Frost:[0x08558b,0x54f2f3,0xf4ffff,'Glacier glass'],
  Boreal:[0x4a1386,0x427dff,0xa6ffad,'Aurorite'],
  Coral:[0x88114a,0xff7153,0xffefbb,'Coral agate'],
  Pearl:[0x764c96,0xffb3d7,0xfffeed,'Sea pearl'],
  Brass:[0xa63a12,0xffcc22,0xfffddc,'Golden topaz'],
  Volt:[0x431689,0x7b42fc,0xd8b8ff,'Voltaic quartz'],
  Bolt:[0x2545b3,0x25dcff,0xffff8b,'Stormglass'],
  Sand:[0x983535,0xe57f32,0xffeac6,'Sand opal'],
  Rune:[0x135e50,0x88ec35,0xffefa7,'Runestone'],
  Dark:[0x15174f,0x6122dd,0xc786ff,'Obsidian'],
  Nova:[0x8c0553,0xff2c53,0xffdd88,'Novalite']
};

function crystalGeometry(seed) {
  const rnd=random(seed),pos=[],data=[],norm=[],ed=[];
  const put=(a,b,c,x,y,z,facet)=>{
    pos.push(...a,...b,...c);
    for(const v of [x,y,z]) { data.push(...v); norm.push(...facet); }
    ed.push(1,0,0,0,1,0,0,0,1);
  };
  function prism(X,Z,height,rad,lx,lz,ang,n=6) {
    const top=[],bottom=[];
    const peak=[X+lx*1.07,height,Z+lz], shift=rnd()*10;
    for(let i=0;i<n;i++) {
      const a=ang+i*TAU/n, r=rad*(.94+.1*rnd());
      const len=(.68+.13*rnd());
      bottom.push([X+sin(a)*r*.89,-.06,Z+cos(a)*r*.89]);
      top.push([X+lx*len+sin(a)*r,height*len+(.16*rad)*cos(a),Z+lz*len+cos(a)*r]);
    }
    for(let i=0;i<n;i++) {
      const j=(i+1)%n, a=ang+(i+.5)*TAU/n;
      const fact=.43+.25*sin(a*3.6+shift)+rnd()*.34-.12*sin(a);
      const f=[fact,shift,0], t=[.8-.26*sin(a)+rnd()*.13,shift,1];
      put(bottom[i],bottom[j],top[j],[0,0,0],[1,0,0],[1,1,0],f);
      put(bottom[i],top[j],top[i],[0,0,0],[1,1,0],[0,1,0],f);
      put(top[i],top[j],peak,[0,1,0],[1,1,0],[.5,1,1],t);
    }
  }
  const sign=seed%2===0?1:-1;
  prism(0,-.16,3.95,.855,.34*sign,-.16,.03+rnd()*.45);
  prism(-.57*sign,.05,2.6,.53,-.84*sign,-.22,.18+rnd()*.5,5);
  prism(.69*sign,.17,2.13,.49,.81*sign,.04,.54,5);
  prism(-.32*sign,.56,1.75,.43,-.41*sign,.59,.3);
  prism(.41*sign,.81,1.14,.37,.24*sign,.48,.73,5);
  for(let i=0;i<6;i++){
    let a=rnd()*TAU;
    prism(sin(a)*1.17,cos(a)*1.08,.41+.56*rnd(),.14+.12*rnd(),sin(a)*.45,cos(a)*.45,rnd(),5);
  }
  const g=new T.BufferGeometry();
  attr(g,'position',pos);attr(g,'info',data);attr(g,'facet',norm);attr(g,'bary',ed);
  return g;
}
function crystalMaterial(colors,mist) {
  return new T.ShaderMaterial({
    side:T.DoubleSide,
    uniforms:{mist:{value:rgb(mist,.48)},dark:{value:rgb(colors[0])},mid:{value:rgb(colors[1])},light:{value:rgb(colors[2])},pulse:{value:0},flash:{value:0},damage:{value:0},goldSpot:{value:new T.Vector4()},impact:{value:new T.Vector3()}},
    vertexShader:`
      attribute vec3 info,facet,bary;
      varying vec3 uvw,f,p,bc,world;
      varying float depth;
      void main(){
        p=position;uvw=facet.z>2.5?mat3(modelMatrix)*info:info;f=facet;bc=bary;
        world=(modelMatrix*vec4(position,1.)).xyz;
        depth=length((modelViewMatrix*vec4(position,1.)).xyz);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 uvw,f,p,bc,world;
      uniform vec3 dark,mid,light,mist,impact;
      varying float depth;
      uniform float pulse,flash,damage;
      uniform vec4 goldSpot;
      void main(){
        vec3 col;
        if(f.z>2.5){
          // Polished domes grade from fiery opalescence to milky nacre.
          vec3 n=normalize(uvw),v=normalize(cameraPosition-world);
          vec3 ref=reflect(-v,n);
          float rim=1.-clamp(dot(n,v),0.,1.);
          float band=sin(7.*p.y+3.*p.x+sin(4.*p.z+2.*p.y)+1.5*ref.x);
          float cloud=sin(4.*n.x-5.*n.y+2.*band+ref.z);
          float k=clamp(.43+.34*n.y+.16*cloud+.13*band,.0,1.);
          col=mix(dark,mid,.37+.63*k);
          col=mix(col,light,.08+.39*f.x+.29*k*k+.08*band);
          col+=.095*cos(vec3(0.,2.,4.)+4.*rim+2.*band+ref.y)*f.x;
          col=mix(col,mid+.22*light,smoothstep(.48,.84,rim));
          vec3 sun=normalize(vec3(-.56,.87,.64));
          float shine=max(0.,dot(ref,sun));
          col+=light*(.54*pow(shine,9.)+.36*pow(rim,4.))+.86*pow(shine,71.);
          col+=vec3(.84,.92,1.)*pow(max(.0,dot(ref,normalize(vec3(.53,.74,-.43)))),45.);
        }else if(f.z>1.5){
          vec3 n=normalize(cross(dFdx(world),dFdy(world)));
          vec3 view=normalize(cameraPosition-world);
          vec3 sun=normalize(vec3(-.57,.88,-.3));
          float shine=pow(max(0.,dot(n,normalize(view+sun))),24.);
          float rim=pow(max(0.,1.-dot(n,view)),2.5);
          float layer=dot(p,vec3(6.,26.,7.))+2.73*sin(p.x*2.8+p.z*3.3+p.y*3.6);
          float grain=sin(layer+.42*sin(layer*3.61))*cos(p.z*6.+p.x*7.);
          grain*=1.-smoothstep(.35,1.4,fwidth(layer));
          float lightness=.58+.35*max(0.,dot(n,sun))+.17*n.y+.046*grain;
          col=uvw*f.x*mix(lightness,.82+.26*lightness+.053*sin(2.*pulse+p.y*4.),f.y);
          col+=light*(.055+.23*f.y)*rim+shine*(.086+.38*f.y);
          col*=.69+.31*smoothstep(.0,.62,p.y);
        }else{
        float x=uvw.x,y=uvw.y,z=uvw.z;
        float s=sin(f.y*11.);
        float t=f.x*.92+.53*y-.51+.18*sin(f.y*5.+y*3.4)+z*.24;
        t+=.09*step(.66,y+x*.15*s)+.21*step(y,(s+.25)*x*.34+.28);
        t+=.13*step(.96,y+abs(x-.14)*.22)-.19*step(x+.18,y*.4);
        t+=.15*step(x,.13+.05*s)*step(.22,y);
        t+=.08*sin(p.y*2.5+p.x+f.y+pulse);
        t+=.17*smoothstep(.2,.94,y)*step(.52,f.x);
        t=mix(t,f.x*.62+.19+z*.23+.08*sin(f.y),f.z);
        col=mix(dark,mid,smoothstep(-.25,.65,t));
        col=mix(col,light,smoothstep(.66,1.18,t));
        col+=light*(pow(max(0.,1.-y),4.)*.29+.15*pow(z,2.));
        float band=abs(.68-y*.66-x*.26+.35*sin(pulse*.54+f.y));
        col+=.21*light*(1.-smoothstep(.012,.035,band))*step(.79,f.x)*(1.-f.z);
        vec3 sm=smoothstep(vec3(0.),1.15*fwidth(bc),bc);
        float border=1.-min(min(sm.x,sm.y),sm.z);
        if(f.z<.5){
          vec2 edge=abs(uvw.xy-.5);
          vec2 line=smoothstep(vec2(.5)-max(vec2(.009),1.3*fwidth(uvw.xy)),vec2(.5),edge);
          border=max(line.x,line.y);
        }
        col=mix(col,light+.25,border*(.28+.42*y));
        }
        if(damage>0.){
          // Crack the struck face around the actual pick contact in local space.
          vec3 q=p-impact;
          float r=length(q);
          vec2 plane=vec2(q.x*.79+q.z*.61,q.y);
          float a=atan(plane.y,plane.x)*1.114;
          float edge=abs(fract(a+.19*abs(fract(r*3.4+sin(a*3.2))-.5)+.09*sin(a*3.))-.5)*r;
          float line=1.-smoothstep(.004,.015,edge);
          float intensity=1.-smoothstep(.15,.53+damage*.82+.21*sin(4.*a),r);
          col=mix(col,dark,.54*intensity*(1.-smoothstep(.014,.028,edge)));
          col=mix(col,light+.56,line*intensity);
          col+=light*exp(-r*4.)*flash;
        }
        if(goldSpot.w>0.){
          // Light from the fracture spreads across neighbouring facets.
          float d=length(world-goldSpot.xyz)/goldSpot.w;
          float heat=exp(-3.5*d*d)*(.9+.1*sin(pulse*5.));
          col=mix(col,vec3(1.64,1.06,.32)+col*.25,heat);
        }
        col+=flash*(light+.42)*.49;
        gl_FragColor=vec4(mix(col,mist,.68*smoothstep(7.,38.,depth)),1.);
      }`
  });
}

export function buildNodes(index) {
  const cave=caves[index];
  // [tier, size] in site order. Four puzzles, five rare seams and fifteen ordinary veins.
  const layout=[
    [0,1.04],[1,.89],[2,.87],[0,.83],[1,.86],[0,.91],[2,.96],[3,1],
    [0,.91],[1,1.05],[3,1.04],[2,1.06],[1,.91],[0,1.04],[3,1],[3,1],
    [1,.95],[0,.88],[2,1.06],[0,.98],[1,.92],[2,.99],[0,.86],[1,1.03]
  ];
  const rnd=random(index*137+121);
  if(index>0){
    // Vary the focal points while keeping every relic approachable from both sides.
    const swap=(a,b)=>{[layout[a][0],layout[b][0]]=[layout[b][0],layout[a][0]];};
    if(index%2) swap(1,15);
    if(index%3===2) swap(0,15);
    if(index%4===2) swap(6,14);
    if(index%3===0) swap(7,11);
    if(index%2) swap(10,9);
    if(index>=4)swap(4,13);
  }
  return layout.map(([tier,s],i)=>{
    const [x,z]=sites[index][i];
    const y=floorY(index,x,z);
    const kind=tier===3?cave.kind:null;
    if(kind)s=1;
    const color=kind?[cave.mist,parseInt(cave.color.slice(1),16),0xffec95,cave.label]:types[cave.ores[tier]];
    const seed=index*133+i*15+8;
    const form=kind||depositType(cave.ores[tier],index);
    const mesh=kind?createRelic(kind,seed):new T.Mesh(
      form==='shard'?crystalGeometry(seed):depositGeometry(form,seed,color,cave.stone),
      crystalMaterial(color,cave.mist));
    // The opening cluster is seen up close at eye level. Turn its secondary
    // prisms toward the entrance and preserve the vein's full ore yield.
    const density=s;
    if(!i&&!kind){s=.91;mesh.rotation.y=-2.28;}
    if(kind||form!=='shard')mesh.rotation.y=Math.atan2(-1.55-x,-.42-z);
    mesh.position.set(x,y,z);mesh.scale.setScalar(s);
    const hp=nodeHealth(index,tier,density,kind);
    let sparkles=[];
    for(let j=0;j<12;j++){
      let a=rnd()*TAU,r=.85+rnd()*1.12;
      sparkles.push({x:r*sin(a),z:r*cos(a),y:rnd()*3+1.05,p:rnd()*TAU,f:1.65+rnd()*2.3});
    }
    return {mesh,x,y,z,tier,s,color,kind,form,seed,sparkles,hp,max:hp,flash:0,respawn:0,growth:1,
      worth:cave.base*(tier+1),count:kind?315:Math.max(200,Math.round((206+25*tier)*density))};
  });
}
export function animateNodes(nodes,fx,time,dt,px,pz) {
  for(const n of nodes){
    const {mesh,x,y=0,z,s,color}=n;
    if(n.respawn>0){
      n.respawn=Math.max(0,n.respawn-dt);
      if(n.respawn!==0) continue;
      n.hp=n.max; n.growth=.01;
    }
    if(n.growth<1){
      if(Math.hypot(x-px,z-pz)<2.28 && n.growth<.2)continue;
      n.growth=clamp(n.growth+dt*1.4);
    }
    mesh.visible=true;
    const a=n.growth, glow=.92+.08*sin(time*2+x);
    n.flash=Math.max(0,n.flash-dt*4.6);
    mesh.scale.set(s*a*(1+n.flash*.065),s*a*(1-.13*n.flash),s*a*(1+n.flash*.065));
    mesh.rotation.z=.055*n.flash*sin(n.flash*11);
    if(n.kind&&n.puzzle){
      const q=n.puzzle;
      mesh.userData.update({time,dt,ready:q.ready,charge:q.charge,angle:q.angle-mesh.rotation.y,phase:q.phase,charged:q.charged,hit:n.flash,hp:n.hp/n.max});
      fx.shadow.add(x,y+.026,z,4.49,3.97,0x020317,.96*a);
      fx.pool.add(x,y+.037,z,5.9,5.8,q.ready?0x38dca0:color[1],.36*glow*a);
      fx.glow.add(x,y+2.13,z,3.6,3.6,q.ready?0x52ffaa:color[1],.19*a);
      continue;
    }
    mesh.material.uniforms.pulse.value=time;
    mesh.material.uniforms.flash.value=n.flash;
    mesh.material.uniforms.damage.value=1-n.hp/n.max;
    fx.shadow.add(x,y+.026,z,4.55*s,3.68*s,0x03041a,.95*a);
    fx.pool.add(x,y+.033,z,8.4*s,7.4*s,color[1],.79*glow*a);
    const d=Math.max(1,Math.hypot(px-x,pz-z));
    fx.glow.add(x+(px-x)/d*1.16,y+.68*s,z+(pz-z)/d*1.16,5.4*s,3.25*s,color[1],.29*a);
    fx.glow.add(x,y+3.04*s,z-.12,6.15*s,6.45*s,color[1],.43*glow*a);
    for(const v of n.sparkles){
      const b=Math.pow(Math.max(0,sin(time*v.f+v.p)),8);
      const w=.09+.26*b;
      fx.star.add(x+v.x*s,y+(v.y+.22*sin(time*1.3+v.p))*s,z+v.z*s,w,w*1.18,color[2],a*b);
    }
  }
}
export function releaseNodes(nodes){
  const resources=new Set();
  for(const n of nodes)n.mesh.traverse(m=>{
    if(m.geometry)resources.add(m.geometry);
    if(m.material)resources.add(m.material);
  });
  for(const res of resources)res.dispose();
}
