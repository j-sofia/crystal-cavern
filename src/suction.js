import * as T from 'three';
import {TAU,sin,cos,clamp} from './graphics.js';

// Extra angular room on each side for gems already travelling to the nozzle.
const retentionMargin=14*Math.PI/180;

// Reproject the tool lip into the world camera. The central stream meets the
// reticle at arm's reach, instead of following a line parallel to the lens.
export function setCone(c,x,z,yaw,range,degrees,active,boosted,pitch=0,eye=1.82,camera,nozzle){
  if(!c.origin){
    c.origin=new T.Vector3();
    c.axis=new T.Vector3();
    c.right=new T.Vector3();
    c.up=new T.Vector3();
  }
  c.x=x;c.z=z;c.dx=sin(yaw);c.dz=cos(yaw);
  c.pitch=pitch;c.eye=eye;c.yaw=yaw;
  c.active=active;c.boosted=boosted;
  c.range=range*(boosted?1.28:1);
  c.half=(degrees+(boosted?16:0))*Math.PI/360;
  c.slope=Math.tan(c.half);
  c.holdSlope=Math.tan(c.half+retentionMargin);
  c.aperture=0;
  const {origin,axis,right,up}=c;
  origin.set(x,eye,z);
  axis.set(c.dx*cos(pitch),sin(pitch),c.dz*cos(pitch));
  right.set(-c.dz,0,c.dx);
  if(camera&&nozzle){
    const f=Math.tan(camera.fov*Math.PI/360);
    // A wide lens pushes the sides outward. Keep the tool within arm's
    // length on ultrawide screens while preserving its projected location.
    const u=(2*nozzle.x-1)*camera.aspect*f,v=(1-2*nozzle.y)*f;
    const depth=Math.min(.72,.51/Math.hypot(u,v));
    origin.set(u,v,-1).multiplyScalar(depth).applyQuaternion(camera.quaternion).add(camera.position);
    axis.set(0,0,-3.25).applyQuaternion(camera.quaternion).add(camera.position).sub(origin).normalize();
    right.set(1,0,0).applyQuaternion(camera.quaternion);
    c.aperture=clamp((nozzle.radius||.13)*depth*f,.045,.124);
  }
  up.crossVectors(right,axis).normalize();
  right.crossVectors(axis,up);
  // Intersection of the flaring wall with the spherical reach limit.
  const k=1+c.slope*c.slope;
  c.depth=(Math.sqrt(k*c.range*c.range-c.aperture*c.aperture)-c.slope*c.aperture)/k;
  return c;
}

export function inCone(c,x,z,y=1.32,holding=false){
  if(!c.active)return false;
  const a=c.axis,dx=x-c.origin.x,dy=y-c.origin.y,dz=z-c.origin.z;
  const along=dx*a.x+dy*a.y+dz*a.z;
  const distance2=dx*dx+dy*dy+dz*dz;
  if(along<0||distance2>c.range*c.range)return false;
  const radius=c.aperture+along*(holding?c.holdSlope:c.slope);
  return distance2-along*along<=radius*radius;
}

// Translucent prism faces and moving cross sections share the physical
// inlet, axis, reach and divergence angle used to test individual gems.
export class SuctionBeam{
  constructor(scene){
    const pos=[],uv=[],segments=12;
    for(let i=0;i<segments;i++){
      for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
        const a=(i+u)*TAU/segments;
        pos.push(cos(a),sin(a),-v);uv.push(i+u,v);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    const material=new T.ShaderMaterial({
      uniforms:{t:{value:0},boost:{value:0},lip:{value:0},rim:{value:0}},
      transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
      vertexShader:`
        uniform float lip,rim;
        varying vec2 v;
        void main(){
          v=uv;
          vec3 p=vec3(position.xy*mix(lip,rim,v.y),position.z);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      fragmentShader:`
        varying vec2 v;
        uniform float t,boost;
        void main(){
          float radial=abs(fract(v.x+.5)-.5);
          float edge=1.-smoothstep(.001,.006+min(.018,fwidth(v.x)),radial);
          float pulse=fract(v.y*3.5+t*1.58);
          float thread=1.-smoothstep(.004,.022+min(.058,fwidth(pulse)),abs(pulse-.13));
          float band=1.-smoothstep(.0,.13,abs(pulse-.13));
          float vane=.5+.5*cos(floor(v.x)*2.094-t*1.82);
          float end=smoothstep(.987,.998,v.y);
          float halo=pow(1.-v.y,4.);
          float alpha=.025+.032*vane+.03*halo+.2*edge+.034*band+.12*thread+.29*end;
          vec3 col=mix(vec3(.11,.77,1.),vec3(.67,.26,1.),boost);
          col=mix(col,vec3(.68,1.,1.),.52*thread+.31*edge);
          gl_FragColor=vec4(col,alpha);
        }`
    });
    material.forceSinglePass=true;
    const mesh=this.mesh=new T.Mesh(g,material);
    mesh.matrixAutoUpdate=false;mesh.frustumCulled=false;mesh.visible=false;
    scene.add(mesh);
  }
  show(c,t,fx){
    const mesh=this.mesh;
    mesh.visible=c.active;
    if(!c.active)return;
    const {axis,origin,right,up,depth,slope,aperture}=c;
    mesh.matrix.makeBasis(right,up,axis).scale(this.scale.set(1,1,-depth)).setPosition(origin);
    mesh.matrixWorldNeedsUpdate=true;
    const u=mesh.material.uniforms;
    u.t.value=t;u.boost.value=Number(c.boosted);
    u.lip.value=aperture;u.rim.value=aperture+depth*slope;
    const color=c.boosted?0xe1a4ff:0x82f9ff;
    // A spiral of sparks travelling toward the throat gives a depth cue
    // when one side of the prism intersects a nearby rock or the ground.
    for(let i=0;i<58;i++){
      const p=1-(t*(.69+.28*(i%3))+i*.618034)%1;
      const along=depth*p,az=i*2.39996+t*2.5-2.1*p;
      const radius=(aperture+along*slope)*(.25+.65*((i*.413)%1));
      const a=radius*cos(az),b=radius*sin(az);
      const x=origin.x+axis.x*along+right.x*a+up.x*b;
      const y=origin.y+axis.y*along+right.y*a+up.y*b;
      const z=origin.z+axis.z*along+right.z*a+up.z*b;
      const s=.025+along*.016;
      fx.glow.add(x,y,z,s*3,s*3,color,.46);
      fx.star.add(x,y,z,s,s,color,.9);
    }
    fx.glow.add(origin.x,origin.y,origin.z,.58,.58,color,.78);
  }
  scale=new T.Vector3();
}
