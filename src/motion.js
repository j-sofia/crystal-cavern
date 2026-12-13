import * as T from 'three';
import {sin,cos,clamp,rgb} from './graphics.js';

export const EYE=1.82;
export const pickReach=level=>(49+level)/10;
export const eyeHeight=h=>EYE+(h.floor||0)+(h.height||0)-.76*(h.low||0);
export const signed=a=>Math.atan2(sin(a),cos(a));
export const bearing=(h,n)=>Math.atan2(n.x-h.x,n.z-h.z);

// The same heading drives sight, movement, the minimap and the suction cone.
// Positive yaw turns toward +X from +Z, so the screen-right axis is (-cos, sin).
export function direction(yaw,right,forward){
  return [sin(yaw)*forward-cos(yaw)*right,cos(yaw)*forward+sin(yaw)*right];
}

export class FirstPerson{
  constructor(lens){
    this.lens=lens;
    this.reset();
  }
  reset(){
    this.turn=this.tilt=this.stride=this.dash=this.rush=this.lean=0;
  }
  look(h,turn,tilt){
    h.yaw=signed(h.yaw+turn);
    h.pitch=clamp(h.pitch+tilt,-1.47,1.47);
    this.turn+=turn;this.tilt+=tilt;
  }
  face(h,n){
    h.yaw=bearing(h,n);
    const y=n.kind==='clam'?1.1:n.kind==='crate'?1.35:n.kind?1.61:1.72*n.s;
    h.pitch=Math.atan2(y+(n.y||0)-eyeHeight(h),Math.hypot(h.x-n.x,h.z-n.z));
    this.turn=this.tilt=0;
  }
  update(dt,h,shake,save){
    const cam=this.lens;
    const k=save.steady?0:1;
    this.stride+=dt*12.5*h.walk;
    const side=(h.vz||0)*sin(h.yaw)-(h.vx||0)*cos(h.yaw);
    const speed=clamp(((h.speed||0)-(h.run||0))/6.65);
    this.rush+=(speed-this.rush)*(1-Math.exp(-dt*8));
    this.lean+=(clamp(side/8,-1,1)-this.lean)*(1-Math.exp(-dt*11));
    this.dash+=((h.dash>0?1:0)-this.dash)*(1-Math.exp(-dt*(h.dash>0?18:7)));
    const bob=.024*sin(this.stride)*h.walk;
    const hit=k*shake,low=h.low||0,land=h.land||0;
    const dip=.15*(land-land**4);
    cam.position.set(h.x,eyeHeight(h)+k*(bob-dip)+hit*.19,h.z);
    const roll=.003*sin(this.stride*.5)*h.walk-.013*this.lean-.029*low;
    cam.rotation.set(h.pitch+hit*.093,h.yaw+Math.PI,k*roll,'YXZ');
    const fov=save.fov+k*(5.1*this.rush+3.9*this.dash+1.7*low);
    if(Math.abs(cam.fov-fov)>.005){cam.fov=fov;cam.updateProjectionMatrix();}
    cam.updateMatrixWorld();
  }
}

// Test the actual facets under the reticle. A small central volume fills gaps
// in hollow relics and between adjoining prisms, especially at arm's length.
export class Aim{
  constructor(){
    this.ray=new T.Raycaster();
    this.center=new T.Vector2();
    this.point=new T.Vector3();
    this.hits=[];
  }
  cast(cam,hero,nodes,obstacles,camp,ground=()=>0,pit,pickLevel=0){
    const {ray,hits}=this;
    ray.setFromCamera(this.center,cam);
    const dx=sin(hero.yaw),dz=cos(hero.yaw);
    const facing=(x,z)=>(x-hero.x)*dx+(z-hero.z)*dz;
    const side=(x,z)=>Math.abs((x-hero.x)*dz-(z-hero.z)*dx);
    const flat=cos(hero.pitch);
    let limit=13,n=null;
    const block=(x,z,r,h)=>{
      const d=facing(x,z),b=side(x,z);
      if(d>0 && b<r && cam.position.y+d*Math.tan(hero.pitch)<h)limit=Math.min(limit,d-Math.sqrt(r*r-b*b));
    };
    for(const [x,z,r] of obstacles)block(x,z,r*.65,ground(x,z)+(r>1.5?2.1:1.59));
    block(camp.x,camp.z,1.85,3.9);
    for(const node of nodes){
      if(!node.hp||node.growth<.9)continue;
      const d=facing(node.x,node.z),b=side(node.x,node.z);
      if(d<0||d>limit+2.2||b>2.15*node.s)continue;
      node.mesh.updateWorldMatrix(true,true);
      hits.length=0;
      ray.far=limit/flat;
      node.mesh.traverseVisible(m=>{if(m.isMesh&&!m.userData.decoration)m.raycast(ray,hits);});
      for(const hit of hits){
        const depth=hit.distance*flat;
        if(depth>=limit)continue;
        n=node;limit=depth;
      }
      if(n===node||d>limit||b>(node.kind?.86:.66)*node.s)continue;
      const y=cam.position.y-(node.y||0)+Math.max(.1,d-.72)*Math.tan(hero.pitch);
      if(y>.02&&y<(node.kind?2.14:2.92*node.s)){
        n=node;limit=d-.72;
      }
    }
    // An ore behind a hill or under a cliff lip can be within pick reach.
    // Trace to the actual impact, leaving open air over mineshafts.
    if(n){
      const slope=Math.tan(hero.pitch);
      for(let s=.08;s<limit;s+=.14){
        const x=hero.x+dx*s,z=hero.z+dz*s;
        if(ground(x,z)>cam.position.y+s*slope&&!pit?.(x,z)){n=null;break;}
      }
    }
    this.node=n;
    this.distance=n?Math.hypot(n.x-hero.x,n.z-hero.z):Infinity;
    this.reach=pickReach(pickLevel);
    this.inRange=this.distance<=this.reach;
    if(n)ray.ray.at(Math.max(.32,limit/flat-.06),this.point);
    return n;
  }
}

// Relic puzzle arcs follow the slope of the ground. Only their shader angle
// changes while a clockwork dial is turning.
export class Sector{
  constructor(scene){
    const plane=new T.PlaneGeometry(2,2,32,32);plane.rotateX(-Math.PI/2);
    const mat=new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      uniforms:{halfArc:{value:0},clock:{value:0},tint:{value:[1,1,1]},angle:{value:0}},
      vertexShader:`varying vec2 p;
        void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 p;
        uniform float halfArc,clock,angle;
        uniform vec3 tint;
        void main(){
          float r=length(p),a=acos(clamp(dot(normalize(p),vec2(sin(angle),cos(angle))),-1.,1.));
          if(r>1.||a>halfArc||r<.68)discard;
          float sides=1.-smoothstep(.0008,.007,(halfArc-a)*r);
          float rim=smoothstep(.988,1.,r);
          float l=.19+.69*max(max(sides,rim),1.-smoothstep(.68,.72,r));
          l+=.61*(1.-smoothstep(.01,.034,abs(r-.8-.12*cos(a*2.+clock*4.))));
          gl_FragColor=vec4(tint,l);
        }`
    });
    this.mesh=new T.Mesh(plane,mat);
    this.mesh.visible=false;
    scene.add(this.mesh);
  }
  place(n,r,ground){
    const mesh=this.mesh,geo=mesh.geometry;
    this.node=n;
    mesh.visible=false;
    mesh.position.set(n.x,.077,n.z);mesh.scale.set(r,1,r);
    const p=geo.attributes.position;
    for(let i=0;i<p.count;i++)p.setY(i,ground(n.x+r*p.getX(i),n.z+r*p.getZ(i)));
    p.needsUpdate=true;geo.computeBoundingSphere();
  }
  update(t){
    const {mesh,node}=this,q=node.puzzle;
    // Three.js skips a mesh only when visible is strictly false.
    mesh.visible=node.hp>0&&node.growth>.9&&q.arc>0;
    if(!mesh.visible)return;
    const u=mesh.material.uniforms;
    u.angle.value=q.angle;u.halfArc.value=q.arc;u.clock.value=t;
    u.tint.value=rgb(q.ready?0x62ffad:0xffbd50);
  }
}

// Narrow streaks at the edges of the lens follow the projected velocity.
// Lateral movement drifts the flecks sideways, backpedalling pulls them in.
export class SpeedLines{
  constructor(scene){
    const plane=new T.PlaneGeometry();
    const geo=new T.InstancedBufferGeometry();
    geo.setIndex(plane.index);geo.setAttribute('position',plane.attributes.position);
    geo.instanceCount=52;
    this.uniforms={velocity:{value:new T.Vector3()},phase:{value:0},power:{value:0}};
    const mat=new T.ShaderMaterial({
      uniforms:this.uniforms,transparent:true,blending:T.AdditiveBlending,
      depthTest:false,depthWrite:false,
      vertexShader:`
        uniform vec3 velocity;
        uniform float phase,power;
        varying vec2 p;
        varying float glow;
        void main(){
          float id=float(gl_InstanceID);
          vec3 seed=fract(vec3(id+.5)*vec3(.618034,.317837,.1415926));
          vec2 edge=vec2(.79+.24*seed.z,2.*seed.x-1.);
          if(mod(id,2.)<1.)edge.x*=-1.;
          if(mod(id,4.)>=2.)edge=edge.yx;
          vec2 scale=vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
          vec2 flow=-velocity.z*edge-velocity.xy*scale;
          vec2 aspect=vec2(scale.y/scale.x,1.);
          float speed=length(flow*aspect);
          vec2 axis=flow*aspect/max(.001,speed);
          float t=fract(seed.y+phase*(1.7+.6*seed.z));
          p=position.xy*2.;
          float len=(.042+.105*seed.x)*(.28+.72*power)*min(1.3,speed);
          vec2 stroke=axis*(len*p.x+(t-.5)*.55);
          stroke+=vec2(-axis.y,axis.x)*p.y*.0042;
          vec2 screen=edge+stroke/aspect;
          glow=power*.44*sin(t*3.14159)*smoothstep(.57,.93,max(abs(screen.x),abs(screen.y)));
          gl_Position=vec4(screen,0.,1.);
        }`,
      fragmentShader:`
        varying vec2 p;
        varying float glow;
        void main(){
          float a=1.-abs(p.y);
          gl_FragColor=vec4(.47,.91,1.,glow*a*a*(1.-abs(p.x)));
        }`
    });
    const mesh=this.mesh=new T.Mesh(geo,mat);
    mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=4;
    scene.add(mesh);
  }
  update(dt,hero,camera,rig,steady){
    const {velocity,phase,power}=this.uniforms;
    const amount=Math.max(rig.dash,rig.rush)*clamp((hero.speed-hero.run)/2);
    this.mesh.visible=!steady&&amount>.08;
    if(!this.mesh.visible)return;
    power.value=amount;
    phase.value+=dt*(.56+.78*amount);
    velocity.value.set(hero.vx,hero.vy*.48,hero.vz).transformDirection(camera.matrixWorldInverse);
  }
}
