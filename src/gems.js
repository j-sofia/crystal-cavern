import * as T from 'three';
import {TAU,cos,sin,clamp,random,attr,rgb} from './graphics.js';
import {constrain,isInside,pits,isPit,ledges,mapX,mapZ,mapScale} from './terrain.js';
import {inCone,SuctionBeam} from './suction.js';

const max=7200;
const suctionRate=1.14;
const rnd=Math.random;
const between=(a,b)=>a+rnd()*(b-a);
function rebound(q,x,z){
  const dx=q.x-x,dz=q.z-z,length2=dx*dx+dz*dz;
  if(length2>1e-10){
    const bounce=Math.max(0,1.37*(dx*q.vx+dz*q.vz)/length2);
    q.vx-=dx*bounce;q.vz-=dz*bounce;
  }
  q.x=x;q.z=z;
}
function catchAtRim(q,index,radius){
  for(const [x,z,r] of pits[index]){
    const dx=q.x-x,dz=q.z-z,rim=r+radius+.1;
    if(dx*dx+dz*dz>=rim*rim)continue;
    // A shaft can meet an outer wall. Search either side of the nearest
    // point on the lip for a landing still inside the playable cavern.
    const normal=Math.atan2(dz,dx);
    for(let j=0;j<36;j++){
      const a=normal+Math.ceil(j/2)*(j%2?1:-1)*TAU/36;
      const u=x+cos(a)*rim,v=z+sin(a)*rim;
      if(isInside(index,u,v)&&!isPit(index,u,v,radius))return rebound(q,u,v);
    }
  }
}
function cutGem(){
  const pos=[],value=[];
  for(let i=0;i<5;i++){
    const point=(i,y,r)=>[sin(i*TAU/5)*r,y,cos(i*TAU/5)*r];
    const tri=(a,b,c,f)=>{pos.push(...a,...b,...c);value.push(f,f,f);};
    const a=point(i,0,.72),b=point(i+1,0,.72),c=point(i,.55,.47),d=point(i+1,.55,.47);
    tri(a,b,c,1.27);tri(c,b,d,i%2?1.1:1.55);tri(c,d,[0,.55,0],1.77);
    tri(b,a,[0,-.98,0],.54+(i%3)*.19);
  }
  const g=new T.InstancedBufferGeometry();
  attr(g,'position',pos);attr(g,'fac',value,1);
  for(const name of ['center','tone','motion']){
    g.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(max*3),3).setUsage(T.DynamicDrawUsage));
  }
  const m=new T.ShaderMaterial({
    side:T.DoubleSide,vertexShader:`
      attribute vec3 center,tone,motion;
      attribute float fac;
      varying vec3 col;
      void main(){
        vec3 v=position*motion.x;
        float a=motion.y,b=motion.z;
        v.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*v.yz;
        v.xz=mat2(cos(b),sin(b),-sin(b),cos(b))*v.xz;
        col=tone*fac+vec3(max(0.,fac-1.16)*1.16);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(center+v,1.);
      }`,
    fragmentShader:`varying vec3 col;void main(){ gl_FragColor=vec4(col,1.); }`
  });
  g.instanceCount=0;
  const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;
  return mesh;
}
export class GemField{
  constructor(scene,fx){
    this.index=0;this.ground=()=>0;
    this.lastInlet=new T.Vector3();
    this.fx=fx;this.items=[];this.rings=[]; this.air=[];
    this.mesh=cutGem();scene.add(this.mesh);this.beam=new SuctionBeam(scene);
    const rng=random(961);
    for(let i=0;i<365*mapScale;i++)this.air.push([mapX(rng()*46-23),rng()*3.8+.15,mapZ(rng()*31-8),rng()*30,rng()*.04+.016]);
  }
  clear(index=0,ground=()=>0){
    this.index=index;this.ground=ground;
    this.items.length=0;this.rings.length=0;this.mesh.geometry.instanceCount=0;
    this.beam.mesh.visible=false;
    for(const a of this.air){
      if(a[5]===undefined)a[5]=a[1];
      a[1]=a[5]+ground(a[0],a[2]);
    }
  }
  release(){
    this.beam.mesh.visible=false;
    for(const q of this.items)if(q.pull)this.drop(q);
  }
  drop(q){
    // Loose stones keep a little inertia when the motor stops. Any further
    // movement is ordinary gravity and bouncing until they re-enter the beam.
    q.pull=0;q.settled=false;
    q.vx*=.17;q.vz*=.17;q.vy=Math.min(1,q.vy*.18);
  }
  contain(q,dt){
    const index=this.index;
    if(!isInside(index,q.x,q.z))rebound(q,...constrain(index,q.x,q.z));
    // A held stream can carry loot across a shaft. Loose stones catch on
    // the rim, including anything released above the opening mid-jump.
    const radius=q.size*1.1;
    if(q.worth&&!q.pull&&isPit(index,q.x,q.z,radius+.1))catchAtRim(q,index,radius);
    // Test the vertical face from below. A stream can lift a gem over the
    // edge but simply moving toward the face mustn't snap it to the top.
    for(const [x,z,nx,nz,width] of ledges[index]){
      const d=(q.x-x)*nx+(q.z-z)*nz;
      if(d<=-radius||d>=0&&d>=(q.vx*nx+q.vz*nz)*dt)continue;
      if(Math.abs((q.x-x)*nz-(q.z-z)*nx)>width+radius)continue;
      const u=q.x-d*nx,v=q.z-d*nz;
      const top=this.ground(u+.01*nx,v+.01*nz);
      if(q.y<top+radius&&top-this.ground(u-.01*nx,v-.01*nz)>.04){
        rebound(q,u-radius*nx,v-radius*nz);
      }
    }
    const floor=this.ground(q.x,q.z)+radius;
    if(q.y<floor){
      q.y=floor;
      if(!q.pull){
        q.vy=Math.abs(q.vy)*.35;q.vx*=.55;q.vz*=.55;
        if(q.vy<1.31)q.settled=true;
      }
    }
  }
  burst(x,z,y,color,amount=12,power=1) {
    for(let i=0;i<amount;i++){
      const a=rnd()*TAU, speed=between(1.5,6.1)*power;
      this.items.push({x,z,y,vx:cos(a)*speed,vz:sin(a)*speed,vy:between(1.3,7)*power,age:0,
        life:between(.32,.65),spin:a,tone:rgb(i%2?color:0xffffff),size:between(.04,.135),worth:0});
    }
  }
  ring(x,z,color,r=5){
    this.rings.push({x,z,y:this.ground(x,z),color,r,t:0});
  }
  scatter(node){
    const {x,z,s,color,count,worth}=node;
    this.ring(x,z,color[1],7);
    for(let i=0;i<count;i++){
      const a=rnd()*TAU, speed=between(.82,4.33),d=rnd()*.79;
      this.items.push({x:x+cos(a)*d,y:(node.y||0)+between(.56,3.24)*s,z:z+sin(a)*d,vx:cos(a)*speed,
        vz:sin(a)*speed,vy:between(.4,6.6),age:0,spin:a,delay:between(.84,1.61),
        tone:rgb(i%7===0?color[2]:color[1],between(.8,1.28)),size:between(.066,.147),worth,
        pull:0,settled:false});
    }
    if(this.items.length>max)this.items.splice(0,this.items.length-max);
  }
  update(t,dt,hero,cone,free,grab,camera){
    const fx=this.fx,g=this.mesh.geometry,a=g.attributes;
    for(const [x,y,z,u,r] of this.air){
      const p=.5+.5*sin(u+t*1.8);
      fx.glow.add(x+.5*sin(t*.53+u),y+.58*sin(t*.77+u),z,.21,.21,0x80bcff,p*.41);
      fx.star.add(x+.5*sin(t*.53+u),y+.58*sin(t*.77+u),z,r*1.6,r*1.6,0xc7eeff,p);
    }
    for(let i=this.rings.length-1;i>=0;i--){
      const ring=this.rings[i];ring.t+=dt*1.88;
      const p=clamp(ring.t),d=ring.r*(1-(1-p)**3);
      fx.circle.add(ring.x,ring.y+.045,ring.z,d,d,ring.color,.62*(1-p));
      fx.glow.add(ring.x,ring.y+1.45,ring.z+.45,d+2,d+2,ring.color,(1-p)**3);
      if(p>=1)this.rings.splice(i,1);
    }
    this.beam.show(cone,t,fx);
    const last=this.lastInlet;
    const {origin=last,axis}=cone;
    const mx=origin.x-last.x,my=origin.y-last.y,mz=origin.z-last.z;
    const moving=dt>0&&mx*mx+my*my+mz*mz>1e-10;
    let len=0;
    for(const q of this.items){
      q.age+=dt;
      if(q.age>q.life||(q.worth&&q.age>105))continue;
      const ready=q.worth&&free>0&&cone.active&&q.age>.18+.12*(q.delay||1);
      // Loose gems must enter the visible beam. Only a gem in flight gets
      // the wider margin, including when the inlet moves toward it mid-step.
      const holding=q.pull>0;
      const carry=ready&&holding&&moving&&
        (q.x-last.x)*mx+(q.y-last.y)*my+(q.z-last.z)*mz>0&&
        (q.x-origin.x)**2+(q.y-origin.y)**2+(q.z-origin.z)**2<=cone.range**2&&
        inCone(cone,q.x+mx,q.z+mz,q.y+my,true);
      if(ready&&(carry||inCone(cone,q.x,q.z,q.y,holding))){
        const source=carry?last:origin;
        const x=source.x-q.x,y=source.y-q.y,z=source.z-q.z;
        const d=Math.hypot(x,y,z);
        q.pull=clamp((q.pull||0)+dt*suctionRate*(1.74-.39*(q.delay||1)));
        const speed=suctionRate*(2.2+q.pull*(6.8+11.8*q.pull));
        // Split the inlet's step along and across the stream. Forward
        // motion closes the gap, even if a dash crosses it in one frame.
        const closing=carry?-(x*mx+y*my+z*mz)/d:0;
        if(d-closing-speed*dt<=Math.max(.052,cone.aperture*.96)){
          grab(q.worth);free--;continue;
        }
        // Draw the spiral inward so gems at the edge stay in the stream
        // through the small changes in arm position during a hop.
        const scale=speed/d,spiral=clamp(d*.74),twist=.25*spiral,center=.65*spiral;
        const along=axis.x*x+axis.y*y+axis.z*z;
        q.vx=scale*(x+center*(x-axis.x*along)+(axis.y*z-axis.z*y)*twist);
        q.vy=scale*(y+center*(y-axis.y*along)+(axis.z*x-axis.x*z)*twist);
        q.vz=scale*(z+center*(z-axis.z*along)+(axis.x*y-axis.y*x)*twist);
        if(carry){
          const k=closing/d;
          q.vx+=(mx+x*k)/dt;
          q.vy+=(my+y*k)/dt;
          q.vz+=(mz+z*k)/dt;
        }
        q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;
        this.contain(q,dt);
        q.spin+=dt*(8+q.pull*11);
        if(len%3===0)fx.glow.add(q.x,q.y+.03,q.z+.13,.42,.42,q.tone,.35);
      }else{
        if(q.pull)this.drop(q);
        if(!q.settled){
          q.x+=q.vx*dt;q.z+=q.vz*dt;q.y+=q.vy*dt-8.8*dt*dt;q.vy-=17.6*dt;
          this.contain(q,dt);
          q.spin+=dt*7;
        }else if(q.worth){
          q.spin+=dt*.67;
          if((len%7===0)&&sin(q.spin*4)>.82)fx.star.add(q.x,q.y+.095,q.z,.23,.27,q.tone,.87);
        }
        if(len%2===0)fx.shadow.add(q.x,this.ground(q.x,q.z)+.034,q.z,q.size*3,q.size*2.5,0x00051d,.58);
      }
      const near=camera?clamp((Math.hypot(hero.x-q.x,hero.z-q.z,q.y-camera.position.y)-.36)*1.4):1;
      const throat=q.pull?clamp(Math.hypot(origin.x-q.x,origin.y-q.y,origin.z-q.z)*1.82):1;
      const size=near*q.size*(q.worth?1.1*throat:clamp((q.life-q.age)*4));
      a.center.setXYZ(len,q.x,q.y,q.z);
      a.motion.setXYZ(len,size,q.spin,q.spin*1.28);
      a.tone.setXYZ(len,...q.tone);
      this.items[len++]=q;
      if(len>=max)break;
    }
    last.copy(origin);
    this.items.length=len;
    if((g.instanceCount=len)>0)for(const key of ['center','tone','motion']){
      a[key].clearUpdateRanges();a[key].addUpdateRange(0,len*3);a[key].needsUpdate=true;
    }
  }
}
