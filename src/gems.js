import * as T from 'three';
import {TAU,cos,sin,clamp,random,attr,rgb} from './graphics.js';
import {bounds} from './world.js';
import {inCone} from './challenges.js';
import {Sector} from './motion.js';

const max=7200;
const rnd=Math.random;
const between=(a,b)=>a+rnd()*(b-a);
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
    this.fx=fx;this.items=[];this.rings=[]; this.air=[];
    this.mesh=cutGem();scene.add(this.mesh);this.beam=new Sector(scene,false);
    const rng=random(961);
    for(let i=0;i<365;i++)this.air.push([rng()*42-21,rng()*3.8+.15,rng()*28-10,rng()*30,rng()*.04+.016]);
  }
  clear(){this.items.length=0;this.rings.length=0;this.mesh.geometry.instanceCount=0;}
  burst(x,z,y,color,amount=12,power=1) {
    for(let i=0;i<amount;i++){
      const a=rnd()*TAU, speed=between(1.5,6.1)*power;
      this.items.push({x,z,y,vx:cos(a)*speed,vz:sin(a)*speed,vy:between(1.3,7)*power,age:0,
        life:between(.32,.65),spin:a,tone:rgb(i%2?color:0xffffff),size:between(.04,.135),worth:0});
    }
  }
  ring(x,z,color,r=5){
    this.rings.push({x,z,color,r,t:0});
  }
  scatter(node){
    const {x,z,s,color,count,worth}=node;
    this.ring(x,z,color[1],7);
    for(let i=0;i<count;i++){
      const a=rnd()*TAU, speed=between(.82,4.33),d=rnd()*.79;
      this.items.push({x:x+cos(a)*d,y:between(.56,3.24)*s,z:z+sin(a)*d,vx:cos(a)*speed,
        vz:sin(a)*speed,vy:between(.4,6.6),age:0,spin:a,delay:between(.84,1.61),
        tone:rgb(i%7===0?color[2]:color[1],between(.8,1.28)),size:between(.066,.147),worth,
        pull:0,settled:false});
    }
    if(this.items.length>max)this.items.splice(0,this.items.length-max);
  }
  update(t,dt,hero,cone,free,grab){
    const fx=this.fx,g=this.mesh.geometry,a=g.attributes;
    for(const [x,y,z,u,r] of this.air){
      const p=.5+.5*sin(u+t*1.8);
      fx.glow.add(x+.5*sin(t*.53+u),y+.58*sin(t*.77+u),z,.21,.21,0x80bcff,p*.41);
      fx.star.add(x+.5*sin(t*.53+u),y+.58*sin(t*.77+u),z,r*1.6,r*1.6,0xc7eeff,p);
    }
    for(let i=this.rings.length-1;i>=0;i--){
      const ring=this.rings[i];ring.t+=dt*1.88;
      const p=clamp(ring.t),d=ring.r*(1-(1-p)**3);
      fx.circle.add(ring.x,.045,ring.z,d,d,ring.color,.62*(1-p));
      fx.glow.add(ring.x,1.45,ring.z+.45,d+2,d+2,ring.color,(1-p)**3);
      if(p>=1)this.rings.splice(i,1);
    }
    const {active,range,half,yaw,dx,dz}=cone;
    this.beam.show(active,hero.x,hero.z,yaw,half,range,t,cone.boosted?0xe0a0ff:0x58eeff);
    const targetX=hero.x+.81*dx-.52*dz,targetZ=hero.z+.81*dz+.52*dx;
    let len=0;
    for(const item of this.items){
      const q=item;
      q.age+=dt;
      if(q.age>q.life || (q.worth&&q.age>105))continue;
      const d=Math.hypot(hero.x-q.x,hero.z-q.z);
      if(q.worth&&free>0&&(q.pull>0||(q.age>.39+.18*(q.delay-.84)&&inCone(cone,q.x,q.z)))){
        if(!q.pull){
          q.sx=q.x;q.sy=q.y;q.sz=q.z;
          q.speed=1/(.21+Math.min(d,12)*.045+rnd()*.13);
          q.swirl=between(-1,1);
        }
        q.pull=clamp(q.pull+dt*q.speed);
        const p=q.pull**1.52, wave=sin(p*Math.PI),twist=wave*q.swirl;
        q.x=q.sx+(targetX-q.sx)*p+twist*(targetZ-q.sz)*.24;
        q.z=q.sz+(targetZ-q.sz)*p-twist*(targetX-q.sx)*.24;
        q.y=q.sy*(1-p)+p*.66+wave*(.68+.44*q.swirl);
        q.spin+=dt*16;
        if(q.pull>=1||Math.hypot(q.x-targetX,q.z-targetZ)<.26&&p>.64){
          grab(q.worth);free--;continue;
        }
        if(len%3===0)fx.glow.add(q.x,q.y+.03,q.z+.13,.52,.52,q.tone,.41);
      }else{
        if(q.pull){q.pull=0;q.settled=false;q.vy=1.65;q.vx=cos(q.spin)*1.8;q.vz=sin(q.spin)*1.8;}
        if(!q.settled){
          q.x+=q.vx*dt;q.z+=q.vz*dt;q.y+=q.vy*dt-8.8*dt*dt;q.vy-=17.6*dt;
          if(Math.abs(q.x)>bounds.x){q.x=clamp(q.x,-bounds.x,bounds.x);q.vx*=-.4;}
          if(q.z>bounds.zMax||q.z<bounds.zMin){q.z=clamp(q.z,bounds.zMin,bounds.zMax);q.vz*=-.4;}
          if(q.y<q.size*.67){
            q.y=q.size*.67;q.vy*=-.35;q.vx*=.55;q.vz*=.55;
            if(q.vy<1.31)q.settled=true;
          }
          q.spin+=dt*7;
        }else if(q.worth){
          q.spin+=dt*.67;
          if((len%7===0)&&sin(q.spin*4)>.82)fx.star.add(q.x,q.y+.095,q.z,.23,.27,q.tone,.87);
        }
        if(len%2===0)fx.shadow.add(q.x,.034,q.z,q.size*3,q.size*2.5,0x00051d,.58);
      }
      const size=q.size*(q.worth?1.1-.33*q.pull:clamp((q.life-q.age)*4));
      a.center.setXYZ(len,q.x,q.y,q.z);
      a.motion.setXYZ(len,size,q.spin,q.spin*1.28);
      a.tone.setXYZ(len,...q.tone);
      this.items[len++]=q;
      if(len>=max)break;
    }
    this.items.length=len;
    if((g.instanceCount=len)>0)for(const key of ['center','tone','motion']){
      a[key].clearUpdateRanges();a[key].addUpdateRange(0,len*3);a[key].needsUpdate=true;
    }
    if(active){
      const color=cone.boosted?0xeaa0ff:0x61faff;
      for(let i=0;i<70;i++){
        const p=(t*1.34+i*.137)%1,angle=yaw+sin(i*8.27)*half*.97,r=(1-p)*range;
        const x=hero.x+sin(angle)*r-.47*dz*p,z=hero.z+cos(angle)*r+.47*dx*p;
        const y=.14+p*(.54+.18*sin(i));
        fx.glow.add(x,y,z,.27,.27,color,.63);
        fx.star.add(x,y,z,.082,.086,0xddffff,.95);
      }
      fx.glow.add(targetX,.76,targetZ,1.26,1.45,color,.64);
    }
  }
}
