import {makeScene,makeEffects,clamp,sin,cos,rgb} from './graphics.js';
import {FirstPerson,SpeedLines,Aim,Sector,eyeHeight,direction,bearing,signed} from './motion.js';
import {RUN,DASH_TIME,JUMP_SPEED,advance,resetMotion,startDash,queueSlide,queueJump} from './movement.js';
import {WeakSpots,shiftSpot,QuestMarker} from './weakspots.js';
import {floorY,constrain,isInside,drapeBillboard,pits,ledges,wallContact,isPit} from './terrain.js';
import {createWorld,campX,campZ,bounds} from './world.js';
import {buildNodes,animateNodes,releaseNodes} from './crystals.js';
import {createViewmodel} from './viewmodel.js';
import {controls} from './input.js';
import {Guide} from './route.js';
import {Radar} from './radar.js';
import {createCamp,keeperPoint} from './camp.js';
import {GemField} from './gems.js';
import {Sound} from './sound.js';
import {hud,$} from './ui.js';
import {load,write,tools,defaults,number,reach,power,saleValue} from './progress.js';
import {caves,cleared,canUnlock,routes} from './expedition.js';
import {initPuzzle,tickPuzzle,dashPuzzle,strikePuzzle,setCone} from './challenges.js';

function start(){
  const save=load(),audio=new Sound();
  audio.setMuted(save.muted);
  const canvas=$('cave'),view=makeScene(canvas);
  const {camera,renderer,scene}=view,rig=new FirstPerson(camera),fx=makeEffects(scene);
  const hero={x:0,z:0,yaw:0,pitch:0,swing:0};
  const lines=new SpeedLines(scene),aim=new Aim(),radar=new Radar($('radar'));
  const ground=(x,z)=>floorY(save.cave,x,z);
  const guide=new Guide(blocked,bounds),spots=new WeakSpots(scene);
  const marker=new QuestMarker(scene),stall={x:campX,z:campZ+.34,y:4.55};
  const counter={x:campX+.25,z:campZ+2.54,shop:true};
  const atShop=()=>Math.hypot(hero.x-counter.x,hero.z-counter.z)<2.38;
  const cone={},camp=createCamp(),hands=createViewmodel(),gems=new GemField(scene,fx);
  const arcs=Array.from({length:4},()=>new Sector(scene));
  camp.root.position.set(campX,0,campZ);camp.root.rotation.y=.135;
  scene.add(camp.root);
  const trial={active:false,values:[0,0,0],ms:0,record:false};
  const ui=hud(save,command,renderer,trial);
  const stat=i=>power(save,i);
  let world,nodes,time=0,shake=0,mode='',moving=false,dirty=false,lost=false,done=false;
  let lastBreak=-100,lastPickup=0,gain=0,gainAge=0,boost=0,winTimer=0,emptySwings=0;
  let toolSwap=0,shopping=false,marking=false,selected=-1,obstacles=[],resumeLock=false,focus=null;
  let entry,falling=0;
  const input=controls(canvas,save,audio,{
    playing:()=>!mode&&!moving&&!falling,menu:()=>mode,command,dash,focus:faceGoal,bindInput:ui.bindInput,
    jump:()=>queueJump(hero),slide:()=>queueSlide(hero),
    look:(turn,tilt)=>{focus=null;rig.look(hero,turn,tilt);},
    clear:()=>{
      focus=null;hero.swing=hero.jumpQueue=hero.slideQueue=0;cone.active=false;
      toolSwap=0;audio.setSlide(0);gems.release();
    }
  });
  const distance=n=>Math.hypot(n.x-hero.x,n.z-hero.z);
  const cooldown=()=>1.32/(1+stat(3)/100);
  const clearInput=()=>input.reset();
  function persist(){
    if(!write(save)&&!lost){
      lost=true;ui.toast('Local saving unavailable in this window',4);
    }
    dirty=false;
  }
  function loadCave(){
    clearInput();hideCountdown();
    if(world){
      scene.remove(world.root,...nodes.map(n=>n.mesh));world.dispose();releaseNodes(nodes);
    }
    nodes=buildNodes(save.cave);
    nodes.forEach(initPuzzle);
    world=createWorld(save.cave,nodes);
    obstacles=world.islands.map(([x,z,r])=>[x,z,r*1.31+.22]).concat(world.props);
    scene.add(world.root,...nodes.map(n=>n.mesh));
    for(const f of Object.values(fx))if(f.floor)drapeBillboard(f,save.cave);
    nodes.filter(n=>n.kind).forEach((n,i)=>arcs[i].place(n,3.53,ground));
    spots.reset();marker.hide();shopping=false;
    gems.clear(save.cave,ground);audio.setCave(save.cave);
    scene.fog.color.setRGB(...rgb(caves[save.cave].mist,.48),'srgb');
    resetMotion(hero);
    Object.assign(hero,{x:-1.52,z:1.17,swing:0});
    shake=gain=gainAge=boost=emptySwings=0;lastBreak=-100;marking=false;selected=-1;
    done=cleared(save);$('gain').textContent='';
    rig.reset();
    if(nodes[0].kind){
      // Jade Hollow and Echo Ruins start on the other side of the gallery.
      const n=nodes[1],d=distance(n);
      hero.x=n.x+(hero.x-n.x)*4.49/d;
      hero.z=n.z+(hero.z-n.z)*4.49/d;
      rig.face(hero,n);hero.pitch=.014;
    }
    else{
      hero.yaw=bearing(hero,nodes[0])-.065;
      hero.pitch=.016;
    }
    hero.floor=ground(hero.x,hero.z);
    entry={x:hero.x,z:hero.z,yaw:hero.yaw,pitch:hero.pitch,floor:hero.floor};
    ui.refresh();
  }
  function open(page){
    if(page&&!mode)resumeLock=input.captured();
    clearInput();mode=page;ui.show(page);
    if(page)input.release();
    else{
      canvas.focus({preventScroll:true});
      if(resumeLock)input.capture();
      resumeLock=false;
    }
    audio.setPaused(['pause','confirm','bindings'].includes(mode)||document.hidden);
    if(dirty)persist();
  }
  function transfer(fn){
    moving=true;clearInput();$('curtain').classList.add('fade');
    setTimeout(()=>{
      fn();moving=false;last=performance.now();
      if(!mode)frame(.001);
      requestAnimationFrame(()=>$('curtain').classList.remove('fade'));
    },220);
  }
  // Trading uses a broad area in front of the stall. Equipment requires a
  // direct look at the animated shopkeeper, even with an empty backpack.
  function facingKeeper(){
    const p=keeperPoint(camp),x=p.x-hero.x,y=p.y-eyeHeight(hero),z=p.z-hero.z;
    const along=(x*sin(hero.yaw)+z*cos(hero.yaw))*cos(hero.pitch)+y*sin(hero.pitch);
    return along>0&&x*x+y*y+z*z-along*along<.7**2;
  }
  function sellPack(){
    const cash=saleValue(save);
    save.coins+=cash;save.earned+=cash;save.count=save.value=0;
    gain=gainAge=0;$('gain').textContent='';ui.refresh();persist();
    ui.toast('Sold for '+number(cash)+' coins!',1.9);audio.play('sell');
    gems.burst(hero.x+sin(hero.yaw)*1.65,hero.z+cos(hero.yaw)*1.65,1.17,0xffc634,32,.52);
    gems.ring(hero.x,hero.z,0xffc22f);
    ui.float('+'+number(cash),innerWidth*.5,innerHeight*.34,'#ffda62');
    return cash;
  }
  function command(id,n){
    if(moving||falling&&!mode&&id!=='pause'&&id!=='audio')return;
    if(id==='bindingsChanged'){persist();ui.relabel();audio.play('click');return;}
    if(id==='fullscreenFailed'){ui.toast('Fullscreen is unavailable in this window');return;}
    if(id==='close'&&mode==='bindings'){open('pause');audio.play('click');return;}
    if(id==='close'||id===mode){open('');audio.play('click');return;}
    if(id==='audio'){
      save.muted=!save.muted;audio.setMuted(save.muted);persist();ui.refresh();audio.play('click');
    }else if(['pause','caves','confirm','journal','bindings'].includes(id)){
      audio.play('click');open(id);
      if(id==='pause'&&n===true)resumeLock=true;
    }else if(id==='trial'&&mode==='journal'&&cleared(save)){
      open('');
      if(trial.active){trial.active=false;ui.refresh();ui.toast('Time trial ended');}
      else transfer(()=>{
        Object.assign(trial,{active:true,ms:0,record:false,values:[0,0,0]});
        loadCave();marking=true;audio.play('travel');
      });
    }else if(['steady','inverted','radar'].includes(id)){
      save[id]=!save[id];persist();ui.show(mode);
    }else if(id==='sensitivity'||id==='fov'){
      save[id]=n;persist();
    }else if(id==='selectQuest'&&!mode){
      const off=marking&&questIndex()===n&&!shopping;
      shopping=false;focus=null;marking=!off;selected=off?-1:n;
      audio.play('click');
    }else if(id==='track'){
      shopping=false;selected=-1;focus=null;
      if(mode==='journal'){open('');marking=true;}else marking=!marking;
      audio.play('click');if(!marking)ui.toast('Tracker off',.9);
    }else if(id==='shopRoute'&&!mode&&!atShop()){
      shopping=!shopping;focus=null;
      ui.toast(shopping?'Follow the lights to the shop':'Shop trail off',1.5);
    }else if(id==='sell'&&!mode&&atShop()){
      const owner=facingKeeper();
      const cash=save.count?sellPack():0;
      if(owner){
        open('upgrades');
        if(cash)ui.receipt(cash);
        else audio.play('click');
      }else if(!cash)ui.toast('Aim at the shopkeeper for upgrades',1.6);
    }else if(id==='buy'&&mode==='upgrades'&&atShop()){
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
      trial.active=false;Object.assign(save,defaults(),{bindings:save.bindings});winTimer=0;audio.setMuted(false);persist();open('');
      transfer(loadCave);
    }
  }

  function suspend(){
    clearInput();
    if(dirty)persist();
    if(!mode&&!moving)open('pause');
    audio.setPaused(true);
  }
  addEventListener('blur',suspend);
  addEventListener('focus',()=>audio.setPaused(['pause','confirm','bindings'].includes(mode)));
  addEventListener('pagehide',()=>{if(dirty)persist();});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)suspend();
    else audio.setPaused(['pause','confirm','bindings'].includes(mode));
    last=performance.now();
  });

  function nearest(reach,test=()=>true){
    let best=null;
    for(const n of nodes){
      if(!n.hp||n.growth<.9||!test(n))continue;
      const d=distance(n);
      if(d<reach){best=n;reach=d;}
    }
    return best;
  }

  function collision(x,z,visit){
    for(const n of nodes)if(n.hp&&n.growth>.18&&visit(n.x,n.z,n.kind?2.2:1.64*n.s+.42,n))return true;
    for(const [ox,oz,r] of obstacles)if(visit(ox,oz,r))return true;
    return visit(clamp(x,campX-1.87,campX+1.87),clamp(z,campZ-1.26,campZ+1.38),.85);
  }
  function blocked(x,z,margin){
    if(!isInside(save.cave,x,z)||isPit(save.cave,x,z,.36+margin))return true;
    // Check the actual drop at the cliff, including its tapered ends.
    // Keep enough room for a walking turn on either side of the lip.
    for(const [cx,cz,nx,nz,width] of ledges[save.cave]){
      const dx=x-cx,dz=z-cz,along=dx*nz-dz*nx,r=.32+margin;
      if(Math.abs(dx*nx+dz*nz)>r||Math.abs(along)>width+r)continue;
      const t=Math.sign(along)*Math.max(0,Math.abs(along)-r);
      const u=cx+nz*t,v=cz-nx*t;
      if(ground(u+nx*.01,v+nz*.01)-ground(u-nx*.01,v-nz*.01)>.12)return true;
    }
    return collision(x,z,(ox,oz,r)=>(ox-x)**2+(oz-z)**2<(r+margin)**2);
  }
  function questIndex(){
    if(selected>=0)return selected;
    const g=trial.active?routes[save.cave]:caves[save.cave].goal;
    const r=trial.active?trial.values:save.records[save.cave];
    return r[0]<g[0]?0:r[1]<g[1]?1:2;
  }
  // Pick a real loose gem and keep it selected as the player approaches.
  // When none remain, the packing quest leads to another mineral deposit.
  let loose=null;
  function objective(){
    if(focus?.hp&&input.key('focus'))return focus;
    const index=questIndex();
    if(index===2){
      if(!loose||loose.pull||!gems.items.includes(loose)){
        let best=Infinity;loose=null;
        for(const gem of gems.items){
          if(!gem.worth||gem.pull)continue;
          const d=(gem.x-hero.x)**2+(gem.z-hero.z)**2;
          if(d<best){best=d;loose=gem;}
        }
      }
      if(loose)return loose;
    }
    return nearest(Infinity,n=>index===0?n.kind:index===1?n.tier===2:!n.kind);
  }
  function faceShop(){
    const nearEdge=blocked(hero.x,hero.z,.22);
    const target=guide.path.find(p=>distance(p)>(nearEdge?.23:.68))||counter;
    hero.yaw=bearing(hero,target);
    hero.pitch=-.48;
  }
  function faceGoal(){
    if(shopping){faceShop();return;}
    if(atShop()){
      const p=keeperPoint(camp);
      focus=null;hero.yaw=bearing(hero,p);
      hero.pitch=Math.atan2(p.y-eyeHeight(hero),distance(p));
      return;
    }
    marking=true;
    focus=aim.inRange&&aim.node?.puzzle?.arc?aim.node:objective();
    if(focus&&!focus.mesh){
      hero.yaw=bearing(hero,focus);
      hero.pitch=clamp(Math.atan2(focus.y-eyeHeight(hero),distance(focus)),-1.47,1.47);
      focus=null;
    }else if(focus)rig.face(hero,focus);
  }
  function dash(){
    if(hero.cd>0||mode||moving)return;
    const [right,forward]=input.axes();
    let [dx,dz]=direction(hero.yaw,right,forward);
    if(!right&&!forward){
      const n=aim.node;
      const yaw=n?.kind&&aim.distance<6.38?bearing(hero,n):hero.yaw;
      dx=sin(yaw);dz=cos(yaw);
    }
    if(startDash(hero,dx,dz,cooldown())){
      audio.play('dash');gems.ring(hero.x,hero.z,0x6ee1ff,3.4);
    }
  }
  const terrain={collision,bounds,groundY:ground,
    pit:(x,z)=>pits[save.cave].find(([cx,cz,r])=>(cx-x)**2+(cz-z)**2<r*r),
    wall:(x,z)=>wallContact(save.cave,x,z),
    get ledges(){return ledges[save.cave];},
    constrain:(x,z)=>constrain(save.cave,x,z),emit(event,value){
    if(event==='wall'){
      audio.play('jump');
      gems.burst(hero.x-hero.kickX*.24,hero.floor+hero.height+.32,hero.z-hero.kickZ*.24,0x78ebff,11,.46);
      return;
    }
    if(event==='impact'){respond(value,dashPuzzle(value));return;}
    if(event==='land'||event==='slide'){
      gems.burst(hero.x,hero.z,hero.floor+.12,event==='slide'?0x6ee1ff:0xd4c6a1,7,.33);
    }
    audio.play(event,value);
  }};
  function move(dt){
    input.update(dt);
    if(!input.key('focus')||!focus?.hp)focus=null;
    const [right,forward]=input.axes();
    if(shopping&&input.key('focus'))faceShop();
    advance(hero,dt,{right,forward,jump:input.jump(),run:RUN*(1+stat(3)/100),focus},terrain);
    if(hero.dash)gems.burst(hero.x,hero.z,hero.floor+hero.height+.39,0x66dcff,2,.55);
    if(focus)rig.face(hero,focus);
  }
  function vacuum(dt){
    const held=input.vacuum();
    if(held){
      // Suction interrupts even a wound-up strike. Consume taps made while
      // the vacuum is held so putting it away cannot fire a delayed strike.
      hero.swing=0;input.takePress();
    }
    toolSwap=clamp(toolSwap+(held?4:-4)*dt);
    const active=held&&toolSwap===1;
    if(toolSwap>0)pose(dt,active);
    boost=Math.max(0,boost-dt);
    setCone(cone,hero.x,hero.z,hero.yaw,reach(save.levels[2]),stat(2),active,boost>0,hero.pitch,camera.position.y,camera,hands.nozzle);
    audio.setVacuum(active,boost>0);
  }
  function shatter(n,bonus=false){
    lastBreak=time;n.spot=null;n.hp=0;n.flash=0;n.respawn=(n.kind?23:17)+Math.random()*8;n.growth=0;n.mesh.visible=false;
    gems.scatter(n);shake=.19;audio.play('break');
    if(!bonus)ui.float(n.color[3],innerWidth*.5,innerHeight*.415,'#'+n.color[2].toString(16).padStart(6,'0'));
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
        ui.toast('Aim down and hold '+ui.control('vacuum','the vacuum')+' to collect',4.2);
      }
    }
    ui.refresh();dirty=true;
  }
  function respond(n,event,critical=false){
    if(!event)return;
    ui.impact(critical?'critical':event);
    if(event==='blocked'){
      audio.play('shield');n.puzzle.blocked=.45;
      return;
    }
    if(event==='opened'||event==='progress'){
      audio.play('crack');shake=.085;gems.ring(n.x,n.z,0x6bfab4,4.72);
      gems.burst(n.x,n.z,n.y+1.26,0x78ffd1,15,.68);
      return;
    }
    shake=critical?.116:.072;n.flash=.79;emptySwings=0;
    if(critical){
      audio.play('critical');
      shiftSpot(n,blocked);
    }
    const pt=aim.point;
    if(!n.kind)n.mesh.worldToLocal(n.mesh.material.uniforms.impact.value.copy(pt));
    gems.burst(pt.x,pt.z,pt.y,critical?0xffb52a:n.color[1],critical?26:15,.72);
    if(n.hp<=0)shatter(n);
    else if(!critical)audio.play('hit');
  }
  function strike(dt){
    const n=aim.inRange?aim.node:null;
    if(hero.swing===0){
      if(!input.mine())return;
      const press=input.takePress();
      if(!n&&time-lastBreak<2&&!press)return;
      if(n?.kind&&!press&&(!n.puzzle.ready&&n.kind==='totem'||n.puzzle.blocked>0))return;
      hero.swing=.001;audio.play('swing');
    }
    const prev=hero.swing;
    hero.swing+=dt*(1+stat(4)/100)/.49;
    if(prev<.49&&hero.swing>=.49){
      if(n?.hp){
        const critical=spots.hot,damage=stat(0)*(critical?2:1);
        if(n.kind)respond(n,strikePuzzle(n,hero,damage),critical);
        else{n.hp=Math.max(0,n.hp-damage);respond(n,'hit',critical);}
      }else if(++emptySwings%4===1)ui.toast(aim.node?'Move closer to mine':'Aim at a crystal or relic',1.3);
    }
    if(hero.swing>=1)hero.swing=0;
  }
  function pickup(worth){
    save.count++;save.gems++;save.records[save.cave][2]++;if(trial.active)trial.values[2]++;save.value+=worth;dirty=true;
    gain++;gainAge=1.25;lastPickup=time;audio.play('collect');
    if(save.gems===1)ui.toast('Follow the shop marker to sell your gems',3.4);
    if(save.count>=stat(1)){
      ui.toast('Backpack full!  ·  Sell at the shop',4);audio.play('full');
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
    else ui.toast('Cave seal earned!  ·  '+ui.control('caves','Open Caves','Open the map with '),4);
    persist();
  }
  function renderHud(dt){
    const n=aim.node?.hp?aim.node:null;
    ui.health(n,aim.distance,aim.inRange,hero);
    const facing=(x,z,range,width)=>{
      const dx=x-hero.x,dz=z-hero.z,forward=dx*sin(hero.yaw)+dz*cos(hero.yaw);
      return forward>0&&forward<range&&Math.abs(dx*cos(hero.yaw)-dz*sin(hero.yaw))<width&&
        Math.abs(camera.position.y+Math.tan(hero.pitch)*forward-1.82)<1.88;
    };
    const shop=atShop();
    if(shop)shopping=false;
    ui.shop(shop,shopping,signed(hero.yaw-bearing(hero,counter)),distance(counter),shop&&facingKeeper());
    const lift=!n&&(save.cave===0||save.cave===6)&&facing(.65,-8.76,5.2,1.62);
    $('lift').hidden=!lift;
    gainAge=Math.max(0,gainAge-dt);
    if(gainAge>0){
      $('gain').textContent='+'+number(gain);
      $('gain').style.opacity=clamp(gainAge*3);
    }else if(gain){gain=0;$('gain').textContent='';}
    if(trial.active)ui.timer();
    const goal=marking&&!shopping?objective():null;
    const full=save.count>=stat(1);
    ui.questSelection(marking?questIndex():-1);
    marker.update(time,hero,full?stall:goal);
    guide.update(time,hero,shopping?counter:goal,fx,ground);
    if(marking&&!shopping){
      if(goal)ui.track(goal.mesh?goal.color[3]:'Loose gems',signed(hero.yaw-bearing(hero,goal)),distance(goal));
      else ui.track('Regrowing…',0,0);
    }else $('tracker').hidden=true;
    $('radar').hidden=!save.radar;
    if(save.radar)radar.draw(time,hero,nodes,obstacles,gems.items,shopping?counter:goal,cone,save.cave);
    $('vacuum').classList.toggle('active',cone.active);
    $('reticle').classList.toggle('suction',cone.active);
    $('smash').classList.toggle('active',hero.swing>0);
    $('dash').classList.toggle('cool',hero.cd>0);
    $('touchDash').classList.toggle('cool',hero.cd>0);
    $('touchTrack').classList.toggle('tracking',marking);
    $('dash').style.setProperty('--ready',100*(1-hero.cd/cooldown())+'%');
    $('surge').classList.toggle('powered',boost>0);
    ui.motion(hero);
    $('shade').style.opacity=save.steady?0:Math.max(rig.dash,.5*rig.rush);
  }
  function pose(dt,vacuum){
    hands.update({time,dt,walk:hero.walk,stride:rig.stride,swing:hero.swing,vacuum,toolSwap,
      reflectionColor:aim.node?.color[1]??caves[save.cave].mist,
      reflectionStrength:.23+clamp(1.35-aim.distance*.17)+shake*6,
      slide:hero.low,rise:hero.vy/JUMP_SPEED,land:hero.land,rush:rig.rush,lean:rig.lean,
      dash:hero.dash/DASH_TIME,level:save.levels[0],boost,turn:rig.turn,tilt:rig.tilt,steady:save.steady,aspect:camera.aspect});
    rig.turn=rig.tilt=0;
  }
  function draw(){
    renderer.render(scene,camera);
    hands.render(renderer);
  }
  function hideCountdown(){
    falling=0;$('respawn').hidden=true;
    document.body.classList.remove('falling');
  }
  function startFall(){
    clearInput();
    if(dirty)persist();
    shopping=false;spots.reset();marker.hide();lines.mesh.visible=false;
    falling=3;
    document.body.classList.add('falling');
    $('respawn').hidden=false;
    fallFrame(0);
  }
  function fallFrame(elapsed){
    // Run on unpaused wall time, independently of the physics timestep cap.
    falling-=elapsed;
    if(falling<=0){
      hideCountdown();clearInput();
      resetMotion(hero);Object.assign(hero,entry);
      rig.reset();shake=gain=gainAge=0;$('gain').textContent='';
      frame(.001);
      return;
    }
    const age=3-falling,dark=clamp((age-.07)/.57);
    $('seconds').textContent=String(Math.ceil(falling));
    $('respawn').style.setProperty('--left',100*falling/3+'%');
    $('respawn').style.setProperty('--dark',dark);
    if(dark===1)return;
    // Continue the actual trajectory without pulling the camera to the center.
    camera.position.set(hero.x,eyeHeight(hero)+hero.vy*age-15*age*age,hero.z);
    camera.rotation.set(hero.pitch,hero.yaw+Math.PI,0,'YXZ');
    renderer.render(scene,camera);
  }
  function frame(dt){
    time+=dt;shake*=Math.exp(-dt*13);
    for(const effect of Object.values(fx))effect.clear();
    move(dt);
    if(hero.fallen){startFall();return;}
    rig.update(dt,hero,shake,save);
    lines.update(dt,hero,camera,rig,save.steady);
    audio.setSlide(hero.slide?hero.low:0);
    const x=hero.x,z=hero.z;
    aim.cast(camera,hero,nodes,obstacles,camp.root.position,ground,terrain.pit);
    vacuum(dt);
    let a=0;
    for(const n of nodes)if(n.kind){
      const visible=n.hp&&n.growth>.9;
      if(visible)respond(n,tickPuzzle(n,dt,hero,cone));
      const q=n.puzzle;
      arcs[a++].show(visible&&q.arc>0,q.angle,q.arc,time,q.ready?0x62ffad:0xffbd50);
    }
    spots.update(time,dt,hero,camera,nodes,aim,toolSwap,fx);
    if(!toolSwap){strike(dt);pose(dt,false);}
    const old=save.count;
    gems.update(time,dt,hero,cone,stat(1)-old,pickup,camera,hands.nozzle);
    if(save.count!==old)ui.count();
    if(dirty){checkGoals();if(time-lastPickup>.18)persist();}
    camp.update(time,hero.x-campX,hero.z-campZ);animateNodes(nodes,fx,time,dt,x,z);world.update(time,x,z,fx,camera.position.y);
    const lx=x+sin(hero.yaw)*1.67,lz=z+cos(hero.yaw)*1.67;
    fx.pool.add(lx,ground(lx,lz)+.048,lz,3.6,3.1,0xffcb6b,.185);
    renderHud(dt);
    for(const effect of Object.values(fx))effect.sync();
    draw();
    if(winTimer>0&&(winTimer-=dt)<=0){open('win');audio.play('win');}
  }
  let last=performance.now();
  function tick(now){
    if(now<=last){requestAnimationFrame(tick);return;}
    const elapsed=now-last,dt=clamp(elapsed*.001,.0001,.058);last=now;
    if(trial.active&&!moving&&!mode&&!document.hidden)trial.ms+=elapsed;
    if(!moving&&!mode&&!document.hidden){
      if(falling)fallFrame(elapsed*.001);
      else frame(dt);
    }
    requestAnimationFrame(tick);
  }
  addEventListener('resize',()=>{if(mode){pose(0,false);draw();}});
  loadCave();frame(.01);$('loading').remove();last=performance.now();requestAnimationFrame(tick);
}
try{start();}catch(error){
  $('loading').innerHTML='Crystal Cavern<small>Could not start 3D graphics. Enable hardware acceleration in Edge or Chrome and try again.</small>';
  console.error(error);throw error;
}
