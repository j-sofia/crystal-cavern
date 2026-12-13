// Costs and save files use upgrade indices. Balance the actual damage around
// the pick a miner can afford when arriving in each gallery.
export const pickDamage=[2,3,5,8,13,21,34,55,89,144,233,377,610,960];
export const veinHP=[10,24,40,66,108,172,280,450,730,1180];
export const layers={pod:3,fossil:3,gear:4,heart:3};
const armor={crate:1.12,vent:1.25,pod:1.23,orb:1.08,fossil:1.16,clam:1.52,gear:1.34,coil:1.22,totem:1.15,heart:1.44};
export function nodeHealth(index,tier,density,kind){
  const base=veinHP[index];
  if(kind){
    const count=layers[kind]||1;
    return count*Math.ceil(base*armor[kind]/count);
  }
  return Math.round(base*[1,1.22,1.5][tier]*Math.min(1,density+.11));
}
