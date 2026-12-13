import {statsView} from './stats.js';
import {volumeLabels} from './sound.js';
import {keyEditor} from './keyeditor.js';
import {icon} from './icons.js';
import {label,both,primary,keyName} from './bindings.js';
import {tools,number,saleValue,reach} from './progress.js';
import {caves,cleared,canUnlock,caveNo,goals,clockText,medal,routes,silverTime} from './expedition.js';
import {signed,bearing,pickReach} from './motion.js';
import {portrait} from './portrait.js';
export const $=id=>document.getElementById(id);

export function hud(save,command,renderer,trial,allTime){
  for(const el of document.querySelectorAll('[data-icon]'))el.innerHTML=icon(el.dataset.icon);
  for(const id of ['audio','caves','pause'])$(id).onclick=()=>command(id);
  const touch=()=>document.body.classList.contains('touch');
  const editor=keyEditor(save,command);
  const short=id=>label(save.bindings,id,true);
  const moveKeys=()=>['forward','left','back','right'].map(short).join('');
  const control=(id,fallback,prefix='')=>touch()||!primary(save.bindings,id)?fallback:prefix+label(save.bindings,id);
  $('guide').onclick=()=>command('journal');
  const questRows=[...$('questList').children];
  questRows.forEach((row,i)=>row.onclick=()=>command('selectQuest',i));
  $('sell').onclick=()=>{
    if(!nearShop)command('shopRoute');
    else if(touch())command('sell');
  };
  function relabel(){
    const shortcut=(id,name)=>name+(primary(save.bindings,id)?' ['+both(save.bindings,id)+']':'');
    for(const [id,action,name] of [['guide','journal','Field guide'],['quest','journal','Cave journal'],['audio','audio','Toggle sound'],['caves','caves','Cave map'],['tracker','track','Stop tracking'],['sell','sell','Shop'],['trader','sell','Trade'],['lift','caves','Choose a cave']]){
      const el=$(id),key=el.querySelector('kbd');
      el.title=shortcut(action,name);
      if(key){key.textContent=short(action);key.hidden=!primary(save.bindings,action);}
    }
    const controls=$('controls').children;
    const move=moveKeys();
    controls[0].querySelector('kbd').textContent=move.length>9?'↔':move;
    controls[0].title=move;
    for(const [i,id] of ['mine','vacuum','jump','slide','dash','track'].entries()){
      const el=controls[i+1],code=primary(save.bindings,id),name=el.lastChild.textContent;
      el.title=shortcut(id,name);
      el.firstElementChild.outerHTML=code==='Mouse0'||code==='Mouse2'?'<i>'+icon(code==='Mouse0'?'left':'right')+'</i>':'<kbd>'+short(id)+'</kbd>';
    }
    nearShop=undefined;
    questRows.forEach((row,i)=>{
      const action='quest'+i,key=row.querySelector('kbd');
      key.hidden=!primary(save.bindings,action);
      key.textContent=short(action);
    });
    status();
  }
  function receipt(cash){
    const note=document.createElement('div');
    note.className='receipt';
    note.textContent='Sold gems for '+number(cash)+' coins';
    modal.querySelector('.balance').after(note);
  }
  $('tracker').onclick=()=>command('track');
  $('quest').onclick=()=>command('journal');
  const modal=$('modal'),overlay=$('overlay');
  modal.onclick=e=>{
    const button=e.target.closest('button');
    if(!button||button.disabled)return;
    if(modal.dataset.view==='bindings'&&editor.click(button))return;
    command(button.dataset.act,+button.dataset.n);
  };
  modal.oninput=e=>{
    const {dataset,value,nextElementSibling}=e.target;
    if(!dataset.setting)return;
    nextElementSibling.textContent=value+dataset.unit;
    command(dataset.setting,+value);
  };
  modal.onchange=e=>{
    const key=e.target.dataset.setting;
    if(key?.startsWith('volume-'))command('sample-'+key.slice(7));
  };
  overlay.onclick=e=>{if(e.target===overlay)command('close');};
  let toastTimer=0;
  function toast(message,secs=2.4){
    const el=$('toast');el.textContent=message;el.hidden=false;
    clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,secs*1000);
  }
  const compact=x=>x>=1e6?(x/1e6).toFixed(2).replace(/\.?0+$/,'')+'M':number(x);
  let selectedQuest=-1;
  function questSelection(index){
    if(selectedQuest===index)return;
    selectedQuest=index;
    status();
  }
  function timer(){
    const text=clockText(trial.ms);
    if($('timer').textContent!==text)$('timer').textContent=text;
  }
  function status(){
    $('timer').hidden=!trial.active;
    const tasks=goals(save,save.cave,trial);
    const complete=tasks.every(g=>g.value>=g.total);
    const header=$('quest').querySelector('strong');
    const title=trial.active?'Trial goals':complete?'Seal earned':'Quests';
    if(header.textContent!==title)header.textContent=title;
    $('quest').classList.toggle('complete',complete);
    tasks.forEach(({name,value,total},i)=>{
      const row=questRows[i],tracked=selectedQuest===i;
      const [,label,count]=row.children,progress=number(value)+' / '+number(total);
      if(label.textContent!==name)label.textContent=name;
      if(count.textContent!==progress)count.textContent=progress;
      row.classList.toggle('complete',value>=total);
      row.setAttribute('aria-pressed',String(tracked));
      row.title=(tracked?'Stop tracking ':'Track ')+name;
    });
  }
  function refresh(){
    $('coins').textContent=number(save.coins);
    $('capacity').textContent=number(tools[1].power[save.levels[1]]);
    $('place').textContent=caves[save.cave].name;
    $('depth').textContent='Cave '+caveNo(save.cave);
    $('audio').innerHTML=icon(save.muted?'mute':'audio');
    $('audio').ariaLabel=save.muted?'Unmute':'Mute';
    $('surge').hidden=!save.smashes;
    $('surge').innerHTML='Surge '+Array.from({length:5},(_,i)=>'<i class="'+(i<save.smashes%5?'lit':'')+'"></i>').join('');
    $('caves').classList.toggle('bonus',save.unlocked+1<caves.length&&canUnlock(save,save.unlocked+1));
    count();
  }
  function count(){
    const cap=tools[1].power[save.levels[1]];
    $('gems').textContent=number(save.count);
    $('fill').style.width=Math.min(100,100*save.count/cap)+'%';
    $('pack').title=number(saleValue(save))+' coins at the trading stall';
    $('pack').classList.toggle('full',save.count>=cap);

    $('sell').classList.toggle('ready',save.count>=cap);

    status();
  }
  let nearShop,routeOn,aimed,lastLoot,lastTouch;
  function shop(near,route,angle,distance,owner){
    const el=$('sell'),arrow=$('bearing'),name=$('shopLabel'),value=$('value'),trader=$('trader');
    if(nearShop!==near||routeOn!==route||aimed!==owner||lastLoot!==save.count||lastTouch!==touch()){
      nearShop=near;routeOn=route;aimed=owner;lastLoot=save.count;lastTouch=touch();
      el.classList.toggle('here',near);el.classList.toggle('guiding',route);
      el.disabled=near&&!touch();
      arrow.hidden=near;
      const key=primary(save.bindings,'sell');
      const action=owner?(save.count?'Sell & upgrade':'Upgrades'):save.count?'Sell gems':'Shop';
      el.title=near?action+(key?' ['+keyName(key)+']':''):route?'Hide shop trail':'Show shop trail';
      const routeKey=primary(save.bindings,'shopRoute');
      if(!near&&routeKey)el.title+=' ['+keyName(routeKey)+']';
      el.querySelector('kbd').hidden=near?!key:!routeKey;
      el.querySelector('kbd').textContent=short(near?'sell':'shopRoute');
      name.textContent=near?(owner?'Upgrades':save.count?'Sell':'Shop'):'Shop';
      trader.hidden=!near;
      trader.classList.toggle('aimed',owner);
      const hotkey=trader.querySelector('kbd');
      hotkey.hidden=!key;
      trader.querySelector('strong').textContent=owner||save.count?(touch()?'Tap '+name.textContent:action):'Shopkeeper';
      trader.querySelector('small').textContent=!key&&!touch()?'Set a shop key in Key bindings':owner?'Shopkeeper':'Aim at the shopkeeper for upgrades';
    }
    const amount=near?(save.count?compact(saleValue(save)):''):Math.ceil(distance)+' m';
    if(value.textContent!==amount)value.textContent=amount;
    if(!near)arrow.style.transform='rotate('+angle+'rad)';
  }
  function float(text,x,y,color){
    const el=document.createElement('div');el.className='floater';el.textContent=text;
    Object.assign(el.style,{left:x+'px',top:y+'px',color});
    $('floaters').appendChild(el);setTimeout(()=>el.remove(),1100);
  }
  function impact(event){
    const el=$('hitmark');
    el.style.stroke=event==='critical'?'#ffdc37':event==='blocked'?'#ff9475':event==='opened'?'#7effc2':'white';
    el.animate([{opacity:1,transform:'scale(.8)'},{opacity:0,transform:'scale(1.46)'}],{duration:245});
  }
  const momentum=$('momentum'),speed=$('speed'),moveState=$('moveState');
  const states={jump:'Jump',slide:'Slide',dash:'Dash',coast:'Glide',fall:'Falling',wall:'Wall jump'};
  let lastMove='',lastHops=0,updateSpeed=0,slideCooling=false;
  function motion(hero){
    // Keep the hop count visible through the brief landing window.
    const jumping=hero.air||hero.grace>0;
    const dropping=hero.shaft&&hero.height<0&&hero.vy<0;
    const move=hero.dash>0?'dash':hero.slide>0?'slide':dropping?'fall':hero.rebounding?'wall':
      jumping?(hero.hops>1?'hop':'jump'):hero.speed>hero.run+.5?'coast':'';
    $('jump').classList.toggle('wallReady',!!hero.wallTime);
    $('touchJump').classList.toggle('wallReady',!!hero.wallTime);
    const cooling=hero.slideCD>0&&!hero.slide;
    if(slideCooling!==cooling){
      slideCooling=cooling;
      $('slide').classList.toggle('cool',cooling);
      $('touchSlide').classList.toggle('cool',cooling);
    }
    if(move!==lastMove){
      lastMove=move;
      momentum.hidden=!move;
      momentum.dataset.move=move;
      $('jump').classList.toggle('active',move==='jump'||move==='hop'||move==='wall');
      $('slide').classList.toggle('active',move==='slide');
      if(move!=='hop')moveState.textContent=states[move]||'';
      lastHops=updateSpeed=0;
    }
    if(!move)return;
    if(move==='hop'&&lastHops!==hero.hops){
      lastHops=hero.hops;
      moveState.textContent='Hop ×'+lastHops;
      if(!save.steady)moveState.animate([{scale:1.15},{scale:1}],{duration:160});
    }
    // Sample the number at a readable rate while move changes show immediately.
    const now=performance.now();
    if(now>=updateSpeed){
      updateSpeed=now+65;
      const n=hero.speed.toFixed(1);
      if(speed.textContent!==n)speed.textContent=n;
    }
  }
  function health(n,distance,close,hero){
    const h=$('health'),clue=$('clue');
    const relic=n?.kind&&distance<=6.4;
    h.hidden=!n;clue.hidden=!relic;
    $('reticle').classList.toggle('ready',!!n&&close);
    if(!n)return;
    const bar=h.children[1],note=h.lastElementChild;
    const name=n.color[3];
    if(h.firstElementChild.textContent!==name)h.firstElementChild.textContent=name;
    h.classList.toggle('far',!close);
    bar.hidden=!close;
    bar.firstElementChild.style.width=100*n.hp/n.max+'%';
    const msg=close?'':distance.toFixed(1)+' m  ·  Move closer';
    if(note.textContent!==msg)note.textContent=msg;
    if(relic){
      const q=n.puzzle;
      let hint=q.hint;
      if(hint.startsWith('Dash ')&&!touch())hint=label(save.bindings,'dash')+' · '+hint;
      if(q.arc>0&&!q.ready){
        // Positive rotation about a node is a strafe right while looking in.
        const right=signed(q.angle-bearing(n,hero))>0;
        hint=right?hint+'  → '+control('right',''):control('left','')+' ←  '+hint;
      }
      const text=clue.firstElementChild;
      if(n.kind==='totem'&&!q.ready){
        if(text.textContent!==hint||text.children.length!==3){
          text.replaceChildren();
          q.pattern.forEach((action,i)=>{
            const step=document.createElement('span');
            step.textContent=action;
            if(i)text.append(', ');
            text.append(step);
          });
        }
        for(let i=0;i<3;i++){
          const state=i===q.step?'current':i<q.step?'complete':'';
          if(text.children[i].className!==state)text.children[i].className=state;
        }
      }else if(text.textContent!==hint)text.textContent=hint;
      clue.className=q.blocked>0?'blocked':q.ready||q.charged?'ok':'';
      clue.classList.toggle('clam',n.kind==='clam');
      clue.lastElementChild.hidden=!q.timed;
      clue.lastElementChild.firstElementChild.style.width=100*q.charge+'%';
    }
  }
  function track(text,angle,d){
    const el=$('tracker');el.hidden=false;
    el.firstElementChild.style.transform='rotate('+(angle-Math.PI/2)+'rad)';
    const label=text+(d?' · '+d.toFixed(1)+' m':'');
    if(el.children[1].textContent!==label)el.children[1].textContent=label;
  }
  const button=(act,str,cls='gold',n=0,disabled=false)=>'<button data-act="'+act+'" data-n="'+n+'" class="action '+cls+'" '+(disabled?'disabled':'')+'>'+str+'</button>';
  const picture=c=>'<img class="relic" alt="'+c.label+'" src="'+portrait(renderer,c.kind)+'">';
  function show(page,slot){
    overlay.hidden=!page;$('hud').inert=!!page;
    if(!page){modal.innerHTML='';return;}
    const previous=modal.dataset.view===page?modal.scrollTop:0;
    modal.dataset.view=page;
    let title,desc='',body='';
    const c=caves[save.cave];
    const cash='<div class="balance">'+icon('coin')+number(save.coins)+'</div>';
    const stats='<div class="stats">'+[['Smashed',save.smashes],['Gems collected',save.gems],['Coins earned',save.earned]].map(([label,n])=>'<div><em>'+number(n)+'</em>'+label+'</div>').join('')+'</div>';
    const slider=(id,label,min,max,unit,value=save[id])=>'<label>'+label+'<input aria-label="'+label+'" type="range" min="'+min+'" max="'+max+'" value="'+value+'" data-setting="'+id+'" data-unit="'+unit+'"><output>'+value+unit+'</output></label>';
    if(page==='upgrades'){
      clearTimeout(toastTimer);$('toast').hidden=true;
      title='Upgrades';body=cash;
      body+='<div class="loadout">';
      tools.forEach((item,i)=>{
        const level=save.levels[i],cost=item.cost[level];
        const info=k=>i===0?number(item.power[k])+' / '+pickReach(k).toFixed(1)+' m':i===2?item.power[k]+'° / '+reach(k)+' m':number(item.power[k])+(item.unit||'');
        const next=cost?' <b>→ '+info(level+1)+'</b>':'';
        const buy=button('buy',cost?icon('coin')+compact(cost):'Maxed','gold',i,!cost||cost>save.coins);
        body+='<article class="row gear">'+icon(item.icon)+'<div class="description"><div class="tier">Level '+(level+1)+' / '+item.power.length+'</div><h3>'+item.name+'</h3></div>'+
          buy+'<small>'+item.desc+' &nbsp;'+info(level)+next+'</small><div class="steps">'+item.power.map((_,k)=>'<i class="'+(k<=level?'lit':'')+'"></i>').join('')+'</div></article>';
      });
      body+='</div><p class="tip">Equipment upgrades are permanent.</p>';
    }else if(page==='caves'){
      title='Cave map';body=cash+'<div class="maplist">';
      caves.forEach((c,i)=>{
        const here=save.cave===i,unlocked=save.unlocked>=i,next=i===save.unlocked+1,earned=cleared(save,i);
        const label=here?'Here':unlocked?'Travel':next?icon('coin')+compact(c.price):icon('lock')+'Locked';
        const hint=save.bests[i]?medal(i,save.bests[i])+' · '+clockText(save.bests[i]):earned?'Seal earned':next&&!cleared(save,i-1)?'Need seal '+caveNo(i-1):c.label;
        body+='<article class="row destination" style="--accent:'+c.color+'">'+picture(c)+'<div class="description"><div class="tier">'+caveNo(i)+' &nbsp;·&nbsp; '+c.base+'× value</div><h3>'+c.name+'</h3><small>'+hint+'</small></div>'+
          button('travel',label,unlocked?'blue':'gold',i,here||(!unlocked&&!canUnlock(save,i)))+'</article>';
      });
      body+='</div><p class="tip">'+(trial.active?'Travel ends the current time trial.':'Earn seals by completing cave goals.')+' Only packed gems travel with you.</p>';
    }else if(page==='journal'){
      desc='Cave '+caveNo(save.cave)+'  ·  Field guide';title=c.name;
      body='<div class="lesson">'+picture(c)+'<div><h3>'+c.label+'</h3><p>'+c.hint+'</p></div></div>';
      for(const task of goals(save,save.cave,trial)){
        const pct=100*task.value/task.total;
        body+='<div class="goal"><span>'+task.name+'</span><b>'+number(task.value)+' / '+number(task.total)+'</b><div class="meter"><div style="width:'+pct+'%"></div></div></div>';
      }
      const next=caves[save.cave+1];
      const hint=next?'The seal and '+number(next.price)+' coins open '+next.name+'.':'Finish all three goals to restore the Heart of Night.';
      if(cleared(save)){
        const [relics,rare,gems,seconds]=routes[save.cave],best=save.bests[save.cave];
        const bestText=best?medal(save.cave,best)+' · '+clockText(best):'No time yet';
        const targets='<small>Gold '+clockText(seconds*1000)+' &nbsp;·&nbsp; Silver '+clockText(silverTime(save.cave))+'</small>';
        if(trial.active){
          body+='<p class="explain"><b>'+clockText(trial.ms)+'</b> &nbsp;·&nbsp; Best '+bestText+'</p>'+targets;
          body+=button('close','Resume trial','blue wide')+button('trial','End trial','subtle wide');
        }else{
          body+='<p class="explain"><b>Time trial</b> &nbsp;·&nbsp; '+bestText+'</p>'+targets+'<br>'+
            '<small>'+relics+' relics &nbsp;·&nbsp; '+rare+' rare veins &nbsp;·&nbsp; '+number(gems)+' gems</small>';
          body+=button('trial','Start time trial','gold wide')+'<p class="tip">Refreshes the cave. Vacuum any loose gems first.</p>';
        }
      }else{
        body+='<p class="explain">'+hint+'</p>';
        body+=button('track','Track a target'+control('track','','  ·  '),'blue wide');
      }
    }else if(page==='stats'){
      title='All-Time Stats';desc='All save slots';
      body=statsView(allTime())+button('close','Back','blue wide');
    }else if(page==='volume'){
      title='Volume';desc='Sound settings';
      body='<div class="settings mixer">'+Object.entries(volumeLabels).map(([id,name])=>
        slider('volume-'+id,name,0,100,'%',save.volumes[id])).join('')+'</div>'+
        '<div class="pauseActions">'+button('audio',save.muted?'Unmute all':'Mute all','subtle')+button('defaultVolumes','Defaults','subtle')+'</div>'+
        button('close','Done','blue wide');
    }else if(page==='bindings'){
      title='Key bindings';desc='Controls';body=editor.view();
    }else if(page==='pause'||page==='settings'){
      const paused=page==='pause';
      desc=slot>=0?'Save slot '+(slot+1):'Crystal Cavern';
      title=paused?'Game paused':'Settings';
      if(paused)body=stats+'<div class="pauseActions">'+button('close','Resume','blue')+button('home','Main menu','subtle')+'</div>'+
        '<p class="tip">'+(trial.active?'Returning to the menu ends this trial. ':'')+'Your progress and packed gems save automatically. Loose gems stay behind.</p>';
      body+='<div class="pauseActions">'+button('bindings','Key bindings','gold')+button('volume','Volume','blue')+
        (paused?button('stats',icon('trophy')+'All-Time Stats','subtle'):'')+'</div>';
      if(touch()){
        body+='<p>Drag the stick to walk and swipe the cave to look around. Hold the vacuum and aim down to pull gems all the way in. Release to switch back to your pick. Tap Shop for a route.</p>'+
          '<div class="moves">'+icon('slide')+'Slide'+icon('jump')+'Jump'+icon('dash')+'Dash</div>'+
          '<p>Slide downhill for speed. Tap jump on each landing to bunnyhop. Drag the jump button to steer. Tap again near a wall to kick off it.</p>'+
          '<p>Tap a quest to show a trail. Swipe to aim while circling a relic. Tap the gold tracker to hide it.</p>';
      }else{
        const b=id=>both(save.bindings,id);
        const pairs=[[moveKeys(),'Move'],['Mouse','Look'],[b('mine'),'Mine'],[b('vacuum'),'Vacuum'],
          [b('jump'),'Jump'],[b('slide'),'Slide'],[b('dash'),'Dash'],[b('sell'),'Trade'],[b('caves'),'Cave map'],
          [b('journal'),'Journal'],[b('audio'),'Sound'],[b('track'),'Track goal'],
          [b('shopRoute'),'Shop trail'],[b('fullscreen'),'Fullscreen'],[control('pause','Esc')+(primary(save.bindings,'pause')?' / Esc':''),'Pause']];
        body+='<div class="guide">'+pairs.map(([key,name])=>'<div><b>'+key+'</b>'+name+'</div>').join('')+'</div>';
        body+='<p class="explain">Slide downhill for speed. Tap jump on each landing to bunnyhop. Tap again near a wall to kick off it. Aim at the shopkeeper to upgrade.</p>';
      }
      body+='<div class="settings">'+slider('sensitivity','Sensitivity',25,250,'%')+slider('fov','Field of view',52,90,'°')+
        '<div>'+button('steady',save.steady?'Steady view':'Head bob','subtle')+button('inverted',save.inverted?'Inverted Y':'Normal Y','subtle')+button('radar','Map '+(save.radar?'on':'off'),'subtle')+'</div></div>';
      body+=paused?'<button class="plain" data-act="confirm">Reset this slot</button>':button('close','Done','blue wide');
    }else if(page==='confirm'){
      title='Restart slot '+(slot+1)+'?';body='<p>This erases all coins, gems, upgrades, seals and cave unlocks in this slot. Your other saves and all-time stats stay intact.</p>'+button('pause','Keep playing','blue wide')+'<button class="plain" data-act="reset">Erase save and restart</button>';
    }else if(page==='result'){
      desc=c.name;title=medal(save.cave,trial.ms)+' medal!';
      body='<div class="lesson">'+picture(c)+'<div><h3>'+clockText(trial.ms)+'</h3><p>'+(trial.record?'New personal best!':'Personal best · '+clockText(save.bests[save.cave]))+'</p></div></div>'+
        '<p>Gold medals &nbsp; <b>'+save.bests.filter((ms,i)=>medal(i,ms)==='Gold').length+' / '+caves.length+'</b></p>'+button('close','Keep mining','blue wide');
    }else if(page==='win'){
      desc='Heart of Night';title='Master miner!';
      body='<p>You broke the last chains and earned all ten cave seals.</p>'+stats+'<p>Every cavern is open. Open the journal in any cave to race for a gold medal.</p>'+button('close','Keep mining','gold wide');
    }
    modal.innerHTML='<button class="exit square" data-act="close" aria-label="Close">'+icon('close')+'</button><div class="eyebrow">'+(desc||'Crystal Cavern')+'</div><h1 id="headline">'+title+'</h1>'+body;
    modal.tabIndex=-1;modal.focus({preventScroll:true});modal.scrollTop=previous;
  }
  refresh();relabel();
  return {show,control,receipt,relabel,bindInput:editor.input,refresh,count,toast,impact,float,health,track,timer,motion,shop,questSelection};
}
