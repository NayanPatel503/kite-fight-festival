import * as THREE from 'three';
import { HOUSES, seeded } from '../shared/town.js';

// Everyone on the roofs, put together from rounded parts. Feet are at 0, and they face -z.
const LIMB = new THREE.CapsuleGeometry(0.5, 1, 4, 10); // 2 long, 1 wide
const BALL = new THREE.SphereGeometry(0.5, 16, 12);
const KURTA = new THREE.LatheGeometry([[0.2, 0], [0.19, 0.12], [0.165, 0.36], [0.175, 0.55], [0.165, 0.66], [0.1, 0.74], [0.06, 0.76]].map(([x, y]) => new THREE.Vector2(x, y)), 14);
const SPOT = new THREE.CircleGeometry(0.5, 20).rotateX(-Math.PI / 2);
const SKINS = ['#b57a50', '#9c6440', '#c68d62', '#845233'];
const TROUSERS = ['#2b3350', '#e8e2d4', '#4a3b30', '#3d4a3a'];
const SHIRTS = ['#e0523f', '#f0b429', '#2f8fae', '#f5f0e4', '#7d4fa0', '#3f9b62', '#e58fb0', '#1f5b8f'];
const HAIR = '#1a1210';

const at = new THREE.Object3D();
const [up, way] = [new THREE.Vector3(0, 1, 0), new THREE.Vector3()];
// A limb from one point to another.
const limb = (from, to, wide) => {
  way.set(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  at.position.set((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2);
  at.quaternion.setFromUnitVectors(up, way.clone().normalize());
  at.scale.set(wide, (way.length() + wide) / 2, wide);
  at.updateMatrix();
  return at.matrix.clone();
};
const lump = (x, y, z, w, h, d) => {
  at.position.set(x, y, z);
  at.quaternion.identity();
  at.scale.set(w, h, d);
  at.updateMatrix();
  return at.matrix.clone();
};
// [shape, which colour, where]. The hands are apart from the arms, so both move together.
const BODY = [
  [KURTA, 'shirt', lump(0, 0.78, 0, 1, 1, 0.72)],
  [BALL, 'skin', lump(0, 1.68, -0.01, 0.2, 0.26, 0.225)],
  [BALL, 'hair', lump(0, 1.735, 0.022, 0.222, 0.21, 0.235)],
  [BALL, 'skin', lump(0, 1.665, -0.12, 0.035, 0.05, 0.05)],
  [LIMB, 'skin', limb([0, 1.48, 0.01], [0, 1.6, 0], 0.095)],
  ...[-1, 1].flatMap((s) => [
    [LIMB, 'trousers', limb([s * 0.09, 0.84, 0], [s * 0.115, 0.46, -0.03], 0.155)],
    [LIMB, 'trousers', limb([s * 0.115, 0.46, -0.03], [s * 0.12, 0.1, 0.03], 0.115)],
    [LIMB, 'hair', limb([s * 0.12, 0.045, 0.05], [s * 0.135, 0.04, -0.12], 0.085)],
    [BALL, 'skin', lump(s * 0.108, 1.67, 0.005, 0.035, 0.065, 0.045)],
  ]),
];
const SHOULDER = (s) => [s * 0.175, 1.42, 0];
const armParts = (s, hand) => {
  const elbow = [s * 0.27, (1.42 + hand[1]) / 2 - 0.13, hand[2] * 0.42];
  return [
    ['shirt', limb(SHOULDER(s), elbow, 0.105)],
    ['skin', limb(elbow, hand, 0.075)],
    ['skin', limb(hand, [hand[0], hand[1] + 0.07, hand[2] - 0.03], 0.085)],
  ];
};

const matte = (color) => new THREE.MeshLambertMaterial({ color });
const shared = new Map();
const material = (color) => shared.get(color) ?? shared.set(color, matte(color)).get(color);

// Another flyer, working their string.
export function makePerson(shirt, number) {
  const group = new THREE.Group();
  const colours = { shirt, skin: SKINS[number % SKINS.length], trousers: TROUSERS[number % TROUSERS.length], hair: HAIR };
  const mine = matte(shirt);
  const add = (geometry, colour, matrix) => {
    const mesh = new THREE.Mesh(geometry, colour === 'shirt' ? mine : material(colours[colour]));
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(matrix);
    group.add(mesh);
    return mesh;
  };
  for (const part of BODY) add(...part);
  add(SPOT, 'hair', lump(0.1, 0.012, 0.05, 0.75, 1, 0.6)).material = SHADE;
  const arms = [-1, 1].map((s) => armParts(s, [s * 0.05, 1.4, -0.36]).map(([colour, matrix]) => add(LIMB, colour, matrix)));
  group.rotation.order = 'YXZ';
  return {
    group,
    // Pulling hard they lean back and draw the string hand over hand. `swing` goes from -1 to 1.
    pull(taut, swing) {
      group.rotation.x = taut * 0.16;
      arms.forEach((arm, i) => {
        const beat = taut * swing * (i ? -1 : 1);
        armParts(i ? 1 : -1, [(i ? 1 : -1) * 0.05, 1.42 + (i ? 0.06 : 0) + beat * 0.2, -0.34 - beat * 0.06]).forEach(([, matrix], k) => arm[k].matrix.copy(matrix));
      });
    },
    // Running after a kite: the arms pump.
    run(beat) {
      group.rotation.x = -0.15;
      arms.forEach((arm, i) => {
        const s = i ? 1 : -1;
        armParts(s, [s * 0.2, 1.15, -0.2 + Math.sin(beat) * s * 0.2]).forEach(([, matrix], k) => arm[k].matrix.copy(matrix));
      });
      group.position.y += Math.abs(Math.sin(beat)) * 0.1;
    },
    dispose: () => mine.dispose(),
  };
}
const SHADE = new THREE.MeshBasicMaterial({ color: '#1b1c2a', transparent: true, opacity: 0.35, depthWrite: false });

// Families watching from the other roofs. They do not move, so all of them are drawn together.
export function makeOnlookers() {
  const random = seeded(23);
  const groups = new Map(); // shape -> what to draw
  const place = new THREE.Object3D();
  place.rotation.order = 'YXZ';
  for (const h of HOUSES) {
    const far = Math.hypot(h.x, h.z);
    if (h.mine || h.seat || h.tiled || far > 75 || h.z > 6 || random() > 0.62) continue;
    for (let n = 1 + Math.floor(random(0, 3)); n > 0; n--) {
      const child = random() < 0.3;
      place.position.set(h.x + random(-3, 3), h.top, h.z + random(-3.4, 3.4));
      place.rotation.set(0.05, random(-3, 3), 0);
      place.scale.setScalar(child ? random(0.6, 0.75) : random(0.93, 1.04));
      place.updateMatrix();
      const pick = (list) => list[Math.floor(random(0, list.length))];
      const colours = { shirt: pick(SHIRTS), skin: pick(SKINS), trousers: pick(TROUSERS), hair: HAIR };
      const hands = random() < 0.35 ? [[-0.05, 1.45, -0.34], [0.05, 1.3, -0.36]] : random() < 0.5 ? [[-0.24, 0.84, -0.06], [0.2, 1.95, -0.12]] : [[-0.25, 0.84, -0.05], [0.25, 0.86, -0.05]];
      const parts = [...BODY, ...hands.flatMap((hand, i) => armParts(i ? 1 : -1, hand).map(([colour, matrix]) => [LIMB, colour, matrix]))];
      for (const [shape, colour, matrix] of parts) {
        if (!groups.has(shape)) groups.set(shape, []);
        groups.get(shape).push([place.matrix.clone().multiply(matrix), colours[colour]]);
      }
    }
  }
  const all = new THREE.Group();
  const colour = new THREE.Color();
  for (const [shape, list] of groups) {
    const mesh = new THREE.InstancedMesh(shape, new THREE.MeshLambertMaterial(), list.length);
    list.forEach(([matrix, tint], i) => { mesh.setMatrixAt(i, matrix); mesh.setColorAt(i, colour.set(tint)); });
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    all.add(mesh);
  }
  return all;
}
