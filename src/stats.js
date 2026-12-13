import {caves,caveNo,medal,clockText} from './expedition.js';
import {number} from './progress.js';
import {icon} from './icons.js';

function duration(ms){
  const sec=Math.floor(ms/1000);
  return [Math.floor(sec/3600),String(Math.floor(sec/60)%60).padStart(2,'0'),String(sec%60).padStart(2,'0')].join(':');
}

export function statsView(t){
  const seals=t.seals.filter(Boolean).length;
  const grades=t.bests.map((ms,i)=>medal(i,ms));
  const gold=grades.filter(name=>name==='Gold').length;
  const count=(key,value=number(t[key]))=>`<strong data-stat="${key}">${value}</strong>`;
  const total=(key,label,image)=>`<div>${icon(image)}${count(key)}<span>${label}</span></div>`;
  const detail=(label,record)=>`<div><dt>${label}</dt><dd>${record}</dd></div>`;
  const gems=caves.map((c,i)=>`<i class="${t.seals[i]?'lit':''}" style="--hue:${c.color}" title="${c.name}"></i>`).join('');
  const rows=caves.map((c,i)=>{
    const [relics,rare,packed]=t.records[i],best=t.bests[i],grade=grades[i];
    return `<tr data-cave-record="${i}" style="--hue:${c.color}">
      <th scope="row"><span>${caveNo(i)}</span>${c.name}</th>
      <td>${number(relics)}</td><td>${number(rare)}</td><td>${number(packed)}</td>
      <td>${best?clockText(best):'—'}</td>
      <td class="grade ${grade}">${grade||'—'}</td></tr>`;
  }).join('');
  return `<div class="lifetime">
    <div class="haul">${total('smashes','Smashed','pick')}${total('gems','Gems collected','crystal')}${total('earned','Coins earned','coin')}</div>
    <dl class="milestones">
      ${detail('Play time',count('playTime',duration(t.playMs)))}
      ${detail('Best sale',icon('coin')+count('bestSale'))}
      ${detail('Upgrades bought',count('upgrades'))}
    </dl>
    <div class="sealLine">${icon('trophy')}<span>Seals ${count('seals',seals)} / ${caves.length}</span>
      <div class="sealGems" aria-hidden="true">${gems}</div>
      <span>Gold medals ${count('gold',gold)} / ${caves.length}</span>
    </div>
    <table class="caveRecords"><thead><tr>
      <th scope="col">Cave</th><th scope="col">Relics</th><th scope="col">Rare ore</th>
      <th scope="col">Gems</th><th scope="col">Best trial</th><th scope="col">Medal</th>
    </tr></thead><tbody>${rows}</tbody></table>
    <p class="tip">Totals include reset and deleted slots. Play time and best sale are tracked from this update.</p>
  </div>`;
}
