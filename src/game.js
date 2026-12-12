import * as T from 'three';
import {makeScene,makeEffects,clamp,sin,cos} from './graphics.js';
import {FollowCamera,Sector} from './motion.js';
import {createWorld,campX,campZ,bounds} from './world.js';
import {buildNodes,animateNodes,releaseNodes} from './crystals.js';
import {createMiner} from './miner.js';
import {createCamp} from './camp.js';
import {GemField} from './gems.js';
import {Sound} from './sound.js';
import {hud,$} from './ui.js';
import {load,write,tools,defaults,number,reach,power,saleValue} from './progress.js';
import {caves,cleared,canUnlock,routes} from './expedition.js';
import {initPuzzle,tickPuzzle,dashPuzzle,strikePuzzle,setCone} from './challenges.js';
import {approach} from './route.js';

function start(){
  const save=load(),audio=new Sound();
  audio.setMuted(save.muted);
  const canvas=$('cave'),view=makeScene(canvas);
  const {camera,renderer,scene}=view,rig=new FollowCamera(view,bounds),fx=makeEffects(scene);
  const hero={x:0,z:0,yaw:.38,walk:0,swing:0,step:0,dash:0,cd:0};
  const maskCenter=new T.Vector3();
  const cone={},camp=createCamp(),miner=createMiner(),gems=new GemField(scene,fx);
  const arcs=Array.from({length:4},()=>new Sector(scene,true));
  camp.root.position.set(campX,0,campZ);camp.root.rotation.y=.135;
  scene.add(miner.root,camp.root);
  const trial={active:false,values:[0,0,0],ms:0,record:false};
  const ui=hud(save,command,renderer,trial);
  const stat=i=>power(save,i);
  let world,nodes,time=0,shake=0,mode='',moving=false,dirty=false,lost=false,done=false;
  let lastBreak=-100,path=[],focus=null,target=null,swingAt=null,mouseHit=false,mouseVac=false;
  let gain=0,gainAge=0,boost=0,caption=0,dashX=0,dashZ=0,dashHit=false,winTimer=0,emptySwings=0;
  let marking=false,stuck=0,strikeOnce=false,obstacles=[];
  const keys=new Set(),pointer=new T.Vector2();
  const key=(...codes)=>codes.some(c=>keys.has(c));
  const ray=new T.Raycaster(),proj=new T.Vector3(),flat=new T.Plane(new T.Vector3(0,1,0),0);
  const screen=(x,y,z)=>{
    proj.set(x,y,z).project(camera);
    return [(1+proj.x)*innerWidth*.5,(1-proj.y)*innerHeight*.5];
  };
  function stopWalk(){focus=null;path=[];stuck=0;}
  function clearInput(){
    keys.clear();mouseHit=false;mouseVac=false;strikeOnce=false;stopWalk();audio.setVacuum(false);
  }
  function persist(){
    if(!write(save)&&!lost){
      lost=true;ui.toast('Local saving unavailable in this window',4);
    }
    dirty=false;
  }
  function loadCave(){
    clearInput();
    if(world){
      scene.remove(world.root,...nodes.map(n=>n.mesh));world.dispose();releaseNodes(nodes);
    }
    nodes=buildNodes(save.cave);
    nodes.forEach(initPuzzle);
    world=createWorld(save.cave,nodes);
    obstacles=world.islands.map(([x,z,r])=>[x,z,r*1.31+.22]).concat(world.props);
    scene.add(world.root,...nodes.map(n=>n.mesh));
    gems.clear();audio.setCave(save.cave);
    Object.assign(hero,{x:0,z:0,yaw:.38,walk:0,swing:0,dash:0,cd:0});
    shake=gain=gainAge=boost=caption=emptySwings=0;marking=false;
    done=cleared(save);target=swingAt=null;$('gain').textContent='';
    rig.snap(0,0);ui.refresh();
  }
  function open(page){
    clearInput();mode=page;ui.show(page);
    audio.setPaused(['pause','confirm'].includes(mode)||document.hidden);
    if(dirty)persist();
  }
  function transfer(fn){
    moving=true;clearInput();$('curtain').classList.add('fade');
    setTimeout(()=>{
      fn();moving=false;last=performance.now();
      requestAnimationFrame(()=>$('curtain').classList.remove('fade'));
    },220);
  }
  function command(id,n){
    if(moving)return;
    if(id==='close'||id===mode){open('');audio.play('click');return;}
    if(id==='audio'){
      save.muted=!save.muted;audio.setMuted(save.muted);persist();ui.refresh();audio.play('click');
    }else if(['pause','upgrades','caves','confirm','journal'].includes(id)){
      audio.play('click');open(id);
    }else if(id==='trial'&&mode==='journal'&&cleared(save)){
      open('');
      if(trial.active){trial.active=false;ui.refresh();ui.toast('Time trial ended');}
      else transfer(()=>{
        Object.assign(trial,{active:true,ms:0,record:false,values:[0,0,0]});
        loadCave();marking=true;audio.play('travel');
      });
    }else if(id==='steady'){
      save.steady=!save.steady;persist();ui.show(mode);
    }else if(id==='track'){
      if(mode==='journal'){open('');marking=true;}else marking=!marking;
      audio.play('click');ui.toast(marking?'Tracking the nearest target':'Tracker off',1.1);
    }else if(id==='sell'&&!mode){
      if(!save.count){ui.toast('Your backpack is empty');return;}
      const sell=()=>{
        const cash=saleValue(save);
        save.coins+=cash;save.earned+=cash;save.count=save.value=0;
        gain=gainAge=0;$('gain').textContent='';ui.refresh();persist();
        ui.toast('Sold for '+number(cash)+' coins!',1.9);audio.play('sell');
        gems.burst(hero.x,hero.z,1.3,0xffc634,42,.8);
        gems.ring(hero.x,hero.z,0xffc22f);
        ui.float('+'+number(cash),...screen(hero.x,2.5,hero.z),'#ffda62');
      };
      if(Math.hypot(hero.x-campX,hero.z-campZ)<3.9)sell();
      else transfer(()=>{
        Object.assign(hero,{x:campX+.46,z:campZ+2.71,yaw:.21,swing:0,dash:0});
        target=swingAt=null;rig.snap(hero.x,hero.z);sell();
      });
    }else if(id==='buy'&&mode==='upgrades'){
      const price=tools[n]?.cost[save.levels[n]];
      if(price&&save.coins>=price){
        save.coins-=price;save.levels[n]++;ui.refresh();persist();
        ui.show(mode);audio.play('upgrade');gems.ring(hero.x,hero.z,0xffdb3e);
      }
    }else if(id==='travel'&&mode==='caves'&&n>=0&&n<caves.length&&n!==save.cave){
      const locked=n>save.unlocked;
      if(locked&&!canUnlock(save,n))return;
      if(locked){save.coins-=caves[n].price;save.unlocked=n;}
      trial.active=false;save.cave=n;open('');persist();
      audio.play(locked?'unlock':'travel');
      transfer(()=>{loadCave();ui.toast(locked?caves[n].name+' unlocked!':caves[n].name);});
    }else if(id==='reset'&&mode==='confirm'){
      trial.active=false;Object.assign(save,defaults());winTimer=0;audio.setMuted(false);persist();open('');
      transfer(loadCave);
    }
  }

  const arrows=()=>[+key('ArrowRight')-key('ArrowLeft'),+key('ArrowDown')-key('ArrowUp')];
  const shift=()=>key('ShiftLeft','ShiftRight','KeyR');
  function directions(){
    const [x,z]=shift()?[0,0]:arrows();
    return rig.flat(clamp(x+key('KeyD')-key('KeyA'),-1,1),clamp(z+key('KeyS')-key('KeyW'),-1,1));
  }
  const distance=n=>Math.hypot(n.x-hero.x,n.z-hero.z);
  function nearest(reach,test=()=>true){
    let best=null;
    for(const n of nodes){
      if(!n.hp||n.growth<.9||!test(n))continue;
      const d=distance(n);
      if(d<reach){best=n;reach=d;}
    }
    return best;
  }
  function dash(){
    if(hero.cd>0||mode||moving)return;
    let [dx,dz]=directions();
    if(!dx&&!dz){
      const goal=nearest(5.42,n=>n.kind);
      if(goal){dx=goal.x-hero.x;dz=goal.z-hero.z;}
    }
    const len=Math.hypot(dx,dz);
    dashX=len?dx/len:sin(hero.yaw);dashZ=len?dz/len:cos(hero.yaw);
    hero.dash=.19;hero.cd=1.32/(1+stat(3)/100);dashHit=false;
    audio.play('dash');stopWalk();gems.ring(hero.x,hero.z,0x6ee1ff,3.4);
  }
  const shortcuts={KeyE:'sell',KeyU:'upgrades',KeyM:'caves',KeyB:'audio',KeyJ:'journal',KeyQ:'track'};
  addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.code==='Space'&&!mode)e.preventDefault();
    if(e.repeat||moving)return;
    audio.unlock();
    if(e.code==='Escape'||e.code==='KeyP'){command(mode?'close':'pause');return;}
    const action=shortcuts[e.code];
    if(action&&(!mode||mode===action||action==='audio')){command(action);return;}
    if(mode)return;
    if(e.code==='Space')dash();
    keys.add(e.code);
    if(e.code==='KeyF'){strikeOnce=true;stopWalk();}
    if(directions().some(Boolean))stopWalk();
  });
  addEventListener('keyup',e=>keys.delete(e.code));
  addEventListener('contextmenu',e=>e.preventDefault());
  addEventListener('pointerdown',()=>audio.unlock(),true);
  canvas.addEventListener('wheel',e=>{
    if(mode)return;
    e.preventDefault();rig.zoom=clamp(rig.zoom*Math.exp(-e.deltaY*.00086),.81,1.42);
  },{passive:false});
  function remember(e){pointer.set(e.clientX*2/innerWidth-1,1-e.clientY*2/innerHeight);}
  function floorPoint(){
    ray.setFromCamera(pointer,camera);
    return ray.ray.intersectPlane(flat,new T.Vector3());
  }
  function cast(relicOnly=false){
    ray.setFromCamera(pointer,camera);
    const hits=ray.intersectObjects(nodes.filter(n=>n.hp&&n.growth>.88&&(!relicOnly||n.kind)).map(n=>n.mesh),true);
    for(const hit of hits){
      let m=hit.object;
      while(m.parent!==scene&&m.parent&&m.visible)m=m.parent;
      if(m.visible&&m.parent===scene)return nodes.find(n=>n.mesh===m);
    }
    return null;
  }
  addEventListener('pointermove',e=>{
    remember(e);
    if(e.target===canvas&&!mode&&!moving)canvas.style.cursor=mouseVac?'crosshair':cast()?'pointer':'default';
  });
  canvas.addEventListener('pointerdown',e=>{
    if(mode||moving)return;
    remember(e);
    if(e.button===2){mouseVac=true;canvas.style.cursor='crosshair';return;}
    if(e.button!==0)return;
    let n=cast();
    if(n){
      stopWalk();focus=n;mouseHit=true;
      path=approach(hero,n,2.45,blocked,bounds);
    }else if(nearest(3.36)){
      stopWalk();mouseHit=true;strikeOnce=true;
    }else{
      let p=floorPoint();
      if(p){stopWalk();path=approach(hero,p,.32,blocked,bounds);}
    }
  });
  addEventListener('pointerup',e=>{
    if(e.button===0)mouseHit=false;
    if(e.button===2){mouseVac=false;canvas.style.cursor='default';}
  });
  addEventListener('pointercancel',clearInput);
  addEventListener('blur',()=>{clearInput();if(dirty)persist();audio.setPaused(true);});
  addEventListener('focus',()=>audio.setPaused(['pause','confirm'].includes(mode)));
  addEventListener('pagehide',()=>{if(dirty)persist();});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){clearInput();if(dirty)persist();}
    audio.setPaused(document.hidden||['pause','confirm'].includes(mode));last=performance.now();
  });

  function aim(x,z,dt,speed=22){
    const d=Math.atan2(x,z)-hero.yaw;
    hero.yaw+=Math.atan2(sin(d),cos(d))*(1-Math.exp(-dt*speed));
  }
  function obstaclesAt(x,z,visit){
    for(const n of nodes)if(n.hp&&n.growth>.18&&visit(n.x,n.z,1.49*n.s+.32,n))return true;
    for(const [ox,oz,r] of obstacles)if(visit(ox,oz,r))return true;
    return visit(clamp(x,campX-1.74,campX+1.74),clamp(z,campZ-1.05,campZ+1.18),.68);
  }
  function blocked(x,z,margin){
    if(Math.abs(x)>bounds.x||z<bounds.zMin||z>bounds.zMax)return true;
    return obstaclesAt(x,z,(ox,oz,r)=>(x-ox)**2+(z-oz)**2<(r+margin)**2);
  }
  function move(dt){
    const [dx,dz]=directions(),dist=Math.hypot(dx,dz);
    let ux=dist?dx/dist:0,uz=dist?dz/dist:0;
    if(dist||focus&&!focus.hp)stopWalk();
    while(path.length&&distance(path[0])<.16)path.shift();
    const waypoint=path[0];
    if(waypoint){
      let d=distance(waypoint);
      ux=(waypoint.x-hero.x)/d;uz=(waypoint.z-hero.z)/d;
      const end=path[path.length-1];fx.circle.add(end.x,.048,end.z,.89,.89,0xa5f9ff,.63);
    }
    let speed=5.17*(1+stat(3)/100);
    if(waypoint)speed=Math.min(speed,distance(waypoint)/dt);
    hero.cd=Math.max(0,hero.cd-dt);
    const dashing=hero.dash>0;
    if(dashing){
      ux=dashX;uz=dashZ;speed=19*Math.min(1,hero.dash/dt);
      hero.dash=Math.max(0,hero.dash-dt);
      fx.glow.add(hero.x,.57,hero.z,2,1.57,0x4ee6ff,.66);
      gems.burst(hero.x,hero.z,.39,0x66dcff,2,.55);
    }
    const oldX=hero.x,oldZ=hero.z;
    if(ux||uz){
      hero.x+=ux*speed*dt;hero.z+=uz*speed*dt;
      if(!mouseVac&&!(shift()&&arrows().some(Boolean)))aim(ux,uz,dt);
      hero.step-=dt;
      if(hero.step<=0){hero.step=.243;audio.play('step');}
    }
    obstaclesAt(hero.x,hero.z,(x,z,r,n)=>{
      const dx=hero.x-x,dz=hero.z-z,d=Math.hypot(dx,dz);
      if(d<r){
        if(dashing&&!dashHit&&n?.kind&&n.growth>.88&&dashX*dx+dashZ*dz<0){
          dashHit=true;respond(n,dashPuzzle(n));
        }
        hero.x=x+(d?dx/d:0)*r;hero.z=z+(d?dz/d:1)*r;
      }
    });
    hero.x=clamp(hero.x,-bounds.x,bounds.x);hero.z=clamp(hero.z,bounds.zMin,bounds.zMax);
    const walking=Math.hypot(hero.x-oldX,hero.z-oldZ)>.004;
    stuck=waypoint&&!walking?stuck+dt:0;
    if(stuck>.22||!waypoint&&focus&&distance(focus)>3.25){stopWalk();ui.toast('Walk closer to reach this spot',1.5);}
    hero.walk=clamp(hero.walk+(walking?dt*9:-dt*10));
  }
  function vacuum(dt){
    const active=mouseVac||shift();
    if(mouseVac){
      // Aiming at the visible shell of a tall relic should hit its base too.
      const point=cast(true)||floorPoint();
      if(point&&distance(point)>.12)aim(point.x-hero.x,point.z-hero.z,dt,cone.active?36:1e5);
    }else if(shift()){
      const [ax,az]=arrows();
      if(ax||az)aim(...rig.flat(ax,az),dt,cone.active?34:1e5);
    }
    boost=Math.max(0,boost-dt);
    setCone(cone,hero.x,hero.z,hero.yaw,reach(save.levels[2]),stat(2),active,boost>0);
    audio.setVacuum(active,boost>0);
  }
  function shatter(n,bonus=false){
    lastBreak=time;n.hp=0;n.flash=0;n.respawn=(n.kind?23:17)+Math.random()*8;n.growth=0;n.mesh.visible=false;
    gems.scatter(n);shake=.19;target=null;audio.play('break');
    ui.float(n.color[3],...screen(n.x,2.53,n.z),'#'+n.color[2].toString(16).padStart(6,'0'));
    const record=save.records[save.cave];
    if(n.kind){record[0]++;if(trial.active)trial.values[0]++;initPuzzle(n);}
    if(n.tier===2){record[1]++;if(trial.active)trial.values[1]++;}
    if(!bonus){
      save.smashes++;
      if(save.smashes%5===0){
        const more=nearest(25,m=>!m.kind);
        if(more)shatter(more,true);
        boost=6;gems.ring(hero.x,hero.z,0xad6cff,30);
        ui.toast('Prism Surge!  ·  Wider suction for 6s',2.6);audio.play('resonance');
      }else if(save.smashes===1){
        ui.toast('Hold right mouse and sweep over the gems',4.2);
      }
    }
    if(focus===n)stopWalk();
    ui.refresh();dirty=true;
  }
  function respond(n,event){
    if(!event)return;
    target=n;caption=3;
    if(event==='blocked'){
      audio.play('shield');n.puzzle.blocked=.45;
      if(focus===n)stopWalk();
      return;
    }
    if(event==='opened'||event==='progress'){
      audio.play('crack');shake=.085;gems.ring(n.x,n.z,0x6bfab4,4.72);
      gems.burst(n.x,n.z,1.26,0x78ffd1,15,.68);
      if(n.kind==='totem'&&focus===n)stopWalk();
      return;
    }
    shake=.072;n.flash=.79;emptySwings=0;
    const s=distance(n)||1;
    gems.burst(n.x+(hero.x-n.x)/s*1.06,n.z+(hero.z-n.z)/s*1.06,1.21,n.color[1],17);
    if(n.hp<=0)shatter(n);
    else audio.play('hit');
  }
  function strike(dt){
    if(hero.swing===0){
      if(!(mouseHit||key('KeyF')||focus||strikeOnce))return;
      if(focus&&path.length)return;
      swingAt=focus||nearest(3.36);
      if(!swingAt&&time-lastBreak<3.2){strikeOnce=false;return;}
      const n=swingAt;
      if(n?.kind==='totem'&&!n.puzzle.ready&&!focus&&!strikeOnce)return;
      if(n?.kind&&n.puzzle.blocked>0&&!strikeOnce)return;
      hero.swing=.001;strikeOnce=false;
    }
    const prev=hero.swing;
    hero.swing+=dt*(1+stat(4)/100)/.49;
    const n=swingAt;
    if(n&&n.hp&&!cone.active)aim(n.x-hero.x,n.z-hero.z,dt);
    if(prev<.49&&hero.swing>=.49){
      if(n&&n.hp&&distance(n)<3.71){
        if(n.kind)respond(n,strikePuzzle(n,hero,stat(0)));
        else{n.hp=Math.max(0,n.hp-stat(0));respond(n,'hit');}
      }else if(++emptySwings%4===1)ui.toast('Get closer to a crystal or relic',1.33);
    }
    if(hero.swing>=1){hero.swing=0;swingAt=null;}
  }
  function pickup(worth){
    save.count++;save.gems++;save.records[save.cave][2]++;if(trial.active)trial.values[2]++;save.value+=worth;dirty=true;
    gain++;gainAge=1.25;audio.play('collect');
    if(save.count>=stat(1)){
      ui.toast('Backpack full!  ·  Press E to sell',4);audio.play('full');
    }
  }
  function checkGoals(){
    if(trial.active&&trial.values.every((x,j)=>x>=routes[save.cave][j])){
      trial.active=false;trial.ms=Math.max(1,Math.round(trial.ms));
      trial.record=!save.bests[save.cave]||trial.ms<save.bests[save.cave];
      if(trial.record)save.bests[save.cave]=trial.ms;
      persist();ui.refresh();open('result');audio.play('seal');
      return;
    }
    if(done||!cleared(save))return;
    done=true;audio.play('seal');ui.refresh();
    gems.ring(hero.x,hero.z,0xffde76,14);
    if(save.cave===caves.length-1&&!save.won){save.won=true;winTimer=2.3;}
    else ui.toast('Cave seal earned!  ·  Open the map with M',4);
    persist();
  }
  // Limit the cutaway to the miner's silhouette. The rest of the relic
  // stays readable, including a weak point on its far side.
  function cutaway(shader){
    shader.uniforms.maskCenter={value:maskCenter};
    const end=shader.fragmentShader.lastIndexOf('}');
    shader.fragmentShader='uniform vec3 maskCenter;\n'+shader.fragmentShader.slice(0,end)+
      'vec2 delta=(gl_FragCoord.xy-maskCenter.xy)/maskCenter.z;'+
      'gl_FragColor.a*=mix(.11,1.,smoothstep(.70,1.25,length(delta*vec2(1.16,.86))));}';
  }
  const plain=()=>{};
  function fadeObject(obj,dim){
    if(!!obj.userData.dim===dim)return;
    obj.userData.dim=dim;
    obj.traverse(child=>{
      if(!child.isMesh)return;
      const m=child.material;
      m.onBeforeCompile=dim?cutaway:plain;
      m.transparent=dim;m.depthWrite=true;m.needsUpdate=true;
    });
  }
  function renderHud(dt){
    const x=hero.x,z=hero.z;
    ui.position('sell',...screen(campX,3.48,campZ+.47));
    caption-=dt;
    const puzzle=nearest(4.42,n=>n.kind);
    const shown=target?.hp&&caption>0&&distance(target)<5?target:puzzle;
    ui.health(shown,shown?screen(shown.x,shown.kind?3.92:shown.s*4.27+.43,shown.z):null);
    gainAge=Math.max(0,gainAge-dt);
    if(gainAge>0){
      $('gain').textContent='+'+number(gain);
      $('gain').style.opacity=clamp(gainAge*3);
      ui.position('gain',...screen(x,2.73+.31*(1.25-gainAge),z));
    }else if(gain){gain=0;$('gain').textContent='';}
    if(trial.active)ui.timer();
    if(marking){
      const g=trial.active?routes[save.cave]:caves[save.cave].goal,r=trial.active?trial.values:save.records[save.cave];
      const goal=r[0]<g[0]?nearest(55,n=>n.kind):r[1]<g[1]?nearest(55,n=>n.tier===2):nearest(55,n=>!n.kind);
      if(goal){
        const [gx,gy]=screen(goal.x,1.1,goal.z),[px,py]=screen(x,1.1,z);
        ui.track(goal.color[3],Math.atan2(gy-py,gx-px),px,py,distance(goal));
      }else ui.track('Regrowing…',0,innerWidth*.5,innerHeight*.5,0);
    }else $('tracker').hidden=true;
    $('vacuum').classList.toggle('active',cone.active);
    $('smash').classList.toggle('active',hero.swing>0);
    $('dash').classList.toggle('cool',hero.cd>0);
    $('surge').classList.toggle('powered',boost>0);
  }
  function frame(dt){
    time+=dt;shake*=Math.exp(-dt*13);
    for(const effect of Object.values(fx))effect.clear();
    move(dt);vacuum(dt);
    let a=0;
    for(const n of nodes)if(n.kind){
      const visible=n.hp&&n.growth>.9;
      if(visible)respond(n,tickPuzzle(n,dt,hero,cone));
      const q=n.puzzle;
      arcs[a++].show(visible&&q.arc>0,n.x,n.z,q.angle,q.arc,2.88,time,q.ready?0x62ffad:0xffbd50);
    }
    strike(dt);
    const old=save.count;
    gems.update(time,dt,hero,cone,stat(1)-old,pickup);
    if(save.count!==old)ui.count();
    if(dirty){checkGoals();if(save.count===old)persist();}
    const x=hero.x,z=hero.z;
    miner.root.position.set(x,0,z);miner.root.rotation.y=hero.yaw;
    miner.update({time,dt,walk:hero.walk,swing:hero.swing,vacuum:cone.active?1:0,dash:hero.dash/.19,level:save.levels[0]});
    camp.update(time);animateNodes(nodes,fx,time,dt,x,z);world.update(time,x,z,fx);
    const behind=(ox,oz,w,h)=>{
      const dx=ox-x,dz=oz-z,view=dz*cos(rig.orbit)+dx*sin(rig.orbit);
      return Math.abs(dx*cos(rig.orbit)-dz*sin(rig.orbit))<w&&view>.65&&view<h;
    };
    for(const n of nodes)fadeObject(n.mesh,behind(n.x,n.z,1.63*n.s,(n.kind?3.41:4.16)*n.s));
    fadeObject(camp.root,behind(campX,campZ,2.84,5.2));
    fx.shadow.add(x,.032,z,2.8,2.04,0x07071e,.92);
    fx.shadow.add(x,.038,z,1.55,1.24,0x020313,.89);
    fx.pool.add(x+sin(hero.yaw)*1.67,.048,z+cos(hero.yaw)*1.67,3.6,3.1,0xffcb6b,.185);
    rig.update(dt,hero,shake,save.steady);
    const [px,py]=screen(x,1.06,z),ratio=renderer.getPixelRatio();
    maskCenter.set(px*ratio,(innerHeight-py)*ratio,innerHeight*ratio*rig.scale*.545/camera.top);
    renderHud(dt);
    for(const effect of Object.values(fx))effect.sync();
    renderer.render(scene,camera);
    if(winTimer>0&&(winTimer-=dt)<=0){open('win');audio.play('win');}
  }
  let last=performance.now();
  function tick(now){
    if(now-last<6.7){requestAnimationFrame(tick);return;}
    const elapsed=now-last,dt=clamp(elapsed*.001,.0001,.058);last=now;
    if(trial.active&&!moving&&!mode&&!document.hidden)trial.ms+=elapsed;
    if(!moving&&!mode&&!document.hidden)frame(dt);
    requestAnimationFrame(tick);
  }
  addEventListener('resize',()=>{if(mode)renderer.render(scene,camera);});
  loadCave();frame(.01);$('loading').remove();last=performance.now();requestAnimationFrame(tick);
}
try{start();}catch(error){
  $('loading').innerHTML='Crystal Cavern<small>Could not start 3D graphics. Enable hardware acceleration in Edge or Chrome and try again.</small>';
  console.error(error);throw error;
}
