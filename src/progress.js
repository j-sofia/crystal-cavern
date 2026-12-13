import {loadBindings} from './bindings.js';
import {pickDamage} from './balance.js';
import {caves} from './expedition.js';
export const storeKey='crystalCavern.save.v1';
export const tools=[
  {name:'Pickaxe',icon:'pick',desc:'Damage',cost:[350,1250,3900,11200,30000,80000,185000,425000,980000,2200000,4700000,9600000,18800000],power:pickDamage},
  {name:'Backpack',icon:'bag',desc:'Gem capacity',cost:[300,1050,3000,9600,24500,95000,325000,1100000,3200000,9000000],power:[500,950,1600,2600,4100,6800,8700,10800,13200,16000,20000]},
  {name:'Vacuum',icon:'magnet',desc:'Cone width',cost:[240,900,2700,7600,21500,68000,174000,420000,1100000,2900000,7900000],power:[44,48,52,56,60,64,68,72,76,80,84,88]},
  {name:'Trail boots',icon:'boot',desc:'Speed & dash recovery',unit:'%',cost:[680,2800,9200,32000,120000,420000,1600000,5200000],power:[0,6,12,18,24,30,36,42,48]},
  {name:'Grip gloves',icon:'glove',desc:'Swing speed',unit:'%',cost:[850,3400,14000,47000,150000,515000,1800000,6800000],power:[0,8,16,24,32,40,48,56,64]},
  {name:'Jeweler’s lens',icon:'lens',desc:'Sale bonus',unit:'%',cost:[1200,5500,18500,62500,205000,750000,2400000,7900000,14900000],power:[0,5,10,15,20,25,30,35,40,50]}
];
export const defaults=()=>({version:2,bindings:loadBindings(),coins:0,count:0,value:0,levels:tools.map(()=>0),cave:0,unlocked:0,smashes:0,gems:0,earned:0,muted:false,steady:false,sensitivity:100,fov:68,inverted:false,radar:true,won:false,bests:caves.map(()=>0),records:caves.map(()=>[0,0,0])});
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
  save.bindings=loadBindings(p.bindings);
  save.sensitivity=Math.max(25,Math.min(save.sensitivity,250));
  save.fov=Math.max(52,Math.min(save.fov,90));
  save.levels=tools.map((tool,i)=>nonnegative(p.levels?.[i])?Math.min(p.levels[i],tool.cost.length):0);
  save.unlocked=Math.min(save.unlocked,caves.length-1);save.cave=Math.min(save.cave,save.unlocked);
  save.count=Math.min(save.count,power(save,1));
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
export function load(){
  try{return restore(JSON.parse(localStorage.getItem(storeKey)));}catch{return defaults();}
}
export function write(save){
  try{localStorage.setItem(storeKey,JSON.stringify(save));return true;}catch{return false;}
}
