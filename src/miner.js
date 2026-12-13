import * as THREE from 'three';

export function joint(parent, x = 0, y = 0, z = 0) {
  const node = new THREE.Group();
  parent.add(node);
  node.position.set(x, y, z);
  return node;
}

// One vertex-colored mesh per moving part keeps the brass fittings, seams and
// little highlights inexpensive. Everything is built once in local joint space.
export function build(node, material) {
  const points = [], normals = [], colors = [], indices = [];
  const tint = new THREE.Color();

  function add(shape, color, x, y, z, rx = 0, ry = 0, rz = 0) {
    const start = points.length / 3;
    if (rx) shape.rotateX(rx);
    if (ry) shape.rotateY(ry);
    if (rz) shape.rotateZ(rz);
    shape.translate(x, y, z);
    tint.set(color);
    // Keep smooth normals on curved surfaces, including the leather seams.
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
    const segments = bevel > .015 ? 7 : 3;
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
    const sections = Math.max(w,h,d) > .055 ? 24 : 12;
    const b = new THREE.SphereGeometry(1, sections, sections / 2);
    b.scale(w / 2, h / 2, d / 2);
    add(b, color, x, y, z, ...angles);
  }

  function drum(color, x, y, z, top, bottom, height, ...angles) {
    add(new THREE.CylinderGeometry(top, bottom, height, 36), color, x, y, z, ...angles);
  }

  function torus(color, x, y, z, radius, section) {
    add(new THREE.TorusGeometry(radius, section, 12, 40), color, x, y, z);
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

  return { add, box, oval, drum, torus, finish };
}

export const bladeTiers = [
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
