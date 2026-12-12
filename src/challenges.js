import {clamp,sin,cos,TAU} from './graphics.js';

// A completed interaction either exposes the ore for normal mining or removes one armor layer.
export function initPuzzle(n){
  if(!n.kind)return;
  const patterns=[['Pick','Dash','Suction'],['Dash','Suction','Pick'],['Suction','Dash','Pick'],['Dash','Pick','Suction']];
  n.puzzle={
    phase:0,ready:false,charge:0,angle:n.seed%TAU,cycle:(n.seed*.53)%3.2,
    exposed:0,blocked:0,layers:0,step:0,pattern:patterns[(n.seed+n.x|0)&3],
    latched:false,arc:0,hint:'',status:'',timed:false
  };
}
export function inCone(cone,x,z){
  if(!cone.active)return false;
  const dx=x-cone.x,dz=z-cone.z,sq=dx*dx+dz*dz;
  return sq<=cone.range*cone.range && dx*cone.dx+dz*cone.dz>=cone.limit*Math.sqrt(sq);
}
export function setCone(c,x,z,yaw,range,degrees,active,boosted){
  c.active=active;c.boosted=boosted;
  c.x=x;c.z=z;c.dx=sin(yaw);c.dz=cos(yaw);c.yaw=yaw;
  c.range=range*(boosted?1.28:1);
  c.half=(degrees+(boosted?26:0))*Math.PI/360;
  c.limit=cos(c.half);
  return c;
}
const facing=(n,hero)=>Math.atan2(hero.x-n.x,hero.z-n.z);
function side(n,hero){
  return cos(facing(n,hero)-n.puzzle.angle)>=cos(n.puzzle.arc);
}
function advanceTotem(q,move){
  if(move!==q.pattern[q.step]){q.step=0;q.blocked=.48;return 'blocked';}
  q.step++;
  if(q.step===3){q.ready=true;return 'opened';}
  return 'progress';
}
export function tickPuzzle(n,dt,hero,cone){
  const q=n.puzzle;
  q.blocked=Math.max(0,q.blocked-dt);
  q.exposed=Math.max(0,q.exposed-dt);
  q.cycle+=dt;
  const close=Math.hypot(hero.x-n.x,hero.z-n.z)<3.75;
  const suction=inCone(cone,n.x,n.z);
  const wasReady=q.ready;
  q.arc=0;q.timed=false;
  let event='';
  switch(n.kind){
    case 'crate':
      q.hint=q.ready?'Smash the wood':'Space · Dash into the lock';
      break;
    case 'vent':
      if(q.exposed===0){
        q.charge=clamp(q.charge+dt*(suction?.78:-.32));
        if(q.charge>=1)q.exposed=5;
      }else q.charge=q.exposed/5;
      q.ready=q.exposed>0;q.timed=true;
      q.hint=q.ready?'Cooled · Smash now':'Vacuum to cool';
      break;
    case 'pod':
      if(q.layers>0)q.arc=1.16;
      q.ready=!q.layers||side(n,hero);
      q.hint=(q.ready?'Strike the pod':'Circle to the marked side')+' · '+q.layers+'/3';
      break;
    case 'orb':
      q.cycle%=3.5;
      q.ready=q.cycle>=1.85;
      q.charge=q.ready?(3.5-q.cycle)/1.65:q.cycle/1.85;
      q.timed=true;q.hint=q.ready?'Open · Strike now':'Wait for green';
      break;
    case 'fossil':
      q.ready=q.exposed>0;q.timed=true;q.charge=q.exposed/3.5;
      q.hint=(q.ready?'Hit before it freezes':'Dash to crack the ice')+' · '+q.layers+'/3';
      break;
    case 'clam':
      q.charge=clamp(q.charge+dt*(suction?1.08:-2.8));
      q.ready=suction&&q.charge>=.93;q.timed=true;
      q.hint=q.ready?'Keep suction · Press F':'Hold suction on the pearl';
      break;
    case 'gear':
      q.angle+=dt*.87;
      q.arc=1.03;q.ready=side(n,hero);
      q.hint=(q.ready?'Unscrew with a hit':'Follow the gold arc')+' · '+q.layers+'/4';
      break;
    case 'coil':
      q.cycle%=3.65;
      q.ready=q.exposed>0;q.timed=true;
      q.charged=q.cycle>=2.13;
      q.charge=q.ready?q.exposed/4.4:q.charged?(3.65-q.cycle)/1.52:q.cycle/2.13;
      q.hint=q.ready?'Grounded · Smash now':q.charged?'Space · Dash now!':'Wait for green, then dash';
      break;
    case 'totem':
      if(!suction)q.latched=false;
      if(!q.ready&&close&&suction&&!q.latched){
        q.latched=true;event=advanceTotem(q,'Suction');
      }
      q.hint=q.ready?'Unsealed · Smash':q.pattern.map((s,i)=>i<q.step?'✓':i===q.step?'['+s+']':s).join('  ');
      break;
    case 'heart':
      if(q.phase===1){
        q.charge=clamp(q.charge+dt*(suction?1:-.24));q.timed=true;
        if(q.charge>=1){q.phase=2;q.angle=facing(n,hero)+Math.PI*.66;}
      }
      if(q.phase===2)q.arc=1.17;
      q.ready=q.phase===2&&side(n,hero);
      q.hint=(q.ready?'Strike the heart':['Dash into the chains','Vacuum the veil','Move into the arc'][q.phase])+' · '+q.layers+'/3';
      break;
  }
  if(!wasReady&&q.ready&&close&&!event)event='opened';
  if(q.blocked>0&&n.kind==='totem')q.hint='Try the sequence again';
  return event;
}
export function dashPuzzle(n){
  const q=n.puzzle;
  if(n.kind==='totem'&&!q.ready)return advanceTotem(q,'Dash');
  if(n.kind==='crate'&&!q.ready){q.ready=true;return 'opened';}
  if(n.kind==='fossil'){q.exposed=3.5;return 'opened';}
  if(n.kind==='coil'&&!q.ready){
    if(!q.charged){q.blocked=.4;return 'blocked';}
    q.exposed=4.4;return 'opened';
  }
  if(n.kind==='heart'&&q.phase===0){q.phase=1;q.charge=0;return 'progress';}
  return '';
}
export function strikePuzzle(n,hero,damage){
  const q=n.puzzle;
  if(n.kind==='totem'&&!q.ready)return advanceTotem(q,'Pick');
  if(!q.ready){
    if(n.kind==='orb')q.cycle=0;
    q.blocked=.43;return 'blocked';
  }
  const layers={pod:3,fossil:3,gear:4,heart:3}[n.kind];
  if(layers){
    q.layers++;
    n.hp=Math.ceil(n.max*(layers-q.layers)/layers);
    q.angle=n.kind==='gear'?q.angle+Math.PI*.69:facing(n,hero)+Math.PI;
    q.ready=false;q.exposed=0;q.phase=0;q.charge=0;
  }else n.hp=Math.max(0,n.hp-damage);
  return n.hp===0?'broken':'hit';
}
