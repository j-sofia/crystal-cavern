import * as THREE from 'three';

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
    // Retain smooth normals from the ellipsoids that form the merchant's face.
    for (let p = 0; p < xyz.length; p += 3) {
      this.vertices.push(xyz[p], xyz[p + 1], xyz[p + 2]);
      this.normals.push(normal[p], normal[p + 1], normal[p + 2]);
      this.colors.push(rgb.r, rgb.g, rgb.b);
    }
    for (const id of geometry.index.array) this.indices.push(offset + id);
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

function keeper(b, head, eyes) {
  const skin = 0xffb178, beard = 0xffecce, hair = 0xdcae90, teal = 0x078994;
  // Arms and hands rest on the edge of the counter.
  b.round(0x055765, [0, 1.145, .245], [.534, .517, .347]);
  for (const s of [-1, 1]) {
    b.round(teal, [s * .421, 1.255, .415], [.194, .215, .307]);
    b.round(gold, [s * .432, 1.215, .645], [.161, .161, .085]);
    b.round(skin, [s * .432, 1.174, .764], [.138, .117, .163]);
    b.round(skin, [s * .331, 1.18, .811], [.076, .069, .087]);
  }

  head.round(skin, [0, 0, 0], [.464, .44, .392]);
  head.round(hair, [0, -.234, .077], [.432, .32, .355]);
  head.round(beard, [0, -.325, .231], [.295, .244, .267]);
  for (const s of [-1, 1]) {
    head.round(skin, [.45 * s, -.007, .036], [.11, .136, .083]);
    head.round(gold, [.495 * s, -.104, .091], [.044, .062, .039]);
    head.round(0xff8566, [.296 * s, -.056, .288], [.113, .087, .053]);
    head.round(hair, [.372 * s, -.038, .176], [.082, .184, .133]);
    head.round(beard, [.149 * s, -.138, .39], [.209, .099, .106], [0, .165 * s, -.225 * s]);
    head.round(beard, [.18 * s, .144, .346], [.11, .048, .047], [0, .36 * s, -.1 * s]);
    eyes.round(0x351d34, [.169 * s, 0, .372], [.048, .073, .044]);
    eyes.round(0xffffff, [.169 * s - .014, .026, .409], [.016, .016, .013]);
  }
  head.round(0xff8a5e, [0, -.053, .428], [.139, .101, .12]);
  head.round(0x057382, [0, .324, -.062], [.516, .301, .462]);
  head.round(0x12b6aa, [0, .299, .024], [.535, .153, .483], [0, 0, -.139]);
  head.round(teal, [0, .303, -.016], [.543, .144, .485], [0, 0, .239]);
  head.drum(gold, [0, .333, .475], .145, .153, .053, 8, faceFront);
  head.round(0xed2963, [0, .337, .499], [.086, .099, .052]);
  head.round(0xffeaea, [-.022, .37, .543], [.022, .026, .009]);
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
  keeper(body, face, lids);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .82, side: THREE.DoubleSide });
  const head = face.mesh(mat), eyes = lids.mesh(mat), halo = lanternHalo();
  head.add(eyes);
  root.add(body.mesh(mat), head, glow.mesh(new THREE.MeshBasicMaterial({vertexColors: true})), halo);
  function update(time) {
    head.position.set(0, 1.726 + .024 * Math.sin(time * 2.33), .452);
    head.rotation.set(-.365 + .026 * Math.sin(time * 2.33), .128 * Math.sin(time * 1.27), .038 * Math.cos(time * 1.73));
    eyes.scale.y = 1 - .933 * Math.max(0, 1 - Math.abs((time % 3.47) - 2.743) * 11);
    halo.material.opacity = .91 + .048 * Math.sin(time * 7.5) + .041 * Math.cos(time * 13.4);
  }
  update(0);
  return { root, update };
}
