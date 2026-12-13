import {volumes} from './sound.js';
import {loadBindings} from './bindings.js';
import {pickDamage} from './balance.js';
import {caves,cleared} from './expedition.js';
export const storeKey='crystalCavern.save.v1';
export const tools=[
  {name:'Pickaxe',icon:'pick',desc:'Damage / reach',cost:[350,1250,3900,11200,30000,80000,185000,425000,980000,2200000,4700000,9600000,18800000],power:pickDamage},
  {name:'Backpack',icon:'bag',desc:'Gem capacity',cost:[700,2800,10000,33000,95000,290000,980000,3000000,9000000,17000000],power:[500,750,1000,1300,1600,1950,2350,2800,3300,3850,4450]},
  {name:'Vacuum',icon:'magnet',desc:'Cone width',cost:[240,900,2700,7600,21500,68000,174000,420000,1100000,2900000,7900000],power:[44,48,52,56,60,64,68,72,76,80,84,88]},
  {name:'Trail boots',icon:'boot',desc:'Speed & dash recovery',unit:'%',cost:[680,2800,9200,32000,120000,420000,1600000,5200000],power:[0,6,12,18,24,30,36,42,48]},
  {name:'Grip gloves',icon:'glove',desc:'Swing speed',unit:'%',cost:[850,3400,14000,47000,150000,515000,1800000,6800000],power:[0,8,16,24,32,40,48,56,64]},
  {name:'Jeweler’s lens',icon:'lens',desc:'Sale bonus',unit:'%',cost:[1200,5500,18500,62500,205000,750000,2400000,7900000,14900000],power:[0,5,10,15,20,25,30,35,40,50]}
];
export const defaults=()=>({version:2,bindings:loadBindings(),coins:0,count:0,value:0,levels:tools.map(()=>0),cave:0,unlocked:0,smashes:0,gems:0,earned:0,playMs:0,bestSale:0,muted:false,volumes:volumes(),steady:false,sensitivity:100,fov:68,inverted:false,radar:true,won:false,bests:caves.map(()=>0),records:caves.map(()=>[0,0,0])});
export const number=x=>x.toLocaleString('en-US');
export const power=(save,i)=>tools[i].power[save.levels[i]];
export const saleValue=save=>Math.round(save.value*(100+power(save,5))/100);
export const reach=level=>7+level;
const nonnegative=x=>Number.isSafeInteger(x)&&x>=0;
export function restore(p){
  const save=defaults();
  if(!p||typeof p!=='object')return save;
  for(const k of Object.keys(save))if(k!=='version'&&typeof p[k]===typeof save[k]&&
    (typeof p[k]==='boolean'||nonnegative(p[k])))save[k]=p[k];
  save.volumes=volumes(p.volumes);
  save.bindings=loadBindings(p.bindings);
  save.sensitivity=Math.max(25,Math.min(save.sensitivity,250));
  save.fov=Math.max(52,Math.min(save.fov,90));
  save.levels=tools.map((tool,i)=>nonnegative(p.levels?.[i])?Math.min(p.levels[i],tool.cost.length):0);
  save.unlocked=Math.min(save.unlocked,caves.length-1);save.cave=Math.min(save.cave,save.unlocked);
  // Older backpacks held up to 20,000. Keep the entire paid-for haul until
  // the next sale. Pickup checks enforce the new limit on every new gem.
  save.count=Math.min(save.count,20000);
  if(p.version===2){
    save.bests=caves.map((_,i)=>nonnegative(p.bests?.[i])?p.bests[i]:0);
    save.records=caves.map((c,i)=>c.goal.map((_,j)=>nonnegative(p.records?.[i]?.[j])?p.records[i][j]:0));
  }else{
    // Original saves had no contracts. Honor every completed floor and the old ending.
    for(let i=0;i<save.unlocked;i++)save.records[i]=[...caves[i].goal];
    if(save.unlocked>=3){
      if(p.won)save.records[3]=[...caves[3].goal];
      else if(nonnegative(p.prisms))save.records[3][1]=p.prisms;
    }
    save.won=false;
  }
  return save;
}
// Keeping the first slot at its original key makes old expeditions available
// immediately without a migration write or a second copy to keep in sync.
const slotKeys=[storeKey,storeKey+'.2',storeKey+'.3'];
function readSlot(key){
  const raw=localStorage.getItem(key);
  if(raw===null)return null;
  try{
    const data=JSON.parse(raw);
    if(data&&typeof data==='object'&&!Array.isArray(data))
      return {save:restore(data),date:nonnegative(data.savedAt)?data.savedAt:0};
  }catch{}
  return {damaged:true};
}
export function load(){
  try{return readSlot(storeKey)?.save||defaults();}catch{return defaults();}
}
export function write(save,slot=0,date=Date.now()){
  try{
    localStorage.setItem(slotKeys[slot],JSON.stringify({...save,savedAt:date}));
    return true;
  }catch{return false;}
}

// Only retired expeditions enter the archive. Read active slots directly so
// old saves count immediately and autosaves never add the same haul twice.
const archiveKey='crystalCavern.stats.v1';
function totals(archive,slots){
  const count=n=>nonnegative(n)?n:0;
  const result={
    smashes:0,gems:0,earned:0,playMs:0,bestSale:0,upgrades:0,
    seals:caves.map(()=>false),bests:caves.map(()=>0),records:caves.map(()=>[0,0,0])
  };
  function add(source,active){
    if(!source)return;
    for(const key of ['smashes','gems','earned','playMs'])result[key]+=count(source[key]);
    result.bestSale=Math.max(result.bestSale,count(source.bestSale));
    result.upgrades+=active?source.levels.reduce((a,b)=>a+b,0):count(source.upgrades);
    caves.forEach((_,i)=>{
      const row=source.records?.[i],best=count(source.bests?.[i]);
      if(best&&(!result.bests[i]||best<result.bests[i]))result.bests[i]=best;
      // Two partially completed expeditions cannot earn a seal together.
      if(active?cleared(source,i):source.seals?.[i]===true)result.seals[i]=true;
      for(let j=0;j<3;j++)result.records[i][j]+=count(row?.[j]);
    });
  }
  add(archive,false);
  for(const entry of slots)add(entry?.save,true);
  return result;
}

export function saveLibrary(){
  // Retain a session copy even in a browser that denies access to storage.
  let available=true;
  const slots=slotKeys.map(key=>{
    try{return readSlot(key);}catch{available=false;return null;}
  });
  let archive;
  try{archive=JSON.parse(localStorage.getItem(archiveKey));}catch{}
  function retire(entry,saved){
    if(!entry?.save)return;
    archive=totals(archive,[entry]);
    if(saved){
      try{localStorage.setItem(archiveKey,JSON.stringify(archive));}catch{available=false;}
    }
  }
  function latest(){
    let selected=-1;
    slots.forEach((entry,i)=>{
      if(entry?.save&&(selected<0||entry.date>slots[selected].date))selected=i;
    });
    return selected>=0?selected:slots.findIndex(entry=>!entry);
  }
  function store(i,save,restart=false){
    if(!slotKeys[i]||slots[i]?.damaged)return false;
    const prior=slots[i];
    const date=Date.now();
    slots[i]={save:restore(save),date};
    available=write(save,i,date);
    if(restart)retire(prior,available);
    return available;
  }
  function erase(i){
    if(!slots[i])return false;
    try{localStorage.removeItem(slotKeys[i]);}catch{return false;}
    retire(slots[i],true);
    slots[i]=null;
    return true;
  }
  return {slots,latest,store,erase,allTime:()=>totals(archive,slots),get available(){return available;}};
}
