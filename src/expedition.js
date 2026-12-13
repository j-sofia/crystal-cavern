import {veinHP} from './balance.js';
/** Contract targets count relics, rare crystals and gems packed in this particular cave. */
export const caves=[
  {name:'Glimmer Grotto',price:0,ores:['Aqua','Iris','Rose'],base:1,hp:veinHP[0],stone:0x343454,ground:0x424365,mist:0x4861b9,
    kind:'crate',label:'Locked cache',plural:'Locked caches',goal:[1,1,900],color:'#59edff',hint:'Face the lock and dash into the cache. Smash the exposed wood.'},
  {name:'Ember Depths',price:2400,ores:['Amber','Ruby','Iris'],base:3,hp:veinHP[1],stone:0x492d47,ground:0x604350,mist:0xb83543,
    kind:'vent',label:'Forge vent',plural:'Forge vents',goal:[2,2,1650],color:'#ff9550',hint:'Aim the vacuum at a vent to draw out the heat. When it turns green, release the vacuum and mine before it reheats.'},
  {name:'Jade Hollow',price:11500,ores:['Lime','Ice','Amber'],base:8,hp:veinHP[2],stone:0x183949,ground:0x285059,mist:0x159774,
    kind:'pod',label:'Briar pod',plural:'Briar pods',goal:[3,2,2300],color:'#30f5a1',hint:'Strike a pod, then circle to the glowing mark on the opposite side. Keep switching sides to split the husk.'},
  {name:'Astral Vault',price:48000,ores:['Ice','Rose','Star'],base:20,hp:veinHP[3],stone:0x282850,ground:0x393761,mist:0x8748e0,
    kind:'orb',label:'Star dial',plural:'Star dials',goal:[3,3,2900],color:'#ed8aff',hint:'Wait for a green pulse before swinging. Hitting a closed dial resets its pulse and delays the next opening.'},
  {name:'Frostfall Rift',price:155000,ores:['Frost','Aqua','Boreal'],base:40,hp:veinHP[4],stone:0x354765,ground:0x466280,mist:0x62ccff,
    kind:'fossil',label:'Frozen fossil',plural:'Frozen fossils',goal:[4,4,3650],color:'#abeaff',hint:'Dash through each new layer of ice. Land a pick strike before the fossil refreezes, then repeat.'},
  {name:'Sunken Reef',price:405000,ores:['Coral','Lime','Pearl'],base:82,hp:veinHP[5],stone:0x163c57,ground:0x265975,mist:0x18bdb4,
    kind:'clam',label:'Giant clam',plural:'Giant clams',goal:[4,5,4450],color:'#37edce',hint:'Vacuum the shell fully open. Let go, then mine while the green bar is above half. Open it again if it closes.'},
  {name:'Clockwork Mine',price:1000000,ores:['Ruby','Amber','Brass'],base:160,hp:veinHP[6],stone:0x423440,ground:0x564452,mist:0xd38b49,
    kind:'gear',label:'Clockwork safe',plural:'Clockwork safes',goal:[5,6,5300],color:'#ffb460',hint:'Follow the rotating marker. Hit from inside the glowing arc to unbolt the casing. The arc moves after each bolt comes loose.'},
  {name:'Thunder Peaks',price:2450000,ores:['Volt','Ice','Bolt'],base:305,hp:veinHP[7],stone:0x272747,ground:0x403f64,mist:0x8b67ef,
    kind:'coil',label:'Storm coil',plural:'Storm coils',goal:[6,7,6250],color:'#a596ff',hint:'Watch the charge meter. Dash into the coil during the green pulse, then smash the grounded tower before it powers up.'},
  {name:'Echo Ruins',price:5300000,ores:['Sand','Lime','Rune'],base:580,hp:veinHP[8],stone:0x364442,ground:0x505950,mist:0x80c879,
    kind:'totem',label:'Echo totem',plural:'Echo totems',goal:[6,8,7200],color:'#d6fb7c',hint:'Repeat the inscription above each mask from left to right. Use the pick, dash or vacuum once per symbol. A wrong move restarts the sequence.'},
  {name:'Heart of Night',price:11500000,ores:['Dark','Rose','Nova'],base:1100,hp:veinHP[9],stone:0x281b42,ground:0x3d2a56,mist:0xd333a2,
    kind:'heart',label:'Night heart',plural:'Night hearts',goal:[4,10,8500],color:'#ff5ba4',hint:'Break the chains with a dash, drain the veil, release the vacuum and strike the heart from the glowing side. Repeat for all three layers.'}
];
export const oreNames={Rose:'Rose quartz',Iris:'Amethyst',Amber:'Sunstone',Star:'Star prism',Boreal:'Aurorite',Pearl:'Sea pearl',Brass:'Golden topaz',Bolt:'Stormglass',Rune:'Runestone',Nova:'Novalite'};
export const caveNo=i=>String(i+1).padStart(2,'0');
export const rareName=i=>oreNames[caves[i].ores[2]];
export function goals(save,i=save.cave,trial=null){
  const totals=trial?.active?routes[i].slice(0,3):caves[i].goal;
  const values=trial?.active?trial.values:save.records[i];
  const names=[totals[0]===1?caves[i].label:caves[i].plural,rareName(i),'Gems packed'];
  return totals.map((total,j)=>({name:names[j],value:Math.min(values[j],total),total}));
}
export function cleared(save,i=save.cave){
  return caves[i].goal.every((target,j)=>save.records[i][j]>=target);
}
export function canUnlock(save,i){
  return i>0&&i<caves.length&&i===save.unlocked+1&&cleared(save,i-1)&&save.coins>=caves[i].price;
}


// Time trials are opt-in speed routes through a cleared cave. Keep the clock
// separate from the persistent save so it never runs while the game is closed.
// Gold is paced around the faster end of clean runs in tests/economy.js.
// Only time affects the result. Any equipment can still earn any medal.
export const routes=[
  [2,1,600,10],[2,3,850,19],[2,2,750,15],[2,3,700,14],[3,1,850,20],
  [3,2,1200,21],[2,2,650,19],[2,3,950,20],[3,1,1000,20],[2,2,1250,32]
];
export function clockText(ms){
  const tenths=Math.ceil(ms/100);
  return Math.floor(tenths/600)+':'+String(Math.floor(tenths/10)%60).padStart(2,'0')+'.'+tenths%10;
}
export const silverTime=i=>routes[i][3]*1400;
export function medal(i,ms){
  return !ms?'':ms<=routes[i][3]*1000?'Gold':ms<=silverTime(i)?'Silver':'Bronze';
}
