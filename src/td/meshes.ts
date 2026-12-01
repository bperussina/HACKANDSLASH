import * as THREE from 'three';
import { TD } from '../core/Constants.ts';
import { PAINT, type Look, type Mutation } from './catalog.ts';
import { buildSnake, type MapDef, type ZombieKind } from './maps.ts';
import { upgradeScale, type Zombie } from './match.ts';

const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  sphere: new THREE.SphereGeometry(0.5, 10, 8),
  cone: new THREE.ConeGeometry(0.5, 1, 7),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 8),
  oct: new THREE.OctahedronGeometry(0.5),
  torus: new THREE.TorusGeometry(0.52, 0.08, 6, 12),
};

const lamberts = new Map<number, THREE.MeshLambertMaterial>();
const goldMat = new THREE.MeshStandardMaterial({
  color: 0xffd76a,
  metalness: 0.82,
  roughness: 0.28,
  emissive: 0x5a3d08,
  emissiveIntensity: 0.35,
});
const goldDark = new THREE.MeshStandardMaterial({
  color: 0xc48a12,
  metalness: 0.7,
  roughness: 0.38,
  emissive: 0x3a2804,
  emissiveIntensity: 0.2,
});
const galaxyMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 } },
  vertexShader: `
    varying vec3 vPos;
    void main() {
      vPos = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform float uTime;
    varying vec3 vPos;
    void main() {
      float twinkle = fract(sin(dot(floor(vPos * 11.0), vec3(12.9, 78.2, 37.1))) * 43758.5 + uTime * 0.35);
      float stars = smoothstep(0.94, 0.99, twinkle);
      float band = 0.5 + 0.5 * sin(vPos.y * 5.0 + uTime * 1.4);
      vec3 nebula = mix(vec3(0.05, 0.02, 0.18), vec3(0.42, 0.12, 0.78), band);
      nebula = mix(nebula, vec3(0.15, 0.45, 0.95), 0.5 + 0.5 * sin(vPos.x * 4.0 - uTime));
      gl_FragColor = vec4(nebula + stars * vec3(0.85, 0.95, 1.0), 1.0);
    }
  `,
});

const ownedGeos: THREE.BufferGeometry[] = [];
const ownedMats: THREE.Material[] = [goldMat, goldDark, galaxyMat];

function lambert(color: number): THREE.MeshLambertMaterial {
  let mat = lamberts.get(color);
  if (!mat) {
    mat = new THREE.MeshLambertMaterial({ color });
    lamberts.set(color, mat);
    ownedMats.push(mat);
  }
  return mat;
}

export function tickMaterials(time: number): void {
  galaxyMat.uniforms.uTime.value = time;
}

export function disposeFigureAssets(): void {
  for (const geo of Object.values(GEO)) geo.dispose();
  for (const geo of ownedGeos) geo.dispose();
  for (const mat of ownedMats) mat.dispose();
  lamberts.clear();
  ownedGeos.length = 0;
}

function ownGeo(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  ownedGeos.push(geo);
  return geo;
}

interface Piece {
  geo: THREE.BufferGeometry;
  mat: THREE.Material;
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  rx?: number;
  ry?: number;
  rz?: number;
}

export function buildFigure(look: Look, mutation: Mutation, level = 1): THREE.Group {
  const group = new THREE.Group();
  const primary = PAINT[look.primary] ?? 0xffffff;
  const accent = PAINT[look.accent] ?? 0x222222;
  const main = mutation === 'gold' ? goldMat : mutation === 'galaxy' ? galaxyMat : lambert(primary);
  const trim = mutation === 'gold' ? goldDark : lambert(mutation === 'galaxy' ? 0x9ad7ff : accent);
  const skin = mutation === 'normal' ? lambert(0xf0d2b4) : main;
  const pieces: Piece[] = [];
  const add = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) => {
    pieces.push({ geo, mat, x, y, z, sx, sy, sz, rx, ry, rz });
  };

  let headY = 1.6;
  switch (look.body) {
    case 1:
      add(GEO.sphere, main, 0, 0.95, 0, 1.05, 0.72, 0.62);
      add(GEO.cyl, trim, -0.28, 0.38, 0, 0.22, 0.42, 0.22);
      add(GEO.cyl, trim, 0.28, 0.38, 0, 0.22, 0.42, 0.22);
      headY = 1.5;
      break;
    case 2:
      add(GEO.cyl, main, 0, 1.28, 0, 0.42, 1.15, 0.36);
      add(GEO.cyl, trim, -0.14, 0.48, 0, 0.12, 0.7, 0.12);
      add(GEO.cyl, trim, 0.14, 0.48, 0, 0.12, 0.7, 0.12);
      headY = 2.05;
      break;
    case 3:
      add(GEO.sphere, main, 0, 0.95, 0, 0.9, 0.82, 0.9);
      add(GEO.sphere, trim, -0.22, 0.32, 0, 0.22, 0.22, 0.22);
      add(GEO.sphere, trim, 0.22, 0.32, 0, 0.22, 0.22, 0.22);
      headY = 1.62;
      break;
    case 4:
      add(GEO.sphere, main, 0, 0.62, 0, 0.82, 0.48, 0.62);
      add(GEO.cyl, trim, 0, 1.18, 0, 0.48, 0.42, 0.42);
      headY = 1.68;
      break;
    case 5:
      add(GEO.cyl, main, 0, 0.95, 0, 0.72, 1.05, 0.72);
      add(GEO.box, trim, -0.2, 0.35, 0, 0.14, 0.4, 0.14);
      add(GEO.box, trim, 0.2, 0.35, 0, 0.14, 0.4, 0.14);
      headY = 1.68;
      break;
    case 6:
      add(GEO.sphere, main, 0, 1.05, 0, 0.58, 0.62, 0.42);
      add(GEO.sphere, trim, -0.52, 1.22, 0, 0.28, 0.24, 0.28);
      add(GEO.sphere, trim, 0.52, 1.22, 0, 0.28, 0.24, 0.28);
      add(GEO.cyl, trim, -0.16, 0.42, 0, 0.14, 0.5, 0.14);
      add(GEO.cyl, trim, 0.16, 0.42, 0, 0.14, 0.5, 0.14);
      headY = 1.64;
      break;
    case 7:
      add(GEO.sphere, main, 0, 1.15, 0, 0.58, 0.5, 0.58);
      add(GEO.cyl, trim, 0, 0.48, 0.22, 0.1, 0.75, 0.1);
      add(GEO.cyl, trim, -0.24, 0.42, -0.12, 0.1, 0.7, 0.1);
      add(GEO.cyl, trim, 0.24, 0.42, -0.12, 0.1, 0.7, 0.1);
      headY = 1.58;
      break;
    case 8: {
      add(GEO.torus, trim, 0, 0.32, 0, 0.78, 0.78, 0.78, Math.PI / 2);
      add(GEO.sphere, main, 0, 1.0, 0, 0.62, 0.5, 0.5);
      headY = 1.48;
      break;
    }
    case 9:
      add(GEO.cyl, main, 0, 1.1, 0, 0.46, 0.85, 0.34);
      add(GEO.cyl, trim, 0, 1.05, -0.28, 0.14, 0.95, 0.14);
      add(GEO.cyl, trim, -0.14, 0.4, 0, 0.12, 0.55, 0.12);
      add(GEO.cyl, trim, 0.14, 0.4, 0, 0.12, 0.55, 0.12);
      headY = 1.75;
      break;
    default:
      add(GEO.cyl, main, 0, 1.02, 0, 0.62, 0.78, 0.48);
      add(GEO.sphere, main, 0, 1.28, 0, 0.58, 0.36, 0.46);
      add(GEO.cyl, trim, -0.2, 0.4, 0, 0.16, 0.52, 0.16);
      add(GEO.cyl, trim, 0.2, 0.4, 0, 0.16, 0.52, 0.16);
      add(GEO.sphere, trim, -0.46, 1.12, 0, 0.2, 0.2, 0.2);
      headY = 1.68;
      break;
  }

  const heads: THREE.BufferGeometry[] = [GEO.sphere, GEO.sphere, GEO.cyl, GEO.cone, GEO.cyl, GEO.oct, GEO.sphere, GEO.cyl];
  const headGeo = heads[look.head] ?? GEO.box;
  const headScale: Array<[number, number, number]> = [
    [0.4, 0.38, 0.38],
    [0.42, 0.42, 0.42],
    [0.58, 0.28, 0.36],
    [0.36, 0.48, 0.36],
    [0.32, 0.42, 0.32],
    [0.4, 0.4, 0.4],
    [0.28, 0.28, 0.28],
    [0.34, 0.55, 0.34],
  ];
  const hs = headScale[look.head] ?? headScale[0]!;
  add(headGeo, skin, 0, headY, 0, hs[0], hs[1], hs[2]);

  switch (look.hat) {
    case 1:
      add(GEO.box, trim, 0, headY + 0.24, 0, 0.48, 0.1, 0.48);
      break;
    case 2:
      add(GEO.cone, trim, -0.16, headY + 0.32, 0, 0.16, 0.36, 0.16);
      add(GEO.cone, trim, 0.16, headY + 0.32, 0, 0.16, 0.36, 0.16);
      break;
    case 3:
      add(GEO.cyl, trim, 0, headY + 0.4, 0, 0.06, 0.45, 0.06);
      add(GEO.sphere, main, 0, headY + 0.66, 0, 0.16, 0.16, 0.16);
      break;
    case 4:
      add(GEO.box, trim, 0, headY + 0.28, 0, 0.46, 0.1, 0.46);
      add(GEO.box, trim, -0.16, headY + 0.4, 0, 0.08, 0.18, 0.08);
      add(GEO.box, trim, 0, headY + 0.44, 0, 0.08, 0.22, 0.08);
      add(GEO.box, trim, 0.16, headY + 0.4, 0, 0.08, 0.18, 0.08);
      break;
    default:
      break;
  }

  switch (look.weapon) {
    case 1:
      add(GEO.cyl, trim, 0.55, 1.05, 0.15, 0.28, 0.78, 0.28, Math.PI / 2);
      add(GEO.box, main, 0.55, 1.05, 0.48, 0.22, 0.22, 0.18);
      break;
    case 2:
      add(GEO.cyl, trim, 0.48, 1.15, 0.1, 0.08, 1.1, 0.08);
      add(GEO.oct, main, 0.48, 1.75, 0.1, 0.28, 0.28, 0.28);
      break;
    case 3:
      add(GEO.box, trim, 0.5, 1.2, 0.15, 0.08, 0.7, 0.08, 0, 0, 0.7);
      add(GEO.box, trim, 0.5, 1.2, 0.15, 0.08, 0.7, 0.08, 0, 0, -0.7);
      break;
    case 4:
      add(GEO.box, trim, 0.42, 1.0, 0.2, 0.12, 0.16, 0.36);
      add(GEO.box, trim, -0.42, 1.0, 0.2, 0.12, 0.16, 0.36);
      break;
    default:
      add(GEO.box, trim, 0.46, 1.08, 0.28, 0.1, 0.1, 0.9);
      add(GEO.box, main, 0.46, 1.16, 0.55, 0.08, 0.16, 0.08);
      break;
  }

  if (look.pattern === 1) add(GEO.box, trim, 0, 1.05, 0.2, 0.64, 0.1, 0.08);
  if (look.pattern === 2) add(GEO.box, trim, 0, 0.85, 0.18, 0.7, 0.1, 0.1);
  if (look.pattern === 3) {
    add(GEO.sphere, trim, -0.12, 1.1, 0.22, 0.12, 0.12, 0.12);
    add(GEO.sphere, trim, 0.12, 1.15, 0.22, 0.1, 0.1, 0.1);
    add(GEO.sphere, trim, 0, 0.95, 0.22, 0.1, 0.1, 0.1);
  }
  if (look.pattern === 4) {
    add(GEO.box, trim, -0.34, 1.25, 0, 0.18, 0.12, 0.22);
    add(GEO.box, trim, 0.34, 1.25, 0, 0.18, 0.12, 0.22);
  }
  if (look.pattern === 5) add(GEO.box, lambert(0x9ad7ff), 0, headY, 0.18, 0.28, 0.08, 0.06);

  if (mutation !== 'normal') {
    add(GEO.torus, mutation === 'gold' ? goldMat : galaxyMat, 0, 0.08, 0, 0.78, 0.78, 0.78, Math.PI / 2);
  }
  if (level >= 2) {
    add(GEO.sphere, trim, -0.46, 1.28, 0, 0.24, 0.2, 0.24);
    add(GEO.sphere, trim, 0.46, 1.28, 0, 0.24, 0.2, 0.24);
    add(GEO.cyl, trim, 0, headY + 0.2, 0, 0.5, 0.1, 0.5);
  }
  if (level >= 3) {
    add(GEO.cone, main, 0, headY + 0.52, 0, 0.16, 0.4, 0.16);
    add(GEO.torus, trim, 0, 0.15, 0, 0.95, 0.95, 0.95, Math.PI / 2);
  }

  for (const piece of pieces) {
    const mesh = new THREE.Mesh(piece.geo, piece.mat);
    mesh.position.set(piece.x, piece.y, piece.z);
    mesh.scale.set(piece.sx, piece.sy, piece.sz);
    mesh.rotation.set(piece.rx ?? 0, piece.ry ?? 0, piece.rz ?? 0);
    group.add(mesh);
  }

  const grown = upgradeScale(level);
  const bulk = (0.82 + look.bulk * 0.16) * grown;
  group.scale.set(bulk, look.tall * grown, bulk);
  return group;
}

export interface TruckParts {
  group: THREE.Group;
  door: THREE.Mesh;
}

export const TRUCK_SEATS = [
  new THREE.Vector3(-0.55, 0.72, 0.55),
  new THREE.Vector3(0.55, 0.72, 0.55),
  new THREE.Vector3(-0.55, 0.72, -0.45),
  new THREE.Vector3(0.55, 0.72, -0.45),
];

export const TRUCK_HOPS = [
  new THREE.Vector3(-1.7, 0, 3.3),
  new THREE.Vector3(-0.55, 0, 3.55),
  new THREE.Vector3(0.55, 0, 3.55),
  new THREE.Vector3(1.7, 0, 3.3),
];

export function buildTruck(): TruckParts {
  const group = new THREE.Group();
  group.userData.kind = 'truck';
  const paint = lambert(0x355f3b);
  const dark = lambert(0x1c2c22);
  const glass = lambert(0xb7e3ea);
  const steel = lambert(0x8d97a0);
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    group.add(mesh);
    return mesh;
  };
  add(GEO.box, dark, 0, 0.42, -0.15, 1.7, 0.35, 4.3);
  add(GEO.box, paint, 0, 1.05, -1.15, 1.65, 0.95, 1.7);
  add(GEO.box, glass, 0, 1.15, -0.55, 1.5, 0.55, 0.12);
  add(GEO.box, paint, 0, 0.85, 0.7, 1.7, 0.7, 2.15);
  add(GEO.box, dark, -0.78, 0.95, 0.7, 0.08, 0.45, 2);
  add(GEO.box, dark, 0.78, 0.95, 0.7, 0.08, 0.45, 2);
  add(GEO.box, lambert(0xffe14a), -0.55, 1.05, -1.95, 0.28, 0.18, 0.08);
  add(GEO.box, lambert(0xffe14a), 0.55, 1.05, -1.95, 0.28, 0.18, 0.08);
  const wheel = GEO.cyl;
  for (const [x, z] of [[-0.85, -1.45], [0.85, -1.45], [-0.85, 1.15], [0.85, 1.15]] as const) {
    const mesh = new THREE.Mesh(wheel, steel);
    mesh.rotation.z = Math.PI / 2;
    mesh.position.set(x, 0.28, z);
    mesh.scale.set(0.52, 0.18, 0.52);
    group.add(mesh);
  }
  for (const seat of TRUCK_SEATS) {
    add(GEO.box, lambert(0x6b4a32), seat.x, 0.58, seat.z, 0.42, 0.12, 0.42);
  }
  const doorGeo = ownGeo(new THREE.BoxGeometry(0.12, 0.85, 1.55));
  doorGeo.translate(0, 0, 0.78);
  const door = new THREE.Mesh(doorGeo, paint);
  door.position.set(-0.86, 0.85, 1.55);
  group.add(door);
  return { group, door };
}

export function buildBooth(): THREE.Group {
  const group = new THREE.Group();
  group.userData.kind = 'booth';
  const body = new THREE.Mesh(GEO.box, lambert(0xff5d4a));
  body.scale.set(1.5, 1.7, 1.2);
  body.position.y = 0.9;
  const dome = new THREE.Mesh(GEO.sphere, lambert(0xd7f7ff));
  dome.scale.set(0.7, 0.45, 0.7);
  dome.position.y = 1.85;
  const lever = new THREE.Mesh(GEO.box, goldDark);
  lever.scale.set(0.12, 0.45, 0.12);
  lever.position.set(0.85, 1.2, 0);
  group.add(body, dome, lever);
  return group;
}

export function buildPedestal(): THREE.Group {
  const group = new THREE.Group();
  const base = new THREE.Mesh(GEO.cyl, lambert(0x24362c));
  base.scale.set(1.1, 0.7, 1.1);
  base.position.y = 0.35;
  const pad = new THREE.Mesh(GEO.cyl, lambert(0xffe14a));
  pad.scale.set(0.85, 0.12, 0.85);
  pad.position.y = 0.74;
  group.add(base, pad);
  return group;
}

function pushBox(pos: number[], nor: number[], w: number, h: number, d: number, x: number, y: number, z: number): void {
  const hx = w / 2;
  const hy = h / 2;
  const hz = d / 2;
  const faces: Array<{ n: [number, number, number]; v: Array<[number, number, number]> }> = [
    { n: [1, 0, 0], v: [[hx, -hy, hz], [hx, hy, hz], [hx, hy, -hz], [hx, -hy, hz], [hx, hy, -hz], [hx, -hy, -hz]] },
    { n: [-1, 0, 0], v: [[-hx, -hy, -hz], [-hx, hy, -hz], [-hx, hy, hz], [-hx, -hy, -hz], [-hx, hy, hz], [-hx, -hy, hz]] },
    { n: [0, 1, 0], v: [[-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz]] },
    { n: [0, -1, 0], v: [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]] },
    { n: [0, 0, 1], v: [[-hx, -hy, hz], [-hx, hy, hz], [hx, hy, hz], [-hx, -hy, hz], [hx, hy, hz], [hx, -hy, hz]] },
    { n: [0, 0, -1], v: [[hx, -hy, -hz], [hx, hy, -hz], [-hx, hy, -hz], [hx, -hy, -hz], [-hx, hy, -hz], [-hx, -hy, -hz]] },
  ];
  for (const face of faces) {
    for (const vert of face.v) {
      pos.push(vert[0] + x, vert[1] + y, vert[2] + z);
      nor.push(face.n[0], face.n[1], face.n[2]);
    }
  }
}

const ROUND = {
  sphere: new THREE.SphereGeometry(0.5, 10, 8).toNonIndexed(),
  cyl: new THREE.CylinderGeometry(0.5, 0.42, 1, 8).toNonIndexed(),
  cone: new THREE.ConeGeometry(0.5, 1, 8).toNonIndexed(),
};

function stamp(pos: number[], nor: number[], geo: THREE.BufferGeometry, x: number, y: number, z: number, sx: number, sy: number, sz: number): void {
  const matrix = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz));
  const normalMatrix = new THREE.Matrix3().getNormalMatrix(matrix);
  const point = geo.getAttribute('position');
  const normal = geo.getAttribute('normal');
  const vertex = new THREE.Vector3();
  for (let i = 0; i < point.count; i += 1) {
    vertex.fromBufferAttribute(point, i).applyMatrix4(matrix);
    pos.push(vertex.x, vertex.y, vertex.z);
    vertex.fromBufferAttribute(normal, i).applyMatrix3(normalMatrix).normalize();
    nor.push(vertex.x, vertex.y, vertex.z);
  }
}

function zombieGeo(kind: ZombieKind): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  if (kind === 'boss') {
    stamp(pos, nor, ROUND.sphere, 0, 1.35, 0, 1.55, 1.35, 1.25);
    stamp(pos, nor, ROUND.sphere, 0, 2.45, 0, 0.72, 0.62, 0.68);
    stamp(pos, nor, ROUND.cyl, -1.05, 1.35, 0, 0.36, 1.15, 0.36);
    stamp(pos, nor, ROUND.cyl, 1.05, 1.35, 0, 0.36, 1.15, 0.36);
    stamp(pos, nor, ROUND.cone, -0.32, 2.95, 0, 0.22, 0.7, 0.22);
    stamp(pos, nor, ROUND.cone, 0.32, 2.95, 0, 0.22, 0.7, 0.22);
  } else if (kind === 'brute') {
    stamp(pos, nor, ROUND.sphere, 0, 1.05, 0, 1.15, 1.05, 0.9);
    stamp(pos, nor, ROUND.sphere, 0, 1.85, 0, 0.48, 0.42, 0.46);
    stamp(pos, nor, ROUND.cyl, -0.72, 1.05, 0, 0.28, 0.85, 0.28);
    stamp(pos, nor, ROUND.cyl, 0.72, 1.05, 0, 0.28, 0.85, 0.28);
  } else if (kind === 'runner') {
    stamp(pos, nor, ROUND.sphere, 0, 0.95, 0, 0.42, 0.72, 0.36);
    stamp(pos, nor, ROUND.sphere, 0, 1.55, 0.06, 0.3, 0.28, 0.28);
    stamp(pos, nor, ROUND.cyl, -0.28, 0.55, 0, 0.1, 0.7, 0.1);
    stamp(pos, nor, ROUND.cyl, 0.28, 0.55, 0, 0.1, 0.7, 0.1);
  } else {
    stamp(pos, nor, ROUND.sphere, 0, 0.95, 0, 0.62, 0.78, 0.5);
    stamp(pos, nor, ROUND.sphere, 0, 1.58, 0.04, 0.38, 0.34, 0.36);
    stamp(pos, nor, ROUND.cyl, -0.28, 0.42, 0, 0.14, 0.62, 0.14);
    stamp(pos, nor, ROUND.cyl, 0.28, 0.42, 0, 0.14, 0.62, 0.14);
    stamp(pos, nor, ROUND.cyl, -0.42, 1.05, 0, 0.12, 0.55, 0.12);
    stamp(pos, nor, ROUND.cyl, 0.42, 1.05, 0, 0.12, 0.55, 0.12);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return ownGeo(geo);
}

export interface Battlefield {
  group: THREE.Group;
  zombies: Record<ZombieKind, THREE.InstancedMesh>;
  bars: THREE.InstancedMesh;
  backs: THREE.InstancedMesh;
  highlight: THREE.Mesh;
  highlightMat: THREE.MeshBasicMaterial;
}

export function buildBattlefield(map: MapDef): Battlefield {
  const group = new THREE.Group();
  const tiles = buildSnake(map.cols, map.rows);
  const width = map.cols * TD.TILE;
  const depth = map.rows * TD.TILE;
  const ground = new THREE.Mesh(
    ownGeo(new THREE.BoxGeometry(width + 4, 0.45, depth + 4)),
    lambert(map.ground),
  );
  ground.position.set(width / 2, -0.24, depth / 2);
  group.add(ground);
  const water = new THREE.Mesh(ownGeo(new THREE.BoxGeometry(width + 18, 0.35, 7)), lambert(0x3ec6ff));
  water.position.set(width / 2, -0.32, -3.2);
  group.add(water);
  const palms = [
    [-1.2, 1.2],
    [width + 1.2, 2.4],
    [-1.4, depth - 2],
    [width + 1.1, depth - 1.5],
    [width * 0.25, -1.1],
    [width * 0.72, depth + 1.2],
  ];
  for (const [x, z] of palms) {
    const palm = buildPalm();
    palm.position.set(x, 0, z);
    palm.rotation.y = x + z;
    group.add(palm);
  }

  const roadGeo = ownGeo(new THREE.BoxGeometry(TD.TILE * 0.94, 0.1, TD.TILE * 0.94));
  roadGeo.translate(0, 0.05, 0);
  const road = new THREE.InstancedMesh(roadGeo, lambert(map.road), tiles.length);
  road.frustumCulled = false;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < tiles.length; i += 1) {
    const tile = tiles[i]!;
    dummy.position.set((tile[0] + 0.5) * TD.TILE, 0, (tile[1] + 0.5) * TD.TILE);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    road.setMatrixAt(i, dummy.matrix);
  }
  road.instanceMatrix.needsUpdate = true;
  group.add(road);

  const start = tiles[0]!;
  const arch = new THREE.Group();
  const postMat = lambert(map.accent);
  const left = new THREE.Mesh(GEO.box, postMat);
  left.scale.set(0.18, 1.8, 0.18);
  left.position.set(-0.7, 0.9, 0);
  const right = left.clone();
  right.position.x = 0.7;
  const top = new THREE.Mesh(GEO.box, postMat);
  top.scale.set(1.6, 0.16, 0.18);
  top.position.y = 1.8;
  arch.add(left, right, top);
  arch.position.set((start[0] + 0.5) * TD.TILE, 0, (start[1] + 0.5) * TD.TILE);
  group.add(arch);

  const truck = buildTruck();
  const last = tiles[tiles.length - 1]!;
  const prev = tiles[tiles.length - 2] ?? last;
  truck.group.scale.setScalar(0.58);
  truck.group.position.set((last[0] + 0.5) * TD.TILE, 0, (last[1] + 0.5) * TD.TILE);
  truck.group.rotation.y = Math.atan2(last[0] - prev[0], last[1] - prev[1]);
  group.add(truck.group);

  const make = (kind: ZombieKind, color: number) => {
    const mesh = new THREE.InstancedMesh(
      zombieGeo(kind),
      new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }),
      TD.ZOMBIE_POOL,
    );
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(TD.ZOMBIE_POOL * 3), 3);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.userData.ownMat = true;
    group.add(mesh);
    return mesh;
  };
  const zombies = {
    walker: make('walker', 0x67b84a),
    runner: make('runner', 0xd86a32),
    brute: make('brute', 0x2f6a3c),
    boss: make('boss', 0x6b1d3a),
  };
  const barGeo = ownGeo(new THREE.BoxGeometry(1, 1, 1));
  const backs = new THREE.InstancedMesh(barGeo, new THREE.MeshBasicMaterial({ color: 0x140c0a }), TD.ZOMBIE_POOL);
  backs.count = 0;
  backs.frustumCulled = false;
  backs.userData.ownMat = true;
  group.add(backs);
  const bars = new THREE.InstancedMesh(barGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), TD.ZOMBIE_POOL);
  bars.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(TD.ZOMBIE_POOL * 3), 3);
  bars.count = 0;
  bars.frustumCulled = false;
  bars.userData.ownMat = true;
  group.add(bars);

  const highlightMat = new THREE.MeshBasicMaterial({
    color: 0x7dffa8,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  ownedMats.push(highlightMat);
  const highlight = new THREE.Mesh(ownGeo(new THREE.BoxGeometry(TD.TILE * 0.92, 0.08, TD.TILE * 0.92)), highlightMat);
  highlight.visible = false;
  highlight.userData.ownMat = true;
  group.add(highlight);
  return { group, zombies, bars, backs, highlight, highlightMat };
}

const sharedGeos = new Set<THREE.BufferGeometry>(Object.values(GEO));

export function isSharedGeo(geo: THREE.BufferGeometry): boolean {
  return sharedGeos.has(geo);
}

const dummy = new THREE.Object3D();
const tint = new THREE.Color();

export function syncZombies(
  view: Battlefield,
  zombies: readonly Zombie[],
  time: number,
): void {
  const counts: Record<ZombieKind, number> = { walker: 0, runner: 0, brute: 0, boss: 0 };
  let bars = 0;
  for (let i = 0; i < zombies.length; i += 1) {
    const zombie = zombies[i]!;
    if (!zombie.alive) continue;
    const mesh = view.zombies[zombie.kind];
    const index = counts[zombie.kind];
    const body = zombie.kind === 'boss' ? 1.35 : 1;
    dummy.position.set(zombie.x, Math.sin(time * 7 + i) * 0.05, zombie.z);
    dummy.rotation.set(0, zombie.facing, 0);
    dummy.scale.set(body, body, body);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
    tint.set(
      zombie.kind === 'boss'
        ? 0xff8a8a
        : zombie.kind === 'runner'
          ? 0xffc2a4
          : zombie.kind === 'brute'
            ? 0xb7e2a8
            : 0xe7ffc8,
    );
    mesh.setColorAt(index, tint);
    counts[zombie.kind] = index + 1;

    const height = zombie.kind === 'boss' ? 3.55 : zombie.kind === 'brute' ? 2.35 : zombie.kind === 'runner' ? 1.75 : 2.05;
    const wide = zombie.kind === 'boss' ? 1.85 : zombie.kind === 'brute' ? 1.05 : 0.92;
    const ratio = Math.max(0, zombie.hp / Math.max(1, zombie.maxHp));
    const fill = Math.max(0.08, wide * ratio);
    dummy.position.set(zombie.x, height, zombie.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(wide, 0.14, 0.12);
    dummy.updateMatrix();
    view.backs.setMatrixAt(bars, dummy.matrix);
    dummy.position.set(zombie.x - (wide - fill) / 2, height + 0.08, zombie.z);
    dummy.scale.set(fill, 0.18, 0.14);
    dummy.updateMatrix();
    view.bars.setMatrixAt(bars, dummy.matrix);
    tint.set(ratio > 0.4 ? 0xb6ff57 : 0xff5d4a);
    view.bars.setColorAt(bars, tint);
    bars += 1;
  }
  (Object.keys(counts) as ZombieKind[]).forEach((kind) => {
    const mesh = view.zombies[kind];
    mesh.count = counts[kind];
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });
  view.bars.count = bars;
  view.backs.count = bars;
  view.bars.instanceMatrix.needsUpdate = true;
  view.backs.instanceMatrix.needsUpdate = true;
  if (view.bars.instanceColor) view.bars.instanceColor.needsUpdate = true;
}

export interface BoltView {
  group: THREE.Group;
  flash(x: number, z: number, tx: number, tz: number, mutation: Mutation): void;
  update(dt: number): void;
  dispose(): void;
}

export function createBolts(): BoltView {
  const group = new THREE.Group();
  const mats = {
    normal: new THREE.MeshBasicMaterial({ color: 0xfff1a8 }),
    gold: new THREE.MeshBasicMaterial({ color: 0xffd76a }),
    galaxy: new THREE.MeshBasicMaterial({ color: 0x9ad7ff }),
  };
  ownedMats.push(mats.normal, mats.gold, mats.galaxy);
  const life = new Float32Array(32);
  const meshes = Array.from({ length: 32 }, () => {
    const mesh = new THREE.Mesh(GEO.box, mats.normal);
    mesh.visible = false;
    group.add(mesh);
    return mesh;
  });
  return {
    group,
    flash(x, z, tx, tz, mutation) {
      let slot = 0;
      for (let i = 0; i < life.length; i += 1) {
        if (life[i] <= 0) {
          slot = i;
          break;
        }
      }
      const mesh = meshes[slot]!;
      mesh.visible = true;
      mesh.material = mats[mutation];
      mesh.position.set((x + tx) / 2, 1.05, (z + tz) / 2);
      const dx = tx - x;
      const dz = tz - z;
      mesh.scale.set(0.08, 0.08, Math.max(0.2, Math.hypot(dx, dz)));
      mesh.rotation.y = Math.atan2(dx, dz);
      life[slot] = 0.08;
    },
    update(dt) {
      for (let i = 0; i < life.length; i += 1) {
        if (life[i]! <= 0) continue;
        life[i] = (life[i] ?? 0) - dt;
        meshes[i]!.visible = (life[i] ?? 0) > 0;
      }
    },
    dispose() {
      mats.normal.dispose();
      mats.gold.dispose();
      mats.galaxy.dispose();
    },
  };
}

export function buildPalm(): THREE.Group {
  const group = new THREE.Group();
  const trunk = lambert(0xc9844a);
  const leaf = lambert(0x2f9a45);
  let x = 0;
  for (let i = 0; i < 5; i += 1) {
    const piece = new THREE.Mesh(GEO.cyl, trunk);
    piece.scale.set(0.22 - i * 0.02, 0.55, 0.22 - i * 0.02);
    piece.position.set(x, 0.3 + i * 0.48, 0);
    piece.rotation.z = -0.18;
    group.add(piece);
    x += 0.12;
  }
  for (let i = 0; i < 6; i += 1) {
    const frond = new THREE.Mesh(GEO.cone, leaf);
    frond.scale.set(0.18, 1.15, 0.42);
    frond.position.set(x, 2.55, 0);
    frond.rotation.z = -1.05;
    frond.rotation.y = (i / 6) * Math.PI * 2;
    group.add(frond);
  }
  const nut = new THREE.Mesh(GEO.sphere, lambert(0x6b4a28));
  nut.scale.set(0.18, 0.18, 0.18);
  nut.position.set(x, 2.25, 0.1);
  group.add(nut);
  return group;
}

export function buildBeachBall(): THREE.Mesh {
  const geo = ownGeo(new THREE.SphereGeometry(0.55, 16, 12));
  const position = geo.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  const palette = [0xff4d4d, 0xfff15a, 0x4dabff, 0xffffff];
  for (let i = 0; i < position.count; i += 1) {
    const stripe = Math.floor(((Math.atan2(position.getX(i), position.getZ(i)) / Math.PI + 1) * 2) % 4);
    const color = palette[stripe] ?? 0xffffff;
    colors[i * 3] = ((color >> 16) & 255) / 255;
    colors[i * 3 + 1] = ((color >> 8) & 255) / 255;
    colors[i * 3 + 2] = (color & 255) / 255;
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  ownedMats.push(material);
  const mesh = new THREE.Mesh(geo, material);
  mesh.userData.ownMat = true;
  return mesh;
}

export function buildArmory(): THREE.Group {
  const group = new THREE.Group();
  group.userData.kind = 'armory';
  const body = new THREE.Mesh(GEO.cyl, lambert(0x2f6fd6));
  body.scale.set(1.15, 1.7, 1.15);
  body.position.y = 0.9;
  const dome = new THREE.Mesh(GEO.sphere, lambert(0xffe14a));
  dome.scale.set(0.72, 0.5, 0.72);
  dome.position.y = 1.9;
  const coin = new THREE.Mesh(GEO.cyl, goldMat);
  coin.scale.set(0.38, 0.08, 0.38);
  coin.position.set(0, 1.35, 0.7);
  group.add(body, dome, coin);
  return group;
}

export function buildAircraft(kind: 'helicopter' | 'plane', level: number, mutation: Mutation): THREE.Group {
  const group = new THREE.Group();
  const paint = mutation === 'gold' ? goldMat : mutation === 'galaxy' ? galaxyMat : lambert(kind === 'plane' ? 0x2a4fbf : 0xf27a2a);
  const trim = mutation === 'gold' ? goldDark : lambert(kind === 'plane' ? 0xf4f7ff : 0x1d2430);
  const glass = lambert(0xb9e7ff);
  if (kind === 'plane') {
    const body = new THREE.Mesh(GEO.cyl, paint);
    body.scale.set(0.42, 1.7, 0.42);
    body.rotation.x = Math.PI / 2;
    body.position.set(0, 1.3, 0);
    const nose = new THREE.Mesh(GEO.cone, paint);
    nose.scale.set(0.42, 0.7, 0.42);
    nose.rotation.x = -Math.PI / 2;
    nose.position.set(0, 1.3, 1.15);
    const wing = new THREE.Mesh(GEO.box, trim);
    wing.scale.set(2.4 + level * 0.15, 0.08, 0.45);
    wing.position.set(0, 1.35, 0.1);
    const tail = new THREE.Mesh(GEO.box, trim);
    tail.scale.set(0.08, 0.45, 0.35);
    tail.position.set(0, 1.6, -0.85);
    const prop = new THREE.Group();
    prop.name = 'rotor';
    const bladeA = new THREE.Mesh(GEO.box, lambert(0x222831));
    bladeA.scale.set(1.3, 0.06, 0.12);
    const bladeB = bladeA.clone();
    bladeB.rotation.z = Math.PI / 2;
    prop.add(bladeA, bladeB);
    prop.position.set(0, 1.3, 1.45);
    group.add(body, nose, wing, tail, prop);
  } else {
    const body = new THREE.Mesh(GEO.sphere, paint);
    body.scale.set(1.15, 0.62, 0.78);
    body.position.y = 1.25;
    const cabin = new THREE.Mesh(GEO.sphere, glass);
    cabin.scale.set(0.48, 0.4, 0.48);
    cabin.position.set(0, 1.4, 0.42);
    const tail = new THREE.Mesh(GEO.cyl, trim);
    tail.scale.set(0.12, 1.15, 0.12);
    tail.rotation.x = Math.PI / 2;
    tail.position.set(0, 1.35, -0.85);
    const skidL = new THREE.Mesh(GEO.cyl, trim);
    skidL.scale.set(0.06, 1.1, 0.06);
    skidL.rotation.x = Math.PI / 2;
    skidL.position.set(-0.4, 0.55, 0);
    const skidR = skidL.clone();
    skidR.position.x = 0.4;
    const rotor = new THREE.Group();
    rotor.name = 'rotor';
    const blade = new THREE.Mesh(GEO.box, lambert(0x242a33));
    blade.scale.set(2.3 + level * 0.12, 0.05, 0.14);
    const blade2 = blade.clone();
    blade2.rotation.y = Math.PI / 2;
    rotor.add(blade, blade2);
    rotor.position.y = 1.75;
    group.add(body, cabin, tail, skidL, skidR, rotor);
  }
  if (level >= 2) {
    const pod = new THREE.Mesh(GEO.sphere, trim);
    pod.scale.set(0.22, 0.22, 0.4);
    pod.position.set(0.7, 1.05, 0.2);
    const pod2 = pod.clone();
    pod2.position.x = -0.7;
    group.add(pod, pod2);
  }
  if (level >= 3) {
    const ring = new THREE.Mesh(GEO.torus, mutation === 'galaxy' ? galaxyMat : goldMat);
    ring.scale.set(0.7, 0.7, 0.7);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.35;
    group.add(ring);
  }
  group.scale.setScalar((kind === 'plane' ? 1.15 : 1) * upgradeScale(level));
  return group;
}

export function buildHeldWeapon(id: string): THREE.Group {
  const group = new THREE.Group();
  group.name = 'held';
  const steel = lambert(0xd5dde8);
  const dark = lambert(0x241c22);
  const red = lambert(0xff2a2a);
  if (id === 'bat') {
    const grip = new THREE.Mesh(GEO.cyl, lambert(0x8a5a32));
    grip.scale.set(0.08, 0.7, 0.08);
    grip.position.set(0.35, 1.05, 0.25);
    grip.rotation.x = 0.6;
    const head = new THREE.Mesh(GEO.cyl, dark);
    head.scale.set(0.16, 0.55, 0.16);
    head.position.set(0.35, 1.35, 0.62);
    head.rotation.x = 0.6;
    group.add(grip, head);
    for (let i = 0; i < 4; i += 1) {
      const spike = new THREE.Mesh(GEO.cone, steel);
      spike.scale.set(0.06, 0.16, 0.06);
      spike.position.set(0.35 + (i - 1.5) * 0.05, 1.4, 0.55 + i * 0.04);
      group.add(spike);
    }
    return group;
  }
  if (id === 'pistol') {
    const body = new THREE.Mesh(GEO.box, dark);
    body.scale.set(0.12, 0.16, 0.42);
    body.position.set(0.4, 1.15, 0.35);
    const grip = new THREE.Mesh(GEO.box, lambert(0x6b4a32));
    grip.scale.set(0.1, 0.22, 0.1);
    grip.position.set(0.4, 1.0, 0.22);
    group.add(body, grip);
    return group;
  }
  if (id === 'laser') {
    const body = new THREE.Mesh(GEO.box, red);
    body.scale.set(0.22, 0.2, 0.72);
    body.position.set(0.42, 1.18, 0.4);
    const grip = new THREE.Mesh(GEO.box, dark);
    grip.scale.set(0.12, 0.28, 0.14);
    grip.position.set(0.42, 0.98, 0.22);
    const tip = new THREE.Mesh(GEO.box, lambert(0xfff1f1));
    tip.scale.set(0.08, 0.08, 0.12);
    tip.position.set(0.42, 1.18, 0.8);
    group.add(body, grip, tip);
    return group;
  }
  if (id === 'shotgun') {
    const barrel = new THREE.Mesh(GEO.cyl, dark);
    barrel.scale.set(0.08, 0.95, 0.08);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0.38, 1.2, 0.45);
    const barrel2 = barrel.clone();
    barrel2.position.x = 0.5;
    const stock = new THREE.Mesh(GEO.box, lambert(0x8a5a32));
    stock.scale.set(0.12, 0.12, 0.4);
    stock.position.set(0.44, 1.12, 0.05);
    group.add(barrel, barrel2, stock);
    return group;
  }
  if (id === 'minigun') {
    const body = new THREE.Mesh(GEO.cyl, dark);
    body.scale.set(0.22, 0.7, 0.22);
    body.rotation.x = Math.PI / 2;
    body.position.set(0.42, 1.15, 0.45);
    const grip = new THREE.Mesh(GEO.box, lambert(0x355f3b));
    grip.scale.set(0.12, 0.2, 0.12);
    grip.position.set(0.42, 0.98, 0.25);
    group.add(body, grip);
    return group;
  }
  if (id === 'blackhole') {
    const rod = new THREE.Mesh(GEO.cyl, dark);
    rod.scale.set(0.06, 0.7, 0.06);
    rod.position.set(0.4, 1.1, 0.2);
    const hole = new THREE.Mesh(GEO.sphere, lambert(0x120814));
    hole.scale.set(0.28, 0.28, 0.28);
    hole.position.set(0.4, 1.35, 0.45);
    const rim = new THREE.Mesh(GEO.torus, lambert(0x7a4cff));
    rim.scale.set(0.34, 0.34, 0.34);
    rim.position.copy(hole.position);
    group.add(rod, hole, rim);
    return group;
  }
  const blade = new THREE.Mesh(GEO.box, steel);
  blade.scale.set(0.12, 0.08, 1.35);
  blade.position.set(0.48, 1.15, 0.55);
  const grip = new THREE.Mesh(GEO.box, lambert(0x8a5a32));
  grip.scale.set(0.1, 0.1, 0.28);
  grip.position.set(0.48, 1.05, 0.05);
  group.add(blade, grip);
  return group;
}

export function buildTree(): THREE.Group {
  const group = new THREE.Group();
  const trunk = new THREE.Mesh(GEO.cyl, lambert(0x6b4a32));
  trunk.scale.set(0.28, 1.1, 0.28);
  trunk.position.y = 0.55;
  const top = new THREE.Mesh(GEO.cone, lambert(0x2f7d32));
  top.scale.set(1.1, 1.8, 1.1);
  top.position.y = 1.8;
  group.add(trunk, top);
  return group;
}

export function kindOf(object: THREE.Object3D | null): string | null {
  let current = object;
  while (current) {
    if (typeof current.userData.kind === 'string') return current.userData.kind;
    current = current.parent;
  }
  return null;
}
