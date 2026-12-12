import {Scene} from 'three';
import {setCone, inCone, initPuzzle, tickPuzzle, dashPuzzle, strikePuzzle} from '../src/challenges.js';
import {caves, canUnlock, cleared, goals, rareName} from '../src/expedition.js';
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

test('Aim, reach, cone upgrades and Prism Surge', () => {
  const yaw = -.72;
  const inside = (c, angle, distance) => inCone(c,
    5 + distance * Math.sin(yaw+angle), -3 + distance * Math.cos(yaw+angle));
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

test('Gem intake respects cone, active input and backpack capacity', () => {
  const blank = {add() {}};
  const field = new GemField(new Scene(),{star:blank, glow:blank, shadow:blank, circle:blank});
  const gem = (x,z,worth) => ({x,z,worth,age:1,delay:1,tone:[1,1,1],pull:0,
    size:.1,spin:0,settled:true,y:.1});
  field.items = [gem(0,2,1), gem(0,-1,2), gem(2,0,4), gem(0,8,8)];
  let collected = 0;
  function hold(c, space = 10) {
    for (let i=0; i<60; i++) field.update(i/60,1/60,{x:0,z:0},c,space,v=>{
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

test('Clam shuts immediately when aim leaves the pearl', () => {
  const p = puzzle('clam');
  p.tick(.4,true);
  p.blocked();
  p.tick(.6,true);
  assert(p.q.ready,'Clam open while vacuum is aimed');
  p.tick(.02,true,Math.PI);
  p.blocked();
  p.tick(.5,true);
  p.tick();
  p.blocked();
  p.tick(1,true);
  p.finish();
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

test('Echo totem checks each of four inscriptions and ignores held suction', () => {
  const patterns = new Set();
  for (let seed=0;seed<4;seed++) {
    const p = puzzle('totem',seed);
    const action = s => s==='Dash' ? p.dash() : s==='Pick' ? p.hit() : p.tick(.15,true);
    const pattern = p.q.pattern;
    patterns.add(pattern.join());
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

