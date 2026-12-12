import * as THREE from 'three';

const TAU = Math.PI * 2;
const up = new THREE.Vector3(0, 1, 0);

function joint(parent, x = 0, y = 0, z = 0) {
  const node = new THREE.Group();
  parent.add(node);
  node.position.set(x, y, z);
  return node;
}

// One vertex-colored mesh per moving part keeps the brass fittings, seams and
// little highlights inexpensive. Everything is built once in local joint space.
function build(node, material) {
  const points = [], normals = [], colors = [], indices = [];
  const tint = new THREE.Color();

  function add(shape, color, x, y, z, rx = 0, ry = 0, rz = 0) {
    const start = points.length / 3;
    if (rx) shape.rotateX(rx);
    if (ry) shape.rotateY(ry);
    if (rz) shape.rotateZ(rz);
    shape.translate(x, y, z);
    tint.set(color);
    // Keep smooth normals on curved surfaces, including the seams of the hat.
    // Only the custom chiseled pick facets need face normals.
    if (!shape.attributes.normal) shape.computeVertexNormals();
    const {position:v, normal:n} = shape.attributes;
    for (let j = 0; j < v.count; ++j) {
      points.push(v.getX(j), v.getY(j), v.getZ(j));
      normals.push(n.getX(j), n.getY(j), n.getZ(j));
      colors.push(tint.r, tint.g, tint.b);
    }
    if (shape.index) for (const index of shape.index.array) indices.push(start + index);
    else for (let j = 0; j < v.count; ++j) indices.push(start + j);
    return [start, points.length / 3];
  }

  function box(color, x, y, z, w, h, d, bevel = 0, ...angles) {
    const segments = bevel > .03 ? 7 : 5;
    const b = bevel ? new THREE.BoxGeometry(1, 1, 1, segments, segments, segments) :
      new THREE.BoxGeometry(w, h, d);
    if (bevel) {
      const {position:v, normal:n} = b.attributes;
      const r = Math.min(w / 2, h / 2, d / 2, bevel);
      // Each face has a flat center strip. Bend the outer strips around a
      // quarter circle and use its analytic normal, shared across the joins.
      const round = value => Math.sign(value) * Math.max(0, Math.abs(value) * segments - .5);
      const corner = new THREE.Vector3(), edge = new THREE.Vector3();
      for (let i = 0; i < v.count; i++) {
        corner.set(Math.sign(v.getX(i)) * (w / 2 - r),
                   Math.sign(v.getY(i)) * (h / 2 - r),
                   Math.sign(v.getZ(i)) * (d / 2 - r));
        edge.set(round(v.getX(i)), round(v.getY(i)), round(v.getZ(i))).normalize();
        corner.addScaledVector(edge, r);
        v.setXYZ(i, corner.x, corner.y, corner.z);
        n.setXYZ(i, edge.x, edge.y, edge.z);
      }
    }
    add(b, color, x, y, z, ...angles);
  }

  function oval(color, x, y, z, w, h, d, ...angles) {
    const sections = Math.max(w,h,d) > .4 ? 32 : 18;
    const b = new THREE.SphereGeometry(1, sections, sections / 2);
    b.scale(w / 2, h / 2, d / 2);
    add(b, color, x, y, z, ...angles);
  }

  function drum(color, x, y, z, top, bottom, height, ...angles) {
    add(new THREE.CylinderGeometry(top, bottom, height, 24), color, x, y, z, ...angles);
  }

  function torus(color, x, y, z, radius, section) {
    add(new THREE.TorusGeometry(radius, section, 10, 32), color, x, y, z);
  }

  function tube(color, thickness, vertices) {
    const path = new THREE.CatmullRomCurve3(vertices.map(p => new THREE.Vector3(...p)));
    add(new THREE.TubeGeometry(path, vertices.length * 4, thickness, 10), color, 0, 0, 0);
  }

  function finish() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setIndex(indices);
    node.add(new THREE.Mesh(geometry, material));
    return geometry;
  }

  return { add, box, oval, drum, torus, tube, finish };
}

function lampHalo(parent) {
  const n = 48, pixels = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    const r = Math.hypot(i % n - n / 2 + 0.5, Math.floor(i / n) - n / 2 + 0.5) / (n / 2);
    pixels.set([255, 255, 255, 255 * Math.max(0, 1 - r) ** 3], i * 4);
  }
  const map = new THREE.DataTexture(pixels, n, n);
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map, color: 0xffda7a, depthWrite: false, blending: THREE.AdditiveBlending
  }));
  glow.position.set(0, 0.39, 0.675);
  glow.scale.setScalar(1.13);
  parent.add(glow);
  return glow;
}

function makeHead(head, lit, bright) {
  const {add, oval, drum, box, torus, tube, finish} = build(head, lit);
  const shine = build(head, bright);
  const eyes = joint(head, 0, 0.021, 0.362);
  const eye = build(eyes, lit);
  const brown = 0x542b24, copper = 0xc04f22, skin = 0xffb675;

  // The cheeks and eyes sit a little forward of the beard.
  oval(brown, 0, -0.035, -0.04, 0.995, 0.87, 0.91);
  oval(0x8a331f, 0, -0.19, 0.12, 0.96, 0.65, 0.77);
  oval(skin, 0, 0.015, 0.08, 0.91, 0.62, 0.712);
  oval(0xb8491e, 0, -0.35, 0.29, 0.48, 0.37, 0.45);
  oval(0x472329, 0, -0.241, 0.478, 0.182, 0.132, 0.075);
  oval(0xf38764, 0, -0.265, 0.51, 0.103, 0.056, 0.03);
  for (const s of [-1, 1]) {
    oval(skin, 0.461*s, -0.048, 0.02, 0.157, 0.23, 0.174);
    oval(0xf27c53, 0.485*s, -0.042, 0.081, 0.09, 0.137, 0.065);
    oval(0x9d371e, 0.296*s, -0.235, 0.28, 0.31, 0.388, 0.318, 0, 0, -0.2*s);
    oval(0xff945b, 0.275*s, -0.088, 0.326, 0.232, 0.126, 0.16, 0, 0.67*s);
    oval(copper, 0.157*s, -0.168, 0.468, 0.40, 0.17, 0.176, 0, 0.32*s, -0.19*s);
    oval(brown, 0.18*s, 0.144, 0.383, 0.205, 0.066, 0.073, 0, 0.27*s, -0.094*s);
    eye.oval(0x20162a, 0.174*s, 0, 0.04, 0.101, 0.156, 0.078, 0, 0.31*s);
    eye.oval(0xfffbe8, 0.174*s - 0.012, 0.03, 0.076, 0.035, 0.041, 0.023);
  }
  eye.finish();
  oval(0xff9868, 0, -0.081, 0.467, 0.215, 0.176, 0.182);

  // Hard hat with a rolled lip, reinforcing ribs and a leather lamp band.
  const dome = new THREE.CatmullRomCurve3([
    [0.575, 0.24], [0.563, 0.373], [0.51, 0.518], [0.406, 0.61],
    [0.267, 0.68], [0.115, 0.708], [0, 0.71]
  ].map(([r,y]) => new THREE.Vector3(r,y,0)));
  const shell = [[0, 0.184], [0.53, 0.184], ...dome.getPoints(22).map(p => [p.x,p.y])];
  const lathe = pairs => new THREE.LatheGeometry(pairs.map(p => new THREE.Vector2(...p)), 48);
  add(lathe(shell).scale(1, 1, 0.93), 0xffb308, 0, 0, -0.018);
  add(lathe([[0.565,0.249],[0.582,0.265],[0.573,0.365],[0.55,0.371]])
      .scale(1, 1, 0.93), 0x533634, 0, 0, -0.018);
  const brim = [[0.46,0.154],[0.61,0.154],[0.646,0.179],[0.646,0.21],
    [0.596,0.247],[0.53,0.247]];
  add(lathe(brim), 0xffc118, 0, 0, 0.014);
  add(lathe([[0.49,0.148],[0.603,0.148],[0.618,0.161]]), 0x9e4d10, 0, 0, 0.014);
  tube(0xffd339, 0.058, [[0,0.426,-0.505],[0,0.591,-0.39],[0,0.688,-0.217],
    [0,0.71,-0.01],[0,0.686,0.195],[0,0.593,0.36],[0,0.44,0.465]]);
  for (const s of [-1, 1]) {
    tube(0xffca1d, 0.029, [[0.265*s,0.482,-0.431],[0.26*s,0.622,-0.273],
      [0.25*s,0.674,-0.012],[0.26*s,0.619,0.226],[0.265*s,0.476,0.381]]);
    box(0xe99111, 0.57*s, 0.31, 0.012, 0.064, 0.152, 0.18, 0.013);
    for (const a of [0.57, 1.58, 2.42]) {
      oval(0xffde74, 0.584*Math.sin(a)*s, 0.309, 0.546*Math.cos(a)-0.018, 0.063, 0.063, 0.063);
    }
  }
  drum(0x25253a, 0, 0.383, 0.521, 0.21, 0.211, 0.182, Math.PI / 2);
  drum(0x92512b, 0, 0.383, 0.607, 0.177, 0.185, 0.06, Math.PI / 2);
  torus(0xffb929, 0, 0.383, 0.629, 0.154, 0.028);
  shine.oval(0xfff7ac, 0, 0.383, 0.641, 0.267, 0.267, 0.062);
  shine.oval(0xffffef, 0, 0.383, 0.652, 0.206, 0.206, 0.061);
  finish();
  shine.finish();
  return {eyes, halo: lampHalo(head)};
}

function makeBody(body, lit) {
  const {box, oval, drum, torus, tube, finish} = build(body, lit);
  const leather = 0x9b4326, edging = 0x542932, brass = 0xffb42d;
  oval(0x086274, 0, 0.235, 0, 0.785, 0.741, 0.557);
  box(0x24405e, 0, 0.026, 0, 0.632, 0.209, 0.41, 0.073);
  box(0x512834, 0, 0.108, 0, 0.762, 0.136, 0.552, 0.053);
  box(brass, 0, 0.111, 0.289, 0.205, 0.134, 0.055, 0.014);
  box(0x78392a, 0, 0.111, 0.321, 0.123, 0.071, 0.017);
  oval(0xe83f22, 0, 0.459, 0.012, 0.78, 0.199, 0.616);
  box(0xee4221, -0.288, 0.344, 0.231, 0.143, 0.297, 0.084, 0.023, 0, -0.34, -0.38);
  for (const s of [-1,1]) {
    tube(leather, 0.055, [[0.202*s,0.129,0.236],[0.247*s,0.365,0.201],
      [0.272*s,0.46,0.032],[0.27*s,0.437,-0.268]]);
    box(brass, 0.239*s, 0.287, 0.244, 0.118, 0.056, 0.043, 0, 0, 0.271*s, 0.15*s);
  }

  // Stitched pack and the metal intake funnel, facing backwards.
  box(edging, 0, 0.34, -0.407, 0.84, 0.815, 0.48, 0.105);
  box(leather, 0, 0.322, -0.439, 0.788, 0.723, 0.458, 0.074);
  box(0xc86128, 0, 0.628, -0.438, 0.89, 0.249, 0.532, 0.081);
  box(brass, 0, 0.583, -0.716, 0.16, 0.089, 0.027, 0.012);
  for (const s of [-1,1]) {
    box(edging, 0.279*s, 0.383, -0.451, 0.086, 0.775, 0.549, 0.035);
    box(brass, 0.279*s, 0.603, -0.73, 0.105, 0.127, 0.028, 0.008);
    box(edging, 0.279*s, 0.603, -0.75, 0.054, 0.061, 0.017);
    drum(0x19394e, 0.433*s, 0.264, -0.446, 0.113, 0.113, 0.468);
    drum(0x09b5cc, 0.433*s, 0.264, -0.446, 0.115, 0.115, 0.279);
    for (const y of [0.08,0.45]) drum(brass, 0.433*s, y, -0.446, 0.12, 0.12, 0.055);
  }
  drum(0x223446, 0, 0.261, -0.728, 0.22, 0.236, 0.175, Math.PI / 2);
  drum(0x51312e, 0, 0.261, -0.828, 0.192, 0.254, 0.112, Math.PI / 2);
  torus(brass, 0, 0.261, -0.89, 0.229, 0.037);
  drum(0x092438, 0, 0.261, -0.892, 0.2, 0.2, 0.021, Math.PI / 2);
  finish();
  const fan = joint(body, 0, 0.261, -0.91);
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  const rotor = build(fan, glow);
  rotor.torus(0x50f8ff, 0, 0, 0, 0.171, 0.015);
  for (let i = 0; i < 5; ++i) {
    const a = i * TAU / 5;
    rotor.box(0x0cd6fe, 0.088*Math.cos(a), 0.088*Math.sin(a), 0, 0.111, 0.043, 0.016, 0, 0, 0, a+0.45);
  }
  rotor.oval(0xc2ffff, 0, 0, 0, 0.123, 0.123, 0.067);
  rotor.finish();
  return {fan, glow};
}

const bladeTiers = [
  [0xf3ffff,0x9ccdef,0x485576], // silver
  [0xaffbff,0x22ccff,0x2356c0], // ice
  [0xfff8a1,0xffb415,0xbf5516], // gold
  [0xfac5ff,0xbb68ff,0x592abf], // amethyst
  [0xffe258,0xff6720,0xc12528], // ember
  [0xdbffeb,0x23ffb3,0x098c9c], // prism
  [0xfff2cf,0xe97943,0x83374f], // bronze
  [0xffc9cd,0xff3773,0x78093d], // ruby
  [0xf3fdff,0x64d6ff,0x3956d1], // glacial
  [0xdefdb3,0x69eb55,0x0a7975], // jade
  [0xffefbc,0xff9825,0x9d363a], // sunstone
  [0xf8fbff,0x7477ff,0x3e16ac], // lightning
  [0xe0fff3,0x1fe6dc,0x0c5488], // aurora
  [0xffec98,0xff72d4,0x811acb]  // heart
];

function makePick(pick, lit) {
  const {add, drum, box, oval, finish} = build(pick, lit);
  drum(0xb46630, 0, 0.265, 0, 0.057, 0.052, 1.32);
  drum(0x61312a, 0, -0.079, 0, 0.065, 0.061, 0.58);
  for (const y of [-0.378,0.222,0.594]) {
    drum(0xffbc46, 0, y, 0, 0.073, 0.073, 0.066);
  }
  // Diamond cross section and a swept edge give the blade a glint as it turns.
  const blade = [
    [-0.52,0.613,0.014,0.022], [-0.38,0.778,0.083,0.083],
    [-0.205,0.853,0.11,0.101], [0.0,0.865,0.122,0.121],
    [0.225,0.853,0.11,0.101], [0.43,0.752,0.079,0.076],
    [0.589,0.535,0.001,0.001]
  ].map(([x,y,h,w]) => [[x,y+h,0],[x,y+0.55*h,w],[x,y-0.34*h,w],[x,y-h,0],
    [x,y-0.34*h,-w],[x,y+0.55*h,-w]]);
  const facets = [0,1,2,2,1,0].map((shade,k) => {
    const a = [], next = (k+1)%6;
    for (let i = 1; i < blade.length; i++) {
      const l = blade[i-1], r = blade[i];
      a.push(...l[k],...l[next],...r[k],...r[k],...l[next],...r[next]);
    }
    const b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.Float32BufferAttribute(a, 3));
    const [start,end] = add(b, bladeTiers[0][shade], 0, 0, 0);
    return {start,end,shade};
  });
  drum(0x33405f, 0, 0.826, 0, 0.142, 0.113, 0.335);
  for (const y of [0.677,0.98]) drum(0xffb52e, 0, y, 0, 0.138, 0.138, 0.067);
  for (const s of [-1,1]) {
    box(0xffbe3b, 0, 0.83, 0.127*s, 0.126, 0.126, 0.048, 0, 0, 0, 0.785);
    oval(0x57f9ff, 0, 0.83, 0.155*s, 0.106, 0.106, 0.041);
  }
  const {position, color} = finish().attributes;
  const runes = joint(pick);
  const inlay = build(runes, new THREE.MeshBasicMaterial({vertexColors:true}));
  for (const side of [-1,1]) {
    for (const sign of [-1,1]) {
      const x = side * .238;
      inlay.box(0xffffff, x, .85, .104*sign, .078, .078, .029, .008,
        0, .16*side*sign, Math.PI/4);
    }
  }
  inlay.finish();
  runes.visible = false;
  let equipped = 0;
  // Higher tiers grow two inlaid gems, then a shifting gradient along the edge.
  return level => {
    const tier = THREE.MathUtils.clamp(Math.trunc(level) || 0, 0, bladeTiers.length-1);
    if (tier === equipped) return;
    equipped = tier;
    const tint = new THREE.Color();
    runes.visible = tier >= 6;
    pick.scale.x = 1 + Math.max(0,tier - 5) * .034;
    for (const {start,end,shade} of facets) {
      for (let i = start; i < end; ++i) {
        tint.set(bladeTiers[tier][shade]);
        if (tier === 5 || tier >= 12) {
          const t = Math.abs(position.getX(i));
          if (t > .34) tint.offsetHSL((tier === 13 ? -1.78 : 1.47)*(t-.34), 0, .09);
        }
        color.setXYZ(i, tint.r, tint.g, tint.b);
      }
    }
    color.needsUpdate = true;
  };
}

// The brass nozzle points along local +Z. Its hose loops under the left arm
// to the turbine on the pack, leaving the miner's face visible while aiming.
function makeNozzle(body, lit, bright) {
  const nozzle = joint(body);
  const tube = build(nozzle, lit), light = build(nozzle, bright);
  const steel = 0x183047, brass = 0xffb629;
  const x = -.46, y = .225;
  tube.tube(steel, .065, [
    [-.4,.21,-.55],[-.656,.1,-.46],[-.75,-.05,-.23],[-.746,-.067,.074],
    [-.605,.042,.242],[x,y,.346],[x,y,.477]
  ]);
  tube.drum(steel, x,.095,.50,.064,.053,.263);
  tube.drum(0x117d8c, x,y,.494,.158,.109,.34,Math.PI/2);
  tube.drum(brass, x,y,.39,.14,.14,.07,Math.PI/2);
  tube.drum(steel, x,y,.693,.227,.15,.21,Math.PI/2);
  tube.torus(brass, x,y,.798,.21,.034);
  light.torus(0x76faff, x,y,.812,.159,.022);
  light.drum(0x04bcec, x,y,.805,.081,.081,.014,Math.PI/2);
  light.torus(0x71feff, x,y,.562,.15,.02);
  tube.finish();
  light.finish();
  nozzle.visible = false;
  return nozzle;
}

function limb(body, direction, lit) {
  const leg = joint(body, 0.185*direction, 0, 0);
  const boot = build(leg, lit);
  boot.drum(0x183f59, 0, -0.113, 0, 0.149, 0.132, 0.287);
  boot.box(0x302134, 0, -0.398, 0.061, 0.365, 0.099, 0.498, 0.039);
  boot.box(0x74372c, 0, -0.319, 0.061, 0.349, 0.175, 0.492, 0.063);
  boot.drum(0x974427, 0, -0.248, 0.007, 0.178, 0.173, 0.135);
  boot.box(0xe58d3a, 0, -0.246, 0.177, 0.141, 0.076, 0.027, 0.01);
  boot.finish();

  const arm = joint(body, 0.338*direction, 0.365, 0);
  const sleeve = build(arm, lit);
  sleeve.oval(0x068a95, 0, 0.239, 0, 0.325, 1.02, 0.336);
  sleeve.drum(0x0fb4ab, 0, 0.492, 0, 0.146, 0.169, 0.193);
  sleeve.drum(0x643026, 0, 0.703, 0, 0.136, 0.157, 0.263);
  sleeve.drum(0xf2aa39, 0, 0.616, 0, 0.155, 0.16, 0.084);
  sleeve.finish();
  const hand = joint(body);
  const glove = build(hand, lit);
  glove.box(0xa64623, 0, 0, 0, 0.313, 0.304, 0.321, 0.088);
  glove.oval(0xcb642e, -0.104*direction, 0.044, 0.113, 0.163, 0.186, 0.189);
  glove.finish();
  const axis = new THREE.Vector3();
  function reach(x, y, z) {
    hand.position.set(x, y, z);
    axis.subVectors(hand.position, arm.position);
    arm.scale.y = axis.length();
    arm.quaternion.setFromUnitVectors(up, axis.normalize());
  }
  return {leg, hand, reach};
}

const smooth = THREE.MathUtils.smoothstep;

export function createMiner() {
  const root = new THREE.Group();
  const lit = new THREE.MeshPhongMaterial({vertexColors:true, specular:0x242539, shininess:29});
  const bright = new THREE.MeshBasicMaterial({vertexColors:true});
  const body = joint(root, 0, 0.45, 0);
  const head = joint(body, 0, 0.861, 0.047);
  const {fan, glow} = makeBody(body, lit);
  const {eyes, halo} = makeHead(head, lit, bright);
  const left = limb(body, -1, lit), right = limb(body, 1, lit);
  const pick = joint(right.hand);
  const equipPick = makePick(pick, lit);
  const nozzle = makeNozzle(body, lit, bright);

  let stride = 0, suction = 0;
  function update({time = 0, dt = 0, walk = 0, swing = 0, vacuum = 0, dash = 0, level = 0}) {
    equipPick(level);
    suction += (vacuum - suction) * (1 - Math.exp(-27*dt));
    vacuum = suction;
    nozzle.visible = suction > .035;
    nozzle.scale.setScalar(Math.min(1, suction * 1.35));
    const inhale = Math.sin(3.06*time);
    stride = (stride + 13*dt*walk) % TAU;
    const pace = walk*Math.sin(stride);
    const bounce = walk*Math.abs(Math.sin(stride));
    const wind = smooth(swing, 0, 0.28) * (1 - smooth(swing, 0.28, 0.49));
    const hit = smooth(swing, 0.27, 0.50) * (1 - smooth(swing, 0.54, 1));
    const recoil = smooth(swing, 0.50, 0.60) * (1 - smooth(swing, 0.60, 0.83));

    body.position.y = 0.458 + 0.011*inhale + 0.063*bounce + 0.046*wind - 0.023*hit;
    body.rotation.set(0.086*walk - 0.188*wind + 0.178*hit + 0.358*dash,
      -0.079*pace + 0.305*wind - 0.34*hit, 0.049*pace + 0.078*wind - 0.095*hit);
    head.rotation.set(-0.38 - 0.018*inhale - 0.014*hit - 0.066*walk,
      0.087*Math.sin(time*1.37)*(1-walk) + 0.074*pace - 0.261*wind + 0.271*hit,
      -0.036*pace);
    eyes.scale.y = 0.07 + 0.93*smooth(Math.abs((time % 3.81) - 3.5), 0.02, 0.104);
    halo.material.opacity = 0.83 + 0.055*inhale;
    fan.rotation.z -= dt * (2 + vacuum*24);
    glow.color.setScalar(0.52 + vacuum*0.48);

    // Lift the advancing boot as it passes the planted foot.
    const passing = walk*Math.cos(stride);
    left.leg.position.y = 0.102*Math.max(0, passing) + 0.02*wind;
    right.leg.position.y = 0.102*Math.max(0, -passing) + 0.066*hit + 0.031*dash;
    left.leg.rotation.x = -0.729*pace - 0.398*dash;
    right.leg.rotation.x = 0.729*pace + 0.55*dash;
    left.reach(-0.527 - 0.14*hit + 0.067*vacuum, 0.016 + 0.059*bounce + 0.19*wind + .02*vacuum,
      (0.192 - 0.236*pace + 0.22*wind - 0.32*hit - 0.27*dash)*(1-vacuum) + .50*vacuum);
    right.reach(0.584 + 0.117*wind - 0.21*hit, 0.151 + 0.049*pace + 0.416*wind + 0.21*hit,
      0.322 + 0.107*pace - 0.41*wind + 0.234*hit);
    right.hand.rotation.z = -0.29 + 0.284*hit;
    pick.rotation.set(0.094 + 0.073*pace - 0.771*wind + 1.198*hit + 0.132*recoil,
      -0.091 - 1.263*hit, -0.301 + 0.158*wind + 0.178*hit, 'ZXY');
  }
  update({});
  return {root, update};
}
