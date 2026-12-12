import {icon} from './icons.js';
import {tools,number,saleValue,reach} from './progress.js';
import {caves,cleared,canUnlock,caveNo,goals,clockText,medal,routes} from './expedition.js';
import {clamp} from './graphics.js';
import {portrait} from './portrait.js';
export const $=id=>document.getElementById(id);

export function hud(save,command,renderer,trial){
  for(const el of document.querySelectorAll('[data-icon]'))el.innerHTML=icon(el.dataset.icon);
  for(const id of ['audio','upgrades','caves','pause','sell'])$(id).onclick=()=>command(id);
  $('quest').onclick=()=>command('journal');
  const modal=$('modal'),overlay=$('overlay');
  modal.onclick=e=>{
    const button=e.target.closest('button');
    if(button&&!button.disabled)command(button.dataset.act,+button.dataset.n);
  };
  overlay.onclick=e=>{if(e.target===overlay)command('close');};
  let toastTimer=0;
  function toast(message,secs=2.4){
    const el=$('toast');el.textContent=message;el.hidden=false;
    clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,secs*1000);
  }
  const compact=x=>x>=1e6?(x/1e6).toFixed(2).replace(/\.?0+$/,'')+'M':number(x);
  let lastQuest='';
  function timer(){
    const text=clockText(trial.ms);
    if($('timer').textContent!==text)$('timer').textContent=text;
  }
  function status(){
    $('timer').hidden=!trial.active;
    const task=goals(save,save.cave,trial).find(g=>g.value<g.total);
    const text=task?task.name+'  '+number(task.value)+' / '+number(task.total):'Seal earned  ·  Time trial';
    if(text!==lastQuest){
      $('quest').innerHTML='<i></i>'+text+'<kbd>J</kbd>';
      $('quest').classList.toggle('complete',!task);lastQuest=text;
    }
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
    $('fill').style.width=(100*save.count/cap)+'%';
    $('pack').title=number(saleValue(save))+' coins at the trading stall';
    $('pack').classList.toggle('full',save.count>=cap);
    $('sell').classList.toggle('ready',save.count>=cap);
    status();
  }
  function float(text,x,y,color){
    const el=document.createElement('div');el.className='floater';el.textContent=text;
    Object.assign(el.style,{left:x+'px',top:y+'px',color});
    $('floaters').appendChild(el);setTimeout(()=>el.remove(),1100);
  }
  let unit;
  function scale(){unit=parseFloat(getComputedStyle(document.documentElement).fontSize);}
  scale();addEventListener('resize',scale);
  function position(id,x,y){
    const el=$(id);
    if(id==='sell'){
      const left=clamp(x,4.05*unit,innerWidth-4.05*unit);
      const topMin=left<16.7*unit?(save.smashes?13.05:10.54)*unit:Math.abs(left-innerWidth/2)<11*unit?8.7*unit:3*unit;
      const top=clamp(y,topMin,innerHeight-8*unit);
      el.classList.toggle('away',Math.abs(left-x)+Math.abs(top-y)>1.5*unit);
      x=left;y=top;
    }
    el.style.left=x+'px';el.style.top=y+'px';
  }
  function health(n,point){
    const h=$('health'),clue=$('clue');
    h.hidden=!n;clue.hidden=!n?.kind;
    if(!n)return;
    let [x,y]=point;
    x=clamp(x,6*unit,innerWidth-6*unit);
    if(Math.abs(x-innerWidth*.5)<12*unit&&y<8.8*unit)y=8.8*unit;
    position('health',x,clamp(y,2*unit,innerHeight-8*unit));
    h.firstElementChild.textContent=n.color[3];
    h.lastElementChild.firstElementChild.style.width=100*n.hp/n.max+'%';
    if(n.kind){
      const q=n.puzzle;
      clue.firstElementChild.textContent=q.hint;
      clue.className=q.blocked>0?'blocked':q.ready||q.charged?'ok':'';
      clue.lastElementChild.hidden=!q.timed;
      clue.lastElementChild.firstElementChild.style.width=100*q.charge+'%';
    }
  }
  function track(text,angle,x,y,d){
    const el=$('tracker');el.hidden=false;
    el.firstElementChild.style.transform='rotate('+angle+'rad)';
    el.lastElementChild.textContent=text;
    const r=clamp(d*1.32,6.3,10)*unit;
    position('tracker',clamp(x+Math.cos(angle)*r,5*unit,innerWidth-5*unit),clamp(y+Math.sin(angle)*r,9*unit,innerHeight-8*unit));
  }
  const button=(act,str,cls='gold',n=0,disabled=false)=>'<button data-act="'+act+'" data-n="'+n+'" class="action '+cls+'" '+(disabled?'disabled':'')+'>'+str+'</button>';
  const picture=c=>'<img class="relic" alt="'+c.label+'" src="'+portrait(renderer,c.kind)+'">';
  function show(page){
    overlay.hidden=!page;$('hud').inert=!!page;
    if(!page){modal.innerHTML='';return;}
    const previous=modal.dataset.view===page?modal.scrollTop:0;
    modal.dataset.view=page;
    let title,desc='',body='';
    const c=caves[save.cave];
    const cash='<div class="balance">'+icon('coin')+number(save.coins)+'</div>';
    const stats='<div class="stats">'+[['Smashed',save.smashes],['Gems collected',save.gems],['Coins earned',save.earned]].map(([label,n])=>'<div><em>'+number(n)+'</em>'+label+'</div>').join('')+'</div>';
    if(page==='upgrades'){
      title='Upgrades';body=cash+'<div class="loadout">';
      tools.forEach((item,i)=>{
        const level=save.levels[i],cost=item.cost[level];
        const info=k=>i===2?item.power[k]+'° / '+reach(k)+' m':number(item.power[k])+(item.unit||'');
        const next=cost?' <b>→ '+info(level+1)+'</b>':'';
        const buy=button('buy',cost?icon('coin')+compact(cost):'Maxed','gold',i,!cost||cost>save.coins);
        body+='<article class="row gear">'+icon(item.icon)+'<div class="description"><div class="tier">Level '+(level+1)+' / '+item.power.length+'</div><h3>'+item.name+'</h3></div>'+
          buy+'<small>'+item.desc+' &nbsp;'+info(level)+next+'</small><div class="steps">'+item.power.map((_,k)=>'<i class="'+(k<=level?'lit':'')+'"></i>').join('')+'</div></article>';
      });
      body+='</div><p class="tip">The vacuum gets wider and longer with every upgrade. Press E to sell.</p>';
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
        if(trial.active){
          body+='<p class="explain"><b>'+clockText(trial.ms)+'</b> &nbsp;·&nbsp; Gold in '+seconds+' s &nbsp;·&nbsp; Best '+bestText+'</p>';
          body+=button('close','Resume trial','blue wide')+button('trial','End trial','subtle wide');
        }else{
          body+='<p class="explain"><b>Time trial</b> &nbsp;·&nbsp; Gold in '+seconds+' s &nbsp;·&nbsp; '+bestText+'</p>'+
            '<small>'+relics+' relics &nbsp;·&nbsp; '+rare+' rare veins &nbsp;·&nbsp; '+number(gems)+' gems</small>';
          body+=button('trial','Start time trial','gold wide')+'<p class="tip">Refreshes the cave. Vacuum any loose gems first.</p>';
        }
      }else{
        body+='<p class="explain">'+hint+'</p>';
        body+=button('track','Track a target  ·  Q','blue wide');
      }
    }else if(page==='pause'){
      title='Game paused';body=stats;
      body+='<div class="guide">'+[['WASD','Move'],['Space','Dash'],['Left / F','Smash'],['Right / Shift','Vacuum'],['E','Return & sell'],['U','Upgrades'],['M','Cave map'],['B','Sound'],['J','Field guide'],['Q','Track target']].map(([key,label])=>'<div><b>'+key+'</b>'+label+'</div>').join('')+'</div>';
      body+='<p class="explain">Click a target to approach and mine it. Hold right mouse and aim to collect gems. With Shift held, use the arrow keys to aim. Scroll the wheel to zoom.</p><p class="explain"><b>Prism Surge</b> breaks a bonus crystal every five smashes and expands your cone for six seconds.</p>';
      body+=button('steady','Camera motion &nbsp;·&nbsp; '+(save.steady?'Steady':'Dynamic'),'subtle wide')+button('close','Resume','blue wide')+'<button class="plain" data-act="confirm">Reset progress</button>';
    }else if(page==='confirm'){
      title='Start over?';body='<p>This erases all coins, gems, upgrades, seals and cave unlocks in this save.</p>'+button('pause','Keep playing','blue wide')+'<button class="plain" data-act="reset">Erase save and restart</button>';
    }else if(page==='result'){
      desc=c.name;title=medal(save.cave,trial.ms)+' medal!';
      body='<div class="lesson">'+picture(c)+'<div><h3>'+clockText(trial.ms)+'</h3><p>'+(trial.record?'New personal best!':'Personal best · '+clockText(save.bests[save.cave]))+'</p></div></div>'+
        '<p>Gold medals &nbsp; <b>'+save.bests.filter((ms,i)=>medal(i,ms)==='Gold').length+' / '+caves.length+'</b></p>'+button('close','Keep mining','blue wide');
    }else if(page==='win'){
      desc='Heart of Night';title='Master miner!';
      body='<p>You broke the last chains and earned all ten cave seals.</p>'+stats+'<p>Every cavern is open. Press J in any cave to race for a gold medal.</p>'+button('close','Keep mining','gold wide');
    }
    modal.innerHTML='<button class="exit square" data-act="close" aria-label="Close">'+icon('close')+'</button><div class="eyebrow">'+(desc||'Crystal Cavern')+'</div><h1 id="headline">'+title+'</h1>'+body;
    modal.tabIndex=-1;modal.focus({preventScroll:true});modal.scrollTop=previous;
  }
  refresh();
  return {show,refresh,count,toast,position,float,health,track,timer};
}
