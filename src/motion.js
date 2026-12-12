import * as T from 'three';
import {sin,cos,clamp,rgb} from './graphics.js';

// An inertial camera with a velocity lead, separate dash response, and a small
// amount of footfall motion. Input is converted back into camera-relative axes.
export class FollowCamera{
  constructor(scene,bounds){
    this.bounds=bounds;
    this.lens=scene.camera;this.render=scene.follow;
    this.zoom=1;this.snap(0,0);
  }
  snap(x,z){
    this.x=this.lastX=x;this.z=this.lastZ=z;
    this.vx=this.vz=this.leadX=this.leadZ=this.orbit=this.speed=this.stride=this.bob=this.dash=0;
    this.scale=this.zoom;
    this.render(x,z,0,.728,this.scale);
  }
  flat(x,z){
    return [x*cos(this.orbit)+z*sin(this.orbit),z*cos(this.orbit)-x*sin(this.orbit)];
  }
  update(dt,h,shake,steady){
    const b=this.bounds, cam=this.lens;
    const mix=(x,y,k)=>x+(y-x)*(1-Math.exp(-dt*k));
    const dx=clamp((h.x-this.lastX)/dt,-8,8),dz=clamp((h.z-this.lastZ)/dt,-8,8);
    this.lastX=h.x;this.lastZ=h.z;
    this.vx=mix(this.vx,dx,5.1);this.vz=mix(this.vz,dz,5.1);
    const k=steady?0:1;
    this.speed=mix(this.speed,clamp(Math.hypot(dx,dz)/5)*k,4);
    this.dash=mix(this.dash,h.dash>0?k:0,h.dash>0?14:4.2);
    this.stride+=dt*12.5*h.walk;
    this.bob=this.speed*.028*sin(this.stride);
    this.orbit=mix(this.orbit,k*(-.039*this.vx+.006*sin(this.stride)*this.speed),3.2);
    const pitch=.728+this.speed*.059+.017*this.vz*k;
    this.scale=mix(this.scale,this.zoom/(1+.082*this.speed+.064*this.dash),4.85);
    this.leadX=mix(this.leadX,this.vx*.32*k,4.9);
    this.leadZ=mix(this.leadZ,this.vz*.34*k,4.9);
    this.x=mix(this.x,h.x+this.leadX,8.8);this.z=mix(this.z,h.z+this.leadZ,8.8);
    const marginX=Math.min(cam.right*.52/this.scale,14),marginZ=cam.top*.57/this.scale;
    const clip=(v,lo,hi,p,r)=>clamp(clamp(v,lo,hi),p-r,p+r);
    const x=clip(this.x,-b.x+marginX,b.x-marginX,h.x,cam.right*.55/this.scale);
    const z=clip(this.z,b.zMin+marginZ,b.zMax-marginZ,h.z,cam.top*.63/this.scale);
    this.render(x+(Math.random()-.5)*shake*k,z+(Math.random()-.5)*shake*k,
      this.orbit,pitch,this.scale,this.bob);
  }
}

// Both the suction field and the weak-spot indicators use the same world-space
// angular convention as the gameplay tests. The animated contours flow inward.
export class Sector{
  constructor(scene,marker){
    const plane=new T.PlaneGeometry(2,2);plane.rotateX(-Math.PI/2);
    const mat=new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      uniforms:{halfArc:{value:0},clock:{value:0},tint:{value:[1,1,1]},mark:{value:marker?1:0}},
      vertexShader:`varying vec2 p;
        void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 p;
        uniform float halfArc,clock,mark;
        uniform vec3 tint;
        void main(){
          float r=length(p),a=abs(atan(p.x,p.y));
          if(r>1.||a>halfArc)discard;
          float sides=1.-smoothstep(.0008,.007,(halfArc-a)*r);
          float rim=smoothstep(.988,1.,r);
          float l;
          if(mark>.5){
            if(r<.68)discard;
            l=.19+.69*max(max(sides,rim),1.-smoothstep(.68,.72,r));
            l+=.61*(1.-smoothstep(.01,.034,abs(r-.8-.12*cos(a*2.+clock*4.))));
          }else{
            float flow=fract(r*4.+clock*1.62);
            float line=.19*smoothstep(.82,.994,flow);
            l=(.072+.083*(1.-r)+line+.52*max(rim,sides))*smoothstep(.005,.16,r);
          }
          gl_FragColor=vec4(tint,l);
        }`
    });
    this.mesh=new T.Mesh(plane,mat);
    this.mesh.renderOrder=0;this.mesh.visible=false;
    scene.add(this.mesh);
  }
  show(on,x,z,yaw,half,radius,t,color){
    const mesh=this.mesh;
    mesh.visible=on;if(!on)return;
    mesh.position.set(x,.072,z);mesh.rotation.y=yaw;mesh.scale.setScalar(radius);
    const u=mesh.material.uniforms;
    u.halfArc.value=half;u.clock.value=t;u.tint.value=rgb(color);
  }
}
