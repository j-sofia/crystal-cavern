import {TAU,sin,cos} from './graphics.js';
import {campX,campZ} from './world.js';
import {outlines,floorY,pits,ledges,bounds} from './terrain.js';
import {caves} from './expedition.js';

const left=-bounds.x-1,top=Math.floor(bounds.zMin)-1;
const width=-2*left,height=Math.ceil(bounds.zMax)+1-top;

// Paint the cave once in map space. Contour bands, a soft hillshade and the
// outline make the route to a raised seam legible even when facing downhill.
function survey(index){
  const image=document.createElement('canvas');
  image.width=width*10;image.height=height*10;
  const ctx=image.getContext('2d');
  const color=caves[index].mist;
  ctx.setTransform(10,0,0,10,-left*10,-top*10);
  ctx.beginPath();
  for(const [x,z] of outlines[index])ctx.lineTo(x,z);
  ctx.closePath();
  ctx.save();ctx.clip();
  const shades=[color>>16,(color>>8)&255,color&255];
  for(let z=top;z<top+height;z+=.25)for(let x=left;x<left+width;x+=.25){
    const h=floorY(index,x,z),d=floorY(index,x+.3,z+.3)-h;
    const light=.27+.064*h+.21*d;
    const r=Math.round(22+shades[0]*light),g=Math.round(30+shades[1]*light),b=Math.round(48+shades[2]*light);
    ctx.fillStyle='rgb('+r+','+g+','+b+')';
    ctx.fillRect(x,z,.3,.3);
    if(Math.floor(h+.5)!==Math.floor(h-d+.5)){
      ctx.fillStyle='#d4edff35';ctx.fillRect(x,z,.22,.22);
    }
  }
  ctx.restore();
  ctx.lineJoin='round';ctx.lineWidth=.36;ctx.strokeStyle='#7190b9';ctx.stroke();
  ctx.save();ctx.clip();
  for(const [x,z,nx,nz,w] of ledges[index]){
    const line=(offset,color,width)=>{
      ctx.lineWidth=width;ctx.strokeStyle=color;
      ctx.beginPath();ctx.moveTo(x+nx*offset-nz*w*.82,z+nz*offset+nx*w*.82);
      ctx.lineTo(x+nx*offset+nz*w*.82,z+nz*offset-nx*w*.82);ctx.stroke();
    };
    line(-.15,'#111222',.48);line(.18,'#b7cbe7',.25);
  }
  for(const [x,z,r] of pits[index]){
    ctx.beginPath();ctx.arc(x,z,r,0,TAU);
    ctx.fillStyle='#050318';ctx.fill();
    ctx.lineWidth=.51;ctx.strokeStyle='#551439';ctx.stroke();
    ctx.setLineDash([.58,.27]);ctx.lineWidth=.31;ctx.strokeStyle='#ff9162';ctx.stroke();
    ctx.setLineDash([]);ctx.lineWidth=.22;
    for(const dy of [-.31,.23]){
      ctx.beginPath();ctx.moveTo(x-.54,z+dy-.18);
      ctx.lineTo(x,z+dy+.16);ctx.lineTo(x+.54,z+dy-.18);ctx.stroke();
    }
  }
  ctx.restore();
  return image;
}

// A player-up map. Objects are projected onto the same forward/right basis
// as movement, leaving all the pictograms upright while the cave turns.
export class Radar{
  constructor(canvas){
    this.ctx=canvas.getContext('2d');
    this.next=0;
  }
  draw(time,h,nodes,rocks,items,goal,cone,index=0){
    if(index!==this.cave){this.cave=index;this.survey=survey(index);this.next=0;}
    if(time<this.next&&h.yaw===this.heading)return;
    this.next=time+.05;this.heading=h.yaw;
    const ctx=this.ctx,scale=4.16,c=cos(h.yaw)*scale,s=sin(h.yaw)*scale;
    const point=(x,z)=>[(z-h.z)*s-(x-h.x)*c,(h.z-z)*c+(h.x-x)*s];
    const disk=(x,y,r,color,edge,width=1)=>{
      ctx.beginPath();ctx.arc(x,y,r,0,TAU);
      if(color){ctx.fillStyle=color;ctx.fill();}
      if(edge){ctx.lineWidth=width;ctx.strokeStyle=edge;ctx.stroke();}
    };
    const polygon=(points,color,edge,width=1)=>{
      ctx.beginPath();
      points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
      ctx.closePath();ctx.fillStyle=color;ctx.fill();
      if(edge){ctx.lineWidth=width;ctx.strokeStyle=edge;ctx.stroke();}
    };
    ctx.setTransform(2,0,0,2,160,160);ctx.clearRect(-80,-80,160,160);
    ctx.save();ctx.lineJoin='round';
    disk(0,0,77,'#0b122ae8','#080e21',3);
    disk(0,0,75,null,'#96aace',1.9);
    ctx.save();
    ctx.beginPath();ctx.arc(0,0,70,0,TAU);ctx.clip();
    ctx.save();ctx.transform(-c,-s,s,-c,...point(0,0));
    ctx.drawImage(this.survey,left,top,width,height);
    ctx.restore();
    for(const [x,z,r] of rocks)if(r>.82)disk(...point(x,z),r*scale,'#111d37','#344971');
    for(const r of [23,46,69])disk(0,0,r,null,'#c3d5ff27');
    ctx.beginPath();ctx.moveTo(0,0);
    ctx.arc(0,0,67,-2.25,-.89);ctx.closePath();
    ctx.fillStyle='#94eaff23';ctx.fill();
    ctx.fillStyle='#b7faff8c';
    for(let i=0;i<items.length;i+=6){
      if(!items[i].worth)continue;
      const [x,y]=point(items[i].x,items[i].z);ctx.fillRect(x-1,y-1,2,2);
    }
    for(const n of nodes){
      if(!n.hp||n.growth<.6)continue;
      const [x,y]=point(n.x,n.z);
      if(x*x+y*y>74*74)continue;
      ctx.save();ctx.translate(x,y);
      if(n.kind){
        polygon([[0,-7],[6,-4],[6,4],[0,7],[-6,4],[-6,-4]],'#ffae39','#110e25',2);
        polygon([[0,-5],[4,-2],[4,2],[0,5],[-4,2],[-4,-2]],'#754021','#fff099',1.7);
        disk(0,0,1.9,'#ffdb62');
      }else{
        const r=n.tier===2?6.6:5.4,color='#'+n.color[1].toString(16).padStart(6,'0');
        polygon([[0,-r],[r*.73,0],[0,r],[-r*.73,0]],color,'#071631',2.3);
        polygon([[0,-r],[0,r*.02],[-r*.73,0]],'#ffffffb0');
        polygon([[r*.73,0],[0,r],[-r*.73,0]],'#07134940');
      }
      ctx.restore();
    }
    // Keep the striped awning on the rim for distant return trips.
    const [shopX,shopY]=point(campX,campZ),k=Math.min(1,61/Math.hypot(shopX,shopY));
    ctx.save();ctx.translate(shopX*k,shopY*k);
    disk(0,0,8.1,'#19243f','#ffdd76',1.2);
    polygon([[-6,5],[-6,-3],[6,-3],[6,5]],'#ffd066','#14142a',2);
    ctx.fillStyle='#8d482f';ctx.fillRect(-2,-1,4,6);
    polygon([[-8,0],[-5,-6],[5,-6],[8,0]],'#f7543c','#151b36',1.5);
    for(const i of [-1,1])polygon([[i,-5],[3*i,-5],[4*i,-.5],[i,-.5]],'#fff6ce');
    ctx.restore();
    if(goal){
      const [x,y]=point(goal.x,goal.z),k=Math.min(1,63/Math.hypot(x,y));
      disk(x*k,y*k,9+sin(time*5)*1.7,null,'#fff06a',2.1);
    }
    polygon([[0,-9],[7,6],[0,3],[-7,6]],'#54eaff','#07162e',4);
    polygon([[0,-9],[7,6],[0,3],[-7,6]],'#4beaff','#efffff',1.5);
    ctx.restore();
    for(let i=0;i<36;i++){
      ctx.rotate(TAU/36);
      ctx.fillStyle=i%9?'#92adcf9a':'#fff8dd';
      ctx.fillRect(-.65,-74,1.3,i%9?2.5:5);
    }
    polygon([[0,-69],[-5,-77],[5,-77]],'#66f6ff','#0d1936',1.6);
    ctx.restore();
  }
}
