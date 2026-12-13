import * as THREE from 'three';
import {loft,tuft,skin} from './sculpt.js';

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

  tuft(color, path, steps, sides) {
    this.carve(tuft(path,steps,sides), color);
  }

  box(color, pos, size, rotation) {
    this.shape(new THREE.BoxGeometry(), color, pos, size, rotation);
  }

  round(color, pos, radii, rotation) {
    const segments = Math.max(...radii) > .2 ? 32 : 18;
    this.shape(new THREE.SphereGeometry(1, segments, segments / 2), color, pos, radii, rotation);
  }

  drum(color, pos, top, bottom, height, sides = 24, rotation) {
    this.shape(new THREE.CylinderGeometry(top, bottom, height, sides), color, pos, [1, 1, 1], rotation);
  }

  panel(color, a, b, c, d) {
    const rgb = new THREE.Color(color);
    const base = this.vertices.length / 3;
    const normal = THREE.Triangle.getNormal(
      new THREE.Vector3(...a), new THREE.Vector3(...b), new THREE.Vector3(...d),
      new THREE.Vector3()
    );
    for (const [x, y, z, shade = 1] of [a, b, c, d]) {
      this.vertices.push(x, y, z);
      this.normals.push(normal.x, normal.y, normal.z);
      this.colors.push(rgb.r * shade, rgb.g * shade, rgb.b * shade);
    }
    this.indices.push(base, base+1, base+2, base, base+2, base+3);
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
  b.box(wood, [0, .935, .976], [2.99, .18, 1.05]);
  for (let i = 0; i < 3; i++) {
    b.box(i % 2 ? 0xe89952 : lightWood, [0, 1.036, .636 + i * .34], [3.02, .064, .328]);
  }
  for (const s of [-1, 1]) {
    b.box(iron, [s * 1.275, .505, 1.442], [.14, .884, .06]);
    for (const y of [.14, .52, .85]) b.drum(gold, [s * 1.275, y, 1.484], .036, .042, .025, 8, faceFront);
    b.box(0xcc6f33, [s * .84, .5, 1.437], [.12, .83, .046], [0, 0, -s * .98]);
  }
  b.drum(dark, [0, .535, 1.485], .44, .44, .088, 8, faceFront);
  b.drum(brass, [0, .535, 1.54], .396, .397, .046, 8, faceFront);
  b.drum(0x055360, [0, .535, 1.57], .334, .334, .028, 8, faceFront);
  b.box(gold, [0, .535, 1.599], [.305, .305, .04], [0, 0, .785]);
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
  b.drum(0x9e5225, [x + .029, 1.069, z + .01], .162, .162, .003);
  for (let i = 0; i < n; i++) {
    const dx = x + .018 * Math.sin(i * 7.2);
    const y = 1.095 + i * .06;
    b.drum(brass, [dx, y, z], .145, .137, .054);
    b.drum(0xffdd56, [dx, y + .022, z], .139, .146, .019);
  }
}

function goods(b, glow) {
  cash(b, -.945, .97, 4);
  cash(b, -.739, 1.208, 2);
  cash(b, -1.18, 1.237, 1);
  cash(b, -.38, 1.28, 1);
  cash(b, 1.25, 1.24, 3);
  cash(b, .91, 1.25, 1);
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
  b.drum(0xef1865, [.805, 1.269, .904], .244, .099, .193, 7);
  b.drum(0xff6287, [.805, 1.43, .904], .117, .244, .14, 7);

  const lx = 1.379;
  b.box(iron, [lx, 2.881, .683], [.078, .086, .756]);
  b.drum(iron, [lx, 2.65, 1], .028, .028, .447, 6);
  b.drum(brass, [lx, 2.49, 1], .107, .12, .08, 8);
  b.drum(iron, [lx, 2.389, 1], .132, .304, .153, 8);
  b.drum(brass, [lx, 2.288, 1], .302, .282, .052, 8);
  glow.drum(0xffef93, [lx, 2.088, 1], .231, .216, .395, 8);
  b.drum(copper, [lx, 1.87, 1], .276, .258, .073, 8);
  b.drum(iron, [lx, 1.794, 1], .238, .15, .099, 8);
  for (const d of [-1, 1]) b.box(copper, [lx + d * .182, 2.08, 1.118], [.044, .391, .05]);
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
          [h*.897,.047,.052],[h*.934,.067,.064],[h,.062,.064]],12);
        b.carve(bottle,c,[x,shelf+.037,-.577]);
        b.drum(0xde9151,[x,shelf+h+.065,-.577],.053,.038,.069,9);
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

function keeper(b,head,eyes){
  const skinTone=0xffb178,ivory=0xffefd3,beard=0xf5d0ab,hair=0xb17761,teal=0x078994;
  const {sin,cos,PI}=Math;
  // Padded sleeves, woven cuffs and individually curled fingers on the counter.
  b.carve(loft([[.82,.39,.287],[1.213,.462,.302],[1.341,.436,.278],[1.484,.283,.235],[1.548,.211,.187]],22),0x096779,[0,0,.235]);
  for(const s of [-1,1]){
    const handX=.438*s;
    b.tuft(teal,[[s*.244,1.344,.256,.176],[s*.477,1.26,.312,.209],
      [s*.492,1.216,.502,.181],[handX,1.23,.721,.129]],12,12);
    for(const [z,c,r] of [[.607,gold,.161],[.641,0x894133,.165],[.684,gold,.15]])
      b.drum(c,[handX,1.223,z],r,r+.006,.048,16,faceFront);
    b.round(skinTone,[handX,1.204,.757],[.147,.113,.114]);
    for(let j=0;j<4;j++){
      const x=(.351+j*.066)*s;
      b.tuft(skinTone,[[x,1.212,.775,.045],[x,1.181,.855-.011*j,.041],
        [x-.008*s,1.119,.877-.009*j,.035],[x-.015*s,1.109,.865-.008*j,.013]],7);
    }
    b.tuft(skinTone,[[.361*s,1.21,.744,.068],[.307*s,1.18,.796,.061],[.282*s,1.134,.831,.041],[.295*s,1.117,.842,.01]]);
  }
  // A contoured cheek line narrows at the chin and levels out at the brow.
  head.carve(loft([[-.332,.023,.022],[-.279,.281,.274],[-.199,.4,.32],[-.092,.462,.377],
    [.002,.48,.408],[.141,.453,.395],[.244,.426,.361],[.369,.316,.269],[.428,.018,.016]],32),skinTone);
  head.carve(loft([[-.551,.013,.011,0,.273],[-.502,.169,.137,0,.248],[-.398,.296,.239,0,.214],
    [-.292,.404,.321,0,.143],[-.16,.429,.371,0,.08],[-.127,.36,.33,0,.082]],28),hair);
  // An overlapping fan of beard locks curves towards the coat.
  for(let j=-4;j<=4;j++){
    const s=Math.abs(j)/4,x=j*.076;
    head.tuft(j%2?beard:ivory,[[x*1.09,-.16,.355-s*s*.081,.132],
      [x*1.083,-.273,.396-s*s*.106,.092],[x*.93,-.402+.088*s,.413-.138*s*s,.073],
      [x*.738,-.61+s*.219,.356-.133*s*s,.003]],11,8);
  }
  head.tuft(0x693b3a,[[-.11,-.218,.455,.011],[0,-.243,.469,.045],[.11,-.218,.455,.011]],9);
  for(const s of [-1,1]){
    head.round(skinTone,[.461*s,.014,.062],[.113,.145,.073]);
    head.round(0xe57d55,[.486*s,.007,.123],[.047,.068,.017]);
    head.carve(new THREE.TorusGeometry(.066,.016,6,16),gold,[.503*s,-.114,.136]);
    head.tuft(hair,[[.363*s,.206,.174,.11],[.422*s,.048,.184,.067],
      [.403*s,-.069,.207,.061],[.361*s,-.137,.296,.005]]);
    head.round(0xff865f,[.29*s,-.062,.29],[.103,.046,.029],[0,.49*s,0]);
    head.tuft(beard,[[.065*s,-.118,.444,.079],[.159*s,-.147,.48,.085],
      [.287*s,-.155,.403,.064],[.349*s,-.085,.365,.007]]);
    head.tuft(ivory,[[.047*s,-.099,.438,.047],[.157*s,-.136,.538,.043],
      [.255*s,-.138,.471,.026],[.326*s,-.1,.39,.001]]);
    head.tuft(ivory,[[.077*s,.124,.397,.012],[.142*s,.144,.381,.038],
      [.217*s,.131,.349,.038],[.277*s,.092,.325,.004]]);
    eyes.round(0x321634,[.166*s,.012,.385],[.049,.068,.039]);
    eyes.round(0xffffff,[.166*s-.013,.036,.417],[.016,.016,.012]);
  }
  head.carve(loft([[-.126,.024,.012,0,.418],[-.097,.103,.084,0,.454],[-.051,.127,.099,0,.454],
    [.008,.096,.08,0,.434],[.066,.046,.029,0,.403]],18),0xff925f);
  // A gathered fabric crown. Two crossing bands wrap around the forehead.
  head.carve(loft([[.186,.469,.402],[.339,.553,.469],[.536,.472,.429,-.045,-.055],
    [.642,.349,.294,-.13,-.047],[.679,.128,.104,-.173,-.076],[.65,.003,.003,-.13,-.079]],48,
    ([x,y,z],a,t)=>[x*(1+.028*cos(12*a+t*2)),y,z*(1+.033*cos(12*a+t*2))]),0x075268);
  for(const s of [-1,1]){
    const wrap=(u,t)=>{
      const a=2*PI*u,r=.482+.092*sin(PI*t);
      return [r*sin(a),.155+.273*t+.112*s*sin(a)+s*.021,(r-.049)*cos(a)-.013];
    };
    head.carve(skin(44,10,wrap,false,(u,t)=>new THREE.Color(s<0?0x087582:0x10a7ac).multiplyScalar(.64+.51*sin(PI*t)).getHex()),0xffffff);
    for(const t of [.19,.82]){
      const trim=(u,f)=>wrap(u,t+f*.048).map((v,j)=>j===1?v:v*1.012);
      head.carve(skin(44,1,trim),s>0?gold:0x54dec7);
    }
  }
  head.drum(copper,[0,.321,.491],.143,.15,.057,8,faceFront);
  head.drum(gold,[0,.321,.523],.129,.142,.033,8,faceFront);
  head.drum(0xe61d57,[0,.321,.555],.051,.092,.069,7,faceFront);
  head.round(0xffeaea,[-.032,.352,.587],[.018,.019,.007]);
  // Curled two-tone feather pinned into the cap.
  for(const s of [-1,1])head.carve(skin(18,3,(u,t)=>{
    const w=.071*t*sin(u*PI)**.78*s;
    return [-.213*u+w,.385+.424*u+w*.31,.48-.177*u*u-.039*t*t];
  }),s<0?0xf49737:0xffdc68);
  head.tuft(0xffefd6,[[0,.371,.48,.014],[-.117,.61,.447,.012],[-.213,.812,.303,.002]]);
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
  sprite.position.set(1.379, 2.291, 1.29);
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
