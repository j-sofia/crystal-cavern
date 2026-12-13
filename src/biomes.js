import * as T from 'three';
import {floorY,mapScale,mapX,mapZ} from './terrain.js';
import {random, cos, sin, TAU, rgb, attr} from './graphics.js';

// Compile just the active biome's surface treatment into the scenery material.
// All patterns are world-space, so they stay anchored during camera turns.
export function terrainShader(index){
  const surface=[
    '',
    `float soot=noise(q*.56);
     color*=1.-.32*smoothstep(.54,.82,soot);
     color+=vec3(.07,.02,.0)*smoothstep(.15,.92,soot)*(.8+.2*sin(time*2.+q.x));`,
    `float moss=smoothstep(.54,.78,noise(q*.74)+.08*noise(q*3.));
     color=mix(color,color*.69+vec3(.03,.125,.04),moss);
     float leaves=smoothstep(.45,.72,noise((q+vec2(sin(time*.44),cos(time*.48))*.31)*1.09));
     color*=.91+.2*leaves;`,
    `float orbit=abs(sin((length(q)-.2*sin(q.x*.7))*1.13));
     color+=vec3(.11,.05,.16)*(1.-smoothstep(.0,.033,orbit))*smoothstep(.2,.63,noise(.45*q));`,
    `float snow=smoothstep(.6,.8,noise(q*.39)+.15*noise(q*1.36));
     float glaze=.5+.5*sin(dot(q,vec2(.85,-.56))+noise(q*.73)*.71-time*.42);
     color=mix(color+vec3(.07,.14,.21)*pow(glaze,9.),color*.8+vec3(.18,.23,.29),snow);
     color+=.38*step(.987,hash(floor(q*15.)))*pow(glaze,12.);`,
    `vec2 u=q*1.65;
     u+=.72*sin(u.yx*1.21+.5*cos(u.xy*1.37)+time*.63);
     float surf=sin(2.6*u.x-time*.55)+cos(2.6*u.y+time*.41);
     float sun=pow(max(0.,1.-abs(surf)*1.8),3.);
     color+=vec3(.05,.15,.18)*sun+vec3(.0,.045,.05)*(.5+.5*cos(dot(q,vec2(.7,.4))+time*.6));`,
    `vec2 tile=abs(fract(q*.55)-.5);
     float line=smoothstep(.474,.492,max(tile.x,tile.y));
     float stud=1.-smoothstep(.024,.047,length(tile-vec2(.433)));
     color=color*(1.-line*.45)+vec3(.14,.092,.05)*stud;`,
    `float flash=pow(max(.0,sin(1.02*time)),52.)*pow(max(.0,cos(10.2*time)),6.);
     float cloud=noise(q*.32+vec2(time*.42,.0));
     color=color*(.77+.33*cloud)+vec3(.19,.25,.32)*flash;
     color+=vec3(.018,.025,.069)*smoothstep(.29,.78,cloud);
     vec2 pitch=vec2(1.,1.73205);
     vec2 cellA=abs(mod(q*.38,pitch)-.5*pitch);
     vec2 cellB=abs(cellA-.5*pitch);
     vec2 cell=dot(cellA,cellA)<dot(cellB,cellB)?cellA:cellB;
     float gap=max(cell.x,dot(cell,vec2(.5,.86603)));
     float seam=smoothstep(.47,.5,gap);
     float pulse=.5+.5*cos(dot(q,vec2(.48,-.78))+time*1.69);
     color=color*(1.-seam*.31)+vec3(.17,.3,.44)*seam*pow(pulse,4.)*smoothstep(.39,.68,cloud);`,
    `vec2 uv=q*vec2(.55,.75); uv.x+=.5*mod(floor(uv.y),2.);
     vec2 seam=abs(fract(uv)-.5);
     float joint=smoothstep(.46,.49,max(seam.x,seam.y)+.014*noise(q*7.));
     color=color*(.91+.2*hash(floor(uv))-.55*joint);
     color+=vec3(.09,.065,.025)*smoothstep(.45,.82,noise(q*.61));`,
    `float nebula=noise(q*.32+vec2(time*.08,0.));
     float stream=.5+.5*sin(q.x*.73+q.y+3.1*nebula-.38*time);
     vec2 st=q*3.2;
     float shine=smoothstep(.85,1.,hash(floor(st)));
     float star=(1.-smoothstep(.02,.137,length(fract(st)-.5)))*shine;
     color=color*(.61+.3*nebula)+vec3(.133,.009,.16)*pow(stream,3.)+vec3(.76,.84,1.)*star*(.64+.36*cos(time*2.+shine*60.));`
  ][index];
  return surface?`if(localY<.004 && lum<.25){${surface}}`:'';
}

const point=(x,y,z)=>new T.Vector3(x,y,z);
export function decorate(index,{root,g,Scenery,props,torches,ink,open,islands,posts}){
  const rng=random(8883+457*index),span=(a,b)=>a+(b-a)*rng();
  const animations=[],rotors=[];
  const drum=(x,z,y,r,h,c,e=0,n=12)=>g.pillar(point(x,y,z),point(x,y+h,z),r,r,c,n,e);
  const light=(x,y,z,col,strength,radius)=>torches.push({x,y,z,col:rgb(col,strength),r:radius});
  function ring(batch,x,y,z,r,w,col,e,tilt=0,n=40){
    const at=a=>point(x+r*cos(a),y+r*sin(a)*cos(tilt),z+r*sin(a)*sin(tilt));
    for(let i=0;i<n;i++)batch.beam(at(i*TAU/n),at((i+1)*TAU/n),w,w,col,e);
  }
  // Small articulated props share one inexpensive, softly lit shader.
  let movingMaterial;
  function rotor(x,y,z,paint,animate){
    if(!movingMaterial)movingMaterial=new T.ShaderMaterial({side:T.DoubleSide,
      vertexShader:`
        attribute vec3 tint; attribute float emit;
        varying vec3 color;
        void main(){
          vec3 n=normalize(mat3(modelMatrix)*normal);
          color=tint*mix(.51+.52*max(0.,dot(n,vec3(-.47,.76,.45))),1.,emit);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec3 color;
        void main(){gl_FragColor=vec4(color,1.);}
      `
    });
    const batch=new Scenery();paint(batch);
    const obj=new T.Mesh(batch.geometry(),movingMaterial);
    obj.position.set(x,y+floorY(index,x,z),z);root.add(obj);rotors.push(obj);
    animations.push((time,fx)=>animate(obj,time,fx));
  }
  function arch(col,accent,x=.65,z=-8.73,r=2,h=1.8){
    for(const side of [-1,1]){
      g.box(x+side*r,h*.5,z,.65,h,.74,col,.16);
      for(const y of [.16,h-.26])g.box(x+side*r,y,z,.78,.22,.86,accent,.4);
    }
    const at=a=>point(x+r*cos(a),h+r*sin(a),z);
    for(let j=0;j<13;j++){
      const a=j*Math.PI/13,b=(j+.97)*Math.PI/13;
      g.beam(at(a),at(b),.76,.65,j===6?accent:rgb(col,span(.76,1.1)),.22);
    }
  }
  function addParticles(count,type){
    const geometry=new T.BufferGeometry();
    const pos=[],data=[],bases=[];
    for(let j=0;j<count*mapScale**2;j++){
      const x=mapX(span(-21,21)),z=mapZ(span(-8,19));
      pos.push(x,span(0,6.15),z);bases.push(floorY(index,x,z));
      data.push(span(.38,1.),rng()*9,rng());
    }
    attr(geometry,'position',pos);attr(geometry,'baseHeight',bases,1);attr(geometry,'data',data);
    const material=new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      uniforms:{time:{value:0},scale:{value:1}},
      vertexShader:`
        attribute vec3 data;attribute float baseHeight;uniform float time,scale;varying float alpha;
        void main(){
          vec3 pos=position;
          float k=data.x,a=data.y;
          ${{
            bubble:'pos.y=mod(pos.y+time*(.48+k*.49),6.);pos.x+=sin(pos.y*2.+a)*.23;',
            snow:'pos.y=mod(pos.y-time*(.53+k*.86),6.);pos.x+=sin(time*.69+a)+.3*cos(pos.y*1.9+a);',
            spark:'pos.y=mod(pos.y+time*.83,6.);pos.x+=sin(pos.y*2.+a)*.29;',
            star:'pos.y=mod(pos.y+time*.24,6.);pos.x+=sin(pos.y+a)*.57;'
          }[type]}
          alpha=sin(pos.y*.5236)*(.51+.31*sin(a+time*1.8));
          gl_PointSize=max(1.,k*scale*${{bubble:'12.',snow:'6.5',spark:'5.',star:'7.'}[type]});
          pos.y+=baseHeight;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
        }`,
      fragmentShader:`
        varying float alpha;
        void main(){
          vec2 uv=gl_PointCoord*2.-1.;
          float len=length(uv);
          ${{
            bubble:'float mask=(1.-smoothstep(.06,.22,abs(len-.77)))*.7+1.-smoothstep(.03,.23,length(uv+vec2(.3,.39))); vec3 c=vec3(.41,.9,1.);',
            snow:'float mask=1.-smoothstep(.12,.88,len);vec3 c=vec3(.82,.95,1.);',
            spark:'float mask=1.-smoothstep(.11,.87,len);vec3 c=vec3(1.,.51,.13);',
            star:'float mask=pow(max(0.,1.-len),1.6);vec3 c=vec3(.93,.68,1.);'
          }[type]}
          gl_FragColor=vec4(c,mask*alpha);
        }`
    });
    const mesh=new T.Points(geometry,material);
    mesh.renderOrder=3;mesh.frustumCulled=false;root.add(mesh);rotors.push(mesh);
    animations.push(t=>{
      material.uniforms.time.value=t;
      material.uniforms.scale.value=Math.min(1.85,innerHeight*devicePixelRatio/820);
    });
  }
  function frost(x,z,height,r){
    const lean=span(-.32,.32);
    const start=point(x,-.02,z),neck=point(x+lean*.78,height*.76,z),tip=point(x+lean,height,z);
    g.pillar(start,neck,r,r*.75,0x5ea4c7,6,.24);
    g.pillar(neck,tip,r*.75,0,0xb4ebff,6,.61);
  }
  function coral(x,z,h){
    const col=[0xf55863,0xef8060,0xd6498c,0x6d67ec][Math.floor(rng()*4)];
    let a=point(x,0,z);
    for(let j=0;j<5;j++){
      const b=point(x+span(-.08,.08)*h,(j+1)*h*.2,z+span(-.05,.05)*h);
      const r=(.095-j*.012)*h;
      g.pillar(a,b,r,r*.82,col,6,.56);
      if(j>0){
        const side=j%2?1:-1;
        const c=point(a.x+side*h*span(.22,.39),a.y+h*.14,a.z+h*span(-.17,.17));
        const tip=point(c.x+.05*side*h,c.y+h*span(.17,.36),c.z);
        g.pillar(a,c,r*.93,.043*h,col,6,.68);
        g.pillar(c,tip,.046*h,.031*h,col,6,.78);
        g.pillar(tip,tip.clone().add(point(0,h*.07,0)),.038*h,0,0xffbf91,6,.88);
      }
      a=b;
    }
  }
  function wheel(x,y,z,r,speed){
    const teeth=Math.round(r*8)+6;
    // The brass boss and teeth project forward from the pivot. Keep
    // their entire sweep behind the camera stop along the north wall.
    rotor(x,y,Math.min(z,-8.22),b=>{
      const p=(i,radius)=>point(cos(i*TAU/teeth)*radius,sin(i*TAU/teeth)*radius,0);
      for(let j=0;j<teeth;j++){
        b.beam(p(j,r*.73),p(j,r),r*.26,r*.177,0xd98e3d,.23);
        b.beam(p(j-.32,r*.8),p(j+.68,r*.8),r*.2,r*.18,0x975829,.31);
      }
      for(let i=0;i<3;i++)b.beam(p(i*teeth/6,-r*.78),p(i*teeth/6,r*.78),r*.16,r*.12,0xbf6c29,.35);
      ring(b,0,0,r*.117,.778*r,.046*r,0xf9b649,.65);
      b.pillar(point(0,0,-.17),point(0,0,.28),.24*r,.24*r,0x5f4551,12,.24);
      b.pillar(point(0,0,.28),point(0,0,.35),.17*r,.17*r,0xffb84a,8,.53);
    },(obj,t)=>obj.rotation.z=speed*t);
  }
  function coil(x,z,h){
    const rod=0x58527e,brass=0xe3943f;
    drum(x,z,0,.38,.25,rod,.42,8);
    drum(x,z,.18,.136,h-.27,brass,.53,8);
    for(let j=0;j<4;j++)drum(x,z,.33+j*h*.138,.238,.093,rod,.46,8);
    drum(x,z,h-.32,.21,.1,brass,.58,8);
    g.pillar(point(x,h-.26,z),point(x,h,z),.12,.28,0x77a9ff,8,.93);
    g.pillar(point(x,h,z),point(x,h+.22,z),.28,.05,0xd2ffff,8,1);
    const ground=floorY(index,x,z);
    animations.push((time,fx)=>{
      fx.glow.add(x,ground+h+.1,z+.22,2.8,2.8,0x596eff,.68+.25*sin(6*time+x));
      fx.star.add(x,ground+h+.12,z+.26,.56,.63,0xaadfff,.71);
    });
  }
  function glyph(x,z,height){
    const stone=0xb39168,cap=0xb97b39;
    g.box(x,.16,z,1.09,.32,1.09,stone,.25);
    g.box(x,height*.5,z,.78,height,.78,stone,.23);
    for(const y of [.27,.46,height-.35,height-.13])g.box(x,y,z,.94,.126,.94,cap,.31);
    g.box(x,height,z,1.05,.15,1.05,stone,.37);
    g.box(x,height*.52,z+.403,.42,height-.96,.027,0x4d4043,.27);
    for(let j=.64;j<height-.56;j+=.38){
      const style=rng()>.5?1:-1;
      const a=point(x-.108,j,z+.43),b=point(x+.108,j+.136*style,z+.43);
      g.beam(a,b,.035,.039,0xffc86c,1);
      g.beam(a,a.clone().add(point(0,.16,0)),.035,.039,0xffc86c,1);
      if(style>0)g.beam(b,b.clone().add(point(0,-.138,0)),.035,.039,0xffc86c,1);
    }
    ink(x,z,2.34,1.97);
  }
  function orbit(x,y,z,r,phase,col){
    rotor(x,y,z,b=>{
      ring(b,0,0,0,r,.026,col,.91,56);
      b.pillar(point(r,.148,0),point(r,-.148,0),.109,.109,col,7,.72);
    },(o,t)=>{
      o.rotation.set(phase+.34*sin(t*.66+phase), .4*sin(t*.57+phase),t*.83+phase);
    });
  }

  // Most sculptural decorations live outside the walkable gallery. Small
  // growths on the floor stay clear of the player's routes and of ore seams.
  const spots=(count,draw)=>{
    for(let j=0;j<count*mapScale**2;j++){
      const x=mapX(span(-17,17)),z=mapZ(span(-7.89,15.65));
      if(open(x,z,.72)&&islands.every(([a,b,r])=>Math.hypot(a-x,b-z)>r+.46))draw(x,z);
    }
  };
  const gatewayLight=[0,0xff5b1f,0x44de9e,0xbb68fc,0x7edaff,0x25e8dd,0xff8e38,0x828fff,0xffbc4a,0xe435a1][index];
  if(index>0)light(.64,1.45,-7.52,gatewayLight,1.43,5.14);
  if(index===1){
    // A glowing blast furnace with an iron grate and raised basalt rim.
    arch(0x593f49,0xa35d42);
    g.box(.65,1.27,-9.12,3.59,2.59,.48,0x9a1e13,1);
    for(let j=-6;j<=6;j++){
      const x=.65+j*.27;
      g.box(x,1.23,-8.6,.114,2.72,.22,0x332238,.91);
      const h=span(.82,1.89);
      g.pillar(point(x,0,-8.8),point(x+span(-.22,.22),h,-8.77),.46,0,0xee4f13,6,.82);
      g.pillar(point(x,.12,-8.67),point(x,h*.71,-8.69),.22,.03,0xffbd29,6,.94);
    }
    g.box(.65,.21,-8.24,3.78,.34,.33,0x502a2a,.46);
    g.box(.65,.38,-8.24,3.83,.05,.4,0xcb7843,.51);
    for(let k=0;k<56*mapScale;k++){
      const x=mapX(span(-18,18)),z=span(-8.89,-8.16),h=span(.61,2.39);
      if(Math.abs(x-.65)<2.36)continue;
      drum(x,z,0,.39,h,0x4f3743,.1,6);
      drum(x,z,h,.394,.043,0xde4615,.85,6);
    }
    animations.push((t,fx)=>{
      fx.glow.add(.66,1.49,-8.06,6.9,4.9,0xff561a,.46+.08*sin(7*t));
      fx.pool.add(.66,.039,-7.75,6.21,6.45,0xff4512,.55+.1*cos(4*t));
    });
    addParticles(190,'spark');
  }else if(index===2){
    arch(0x587752,0x87c242);
    // A spring tucked under the hanging vines.
    for(let k=0;k<24;k++){
      const x=.65+span(-1.6,1.6);
      const z=span(-9.16,-8.73);
      g.beam(point(x,span(2.2,3.12),z),point(x,0,z+.7),.18,.17,0x2bceb1,span(.36,.77));
    }
    animations.push((t,fx)=>{
      for(let i=0;i<20;i++){
        const y=3-((t*3.6+i*5.3)%3),x=.65+sin(i*7.245)*1.38;
        fx.glow.add(x,y,-8.09-.21*y,.25,.98,0x98ffe1,.42);
      }
      fx.glow.add(.65,.43,-7.85,5.31,2.3,0x5affb4,.38);
    });
    spots(54,(x,z)=>{
      const h=span(.22,.4);
      for(let j=0;j<5;j++){
        const a=j*TAU/5;
        g.pillar(point(x,h,z),point(x+.19*cos(a),h+.04,z+.19*sin(a)),.021,.08,0xffdb73,5,.69);
      }
      drum(x,z,0,.032,h,0x428652,.31,5);
      drum(x,z,h,.076,.08,0xff8f48,.84,5);
    });
  }else if(index===3){
    arch(0x4b4483,0xd2a45b);
    orbit(.65,1.98,-9.61,1.51,.14,0xe3ce8d);
    orbit(.65,1.98,-9.61,1.34,1.14,0xac93fc);
    orbit(.65,1.98,-9.61,.87,2.1,0xffcf89);
    const columns=Math.round(5*mapScale);
    for(let j=-columns;j<=columns;j++){
      const x=.64+j*3.15;
      if(Math.abs(x-.65)<2)continue;
      drum(x,-8.49,0,.44,2.26,0x47426e,.27,8);
      drum(x,-8.49,2.27,.61,.15,0xb58f65,.66,8);
      drum(x,-8.49,.47,.51,.17,0x8b76b5,.6,8);
    }
    animations.push((t,fx)=>{
      fx.glow.add(.65,2.12,-9.58,3.14,3.14,0xde78ff,.61);
      fx.star.add(.65,2.12,-9.51,1.47,1.86,0xffdc9c,.74+.19*cos(t*2));
    });
    addParticles(119,'star');
  }else if(index===4){
    for(let k=0;k<84*mapScale;k++){
      const x=mapX(span(-18,18)),z=span(-9.55,-8.64);
      frost(x,z,span(1.2,5.42),span(.29,.73));
    }
    for(let k=0;k<34*mapScale;k++){
      const z=mapZ(span(-8,18)),x=mapX(span(21.8,22.3))*(k%2?1:-1);
      frost(x,z,span(.63,2.53),span(.2,.56));
    }
    spots(54,(x,z)=>{
      for(let i=0;i<3;i++)frost(x+span(-.27,.27),z+span(-.25,.25),span(.19,.91),span(.12,.23));
      ink(x,z,1.39,1.34,.54);
    });
    const glows=Math.round(6*mapScale);
    animations.push((t,fx)=>{
      for(let j=-glows;j<=glows;j++){
        const x=j*2.71+.09;
        fx.glow.add(x,floorY(index,x,-7.9)+1.68+.34*cos(t+x),-7.9,4.15,3.41,j%3?0x369fff:0x27ffcb,.18+.091*sin(x+t));
      }
    });
    addParticles(558,'snow');
  }else if(index===5){
    for(let k=0;k<50*mapScale;k++){
      const x=mapX(span(-18,18)),z=span(-8.91,-8.22);
      coral(x,z,span(.63,2.53));
    }
    spots(60,(x,z)=>{
      ink(x,z,1.16,1.07,.7);
      coral(x,z,span(.31,.73));
    });
    // Hollow yellow tube sponges in the reef bed.
    spots(45,(x,z)=>{
      for(let k=0;k<3;k++){
        const X=x+span(-.28,.28),Z=z+span(-.28,.28),h=span(.21,.64);
        g.pillar(point(X,0,Z),point(X,h,Z),.063,.128,0xdf8432,8,.44);
        drum(X,Z,h,.14,.043,0xffcd48,.74,8);
        drum(X,Z,h+.045,.096,.013,0x693447,.65,8);
      }
    });
    addParticles(271,'bubble');
  }else if(index===6){
    wheel(4.05,1.51,-7.84,1.58,.38);
    wheel(6.2,2.53,-8.06,1.02,-.59);
    wheel(-2.89,1.64,-7.9,1.19,-.44);
    wheel(mapX(-11.48),1.63,-7.76,1.55,.33);
    wheel(mapX(13.8),1.53,-7.84,1.24,-.36);
    for(const sign of [-1,1])for(const h of [.7,1.25,3.22]){
      const start=.65+sign*1.98;
      const end=mapX(sign*18);
      g.pillar(point(start,h,-8.66),point(end,h,-8.66),.18,.18,0xac673b,9,.37);
      for(let x=start;sign*(end-x)>.21;x+=1.85*sign){
        g.pillar(point(x,h,-8.66),point(x+.21,h,-8.66),.27,.27,0xc99953,9,.4);
      }
    }
    for(let j=0;j<18*mapScale;j++){
      const z=j*1.35+mapZ(-7.8);
      for(let sign of [-1,1]){
        g.box(mapX(21.3*sign),.48,z,.54,.82,1.21,0x60514f,.36);
        g.box(mapX(21.3*sign),.93,z,.72,.09,1.31,0x9b734c,.42);
      }
    }
    addParticles(120,'spark');
  }else if(index===7){
    // The lightning jumps between pylons behind the mining floor.
    const bolts=[],coils=Math.round(4*mapScale);
    for(let j=0;j<=2*coils;j++){
      const x=.65+(j-coils)*4.16,h=1.39+(j%2)*1.21;
      coil(x,-7.86,h);
      props.push([x,-7.86,.68]);
      if(!j)continue;
      for(const phase of [0,1]){
        const path=[point(x,h+floorY(index,x,-7.86),-7.86)];
        for(let k=1;k<=16;k++){
          const pct=k/16;
          path.push(point(x-4.16*pct,h+floorY(index,x-4.16*pct,-7.86)+(3.99-2*h)*pct+(k===16?0:span(-.31,.31)),-7.86));
        }
        bolts.push({path,phase});
      }
    }
    for(let k=0;k<=1;k++){
      rotor(0,0,0,b=>{
        for(const {path,phase} of bolts)if(phase===k){
          for(let j=1;j<path.length;j++)b.beam(path[j-1],path[j],.034,.032,0xaeeaff,1);
        }
      },(o,t)=>o.visible=Math.floor(t*7)%2===k && sin(t*3.08)>-.56);
    }
    addParticles(147,'star');
  }else if(index===8){
    arch(0x97845c,0xeaa050,.65,-8.96,2.66,2.35);
    for(let j=0;j<6;j++){
      g.box(.65,.51-j*.09,-8.85+j*.35,4.92+j*.33,.16,.46,0x827461,.51);
    }
    const pillars=Math.round(6*mapScale);
    for(let j=-pillars;j<pillars;j++){
      const x=span(-.5,.5)+2.86*j+1.26;
      if(Math.abs(x-.65)>3.66&&open(x,-8.04,.89)){
        glyph(x,-8.04,span(1.9,3.68));
        props.push([x,-8.04,.89]);
      }
    }
    for(const [x,z] of posts)if(open(x,z,.96)&&islands.every(([a,b,r])=>Math.hypot(x-a,z-b)>r+1.12)){
      glyph(x,z,1.58);props.push([x,z,.91]);
    }
    for(const k of [-1,1]){
      glyph(.65+k*2.24,-7.92,2.24);
      props.push([.65+k*2.24,-7.92,.89]);
    }
    addParticles(120,'spark');
  }else if(index===9){
    const x=.65,y=1.89,z=-8.24;
    // An eclipse rising behind the cliff. The rim is always behind the disk.
    g.pillar(point(x,y,z),point(x,y,z+.13),1.71,1.71,0x060318,48,1);
    ring(g,x,y,z+.125,1.74,.087,0xff4a94,1,0,72);
    ring(g,x,y,z+.125,1.9,.031,0xffb6a4,1,0,72);
    for(let j=0;j<2;j++){
      rotor(x,y,z,b=>{
        for(let k=0;k<43;k++){
          const a=rng()*TAU,r=span(1.96,2.87),length=rng()*.14,c=k%3?0x994ecb:0xe8759b;
          b.beam(point(r*cos(a),r*sin(a),0),point(r*cos(a+length),r*sin(a+length),0),.042,.049,c,.82);
        }
      },(o,t)=>o.rotation.z=t*(j?.18:-.16));
    }
    for(let k=0;k<39*mapScale;k++){
      const X=mapX(span(-17,17)),Z=span(-9.22,-8.31);
      if(Math.abs(X-.65)<2.95)continue;
      g.pillar(point(X,0,Z),point(X+span(-.43,.43),span(1.,3.81),Z),.5,.09,0x6a3075,5,.17);
    }
    animations.push((t,fx)=>{
      for(let k=0;k<16;k++){
        const a=k*TAU/16+t*.26;
        fx.glow.add(x+cos(a)*1.8,y+sin(a)*1.8,z+.32,2.,2.,0xe41266,.34+.042*cos(2*t+k));
      }
    });
    addParticles(278,'star');
  }

  return {
    update(t,fx){for(const update of animations)update(t,fx);},
    dispose(){
      for(const obj of rotors){
        obj.geometry.dispose();
        if(obj.isPoints)obj.material.dispose();
      }
      movingMaterial?.dispose();
    }
  };
}
