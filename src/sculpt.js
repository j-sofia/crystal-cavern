import * as T from 'three';

// A small parametric modelling kit shared by the cave relics and merchant.
// Sample colours as well as vertices for textile folds and pearlescent shells.
const {sin,cos,PI}=Math;
export function skin(cols,rows,surface,reverse=false,colour){
  const mesh=new T.BufferGeometry(),v=[],c=[],indices=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const u=i/cols,t=j/rows;
    v.push(...surface(u,t));
    if(colour)c.push(...new T.Color(colour(u,t)).toArray());
    if(i<cols&&j<rows){
      const a=j*(cols+1)+i,b=a+1,d=a+cols+1,e=d+1;
      if(reverse)indices.push(a,e,b,a,d,e);
      else indices.push(a,b,e,a,e,d);
    }
  }
  mesh.setAttribute('position',new T.Float32BufferAttribute(v,3));
  if(c.length)mesh.setAttribute('color',new T.Float32BufferAttribute(c,3));
  mesh.setIndex(indices);mesh.computeVertexNormals();
  return mesh;
}

// Loft a sequence of hand-shaped elliptical cross sections along an axis.
// Each slice defines height, lateral and sagittal radii, and local offsets.
export function loft(slices,n=24,warp){
  return skin(n,slices.length-1,(u,t)=>{
    const [y,w,d,x=0,z=0]=slices[Math.round(t*(slices.length-1))];
    const a=u*PI*2;
    const p=[x+sin(a)*w,y,z+cos(a)*d];
    return warp?warp(p,a,t):p;
  });
}

// Taper a curved strand from root to tip. A transported frame prevents a
// ribbon or tuft from abruptly flipping at an inflection point.
export function tuft(knots,n=12,sides=7){
  const path=new T.CatmullRomCurve3(knots.map(([x,y,z])=>new T.Vector3(x,y,z)));
  const {normals,binormals}=path.computeFrenetFrames(n,false);
  return skin(sides,n,(u,t)=>{
    const v=t*(knots.length-1),i=Math.min(knots.length-2,Math.floor(v)),r=knots[i][3]*(i+1-v)+knots[i+1][3]*(v-i);
    const j=Math.round(n*t),a=2*PI*u;
    return path.getPoint(t).addScaledVector(normals[j],r*cos(a)).addScaledVector(binormals[j],r*sin(a)).toArray();
  });
}
