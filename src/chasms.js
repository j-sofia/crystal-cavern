import * as T from 'three';
import {TAU,rgb,sin,cos,random} from './graphics.js';
import {floorY,pits,ledges,terrainGrid} from './terrain.js';

const v=(x,y,z)=>new T.Vector3(x,y,z);

// The cut through the floor is cylindrical. Its sides fracture into wider,
// staggered tiers lower down, with a few exposed seams lighting the descent.
export function cutFaces(index,b,motions,theme){
  const rand=random(15979+index*731),range=(a,c)=>a+(c-a)*rand();
  const sparks=[];
  const hot=index===1||index===9;
  const seam=hot?0xff5929:0x9673ff;
  for(const [cx,cz,r] of pits[index]){
    const n=60,rock=theme.stone,levels=[];
    const ground=floorY(index,cx,cz);
    const polar=(a,radius,y=0)=>{
      const x=cx+cos(a)*radius,z=cz+sin(a)*radius;
      return v(x,floorY(index,x,z)+y,z);
    };
    const dark=v(cx,ground-29,cz);
    for(let k=0;k<n;k++){
      const a=k*TAU/n,d=rand(),h=range(.066,.118);
      const p=polar(a,r);
      const at=(radius,dy)=>v(cx+cos(a)*radius,p.y+dy,cz+sin(a)*radius);
      const t=sin(3*a)*.39+d*.41;
      levels.push([
        polar(a,r+range(.31,.52),-.046),polar(a,r+.26,.051),
        polar(a,r+.05,h),at(r-.013,.038),at(r-.006,-.23),
        // Keep the first seven metres flush with the cylindrical collision
        // surface. Small recesses expose mineral bands between strata.
        at(r+d*.044,-.42),at(r+d*.018,-1.13-.35*d),
        at(r+.034,-1.22-.35*d),at(r+.052,-1.34-.35*d),at(r+.016,-1.44-.35*d),
        at(r+.041*d,-2.51+t),at(r+.031+d*.017,-3.04+t),
        at(r+range(.005,.044),-4.51-t),at(r+.05,-6.4+t),at(r+.012,-6.41+t),
        at(r+.012,-6.49+t),at(r+.05,-8.29),at(r+1.41,-14.19),
        at(r+1.21,-22),at(r+1.14,-28)
      ]);
      if(k%3===0)sparks.push([a,r*range(.22,.95),cx,ground,cz,rand()]);
    }
    const layers=[rgb(rock,.75),0x231d39,0x512437,0x552b42,0x271932,rgb(rock,.74),
      0x271935,rgb(seam,.57),0x412757,rgb(rock,.6),rgb(rock,.39),0x21183b,
      0x131031,0x100c26,rgb(seam,.37),0x100b25,0x070622,0x050319,0x030111];
    for(let k=0;k<n;k++){
      const a=k*TAU/n,angle=TAU/n;
      const l=levels[k],u=levels[(k+1)%n];
      for(let j=0;j<layers.length;j++){
        const c=layers[j],glow=j===7||j===14;
        const shade=glow?range(.55,1.25):range(.76,1.15);
        const e=glow?1:.46;
        b.face(l[j],u[j],u[j+1],rgb(c,shade),null,e);
        b.face(l[j],u[j+1],l[j+1],rgb(c,shade*range(.7,1.1)),null,e);
      }
      b.face(l.at(-1),u.at(-1),dark,0x030111,null,1);
      // Diagonal reflective paint on a black lip. Only a handspan high,
      // so jumping into or over the hole feels the same as on bare ground.
      const band=(angle,t,dy=.017)=>{
        const p=polar(angle,r+.05).lerp(polar(angle,r+.26),t);
        p.y+=.11-.055*t+dy;
        return p;
      };
      const hot=k%3!==2;
      b.face(band(a,0),band(a+angle,0),band(a+angle,.2),hot?0xff6536:0xc73122,band(a,.2),.91);
      if(k%2===0)b.face(band(a+.46*angle,.3),band(a+1.46*angle,.3),
        band(a+angle,.91),0xffac4a,band(a,.91),.96);
      if(k%10===0){
        const tip=polar(a,r+.31,.43);
        const start=tip.clone();start.y-=.49;
        b.pillar(start,tip,.077,.066,0x302a43,6);
        const top=tip.clone();top.y+=.14;
        b.pillar(tip,top,.063,.063,0xff5627,6,.95);
        b.pillar(top,top.clone().add(v(0,.043,0)),.061,.024,0xffdb7c,6,.98);
      }
    }
  }
  // Layered outcrops follow the exact floor lattice on both sides of a
  // ledge. The strata meet the upper and lower paths without a sloped join.
  const {step}=terrainGrid;
  for(const [cx,cz,nx,nz,halfWidth] of ledges[index]){
    const end=Math.round(halfWidth/step),sections=[];
    for(let j=-end;j<=end;j++){
      const x=cx+j*nz*step,z=cz-j*nx*step;
      const top=floorY(index,x,z,x+nx,z+nz),foot=floorY(index,x,z,x-nx,z-nz);
      const at=(t,d,dy=0)=>{
        // Recess the rock, keeping the camera clear with its back flush
        // against a cliff. The two bounding edges match the floor exactly.
        const inset=t===0||t===1?0:.192-d;
        return v(x+nx*inset,foot+t*(top-foot)+dy,z+nz*inset);
      };
      const tilt=.06*cos(j*.61)+.035*sin(j*.87);
      const chip=range(.05,.118)*Math.min(1,(top-foot)*1.7);
      sections.push([
        at(0,0,-.06),at(.14+tilt,chip),at(.24+tilt,.025),
        at(.45+tilt,chip),at(.54+tilt,.017),at(.565+tilt,.018),at(.60+tilt,chip),
        at(.79+tilt,.024),at(.895,chip),at(1,0,.004)
      ]);
    }
    const mineral=hot?0xff6926:index===2?0x36e7ba:0x6cb9ff;
    for(let j=1;j<sections.length;j++){
      const l=sections[j-1],u=sections[j];
      const shade=range(.7,1.16);
      for(let k=0;k<l.length-1;k++){
        const strength=[.39,.61,.81,.64,.41,.36,.87,.95,1.09][k];
        const bright=k===4&&sin(j*.62)>.18;
        const col=bright?rgb(mineral,range(.5,.94)):rgb(theme.stone,shade*strength);
        b.face(l[k],u[k],u[k+1],col,null,bright?.83:.18);
        b.face(l[k],u[k+1],l[k+1],rgb(col,range(.78,1.1)),null,bright?.78:.24);
      }
    }
  }
  motions.push((time,fx)=>{
    for(const [a,r,cx,y,cz,seed] of sparks){
      const t=(time*.122+seed)%1,w=a+t*.6;
      const x=cx+cos(w)*r,z=cz+sin(w)*r;
      const alpha=1-Math.abs(t-.5)*2;
      fx.star.add(x,y+.72-t*8,z,.08,.13,seam,alpha);
      if(seed<.33)fx.glow.add(x,y+.72-t*8,z,2,2,seam,alpha*.32);
    }
  });
}
