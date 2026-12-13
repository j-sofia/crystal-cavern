import * as THREE from 'three';
import {loft,tuft,skin} from './sculpt.js';

// The final ring of a periodic surface shares positions with the first.
// Share the lighting there too, especially across the center of the face.
function weldSeam(geometry,cols) {
  const n=geometry.attributes.normal;
  for(let i=0;i<n.count;i+=cols+1){
    const j=i+cols;
    const x=n.getX(i)+n.getX(j),y=n.getY(i)+n.getY(j),z=n.getZ(i)+n.getZ(j);
    const d=Math.hypot(x,y,z)||1;
    n.setXYZ(i,x/d,y/d,z/d);n.setXYZ(j,x/d,y/d,z/d);
  }
  return geometry;
}

// Cubic interpolation through elliptical cross sections. Colour and relief
// use the same local coordinates so a painted highlight follows the surface.
function contour(slices,sides,paint,warp){
  const rings=[];
  for(let i=0;i<slices.length-1;i++){
    const a=slices[Math.max(0,i-1)],b=slices[i],c=slices[i+1],d=slices[Math.min(slices.length-1,i+2)];
    for(let j=0;j<3;j++){
      const t=j/3;
      rings.push(b.map((v,k)=>{
        const m=(c[k]-a[k])*.5,n=(d[k]-v)*.5,dy=c[k]-v;
        return v+t*(m+t*(3*dy-2*m-n+t*(m+n-2*dy)));
      }));
    }
  }
  rings.push(slices.at(-1));
  const mesh=loft(rings,sides,warp);
  if(paint){
    const p=mesh.attributes.position,colors=[];
    for(let i=0;i<p.count;i++){
      const color=paint(p.getX(i),p.getY(i),p.getZ(i));
      colors.push(color.r,color.g,color.b);
    }
    mesh.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  }
  return weldSeam(mesh,sides);
}

// Bake the little wooden pieces and cloth panels together. The only separate
// meshes are the pieces that move, or emit their own light.
class Batch {
  vertices = [];
  colors = [];
  normals = [];
  indices = [];

  shape(geometry, color, position, dimensions, rotation = [0, 0, 0]) {
    geometry.scale(...dimensions);
    geometry.applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)));
    geometry.translate(...position);
    const offset = this.vertices.length / 3;
    const xyz = geometry.attributes.position.array, normal = geometry.attributes.normal.array;
    const rgb = new THREE.Color(color);
    // Woven cloth and carved details carry hand-painted vertex colours.
    for (let p = 0; p < xyz.length; p += 3) {
      this.vertices.push(xyz[p], xyz[p + 1], xyz[p + 2]);
      this.normals.push(normal[p], normal[p + 1], normal[p + 2]);
      const paint=geometry.attributes.color;
      if(paint)this.colors.push(rgb.r*paint.array[p],rgb.g*paint.array[p+1],rgb.b*paint.array[p+2]);
      else this.colors.push(rgb.r, rgb.g, rgb.b);
    }
    for (const id of geometry.index.array) this.indices.push(offset + id);
  }

  carve(geometry, color, pos=[0,0,0], rotation) {
    this.shape(geometry, color, pos, [1,1,1], rotation);
  }

  tuft(color, path, steps=12, sides=8) {
    this.carve(weldSeam(tuft(path,steps,sides),sides),color);
  }

  box(color, pos, size, rotation) {
    this.shape(new THREE.BoxGeometry(), color, pos, size, rotation);
  }

  round(color, pos, radii, rotation) {
    const r=Math.max(...radii),segments=r>.1?24:r>.04?18:r>.02?14:10;
    this.shape(new THREE.SphereGeometry(1, segments, segments / 2), color, pos, radii, rotation);
  }

  ring(color,pos,radius,width,rotation) {
    this.carve(new THREE.TorusGeometry(radius,width,8,radius>.1?36:24),color,pos,rotation);
  }

  drum(color, pos, top, bottom, height, sides = 24, rotation) {
    this.shape(new THREE.CylinderGeometry(top, bottom, height, sides), color, pos, [1, 1, 1], rotation);
  }

  panel(color, a, b, c, d) {
    const rgb = new THREE.Color(color);
    const base = this.vertices.length / 3;
    const normal = THREE.Triangle.getNormal(
      new THREE.Vector3(...a), new THREE.Vector3(...b), new THREE.Vector3(...(d||c)),
      new THREE.Vector3()
    );
    for (const [x, y, z, shade = 1] of d?[a, b, c, d]:[a, b, c]) {
      this.vertices.push(x, y, z);
      this.normals.push(normal.x, normal.y, normal.z);
      this.colors.push(rgb.r * shade, rgb.g * shade, rgb.b * shade);
    }
    this.indices.push(base, base+1, base+2);
    if(d)this.indices.push(base,base+2,base+3);
  }

  mesh(material) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.vertices, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geo.setIndex(this.indices);
    return new THREE.Mesh(geo, material);
  }
}

const brass = 0xe99939, gold = 0xffcc51, copper = 0xa54a22, iron = 0x4d3b47;
const wood = 0x995027, lightWood = 0xc97b3a, dark = 0x542835;
const faceFront = [Math.PI / 2, 0, 0];
const stacks=[[-.945,.97,4],[-.739,1.208,2],[-1.18,1.237,1],[-.38,1.28,1],[1.25,1.24,3],[.91,1.25,1]];

// Bake soft contact shadows into the tabletop so the hands and goods have
// weight under the lantern, with no shadow pass during play.
function table(b,i){
  const z=.636+i*.34,color=i%2?0xe89952:lightWood;
  b.box(color,[0,1.034,z],[3.02,.064,.328]);
  const top=skin(72,8,(u,t)=>[(u-.5)*3.02,1.068,z+(.5-t)*.328],false,(u,t)=>{
    const x=(u-.5)*3.02,d=z+(.5-t)*.328;
    const fade=(x,z,r)=>Math.exp(-(x*x+z*z)/(r*r));
    let shade=1-.69*fade(Math.abs(x)-.445,d-.815,.199)-.34*fade(x,d-.714,.375);
    shade-=.65*fade(x-.805,d-.904,.349);
    for(const [a,c] of stacks)shade-=.6*fade(x-a,d-c,.18);
    const light=new THREE.Color(color).multiplyScalar(Math.max(.18,shade));
    return light.lerp(new THREE.Color(0xff9a3e),.21*fade(x-1.33,d-1.04,.4)).getHex();
  });
  b.carve(top,0xffffff);
}

function timber(b) {
  // The shaded interior frames the merchant's face.
  b.box(0x391f30, [0, 1.61, -1.04], [3.55, 3.18, 0.23]);
  for (let i = 0; i < 8; i++) {
    b.box(i % 2 ? 0x4c202b : 0x411e25, [(i - 3.5) * .435, 1.65, -.9], [.42, 3.12, .11]);
  }
  b.box(0x291124, [0, .12, -.21], [3.34, .24, 1.35]);
  b.box(dark, [0, 2.83, .38], [3.97, .25, .29]);
  b.box(wood, [0, 2.872, .48], [3.84, .24, .22]);
  for (const s of [-1, 1]) {
    for (const z of [-.93, .34]) {
      const h = z < 0 ? 3.22 : 2.94;
      const x = s * 1.7;
      b.box(wood, [x, h / 2, z], [.25, h, .26]);
      b.box(lightWood, [x + s * .087, h / 2, z + .132], [.066, h, .024]);
      b.box(dark, [x, .17, z], [.36, .34, .37]);
      b.box(iron, [x, .38, z], [.31, .14, .31]);
      for (let k = 0; k < 3; k++) b.box(0xe8a45a, [x, h - .52 + k * .07, z], [.277, .06, .29]);
    }
    b.box(wood, [s * 1.39, 2.5, .3], [.15, .94, .18], [0, 0, -.82 * s]);
    b.box(copper, [s * 1.68, 2.961, -.28], [.24, .22, 1.971], [.202, 0, 0]);
    b.box(wood, [s * 1.66, .54, -.18], [.195, 1.05, 1.5]);
  }

  // Counter with a brass-bound front and a cut diamond inlay.
  b.box(dark, [0, .47, .95], [2.99, .94, .84]);
  for (let i = -4; i <= 4; i++) {
    b.box(i % 2 ? 0x9d4a26 : 0x904126, [i * .333, .49, 1.38], [.316, .81, .065]);
  }
  b.box(lightWood, [0, .13, 1.406], [2.99, .15, .096]);
  b.box(wood, [0, .935, .976], [3.01, .18, 1.05]);
  for (let i = 0; i < 3; i++) {
    table(b,i);
    // Shallow grain streaks along the edge of the counter.
    for(let j=0;j<6;j++){
      const x=.38*j-1.46,z=.549+i*.34+.076*((j+i)%3);
      b.tuft(j%2?0xb56537:0xffb067,[[x,1.068,z,.001],[x+.236,1.068,z+.008,.004],
        [x+.385,1.068,z-.005,.003],[x+.525,1.068,z+.003,.001]],8,4);
    }
  }
  b.box(dark,[0,.943,1.5],[3,.084,.026]);
  b.box(brass,[0,.965,1.518],[2.96,.022,.017]);
  for(let i=-6;i<=6;i++)b.drum(gold,[i*.23,.934,1.523],.014,.019,.012,10,faceFront);
  for (const s of [-1, 1]) {
    b.box(iron, [s * 1.275, .505, 1.442], [.14, .884, .06]);
    for (const y of [.14, .52, .85]) b.drum(gold, [s * 1.275, y, 1.484], .036, .042, .025, 8, faceFront);
    b.box(0xcc6f33, [s * .84, .5, 1.437], [.12, .83, .046], [0, 0, -s * .98]);
  }
  b.drum(dark, [0, .535, 1.485], .44, .44, .088, 8, faceFront);
  b.drum(brass, [0, .535, 1.54], .396, .397, .046, 8, faceFront);
  b.drum(0x055360, [0, .535, 1.57], .334, .334, .028, 8, faceFront);
  b.box(gold, [0, .535, 1.599], [.305, .305, .04], [0, 0, .785]);
  const jewel=[[0,.72,1.622],[.185,.535,1.622],[0,.35,1.622],[-.185,.535,1.622]];
  for(let i=0;i<4;i++)b.panel([0x55ffed,0x13c8db,0x1260bb,0x66cfff][i],
    jewel[i],jewel[(i+1)%4],[-.056,.594,1.702]);
}

function canopy(b) {
  // Each panel sags between the poles. The hem curves into a separate gold
  // tipped scallop, with the stripes continuous around the front edge.
  const width = .603;
  for (let stripe = -3; stripe <= 3; stripe++) {
    const cloth = stripe % 2 ? 0xf44a29 : 0xffe7a7;
    const edge = stripe % 2 ? 0xd4311c : 0xffd690;
    function roof(u, v) {
      const x = (stripe + u - .5) * width;
      const y = 3.48 - .347 * v - .174 * Math.sin(Math.PI * v)
        + .053 * Math.sin(Math.PI * u) + .064 * x * x / 4;
      const shade = .76 + .23 * Math.sin(u * Math.PI) - .12 * Math.sin(1.6 * Math.PI * v);
      return [x, y, -1.31 + 2.025 * v, shade];
    }
    function hem(u, drop) {
      const [x, y, z] = roof(u, 1);
      const drape = Math.sin(Math.PI * u);
      return [x, y - .117 - .245 * drape + drop, z + .037 + .024 * drape, .85 + .15 * drape];
    }
    const folds = 12;
    for (let i = 0; i < folds; i++) {
      const u = i / folds, w = (i + 1) / folds;
      for (let j = 0; j < folds; j++) {
        const v = j / folds, t = (j + 1) / folds;
        b.panel(cloth, roof(u, v), roof(u, t), roof(w, t), roof(w, v));
      }
      b.panel(edge, roof(u, 1), hem(u, .044), hem(w, .044), roof(w, 1));
      b.panel(gold, hem(u, .044), hem(u, 0), hem(w, 0), hem(w, .044));
    }
  }
}

function cash(b, x, z, n) {
  for (let i = 0; i < n; i++) {
    const dx = x + .018 * Math.sin(i * 7.2);
    const y = 1.095 + i * .06;
    b.drum(0xd3781f, [dx, y, z], .145, .137, .054);
    b.drum(0xffdd56, [dx, y + .022, z], .139, .146, .019);
    if(i===n-1){
      b.drum(0xf9a52e,[dx,y+.032,z],.112,.113,.004);
      b.box(0xffeb77,[dx,y+.035,z],[.098,.009,.098],[0,.785,0]);
    }
  }
}

// The display stone uses a brilliant cut. Alternating half-angle facets
// catch light on the crown, girdle and pavilion as the miner approaches.
function ruby(b,glow,x,z){
  const at=(k,h,r)=>{
    const a=k*Math.PI/6;
    return [x+r*Math.sin(a),h,z+r*Math.cos(a)];
  };
  for(let i=0;i<12;i++){
    const a=at(i,1.357,.247),c=at(i+1,1.357,.247),d=at(i,1.332,.247),e=at(i+1,1.332,.247);
    const tip=at(i+.5,1.486,.123),base=at(i+.5,1.178,.097);
    b.panel(i%2?0xff9dae:0xf44175,d,e,c,a);
    b.panel([0xf72760,0xf94877,0xff2158][i%3],a,c,tip);
    b.panel(i%2?0xff83a3:0xff5079,a,tip,at(i-.5,1.486,.123));
    b.panel(0xff718b,tip,at(i+.5+1,1.486,.123),[x,1.486,z]);
    b.panel(i%2?0x9f103a:0xdf0946,d,e,base);
    b.panel(i%2?0xd62b5a:0xf61453,at(i-.5,1.178,.097),d,base);
  }
  glow.panel(0xffceed,at(-1,1.357,.248),at(-.5,1.486,.124),at(-1.5,1.486,.124));
  for(let i=0;i<4;i++){
    const [u,,v]=at(i*3+1.5,1,.12);
    b.round(gold,[u,1.208,v],[.03,.046,.03]);
  }
}

function goods(b, glow) {
  for(const stack of stacks)cash(b,...stack);
  // An open barrel of uncut stones.
  const x = -1.846, z = 1.021;
  b.drum(wood, [x, .24, z], .385, .32, .48);
  b.drum(lightWood, [x, .681, z], .333, .385, .416);
  b.drum(dark, [x, .896, z], .32, .32, .02);
  for (const y of [.14, .732, .86]) {
    b.drum(iron, [x, y, z], .367, .368, .085);
    b.drum(brass, [x, y + .043, z], .369, .369, .023);
  }
  for (const [dx, dz, h, tilt, color] of [
    [-.13, .04, .597, .462, 0x36dbff], [.065, -.08, .742, -.129, 0x67ffed],
    [.191, .093, .528, -.418, 0x099dff], [-.021, .21, .49, -.041, 0x9c5eff],
  ]) {
    const r = [dz * 1.8, 0, tilt];
    b.drum(color, [x + dx, .85 + h * .29, z + dz], .133, .098, h * .74, 5, r);
    const offset = new THREE.Vector3(0, .539 * h, 0).applyEuler(new THREE.Euler(...r));
    b.drum(color, [x + dx + offset.x, .85 + h * .29 + offset.y,
      z + dz + offset.z], 0, .135, .35 * h, 5, r);
  }
  // A wooden delivery crate with a bound pouch and brilliant cut ruby.
  b.box(wood, [1.817, .372, .957], [.732, .744, .74]);
  for (const y of [.087, .618]) b.box(lightWood, [1.817, y, .972], [.79, .13, .8]);
  for (const s of [-1, 1]) b.box(0xea9650, [1.817 + .304 * s, .368, 1.385], [.113, .71, .08]);
  b.box(lightWood, [1.817, .349, 1.352], [.105, .73, .073], [0, 0, -.86]);
  b.round(0xe8a059, [1.899, .977, 1.031], [.262, .254, .246]);
  b.drum(0xd78447, [1.899, 1.249, 1.031], .163, .079, .174, 8);
  b.drum(dark, [1.899, 1.208, 1.031], .117, .126, .061, 8);
  b.drum(dark, [.805, 1.111, .904], .297, .266, .092, 8);
  b.drum(gold, [.805, 1.158, .904], .263, .277, .048, 8);
  b.drum(0x512138,[.805,1.18,.904],.233,.239,.019,24);
  ruby(b,glow,.805,.904);

  const lx = 1.379;
  b.box(iron, [lx, 2.881, .683], [.078, .086, .756]);
  b.drum(iron, [lx, 2.65, 1], .028, .028, .447, 6);
  b.drum(brass, [lx, 2.49, 1], .107, .12, .08);
  b.carve(contour([[2.305,.292,.292],[2.349,.281,.281],[2.401,.192,.192],
    [2.469,.123,.123]],24),iron,[lx,0,1]);
  b.drum(brass, [lx, 2.288, 1], .302, .282, .052);
  b.ring(gold,[lx,2.293,1],.299,.014,faceFront);
  glow.carve(contour([[1.881,.191,.191],[1.943,.253,.253],[2.097,.266,.266],
    [2.211,.217,.217],[2.275,.212,.212]],24,(x,y)=>new THREE.Color(0xfff5b0)
    .lerp(new THREE.Color(0xff9f38),Math.min(1,Math.abs(y-2.073)*4.5)**2)),0xffffff,[lx,0,1]);
  b.drum(copper, [lx, 1.87, 1], .276, .258, .073);
  b.drum(iron, [lx, 1.794, 1], .238, .15, .099);
  b.ring(gold,[lx,1.876,1],.261,.019,faceFront);
  for(let j=0;j<4;j++){
    const a=j*Math.PI*.5+Math.PI*.25;
    const at=(y,r)=>[lx+r*Math.cos(a),y,1+r*Math.sin(a),.018];
    b.tuft(copper,[at(1.889,.245),at(1.997,.293),at(2.218,.241),at(2.271,.24)]);
  }
}

function shelves(b) {
  for(const s of [-1,1]){
    for(let i=0;i<2;i++){
      const shelf=1.338+.69*i;
      b.box(lightWood,[s*1.064,shelf,-.669],[1.036,.077,.45]);
      b.box(dark,[s*1.064,shelf-.073,-.693],[.998,.07,.361]);
      for(let j=0;j<3;j++){
        const x=s*(.733+.325*j),h=.266+.095*((j+i*2)%3);
        const c=[0x1da6a9,0x8e4dd0,0xa02e56,0xdd7931][(i+j+(s>0?0:2))%4];
        const bottle=loft([[0,.105,.093],[.06,.124,.106],[h*.654,.112,.1],[h*.76,.054,.058],
          [h*.897,.047,.052],[h*.934,.067,.064],[h,.062,.064]],20);
        b.carve(bottle,c,[x,shelf+.037,-.577]);
        b.drum(0xde9151,[x,shelf+h+.065,-.577],.053,.038,.069,9);
        b.drum(gold,[x,shelf+h*.944+.037,-.577],.071,.071,.016,16);
        b.box(0xffd3a8,[x,shelf+.16,-.469],[.124,.119,.01],[0,0,.12]);
        b.box(gold,[x,shelf+.159,-.453],[.052,.052,.011],[0,0,.785]);
      }
    }
    const stem=s*1.703;
    for(let j=0;j<4;j++){
      const x=stem-.092+.061*j;
      b.tuft(0x753c2b,[[x,.49,.474,.008],[x+.017,1.23,.474,.006],[x-.013,1.68,.474,.009],[x,2.61,.474,.004]],9,3);
    }
    for(const y of [.417,2.219]){
      b.box(iron,[stem,y,.358],[.315,.159,.303]);
      b.drum(brass,[stem,y,.518],.043,.054,.019,8,faceFront);
    }
    // A hand-knotted tassel under each outer point of the scalloped roof.
    b.tuft(gold,[[s*2.053,3.103,.73,.022],[s*1.98,2.806,.73,.021],[s*1.99,2.697,.743,.022]]);
    b.carve(loft([[0,.085,.078],[.147,.058,.061],[.177,.029,.029],[.202,.051,.048],[.236,.003,.003]],11),
      0xf54d32,[s*1.99,2.478,.743]);
    b.drum(gold,[s*1.99,2.642,.743],.047,.051,.042,8);
  }
  for(let i=-2;i<=2;i++){
    const x=i*.61;
    b.drum(brass,[x,2.944,.799],.045,.049,.037,6,faceFront);
  }
}

function coat(b) {
  const skinTone=0xf79860;
  b.carve(contour([[.82,.39,.287],[1.213,.462,.302],[1.341,.436,.278],
    [1.484,.283,.235],[1.548,.211,.187]],28),0x08576b,[0,0,.235]);
  for(const s of [-1,1]){
    const handX=.454*s;
    b.tuft(0x0a8d93,[[s*.244,1.344,.256,.176],[s*.477,1.26,.312,.209],
      [s*.492,1.216,.502,.181],[handX,1.23,.721,.129]],16,22);
    b.tuft(0x075466,[[.276*s,1.442,.424,.052],[.243*s,1.324,.494,.045],[0,1.068,.554,.046]],14,12);
    b.tuft(gold,[[.286*s,1.432,.467,.009],[.258*s,1.324,.537,.009],[0,1.088,.601,.008]]);
    b.drum(0x763f38,[handX,1.225,.656],.149,.166,.119,28,faceFront);
    for(const [z,r] of [[.598,.161],[.704,.145]])b.ring(brass,[handX,1.225,z],r,.014);
    for(let j=-1;j<=1;j++){
      const a=.45*j;
      b.round(gold,[handX+.156*Math.sin(a),1.225+.156*Math.cos(a),.65],[.014,.012,.014]);
    }
    // Close the fingertip with a rounded pad so the hands rest on the wood.
    b.round(skinTone,[handX,1.2,.775],[.138,.105,.122]);
    for(let j=0;j<4;j++){
      const x=(.363+j*.064)*s,y=1.117-.003*j,z=.91-.016*(j-1)**2;
      b.tuft(skinTone,[[x,1.22,.794,.039],[x,1.204,z-.014,.036],
        [x,y+.042,z,.032],[x-.012*s,y,z-.006,.03]],11,12);
      b.round(skinTone,[x-.012*s,y,z-.006],[.03,.032,.031]);
      b.round(0xffbd8a,[x-.004*s,y+.027,z+.031],[.018,.02,.004],[-.08,0,.15*s]);
    }
    b.tuft(skinTone,[[.364*s,1.222,.753,.053],[.311*s,1.199,.799,.049],[.293*s,1.134,.848,.042]],11,14);
    b.round(skinTone,[.293*s,1.134,.848],[.043,.044,.04]);
  }
}

function face(head,eyes){
  const ivory=0xfff2d5,beard=0xf6d5ad,shadow=0xb57257;
  const base=new THREE.Color(0xffb77e),flush=new THREE.Color(0xfe6840),under=new THREE.Color(0xd46443);
  head.carve(contour([
    [-.32,.11,.109],[-.253,.326,.27],[-.19,.409,.328],[-.065,.474,.389],
    [.023,.471,.405],[.153,.442,.383],[.27,.405,.349],[.391,.239,.23],[.427,.01,.01]
  ],56,(x,y,z)=>{
    const cheek=Math.exp(-(((Math.abs(x)-.292)/.091)**2+((y+.071)/.046)**2));
    const brow=Math.exp(-(((Math.abs(x)-.17)/.14)**2+((y-.043)/.106)**2));
    const shade=Math.max(0,Math.min(1,(y-.121)*8))+Math.max(0,-y-.08)*3;
    return base.clone().lerp(flush,cheek*.89).lerp(under,.45*brow+.48*shade).multiplyScalar(.91+.45*z);
  }),0xffffff);
  // A gently scalloped beard with a darker fringe under the moustache.
  head.carve(contour([
    [-.546,.04,.041,0,.341],[-.51,.153,.084,0,.316],[-.424,.295,.174,0,.253],
    [-.293,.401,.281,0,.161],[-.205,.434,.327,0,.109],[-.127,.434,.353,0,.065],
    [-.11,.398,.323,0,.053]
  ],56,(x,y,z)=>new THREE.Color(beard).lerp(new THREE.Color(shadow),
    .13+.51*Math.exp(-(((y+.177)/.065)**2))+.27*(1-z*2)),
  ([x,y,z],a,t)=>[x,y+.132*(Math.abs(x)/.43)**2*(1-t*.72),z+.011*Math.cos(14*a)]),0xffffff);
  for(const s of [-1,1]){
    head.round(0xfda266,[s*.456,-.005,.068],[.11,.134,.082]);
    head.round(0xda6c4b,[s*.482,.004,.132],[.053,.074,.021],[0,.28*s,0]);
    head.round(0xffad77,[s*.461,-.02,.149],[.027,.042,.018]);
    head.ring(brass,[s*.502,-.153,.12],.06,.013,[.1,.4*s,0]);
    head.round(gold,[s*.494,-.097,.125],[.024,.023,.023]);
    head.tuft(shadow,[[.366*s,.32,.163,.026],[.405*s,.167,.198,.073],
      [.417*s,.016,.194,.062],[.39*s,-.12,.233,.008]],16,14);
    head.tuft(beard,[[s*.377,.291,.187,.032],[s*.408,.114,.229,.066],
      [s*.435,-.011,.218,.047],[s*.41,-.151,.249,.008]],16,12);
    head.tuft(ivory,[[s*.353,.264,.204,.016],[s*.38,.128,.26,.038],
      [s*.425,.043,.241,.033],[s*.418,-.053,.249,.005]],13,10);
    for(let j=1;j<=4;j++){
      const q=j/4,x=s*.091*j;
      head.tuft(j%2?0xffe9c9:beard,[
        [x*1.03,-.181,.365-q*q*.132,.081],[x*1.05,-.288+.087*q,.375-q*q*.133,.082],
        [x*.91,-.414+.115*q,.386-q*q*.129,.064],[x*.669,-.58+.208*q,.357-q*q*.109,.002]
      ],16,14);
    }
    // A raised brow and lightly blushed cheeks.
    const brow=s>0?.009:0;
    head.tuft(ivory,[[.068*s,.134,.388,.009],[.14*s,.166+brow,.378,.038],
      [.208*s,.165+brow,.352,.034],[.289*s,.132,.298,.002]],17,12);
    // All eye layers blink around the same horizontal axis.
    const x=.167*s;
    eyes.round(0x713537,[x,.006,.364],[.079,.09,.036],[0,.29*s,0]);
    eyes.round(0xfff4d8,[x,0,.368],[.076,.087,.044],[0,.29*s,0]);
    eyes.round(0x251329,[x-.006*s,0,.394],[.057,.071,.044]);
    eyes.round(0x137174,[x-.006*s,-.006,.423],[.046,.055,.019]);
    eyes.round(0x1a1029,[x-.007*s,.005,.429],[.04,.05,.022]);
    eyes.round(0xffffff,[x-.022,.029,.449],[.017,.017,.006]);
    eyes.round(0xc2ffff,[x+.017,-.021,.45],[.008,.008,.004]);
    // The thin spectacle rims follow the cheek and have no opaque lens.
    head.ring(0x6e3d2a,[.17*s,.029,.42],.119,.012,[0,.21*s,0]);
    head.ring(gold,[.172*s,.031,.43],.119,.009,[0,.21*s,0]);
    head.round(brass,[.296*s,.033,.397],[.022,.019,.017]);
    head.tuft(brass,[[.295*s,.034,.395,.009],[.415*s,.045,.279,.009],[.49*s,.047,.109,.011]]);
  }
  head.tuft(gold,[[-.061,.029,.453,.01],[0,.064,.453,.009],[.061,.029,.453,.01]]);
  head.tuft(ivory,[[0,-.305,.396,.061],[0,-.393,.387,.08],[.012,-.498,.375,.064],
    [.001,-.554,.36,.039],[-.031,-.586,.351,.002]],19,14);
  head.round(0x592234,[0,-.221,.455],[.119,.079,.027]);
  head.round(0xeb6b6c,[0,-.266,.475],[.069,.025,.009]);
  for(const s of [-1,1]){
    // Full swept ends with a second ridge following the curl.
    head.tuft(0xe8bd98,[[.018*s,-.128,.429,.054],[.137*s,-.175,.442,.074],
      [.252*s,-.169,.392,.069],[.32*s,-.117,.349,.042],[.351*s,-.07,.334,.002]],18,14);
    head.tuft(ivory,[[0,-.126,.442,.041],[.097*s,-.134,.468,.077],
      [.197*s,-.151,.455,.067],[.305*s,-.125,.395,.044],[.363*s,-.054,.345,.002]],20,16);
  }
  head.round(0xff845c,[0,-.071,.468],[.099,.077,.098]);
  head.round(0xffbc8c,[-.026,-.042,.555],[.021,.011,.006],[-.35,-.28,0]);
}

function headdress(head){
  const {sin,cos,PI}=Math;
  head.carve(contour([[.176,.432,.384,0,0],[.359,.542,.481,0,0],[.544,.47,.426,-.049,-.044],
    [.65,.352,.298,-.112,-.053],[.706,.19,.161,-.138,-.043],[.722,.014,.014,-.135,-.051]],64,
    null,([x,y,z],a,t)=>[x*(1+.026*cos(12*a+t*2)),y,z*(1+.033*cos(12*a+t*2))]),0x066775);
  // Padded fabric rolls meet at a V behind the brooch.
  for(let i=0;i<2;i++){
    function wrap(u,t,offset=0){
      const a=u*2*PI,fold=t*PI;
      const r=.461+(.109+.006*i)*sin(fold)+offset;
      return [r*sin(a),.195+i*.14+.18*t+.031*cos(a)+.048*sin(2*a+.38*i)-.045*i*sin(a),
        (r-.045)*cos(a)-.019*i];
    }
    const band=new THREE.Color(i?0x15b2bb:0x00969d);
    const sheet=skin(64,14,wrap,false,(u,t)=>band.clone().multiplyScalar(.34+.77*sin(PI*t)**.84).getHex());
    head.carve(weldSeam(sheet,64),0xffffff);
    for(const [t,w,c] of [[.32,.037,i?0x9ef8dd:brass],[.4,.055,i?0x35d5ce:gold]]){
      head.carve(weldSeam(skin(64,2,(u,f)=>wrap(u,t+f*w,.002)),64),c);
    }
  }
  // Curving golden plume with notches along its edges.
  for(const s of [-1,1])head.carve(skin(40,5,(u,t)=>{
    const split=1-.33*Math.pow(Math.max(0,cos(u*34+s*.7)),10)*t;
    const w=.084*t*sin(u*PI)**.85*s*split;
    return [-.087*u-.158*u*u+w,.414+.421*u+w*.41,.505-.163*u*u-.044*t*t];
  }),s<0?0xf79628:0xffdb5e);
  head.tuft(0xfff0bd,[[0,.414,.514,.013],[-.082,.617,.481,.009],[-.245,.835,.341,.002]]);
  head.drum(0x8b422a,[0,.399,.508],.144,.154,.043,32,faceFront);
  head.drum(brass,[0,.399,.536],.127,.139,.029,32,faceFront);
  head.ring(gold,[0,.399,.556],.124,.012);
  for(let i=0;i<14;i++){
    const a=i*PI/7;
    head.round(0xffdf7f,[.106*sin(a),.399+.106*cos(a),.549],[.01,.01,.009]);
  }
  head.round(0xcb174d,[0,.399,.548],[.091,.094,.061]);
  head.round(0xff4361,[0,.382,.581],[.063,.067,.031]);
  head.round(0xfff0d6,[-.031,.431,.606],[.021,.013,.005],[-.19,-.25,.62]);
}

function keeper(b,head,eyes){
  coat(b);
  face(head,eyes);
  headdress(head);
}

function lanternHalo() {
  const pixels = new Uint8Array(64 * 64 * 4);
  for (let i = 0; i < 4096; i++) {
    const r = Math.hypot(i % 64 - 31.5, Math.floor(i / 64) - 31.5) / 32;
    pixels.set([255, 255, 255, 255 * Math.max(0, 1 - r) ** 3], i * 4);
  }
  const map = new THREE.DataTexture(pixels, 64, 64);
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map, color: 0xff9917, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true
  }));
  sprite.scale.set(2.16, 2.16, 1);
  sprite.position.set(1.379, 2.128, 1.363);
  return sprite;
}

export function createCamp() {
  const root = new THREE.Group();
  const body = new Batch(), face = new Batch(), lids = new Batch(), glow = new Batch();
  timber(body);
  canopy(body);
  goods(body, glow);
  shelves(body);
  keeper(body, face, lids);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, side: THREE.DoubleSide });
  const head = face.mesh(mat), eyes = lids.mesh(mat), halo = lanternHalo();
  eyes.position.y=.03;
  head.add(eyes);
  root.add(body.mesh(mat), head, glow.mesh(new THREE.MeshBasicMaterial({vertexColors: true})), halo);
  function update(time,x=0,z=0) {
    const turn=Math.atan2(x,z)-root.rotation.y;
    const look=Math.max(0,1-Math.abs(turn)/1.59)*Math.max(0,Math.min(1,2-Math.hypot(x,z)*.2));
    head.position.set(0, 1.726 + .024 * Math.sin(time * 2.33), .452);
    head.rotation.set(-.04 + .026 * Math.sin(time * 2.33), .105 * Math.sin(time * 1.27)*(1-look)+turn*look, .038 * Math.cos(time * 1.73));
    eyes.scale.y = 1 - .933 * Math.max(0, 1 - Math.abs((time % 3.47) - 2.743) * 11);
    halo.material.opacity = .91 + .048 * Math.sin(time * 7.5) + .041 * Math.cos(time * 13.4);
  }
  update(0);
  return { root, update, head };
}

// Aim just inside the face, between the turban and the visible coat.
// localToWorld includes the keeper's nod, turn and the stall's placement.
export function keeperPoint(camp) {
  return camp.head.localToWorld(new THREE.Vector3(0, .025, .1));
}
