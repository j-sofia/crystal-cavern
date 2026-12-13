// Every game action has the same two slots. Physical codes keep a movement
// key stable while Shift is held and identify the browser's side buttons.
export const sections=[
  ['Actions','pick',[
    ['mine','Mine','Mouse0','KeyF'],
    ['vacuum','Vacuum','Mouse2'],
    ['dash','Dash','Shift','Mouse1'],
    ['slide','Slide','KeyC','Mouse4'],
    ['jump','Jump / bunnyhop','Space'],
    ['track','Track goal','KeyQ'],
    ['focus','Face goal','KeyT']
  ]],
  ['Movement','boot',[
    ['forward','Move forward','KeyW'],
    ['back','Move back','KeyS'],
    ['left','Strafe left','KeyA'],
    ['right','Strafe right','KeyD'],
    ['lookUp','Look up','ArrowUp'],
    ['lookDown','Look down','ArrowDown'],
    ['lookLeft','Look left','ArrowLeft'],
    ['lookRight','Look right','ArrowRight']
  ]],
  ['Menus','map',[
    ['sell','Shop / sell','KeyE'],
    ['shopRoute','Shop trail','KeyH'],
    ['caves','Cave map','KeyM'],
    ['journal','Field guide','KeyJ'],
    ['audio','Toggle sound','KeyB'],
    ['pause','Pause','KeyP'],
    ['fullscreen','Fullscreen','F11']
  ]],
  ['Quests','crystal',[
    ['quest0','Relic goal','Digit1'],
    ['quest1','Rare ore goal','Digit2'],
    ['quest2','Gem goal','Digit3']
  ]]
];
const actions=sections.flatMap(group=>group[2]);
export const actionName=id=>actions.find(a=>a[0]===id)[1];
const names={
  Mouse0:'Left click',Mouse1:'Middle click',Mouse2:'Right click',Mouse3:'Mouse Back',Mouse4:'Mouse Forward',
  Control:'Ctrl',Backquote:'`',Minus:'−',Equal:'=',BracketLeft:'[',BracketRight:']',
  Backslash:'\\',Semicolon:';',Quote:"'",Comma:',',Period:'.',Slash:'/',CapsLock:'Caps Lock',
  ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',PageUp:'Page Up',PageDown:'Page Down',
  NumpadAdd:'Num +',NumpadSubtract:'Num −',NumpadMultiply:'Num ×',NumpadDivide:'Num /',
  NumpadDecimal:'Num .',NumpadEnter:'Num Enter'
};
const compact={
  Mouse0:'LMB',Mouse1:'MMB',Mouse2:'RMB',Mouse3:'Back',Mouse4:'Fwd',
  PageDown:'PgDn',PageUp:'PgUp',CapsLock:'Caps',Insert:'Ins',NumpadEnter:'Num ↵'
};
export function keyName(code,short=false){
  if(!code)return '—';
  return short&&compact[code]||names[code]||code.replace(/^(Key|Digit)/,'').replace('Numpad','Num ');
}
export const normalizeKey=code=>code.replace(/^(Shift|Control|Alt)(Left|Right)$/,'$1');
export const validKey=code=>typeof code==='string'&&(Object.hasOwn(names,code)||
  /^(Key[A-Z]|Digit[0-9]|Numpad[0-9]|F([1-9]|1[0-2])|Shift|Alt|Enter|Tab|Space|Insert|Home|End)$/.test(code));
export function loadBindings(saved){
  const used=new Set(),bindings={};
  for(const [id,,first,second=''] of actions){
    const row=Array.isArray(saved?.[id])?saved[id]:[];
    bindings[id]=[first,second].map((fallback,i)=>{
      const code=row[i]===''||validKey(row[i])?row[i]:fallback;
      if(!code||used.has(code))return '';
      used.add(code);
      return code;
    });
  }
  return bindings;
}
export function actionFor(bindings,code){
  if(!code)return;
  for(const [id] of actions)if(bindings[id].includes(code))return id;
}
export const primary=(bindings,id)=>bindings[id][0]||bindings[id][1];
export const label=(bindings,id,short=false)=>keyName(primary(bindings,id),short);
export const both=(bindings,id)=>bindings[id].filter(Boolean).map(code=>keyName(code)).join(' / ')||'Unbound';
