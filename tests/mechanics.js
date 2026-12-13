import {nodeHealth,pickDamage,layers} from '../src/balance.js';
import {spotHit,shiftSpot} from '../src/weakspots.js';
import {floorY,isInside,constrain,outlines,sites,pits,isPit,ledges,bounds,terrainGrid} from '../src/terrain.js';
import {depositType} from '../src/deposits.js';
import {buildNodes,releaseNodes} from '../src/crystals.js';
import {Ray,Scene,PerspectiveCamera,Vector3,Mesh,Group,BoxGeometry,MeshBasicMaterial} from 'three';
import {FirstPerson,Aim,EYE,pickReach,direction,bearing,Sector} from '../src/motion.js';
import {RUN,advance,queueJump,queueSlide,resetMotion,startDash} from '../src/movement.js';
import {approach} from '../src/route.js';
import {setCone, inCone, initPuzzle, tickPuzzle, dashPuzzle, strikePuzzle} from '../src/challenges.js';
import {caves, canUnlock, cleared, goals, rareName, routes, medal, silverTime, clockText} from '../src/expedition.js';
import {defaults, tools, reach, power, saleValue, restore, load, write, storeKey} from '../src/progress.js';
import {GemField} from '../src/gems.js';

let checks;
const tests = [];
const test = (name, run) => tests.push([name,run]);
function assert(condition, message) {
  checks++;
  if (!condition) throw Error(message);
}
function equal(actual, expected, message) {
  assert(actual === expected, message + ' (expected ' + expected + ', got ' + actual + ')');
}
function cone(level = 0, yaw = 0, active = true, boosted = false, x = 0, z = 0) {
  return setCone({}, x, z, yaw, reach(level), tools[2].power[level], active, boosted);
}

test('First-person lens, mouse axes and camera-relative movement',()=>{
  const cam=new PerspectiveCamera(68,16/9,.04,115),rig=new FirstPerson(cam);
  const h={x:3,z:4,pitch:0,yaw:0,walk:1,dash:.15},save=defaults();
  save.steady=true;save.fov=79;
  for(let i=0;i<16;i++){
    h.yaw=i*Math.PI/8;
    rig.update(.03,h,.27,save);
    const front=cam.getWorldDirection(new Vector3());
    const right=new Vector3(1,0,0).applyQuaternion(cam.quaternion);
    const [wx,wz]=direction(h.yaw,0,1),[dx,dz]=direction(h.yaw,1,0);
    assert(Math.hypot(front.x-wx,front.z-wz)<1e-6,'W moves toward the reticle');
    assert(Math.hypot(right.x-dx,right.z-dz)<1e-6,'D strafes right');
    assert(Math.abs(wx*dx+wz*dz)<1e-6,'Independent movement axes');
    assert(cam.position.distanceTo(new Vector3(h.x,EYE,h.z))<1e-6,'Steady eyes stay on the player');
    equal(cam.fov,79,'Steady mode suppresses dash FOV kick');
  }
  rig.look(h,10,8);
  assert(h.pitch<Math.PI/2&&h.pitch>1.4,'Upper look limit');
  rig.look(h,-10,-8);
  assert(h.pitch>-Math.PI/2&&h.pitch< -1.4,'Lower look limit');
  const n={x:1,z:-2,s:1};
  rig.face(h,n);
  equal(h.yaw,bearing(h,n),'Tracker aligns the camera');
});

function lane({collision=()=>{},bounds={x:1000,zMin:-1000,zMax:1000},groundY,pit,ledges,wall,fps=60}={}){
  const h={x:0,z:0,yaw:0,pitch:0},events=[];
  resetMotion(h);
  const world={bounds,collision,groundY,pit,ledges,wall,emit:(type,value)=>events.push([type,value])};
  function drive(seconds,keys={}){
    const control={right:0,forward:0,run:RUN,...keys};
    const count=Math.ceil(fps*seconds-1e-8);
    for(let i=0;i<count&&!h.fallen;i++)advance(h,seconds/count,control,world);
  }
  return {h,events,drive};
}

test('Ground acceleration, analog input, braking, and boot upgrades',()=>{
  const {h,drive}=lane();
  drive(.05,{forward:1});
  assert(h.speed>2&&h.speed<4,'Quick, progressive acceleration');
  drive(.15,{forward:1});
  equal(h.speed,RUN,'Walk speed');
  drive(.25,{forward:1,right:1});
  assert(Math.abs(h.speed-RUN)<.001,'No free speed from diagonal movement');
  drive(.25,{right:-.5});
  equal(h.vx,RUN*.5,'Joystick power');
  const start=h.x;
  drive(.15);
  assert(h.x>start&&h.x-start<.12&&h.speed===0,'A little coast, then stop');
  drive(.3,{forward:1,run:RUN*1.48});
  equal(h.speed,RUN*1.48,'Boot upgrade scales running speed');
});

test('Jump apex, landing, timing buffers and a tap-only bunnyhop chain',()=>{
  const {h,drive,events}=lane();
  queueJump(h);drive(.275);
  assert(h.air&&h.height>1.12&&h.height<1.15&&Math.abs(h.vy)<.001,'Apex follows gravity');
  drive(.33);
  assert(!h.air&&!h.height&&!h.vy&&!h.speed,'One tap lands and stops');
  equal(events.filter(e=>e[0]==='land').length,1,'One landing');
  drive(.25,{forward:1});
  queueJump(h);drive(.44,{forward:1});
  const first=h.speed;
  queueJump(h);drive(.18,{forward:1});
  assert(h.hops===2&&h.speed>first&&h.air,'Buffered second hop');
  const second=h.speed;
  drive(.53,{forward:1});
  assert(!h.air&&h.grace>0,'Slightly late input window');
  queueJump(h);drive(.09,{forward:1});
  assert(h.hops===3&&h.speed>second,'Late manual hop still earns speed');
  drive(.4,{forward:1});
  for(let i=0;i<10;i++){
    queueJump(h);
    drive(.55,{forward:1});
  }
  assert(h.hops>=13&&h.speed>RUN*2&&h.speed<12,'Sustained hopping is fast and bounded');
  drive(1);
  assert(!h.hops&&!h.air&&!h.speed,'Let go to settle');
  queueJump(h);drive(.13);queueJump(h);drive(.56);
  assert(!h.air&&!h.jumpQueue,'Early press gives no midair jump or lingering buffer');
});

test('Holding jump never repeats, even at dash speed up a steep ramp',()=>{
  for(const fps of [18,60,144,240])for(const grade of [0,.25,.75]){
    const {h,drive,events}=lane({fps,groundY:(x,z)=>z*grade});
    startDash(h,0,1,1);
    queueJump(h);
    drive(.12,{forward:1,jump:true});
    assert(h.air&&h.height>.2,'Climbing the slope cannot cancel takeoff');
    drive(1.9,{forward:1,jump:true});
    equal(events.filter(([e])=>e==='jump').length,1,'One takeoff per press');
    equal(events.filter(([e])=>e==='land').length,1,'One landing on a continuous slope');
    assert(!h.air&&!h.grace&&!h.hops&&!h.jumpQueue,'Holding cannot retain a hop chain');
    queueJump(h);drive(.07,{forward:1});
    assert(h.air&&h.hops===1,'A new tap jumps again');
  }
});

test('Downhill skids follow the grade, carry into jumps and stay bounded',()=>{
  for(const fps of [18,60,144,240]){
    const slope=(grade,side=0)=>lane({fps,groundY:(x,z)=>side*x-grade*z});
    const flat=slope(0),across=slope(0,.45),up=slope(-.3),down=slope(.2);
    for(const {h,drive} of [flat,across,up,down]){
      queueSlide(h);
      drive(.12);
      h.yaw=Math.PI;
      drive(.4);
    }
    assert(flat.h.slide&&Math.abs(flat.h.speed-(RUN+3.95-7.6*.52))<.001,'Flat skid drag');
    equal(across.h.speed,flat.h.speed,'Traversing across a slope gives no downhill energy');
    equal(up.h.speed,flat.h.speed,'Climbing uphill gives no downhill energy');
    assert(down.h.speed>16&&down.h.z>flat.h.z*1.7,'Downhill slides rapidly gain speed and distance');
    down.drive(1);
    const speed=down.h.speed;
    assert(down.h.slide&&speed>18&&speed<20,'A sustained descent extends the slide up to a safe speed');
    queueJump(down.h);down.drive(.14);
    assert(down.h.air&&!down.h.slide&&Math.abs(down.h.speed-speed)<.001,'Jumping carries downhill speed');
    const crest=lane({fps,groundY:(x,z)=>-Math.min(z,10)*.4});
    queueSlide(crest.h);crest.drive(.74);
    assert(crest.h.z>10&&crest.h.slide&&crest.h.speed>16,'Coast beyond the foot of the hill');
    crest.drive(.8);
    assert(!crest.h.slide&&!crest.h.speed,'Flat terrain ends the skid normally');
    const steep=slope(.64);
    queueSlide(steep.h);steep.drive(.34);
    steep.drive(.52,{forward:-1});
    assert(!steep.h.slide&&steep.h.vz<0,'Counter-input can brake even on the steepest ramps');
    const drop=lane({fps,groundY:(x,z)=>z>=1?-3:0});
    queueSlide(drop.h);drop.drive(.15);
    assert(drop.h.air&&!drop.h.slide&&drop.h.speed<9,'Falling off a ledge gives no slope boost');
    const grotto=lane({fps,groundY:(x,z)=>floorY(0,x,z)});
    Object.assign(grotto.h,{x:5,z:22,floor:floorY(0,5,22),yaw:Math.PI});
    queueSlide(grotto.h);grotto.drive(.5);
    assert(grotto.h.speed>14&&grotto.h.slide,'The first gallery has a fast downhill route');
  }
});

test('Momentum survives free look, carves with input and brakes on reversal',()=>{
  const {h,drive,events}=lane();
  drive(.45,{forward:1});
  queueJump(h);drive(.025,{forward:1});
  const speed=h.speed;
  h.yaw=1.53;
  drive(.1);
  assert(h.vz===speed&&h.vx===0,'Free look keeps the same world velocity');
  drive(.1,{forward:1});
  assert(h.vx>1.5&&h.vz>h.vx&&h.speed>speed,'Side input carves a turn without snapping');
  h.yaw=Math.atan2(h.vx,h.vz)+Math.PI;
  drive(.125,{forward:1});
  assert(h.speed<speed*.59,'Counter-input allows a tight stop');
  equal(events.filter(e=>e[0]==='step').length,2,'No footsteps mid-jump');
});

test('Slide, dash, jump and landing can feed each other',()=>{
  const {h,drive,events}=lane();
  assert(startDash(h,0,1,1.32),'Fresh dash');
  drive(.09);queueSlide(h);
  assert(!startDash(h,1,0,1.32),'Dash cooldown');
  drive(.18);
  assert(!h.dash&&h.slide>0&&h.low>.7&&h.speed>10,'Slide out of a dash');
  const speed=h.speed;
  queueJump(h);drive(.14);
  assert(h.air&&h.height>.7&&!h.slide&&h.low<.2&&h.speed>speed,'Jump cancels a slide and carries speed');
  drive(.12);queueSlide(h);drive(.48);
  assert(h.slide>0&&!h.air&&h.speed>8,'Tap in the air to slide on landing');
  queueJump(h);drive(.02);
  assert(h.hops===2,'Slide preserves the hop streak');
  drive(.32);
  assert(startDash(h,1,0,1.32),'Mid-air dash');
  drive(.12);
  assert(h.vx>20&&h.vz===0&&h.vy<0&&h.air,'Air dash keeps vertical momentum');
  equal(events.filter(e=>e[0]==='slide').length,2,'One impulse per slide');
  resetMotion(h);
  assert(!h.height&&!h.air&&!h.cd&&!h.vx&&!h.vy&&!h.vz&&!h.low&&!h.hops,'Travel resets motion');
});

test('Fast collisions keep tangent speed, clip walls and hit a lock exactly once',()=>{
  const rock=(x,z,push)=>push(.78,2,1);
  const {h,drive}=lane({collision:rock,fps:18});
  startDash(h,0,1,1);
  drive(.1);
  assert(h.vx< -5&&h.speed>12&&h.speed<22,'Glancing dash redirects around rock');
  assert(Math.hypot(h.x-.78,h.z-2)>=.9999,'No penetration');
  const lock={kind:'crate',growth:1};
  const blocked=lane({collision:(x,z,push)=>push(0,2,.35,lock),fps:18});
  queueSlide(blocked.h);blocked.drive(.43);
  assert(!blocked.events.some(e=>e[0]==='impact'),'Slides cannot unlock a cache');
  startDash(blocked.h,0,1,1);
  blocked.drive(.48);
  equal(blocked.events.filter(e=>e[0]==='impact'&&e[1]===lock).length,1,'Dash only activates lock once');
  assert(blocked.h.z<=1.651&&blocked.h.speed===0,'Solid thin post stops fast movement');
  const wall=lane({bounds:{x:1,zMin:-1,zMax:4}});
  startDash(wall.h,1,1,1);wall.drive(.15);
  assert(wall.h.x===1&&!wall.h.vx&&wall.h.vz>14,'Boundary preserves tangential velocity');
});

test('Cliff faces, walk-off gravity, jump clearance and pit recovery',()=>{
  for(const fps of [18,60,144,240]){
    const shaft=[0,2.975,1.225];
    const world={fps,groundY:()=>0,pit:(x,z)=>Math.hypot(x,z-2.975)<1.225?shaft:null};
    const walk=lane(world);
    walk.drive(.94,{forward:1});
    assert(walk.h.shaft&&!walk.h.fallen&&walk.h.height< -4&&walk.h.height> -5,'Control throughout the first five meters');
    walk.drive(.12,{forward:1});
    assert(walk.h.fallen&&walk.h.z<4.2&&walk.h.height<=-5&&walk.h.height> -5.14,'Start the timer only at five meters');
    const save=lane(world);
    save.drive(.51,{forward:1});
    queueJump(save.h);save.drive(.15,{forward:1});
    assert(save.h.rebounding&&save.h.height>0&&save.h.vy>0,'Rim kick recovers after coyote time');
    save.drive(.65,{forward:1});
    assert(!save.h.shaft&&!save.h.fallen&&!save.h.air&&save.h.z>4.2,'Kick lands safely on the other side');
    resetMotion(walk.h);
    assert(!walk.h.fallen&&!walk.h.air&&!walk.h.vy&&!walk.h.height,'Respawn clears descent');
    const jump=lane(world);
    jump.drive(.33,{forward:1});queueJump(jump.h);jump.drive(.8,{forward:1});
    assert(!jump.h.fallen&&!jump.h.air&&jump.h.z>4.2,'Jump clears a narrow gap');
    const late=lane(world);
    late.drive(.41,{forward:1});
    assert(late.h.air&&late.h.coyote>0,'Grace period at the edge');
    queueJump(late.h);late.drive(.8,{forward:1});
    assert(!late.h.fallen&&!late.h.air&&late.h.z>4.2,'Recover from the edge with a late jump');
    const rock=lane({fps,groundY:(x,z)=>z>=2?2.7:0});
    startDash(rock.h,0,1,1);rock.drive(.35,{forward:1});
    queueJump(rock.h);rock.drive(.72,{forward:1,right:1});
    assert(rock.h.z<2&&rock.h.x< -1&&rock.h.floor===0,'Slide along the cliff without scaling it');
    const drop=lane({fps,groundY:(x,z)=>z>=1.75?0:2.7});
    drop.h.floor=2.7;drop.drive(.49,{forward:1});
    assert(drop.h.air&&drop.h.floor===0&&drop.h.height>1.8&&drop.h.vy<0,'Fall from a high shelf');
    drop.drive(.56,{forward:1});
    assert(!drop.h.air&&!drop.h.fallen&&!drop.h.height,'Land at the base of the cliff');
  }
  for(const [i,shafts] of pits.entries()){
    assert(shafts.length>0&&!isPit(i,-1.52,1.17,1),'Safe entrance in cave '+i);
    for(const [cx,cz,nx,nz,w,d,rise] of ledges[i]){
      const groundY=(x,z)=>floorY(i,x,z);
      const lip=groundY(cx+.01*nx,cz+.01*nz),bottom=groundY(cx-.01*nx,cz-.01*nz);
      assert(lip-bottom>1.5&&Math.abs(lip-bottom-rise)<.04,'True cliff in cave '+i);
      const traverse=lane({groundY});
      for(const sign of [1,-1]){
        const {h,drive}=traverse;
        resetMotion(h);
        h.x=cx+sign*.47*nx;h.z=cz+sign*.47*nz;
        h.yaw=Math.atan2(-nx*sign,-nz*sign);h.floor=groundY(h.x,h.z);
        drive(.2,{forward:1});
        if(sign===1)assert(h.air&&h.height>1,'Airborne on exit in cave '+i);
        else assert((h.x-cx)*nx+(h.z-cz)*nz<0,'Blocked on approach in cave '+i);
      }
    }
    for(const [x,z,r] of shafts){
      assert(isInside(i,x,z)&&isPit(i,x,z)&&r>1,'Open shaft in cave '+i);
    }
  }
});

test('Wall jumps require a fresh press and preserve tangential speed',()=>{
  for(const fps of [18,30,60,144,240]){
    const wall=(x,z)=>({d:Math.abs(z),nx:0,nz:-1});
    const {h,drive,events}=lane({fps,wall,bounds:{x:15,zMin:-15,zMax:0}});
    queueJump(h);drive(.21,{forward:1,jump:true});
    assert(h.wallTime>0&&!h.rebounding&&h.vy<3,'Holding jump does not cause an unintended kick');
    h.vx=6;
    queueJump(h);drive(.035);
    assert(h.vz< -8&&h.vx>5.9&&h.vy>9&&h.rebounding,'Kick up and away, preserving momentum');
    queueJump(h);drive(.17);
    equal(events.filter(([type])=>type==='wall').length,1,'No free double jump on the same wall');
    drive(.95);
    assert(!h.air&&!h.rebounding&&!h.wallTime,'Landing resets wall jump state');
    const ledge=lane({fps,groundY:(x,z)=>z>=1?2.8:0,ledges:[[0,1,0,1,3]]});
    ledge.drive(.18,{forward:1});
    queueJump(ledge.h);ledge.drive(.2,{forward:1});
    queueJump(ledge.h);ledge.drive(.08,{forward:1});
    assert(ledge.h.rebounding&&ledge.h.vz< -7,'Kick off the face of a cliff');
    const shaft=[0,0,1.7];
    const rescue=lane({fps,pit:(x,z)=>Math.hypot(x,z)<shaft[2]?shaft:null,groundY:()=>0});
    rescue.h.z=-1.54;
    rescue.drive(.43);
    assert(rescue.h.height< -1.8&&rescue.h.wallTime>0,'Within reach of the shaft wall');
    queueJump(rescue.h);rescue.drive(.39);
    assert(rescue.h.z>1.35&&rescue.h.wallTime>0,'Reach the opposite wall');
    queueJump(rescue.h);rescue.drive(.07);
    assert(rescue.h.vz< -7&&rescue.h.vy>8,'Alternate between walls for a second kick');
  }
});

test('Movement and camera stay consistent across frame rates',()=>{
  const results=[];
  for(const fps of [18,30,60,90,120,144,165,240]){
    const {h,drive}=lane({fps});
    drive(.25,{forward:1});
    queueSlide(h);drive(.18,{forward:1});
    queueJump(h);drive(.46,{forward:1});
    for(let i=0;i<4;i++){
      queueJump(h);
      drive(.54,{forward:1});
    }
    results.push([h.z,h.height,h.speed,h.hops]);
  }
  const spread=i=>Math.max(...results.map(r=>r[i]))-Math.min(...results.map(r=>r[i]));
  assert(spread(0)<.18&&spread(1)<.14&&spread(2)<.1&&!spread(3),'Comparable chained jumps from 18 to 240 FPS '+JSON.stringify(results));
  const {h,drive}=lane();
  const cam=new PerspectiveCamera(68,1,.04,115),rig=new FirstPerson(cam),save=defaults();
  const node={x:1,z:5,kind:'crate'};
  queueSlide(h);drive(.18);
  rig.update(.1,h,0,save);
  assert(cam.position.y<1.15&&cam.fov>68,'Camera drops and widens in a slide');
  queueJump(h);drive(.26);
  save.steady=true;
  rig.face(h,node);rig.update(.1,h,.5,save);
  const target=new Vector3(1,1.35,5).project(cam);
  assert(cam.position.y>2.8&&Math.hypot(target.x,target.y)<.001,'Face target from the new eye height');
  assert(cam.fov===68&&cam.rotation.z===0,'Steady camera disables extra tilt and zoom');
});

test('Reticle acquires the visible surface, respects cover, range, and facing',()=>{
  const cam=new PerspectiveCamera(68,1,.04,115),rig=new FirstPerson(cam),aim=new Aim();
  const h={x:0,z:0,pitch:0,yaw:0,walk:0,dash:0},save=defaults(),camp={x:12,z:12};
  const node=(z)=>{
    const mesh=new Group();
    mesh.add(new Mesh(new BoxGeometry(1.5,3,1.5),new MeshBasicMaterial()));
    mesh.position.set(0,1.5,z);
    return {x:0,z,s:1,hp:3,growth:1,mesh};
  };
  const near=node(3),far=node(9),rear=node(-2.2);
  const cast=(rocks=[])=>{
    rig.update(.01,h,0,save);
    return aim.cast(cam,h,[rear,far,near],rocks,camp);
  };
  assert(cast()===near&&aim.inRange,'Closest visible vein, never the closer one behind the player');
  assert(Math.abs(aim.point.z-2.19)<.001,'Pick impact at the front facet');
  assert(!cast([[0,1.4,1.65]]),'Rock cover blocks mining');
  const ridge=(x,z)=>z>1&&z<1.8?3:0;
  assert(!aim.cast(cam,h,[near],[],camp,ridge),'Cliff blocks the line to a vein');
  assert(aim.cast(cam,h,[near],[],camp,ridge,()=>true)===near,'Can mine over an opening');
  for(let i=1;i<=tools[0].cost.length;i++){
    const vein=node(pickReach(i)-.05);
    aim.cast(cam,h,[vein],[],camp,undefined,undefined,i-1);
    assert(!aim.inRange,'Previous tier falls short');
    aim.cast(cam,h,[vein],[],camp,undefined,undefined,i);
    assert(aim.inRange,'Upgrading the pick extends its reach');
  }
  near.hp=0;
  assert(cast()===far&&!aim.inRange,'Preview a distant vein without hitting it');
  near.hp=3;near.growth=.2;
  assert(cast()===far,'Ignore nascent veins');
  h.yaw=Math.PI;
  assert(cast()===rear,'Turn around to reach the vein behind');
  h.pitch=1.2;
  assert(!cast(),'Looking up clears the target');
});

test('The tracker routes around boulders and stops within reach',()=>{
  const start={x:0,z:0},end={x:0,z:10},rock=(x,z,r)=>x*x+(z-5)**2<(r+2)**2;
  const box={x:8,zMin:-2,zMax:12};
  const path=approach(start,end,2.76,rock,box);
  assert(path.length>1,'Take a detour');
  let last=start;
  for(const p of path){
    for(let i=0;i<=50;i++){
      const k=i/50;
      assert(!rock((1-k)*last.x+p.x*k,(1-k)*last.z+p.z*k,0),'No segment enters the boulder');
    }
    last=p;
  }
  assert(Math.hypot(last.x,last.z-10)<2.76,'End within reach');
  equal(approach(last,end,2.76,rock,box).length,0,'No path when already close');
});

test('First-person vacuum elevation and camera preference migration',()=>{
  const c=cone();
  assert(!inCone(c,0,2,.08),'Horizontal beam clears nearby floor');
  assert(inCone(c,0,2,1.82),'Eye-level target');
  const pitch=a=>setCone(c,0,0,0,7,44,true,false,a);
  pitch(1.20);
  assert(!inCone(c,0,2,.08),'Looking up lifts suction off the floor');
  assert(inCone(c,0,2,5),'Catch airborne gems');
  pitch(-1.28);
  assert(inCone(c,0,1,.08)&&!inCone(c,0,1,4),'Look down to gather at your feet');
  const old=restore({version:2,steady:true,coins:999,bests:[12345],records:[[2,3,815]]});
  equal(old.sensitivity,100,'Default mouse sensitivity for existing players');
  equal(old.fov,68,'Default lens for old saves');
  assert(old.radar&&!old.inverted&&old.steady&&old.coins===999,'Keep steady mode and earned coins');
  assert(old.bests[0]===12345&&old.records[0][2]===815,'Keep medals and goals');
  const corrupt=restore({version:2,fov:0,sensitivity:10000});
  assert(corrupt.fov===52&&corrupt.sensitivity===250,'Clamp camera settings');
});

test('Aim, reach, cone upgrades and Prism Surge', () => {
  const yaw = -.72;
  const inside = (c, angle, distance) => inCone(c,
    5 + distance * Math.sin(yaw+angle), -3 + distance * Math.cos(yaw+angle),c.eye);
  let previous;
  for (let level = 0; level < tools[2].power.length; level++) {
    const normal = cone(level,yaw,true,false,5,-3);
    const boosted = cone(level,yaw,true,true,5,-3);
    for (const c of [normal,boosted]) {
      assert(c.half > 0 && c.half < Math.PI/2, 'Cone must stay directional');
      assert(inside(c,0,c.range-.01), 'Front edge within reach');
      assert(!inside(c,0,c.range+.01), 'Beyond reach');
      assert(!inside(c,Math.PI,1), 'Behind miner');
      for (const sign of [-1,1]) {
        assert(inside(c,sign*(c.half-.01),2), 'Just inside side edge');
        assert(!inside(c,sign*(c.half+.01),2), 'Just outside side edge');
      }
    }
    assert(boosted.half > normal.half && boosted.range > normal.range, 'Surge increases size');
    if (previous) {
      assert(normal.half > previous.half && normal.range > previous.range,'Each upgrade widens and extends');
      assert(inside(normal,previous.half+.001,previous.range+.001),'Upgraded cone reaches new area');
    }
    previous = normal;
  }
  assert(!inCone(cone(0,0,false,true),0,1),'Surge cannot activate suction on its own');
});

function gemField(){
  const blank = {add() {}};
  return new GemField(new Scene(),{star:blank, glow:blank, shadow:blank, circle:blank});
}
const gem = (x,z,worth,y=1.82) => ({x,z,worth,age:1,delay:1,tone:[1,1,1],pull:0,
  size:.1,spin:0,settled:true,y,vx:0,vy:0,vz:0});

test('Gem intake respects cone, active input and backpack capacity', () => {
  const field=gemField();
  let collected = 0;
  for(const stop of [cone(0,0,false),cone(0,Math.PI/2)]){
    const q=gem(0,4,5);
    field.items=[q];
    const vac=cone();
    for(let i=0;i<14;i++)field.update(i/60,1/60,{x:0,z:0},vac,3,()=>collected++);
    assert(q.pull>0&&q.z<4&&q.z>2,'Partial suction pulls without instantly collecting');
    hold(stop);
    assert(!q.pull&&!collected&&q.y<.2,'Letting go or turning drops moving gems');
  }
  field.items = [gem(0,2,1), gem(0,-1,2), gem(2,0,4), gem(0,8,8)];
  function hold(c, space = 10) {
    for (let i=0; i<100; i++) field.update(i/60,1/60,{x:0,z:0},c,space,v=>{
      collected += v;
      space--;
    });
  }
  hold(cone(0,0,false));
  equal(collected,0,'No passive pickup');
  hold(cone(),0);
  equal(collected,0,'Full pack does not pull');
  hold(cone());
  equal(collected,1,'Only nearby forward gem');
  hold(cone(0,Math.PI/2));
  equal(collected,5,'Turning to the right');
  hold(cone(0,0,true,true));
  equal(collected,13,'Surge extends reach but keeps rear gem untouched');
  hold(cone(0,Math.PI));
  equal(collected,15,'Turning around collects the remaining gem');
  field.items = [gem(0,2,1),gem(0,2,1),gem(0,2,1)];
  hold(cone(),1);
  equal(field.items.length,2,'Do not overfill when multiple gems arrive together');
});

test('Vacuum keeps a wider grip on captured gems without widening acquisition',()=>{
  const field=gemField();
  const rad=Math.PI/180;
  for(const level of [0,tools[2].power.length-1])for(const boosted of [false,true]){
    const c=cone(level,0,true,boosted),edge=c.half;
    const turn=(angle,pitch=0)=>setCone(c,0,0,angle,reach(level),tools[2].power[level],true,boosted,pitch);
    const tick=()=>field.update(0,1/60,{x:0,z:0},c,5,()=>{throw Error('Unexpected instant pickup');});
    const q=gem(0,5,1);
    field.items=[q];
    turn(edge+7*rad);tick();
    assert(!q.pull,'An untouched gem in the outer margin stays put');
    turn(0);tick();
    const start=q.pull;
    assert(start>0,'Entering the visible cone captures the gem');
    const loose=gem(q.x,q.z,1,q.y);
    field.items.push(loose);
    turn(edge+7*rad);tick();
    assert(q.pull>start&&!loose.pull,'Same position, only the captured gem continues');
    assert(!inCone(c,q.x,q.z,q.y),'Default checks such as relic targeting still use the visible outline');
    turn(0,edge+7*rad);tick();
    assert(q.pull>start&&!loose.pull,'Vertical aim has the same retention margin');
    turn(edge+19*rad);tick();
    assert(!q.pull&&!loose.pull,'A wider turn releases the stream');
    turn(edge+7*rad);tick();
    assert(!q.pull,'Re-entering only the outer margin does not recapture after a drop');
    turn(0);tick();
    assert(q.pull&&loose.pull,'Returning the visible beam recaptures both gems');
    field.release();
    turn(edge+7*rad);tick();
    assert(!q.pull&&!loose.pull,'Releasing the vacuum clears the wider grip');
  }
});

test('Moving suction carries only gems already in the beam',()=>{
  const field=gemField(),c=cone(),hero={x:0,z:0};
  let collected;
  function tick(dt,z,pitch=0,active=true,yaw=0,eye=EYE){
    hero.z=z;
    setCone(c,0,z,yaw,reach(0),tools[2].power[0],active,false,pitch,eye);
    field.update(0,dt,hero,c,20,v=>{collected+=v;});
  }
  for(const fps of [18,60,144]){
    const dt=1/fps;
    field.items=[gem(0,6,1)];
    collected=0;
    let elapsed=0;
    while(!collected&&elapsed<1){
      tick(dt,0);
      elapsed+=dt;
    }
    assert(collected===1&&elapsed>.55&&elapsed<.72,'A six-meter pull takes about two thirds of a second');
    for(const speed of [RUN,RUN*1.48,11.4]){
      const target=gem(.58,3.4,1,.11),low=gem(0,.86,2,.11),side=gem(2.2,3.4,4,.11);
      field.items=[target,low,side];
      collected=0;
      tick(dt,0,-.48);
      assert(target.pull>0&&!low.pull&&!side.pull&&!collected,'Only aimed gems begin moving');
      for(let i=1;i<=fps*.8;i++)tick(dt,i*speed*dt,-.48);
      equal(collected,1,'Running into an angled pull finishes at the inlet');
      assert(low.settled&&side.settled&&!low.pull&&!side.pull,'Untargeted stones stay put');
    }
    const {h,drive}=lane({fps});
    h.vz=11.4;
    queueJump(h);
    field.items=[gem(.5,3.8,1,.11)];
    collected=0;
    tick(dt,0,-.48);
    for(let i=0;i<fps*.5&&!collected;i++){
      drive(dt,{forward:1});
      tick(dt,h.z,-.48,true,0,EYE+h.height);
    }
    assert(collected===1&&h.air,'A forward hop carries the targeted gem up to the nozzle');
  }
  for(const stop of ['release','turn','retreat']){
    const target=gem(0,6.95,1);
    field.items=[target];collected=0;
    tick(1/60,0);
    assert(target.pull>0,'Pull starts just inside the base reach');
    tick(1/60,stop==='retreat'?-.18:.18,0,stop!=='release',stop==='turn'?Math.PI/2:0);
    assert(!target.pull&&!collected,'A moving pull ends immediately on '+stop);
  }
  field.items=[gem(0,.5,1)];collected=0;
  tick(.05,0);
  assert(field.items[0].pull&&!collected,'Short pull is still in progress');
  field.items.push(gem(0,.5,2));
  tick(.05,1.1);
  equal(collected,1,'Dashing across the inlet catches only the gem already in flight');
  field.items=[gem(0,.5,1)];collected=0;
  tick(.05,0);
  tick(.05,1.1,0,true,30*Math.PI/180);
  equal(collected,1,'The retention margin also applies while crossing the moving inlet');
});

// Exercise the public interaction functions in the same order as game frames.
function puzzle(kind, seed = 0) {
  const n = {kind,seed,x:0,z:0,hp:12,max:12};
  initPuzzle(n);
  const q = n.puzzle;
  const hero = {x:0,z:2};
  function tick(seconds = 1/60, suction = false, aimOffset = 0) {
    const yaw = Math.atan2(-hero.x,-hero.z) + aimOffset;
    const c = cone(0,yaw,suction,false,hero.x,hero.z);
    const frames = Math.ceil(seconds*60);
    let result = '';
    for (let i=0;i<frames;i++) result = tickPuzzle(n,seconds/frames,hero,c) || result;
    return result;
  }
  const move = angle => {hero.x=2*Math.sin(angle); hero.z=2*Math.cos(angle); tick();};
  const hit = (damage=12) => strikePuzzle(n,hero,damage);
  function blocked() {
    const hp = n.hp;
    equal(hit(),'blocked',kind+' protected strike');
    equal(n.hp,hp,kind+' blocked strike must preserve health');
  }
  function finish() {
    equal(hit(2),'hit',kind+' exposed strike');
    equal(n.hp,10,kind+' normal damage');
    equal(hit(),'broken',kind+' final strike');
    equal(n.hp,0,kind+' destroyed');
  }
  tick();
  return {n,q,hero,move,tick,hit,blocked,finish,dash:()=>dashPuzzle(n)};
}

test('Directional arcs disappear on the last hit and reset on regrowth and travel',()=>{
  const sector=new Sector(new Scene());
  for(const kind of ['pod','gear','heart']){
    const p=puzzle(kind),{n,q}=p;
    n.growth=1;
    sector.place(n,3.53,()=>0);
    equal(sector.mesh.visible,false,'No old arc on arrival');
    q.layers=layers[kind]-1;
    q.phase=2;
    p.move(q.angle);
    sector.update(1);
    equal(sector.mesh.visible,true,kind+' shows the last side to strike');
    equal(p.hit(),'broken',kind+' breaks');
    sector.update(2);
    equal(sector.mesh.visible,false,kind+' hides immediately, even with a stale puzzle angle');
    n.hp=n.max;n.growth=.4;
    sector.update(3);
    equal(sector.mesh.visible,false,'No arc during regrowth');
    initPuzzle(n);n.growth=1;p.tick();sector.update(4);
    equal(sector.mesh.visible,kind==='gear','Only the safe starts with a directional arc');
  }
});

test('Gold patch follows a reachable side and rewards directional aim',()=>{
  const point=new Vector3(0,1,1),ray=new Ray(new Vector3(0,1,3),new Vector3(0,0,-1));
  const n={x:0,z:0,seed:8,hp:10,spot:{point,angle:0,index:0,transition:1}};
  const hero={x:0,z:3};
  assert(spotHit(n,hero,ray,.54),'In front of the marked facet');
  ray.origin.y=1.6;
  assert(!spotHit(n,hero,ray,.54),'Above the marked patch');
  ray.origin.y=1;
  assert(!spotHit(n,{x:0,z:-3},ray,.54),'Behind the stone');
  shiftSpot(n,(x,z)=>x<0);
  assert(n.spot.index===1&&Math.sin(n.spot.goal)>=0,'Skip inaccessible bearings');
  assert(!spotHit(n,hero,ray,.54),'Moving marker has not arrived');
  n.hp=0;shiftSpot(n,()=>false);
  equal(n.spot,null,'Fresh mark on regeneration');
});

test('Health and armor stay in proportion to equipment throughout the expedition',()=>{
  caves.forEach(({kind},i)=>{
    const base=nodeHealth(i,0,1,null);
    const hits=Math.ceil(base/pickDamage[i?i+1:0]);
    assert(hits>=4&&hits<=6,'Expected number of normal strikes in cave '+i);
    assert(nodeHealth(i,2,.86,null)>nodeHealth(i,1,.86,null),'Rare mineral stays tougher');
    const count=layers[kind]||1;
    assert(nodeHealth(i,3,1,kind)%count===0,'Layers divide evenly');
  });
  const p=puzzle('pod');
  equal(p.hit(1),'hit','A weak pick can chip a layer');
  equal(p.q.layers,0,'A normal chip does not remove the whole layer');
  p.hit(4);
  assert(p.n.hp===8&&p.q.layers===1,'Overkill cannot skip the puzzle');
});

test('Ore silhouettes distinguish minerals within a cave and vary the recurring pink and gold veins',()=>{
  const recurring={Rose:new Set(),Amber:new Set()};
  for(const [i,cave] of caves.entries()){
    const forms=cave.ores.map(id=>depositType(id,i));
    assert(forms.every(Boolean)&&new Set(forms).size===3,'Three distinct minerals in '+cave.name);
    for(const id of Object.keys(recurring)){
      if(cave.ores.includes(id))recurring[id].add(depositType(id,i));
    }
  }
  for(const forms of Object.values(recurring))equal(forms.size,3,'A unique appearance in each cave');
  equal(depositType('Amber',6),'sunwheel','Clockwork Mine has the Sunstone wheel');
});

test('Irregular gallery edges, height variations and ramp jumps',()=>{
  assert(new Set(outlines.map(poly=>JSON.stringify(poly))).size===10,'Unique cave boundaries');
  for(let i=0;i<10;i++){
    const heights=[];
    const nodes=buildNodes(i);
    for(const n of nodes)if(!n.kind){
      equal(n.form,depositType(caves[i].ores[n.tier],i),'Ore uses its own silhouette');
      const positions=n.mesh.geometry.attributes.position.array;
      assert(positions.length>0&&positions.every(Number.isFinite),'Finite vertices for '+n.form);
    }
    equal(nodes.length,24,'Expanded cave has 24 mining sites');
    equal(nodes.length,sites[i].length,'Every site has a deposit');
    equal(nodes.filter(n=>n.kind).length,4,'Four relics');
    equal(nodes.filter(n=>n.tier===2).length,5,'Five rare deposits');
    const xs=outlines[i].map(p=>p[0]),zs=outlines[i].map(p=>p[1]);
    assert(Math.max(...xs)-Math.min(...xs)>60&&Math.max(...zs)-Math.min(...zs)>40,'Larger gallery footprint');
    const grid=terrainGrid;
    for(const [x,z] of outlines[i]){
      assert(Math.abs(x)<=bounds.x&&z>=bounds.zMin&&z<=bounds.zMax,'Boundary fits route grid');
      assert(x>grid.x&&z>grid.z&&x<grid.x+(grid.cols-1)*grid.step&&z<grid.z+(grid.rows-1)*grid.step,'Boundary has terrain');
    }
    for(const [site,{x,z}] of nodes.entries()){
      assert(isInside(i,x,z),'Deposit inside cave '+i);
      assert(!isPit(i,x,z,1.54),'Mineable ground clear of shafts in cave '+i+', deposit '+site);
      assert(nodes.every(n=>n===nodes[site]||Math.hypot(n.x-x,n.z-z)>5),'Space to walk around deposit '+site);
      heights.push(floorY(i,x,z));
    }
    releaseNodes(nodes);
    assert(Math.max(...heights)-Math.min(...heights)>.45,'Walkable heights change within the cave');
    for(let a=0;a<30;a++){
      const [x,z]=constrain(i,45*Math.sin(a),45*Math.cos(a));
      assert(isInside(i,x,z),'Collision returns inside '+i+' at '+a);
    }
  }
  const h={x:0,z:0,yaw:0};resetMotion(h);queueJump(h);
  const world={emit(){},bounds:{x:10,zMin:-2,zMax:12},collision(){},groundY:(x,z)=>z*.25};
  advance(h,.26,{forward:1,right:0,run:RUN},world);
  assert(h.floor>.2&&Math.abs(h.floor+h.height-1.131)<.005,'World height follows gravity on a ramp');
  advance(h,.42,{forward:1,right:0,run:RUN},world);
  assert(!h.air&&!h.height&&h.floor>.6,'Land on the higher floor');
});

test('Cache needs a dash', () => {
  const p = puzzle('crate');
  p.tick(2,true);
  p.blocked();
  equal(p.dash(),'opened','Break the lock');
  p.tick(6);
  p.finish();
});

test('Vent needs sustained, aimed cooling and reheats', () => {
  const p = puzzle('vent');
  p.tick(2,true,Math.PI);
  equal(p.q.charge,0,'Facing away cannot cool');
  p.tick(.4,true);
  p.blocked();
  equal(p.tick(1,true),'opened','Cool the vent');
  p.tick(5.2);
  p.blocked();
  p.tick(1.4,true);
  p.finish();
});

test('Pod requires alternating sides for all three layers', () => {
  const p = puzzle('pod');
  equal(p.hit(),'hit','First shell layer');
  p.tick();
  p.blocked();
  p.move(Math.PI);
  equal(p.hit(),'hit','Second shell layer');
  p.tick();
  p.blocked();
  p.move(0);
  equal(p.hit(),'broken','Third shell layer');
});

test('Star dial resets on early contact and opens on pulse', () => {
  const p = puzzle('orb');
  p.tick(1.3);
  p.blocked();
  p.tick(.9);
  assert(!p.q.ready,'Early hit restarts the timer');
  equal(p.tick(1),'opened','Pulse opens dial');
  p.tick(1.8);
  p.blocked();
  p.tick(2);
  p.finish();
});

test('Frozen fossil needs a fresh dash after each hit or timeout', () => {
  const p = puzzle('fossil');
  p.dash();
  p.tick(3.6);
  for (let i=1;i<=3;i++) {
    p.blocked();
    p.dash();
    p.tick();
    equal(p.hit(),i===3?'broken':'hit','Frozen layer '+i);
    p.tick();
  }
});

test('Clam stays open on release and can take multiple cycles', () => {
  const p=puzzle('clam');
  p.tick(.4,true);p.blocked();
  p.tick(1,true);
  assert(!p.q.ready&&p.q.charge===1,'Fully open while suction is engaged');
  p.blocked();
  p.tick(.51);
  assert(p.q.ready&&p.q.charge>.5,'Time for the vacuum to lower and the pick to swing');
  equal(p.hit(4),'hit','Chip the pearl');
  p.tick(.85);p.blocked();
  equal(p.n.hp,8,'Preserve earlier hits when reclosing');
  p.tick(1.2,true);p.tick(.74);
  equal(p.hit(8),'broken','Finish in a second cycle');
  const q=puzzle('clam');
  q.tick(1.2,true);q.tick(1.325);
  assert(!q.q.ready&&q.q.charge<.5,'Closed at halfway');
});

test('Clockwork weak spot rotates and jumps after each hit', () => {
  const p = puzzle('gear');
  const angle = p.q.angle;
  p.tick(.4);
  assert(p.q.angle>angle,'Weak spot rotates');
  p.move(p.q.angle+Math.PI);
  for (let i=1;i<=4;i++) {
    p.blocked();
    p.move(p.q.angle);
    equal(p.hit(),i===4?'broken':'hit','Clockwork bolt '+i);
    p.tick();
  }
});

test('Storm coil rejects early dashes and has a timed opening', () => {
  const p = puzzle('coil');
  equal(p.dash(),'blocked','Early dash');
  p.tick(2.2);
  assert(p.q.charged,'Pulse is green');
  p.blocked();
  equal(p.dash(),'opened','Timed dash');
  p.tick();
  assert(p.q.ready,'Grounded');
  p.tick(4.5);
  p.blocked();
  for (let i=0; i<75 && !p.q.charged; i++) p.tick(.05);
  equal(p.dash(),'opened','Ground again');
  p.tick();
  p.finish();
});

test('Each trial awards time-only medals and shows the correct cutoff',()=>{
  for(const [i,route] of routes.entries()){
    const gold=route[3]*1000,silver=silverTime(i);
    equal(medal(i,0),'','Unplayed trial');
    equal(medal(i,gold),'Gold','Gold at cutoff');
    equal(medal(i,gold+1),'Silver','Over gold by a millisecond');
    equal(medal(i,silver),'Silver','Silver at cutoff');
    equal(medal(i,silver+1),'Bronze','Completed above silver');
    assert(clockText(gold+1)!==clockText(gold),'Show missed cutoff in result');
  }
});

test('Echo totem checks each of four inscriptions and ignores held suction', () => {
  const patterns = new Set();
  for (let seed=0;seed<4;seed++) {
    const p = puzzle('totem',seed);
    const action = s => s==='Dash' ? p.dash() : s==='Pick' ? p.hit() : p.tick(.15,true);
    const pattern = p.q.pattern;
    patterns.add(pattern.join());
    assert(p.q.hint.includes('Vacuum')&&p.q.hint.split(', ').length===3,'Echo cue uses a comma-separated vacuum instruction');
    equal(action(pattern[0]),'progress','First correct symbol');
    p.tick();
    equal(action(pattern[0]),'blocked','Mismatched second symbol');
    equal(p.q.step,0,'Reset sequence');
    equal(p.n.hp,12,'Wrong sequence cannot deal damage');
    p.tick(.51);
    pattern.forEach((s,i)=>{
      equal(action(s),i===2?'opened':'progress','Correct symbol '+s);
      equal(p.q.step,i+1,'Exactly one step per action');
      p.tick();
    });
    p.finish();
  }
  equal(patterns.size,4,'All inscriptions tested');
});

test('Night heart requires dash, suction and repositioning for each layer', () => {
  const p = puzzle('heart');
  for (let i=1;i<=3;i++) {
    p.tick(1.3,true);
    equal(p.q.phase,0,'Suction cannot bypass chains');
    p.blocked();
    equal(p.dash(),'progress','Dash removes chains');
    p.tick(.25,true);
    p.blocked();
    p.tick(1,true);
    equal(p.q.phase,2,'Veil drained');
    p.blocked();
    p.move(p.q.angle);
    equal(p.hit(),i===3?'broken':'hit','Heart layer '+i);
  }
});

test('Legacy saves migrate and round-trip without losing earned progress', () => {
  const legacy = {coins:42125,count:6750,value:99125,levels:[5,5,5],cave:2,unlocked:3,
    smashes:211,gems:20166,earned:2556627,muted:true,won:false,prisms:2};
  localStorage.setItem(storeKey,JSON.stringify(legacy));
  const migrated = load();
  for (const key of ['coins','count','value','cave','unlocked','smashes','gems','earned','muted']) {
    equal(migrated[key],legacy[key],'Preserve '+key);
  }
  equal(migrated.volumes.vacuum,60,'Existing saves receive the quieter motor');
  const prefs=restore({volumes:{vacuum:0,master:500,music:-2},bindings:{focus:['KeyT','']}});
  equal(prefs.volumes.vacuum,0,'A silent motor stays silent');
  equal(prefs.volumes.master,100,'Master volume capped');
  equal(prefs.volumes.music,0,'No negative gain');
  assert(!('focus' in prefs.bindings),'Ignore discontinued aim locking in old bindings');
  equal(migrated.version,2,'Save version');
  equal(migrated.levels.join(),'5,5,5,0,0,0','Preserve existing tools and initialize new upgrades');
  for (let i=0;i<3;i++) assert(cleared(migrated,i),'Keep old seal '+i);
  equal(migrated.records[3][1],2,'Partial Star prism goal');
  assert(!cleared(migrated,3),'No unearned seal');
  const winner = restore({...legacy,won:true,prisms:3});
  assert(cleared(winner,3)&&!winner.won,'Original ending becomes the Astral Vault seal');
  winner.records[4][1]=2;
  winner.steady=true;
  assert(write(winner),'Write upgraded save');
  equal(JSON.stringify(load()),JSON.stringify(winner),'New records and settings round-trip');
  localStorage.setItem(storeKey,'{');
  equal(JSON.stringify(load()),JSON.stringify(defaults()),'Invalid JSON uses defaults');
  localStorage.removeItem(storeKey);
});

test('Ten caves require all contract items and the listed price in sequence', () => {
  const save = defaults();
  equal(caves.length,10,'Caves');
  equal(new Set(caves.map(c=>c.kind)).size,10,'Distinct challenges');
  for (const [i,c] of caves.entries()) {
    assert(Number.isSafeInteger(c.price) && (i===0?c.price===0:c.price>caves[i-1].price),'Cave price '+i);
    assert(c.goal.length===3 && c.goal.every(x=>Number.isSafeInteger(x)&&x>0),'Targets '+i);
    assert(c.hp>0 && c.base>0 && rareName(i),'Rare ore and stats '+i);
    save.coins = caves[i+1]?.price ?? 0;
    save.records[i] = [...c.goal];
    assert(cleared(save,i),'Full seal '+i);
    equal(goals(save,i).length,3,'Listed goals');
    if (i===caves.length-1) break;
    for (let j=0;j<3;j++) {
      save.records[i][j]--;
      assert(!canUnlock(save,i+1),'Missing contract item '+j);
      save.records[i][j]++;
    }
    save.coins--;
    assert(!canUnlock(save,i+1),'Insufficient funds');
    save.coins++;
    assert(!canUnlock(save,i+2),'Cannot skip');
    assert(canUnlock(save,i+1),'Exact cost and complete seal');
    save.unlocked++;
    assert(!canUnlock(save,i+1),'Already unlocked');
  }
  assert(!canUnlock(save,caves.length),'No unlock past the last cave');
});

test('All upgrades have valid prices, powers, limits and sale bonuses', () => {
  for (const [i,tool] of tools.entries()) {
    equal(tool.cost.length+1,tool.power.length,tool.name+' levels');
    for (const [lv,cost] of tool.cost.entries()) {
      assert(Number.isSafeInteger(cost)&&cost>(tool.cost[lv-1]||0),tool.name+' price at '+lv);
      const save=restore({levels:tools.map((_,index)=>index===i?lv:0)});
      const before=power(save,i);
      save.levels[i]++;
      const after=power(save,i);
      assert(Number.isFinite(before)&&Number.isFinite(after)&&after>before,tool.name+' power at '+lv);
    }
    const clamped=restore({levels:tools.map(()=>9999)});
    equal(clamped.levels[i],tool.cost.length,tool.name+' maximum');
  }
  const save = defaults();
  save.value=1000;
  equal(saleValue(save),1000,'Unmodified sale');
  save.levels[5]=tools[5].cost.length;
  equal(saleValue(save),1000+10*tools[5].power.at(-1),'Maximum sale bonus');
});

window.runMechanics = () => {
  const passed=[],failed=[];
  checks=0;
  for (const [name,run] of tests) {
    try { run();passed.push(name); }
    catch (err) { failed.push(name+' - '+err.stack); }
  }
  return {passed,failed,checks};
};
