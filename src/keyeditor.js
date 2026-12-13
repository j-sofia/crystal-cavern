import {sections,actionName,actionFor,loadBindings,normalizeKey,validKey,keyName} from './bindings.js';
import {icon} from './icons.js';

// A binding is only written after the player selects a valid key and, if
// necessary, confirms how to resolve a collision with another action.
export function keyEditor(save,command){
  let tab=0,edit=null,conflict=null,reset=false,notice='';
  const box=()=>document.getElementById('keyeditor');
  const btn=(act,text,cls='subtle')=>'<button class="action '+cls+'" data-edit="'+act+'">'+text+'</button>';
  const slotLabel=['Primary','Secondary'];
  const actions={mine:'pick',vacuum:'vac',jump:'jump',slide:'slide',dash:'dash',focus:'target',track:'crystal'};
  function slots(){
    const nav=sections.map(([label,image],i)=>'<button data-tab="'+i+'" aria-pressed="'+(tab===i)+'">'+icon(image)+label+'</button>').join('');
    const rows=sections[tab][2].map(([id,name])=>{
      const cells=save.bindings[id].map((code,i)=>{
        const title=slotLabel[i]+' for '+name+', '+(code?keyName(code):'unbound');
        return '<button class="keyslot'+(code?'':' empty')+'" data-bind="'+id+'" data-slot="'+i+'" aria-label="'+title+'">'+
          (code?keyName(code):'<span>+</span>')+'</button>';
      }).join('');
      return '<div class="keyrow"><strong>'+(actions[id]?icon(actions[id]):'')+name+'</strong>'+cells+'</div>';
    }).join('');
    return '<nav aria-label="Control categories">'+nav+'</nav>'+
      '<div class="keyrow keyheading"><span>Action</span><span>Primary</span><span>Secondary</span></div>'+
      '<div class="keylist">'+rows+'</div><div class="keynotice" role="status">'+
      (notice||'Choose a slot, then press a key or mouse button.')+'</div>'+
      '<div class="keybuttons">'+btn('restore','Reset controls')+btn('done','Done','blue')+'</div>';
  }
  function render(focus){
    const root=box();
    root.dataset.listening=!!edit&&!conflict;
    if(reset){
      root.innerHTML='<h3>Reset all controls?</h3><p>This restores both slots for every action. Your mining progress stays intact.</p><div class="keybuttons">'+btn('cancel','Cancel')+btn('confirm','Reset controls','gold')+'</div>';
    }else if(conflict){
      const old=save.bindings[edit.id][edit.slot];
      root.innerHTML='<h3>'+keyName(conflict.code)+' is assigned to '+actionName(conflict.id)+'</h3>'+
        '<p>Assign it to <b>'+actionName(edit.id)+'</b> and '+(old?'give <b>'+keyName(old)+'</b> to '+actionName(conflict.id):'clear the other slot')+'?</p>'+
        '<div class="keybuttons">'+btn('cancel','Cancel')+btn('swap',old?'Swap inputs':'Move input','gold')+'</div>';
    }else if(edit){
      root.innerHTML='<div class="listen"><small>'+slotLabel[edit.slot]+' input</small><h3>'+actionName(edit.id)+'</h3>'+
        '<div class="keycapture">Press a key or mouse button</div><p role="status">'+(notice||'Esc cancels. Backspace clears the slot.')+'</p></div>'+
        '<div class="keybuttons">'+btn('clear','Clear slot')+btn('cancel','Cancel','blue')+'</div>';
    }else root.innerHTML=slots();
    const next=focus&&root.querySelector(focus);
    (next||root).focus({preventScroll:true});
  }
  function finish(message=''){
    const selector=edit?'[data-bind="'+edit.id+'"][data-slot="'+edit.slot+'"]':null;
    edit=conflict=null;reset=false;notice=message;
    render(selector);
  }
  function assign(code){
    const row=save.bindings[edit.id],old=row[edit.slot];
    if(conflict)save.bindings[conflict.id][conflict.slot]=old;
    row[edit.slot]=code;
    command('bindingsChanged');
    finish('Saved  ·  '+actionName(edit.id)+'  ·  '+(code?keyName(code):'Slot cleared'));
  }
  function click(button){
    const d=button.dataset;
    notice='';
    if(d.tab!==undefined){tab=+d.tab;render('[data-tab="'+tab+'"]');}
    else if(d.bind){edit={id:d.bind,slot:+d.slot};render();}
    else if(d.edit==='restore'){reset=true;render();}
    else if(d.edit==='confirm'){
      save.bindings=loadBindings();command('bindingsChanged');
      finish('Default controls restored');
    }else if(d.edit==='cancel')finish();
    else if(d.edit==='swap')assign(conflict.code);
    else if(d.edit==='clear')assign('');
    else if(d.edit==='done')command('close');
    else return false;
    return true;
  }
  function input(raw,event){
    if(raw==='Escape'){
      if(!event.repeat){
        if(edit||reset)finish();
        else command('close');
      }
      return true;
    }
    if(!edit||conflict)return false;
    if(raw==='Mouse0'&&event.target.closest('button'))return false;
    if(event.repeat)return true;
    if(raw==='Backspace'||raw==='Delete'){assign('');return true;}
    const code=normalizeKey(raw);
    if(!validKey(code)){notice='Choose another key or mouse button.';render();return true;}
    const other=actionFor(save.bindings,code);
    if(other){
      conflict={id:other,slot:save.bindings[other].indexOf(code),code};
      if(other!==edit.id){render();return true;}
    }
    assign(code);
    return true;
  }
  function view(){
    tab=0;reset=false;edit=conflict=null;notice='';
    return '<div id="keyeditor" tabindex="-1">'+slots()+'</div>';
  }
  return {view,click,input};
}
