import * as THREE from 'three';
import { PLOT } from '../shared/dome.js';
import { HOUSES, RIDGE, STREET, seeded } from '../shared/town.js';
import { townPictures } from './paint.js';
import { makeOnlookers } from './people.js';

const random = seeded(11);

function shapes() {
  const box = new THREE.BoxGeometry(1, 1, 1);
  const walls = box.clone();
  walls.setIndex([...box.index.array].filter((_, i) => i < 12 || i >= 24)); // no top or bottom
  // A roof with two slopes, one unit each way, with its gable ends.
  const slope = new THREE.BufferGeometry();
  const [l, r, f, b] = [-0.54, 0.54, 0.53, -0.53];
  slope.setAttribute('position', new THREE.Float32BufferAttribute([l, -0.08, f, 0, 1, f, 0, 1, b, l, -0.08, b, r, -0.08, b, 0, 1, b, 0, 1, f, r, -0.08, f], 3));
  slope.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 1, 0], 2));
  slope.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7].flatMap((v, i, all) => (i % 3 ? [] : [all[i], all[i + 2], all[i + 1]])));
  slope.computeVertexNormals();
  const gable = new THREE.BufferGeometry();
  gable.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0.5, 0.5, 0, 0.5, 0, 0.98, 0.5, 0.5, 0, -0.5, -0.5, 0, -0.5, 0, 0.98, -0.5], 3));
  gable.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0.3, 0, 0.15, 0.1, 0, 0, 0.3, 0, 0.15, 0.1], 2));
  gable.computeVertexNormals();
  const tank = new THREE.LatheGeometry([[0, 0], [0.5, 0], [0.5, 0.2], [0.47, 0.23], [0.5, 0.26], [0.5, 0.5], [0.47, 0.53], [0.5, 0.56], [0.5, 0.78], [0.24, 0.92], [0.2, 1], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y)), 18);
  const leaf = new THREE.IcosahedronGeometry(0.5, 4);
  const pos = leaf.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const bump = 0.84 + 0.13 * Math.sin(x * 17 + y * 9) * Math.sin(z * 19 + 2) + 0.1 * Math.sin(y * 41 + z * 23) * Math.sin(x * 37);
    pos.setXYZ(i, x * bump, y * bump, z * bump);
  }
  leaf.computeVertexNormals();
  return {
    box, walls, slope, gable, tank, leaf,
    floor: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    pot: new THREE.CylinderGeometry(0.5, 0.34, 1, 10),
    pole: new THREE.CylinderGeometry(0.5, 0.5, 1, 6),
    dish: new THREE.SphereGeometry(0.5, 14, 6, 0, Math.PI * 2, 0, 1).rotateX(1),
    cloth: new THREE.PlaneGeometry(1, 1, 1, 1),
    dome: new THREE.LatheGeometry([[0.5, 0], [0.54, 0.16], [0.5, 0.36], [0.36, 0.56], [0.14, 0.7], [0.05, 0.76], [0.04, 0.9], [0, 0.98]].map(([x, y]) => new THREE.Vector2(x, y)), 20),
    minaret: new THREE.LatheGeometry([[0.5, 0], [0.44, 0.3], [0.6, 0.31], [0.6, 0.33], [0.4, 0.34], [0.36, 0.6], [0.52, 0.61], [0.52, 0.63], [0.32, 0.64], [0.3, 0.86], [0.42, 0.87], [0.3, 0.9], [0.16, 0.96], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y)), 14),
    shikhara: new THREE.LatheGeometry([[0.5, 0], [0.5, 0.2], [0.44, 0.45], [0.32, 0.68], [0.18, 0.84], [0.22, 0.87], [0.1, 0.92], [0.02, 1]].map(([x, y]) => new THREE.Vector2(x, y)), 8),
  };
}

export function makeTown() {
  const group = new THREE.Group();
  const pictures = townPictures();
  const shape = shapes();
  const stuff = (options) => new THREE.MeshLambertMaterial(options);
  const plain = stuff({});
  const both = stuff({ side: THREE.DoubleSide });
  // At night some of the windows have a light on, different ones in every house.
  const lit = [pictures.plaster, pictures.brick].map((map) => {
    const material = stuff({ map, emissive: '#ffffff', emissiveMap: pictures.lamps, emissiveIntensity: 0 });
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vHouse;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHouse = instanceMatrix[3].xz;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vHouse;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          vec2 pane = floor(vEmissiveMapUv * vec2(2.0, 3.0));
          totalEmissiveRadiance *= step(0.45, fract(sin(dot(floor(vHouse) + pane * 3.7, vec2(12.99, 78.23))) * 437.58));`);
    };
    return material;
  });
  const LOOKS = {
    plaster: ['walls', lit[0]], brick: ['walls', lit[1]],
    floor: ['floor', stuff({ map: pictures.floor })], slope: ['slope', stuff({ map: pictures.tiles, side: THREE.DoubleSide })], gable: ['gable', stuff({ map: pictures.plaster })],
    jali: ['walls', stuff({ map: pictures.jali, alphaTest: 0.5, side: THREE.DoubleSide })], speaker: ['box', stuff({ map: pictures.speaker })],
    box: ['box', plain], tank: ['tank', plain], pot: ['pot', plain], pole: ['pole', plain], leaf: ['leaf', plain], dish: ['dish', both], cloth: ['cloth', both],
    dome: ['dome', plain], minaret: ['minaret', plain], shikhara: ['shikhara', plain],
  };
  const lists = Object.fromEntries(Object.keys(LOOKS).map((key) => [key, []]));
  const spot = new THREE.Object3D();
  const put = (kind, [x, y, z], [w, h, d], colour = '#ffffff', turn = 0, tilt = 0) => {
    spot.position.set(x, y, z);
    spot.rotation.set(tilt, turn, 0, 'YXZ');
    spot.scale.set(w, h, d);
    spot.updateMatrix();
    lists[kind].push([spot.matrix.clone(), colour]);
  };

  const plants = (x, y, z, count) => {
    for (let k = 0; k < count; k++) {
      const [px, size] = [x + k * 0.55, random(0.5, 0.8)];
      put('pot', [px, y + 0.18, z], [0.38, 0.36, 0.38], '#b5643c');
      put('leaf', [px, y + 0.36 + size * 0.4, z], [size, size * 1.2, size], ['#4f8a3a', '#6b9a3f', '#3d7440'][k % 3], random(0, 6));
    }
  };
  const washing = (x, y, z, long) => {
    for (const end of [0, long]) put('pole', [x + end, y + 0.95, z], [0.06, 1.9, 0.06], '#8d8d88');
    put('box', [x + long / 2, y + 1.85, z], [long, 0.015, 0.015], '#dddddd');
    for (let at = 0.4; at < long - 0.4;) {
      const w = random(0.5, 1);
      const h = random(0.7, 1.2);
      put('cloth', [x + at + w / 2, y + 1.84 - h / 2, z], [w, h, 1], ['#e0523f', '#f0b429', '#2f8fae', '#f5f0e4', '#7d4fa0', '#3f9b62', '#e58fb0'][Math.floor(random(0, 7))], 0, random(-0.12, 0.12));
      at += w + random(0.08, 0.3);
    }
  };

  for (const h of HOUSES) {
    const { x, z, wide, deep, top, paint, mine } = h;
    put(h.brick ? 'brick' : 'plaster', [x, top - 7, z], [wide, 14, deep], h.brick ? '#ffffff' : paint);
    if (h.tiled) {
      put('slope', [x, top, z], [wide, RIDGE, deep]);
      put('gable', [x, top, z], [wide, RIDGE, deep], h.brick ? '#e8dccb' : paint);
      put('box', [x, top + RIDGE + 0.03, z], [0.34, 0.16, deep * 1.07], '#6b3524');
      continue;
    }
    put('floor', [x, top, z], [wide, 1, deep]);
    const wall = 0.85;
    for (const side of [-1, 1]) {
      const kind = h.jali ? 'jali' : 'box';
      const thick = h.jali ? 0.06 : 0.16;
      put(kind, [x + side * (wide / 2 - 0.1), top + wall / 2, z], [thick, wall, deep], paint);
      put(kind, [x, top + wall / 2, z + side * (deep / 2 - 0.1)], [wide, wall, thick], paint);
      put('box', [x + side * (wide / 2 - 0.1), top + wall + 0.04, z], [0.26, 0.09, deep + 0.1], '#efe9dc');
      put('box', [x, top + wall + 0.04, z + side * (deep / 2 - 0.1)], [wide + 0.1, 0.09, 0.26], '#efe9dc');
    }
    if (mine) {
      plants(-4, top, -4.6, 3);
      plants(3, top, -4.7, 2);
      continue;
    }
    const side = random() < 0.5 ? -1 : 1;
    const far = Math.hypot(x, z) > 95;
    if (random() < 0.62) { // the room over the stairs, with a tank on it
      const [rx, rz] = [x + side * (wide / 2 - 1.6), z - deep / 2 + 1.7];
      put('box', [rx, top + 1.15, rz], [2.5, 2.3, 2.6], paint);
      put('box', [rx, top + 2.36, rz], [2.9, 0.14, 3], '#efe9dc');
      put('box', [rx, top + 0.95, rz + 1.31], [0.95, 1.9, 0.05], '#2a5f86');
      if (random() < 0.7) put('tank', [rx, top + 2.42, rz], [1.5, 1.5, 1.5], '#2b2d33');
    } else if (random() < 0.7) {
      put('box', [x + side * (wide / 2 - 1.3), top + 0.3, z - deep / 2 + 1.4], [1.5, 0.6, 1.5], '#a8583c');
      put('tank', [x + side * (wide / 2 - 1.3), top + 0.6, z - deep / 2 + 1.4], [1.4, 1.5, 1.4], random() < 0.75 ? '#2b2d33' : '#e9e9e2');
    }
    if (far) continue;
    if (random() < 0.45) plants(x - side * (wide / 2 - 0.9) - 0.5, top, z - deep / 2 + 0.7, 2 + Math.floor(random(0, 3)));
    if (random() < 0.3) washing(x - 2.2, top, z + random(-1, 2.5), random(3.4, 4.6));
    if (random() < 0.26) for (let k = 0; k < 2; k++) put('speaker', [x - side * (wide / 2 - 1.2), top + 0.65 + k * 1.3, z - 1.5], [0.85, 1.3, 0.8], '#ffffff', random(-0.4, 0.4));
    if (random() < 0.3) put('dish', [x - side * (wide / 2 - 0.5), top + 1.3, z + deep / 2 - 1], [1, 1, 1], '#d5d5d0', random(2.4, 3.8), -0.5);
    if (random() < 0.5) {
      const [ax, az] = [x + random(-3, 3), z + random(-4, 3)];
      put('pole', [ax, top + 1.7, az], [0.04, 3.4, 0.04], '#8a8a86');
      for (let k = 0; k < 4; k++) put('box', [ax, top + 3.3 - k * 0.2, az], [1.1 - k * 0.16, 0.025, 0.025], '#9a9a95');
    }
  }

  // Trees in the lanes, and what stands above the roofs far away.
  for (let k = 0; k < 26; k++) {
    const [tx, tz] = [(Math.floor(random(-9, 9)) + 0.5) * PLOT.x, -random(20, 135)];
    for (let n = 0; n < 5; n++) put('leaf', [tx + random(-1.6, 1.6), random(-5, -1.8), tz + random(-1.6, 1.6)], [random(2.4, 4), random(2, 3.4), random(2.4, 4)], ['#4d7a3b', '#5e8b45', '#3f6a39'][n % 3], random(0, 6));
  }
  for (const [x, z] of [[-62, -150], [-50, -150], [84, -160], [96, -160]]) put('minaret', [x, -8, z], [6, 30, 6], '#d9b48f');
  for (const [x, z, s] of [[-56, -152, 13], [-26, -98, 7], [90, -164, 13], [36, -74, 6]]) put('dome', [x, -4, z], [s, s, s], '#e9e2d2');
  for (const [x, z, s] of [[24, -150, 24], [-104, -120, 20], [60, -118, 15]]) put('shikhara', [x, -6, z], [s * 0.5, s, s * 0.5], '#d8a679');

  const street = new THREE.Mesh(new THREE.PlaneGeometry(420, 420).rotateX(-Math.PI / 2), stuff({ color: '#5d554c' }));
  street.position.y = STREET;
  group.add(street);
  const colour = new THREE.Color();
  for (const [kind, list] of Object.entries(lists)) {
    const [geometry, material] = [shape[LOOKS[kind][0]], LOOKS[kind][1]];
    const mesh = new THREE.InstancedMesh(geometry, material, list.length);
    list.forEach(([matrix, tint], i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, colour.set(tint));
    });
    mesh.castShadow = kind !== 'floor';
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  group.add(makeOnlookers());
  return { group, light(on) { for (const material of lit) material.emissiveIntensity = on ? 1.5 : 0; } };
}
