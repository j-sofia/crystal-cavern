import * as T from 'three';
import {build, joint, bladeTiers} from './miner.js';
import {texture, TAU, sin, cos, clamp} from './graphics.js';

const {smoothstep} = T.MathUtils;
const brass=0xffae2d, gold=0xffdb6e, bronze=0xa5541e, steel=0x24324e, dark=0x142039;
const cyan=0x51f7ff, blue=0x0b8196;
const bladeWidth=level=>1+Math.min(.055,Math.max(0,level-5)*.01);

// Both tools share the same grip and sleeve. The handles meet the curled
// fingers at local zero, so the wrist stays planted during a tool swap.
function glove(hand,lit) {
  const grip=joint(hand);
  grip.rotation.y=.22;
  const mesh=build(grip,lit);
  const palm=0x893b24, leather=0xac4c25, trim=0x5e2923;
  mesh.box(palm,.046,-.004,.012,.109,.151,.118,.044);
  for(let i=0;i<4;i++){
    const h=.057-.038*i,x=[0,-.005,-.002,.007][i];
    mesh.box(trim,x,h,-.035,.139,.040,.062,.020);
    mesh.box(leather,x,h+.002,-.038,.137,.037,.068,.018);
    mesh.box(i===3?palm:leather,x-.045,h,-.002,.05,.036,.083,.017);
    mesh.box(palm,x-.035,h-.001,.028,.062,.035,.041,.017);
  }
  mesh.oval(palm,.033,.003,.053,.116,.128,.086,0,0,-.54);
  mesh.box(0xbd5725,.009,.039,.069,.121,.065,.061,.03,0,-.22,-.53);
  mesh.box(0xd87730,-.037,.061,.049,.070,.052,.058,.023,0,-.54,-.11);
  mesh.box(0xf49741,-.047,.066,.059,.040,.043,.043,.019,0,-.54,-.11);
  for(let i=0;i<3;i++){
    mesh.oval(0xe69b4b,.004+.012*i,.025-.007*i,.099,.006,.009,.005,0,0,-.49);
  }
  // Stitched leather pad and turned cuff.
  mesh.box(0x74301e,.066,-.018,.068,.083,.092,.029,.014,0,.3,-.16);
  mesh.box(0xa14b29,.066,-.018,.077,.074,.081,.024,.011,0,.3,-.16);
  for(let i=0;i<5;i++)mesh.box(0xf5b074,.042+i*.002,-.043+i*.012,.095,.004,.007,.003,.001,0,.3,.55);
  for(let i=0;i<4;i++)mesh.oval(0xca6a2f,.082,.047-i*.035,-.029,.045,.033,.043);
  mesh.finish();
}

function sleeve(scene,lit) {
  const elbow=joint(scene),m=build(elbow,lit);
  // The elbow extends past the bottom of the frame at every swing angle.
  m.drum(0x097781,0,.79,0,.127,.092,1.25);
  m.drum(0x10a49c,0,.194,0,.106,.095,.052);
  m.drum(0x4d2730,0,.08,0,.090,.068,.177);
  m.drum(0x863720,0,.066,0,.092,.076,.092);
  m.drum(0x61282a,0,.13,0,.098,.095,.081);
  m.drum(0xa5541e,0,.126,0,.099,.099,.057);
  m.drum(brass,0,.123,0,.100,.100,.044);
  m.drum(gold,0,.137,0,.101,.101,.007);
  for(let i=0;i<8;i++){
    const a=i*TAU/8;
    m.oval(bronze,.099*cos(a),.123,.099*sin(a),.018,.018,.018);
  }
  m.finish();
  const axis=new T.Vector3(),up=new T.Vector3(0,1,0);
  return (hand,width,size)=>{
    elbow.position.set(.047,-.042,.043).applyMatrix4(hand.matrixWorld);
    axis.set(.58*width,-.78,-.99).sub(elbow.position);
    elbow.scale.set(size,Math.max(size,axis.length()*.81),size);
    elbow.quaternion.setFromUnitVectors(up,axis.normalize());
  };
}

// The sides of each tooth have separate bevels and reflective facets. The
// metal takes a new color with each upgrade while the leather grip stays put.
function makeBlade(hand,lit) {
  const blade=joint(hand,0,.396,0),m=build(blade,lit);
  const profile=[
    [-.284,-.117,.001,.001],[-.221,-.044,.027,.023],[-.149,-.004,.042,.036],
    [-.082,.006,.052,.041],[0,.006,.059,.045],
    [.082,.006,.052,.041],[.149,-.004,.042,.036],[.221,-.044,.027,.023],[.267,-.104,.004,.005]
  ];
  // Interpolate the forged curve along the blade. Separate strips keep the
  // cutting bevels crisp while sharing normals all the way out to each tip.
  const sections=[];
  for(let i=0;i<profile.length-1;i++){
    const a=profile[Math.max(0,i-1)],b=profile[i],c=profile[i+1],d=profile[Math.min(i+2,profile.length-1)];
    for(let j=0;j<4;j++){
      const t=j/4;
      sections.push(b.map((v,k)=>{
        const from=(c[k]-a[k])*.5,to=(d[k]-v)*.5;
        return v+t*(from+t*(3*(c[k]-v)-2*from-to+t*(2*(v-c[k])+from+to)));
      }));
    }
  }
  sections.push(profile.at(-1));
  const rows=sections.map(([x,y,h,w])=>[
    [x,y+h,0],[x,y+.71*h,w*.76],[x,y+.53*h,w],
    [x,y-.21*h,w],[x,y-.68*h,w*.71],[x,y-h,0],
    [x,y-.68*h,-w*.71],[x,y-.21*h,-w],[x,y+.53*h,-w],[x,y+.71*h,-w*.76]
  ]);
  const facets=[0,0,1,2,1,1,2,1,0,0].map((shade,edge)=>{
    const a=[],indices=[],next=(edge+1)%10;
    for(let i=0;i<rows.length;i++){
      const j=i*2;
      a.push(...rows[i][edge],...rows[i][next]);
      if(i)indices.push(j-2,j-1,j,j,j-1,j+1);
    }
    const g=new T.BufferGeometry();
    g.setIndex(indices);
    g.setAttribute('position',new T.Float32BufferAttribute(a,3));
    const [start,end]=m.add(g,bladeTiers[0][shade],0,0,0);
    return {start,end,shade};
  });
  const {position,color}=m.finish().attributes;
  const tint=new T.Color(),white=new T.Color(0xffffff),cool=new T.Color(0x3bdfff);
  const gems=joint(blade),inlay=build(gems,new T.MeshBasicMaterial({color:0xeaffff}));
  for(const side of [-1,1]){
    inlay.box(0xffffff,.113*side,.010,.039,.029,.029,.007,.002,0,.082*side,Math.PI/4);
  }
  inlay.finish();
  let current;
  return level=>{
    if(level===current)return;
    current=level;
    gems.visible=level>=6;
    blade.scale.x=bladeWidth(level);
    for(const {start,end,shade} of facets){
      for(let i=start;i<end;i++){
        tint.set(bladeTiers[level][shade]);
        const edge=Math.abs(position.getX(i));
        if((level===5||level>=12)&&edge>.105)tint.offsetHSL((level===13?-2.74:2.1)*(edge-.105),0,.06);
        if(edge<.09)tint.multiplyScalar(.72);
        if(!level&&shade===1)tint.lerp(cool,.27);
        if(edge>.245)tint.lerp(white,.64);
        color.setXYZ(i,tint.r,tint.g,tint.b);
      }
    }
    color.needsUpdate=true;
  };
}

function makePick(hand,lit,metal) {
  const shaft=build(hand,lit),head=build(hand,metal);
  shaft.drum(0xb66029,0,.082,0,.035,.026,.478);
  shaft.drum(0x492638,0,.024,0,.032,.031,.31);
  for(let i=0;i<4;i++){
    shaft.drum(i%2?0x7e3928:0x9e4a28,0,.081+.023*i,0,.034,.036,.023,0,0,-.19);
  }
  // A slightly twisted walnut grain follows the tapered shaft.
  for(let i=0;i<7;i++){
    const path=[0,.25,.5,.75,1].map(t=>{
      const a=i*TAU/7+.1*sin(t*5+i),r=.03245+.0015*t;
      return new T.Vector3(r*sin(a),.19+t*.12,r*cos(a));
    });
    shaft.add(new T.TubeGeometry(new T.CatmullRomCurve3(path),10,.0009,4,false),
      i%2?0xd38344:0x8d401c,0,0,0);
  }
  head.oval(brass,-.009,.232,.029,.011,.011,.011);
  for(const y of [-.119,.179,.301]){
    head.drum(bronze,0,y,0,.040,.040,.031);
    head.drum(brass,0,y+.003,0,.041,.041,.022);
    head.drum(gold,0,y+.011,0,.0415,.0415,.004);
  }
  head.drum(dark,0,.389,0,.063,.051,.186);
  head.drum(steel,0,.399,0,.069,.064,.116);
  head.drum(0x58738b,0,.477,0,.035,.049,.025);
  for(const y of [.333,.465]){
    head.drum(bronze,0,y-.004,0,.072,.071,.025);
    head.drum(brass,0,y+.002,0,.073,.073,.021);
    head.drum(gold,0,y+.009,0,.074,.074,.006);
  }
  // A faceted, luminous crystal set into the metal socket.
  head.box(bronze,0,.398,.061,.080,.080,.022,.006,0,0,Math.PI/4);
  head.box(brass,0,.398,.068,.074,.074,.020,.005,0,0,Math.PI/4);
  head.box(dark,0,.398,.077,.057,.057,.010,.002,0,0,Math.PI/4);
  head.add(new T.CylinderGeometry(.024,.035,.012,4),0x04c9ee,0,.398,.086,Math.PI/2);
  head.add(new T.CylinderGeometry(.012,.024,.007,4),0x6bfaff,0,.398,.096,Math.PI/2);
  for(const side of [-1,1]){
    // Engraved brass chevrons nest into the bevels of each tooth.
    for(let i=0;i<2;i++)for(const direction of [-1,1]){
      const x=(.084+.01*i)*side;
      head.box(i?0x21435f:brass,x,.397+.018*direction,.041,.006,.038,.004,
        .001,0,.074*side,.59*direction*side);
    }
    head.oval(gold,.045*side,.398,.053,.008,.008,.009);
  }
  shaft.finish();head.finish();
  return makeBlade(hand,metal);
}

function makeVacuum(hand,lit,metal) {
  const shell=build(hand,lit);
  shell.drum(dark,0,.015,0,.029,.033,.235);
  shell.finish();
  const barrel=joint(hand,0,.141,0),body=build(barrel,metal);
  const light=new T.MeshBasicMaterial({color:cyan});
  const bright=build(barrel,light);
  const drum=(color,z,r1,r2,h)=>body.drum(color,0,0,z,r1,r2,h,Math.PI/2);
  drum(steel,0,.076,.075,.236);
  drum(blue,-.005,.082,.081,.149);
  for(const z of [-.06,.062]){
    drum(bronze,z,.088,.088,.026);
    drum(brass,z+.003,.0885,.0885,.016);
    drum(gold,z+.01,.089,.089,.005);
  }
  for(let i=0;i<8;i++){
    const a=i*TAU/8;
    body.box(steel,.082*cos(a),.082*sin(a),0,.009,.034,.102,.004,0,0,a);
    bright.box(cyan,.087*cos(a),.087*sin(a),0,.005,.014,.078,.002,0,0,a);
  }
  // Two curved copper return pipes loop around the cooling fins.
  for(const side of [-1,1]){
    const tube=new T.CatmullRomCurve3([
      [side*.062,.028,.107],[side*.090,.044,.094],[side*.106,.039,.033],
      [side*.106,.039,-.052],[side*.092,.034,-.087],[side*.057,.033,-.114]
    ].map(p=>new T.Vector3(...p)));
    body.add(new T.TubeGeometry(tube,18,.008,8),0xf88831,0,0,0);
    for(const z of [-.038,.036]){
      body.drum(steel,side*.106,.039,z,.013,.013,.012,Math.PI/2);
      body.drum(brass,side*.106,.039,z+.003,.0135,.0135,.006,Math.PI/2);
    }
  }
  // The intake flares out from the hose and is rimmed with bright brass.
  drum(dark,-.13,.071,.104,.103);
  drum(steel,-.144,.084,.108,.067);
  body.torus(brass,0,0,-.175,.101,.013);
  body.torus(gold,0,0,-.175,.109,.004);
  bright.torus(cyan,0,0,-.146,.097,.007);
  bright.torus(cyan,0,0,-.094,.078,.006);
  drum(steel,.098,.066,.087,.056);
  drum(dark,.128,.066,.065,.01);
  body.torus(brass,0,0,.129,.063,.008);
  bright.torus(cyan,0,0,.136,.049,.0038);
  for(let i=0;i<12;i++){
    const a=i*TAU/12;
    body.drum(bronze,.063*cos(a),.063*sin(a),.137,.0036,.0045,.004,Math.PI/2);
    body.box(steel,.099*cos(a),.099*sin(a),-.153,.012,.024,.039,.005,0,.28,a);
  }
  // Swept turbine blades, seen through a brass-rimmed inspection window.
  const rotor=joint(barrel,0,0,.136),vanes=build(rotor,light),fan=build(rotor,metal);
  const blade=new T.Shape();
  blade.moveTo(.008,.002);
  blade.bezierCurveTo(.021,.001,.032,.002,.04,.009);
  blade.lineTo(.034,.021);
  blade.bezierCurveTo(.026,.009,.017,.008,.008,.007);
  blade.closePath();
  for(let i=0;i<7;i++){
    const a=i*TAU/7;
    fan.add(new T.ExtrudeGeometry(blade,{depth:.004,curveSegments:5,bevelSegments:1,bevelSize:.001,bevelThickness:.001}),
      0x1889af,0,0,0,0,0,a);
    vanes.add(new T.ShapeGeometry(blade,6),cyan,0,0,.0055,0,0,a);
  }
  vanes.finish();fan.finish();
  drum(brass,.141,.012,.016,.011);
  drum(gold,.147,.006,.009,.004);
  body.finish();bright.finish();
  const halo=new T.Sprite(new T.SpriteMaterial({
    color:cyan,map:texture('glow'),depthWrite:false,blending:T.AdditiveBlending
  }));
  barrel.add(halo);
  halo.position.z=-.17;
  const core=halo.clone();
  core.material=halo.material.clone();
  core.position.z=.155;
  core.scale.setScalar(.28);
  barrel.add(core);
  const lip=joint(barrel,0,0,-.182);
  const edge=joint(lip,0,.104,0);
  return {rotor,light,halo,core,lip,edge};
}

// The tools use their own lens so dashing and changing field of view never
// clip the hands against the cave, even while standing right against a wall.
export function createViewmodel(){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(Math.atan(.5/1.4)*360/Math.PI,1,.03,5);
  const key=new T.DirectionalLight(0xffedca,2.55),rim=new T.DirectionalLight(0x70eaff,3.3);
  key.position.set(-3,6,4);rim.position.set(3,4,-5);
  const bounceLight=new T.DirectionalLight(0x5adfff,.5);
  bounceLight.position.set(-.32,0,-1);
  const reflection=new T.Color();
  scene.add(key,rim,bounceLight,new T.HemisphereLight(0xe1ebff,0xb8a5ff,1.62));
  const lit=new T.MeshPhongMaterial({vertexColors:true,specular:0x211625,shininess:27});
  const metal=new T.MeshPhongMaterial({vertexColors:true,specular:0x999ac9,shininess:45});
  const hand=joint(scene),pick=joint(hand),vac=joint(hand);
  glove(hand,lit);
  const arm=sleeve(scene,lit);
  const equip=makePick(pick,lit,metal);
  const {rotor,light,halo,core,lip,edge}=makeVacuum(vac,lit,metal);
  const glint=new T.Sprite(new T.SpriteMaterial({
    map:texture('star'),depthWrite:false,blending:T.AdditiveBlending
  }));
  glint.position.set(-.006,.41,.103);pick.add(glint);
  const nozzle=new T.Vector2(.69,.65),point=new T.Vector3();
  const interruptPos=new T.Vector3(),interruptRotation=new T.Quaternion();
  let suction=0,sway=0,lift=0,drop=0,bank=0,wasSwinging=false,interrupt=0;

  function update({time=0,dt=0,walk=0,stride=0,swing=0,vacuum=false,dash=0,level=0,boost=0,
    slide=0,rise=0,land=0,rush=0,lean=0,toolSwap=vacuum?1:0,
    turn=0,tilt=0,reflectionColor=cyan,reflectionStrength=.4,steady=false,aspect=innerWidth/innerHeight}={}){
    if(camera.aspect!==aspect){camera.aspect=aspect;camera.updateProjectionMatrix();}
    equip(level);
    pick.scale.y=1+.008*level;
    const k=1-Math.exp(-dt*10);
    bounceLight.color.lerp(reflection.setHex(reflectionColor),k);
    bounceLight.intensity+=(reflectionStrength-bounceLight.intensity)*k;
    const size=clamp(aspect/1.64,.48,1);
    const breath=steady?0:sin(time*2.46),pace=steady?0:walk*sin(stride),bounce=steady?0:walk*cos(stride*2);
    const motion=steady?0:dash;
    suction+=(Number(vacuum)-suction)*(1-Math.exp(-dt*24));
    // Positive yaw looks left and pitch looks up. Hands lag behind each turn.
    sway=steady?0:clamp(sway*Math.exp(-dt*12)+turn*.11,-.046,.046);
    lift=steady?0:clamp(lift*Math.exp(-dt*12)+tilt*.11,-.046,.046);
    // Suction cancels damage immediately. Carry the wrist out of a
    // half-finished strike so the pick never snaps back to idle first.
    if(wasSwinging&&toolSwap>0){
      interruptPos.copy(hand.position);interruptRotation.copy(hand.quaternion);
      interrupt=1;
    }
    wasSwinging=swing>0;
    const vacuumUp=toolSwap>=.5;
    const stow=smoothstep(1-Math.abs(toolSwap*2-1),0,1);
    pick.visible=!vacuumUp;vac.visible=vacuumUp;
    const follow=1-Math.exp(-dt*21);
    drop=steady?0:drop+(.034*rise+.059*land-drop)*follow;
    bank=steady?0:bank+(lean-bank)*follow;
    const tuck=steady?0:slide*(1-motion),speed=steady?0:rush*(1-motion);
    const drift=sway-.018*bank;
    const dip=lift+drop+.019*speed;
    const wind=smoothstep(swing,0,.23)*(1-smoothstep(swing,.25,.49));
    const cut=smoothstep(swing,.25,.49)*(1-smoothstep(swing,.54,.89));
    const arc=smoothstep(swing,0,.23)*(1-smoothstep(swing,.63,.98));
    const through=smoothstep(swing,.49,.63)*(1-smoothstep(swing,.64,.94));
    const brace=tuck*(1-cut)*(1-wind)*(1-through);
    if(vacuumUp){
      const aim=smoothstep(toolSwap,.5,1);
      hand.position.set(.328*aspect+size*(-.051*aim-.016*pace+drift-.031*tuck),
        -.382+size*(.057*aim+.005*breath+.011*bounce-.05*motion-dip*.79-.017*tuck),
        -1.4-.015*pace);
      hand.rotation.set(.14-.021*aim-.15*motion+.024*pace-.07*tuck-drop,
        .47+.042*aim+.071*tuck,.03-.092*tuck+.049*bank,'YXZ');
    }else{
      // Cock back above the shoulder, swing down from the wrist, follow
      // through below the reticle, then recover. Depth stays nearly fixed.
      hand.position.set(.329*aspect+size*(.019*pace+.025*motion+drift-.057*brace),
        -.346+size*(.005*breath+.012*bounce-.077*motion-dip-.033*brace),
        -1.4+.025*wind+.022*pace);
      hand.rotation.set(-.19+.54*wind-.08*cut-.52*through-.31*motion+.04*pace-.18*brace-2*drop,
        -.88+.37*wind+.39*cut-.18*through+.23*brace,
        .046-.18*wind+.25*cut+.26*through+.026*pace-.08*motion-sway+.41*brace+.045*bank,'ZXY');
      if(arc>0){
        // A continuous downstroke passes through the reticle at .49. Solving
        // back from the tooth keeps contact precise for every blade width.
        const travel=1-smoothstep(swing,.255,.645)/smoothstep(.49,.255,.645);
        const x=size*(.201*Math.min(1,aspect)*(1-smoothstep(swing,.25,.49))-.026*through);
        const y=size*.289*travel;
        point.set(-.284*bladeWidth(level),.279,0).applyQuaternion(hand.quaternion).multiplyScalar(size);
        hand.position.x+=arc*(x-point.x-hand.position.x);
        hand.position.y+=arc*(y-point.y-hand.position.y);
      }
    }
    hand.position.y-=.82*size*stow;
    hand.position.x+=.078*size*stow;
    hand.rotation.x-=.48*stow;
    if(vacuumUp)interrupt=0;
    if(interrupt){
      interrupt=Math.max(0,interrupt-dt*8);
      const blend=smoothstep(interrupt,0,1);
      hand.position.lerp(interruptPos,blend);
      hand.quaternion.slerp(interruptRotation,blend);
    }
    hand.scale.setScalar(size);
    hand.updateMatrixWorld();
    arm(hand,aspect,size);
    rotor.rotation.z+=dt*(1.48+23*suction);
    light.color.set(boost>0?0xf5a6ff:cyan).multiplyScalar(.61+suction*.97);
    halo.material.color.copy(light.color);
    core.material.color.copy(light.color);
    core.material.opacity=.15+suction*(.44+.14*sin(time*16));
    halo.material.opacity=.21+suction*(.78+.15*sin(time*23));
    halo.scale.setScalar(.48+.16*suction);
    const glimmer=Math.max(boost>0?.4:0,Math.pow(Math.max(0,sin(time*1.86)),44),wind*.65);
    glint.visible=glimmer>.03;
    glint.scale.setScalar(.128*glimmer);
    glint.material.opacity=glimmer;
    glint.material.rotation=time*.47;
    point.setFromMatrixPosition(lip.matrixWorld).project(camera);
    nozzle.set(.5+.5*point.x,.5-.5*point.y);
    const ndcY=point.y;
    nozzle.radius=Math.abs(point.setFromMatrixPosition(edge.matrixWorld).project(camera).y-ndcY);
  }
  function render(renderer,state){
    if(state)update(state);
    const clear=renderer.autoClear;
    renderer.autoClear=false;
    renderer.clearDepth();
    renderer.render(scene,camera);
    renderer.autoClear=clear;
  }
  return {render,nozzle,update};
}
