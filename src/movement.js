import {sin,cos,clamp} from './graphics.js';
import {direction} from './motion.js';

export const RUN=5.17, DASH_TIME=.19, JUMP_SPEED=8.25, FALL_DEPTH=5;
const GRAVITY=30, DASH_SPEED=22, SLIDE_TIME=.69, GRACE=.095;
const BRAKE_DOT=-.78;

export function resetMotion(h){
  Object.assign(h,{vx:0,vz:0,vy:0,height:0,floor:0,coyote:0,fallen:false,speed:0,run:RUN,air:false,
    jumpQueue:0,slideQueue:0,slide:0,slideCD:0,hops:0,grace:0,low:0,land:0,
    dash:0,cd:0,walk:0,step:0,shaft:null,wallTime:0,wallDistance:Infinity,
    wallX:0,wallZ:0,kickX:0,kickZ:0,kickLock:0,rebounding:false});
}

export function queueJump(h){h.jumpQueue=.16;}
export function queueSlide(h){
  // A tap anywhere in the arc can set up a landing, even during an air dash.
  h.slideQueue=h.air ? 1 : .24;
}

export function startDash(h,dx,dz,cooldown){
  if(h.cd>0)return false;
  const len=Math.hypot(dx,dz);
  if(!len)return false;
  h.vx=DASH_SPEED*dx/len;h.vz=DASH_SPEED*dz/len;
  h.dash=DASH_TIME;h.cd=cooldown;h.slide=0;
  return true;
}

// Move the velocity vector toward a goal by a limited amount, even diagonally.
function accelerate(h,x,z,amount){
  const dx=x-h.vx,dz=z-h.vz;
  const f=Math.min(1,amount/(Math.hypot(dx,dz)||1e-9));
  h.vx+=dx*f;h.vz+=dz*f;
}

function scaleSpeed(h,current,target){
  const f=current>0?target/current:0;
  h.vx*=f;h.vz*=f;
}

// Rotation is limited in radians per second. A carve preserves the length of
// the velocity vector. A direct counter-input brakes before reversing course.
function steer(h,dt,x,z,power,speed,cap){
  const dot=(x*h.vx+z*h.vz)/speed;
  if(dot<BRAKE_DOT){
    scaleSpeed(h,speed,Math.max(0,speed-29*power*dt));
    return;
  }
  const cross=x*h.vz-z*h.vx;
  const rate=(h.slide?2.8:4.25)*power;
  const a=clamp(Math.atan2(cross,dot*speed),-rate*dt,rate*dt);
  const prevX=h.vx;
  h.vx=cos(a)*prevX+sin(a)*h.vz;
  h.vz=cos(a)*h.vz-sin(a)*prevX;
  // A controlled air strafe adds a little energy up to the regular hop cap.
  // Extra speed from descending a hill can be carried, but not multiplied.
  if(!h.slide&&dot>-.1&&dot<.96&&speed<cap)
    scaleSpeed(h,speed,Math.min(cap,speed+2.8*power*dt));
}

function launch(h,x,z,power,cap,emit){
  let speed=Math.hypot(h.vx,h.vz);
  const chained=(h.grace>0||h.slide>0&&h.hops>0)&&speed>h.run*.6;
  const moving=power>.1||speed>h.run*.6;
  h.hops=moving?(chained?h.hops+1:1):0;
  if(!h.dash){
    if(power&&speed<h.run*power){
      accelerate(h,x*h.run*power,z*h.run*power,h.run*.68);
      speed=Math.hypot(h.vx,h.vz);
    }
    if(speed>0){
      const kick=h.slide?1.1:chained?1.38:.48;
      const bonus=power||h.slide?kick:0;
      if(speed<cap)scaleSpeed(h,speed,Math.min(speed+bonus,cap));
    }
  }
  // A jump takes long enough to prepare the next slide. It can be queued
  // straight away, even after jumping on the first frame of a skid.
  h.slideCD=0;
  h.vy=JUMP_SPEED;h.air=true;h.coyote=0;h.jumpQueue=h.grace=h.slide=0;
  emit('jump',h.hops);
}

function skid(h,x,z,power,cap,emit){
  const speed=Math.hypot(h.vx,h.vz);
  const boost=speed>=cap?speed:Math.min(cap,Math.max(h.run+3.95,speed+1.18));
  if(speed>h.run*.45){
    scaleSpeed(h,speed,boost);
  }else{
    h.vx=boost*(power?x:sin(h.yaw));
    h.vz=boost*(power?z:cos(h.yaw));
  }
  h.slide=SLIDE_TIME;h.slideCD=.8;h.slideQueue=0;
  emit('slide');
}

function ground(h,dt,x,z,power){
  // A tap just after touchdown still carries the previous hop's momentum.
  const speed=Math.hypot(h.vx,h.vz);
  if(h.grace>0&&speed>h.run*.6&&(power===0||h.vx*x+h.vz*z>=0)){
    if(power)steer(h,dt,x,z,power,speed,speed);
    return;
  }
  const braking=power===0||h.vx*x+h.vz*z<0;
  const accel=braking?62:speed>h.run+.1?32:53;
  accelerate(h,x*h.run*power,z*h.run*power,dt*accel*h.run/RUN);
}

// Keep a short memory of the last contact, just as a ground jump gets a
// little grace past the lip. A second kick needs another face or a landing.
function contact(h,nx,nz,d){
  if(!h.air||h.kickLock||d>.48||d>=h.wallDistance||nx*h.kickX+nz*h.kickZ>.63)return;
  h.wallX=nx;h.wallZ=nz;h.wallDistance=d;h.wallTime=.115;
}
function wallJump(h,cap,emit){
  const nx=h.wallX,nz=h.wallZ;
  const perpendicular=h.vx*nx+h.vz*nz;
  // Preserve momentum along the wall and convert part of a head-on
  // approach into push-off. Limit the result to the usual air speed cap.
  const impulse=Math.max(8.4,Math.min(cap,Math.abs(perpendicular)*.85));
  h.vx+=nx*(impulse-perpendicular);h.vz+=nz*(impulse-perpendicular);
  const speed=Math.hypot(h.vx,h.vz);
  if(speed>cap)scaleSpeed(h,speed,cap);
  h.vy=10.9;h.hops++;h.rebounding=true;
  h.kickX=nx;h.kickZ=nz;h.kickLock=.115;
  h.jumpQueue=h.wallTime=h.coyote=h.dash=h.slideCD=h.grace=0;
  emit('wall');
}

// Keep feet inside the shaft while they are below the local lip. The
// entry height stays fixed for the entire fall, even under a sloping rim.
function shaftWall(h,groundY){
  const [cx,cz,r]=h.shaft;
  const d=Math.hypot(cx-h.x,cz-h.z);
  if(d<r-.48)return;
  const nx=(cx-h.x)/d,nz=(cz-h.z)/d;
  const rim=groundY(cx-nx*r,cz-nz*r);
  if(h.floor+h.height>=rim)return;
  contact(h,nx,nz,r-d);
  if(d<=r-.14||h.floor+h.height+.16>=rim)return;
  h.x=cx-nx*(r-.14);h.z=cz-nz*(r-.14);
  const into=Math.min(0,h.vx*nx+h.vz*nz);
  h.vx-=nx*into;h.vz-=nz*into;
}

// The same collision visitor is used by the objective tracker. Only remove
// inward velocity, so grazing a vein still carries you around the edge.
function displace(h,dt,{collision,bounds,emit,constrain,groundY,pit,wall,ledges}){
  const oldX=h.x,oldZ=h.z;
  h.x+=h.vx*dt;h.z+=h.vz*dt;
  h.wallDistance=Infinity;
  if(Array.isArray(h.shaft))shaftWall(h,groundY);
  const push=(x,z,r,n)=>{
    const dx=h.x-x,dz=h.z-z,sq=dx*dx+dz*dz;
    if(h.air&&n&&n.growth>.9&&sq<(r+.36)**2&&h.floor+h.height<(n.y||0)+(n.kind?1.8:2.44*n.s)){
      const d=Math.sqrt(sq);
      if(d>0)contact(h,dx/d,dz/d,d-r);
    }
    if(sq>=r*r)return;
    const d=Math.sqrt(sq),nx=d?dx/d:0,nz=d?dz/d:1;
    h.x=x+nx*r;h.z=z+nz*r;
    const into=h.vx*nx+h.vz*nz;
    if(into>=0)return;
    if(h.dash&&n?.kind&&n.growth>.88){
      h.dash=h.vx=h.vz=h.slideQueue=0;
      emit('impact',n);
    }else{
      h.vx-=nx*into;h.vz-=nz*into;
    }
  };
  collision(h.x,h.z,push);
  if(constrain){
    const [x,z]=constrain(h.x,h.z);
    const dx=h.x-x,dz=h.z-z;
    const sq=dx*dx+dz*dz;
    if(sq>1e-10){
      const normal=Math.max(0,h.vx*dx+h.vz*dz)/sq;
      h.vx-=normal*dx;h.vz-=normal*dz;
      h.x=x;h.z=z;
    }
  }
  if(Math.abs(h.x)>bounds.x){h.x=Math.sign(h.x)*bounds.x;h.vx=0;}
  if(h.z<bounds.zMin||h.z>bounds.zMax){h.z=clamp(h.z,bounds.zMin,bounds.zMax);h.vz=0;}
  if(h.air&&wall){
    const edge=wall(h.x,h.z);
    contact(h,edge.nx,edge.nz,edge.d);
  }
  if(groundY){
    // Keep the height of the lip as a reference while crossing the void.
    const hole=pit?.(h.x,h.z);
    if(hole){h.shaft=hole;return true;}
    let next=groundY(h.x,h.z);
    const step=h.floor+h.height+.18;
    if(next>step){
      // Preserve tangent velocity along a steep cliff. A jump that clears
      // the lip may land on top, a grounded dash can't climb the face.
      if(groundY(oldX,h.z)<=step){h.x=oldX;h.vx=0;}
      else if(groundY(h.x,oldZ)<=step){h.z=oldZ;h.vz=0;}
      else{h.x=oldX;h.z=oldZ;h.vx=h.vz=0;}
      // Sliding along a face may leave the miner over the shaft.
      const under=pit?.(h.x,h.z);
      if(under){h.shaft=under;return true;}
      next=groundY(h.x,h.z);
    }
    h.shaft=null;
    if(h.air&&ledges){
      for(const [cx,cz,nx,nz,width] of ledges){
        const across=(cx-h.x)*nx+(cz-h.z)*nz;
        if(across<0||across>.48||Math.abs((cx-h.x)*nz-(cz-h.z)*nx)>width)continue;
        const top=groundY(h.x+nx*(across+.01),h.z+nz*(across+.01));
        if(top>h.floor+h.height+.16)contact(h,-nx,-nz,across);
      }
    }
    if(!h.air&&h.floor-next>.18){
      h.air=true;h.coyote=.075;h.slide=0;
    }
    const rise=next-h.floor;
    if(h.air){
      // On a steep ramp the ground can rise faster than takeoff velocity.
      // Carry enough of the incline through the ascent to keep a real arc.
      // A ledge still costs its full height, as does a ramp on the way down.
      h.height-=h.vy>0&&rise<=.18?Math.min(rise,JUMP_SPEED*.5*dt):rise;
    }
    h.floor=next;
  }
}

export function advance(h,dt,{right,forward,run},world){
  const {emit}=world;
  const raw=Math.hypot(right,forward),power=Math.min(1,raw);
  const [x,z]=direction(h.yaw,right/(raw||1),forward/(raw||1));
  const cap=run+6.65;
  h.run=run;
  const startX=h.x,startZ=h.z;
  // Even at dash speed one substep spans under 16 cm. This also keeps air
  // control and the landing window consistent on slow displays.
  const steps=Math.max(1,Math.ceil(dt*144)),tick=dt/steps;
  for(let i=0;i<steps;i++){
    h.cd=Math.max(0,h.cd-tick);
    h.slideCD=Math.max(0,h.slideCD-tick);
    h.land*=Math.exp(-tick*15);
    h.coyote=Math.max(0,h.coyote-tick);
    h.wallTime=Math.max(0,h.wallTime-tick);
    h.kickLock=Math.max(0,h.kickLock-tick);
    if(!h.air||h.coyote>0){
      if(!h.air&&!h.dash&&!h.slide&&h.slideQueue>0&&!h.slideCD)skid(h,x,z,power,cap,emit);
      // Only a fresh press can launch. A buffered tap is consumed once.
      if(h.jumpQueue>0)launch(h,x,z,power,cap,emit);
    }else if(h.jumpQueue>0&&h.wallTime>0){
      wallJump(h,cap,emit);
    }
    h.jumpQueue=Math.max(0,h.jumpQueue-tick);
    h.slideQueue=Math.max(0,h.slideQueue-tick);
    h.grace=Math.max(0,h.grace-tick);
    if(!h.air&&!h.grace&&!h.slide)h.hops=0;
    if(!h.dash){
      const speed=Math.hypot(h.vx,h.vz);
      if(h.slide){
        const coasting=Math.max(0,speed-7.6*tick);
        scaleSpeed(h,speed,coasting);
        if(power&&coasting>1)steer(h,tick,x,z,power,coasting,cap);
      }else if(h.air){
        if(power&&!h.kickLock){
          if(speed<run*power)accelerate(h,x*run*power,z*run*power,tick*21);
          else steer(h,tick,x,z,power,speed,cap);
        }
      }else ground(h,tick,x,z,power);
    }
    const oldX=h.x,oldZ=h.z,oldFloor=h.floor;
    const overPit=displace(h,h.dash?Math.min(tick,h.dash):tick,world);
    if(overPit&&!h.air){h.air=true;h.coyote=.075;h.slide=0;}
    h.speed=Math.hypot(h.vx,h.vz);
    if(h.dash){
      h.dash=Math.max(0,h.dash-tick);
      if(!h.dash){
        // Retain the exit speed for a jump or slide, including air dashes.
        scaleSpeed(h,h.speed,Math.min(h.speed,run+5.2));
      }
    }
    if(h.slide){
      h.slide=h.speed<run*.43?0:Math.max(0,h.slide-tick);
      // Measure descent along actual motion. Crossing a contour, braking,
      // hitting a wall or leaving the lip of a cliff earns no boost.
      const braking=power&&h.vx*x+h.vz*z<BRAKE_DOT*h.speed;
      if(h.slide&&!braking&&oldFloor>h.floor){
        const travel=Math.hypot(h.x-oldX,h.z-oldZ);
        const grade=Math.min(.4,(oldFloor-h.floor)/Math.max(.001,travel));
        scaleSpeed(h,h.speed,Math.min(run+13.5,h.speed+115*grade*tick));
        if(grade>.08)h.slide=Math.max(h.slide,.26);
      }
    }
    if(h.air){
      h.height+=h.vy*tick-GRAVITY*tick*tick*.5;
      h.vy-=GRAVITY*tick;
      if(overPit&&h.height<=-FALL_DEPTH){
        h.fallen=true;return;
      }
      if(!overPit&&h.height<=0){
        h.coyote=h.wallTime=h.kickLock=h.kickX=h.kickZ=0;
        h.rebounding=false;
        h.land=h.jumpQueue>0 ? .45 : 1;
        h.height=h.vy=0;h.air=false;h.grace=GRACE;
        emit('land',h.land);
      }
    }
    h.low+=((h.slide?1:0)-h.low)*(1-Math.exp(-tick*(h.slide?19:14)));
  }
  h.speed=Math.hypot(h.vx,h.vz);
  const travel=Math.hypot(h.x-startX,h.z-startZ);
  const walking=travel>.001&&!h.slide&&!h.dash&&!h.air&&!h.grace;
  if(walking){
    h.step-=travel;
    if(h.step<=0){h.step=1.3;emit('step');}
  }else h.step=.54;
  h.walk=clamp(h.walk+(walking?dt*9:-dt*13));
}
