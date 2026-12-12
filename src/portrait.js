import * as T from 'three';
import {createRelic} from './relics.js';
const cache=new Map();

// Render the actual in-game model for each journal and map entry, once.
export function portrait(renderer,kind){
  if(cache.has(kind))return cache.get(kind);
  const size=150,scene=new T.Scene(),camera=new T.OrthographicCamera(-2.1,2.1,2.1,-2.1,.1,24);
  camera.position.set(3.3,5.25,10);camera.lookAt(0,1.35,0);
  const model=createRelic(kind,1);
  const key=new T.DirectionalLight(0xfff5dc,2.45),rim=new T.DirectionalLight(0x99dbff,2.35);
  key.position.set(-3,6,5);rim.position.set(3,4,-6);
  scene.add(model,key,rim,new T.HemisphereLight(0xe1efff,0xeeccff,1.67));
  const target=new T.WebGLRenderTarget(size,size,{samples:2});
  target.texture.colorSpace=T.SRGBColorSpace;
  const old=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha();
  renderer.setClearColor(0,0);
  renderer.setRenderTarget(target);
  renderer.render(scene,camera);
  const pixels=new Uint8Array(size*size*4);
  renderer.readRenderTargetPixels(target,0,0,size,size,pixels);
  renderer.setRenderTarget(null);
  renderer.setClearColor(old,alpha);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d'),image=ctx.createImageData(size,size);
  for(let y=0;y<size;y++)image.data.set(pixels.subarray(y*size*4,(y+1)*size*4),(size-y-1)*size*4);
  ctx.putImageData(image,0,0);
  const uri=canvas.toDataURL();
  model.traverse(c=>{c.geometry?.dispose();c.material?.dispose();});target.dispose();
  cache.set(kind,uri);
  return uri;
}
