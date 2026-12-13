// Balance estimates, not player telemetry. Run with python tests/economy.py.
import {Scene} from 'three';
import {random} from '../src/graphics.js';
import {tools,saleValue,reach} from '../src/progress.js';
import {caves,routes,medal} from '../src/expedition.js';
import {buildNodes,releaseNodes} from '../src/crystals.js';
import {GemField} from '../src/gems.js';
import {setCone} from '../src/suction.js';
import {RUN} from '../src/movement.js';
import {layers} from '../src/balance.js';

const oldPack={
  cost:[300,1050,3000,9600,24500,95000,325000,1100000,3200000,9000000],
  power:[500,950,1600,2600,4100,6800,8700,10800,13200,16000,20000]
};
const oldGold=[40,55,65,65,65,65,60,70,70,90];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const trials=256;
const runs=fn=>Array.from({length:trials},(_,i)=>fn(random(18975+i*718)));
const quantile=(values,q=.5)=>[...values].sort((a,b)=>a-b)[Math.floor(values.length*q)];

// Miners reserve 10-22% of sales for bags, 50-65%
// for entry fees and the remainder for other upgrades. Finish each seal and
// bank the next fee. Use identical loot streams to isolate backpack effects.
function campaign(maps,pack,rng){
  let budget=0,fees=0,level=0;
  const bagShare=.10+.12*rng(),feeShare=.5+.15*rng();
  return maps.map((nodes,i)=>{
    const [relics,rares,target]=caves[i].goal,price=caves[i+1]?.price||0;
    const relic=nodes.filter(n=>n.kind),rare=nodes.filter(n=>n.tier===2);
    const roll=list=>list[Math.floor(rng()*list.length)];
    let packed=0,value=0,loads=0,gems=0;
    // Assume one lens purchase every other gallery.
    const quote=()=>saleValue({value,levels:[0,0,0,0,0,Math.floor(i/2)]});
    function sell(){
      const payout=quote();
      fees+=feeShare*payout;budget+=bagShare*payout;
      while(level<pack.cost.length&&budget>=pack.cost[level])budget-=pack.cost[level++];
      value=packed=0;loads++;
    }
    for(let j=0;;j++){
      // Quota first, then a mix of random deposits. Revisit after regrowth.
      const n=roll(j<relics?relic:j<relics+rares?rare:nodes);
      let left=Math.round(n.count*(.65+.35*rng()));
      while(left){
        const grab=Math.min(left,pack.power[level]-packed);
        packed+=grab;gems+=grab;left-=grab;value+=grab*n.worth;
        if(packed===pack.power[level])sell();
      }
      if(j+1>=relics+rares&&gems>=target&&fees+quote()*feeShare>=price){
        if(packed)sell();
        fees-=price;
        return {level,loads,capacity:pack.power[level]};
      }
    }
  });
}

// Sample actual particle capture with a stationary 1.25 s sweep across a
// shattered vein, including the .25 s equip delay. No surge or free crits.
function sweep(n,level){
  const blank={add(){}};
  const field=new GemField(new Scene(),{star:blank,glow:blank,shadow:blank,circle:blank});
  field.air=[];
  const hero={x:0,z:0},cone={};
  let gems=0;
  for(let j=0;j<8;j++){
    field.clear();
    field.scatter({...n,x:0,z:3.8,y:0});
    for(let f=0;f<75;f++){
      setCone(cone,0,0,.38*Math.sin(f/12),reach(level),tools[2].power[level],f>=15,false,-.35);
      field.update(f/60,1/60,hero,cone,1000,()=>gems++);
    }
  }
  return gems/(8*n.count);
}

// Estimate time on a clean run. Use actual health, armor gates, gear,
// puzzle timing, nearest-target distances and measured pickup efficiency.
// Movement averages running speed plus occasional dash/slide gains. Account
// for detours and aiming time, excluding falls, misses and menu time.
function trial(nodes,i,gear,capture,rng){
  const [pick,bag,,boots,gloves]=gear.map((level,j)=>tools[j].power[level]);
  const run=RUN*(1+boots/100),speed=run*(1+.45*rng());
  const swing=.49/(1+gloves/100),dash=1.32/(1+boots/100);
  const [relics,rares,target]=routes[i],todo=[0,0,rares,relics];
  let time=0,gems=0,hero={x:-1.52,z:1.17};
  if(nodes[0].kind){
    const a=nodes[1],scale=4.49/distance(hero,a);
    hero={x:a.x+(hero.x-a.x)*scale,z:a.z+(hero.z-a.z)*scale};
  }
  // A practiced player still has to find a target and aim manually on
  // every approach. Vary pace between players and between targets.
  const aim=.28+.65*rng();
  const options=nodes.slice();
  while(todo[2]||todo[3]||gems<target){
    const candidates=options.filter(n=>todo[2]||todo[3]?todo[n.tier]:!n.kind);
    const n=candidates.sort((a,b)=>distance(hero,a)-distance(hero,b))[0];
    options.splice(options.indexOf(n),1);
    if(todo[n.tier])todo[n.tier]--;
    const d=distance(hero,n);
    time+=Math.max(0,d-2.5)*(1+.32*rng())/speed+aim+.25*rng();
    hero=n;
    const count=layers[n.kind]||1;
    const hits=Math.ceil(n.hp/count/pick);
    time+=count*(hits-.51)*swing+(count-1)*aim*.5;
    // Repeated gates cannot be skipped by dealing extra damage.
    switch(n.kind){
      case 'crate': time+=.22;break;
      case 'vent': time+=.5+1/.78;break;
      case 'pod': time+=2*(2.4*(Math.PI-1.16)/run+.18);break;
      case 'orb': time+=Math.max(0,3.5*rng()-1.65)+1.85*Math.floor((hits-1)*swing/1.65);break;
      case 'fossil': time+=.22+2*Math.max(.22,dash-(hits-.51)*swing);break;
      case 'clam': time+=(.5+1/.94)*Math.ceil(hits/Math.max(1,Math.floor(1.32/swing)));break;
      case 'gear': time+=(4*2.4*1.45)/run+.45;break;
      case 'coil': time+=.22+Math.max(0,3.65*rng()-1.52);break;
      case 'totem': time+=.5+.22+swing+1.5*aim;break;
      case 'heart': time+=3*(.22+.5+1+2.4*(Math.PI*.66-1.17)/run+.18);break;
    }
    if(gems<target){
      const gain=Math.max(1,Math.round(n.count*capture*(.9+.2*rng())));
      time+=1.25+.25*rng();
      if(Math.floor(gems/bag)!==Math.floor(Math.min(gems+gain,target-1)/bag))
        time+=2*distance(hero,{x:-5.2,z:-1.25})/speed+.4;
      gems+=gain;
    }
  }
  return time;
}

window.simulate=()=>{
  const maps=caves.map((_,i)=>buildNodes(i));
  const output=['Median trips, upgrade count and capacity at each departure'];
  const [before,after]=[oldPack,tools[1]].map(pack=>runs(rng=>campaign(maps,pack,rng)));
  for(const [i,c] of caves.entries()){
    const rows=[before,after].map(data=>['loads','level','capacity'].map(k=>quantile(data.map(run=>run[i][k]))));
    output.push(c.name+'   '+rows.join(' -> '));
  }
  output.push('Trial estimates in seconds. Low, mid and max gear p10/50/90, old gold %, new G/S/B %.');
  const captures=[0,5,tools[2].cost.length].map(level=>sweep(maps[0][0],level));
  output.push('Capture per sweep '+captures.map(x=>x.toFixed(3)));
  for(const [i,nodes] of maps.entries()){
    const stats=[[i,0,0,0,0],[i+2,4,5,4,4],tools.slice(0,5).map(tool=>tool.cost.length)].map((levels,j)=>{
      const times=runs(rng=>trial(nodes,i,levels,captures[j],rng));
      const pct=test=>Math.round(100*times.filter(test).length/trials);
      return [.1,.5,.9].map(q=>quantile(times,q).toFixed(1)).join('/')+'  '+pct(t=>t<=oldGold[i])+
        '% -> '+['Gold','Silver','Bronze'].map(name=>pct(t=>medal(i,t*1000)===name)).join('/');
    });
    output.push(caves[i].name+' ('+routes[i][3]+'s)   '+stats.join('    '));
    releaseNodes(nodes);
  }
  return output.join('\n');
};
