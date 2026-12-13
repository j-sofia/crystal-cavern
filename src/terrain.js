import * as T from 'three';

// Expand the galleries away from the entry wall. Distances for jumping,
// mining and circling a relic are still measured in the original metres.
export const mapScale=1.5;
export const mapX=x=>x*mapScale;
export const mapZ=z=>(z+7.65)*mapScale-7.65;
export const bounds={x:mapX(25),zMin:mapZ(-7.65),zMax:mapZ(24)};

// Clockwise outlines in X/Z, beginning near the entrance. The same profile
// defines the collision boundary, the wall of the mine and the survey map.
export const outlines=[
  [[-20.3,-1.7],[-15.5,-7.4],[-4,-7.65],[9,-7.65],[16.1,-7.5],[20.1,-4.7],[21.1,0.8],[17.5,5.6],[20.5,10.2],[18.2,15.3],[11.7,17.6],[6.6,16.3],[2.2,17.4],[-5,20],[-13.9,18.2],[-18.7,14.3],[-17.9,9.7],[-21.6,5.6]],
  [[-22,-2],[-14,-7.5],[3,-7.65],[12,-7.1],[21,-5.8],[23.5,2],[22.7,9.7],[17,14.4],[16.5,19.2],[10,23.5],[5.4,19.5],[2,11.4],[-2,10.1],[-5.9,19.7],[-13,22.3],[-19,18.7],[-22.5,12],[-18.6,6.6]],
  [[-15.9,-5.2],[-11.5,-7.65],[7.8,-7.65],[11.9,-2.6],[17.1,-4.3],[21.4,-3.3],[24.3,1.1],[23.8,6.7],[20.4,11.4],[15,12.7],[10.3,11.3],[9.3,17.5],[5.7,21.7],[0.2,22.9],[-5.8,20.2],[-8.8,14.1],[-12.4,13.1],[-17.7,14.9],[-22.7,12.3],[-24.2,7.8],[-23.6,3.2],[-20.4,0.1],[-16.3,-0.5]],
  [[-23,-5],[-17,-7.6],[-9,-5.5],[-5,-7.65],[4,-7.65],[9,-5.6],[16,-7.5],[22.3,-5.5],[18.5,1.8],[24.6,7.5],[15.8,10.6],[12.2,21.9],[5.5,19.6],[0,15.2],[-8,23.5],[-13.2,19.5],[-14.2,12.1],[-24.2,8.8],[-19,2.3]],
  [[-20.5,-4.9],[-14,-7.5],[5,-7.65],[10,-5.8],[19.6,-7.3],[20.8,-0.8],[18.3,4.7],[20.8,8.6],[19.7,17.2],[14.2,21.3],[9.7,18.4],[3.9,12.3],[1.4,17.8],[-5.6,21.8],[-9.4,20.1],[-15.6,23.7],[-19.5,19.8],[-20.9,12],[-16.6,6.8],[-13.8,3.5],[-19.6,1.2]],
  [[-10,-7.65],[8,-7.65],[13,-4.6],[18.3,-5.9],[23.5,-2.3],[24.1,2.3],[20.3,6.6],[22.1,11.9],[19,15.3],[13.7,14.3],[11.8,19.6],[6,22.4],[0,19.8],[-5.5,22.8],[-11.5,20.8],[-14.7,16.5],[-21.3,15.7],[-24.3,9.8],[-22.5,3.5],[-17.8,0.4],[-14.5,-2.55]],
  [[-20.6,-5.2],[-15,-5.2],[-15,-7.65],[12,-7.65],[12,-5.3],[20.4,-5.3],[20.4,4],[17.9,4],[17.9,8.8],[20.6,8.8],[20.6,19],[10,19],[10,14.7],[6.7,14.7],[6.7,19.2],[9,19.2],[9,23.3],[-9.6,23.3],[-9.6,17.8],[-15.4,17.8],[-15.4,14.4],[-20.7,14.4]],
  [[-22,-2],[-12,-7.65],[7.4,-7.65],[9.8,-4.5],[17.3,-7.5],[24.7,1.6],[19.2,8.5],[10.6,7.9],[15.3,16.9],[8.7,22.8],[0.8,20.3],[-3.5,13.9],[-6.4,20.1],[-15.7,17.6],[-23.7,9],[-16.9,5.8]],
  [[-18,-7.65],[18,-7.65],[18,-2.9],[23.4,-0.5],[23.4,8.3],[19,9.6],[19,18.7],[9,18.7],[9,13.5],[5.7,13.5],[5.7,22.7],[-5.7,22.7],[-5.7,13.5],[-9,13.5],[-9,18.7],[-19,18.7],[-19,9.6],[-23.4,8.3],[-23.4,-0.5],[-18,-2.9]],
  [[-11.6,-7.65],[10,-7.65],[17,-3.8],[22.3,2.3],[23.8,9.3],[22.2,15.4],[17.3,19.6],[12,21.5],[6.3,20.1],[0,11.5],[-6.3,20.1],[-12,21.5],[-17.3,19.6],[-22.2,15.4],[-23.8,9.3],[-22.3,2.4],[-17.8,-3.2]]
].map(poly=>poly.map(([x,z])=>[mapX(x),mapZ(z)]));

// Position the seams individually. Keep a route around every ore and enough
// room to sprint round the four moving relics, even in the narrow galleries.
export const sites=[
  [[2.96,0.16],[-4.09,2.97],[7.06,-4.6],[-9.76,0.5],[9.79,4.14],[0.55,9.72],[-8.65,8.87],[16.19,-3.84],[16.83,1.85],[-15.07,-3.18],[-17.33,3.8],[15.65,12.3],[-14.58,12.82],[6.26,13.32],[-4.88,13.19],[4.25,5.59],
    [-3.67,5.45],[-8.33,-5.22],[-9.67,16.45],[0.67,15.45],[11.33,-1.22],[14.67,6.78],[4.67,6.12],[-13.67,7.45]],
  [[2.95,0.15],[-4.14,2.89],[7.83,-3.91],[-9.88,0.27],[11.71,6.06],[-0.32,7.55],[-9.4,16.76],[16.87,-2.61],[19.66,2.74],[-17.31,-0.94],[-12.81,5.84],[14.28,12.87],[-16.23,12.1],[9.92,17.61],[-6.87,8.61],[5.41,5.7],
    [6.67,11.12],[-15.33,18.12],[6.33,5.78],[-11,11.78],[-5.33,3.78],[14.33,1.78],[-6,13.45],[-17,3.78]],
  [[2.95,0.16],[-4.09,2.98],[6.21,-4.82],[-10.6,3.04],[10.27,7.61],[-1.31,8.92],[-7.58,9.05],[9.93,0.33],[18.92,0.22],[-12.47,-3.27],[-19.29,5.57],[18.33,8.1],[-15.36,10.02],[5.4,15.01],[-0.65,18.17],[4.25,6.02],
    [4.33,7.12],[-4.67,4.45],[-20.67,10.78],[-15.67,1.78],[-7.67,-1.55],[21.67,4.45],[0.67,13.45],[4,19.45]],
  [[2.95,0.15],[-4.09,2.97],[8.41,-2.59],[-10.34,-0.12],[10.33,7.61],[2.34,11.53],[-4.67,9.37],[17.46,-3.52],[13.82,1.98],[-16.51,-2.62],[-17.47,5.44],[17.67,6.76],[-10.21,10.23],[8.85,16.95],[-8.1,17.57],[4.38,5.8],
    [12.67,12.78],[-3,14.78],[5,6.45],[-0.33,5.45],[7.33,12.12],[-5,3.78],[-12.67,5.78],[13,-2.55]],
  [[2.95,0.15],[-4.06,2.98],[8.26,-3.15],[-9.76,0.45],[14.71,7.38],[-0.64,8.3],[-10.3,16.24],[16.88,-3.41],[12.52,1.49],[-16.04,-2.54],[-10.16,7.08],[14.53,14.95],[-15.35,17.42],[8.57,11.47],[-4.84,16.27],[5.06,5.85],
    [-16,10.45],[-8.33,-5.22],[5,6.78],[0.67,13.78],[-7.67,11.78],[-5.67,3.78],[18,11.45],[17.33,1.12]],
  [[2.96,0.15],[-4.09,2.97],[8.18,-3.49],[-9.77,5.87],[9.78,2.71],[0.97,11.51],[-10.21,14.38],[17.01,-1.38],[16.46,4.63],[-10.35,-0.31],[-17.65,4.49],[10.93,9.81],[-18.18,10.34],[6.57,17.77],[-4.36,17.88],[4.35,6.08],
    [5.33,7.12],[-0.33,6.12],[21.67,1.45],[1,17.12],[-8.33,-5.22],[6.33,12.45],[11,14.78],[-5,4.12]],
  [[2.96,0.15],[-4.09,2.97],[7.61,-4.21],[-10.33,1.8],[12.91,7.37],[-0.71,8.36],[-10.9,8.08],[10.57,1.43],[17.13,-0.11],[-11.75,-4.33],[-17.24,1.7],[16.71,14.48],[-17.08,9.82],[2.25,19.31],[-6.23,12.63],[4.99,5.87],
    [-6.67,20.12],[-12.67,15.12],[3,13.45],[11.33,12.78],[7,5.45],[-5.67,6.78],[13,-2.88],[-7.33,-2.22]],
  [[2.95,0.17],[-4.06,2.97],[5.55,-4.6],[-15.69,-1.18],[9.07,1.81],[-2.25,9.04],[-11.31,7.78],[15.21,-2.24],[17.43,3.92],[-10.89,-4.64],[-10.13,1.64],[9.55,16.46],[-13.25,13.21],[2.65,15.03],[-7.14,14.38],[4.34,6.1],
    [3.33,7.12],[-15,4.12],[20,-0.55],[5.67,19.45],[-4,4.12],[13.33,5.78],[-7.33,-1.88],[6.67,13.12]],
  [[2.96,0.15],[-4.09,2.97],[7.44,-4.27],[-9.95,0.33],[9.11,1.88],[-1.28,9.15],[-8.1,8.6],[13.79,-4.28],[19.14,2.23],[-14.51,-4.16],[-18.94,3.41],[13.94,6.05],[-13.51,14.67],[13.47,14.86],[-0.62,18.77],[4.33,6.09],
    [3.33,13.78],[-15.67,8.78],[-8.33,-5.22],[4,7.12],[-4.67,4.45],[-3.33,14.12],[16.67,10.78],[14.33,0.78]],
  [[2.96,0.15],[-4.09,2.97],[7.67,-4.18],[-10.45,3.59],[10.72,5.96],[5.24,12.33],[-11.29,16.56],[14.27,-1.24],[19.43,4.62],[-11.62,-2.69],[-18.74,3.72],[18.67,11.35],[-18.48,11.58],[11.18,16.47],[-5.86,13.42],[4.34,6.04],
    [-0.67,9.12],[17,16.78],[13,11.12],[4.67,6.78],[-5.67,6.45],[-17,16.78],[-15,7.12],[-16.67,-0.88]]
].map(list=>list.map(([x,z],i)=>
  // Keep the opening veins and first puzzle within a short walk of camp.
  i<2||i===15?[x,z]:[mapX(x),mapZ(z)]));

export function isInside(index,x,z){
  const poly=outlines[index];
  let inside=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[j],b=poly[i];
    if((a[1]>z)!==(b[1]>z)&&x<a[0]+(z-a[1])*(b[0]-a[0])/(b[1]-a[1]))inside=!inside;
  }
  return inside;
}

// Nearest point on the playable wall and its inward unit normal. Use this
// same edge for deflection, wall jumps, and clamping an escaped position.
export function wallContact(index,x,z){
  const poly=outlines[index];
  let shortest=Infinity,edgeX=x,edgeZ=z,nx=0,nz=0,corner=0;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const a=poly[j],b=poly[i],dx=b[0]-a[0],dz=b[1]-a[1];
    const sq=dx*dx+dz*dz;
    const along=Math.min(1,Math.max(0,((x-a[0])*dx+(z-a[1])*dz)/sq));
    const u=a[0]+dx*along,v=a[1]+dz*along;
    const d=(u-x)**2+(v-z)**2;
    if(d>=shortest)continue;
    const length=Math.sqrt(sq);
    shortest=d;edgeX=u;edgeZ=v;
    nx=-dz/length;nz=dx/length;
    corner=Math.max(0,.001-along*length)-Math.max(0,.001-(1-along)*length);
  }
  return {x:edgeX,z:edgeZ,nx,nz,d:Math.sqrt(shortest),corner};
}

export function constrain(index,x,z){
  if(isInside(index,x,z))return [x,z];
  const c=wallContact(index,x,z);
  // Stay a hair inside either end of a segment, including convex corners.
  return [c.x+c.nx*.0002+c.nz*c.corner,c.z+c.nz*.0002-c.nx*c.corner];
}

// Distinct routes up the mountain. A terrace eases at the foot and crest
// but has a firm, nearly constant gradient across the playable ramp.
function ramp(distance,start,width){
  const t=(distance-start)/width;
  if(t<=0)return 0;
  if(t>=1)return 1;
  return t<.2?t*t*3.125:t>.8?1-(1-t)*(1-t)*3.125:(t-.1)*1.25;
}
function profile(index,x,z){
  x/=mapScale;
  z=(z-mapZ(0))/mapScale;
  switch(index){
    case 0: return 1.38*ramp(z-.18*x,7,5.6);
    case 1: return (x<0?2.48*ramp(-x+.23*z,8.2,9.6):2.85*ramp(x+.29*z,7,7.7))-1.08*ramp(z,4,5.8);
    case 2: return 3.41*ramp(z,4.35,8.6)+1.52*ramp(-x,8.2,6.7)*(1-ramp(z,4,7));
    case 3: return 2.72*ramp(x+.32*z,6,7.2)-1.56*ramp(-x+.23*z,8,5.8);
    case 4: return 3.72*ramp(z-.47*x,6.7,11.6)-1.24*ramp(x,6.4,5.9);
    case 5: return -2.27*ramp(z,3.9,7.4)+2.08*ramp(Math.abs(x),8,7.9);
    case 6: return 2.06*ramp(z,8.15,5.5)+1.79*ramp(x,8.6,5.8);
    case 7: return 2.41*ramp(z,3.8,6.8)+1.94*ramp(Math.abs(x),8.5,6.5);
    case 8: return 1.64*ramp(z,4,4.6)+1.6*ramp(z,9.7,4.6);
    case 9: return 2.64*ramp(Math.abs(x),x<0?9.5:8,x<0?8.8:7.3)-1.67*ramp(z,4,6.2)+1.34*ramp(z,11,5.3);
  }
}

// Sample once per expedition. The measured height also drives eye level,
// pickups, marker decals and the minimap. Local pads seat the ore on slopes.
export const terrainGrid={x:mapX(-27),z:mapZ(-15),step:mapScale/3,cols:163,rows:127};
const {x:left,z:back,step,cols,rows}=terrainGrid;
const maps=[];
function terrain(index){
  if(maps[index])return maps[index];
  const seam=sites[index].map(([x,z])=>[x,z,profile(index,x,z)+relief(index,x,z,x,z)]);
  const height=new Float32Array(cols*rows);
  for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
    const x=left+col*step,z=back+row*step;
    let y=profile(index,x,z);
    for(const [sx,sz,level] of seam){
      const d=(x-sx)**2+(z-sz)**2;
      if(d>8)continue;
      // Gradually follow the surrounding slope beyond each plinth.
      y+=(level-y-relief(index,x,z,sx,sz))*(1-ramp(Math.sqrt(d),.72,2.10));
    }
    height[row*cols+col]=y;
  }
  // Relax short ridges between adjacent pads. A steep diagonal on a
  // densely populated shelf otherwise catches rapid, uphill bunnyhops.
  const temp=new Float32Array(height.length);
  for(let pass=0;pass<5;pass++){
    for(let j=1;j<rows-1;j++)for(let i=1;i<cols-1;i++){
      const p=i+cols*j;
      const smooth=(height[p-1]+height[p+1]+height[p-cols]+height[p+cols])*.25;
      temp[p]=height[p]*.25+smooth*.75;
    }
    for(let j=1;j<rows-1;j++)for(let i=1;i<cols-1;i++)height[j*cols+i]=temp[j*cols+i];
  }
  // The shoulder of a shelf may climb in the same direction as the hill
  // beneath it. Ease steep patches between pads without flattening the lip.
  // Evaluate each end of a grid edge from the midpoint's side of the cliff.
  const slopes=[];
  const edges=[[1,0],[0,1],[1,1],[-1,1]];
  for(let row=0;row<rows-1;row++)for(let col=1;col<cols-1;col++){
    const x=left+col*step,z=back+row*step,i=row*cols+col;
    for(const [dx,dz] of edges){
      const u=x+step*dx,v=z+step*dz,j=i+dx+cols*dz;
      const mx=(x+u)/2,mz=(z+v)/2;
      const slope=relief(index,u,v,mx,mz)-relief(index,x,z,mx,mz);
      const dist=step*(dx&&dz?Math.SQRT2:1);
      if(Math.abs(height[j]-height[i]+slope)>.27*dist)slopes.push([i,j,slope,.764*dist]);
    }
  }
  for(let k=0;k<13;k++)for(const [i,j,slope,limit] of slopes){
    const d=height[j]-height[i]+slope;
    if(Math.abs(d)<=limit)continue;
    const adjust=(d-Math.sign(d)*limit)*.5;
    height[i]+=adjust;height[j]-=adjust;
  }
  return maps[index]={height};
}

// Face centers lie exactly on the floor lattice. The unit normal points
// uphill. Both ends and the back of each shelf have a continuous walk-up.
export const ledges=[
  [[-34/3,34/3,-1,0,7,12,2.81]],
  [[-47/3,8,0,1,22/3,12,2.12]],
  [[-23/3,6,0,1,23/3,12,2.15]],
  [[7/3,26/3,0,1,17/3,12,2.37]],
  [[44/3,10,0,1,6,12,2.82]],
  [[16/3,-10/3,1,0,20/3,12,2.45],[-38/3,10,-1,0,19/3,11,2.18]],
  [[-13,16/3,0,-1,23/3,12,2.61]],
  [[35/3,4,1,0,20/3,11,2.27]],
  [[49/3,11/3,0,-1,7,12,2.88]],
  [[55/3,22/3,0,1,20/3,11,2.38],[-35/3,1,0,-1,19/3,11,2.32]]
].map(list=>list.map(([x,z,nx,nz,w,d,rise])=>
  [mapX(x),mapZ(z),nx,nz,w*mapScale,d*mapScale,rise]));

export function nearCliff(index,x,z,r){
  return ledges[index].some(([cx,cz,nx,nz,w])=>
    Math.abs((x-cx)*nx+(z-cz)*nz)<r&&Math.abs((x-cx)*nz-(z-cz)*nx)<w+r);
}

// A corner on the lip belongs to two cells at different heights. Use a
// reference point inside the cell to choose which side we're measuring.
export function floorY(index,x,z,refX=x,refZ=z){
  const h=terrain(index).height;
  const u=Math.max(0,Math.min(cols-1.001,(x-left)/step));
  const v=Math.max(0,Math.min(rows-1.001,(z-back)/step));
  const col=Math.floor(u),row=Math.floor(v),p=row*cols+col;
  const a=h[p]+(h[p+1]-h[p])*(u-col),b=h[p+cols]+(h[p+cols+1]-h[p+cols])*(u-col);
  return a+(b-a)*(v-row)+relief(index,x,z,refX,refZ);
}
function relief(index,x,z,refX,refZ){
  let y=0;
  for(const [cx,cz,nx,nz,w,d,rise] of ledges[index]){
    if((refX-cx)*nx+(refZ-cz)*nz<0)continue;
    const along=Math.abs((x-cx)*nz-(z-cz)*nx),across=(x-cx)*nx+(z-cz)*nz;
    if(along>=w||across>=d)continue;
    y+=rise*(1-ramp(along,w*.24,w*.76))*(1-ramp(across,d*.44,d*.56));
  }
  return y;
}

// Two-channel fixed point allows hardware interpolation without a float
// texture extension. Decode in the vertex shader for ground-hugging effects.
function heightTexture(index){
  const map=terrain(index);
  if(!map.texture){
    const bytes=new Uint8Array(cols*rows*2);
    for(let i=0;i<map.height.length;i++){
      const x=left+(i%cols)*step,z=back+Math.floor(i/cols)*step;
      const fixed=Math.round((floorY(index,x,z)+4)*4096);
      bytes[2*i]=fixed>>8;bytes[2*i+1]=fixed&255;
    }
    const texture=new T.DataTexture(bytes,cols,rows,T.RGFormat);
    texture.magFilter=texture.minFilter=T.LinearFilter;
    texture.needsUpdate=true;
    map.texture=texture;
  }
  return map.texture;
}
export function drapeBillboard(effect,index){
  const mat=effect.mesh.material;
  if(!mat.uniforms.relief){
    const detail=effect.size>1000?3:effect.size>80?8:20;
    const patch=new T.PlaneGeometry(1,1,detail,detail);
    effect.geo.setIndex(patch.index);
    for(const key of ['position','uv'])effect.geo.setAttribute(key,patch.attributes[key]);
    mat.uniforms.relief={value:null};
    mat.uniforms.shafts={value:null};
    mat.vertexShader=`
      varying vec2 floorPoint;
      uniform sampler2D relief;
      float elevation(vec2 loc){
        vec2 uv=((loc-vec2(${left},${back}))/${step}+.5)/vec2(${cols}.,${rows}.);
        return dot(texture2D(relief,uv).rg,vec2(256.,1.)*(255./4096.));
      }
    `+mat.vertexShader.replace('vec4 center=', 'floorPoint=place.xz+vec2(offset.x,-offset.y);vec4 center=')
    .replace('vec4(offset.x,0.,-offset.y,0.)',
      'vec4(offset.x,elevation(place.xz+vec2(offset.x,-offset.y))-elevation(place.xz),-offset.y,0.)');
    mat.fragmentShader='varying vec2 floorPoint;'+shaftShader+mat.fragmentShader.replace(
      'void main(){','void main(){if(inShaft(floorPoint))discard;');
    mat.needsUpdate=true;
  }
  mat.uniforms.relief.value=heightTexture(index);
  mat.uniforms.shafts.value=shaftCenters[index];
}

// A persistent floor underneath each shaft lets the movement simulation
// carry a jump over it. A falling player is handled separately.
export const pits=[
  [[1.2,-4.62,2.05],[8.33,8.33,1.35]],
  [[9,1.33,2.63],[-12,-4.67,1.93],[16.67,7.67,1.8]],
  [[-5.5,13.6,2.06],[12.67,4,1.48]],
  [[1.03,-4.5,2.31],[8,2.67,1.93],[-9,4.33,1.62]],
  [[10,6.67,1.97],[7.67,1.67,1.79],[-5.33,8,1.87]],
  [[-5,9,2.97],[16.57,10.17,2.16]],
  [[7.13,10.27,1.98],[-2.5,15.7,2.09]],
  [[-16.4,9.1,2.19],[7.83,9.4,2.1],[-6.67,7.33,1.9]],
  [[8.77,8.8,2.47],[-11.33,5,2.02]],
  [[-1.1,7.93,2.88],[-10.67,9.33,2.81],[8.33,1.33,2.3]]
].map((list,index)=>list.map(([x,z,r],i)=>
  // Keep entrance shafts clear of the opening cluster and on their jump routes.
  i===0&&[0,3,9].includes(index)?[x,z,r]:[mapX(x),mapZ(z),r]));
export function isPit(index,x,z,margin=0){
  return pits[index].some(([cx,cz,r])=>(x-cx)**2+(z-cz)**2<(r+margin)**2);
}

// Use the same cylindrical cut for the stone, railway, shadows and decals.
const maxShafts=Math.max(...pits.map(p=>p.length));
export const shaftCenters=pits.map(list=>Array.from({length:maxShafts},(_,i)=>
  new T.Vector3(...(list[i]||[0,0,0]))));
export const shaftShader=`
  uniform vec3 shafts[${maxShafts}];
  bool inShaft(vec2 p){
    for(int j=0;j<${maxShafts};j++){
      vec2 d=p-shafts[j].xy;
      if(dot(d,d)<shafts[j].z*shafts[j].z)return true;
    }
    return false;
  }
`;
