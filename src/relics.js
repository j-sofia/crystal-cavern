import * as T from 'three';

const {PI,sin,cos,max,min}=Math, TAU=PI*2, front=[PI/2,0,0], flat=[-PI/2,0,0];
const brass=0xda7831, gold=0xffc650, bronze=0x954123, steel=0x465377,
  rim=0xb4cbef, ink=0x211a3d, night=0x30244f, pearl=0xfff1c6, aqua=0x1ddcde;
const pos=(a,y,r)=>[r*sin(a),y,r*cos(a)];
const up=new T.Vector3(0,1,0);
const polar=(a,y,r)=>[r*cos(a),y+r*sin(a),0];

// A joint stores one indexed, vertex-colored mesh. Batching retains smooth
// primitive normals without submitting every hinge, tooth and chain separately.
class Piece extends T.Mesh {
  constructor(parent,at,bright){
    const material=bright?new T.MeshBasicMaterial({vertexColors:true})
      :new T.MeshPhongMaterial({vertexColors:true,shininess:29,specular:0x262336});
    super(new T.BufferGeometry(),material);
    this.position.set(...at);
    this.data={position:[],normal:[],color:[],indices:[]};
    parent.add(this);
  }
  put(geometry,color,at,rotation){
    if(rotation)geometry.applyQuaternion(rotation.isQuaternion?rotation:new T.Quaternion().setFromEuler(new T.Euler(...rotation)));
    const {position,normal,color:colors,indices}=this.data;
    const base=position.length/3, tint=new T.Color(color);
    const p=geometry.attributes.position,n=geometry.attributes.normal;
    for(let i=0;i<p.count;i++){
      position.push(p.getX(i)+at[0],p.getY(i)+at[1],p.getZ(i)+at[2]);
      normal.push(n.getX(i),n.getY(i),n.getZ(i));
      const h=at[1]+p.getY(i)+this.position.y;
      const shade=this.material.emissive?.63+.36*max(0,min(1,h/1.49)):1;
      colors.push(tint.r*shade,tint.g*shade,tint.b*shade);
    }
    if(geometry.index)for(const i of geometry.index.array)indices.push(base+i);
    else for(let i=0;i<p.count;i++)indices.push(base+i);
  }
  bake(){
    const {indices,...attributes}=this.data;
    for(const [name,values] of Object.entries(attributes))this.geometry.setAttribute(name,new T.Float32BufferAttribute(values,3));
    this.geometry.setIndex(indices);this.geometry.computeBoundingSphere();
    this.data=null;
  }
  box(c,p,w,h,d,rot){this.put(new T.BoxGeometry(w,h,d),c,p,rot);}
  ball(c,p,w,h=w,d=w,rot){
    const seg=max(w,h,d)>.34?22:10;
    this.put(new T.SphereGeometry(1,seg,seg/2).scale(w,h,d),c,p,rot);
  }
  drum(c,p,top,bottom,h,sides=16,rot){
    this.put(new T.CylinderGeometry(top,bottom,h,sides),c,p,rot);
  }
  ring(c,p,r,t,rot=flat,n=32){
    this.put(new T.TorusGeometry(r,t,7,n),c,p,rot);
  }
  rod(c,a,b,r,end=r,n=9){
    const axis=new T.Vector3(...b).sub(new T.Vector3(...a)),len=axis.length();
    if(len<1e-6)return;
    this.drum(c,a.map((v,i)=>(v+b[i])*.5),end,r,len,n,new T.Quaternion().setFromUnitVectors(up,axis.normalize()));
  }
  tube(c,path,r,n=16){
    const spline=new T.CatmullRomCurve3(path.map(a=>new T.Vector3(...a)));
    this.put(new T.TubeGeometry(spline,n,r,7,false),c,[0,0,0]);
  }
  star(c,p,r,points=4,rot=[-.6,0,0]){
    const s=new T.Shape();
    for(let i=0;i<points*2;i++){
      const a=i*PI/points,rad=r*(i%2?.37:1);
      s[i?'lineTo':'moveTo'](sin(a)*rad,cos(a)*rad);
    }
    s.closePath();
    this.put(new T.ExtrudeGeometry(s,{depth:.047,bevelEnabled:false}),c,p,rot);
  }
}

function cache({body:b,part}){
  b.box(0x4c2226,[0,.79,0],2.44,1.34,1.78);
  for(let i=-3;i<=3;i++){
    b.box(i%2?0xb25723:0xd67829,[i*.333,.84,0],.321,1.05,1.86);
  }
  for(const s of [-1,1]){
    b.box(bronze,[s*1.21,.84,0],.1,1.31,1.8);
    b.box(steel,[s*.86,.84,0],.23,1.32,2);
    b.ring(brass,[s*1.32,.87,0],.22,.048,[0,PI/2,0],16);
    b.box(gold,[s*1.31,1.05,0],.1,.18,.38);
    for(let j=-1;j<=1;j++)b.ball(rim,[s*.86,.84+j*.32,1],.061);
    for(const k of [-1,1]){
      b.box(ink,[s*1.04,.17,k*.72],.47,.3,.54);
      b.box(brass,[s*1.04,.27,k*.72],.49,.13,.56);
    }
  }
  for(const y of [.34,1.32]){
    b.box(ink,[0,y,0],2.64,.22,2.03);
    b.box(gold,[0,y+.04,0],2.68,.1,2.05);
  }
  b.box(0xffff91,[0,1.485,0],2.39,.1,1.82);
  const lid=part([0,1.48,-.93]);
  lid.box(brass,[0,.075,.93],2.65,.15,2.04);
  lid.drum(0x893929,[0,.075,.93],.88,.88,2.4,24,[0,0,PI/2]);
  for(let j=-4;j<=4;j++){
    const a=j*.331;
    lid.box(j%2?0xc76226:0xa5431d,[0,.11+.864*cos(a),.93+.864*sin(a)],2.48,.14,.27,[a,0,0]);
    for(const s of [-1,1]){
      lid.box(gold,[s*.88,.11+.94*cos(a),.93+.94*sin(a)],.25,.083,.328,[a,0,0]);
      if(!(j%2))lid.ball(bronze,[s*.88,.11+.994*cos(a),.93+.994*sin(a)],.052);
    }
  }
  const lock=part([0,1.31,1.096]);
  lock.ring(steel,[0,.31,0],.272,.105,[0,0,0]);
  lock.box(bronze,[0,0,0],.78,.67,.21);
  lock.box(gold,[0,.035,.088],.74,.64,.16);
  lock.drum(0x431b2b,[0,.115,.201],.114,.114,.083,16,front);
  lock.drum(0x431b2b,[0,-.04,.202],.046,.106,.245,7);
  b.rotation.y=.157;
  return ({ready,time})=>{
    lock.visible=!ready;
    lid.rotation.y=.157;
    lid.position.set(-.145,1.48,-.919);
    lock.rotation.y=.157;
    lock.position.x=.172;
    lid.rotation.x=ready?-.26+.034*sin(4*time):0;
  };
}

function vent({body:b,part}){
  const glow=part([0,0,0],true);
  b.drum(ink,[0,.24,0],1.25,1.43,.43,10);
  b.drum(0x51374d,[0,.48,0],1.1,1.33,.28,10);
  glow.drum(0xff9340,[0,1.18,0],.945,1.215,1.45,18);
  for(let i=0;i<10;i++){
    const a=i*TAU/10,h=1.1+.34*sin(4*a+.3),r=.56-a*.003;
    b.rod(i%2?0x443249:0x302844,pos(a,.34,1.05),pos(a,h+.75,.86),r*.68,.292,6);
    b.rod(0x674350,pos(a,h+.74,.86),pos(a,h+.84,.86),.29,.231,6);
    b.drum(0x632e35,pos(a,.42,1.23),.23,.34,.69,6);
  }
  for(let j=0;j<2;j++){
    b.ring(ink,[0,.63+.72*j,0],1.313-j*.105,.139);
    b.ring(brass,[0,.68+.72*j,0],1.433-j*.105,.044);
  }
  glow.drum(0xffe362,[0,1.88,0],.697,.7,.163);
  const flames=part([0,1.83,0],true);
  for(let i=0;i<6;i++){
    const a=i*TAU/6;
    flames.rod(i%2?0xff872a:0xff4e29,pos(a,0,.382),pos(a+.54,.743+.31*sin(a*2),.31),.29,.001,10);
  }
  flames.ball(0xffef6a,[0,.39,0],.368,.52,.39);
  flames.rod(0xffda43,[0,.35,0],[.11,1.34,-.11],.33,.001);
  const sparks=part([0,2.18,0],true);
  for(let i=0;i<10;i++)sparks.ball(i%2?0xff8827:pearl,pos(i*2.41,(i%4)*.215,.545+(i%3)*.108),.046,.076,.046);
  return ({charge,ready,time:t})=>{
    const heat=ready?0:1-charge;
    flames.scale.y=.055+heat*(.91+.143*sin(9*t)+.09*sin(17*t));
    flames.rotation.y=t*1.4;
    glow.material.color.setRGB(.14+.86*heat,1,3.5-2.55*heat);
    sparks.position.y=2.13+sin(t*3.2)*.14;
    sparks.rotation.y=-t;
    sparks.material.color.copy(glow.material.color);
  };
}

function vine({body:b,part}){
  for(let i=0;i<10;i++){
    const a=i*TAU/10;
    b.ball(i%2?0x339c5a:0x7fcb46,pos(a,.34,.83),.396,.15,.79,[-.26,a,0,'YXZ']);
    b.rod(0xa4df5a,pos(a,.33,.45),pos(a,.658,1.46),.053,.004);
  }
  for(const s of [-1,1]){
    b.tube(0x095d42,[[0,.27,0],[s*.98,.67,-.21],[s*1.34,1.67,-.13],[s*1.17,2.08,-.2],[s*.98,1.92,-.2]],.117);
    b.rod(0xc4f75d,[s*1.26,1.56,-.15],[s*1.63,1.87,-.16],.136,.001);
  }
  b.drum(0x398546,[0,.746,0],.69,.45,.87,12);
  const lower=part([0,1.33,0]),upper=part([0,1.59,-.79]);
  lower.ball(0x9b1e4f,[0,0,.06],1.025,.635,1.134);
  lower.ball(0x311333,[0,.316,.16],.98,.42,1.094);
  lower.ball(0xff66a0,[0,.435,.704],.49,.204,.453);
  upper.ball(0xd42552,[0,.498,.728],1.03,.823,1.058);
  for(let j=-4;j<=4;j++){
    const a=j*.37;
    lower.ball(0x82c936,pos(a,.258,1.02),.29,.183,.239);
    upper.ball(0xf74363,[sin(a)*.951,.258,.82+cos(a)*.98],.277,.192,.237);
    lower.rod(pearl,pos(a,.428,1.065),pos(a,.789,1.037),.125,.001);
    upper.rod(pearl,[sin(a)*.95,.235,.821+cos(a)*1.072],[sin(a)*.947,-.128,.818+cos(a)*1.038],.111,.001);
  }
  for(let i=-2;i<=2;i++){
    const a=i*.756;
    upper.ball(0xffd99a,[sin(a)*.796,1.04,.78+cos(a)*.703],.167,.147,.152);
  }
  const cue=part([0,0,0],true);
  cue.star(0xddff78,[0,1.21,1.281],.246);
  cue.rod(gold,[0,.63,1.22],[0,.93,1.22],.123,.015);
  return ({time:t,ready,angle})=>{
    upper.rotation.x=-.185-.227*(ready?1:0)+.037*sin(t*2.81);
    lower.position.y=1.29+.046*sin(t*2.81);
    cue.rotation.y=angle;
    cue.position.y=.08*sin(t*4);
  };
}

function orrery({body:b,part}){
  b.drum(0x4e3876,[0,.2,0],1.15,1.29,.38,12);
  b.drum(gold,[0,.39,0],1.178,1.25,.12,12);
  b.drum(0x694da7,[0,.667,0],.532,1.074,.502,12);
  b.drum(brass,[0,.929,0],.789,.568,.158);
  b.drum(ink,[0,1.036,0],.76,.76,.071);
  b.ring(0xeba9ff,[0,1.08,0],.7,.052);
  for(let j=0;j<12;j++)b.ball(j%2?0xf9bc3f:0xaaedff,pos(j*PI/6,.61,.922),.075);
  const outer=part([0,2.049,0]),inner=part([0,2.049,0]);
  outer.ring(gold,[0,0,0],1.135,.075,[0,0,0],40);
  outer.ring(brass,[0,0,0],1.026,.028,[0,0,0],40);
  for(let j=0;j<12;j++){
    const a=j*PI/6;
    outer.ball(j%3?0xffdfa9:0xb092ff,polar(a,0,1.122),j%3?.076:.151);
  }
  inner.ring(0xe5ceff,[0,0,0],.903,.064,[.746,0,0]);
  inner.ring(brass,[0,0,0],.842,.034,[-.68,0,0]);
  inner.ball(aqua,[.891,0,0],.163);
  const core=part([0,2.049,0]);
  core.name='radiant';
  core.ball(0x7a32f3,[0,0,0],.622);
  core.ring(0xf6b9ff,[0,0,0],.62,.056,[.37,.27,.2]);
  const star=part([0,2.4,.49],true);
  star.star(0xfffcac,[0,0,0],.444,4);
  star.star(0xffffe9,[-.293,.129,.02],.12,4);
  return ({time:t,ready})=>{
    outer.rotation.set(-.382,.59*sin(.81*t),t*.35);
    inner.rotation.set(t*.73,t*.88,.58);
    star.scale.setScalar((ready?1.21:.81)+.12*sin(t*3));
    core.material.emissive.setHex(ready?0x4c44a1:0x190b48);
  };
}
function glacier({body:b,part}){
  b.drum(0x3c7dce,[0,.261,0],1.13,1.521,.491,8);
  b.drum(0x90e9fd,[0,.495,0],1.182,1.25,.163,8);
  b.rod(0x39dbff,[0,.376,-.546],[0,2.863,-.61],.89,.812,7);
  b.rod(0xbdfaff,[0,2.851,-.61],[-.123,3.192,-.615],.812,.264,7);
  const skull=part([0,1.594,.387]);
  skull.rotation.x=-.43;
  skull.ball(0xffe4b5,[0,.158,0],.867,.913,.632);
  skull.box(0xdba871,[0,-.494,.146],1.016,.378,.612);
  for(const s of [-1,1]){
    skull.ball(0x754d42,[s*.358,.12,.522],.247,.236,.112);
    skull.ball(ink,[s*.358,.122,.57],.218,.212,.109);
    skull.ball(0x70dcff,[s*.358,.112,.682],.065);
    skull.rod(0xeabe91,[s*.498,-.265,.441],[s*.736,-.772,.532],.16,.127);
    skull.tube(pearl,[[s*.73,-.773,.534],[s*.882,-.918,.605],[s*1.066,-.738,.68],[s*1.105,-.428,.693]],.12);
    skull.rod(pearl,[s*1.105,-.428,.693],[s*.95,-.166,.747],.126,.004);
    skull.rod(0xf1d7ab,[s*.59,.724,-.14],[s*.93,.896,-.147],.158,.147);
    skull.rod(pearl,[s*.93,.896,-.147],[s*.86,1.24,-.109],.15,.004);
  }
  skull.drum(0x6e4032,[0,-.186,.592],.023,.13,.24,5);
  for(let i=-1;i<=1;i++)skull.box(pearl,[.203*i,-.534,.497],.183,.258,.19);
  const ice=part();
  for(let i=0;i<10;i++){
    const a=TAU*i/10+.08,h=.63+.98*(1-cos(a))+.27*sin(3*a);
    ice.rod(i%2?0x50b7f0:0x92f6ff,pos(a,.166,1.116),pos(a,h,1.26),.383,.23,5);
    ice.rod(0xd8ffff,pos(a,h,1.26),pos(a,h+.337,1.24),.23,.001,5);
  }
  const frost=part([0,0,0],true);
  for(const s of [-1,1]){
    const x=s*.78;
    frost.rod(0xbaf6ff,[x,1.48,.909],[x*.67,1.11,1.24],.074,.032);
    frost.rod(0xecfeff,[x*.67,1.11,1.24],[x*.31,1.05,1.3],.032,.005);
    frost.rod(0xc3faff,[x*.67,1.11,1.24],[x*.66,.82,1.339],.032,.011);
    frost.star(0xd8ffff,[s*1.17,1.65,.709],.129);
  }
  return ({time:t,ready})=>{
    frost.visible=!ready;
    ice.scale.y=ready?.42:1;
    skull.rotation.z=.034*sin(2*t);
  };
}

function scallop({body:b,part}){
  b.ball(0x814090,[0,.419,0],1.318,.439,1.075);
  b.ball(0xff8e94,[0,.713,.07],1.403,.295,1.21);
  b.ball(0xffd2a8,[0,.847,.07],1.394,.189,1.208);
  b.ball(0x9f407a,[0,.95,.052],1.14,.172,1.067);
  const lid=part([0,1.044,-.908]);
  lid.ball(0xe376af,[0,.087,1.02],1.399,.23,1.191);
  for(let i=-5;i<=5;i++){
    const a=i*.214;
    const x=sin(a)*1.365,z=cos(a)*1.142+.957;
    const yaw=Math.atan2(x,z),r=Math.hypot(x,z);
    b.ball(0xfeaf90,[x,.75,z-.908],.229,.155,.205);
    lid.ball(i%2?0xfa6491:0xfd86c5,[x*.525,.184,z*.525],.255,.369,r*.551,[0,yaw,0]);
    lid.ball(0xffdbbb,[x,.046,z],.222,.126,.178);
    lid.rod(0xffc1bb,[.063*x,.38,.063*z],[.75*x,.438,.75*z],.022,.048);
  }
  lid.ball(0xe8668d,[0,.25,.151],.494,.332,.446);
  const gem=part([0,1.245,.25]);
  gem.name='radiant';
  gem.ball(0x8cdeff,[0,0,0],.581);
  gem.ball(0xfdf6ff,[-.178,.334,.429],.146,.118,.077,[-.6,-.43,0]);
  gem.ball(0xffffff,[.042,.283,.493],.051);
  gem.ring(0xffd1e5,[0,0,0],.577,.028,[.21,.27,-.14]);
  for(let i=0;i<9;i++){
    const a=TAU*i/9;
    b.ball(i%2?0xfdccb1:0xa3ffe5,pos(a,.213,1.247),.083+.095*(i%3));
  }
  return ({time:t,ready,charge})=>{
    const open=max(ready?1:0,charge);
    lid.rotation.x=-.115-open*1.695-.031*sin(2*t);
    gem.scale.setScalar(.518+.482*open);
    gem.position.y=1.075+open*(.642+.107*sin(3*t));
    gem.material.emissive.setHex(ready?0x326689:0x313669);
  };
}

function machine({body:b,part}){
  b.drum(ink,[0,.197,0],1.32,1.421,.334);
  b.drum(brass,[0,.412,0],1.21,1.322,.162);
  b.drum(0x135365,[0,1.339,0],1.112,1.147,1.796);
  b.drum(0x237d89,[0,2.284,0],1.02,1.122,.231);
  for(let i=0;i<12;i++){
    const a=TAU*i/12;
    b.box(i%3?brass:gold,pos(a,1.4,1.141),.101,1.83,.069,[0,a,0]);
    b.ball(gold,pos(a,.61,1.194),.074);
  }
  for(const y of [.564,2.151])b.ring(brass,[0,y,0],1.14,.085);
  const gear=part([0,2.457,0]);
  gear.drum(0x50303b,[0,0,0],.795,.795,.167);
  gear.ring(gold,[0,.085,0],.705,.093);
  for(let i=0;i<12;i++){
    const a=TAU*i/12;
    gear.box(brass,pos(a,0,.846),.247,.168,.26,[0,a,0]);
    if(i%2)gear.rod(gold,[0,.115,0],pos(a,.115,.682),.067);
  }
  gear.drum(gold,[0,.171,0],.334,.34,.246,10);
  gear.drum(ink,[0,.31,0],.245,.241,.068,10);
  const dial=part([0,1.374,1.119]);
  dial.rotation.x=-.19;
  dial.drum(ink,[0,0,0],.619,.641,.214,32,front);
  dial.ring(gold,[0,0,.151],.549,.092,[0,0,0]);
  dial.drum(0xefe9c6,[0,0,.116],.49,.478,.077,24,front);
  for(let j=0;j<8;j++){
    const p=polar(j*PI/4,0,.394);p[2]=.184;
    dial.box(ink,p,.042,.096,.05,[0,0,PI/2+j*PI/4]);
  }
  const hand=part([0,1.412,1.338]);
  hand.rod(0xf33e30,[0,-.15,0],[0,.36,0],.087,.01);
  hand.ball(ink,[0,0,.062],.103);
  const cue=part([0,.534,0],true);
  cue.star(0xc5ff57,[0,0,1.39],.27);
  for(const s of [-1,1])cue.rod(0x6efff8,[0,0,1.383],[s*.35,.213,1.364],.075);
  return ({time:t,angle,ready})=>{
    gear.rotation.y=-t*.69;
    hand.rotation.z=-angle;
    cue.rotation.y=angle;
    cue.position.y=.611+.065*sin(3*t);
    cue.scale.setScalar(ready?1.103:1);
  };
}

function storm({body:b,part}){
  b.drum(steel,[0,.226,0],1.125,1.349,.446,12);
  b.drum(ink,[0,.416,0],1.183,1.193,.216,12);
  b.drum(0xc85822,[0,1.38,0],.341,.648,1.921);
  for(const s of [-1,1]){
    b.drum(brass,[s*.978,.596,0],.227,.32,.378,8);
    b.drum(0x305698,[s*.978,1.088,0],.15,.177,.836);
    b.ball(rim,[s*.978,1.571,0],.209);
    for(let i=0;i<3;i++)b.ring(0xece4ff,[s*.978,.923+i*.226,0],.193,.041);
  }
  for(let i=0;i<7;i++){
    const r=.855-i*.056;
    b.ring(i%2?brass:rim,[0,.673+i*.229,0],r,.094);
    b.drum(i%2?0xaa5528:0x4965a7,[0,.646+i*.229,0],r,r,.095,20);
  }
  b.drum(steel,[0,2.246,0],.429,.569,.313);
  b.ring(gold,[0,2.214,0],.467,.082);
  const pulse=part([0,2.734,0],true);
  pulse.ball(0x97deff,[0,0,0],.429);
  pulse.ring(0xeaeaff,[0,0,0],.504,.04,[.65,-.171,0]);
  pulse.star(0xffffff,[-.118,.216,.39],.176);
  const bolt=part([0,0,0],true);
  for(let j=0;j<4;j++){
    const a=j*PI/2+PI*.5;
    const arc=[pos(a,2.714,.308),pos(a,2.691,.783),pos(a+.12,2.162,.621),pos(a,2.392,1.075),pos(a,1.51,1.03)];
    for(let i=0;i<4;i++)bolt.rod(i%2?0x8feaff:0xfdfaff,arc[i],arc[i+1],.049,.037,6);
  }
  return ({time:t,charge,ready,charged})=>{
    bolt.rotation.y=.126*sin(19*t);
    bolt.scale.y=.998+.027*sin(t*30);
    bolt.visible=!ready;
    pulse.scale.setScalar(.78+.32*charge+.037*sin(t*5));
    pulse.material.color.setHex(ready||charged?0x4bff85:0xffffff);
    bolt.material.color.setHex(charged?0x66ff9f:0xffffff);
  };
}

function idol({body:b,part}){
  const basalt=0x546163,jade=0x1c9181;
  b.box(ink,[0,.21,0],2.24,.404,1.832);
  b.box(gold,[0,.406,0],2.09,.125,1.715);
  b.box(basalt,[0,.709,0],1.851,.541,1.547);
  b.box(0x2f3c44,[0,1.714,-.093],1.66,1.621,1.319);
  const eyes=part([0,0,0],true);
  for(const s of [-1,1]){
    b.box(brass,[s*.921,1.699,0],.217,1.546,1.284);
    b.drum(gold,[s*1.062,1.831,.204],.343,.376,.461,12,front);
    b.drum(jade,[s*1.062,1.831,.466],.239,.259,.146,12,front);
    b.ring(gold,[s*1.062,1.289,.43],.256,.059,[0,0,0],16);
    b.box(ink,[s*.411,1.915,.618],.626,.528,.194);
    b.box(jade,[s*.418,2.179,.839],.819,.228,.342,[0,0,s*.2]);
    b.box(brass,[s*.441,1.618,.752],.633,.139,.25);
    eyes.ball(0xffffff,[s*.386,1.882,.848],.196,.143,.093);
    b.box(gold,[s*.673,.697,.81],.317,.317,.104,[0,0,PI/4]);
  }
  b.box(ink,[0,1.19,.689],1.294,.524,.21);
  for(let j=-2;j<=2;j++){
    b.box(0xffdea4,[j*.244,1.316,.829],.157,.195,.153);
    b.box(pearl,[j*.244,1.027,.829],.157,.143,.153);
  }
  b.drum(0xde9741,[0,1.843,.879],.073,.254,.666,4);
  b.box(jade,[0,2.454,0],2.133,.287,1.417);
  b.box(gold,[0,2.61,0],2.309,.139,1.575);
  for(let j=-2;j<=2;j++){
    const a=j*.474;
    b.box(j%2?jade:gold,[1.127*sin(a),2.629+.32*cos(a),-.212],.386,.63,.481,[0,0,-a]);
  }
  b.drum(brass,[0,2.642,.738],.452,.454,.17,12,front);
  b.drum(ink,[0,2.642,.842],.336,.336,.082,12,front);
  eyes.star(0xfffbdd,[0,2.655,.918],.272,4,[0,0,0]);
  return ({time:t,ready,charge})=>{
    eyes.material.color.setHex(ready?0x59ffc5:0xffdb42);
    eyes.material.color.multiplyScalar(1+.32*sin(t*4)+.51*charge);
  };
}

function eclipse({body:b,part}){
  b.drum(ink,[0,.22,0],1.19,1.372,.433,9);
  b.drum(0x883274,[0,.502,0],1.14,1.181,.145,9);
  b.drum(night,[0,.711,0],1.307,1.12,.366,9);
  b.ring(0xff3164,[0,.807,0],1.227,.047);
  for(let i=0;i<10;i++){
    const a=i*TAU/10,h=.875+.811*(1-cos(a))+.309*(i%2);
    const p=pos(a,h,1.24);
    b.rod(0x503271,pos(a,.625,1.066),p,.296,.165,5);
    b.rod(0xc79269,p,pos(a,h+.476,1.313),.176,.004,5);
    b.ball(0xe23e6f,pos(a,.657,1.284),.079);
  }
  const heart=part([0,2.103,.086]);
  const outline=new T.Shape();
  outline.moveTo(0,-.887);
  outline.bezierCurveTo(-.4,-.53,-1.063,-.099,-.972,.448);
  outline.bezierCurveTo(-.896,.964,-.254,1.023,0,.579);
  outline.bezierCurveTo(.254,1.023,.896,.964,.972,.448);
  outline.bezierCurveTo(1.063,-.099,.4,-.53,0,-.887);
  const heartGeo=new T.ExtrudeGeometry(outline,{depth:.411,bevelEnabled:true,bevelSegments:4,bevelThickness:.143,bevelSize:.088,curveSegments:8});
  heart.put(heartGeo,0xd10d51,[0,0,-.205]);
  heart.ball(0xff7299,[-.538,.637,.356],.28,.114,.048,[0,0,.446]);
  heart.star(0xffce80,[0,.169,.365],.337,4,[0,0,0]);
  heart.rotation.x=-.45;
  const veil=part([0,2.13,0]);
  veil.ring(0x8463da,[0,0,0],1.086,.091,[.63,0,0]);
  veil.ring(0xbc56df,[0,0,0],1.124,.082,[-.63,0,0]);
  const chains=part();
  for(const s of [-1,1]){
    for(let k=0;k<11;k++){
      const t=k/10,x=s*(1.156-2.312*t),y=1.164+1.67*t,z=.693+.098*sin(PI*t)+.081*s;
      const r=new T.TorusGeometry(.125,.039,6,12).scale(1.47,.79,1);
      chains.put(r,k%2?0xc9845d:0xffce70,[x,y,z],[0,k%2?.846:0,-s*.636,'ZXY']);
    }
  }
  return ({time:t,ready,charge,hp,phase})=>{
    chains.visible=!ready&&phase===0;
    veil.visible=!ready&&phase===1;
    veil.rotation.y=t*1.62;
    veil.scale.setScalar(1.17-.363*charge);
    heart.position.y=2.103+.073*sin(3*t);
    heart.scale.setScalar(.937+.049*sin(t*(5+(1-hp)*4)));
    heart.rotation.y=.205*sin(1.49*t);
  };
}

const builders={crate:cache,vent,pod:vine,orb:orrery,fossil:glacier,clam:scallop,gear:machine,coil:storm,totem:idol,heart:eclipse};

export function createRelic(kind,seed=0){
  const root=new T.Group(),pieces=[];
  const part=(at=[0,0,0],bright=false)=>{
    const p=new Piece(root,at,bright);
    pieces.push(p);return p;
  };
  const body=part();
  const animate=builders[kind]({body,part});
  const stars=part([0,0,0],true);
  for(let i=0;i<6;i++)stars.star(i%2?0x78ffab:0xcaffdf,pos(i*PI/3,.94+(i%3)*.721,1.441),i%2?.171:.117);
  for(const p of pieces)p.bake();
  const offset=(seed*.788991)%TAU;
  root.userData.update=({time=0,dt=0,ready=false,charge=0,angle=0,hit=0,hp=1,phase=0,charged=false})=>{
    const t=time+offset;
    stars.visible=!!ready;
    stars.position.y=.179*sin(t*4.78)+.094;
    stars.rotation.y=.336*sin(2.57*t);
    stars.scale.setScalar(1+.064*cos(t*4.78));
    animate({time:t,dt,ready,charge,angle:angle??0,hp,phase,charged});
    const bloom=ready?.072+.027*sin(t*4):0;
    for(const p of pieces)if(p.material.emissive){
      if(p===body)p.material.emissive.setRGB(hit*.68,hit*.564+bloom,hit*.412+.61*bloom);
      else if(!p.name)p.material.emissive.setRGB(hit*.68,hit*.564,hit*.412);
    }
  };
  root.userData.update({});
  return root;
}
