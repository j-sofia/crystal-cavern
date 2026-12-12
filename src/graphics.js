import * as T from "three";

export const TAU=Math.PI*2, {sin,cos}=Math, clamp=(a,b=0,c=1)=>Math.max(b,Math.min(c,a));
export function random(seed=0) {
  return ()=> { seed=(Math.imul(1664525,seed)+1013904223)>>>0; return seed/4294967296; };
}
export function rgb(hex, intensity=1){
  if(Array.isArray(hex)) return hex.map(v=>v*intensity);
  return [hex>>16,(hex>>8)&255,hex&255].map(x=>x*intensity/255);
}
export function attr(geo,name,data,n=3){
  geo.setAttribute(name,new T.Float32BufferAttribute(data,n));return geo;
}
export function makeScene(canvas) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.setClearColor(0x070917);
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(27,1,.3,110);
  scene.add(new T.HemisphereLight(0xd7ebff,0x9887cc,1.7));
  const sunlight=new T.DirectionalLight(0xffe6c6,2.2);
  sunlight.position.set(-4,7,4);
  const rim=new T.DirectionalLight(0x85cfff,2);
  rim.position.set(3,4,-6);
  scene.add(rim,sunlight);
  let radius=28;
  function resize(){
    const aspect=innerWidth/innerHeight;
    const h=clamp(22/aspect,13.4,21);
    camera.aspect=aspect;
    camera.top=h/2; camera.right=h*aspect/2;
    radius=camera.top/Math.tan(camera.fov*Math.PI/360);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.65,Math.sqrt(3.7e6/(innerWidth*innerHeight))));
    renderer.setSize(innerWidth,innerHeight,false);
  }
  resize(); addEventListener('resize',resize);
  function follow(x,z,yaw=0,pitch=.728,zoom=1,step=0) {
    const distance=radius/zoom;
    const horiz=cos(pitch)*distance;
    camera.position.set(x+sin(yaw)*horiz,sin(pitch)*distance+.72+step,z+cos(yaw)*horiz);
    camera.lookAt(x,.72,z); camera.updateMatrixWorld();
  }
  follow(0,0);
  return {scene,renderer,camera,follow};
}

const textures={};
export function texture(type) {
  if(textures[type]) return textures[type];
  const c=document.createElement('canvas'); c.width=c.height=128;
  const ctx=c.getContext('2d');
  let g=ctx.createRadialGradient(64,64,0,64,64,64);
  const steps={
    glow:[1,.6,.31,.15,.07,.022,0],
    shadow:[1,.96,.81,.5,.24,.06,0],
    flare:[1,.22,.08,.03,0],
    ring:[0,0,0,0,0,0,0,0,0,.12,.28,.7,1,.25,0]
  }[type]||[1,.4,.15,0];
  steps.forEach((a,i)=>g.addColorStop(i/(steps.length-1),'rgba(255,255,255,'+a+')'));
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  if(type==='star'||type==='flare') {
    ctx.fillStyle='white';ctx.beginPath();ctx.moveTo(64,1);
    ctx.bezierCurveTo(70,58,69,57,115,64);
    ctx.bezierCurveTo(69,71,70,70,64,127);
    ctx.bezierCurveTo(58,70,59,71,13,64);
    ctx.bezierCurveTo(59,57,58,58,64,1);ctx.fill();
  }
  return textures[type]=new T.CanvasTexture(c);
}

// A single draw call per effect type, in screen-facing or ground-aligned space.
export class Billboards {
  constructor(scene, type, max, floor=false, order=1) {
    this.size=max; this.floor=floor;
    const shadow=type==='shadow';
    let g=new T.InstancedBufferGeometry();
    const base=new T.PlaneGeometry();
    g.index=base.index;g.setAttribute('position',base.attributes.position);g.setAttribute('uv',base.attributes.uv);
    for(const key of ['place','tint','dims']){
      g.setAttribute(key,new T.InstancedBufferAttribute(new Float32Array(max*3),3).setUsage(T.DynamicDrawUsage));
    }
    g.instanceCount=0;
    let m=new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:shadow?T.NormalBlending:T.AdditiveBlending,
      uniforms:{tex:{value:texture(type)}},
      vertexShader:`
      attribute vec3 place, tint, dims;
      varying vec2 vUv; varying vec4 color;
      void main(){
        vUv=uv; color=vec4(tint,dims.z);
        vec2 offset=position.xy*dims.xy;
        vec4 center=modelViewMatrix*vec4(place,1.);
        ${floor?'center+=modelViewMatrix*vec4(offset.x,0.,-offset.y,0.);':'center.xy+=offset;'}
        gl_Position=projectionMatrix*center;
      }`,
      fragmentShader:`uniform sampler2D tex; varying vec2 vUv; varying vec4 color;
      void main(){gl_FragColor=vec4(color.rgb,color.a*texture2D(tex,vUv).a);}`
    });
    const mesh=this.mesh=new T.Mesh(g,m);
    mesh.frustumCulled=false;mesh.renderOrder=order;
    this.geo=g;scene.add(mesh);
  }
  clear() {this.geo.instanceCount=0;}
  add(x,y,z,w,h,c=0xffffff,a=1){
    const g=this.geo,i=g.instanceCount;
    if(i>=this.size||a<.003) return;
    g.attributes.place.setXYZ(i,x,y,z);
    g.attributes.dims.setXYZ(i,w,h,a);
    if(typeof c==='number') g.attributes.tint.setXYZ(i,(c>>16)/255,((c>>8)&255)/255,(c&255)/255);
    else g.attributes.tint.setXYZ(i,c[0],c[1],c[2]);
    g.instanceCount++;
  }
  sync(){
    for(const a of ['place','tint','dims']) this.geo.attributes[a].needsUpdate=true;
  }
}
export function makeEffects(scene){
  const fx={
    shadow:new Billboards(scene,'shadow',1500,true,-5),
    pool:new Billboards(scene,'glow',300,true,-4),
    circle:new Billboards(scene,'ring',50,true,0),
    glow:new Billboards(scene,'glow',1500,false,2),
    star:new Billboards(scene,'star',350,false,3)
  };
  return fx;
}
