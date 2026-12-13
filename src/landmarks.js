import * as T from 'three';
import {random,TAU,sin,cos,rgb} from './graphics.js';
import {floorY,isInside,nearCliff,outlines,mapScale,mapX,mapZ} from './terrain.js';
import {cutFaces} from './chasms.js';

const v=(x,y,z)=>new T.Vector3(x,y,z);
const up=v(0,1,0);

// Environment silhouettes live above or behind the actual walking surface.
// One lit material per cave, one batch per articulated assembly.
export function landmarks(index,{root,Scenery,torches,theme}){
  const rand=random(3516+index*312),range=(a,b)=>a+(b-a)*rand();
  const pieces=[],motions=[],lights=[];
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{mist:{value:rgb(theme.mist,.48)}},
    vertexShader:`
      uniform vec3 mist;
      attribute vec3 tint;
      attribute float emit;
      varying vec3 color;
      void main(){
        vec3 world=(modelMatrix*vec4(position,1.)).xyz;
        vec3 n=normalize(mat3(modelMatrix)*normal);
        float lit=.39+.45*max(0.,dot(n,vec3(-.54,.7,.41)));
        float haze=.67*smoothstep(9.,39.,distance(world,cameraPosition));
        color=mix(tint*mix(lit,1.,emit)+mist*.055,mist,haze);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      varying vec3 color;
      void main(){gl_FragColor=vec4(color,1.);}`
  });
  function assembly(anchor,yaw,make,move){
    const batch=new Scenery();
    make(batch);
    const obj=new T.Mesh(batch.geometry(),mat);
    obj.position.copy(anchor);obj.rotation.y=yaw;
    root.add(obj);pieces.push(obj);
    if(move)motions.push((t,fx)=>move(obj,t,fx));
    return obj;
  }
  function beacon(x,y,z,col,r,s){
    const ground=floorY(index,x,z);
    torches.push({x,y:y-ground,z,col:rgb(col,s),r});
    lights.push([x,y,z,col,r]);
  }
  const rim=(b,r,w,z,col,e=.5,n=48)=>{
    const at=a=>v(r*cos(a),r*sin(a),z);
    for(let j=0;j<n;j++)b.beam(at(j*TAU/n),at((j+1)*TAU/n),w,w,col,e);
  };
  assembly(v(0,0,0),0,b=>{
    cutFaces(index,b,motions,theme);
    wallCarvings(index,b);
  });
  const east=-Math.PI*.5,west=Math.PI*.5;
  if(index===0){
    // An overhead ore line, including its iron fishplates, suspended service
    // deck, trusses, sleepers and warm cage lamps over the lower track.
    const track=v(mapX(13.4),7.61,mapZ(4));
    assembly(track,east,b=>{
      const wood=0x935338,iron=0x54465d;
      for(const side of [-.68,.68]){
        b.box(0,0,side,30*mapScale,.26,.3,wood);
        b.box(0,.32,side,30*mapScale,.1,.11,iron);
        b.box(0,.38,side,30*mapScale,.035,.13,0xb9a4a2);
      }
      const ties=Math.round(28*mapScale),supports=Math.round(4*mapScale);
      for(let i=-ties;i<=ties;i++)b.box(.52*i,.175,0,.30,.16,1.98,rgb(wood,range(.73,1.18)));
      for(let j=-supports;j<=supports;j++){
        const x=j*3.23;
        b.box(x,-.17,0,.29,.15,2.43,wood);
        for(const side of [-1,1]){
          const z=side*.84;
          b.box(x,4,z,.19,8.74,.19,wood);
          b.beam(v(x,2,z),v(x+1.52,0,z),.12,.14,wood);
          b.beam(v(x,2,z),v(x-1.52,0,z),.12,.14,wood);
          for(const y of [-.13,.25,1.86,2.2])b.box(x,y,z,.25,.12,.26,iron);
          for(const y of [0,2.04])b.pillar(v(x,y,z),v(x,y,z+.16),.076,.07,0xf6b858,6,.45);
        }
        if(j%2)continue;
        b.pillar(v(x,-.3,.98),v(x,-.57,.98),.027,.03,iron,5);
        b.pillar(v(x,-.64,.98),v(x,-1,.98),.125,.16,0xffdc76,6,1);
        for(const y of [-.62,-1])b.pillar(v(x,y,.98),v(x,y+.08,.98),.23,.118,0xcc7a40,6,.62);
        beacon(track.x-.99,6.8,track.z+x,0xff9b34,3.3,1);
      }
    });
  }else if(index===1){
    // Basalt chimneys spill long ribbons of incandescent slag. Thin seams
    // move independently down the lava face and pool at each chimney foot.
    function foundry(x,y,z,yaw,size){
      const base=v(x,y,z);
      assembly(base,yaw,b=>{
        for(let j=-5;j<=5;j++){
          const u=j*.73,h=size*(.8+.19*cos(j*1.2)+range(-.1,.17));
          // Set the outer chimneys into the stone, including at concave
          // joins between the two arms of the gallery.
          let offset=j===0?-.3:range(-.42,.15);
          const intrudes=()=>{
            for(let k=0;k<12;k++){
              const dx=x+u*cos(yaw)+offset*sin(yaw)+.87*cos(k*TAU/12);
              const dz=z-u*sin(yaw)+offset*cos(yaw)+.87*sin(k*TAU/12);
              if(isInside(index,dx,dz))return true;
            }
            return false;
          };
          while(offset> -4&&intrudes())offset-=.32;
          if(intrudes())continue;
          b.pillar(v(u,-1,offset),v(u,h,offset),.76,.54,0x573448,6,.21);
          b.pillar(v(u,h,offset),v(u,h+.12,offset),.51,.54,0xff6120,6,.78);
        }
        for(let j=-2;j<=2;j++){
          const x=j*.47,h=size*(1.-.051*Math.abs(j)),d=1.09-.1*Math.abs(j);
          const path=a=>v(x+.14*sin(2*a+j),a*h,d+.42*(1-a)**5);
          for(let k=0;k<15;k++){
            b.beam(path(k/15),path((k+1)/15),.65,.32,rgb(0xea3912,range(.76,1.26)),.93);
            b.beam(path(k/15).add(v(0,0,.15)),path((k+1)/15).add(v(0,0,.15)),.22,.12,0xff9229,.99);
          }
        }
      });
      const front=v(sin(yaw),0,cos(yaw)),side=v(cos(yaw),0,-sin(yaw));
      const p=base.clone().addScaledVector(front,1.65);
      beacon(p.x,p.y+.5,p.z,0xfb4d12,5.7,2.45);
      motions.push((t,fx)=>{
        for(let i=0;i<28;i++){
          const u=(t*.56+i*.718)%1,a=sin(i*1.667)*1.02;
          const p=base.clone().addScaledVector(front,1.36+.53*u**5).addScaledVector(side,a);
          fx.glow.add(p.x,p.y+(1-u*u)*size*.86,p.z,.48,1.65,0xffba32,.65);
        }
      });
    }
    foundry(mapX(-.48),-1.1,mapZ(13.07),Math.PI-.314,8.65);
    foundry(mapX(25.54),2.29,mapZ(1.67),east+.197,7.31);
    foundry(mapX(-22.89),2.04,mapZ(2.77),west-.415,6.31);
  }else if(index===2){
    // Broad glowing caps. Twin underside ribs, lobed rims, vein markings and
    // corkscrew stems form a tier of canopies above the fern-covered slope.
    function garden(x,z,s,yaw){
      assembly(v(x,floorY(index,x,z)+.95,z),yaw,b=>{
        const trunk=t=>v(.47*s*sin(5*t-.7),s*t*7.8,.32*s*sin(4*t));
        for(let j=0;j<11;j++){
          const a=j/11,c=(j+1)/11;
          b.pillar(trunk(a),trunk(c),s*(1.05-a*.74),s*(1.05-c*.74),0x36615f,9,.17);
        }
        for(let j=0;j<6;j++){
          const a=j/5;
          const p=trunk(.65+.33*a),c=p.clone().add(v(3*s*cos(j*2.84),s*(1+a),1.82*s));
          const m=c.clone().lerp(p,.43).sub(v(0,.67,0));
          b.pillar(p,m,.28*s,.15*s,0x488664,7,.35);
          b.pillar(m,c,.15*s,.09*s,0x74ac7b,7,.46);
          const r=s*(1.19+a*.96);
          const cap=(f,t,y)=>v(c.x+r*f*cos(t),c.y+r*(y+.09*cos(4*t+.08)*f),c.z+r*f*sin(t));
          for(let k=0;k<20;k++){
            const p=k*TAU/20,q=(k+1)*TAU/20;
            const shade=rgb(j%2?0x38ce9b:0x81b947,range(.66,1.04));
            b.face(cap(1,p,0),cap(1,q,0),cap(.56,q,.42),shade,cap(.56,p,.42),.46);
            b.face(cap(.56,p,.42),cap(.56,q,.42),cap(0,0,.57),shade,null,.52);
            b.face(cap(1,p,0),cap(1,q,0),cap(.99,q,-.064),0xb6ff9a,cap(.99,p,-.064),.92);
            b.face(cap(.99,p,-.064),cap(.99,q,-.064),c,0x71e8b0,null,.59);
            b.beam(c.clone().sub(v(0,.087,0)),cap(.97,p,-.079),.041,.061,0xd2ffa1,.72);
            if(k%4===1){
              let a=cap(.94,p,-.05);
              for(let m=0;m<8;m++){
                const e=a.clone().add(v(.09*sin(m+p),-.21,.066*cos(m+p)));
                b.pillar(a,e,.025,.024,0x388961,5,.44);
                if(m%2)b.pillar(e,e.clone().add(v(.14,-.17,0)),.1,.012,0x72c24e,5,.6);
                a=e;
              }
              b.pillar(a,a.clone().add(v(0,-.21,0)),.093,.012,0xe8ff7d,5,1);
            }
          }
        }
      });
    }
    garden(mapX(25.84),mapZ(3.1),1.1,east);
    garden(mapX(-25.55),mapZ(5.47),1.18,west);
    garden(mapX(.78),mapZ(24.65),.95,Math.PI);
  }else if(index===3){
    // A suspended armillary sphere with a striped, faceted planet at its heart.
    const anchor=v(14.6,11.82,2.91);
    assembly(anchor,east,b=>{
      const lat=(a,h)=>v(1.75*cos(h)*cos(a),1.75*sin(h),1.75*cos(h)*sin(a));
      for(let j=0;j<18;j++)for(let k=0;k<32;k++){
        const h=(j-9)*Math.PI/18,p=(j-8)*Math.PI/18;
        const stripe=[0x353b95,0x5748bf,0x725aee,0x5570eb,0x498ad9,0xe5a4ff][[0,1,3,2,3,4,2,1,3,5,3,2,4,3,2,1,2,5][j]];
        const a=k*TAU/32,c=(k+1)*TAU/32;
        b.face(lat(a,h),lat(c,h),lat(c,p),stripe,lat(a,p),.3);
      }
    });
    for(let i=0;i<3;i++){
      const r=2.41+.55*i;
      assembly(anchor,east,b=>{
        rim(b,r,.105,0,0xde9142,.7,64);rim(b,r+.16,.034,0,0xffda7b,.84,64);
        for(let j=0;j<24;j++){
          const a=j*TAU/24,x=cos(a),y=sin(a),d=j%3?.09:.28;
          b.beam(v(x*r,y*r,0),v(x*(r-d),y*(r-d),0),.044,.041,0xffe38b,.8);
          if(j%6)continue;
          b.pillar(v(x*r,y*r,-.25),v(x*r,y*r,.23),.19,.19,0xa2624b,8,.5);
          b.pillar(v(x*r,y*r,.23),v(x*r,y*r,.33),.14,.045,0x95fcff,8,1);
        }
      },(obj,t)=>obj.rotation.set(.21+i*.55,east+.72*i+t*.19,t*.27*(i%2?-1:1),'YXZ'));
    }
    motions.push((t,fx)=>fx.glow.add(14.6,11.82,2.91,13.5,13.5,0x8e71ff,.39+.05*sin(t*2)));
  }else if(index===4){
    // Overlapping ice curtains and a low, rippling band of polar light.
    assembly(v(0,0,0),0,b=>{
      for(const s of [-1,1])for(let j=0;j<40*mapScale;j++){
        const z=mapZ(range(-8,18)),x=(mapX(20.75)+.52*sin(z*.6))*s;
        const y=s<0?5.12:1.27;
        const a=v(x,y+range(7.9,10.31),z),c=v(x-1.6*s,y+range(5.92,7.2),z+.13);
        const r=range(.16,.61);
        b.pillar(a,c,r,r*.87,0x3d89c3,6,.41);
        b.pillar(c,c.clone().add(v(.1,range(-2.08,-.81),.05)),r*.87,.01,0x95f9ff,6,.72);
      }
    });
    const ribbons=new T.BufferGeometry();
    const pos=[],idx=[];
    for(let j=0;j<=100;j++){
      for(const t of [0,1])pos.push(j*.44-22,t,0);
      if(j===100)break;
      const a=j*2;idx.push(a,a+1,a+2,a+1,a+2,a+3);
    }
    ribbons.setAttribute('position',new T.Float32BufferAttribute(pos,3));ribbons.setIndex(idx);
    const aurora=new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
      uniforms:{time:{value:0}},
      vertexShader:`
        uniform float time;
        varying vec2 p;
        void main(){
          p=position.xy;
          float wave=sin(p.x*.49+time*.57);
          vec3 pos=vec3(9.+wave*1.41+sin(1.24*p.x-time*.2),8.+4.*p.y+wave*1.23,p.x+5.);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
        }`,
      fragmentShader:`
        uniform float time;
        varying vec2 p;
        void main(){
          float alpha=(.34+.23*sin(8.3*p.x+time*.48)+.09*cos(p.x*24.3))*(1.-p.y)*smoothstep(0.,.18,p.y);
          gl_FragColor=vec4(mix(vec3(.11,1.,.76),vec3(.62,.29,1.),p.y),alpha);
        }`
    });
    const mesh=new T.Mesh(ribbons,aurora);mesh.frustumCulled=false;
    mesh.scale.z=mapScale;mesh.position.z=mapZ(0);
    root.add(mesh);pieces.push(mesh);
    motions.push(t=>aurora.uniforms.time.value=t);
  }else if(index===5){
    // Shoals above the reef. Each fish has a tapered keel, pointed fins,
    // striped sides and a split tail, built into a single circulating batch.
    for(let band=0;band<3;band++){
      assembly(v(0,0,0),0,b=>{
        for(let j=0;j<13;j++){
          const s=range(.48,.89),angle=j*.096+range(-.19,.19);
          const radius=range(9,13);
          const c=v(radius*cos(angle),range(8.49,9.78),radius*sin(angle));
          const at=(x,y,z)=>c.clone().add(v(x*sin(angle)+z*cos(angle),y,-x*cos(angle)+z*sin(angle)).multiplyScalar(s));
          const ring=(x,r,a)=>at(x,.34*r*cos(a),.18*r*sin(a));
          const tint=[0xffab47,0x26cee5,0xf57095][band];
          const stations=[[-.74,.23],[-.36,.81],[-.22,.93],[.24,1],[.34,.94],[.74,.13]];
          for(let i=0;i<8;i++){
            const a=i*TAU/8,d=(i+1)*TAU/8;
            for(let k=1;k<stations.length;k++){
              const left=stations[k-1],right=stations[k];
              b.face(ring(...left,a),ring(...left,d),ring(...right,d),k%2?tint:0xfff0ca,ring(...right,a),.54);
            }
          }
          b.face(at(-.72,0,0),at(-1.21,.32,0),at(-1.08,0,0),tint,at(-1.21,-.32,0),.69);
          b.face(at(-.52,.19,0),at(-.16,.5,0),at(.22,.33,0),tint,null,.82);
          for(const side of [-1,1]){
            b.face(at(.06,.03,.12*side),at(-.25,-.1,.5*side),at(-.28,-.16,.16*side),tint,null,.88);
            b.pillar(at(.42,.056,.124*side),at(.42,.056,.17*side),s*.058,s*.046,0x16203d,7,.84);
          }
        }
      },(obj,t)=>{obj.rotation.y=band*2.16+t*(.21+band*.032);obj.position.y=.51+.36*sin(t+band);});
    }
  }else if(index===6){
    // Interlocked copper wheels on two bearing plates and a reciprocating
    // rod. The wheels counter-rotate at the ratio of their tooth counts.
    for(const sign of [-1,1]){
      const yaw=sign*east;
      for(let j=0;j<2;j++){
        const r=j?1.74:2.61,n=j?18:27;
        const axis=v(sign*13.64,11.18,5+(j?4.54:-.05)*sign);
        assembly(axis,yaw,b=>{
          const spot=(r,a,z=0)=>v(cos(a)*r,sin(a)*r,z);
          rim(b,r*.93,.41,0,0xb26427,.39);
          rim(b,r*.87,.11,.22,0xffb944,.68);
          for(let i=0;i<n;i++){
            const a=i*TAU/n,d=Math.PI/n;
            b.beam(spot(r*.95,a),spot(r*1.125,a),.28,.38,0xdc8838,.43);
            if(i%3)continue;
            b.beam(spot(r*.12,a),spot(r*.92,a),.22,.25,0xca813b,.21);
            b.pillar(spot(r*.89,a+d,.19),spot(r*.89,a+d,.28),.07,.07,0xffcf77,6,.73);
          }
          for(const [z,radius,col] of [[0,.7,0x533d40],[.31,.49,0xd67e27],[.61,.33,0xfbd676]]){
            b.pillar(v(0,0,z-.3),v(0,0,z+.14),radius,radius,col,14,.44);
          }
        },(o,t)=>o.rotation.z=j?Math.PI/n-.54*t:.36*t);
      }
      assembly(v(sign*14.12,11.18,5),yaw,b=>{
        for(const x of [-2.3,-1.3,1.4,3.4,6.1]){
          b.box(x,1.52,0,.43,7.46,.45,0x664035);
          for(let j=-1;j<4;j++)b.box(x,j*1.42,0,.54,.22,.54,0xc99661,.48);
        }
        for(const y of [-1.98,0,3.38])b.box(2,y,0,10.3,.36,.41,0x53394c,.26);
      });
    }
  }else if(index===7){
    // Two banks of induction coils feed a changing web of electrical arcs.
    const posts=[];
    assembly(v(0,0,0),0,b=>{
      for(const sign of [-1,1])for(let j=0;j<4;j++){
        const axis=v(sign*(11.2+.86*cos(j)),10.32+.62*sin(j*4),-3.68+j*5.53);
        posts.push(axis);
        const at=t=>axis.clone().addScaledVector(up,t);
        b.pillar(at(0),at(6.3),.17,.37,0x5a446d,8,.3);
        for(let i=0;i<6;i++){
          b.pillar(at(.18+i*.27),at(.31+i*.27),.47+i*.052,.51+i*.052,0xaa7242,10,.42);
        }
        b.pillar(at(.21),at(-.32),.33,.21,0x72bbff,8,.94);
        b.pillar(at(-.32),at(-.61),.21,.05,0xe3fbff,8,1);
      }
    });
    for(let phase=0;phase<3;phase++)assembly(v(0,0,0),0,b=>{
      for(let j=0;j<7;j++){
        if(j===3)continue;
        const a=posts[j],c=posts[j+1];
        let last=a;
        for(let i=1;i<=20;i++){
          const pt=a.clone().lerp(c,i/20);
          if(i!==20){pt.x+=range(-.69,.69);pt.y+=range(-.76,.76);}
          b.beam(last,pt,.049,.043,0x81b9ff,1);
          if(i%6===1)b.beam(pt,pt.clone().add(v(.34,range(-.81,-.29),.35)),.023,.02,0x878eff,.93);
          last=pt;
        }
      }
    },(obj,t)=>obj.visible=Math.floor(7*t)%3===phase&&sin(4.9*t)>.2);
    motions.push((t,fx)=>{
      for(const p of posts)fx.glow.add(p.x,p.y-.35,p.z,3.1,3.1,0x586dff,.63+.26*sin(4.9*t));
    });
  }else if(index===8){
    // Sandstone gallery with a winged sun carved into the lintel. The
    // keystones and fluted piers rise from ledges outside the walkable nave.
    for(const sign of [-1,1])assembly(v(mapX(sign*19.2),sign>0?2.45:0,mapZ(-5.4)),east*sign,b=>{
      for(const x of [-1.55,1.55]){
        b.pillar(v(x,-1,0),v(x,5.86,0),.84,.67,0xa5724c,14,.25);
        for(let i=0;i<10;i++){
          const a=TAU*i/10,z=sin(a);
          b.pillar(v(x+.75*cos(a),.41,.75*z),v(x+.61*cos(a),5.6,.61*z),.129,.102,0xcba276,7,.34);
        }
        for(const y of [.36,1,4.93,5.49])b.box(x,y,0,1.75,.22,1.65,0xc98e4f,.52);
      }
      for(let i=0;i<4;i++)b.box(0,5.93+i*.46,0,7.45-i*.59,.45,1.62,0x966242,.31);
      for(let i=-9;i<10;i++)b.box(i*.326,6.12,.83,.14,.26,.08,0xfec161,.67);
      for(let i=0;i<2;i++){
        const k=i?1:-1;
        for(let j=0;j<7;j++){
          const x=(.94+.28*j)*k;
          b.beam(v(x,7,1),v(x-.31*k,6.14+.11*j,1),.21,.11,0xffbb4c,.69);
        }
      }
      b.pillar(v(0,6.54,.73),v(0,6.54,1.18),.89,.83,0x7d4e38,24,.45);
      b.pillar(v(0,6.54,1.19),v(0,6.54,1.29),.73,.72,0xffc35a,18,.91);
      b.pillar(v(0,6.54,1.3),v(0,6.54,1.54),.41,.22,0x68d7b2,6,.94);
    });
  }else if(index===9){
    // Charred stone plates tumbling around the rift. The hot inner edges
    // and thin fissures remain visible against the dark vaulted ceiling.
    for(let i=0;i<3;i++){
      const r=5.9+2.6*i;
      assembly(v(0,11.76,5),0,b=>{
        for(let j=0;j<37;j++){
          const t=j*TAU/37,a=t+range(.04,.149),y=range(-.62,.62),h=range(.19,.86);
          const at=(a,r,y)=>v(sin(a)*r,y,cos(a)*r);
          const l=at(t,r,y),u=at(a,r,y),outer=at(a,r+h*1.23,y+h),k=at(t,r+h,y+h*.43);
          const tip=at((a+t)*.5,r+h*.8,y-1.49*h);
          b.face(l,u,outer,0x6c377d,k,.46);
          b.face(l,u,tip,0x56173c,null,.31);
          b.face(u,outer,tip,0x472555,null,.28);
          b.face(outer,k,tip,0x911d57,null,.49);
          b.face(k,l,tip,0x421242,null,.25);
          b.beam(l,tip,.033,.033,0xff2c72,1);
          b.beam(u,l,.046,.047,0xff995c,.89);
        }
      },(o,t)=>o.rotation.set(.144*cos(i+t*.16),t*(i%2?.18:-.15),.094*sin(i+t*.23)));
    }
    motions.push((t,fx)=>{
      for(let j=0;j<24;j++){
        const a=j*TAU/24-t*.15;
        fx.glow.add(sin(a)*5.8,11.36,5+cos(a)*5.8,6,5,0xf41170,.25+.09*sin(t*3+j));
      }
    });
  }
  return {
    update(t,fx){
      for(const [x,y,z,col,r] of lights)fx.glow.add(x,y,z,r*1.34,r*1.34,col,.54+.08*sin(7*t+x+z));
      for(const move of motions)move(t,fx);
    },
    dispose(){
      for(const obj of pieces){
        obj.geometry.dispose();
        if(obj.material!==mat)obj.material.dispose();
      }
      mat.dispose();
    }
  };
}

// Work directly on the wall planes. The shallow relief sits just behind
// the collision boundary, so a miner jumping off it never enters a prop.
function wallCarvings(index,b){
  const profile=outlines[index],randomize=random(10602+index*991);
  for(let i=0;i<profile.length;i++){
    const [x,z]=profile[i],[X,Z]=profile[(i+1)%profile.length];
    const length=Math.hypot(X-x,Z-z),dx=(X-x)/length,dz=(Z-z)/length;
    const n=Math.max(1,Math.round(length/(index===6?4.35:5.36)));
    if(length<3.8)continue;
    for(let k=0;k<n;k++){
      const u=x+dx*(k+.5)*length/n,w=z+dz*(k+.5)*length/n;
      if(w<-.5&&Math.abs(u)<9||nearCliff(index,u,w,1.84))continue;
      if(index===1&&((w>mapZ(9)&&Math.abs(u)<mapX(4.8))||(Math.abs(u)>mapX(15)&&w<mapZ(6.9)&&w>mapZ(-2.6))))continue;
      const ground=floorY(index,u,w);
      const at=(s,y,d=.105)=>v(u+dx*s+dz*d,ground+y,w+dz*s-dx*d);
      const random=randomize(),y=1.73+random*1.13;
      if(index===0){
        // Timber ribs with split head beams, wrought shoes and a lit shard
        // in the lintel of each blind gallery.
        for(const side of [-1,1]){
          const s=side*1.15;
          b.beam(at(s,-.2,.226),at(s,4.12,.226),.29,.24,0x754333,.25);
          b.beam(at(s,3.02,.218),at(.32*side,4.05,.218),.18,.17,0xb36f46,.24);
          for(const h of [.68,3.12,3.84]){
            b.beam(at(s-.176,h,.2),at(s+.176,h,.2),.27,.13,0x786076,.44);
            b.pillar(at(s,h,.095),at(s,h,.065),.046,.042,0xffbd5d,6,.82);
          }
        }
        b.beam(at(-1.61,4.12,.271),at(1.61,4.12,.271),.38,.28,0x9b6046,.35);
        b.pillar(at(0,3.91,.181),at(0,4.14,.181),.012,.11,0x35ceeb,4,.74);
        b.pillar(at(0,4.14,.181),at(0,4.29,.181),.11,.004,0xa8ffff,4,.82);
      }else if(index===1||index===4||index===9){
        // Fused basalt, shelf ice and obsidian split into different facets.
        const palette=index===1?[0x652f39,0x341932,0xfa522d]:
          index===4?[0x6393b3,0x325999,0x8ff6ff]:[0x481c4e,0x271535,0xee317f];
        for(let j=-2;j<=2;j++){
          const s=j*.48,h=y+randomize()*2.7;
          const cut=index===4?.78:index===9?.47:.18;
          const a=at(s-.23,-.16,.26),c=at(s+.23,-.16,.26),d=at(s+.12,h,.24);
          const l=at(s-.215,h-cut,.18),m=at(s-.03,h-cut*.69,.084);
          const r=at(s+.22,h-cut*.86,.151),foot=at(s,-.02,.107);
          b.face(a,foot,m,palette[0],l,.22);
          b.face(foot,c,r,palette[1],m,.33);
          b.face(l,m,d,palette[0],null,.61);
          b.face(m,r,d,palette[2],null,.68);
          if(j%2)b.beam(at(s-.03,h-cut*.69,.079),at(s-.011,h*.51,.09),.018,.018,palette[2],.79);
        }
      }else if(index===2||index===5){
        // Paired leaves descend from the canopy. The reef has branching
        // fans rooted in rock, growing in the opposite direction.
        const vine=index===2;
        const hue=vine?0x4fc683:random>.5?0xff6554:0xed6699;
        for(let j=-1;j<=1;j++){
          const trail=t=>at(j*.87+.21*sin(t*6+3*j),vine?5.2-t*(4.43-.5*j*j):.36+t*(y+.63-.51*j*j),.131);
          for(let a=0;a<10;a++){
            const p=trail(a/10),q=trail((a+1)/10),dir=a%2?1:-1;
            b.pillar(p,q,vine?.028:.046,vine?.028:.041,hue,4,.39);
            const tip=q.clone().add(v(dx*.27*dir,vine?-.206:.21,dz*.27*dir));
            if(vine){
              const vein=q.clone().lerp(tip,.47);
              vein.x-=dz*.072;vein.z+=dx*.072;
              b.face(p,vein,tip,a%4?0x64c966:0x87ef88,null,.41);
              b.face(q,tip,vein,0x38a866,null,.52);
            }else if(a%2===0){
              b.pillar(q,tip,.057,.033,hue,5,.6);
              b.pillar(tip,tip.clone().add(v(0,.23,0)),.033,.017,0xff9a67,5,.65);
            }
          }
        }
      }else if(index===3||index===7){
        const stars=index===3;
        const points=stars?7:13;
        const palette=stars?[0xb58bf3,0xffdd95]:[0xa981ff,0x9ae7ff];
        let last;
        for(let j=0;j<points;j++){
          const s=j/(points-1),a=stars?3.1*(s-.5):1.5*(s-.5)+.48*sin(j*2.71);
          const p=at(a,stars?y+.85*sin(5*s+random*4)+.32*cos(9*s):.74+4.15*s);
          if(last)b.beam(p,last,.022,.022,palette[0],.83);
          if(stars){
            const r=j%3?.045:.105;
            b.pillar(p,p.clone().add(v(-dz*.046,0,dx*.046)),r,r,palette[1],4,.93);
            if(j%3===0)b.beam(p.clone().add(v(0,-.18,0)),p.clone().add(v(0,.18,0)),.023,.023,palette[1],.98);
          }else if(j%3===0)b.beam(p,at(a-.46,.42+4.15*s),.016,.016,palette[1],.73);
          last=p;
        }
      }else if(index===6){
        const radius=.11;
        for(const h of [.78,2.35,2.72]){
          const end=length/(2*n);
          const pipe=s=>at(s,h+floorY(index,u+dx*s,w+dz*s)-ground,.21);
          b.pillar(pipe(-end+(k===0?.17:0)),pipe(end-(k===n-1?.17:0)),radius,radius,0xc3763b,8,.34);
          for(const j of [-1,1]){
            b.pillar(pipe(j*.61),pipe(j*.72),.149,.149,0xd7a469,8,.54);
          }
        }
        b.beam(at(0,.22,.29),at(0,4.2,.29),.36,.24,0x4d3540,.47);
        for(let j=0;j<3;j++)b.beam(at(-.12,1.41+j*.17,.094),at(.12,1.41+j*.17,.094),.041,.059,0xff8629,.84);
      }else if(index===8){
        b.beam(at(-.36,2.76,.264),at(.36,2.76,.264),.31,5.96,0x96764a,.41);
        for(const h of [.39,.74,4.41,4.72])b.beam(at(-.61,h,.25),at(.61,h,.25),.34,.19,0xe8b854,.62);
        for(let j=0;j<3;j++){
          const h=1.28+j*.76;
          for(const s of [-1,1]){
            b.beam(at(0,h+.26),at(s*.21,h),.043,.044,0x81db9a,.76);
            b.beam(at(s*.21,h),at(0,h-.26),.043,.044,0xffcb6b,.63);
          }
        }
      }
    }
  }
}
