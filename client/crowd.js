import * as THREE from 'three';
import { STREET } from '../shared/town.js';
import { DESIGNS, paintKite } from './designs.js';

// Everybody else's kites: a sky full of them, each on its own string. They only make the festival; nobody can fight them.
const COUNT = 48;
const [COLUMNS, ROWS, CELL] = [6, 4, 128];
const BITS = 7; // straight pieces in each string
const STRINGS = ['#ff8f7a', '#ffe08a', '#a5f0c0', '#ffb3dd', '#c9d8ff', '#ffffff'];

function atlas() {
  const canvas = Object.assign(document.createElement('canvas'), { width: COLUMNS * CELL, height: ROWS * CELL });
  const c = canvas.getContext('2d');
  DESIGNS.forEach((_, i) => {
    c.save();
    c.translate((i % COLUMNS) * CELL, (ROWS - 1 - Math.floor(i / COLUMNS)) * CELL);
    c.scale(CELL / 256, CELL / 256);
    c.beginPath();
    c.rect(0, 0, 256, 256);
    c.clip();
    paintKite(c, i);
    c.restore();
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function makeCrowd() {
  const group = new THREE.Group();
  // A kite bent along its spine, with a little fin.
  const paper = new THREE.BufferGeometry();
  paper.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 0, -1.05, 0, -0.3, 0, -1, 0, 1.05, 0, -0.3, -0.26, -1.36, 0, 0.26, -1.36, 0], 3));
  paper.setAttribute('uv', new THREE.Float32BufferAttribute([0.5, 1, 0, 0.5, 0.5, 0, 1, 0.5, 0.45, 0.4, 0.55, 0.4], 2));
  paper.setIndex([0, 1, 2, 0, 2, 3, 2, 4, 5]);
  paper.computeVertexNormals();
  const cells = new Float32Array(COUNT * 2);
  const material = new THREE.MeshLambertMaterial({ map: atlas(), side: THREE.DoubleSide, emissive: '#ffffff', emissiveIntensity: 0.16 });
  material.emissiveMap = material.map;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 cell;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = vEmissiveMapUv = (uv + cell) / vec2(${COLUMNS}.0, ${ROWS}.0);`);
  };
  const kites = new THREE.InstancedMesh(paper, material, COUNT);
  kites.frustumCulled = false;

  const points = new Float32Array(COUNT * BITS * 2 * 3);
  const colours = new Float32Array(points.length);
  const lines = new THREE.BufferGeometry();
  lines.setAttribute('position', new THREE.BufferAttribute(points, 3));
  const colour = new THREE.Color();
  const random = (lo, hi) => lo + Math.random() * (hi - lo);
  const flock = Array.from({ length: COUNT }, (_, i) => {
    cells.set([i % COLUMNS, Math.floor(i / COLUMNS) % ROWS], i * 2);
    colour.set(STRINGS[i % STRINGS.length]);
    for (let v = 0; v < BITS * 2; v++) colours.set([colour.r, colour.g, colour.b], (i * BITS * 2 + v) * 3);
    const turn = random(-2.1, 2.1);
    const far = random(70, 230);
    const home = random(0.35, 0.8) * far;
    return { turn, el: random(0.1, 0.85) ** 1.2 + 0.06, far, size: random(1.1, 2.1), phase: random(0, 99), speed: random(0.25, 0.7), swing: random(0.02, 0.09),
      from: [Math.sin(turn + random(-0.5, 0.5)) * home, STREET + 13.5, -Math.cos(turn) * home] };
  });
  paper.setAttribute('cell', new THREE.InstancedBufferAttribute(cells, 2));
  lines.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  const strings = new THREE.LineSegments(lines, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.13, depthWrite: false, toneMapped: false }));
  strings.frustumCulled = false;
  group.add(kites, strings);

  const spot = new THREE.Object3D();
  return {
    group,
    move(time) {
      flock.forEach((k, i) => {
        const beat = time * k.speed + k.phase;
        const turn = k.turn + Math.sin(beat) * k.swing + Math.sin(beat * 2.7) * k.swing * 0.3;
        const el = k.el + Math.sin(beat * 1.3 + 1) * k.swing * 0.7;
        const [x, y, z] = [Math.sin(turn) * Math.cos(el) * k.far, Math.sin(el) * k.far, -Math.cos(turn) * Math.cos(el) * k.far];
        spot.position.set(x, y, z);
        spot.lookAt(k.from[0], k.from[1], k.from[2]);
        spot.rotateZ(-Math.cos(beat) * 1.1 - Math.cos(beat * 2.7) * 0.4);
        spot.scale.setScalar(k.size);
        spot.updateMatrix();
        kites.setMatrixAt(i, spot.matrix);
        let at = i * BITS * 6;
        for (let b = 0; b < BITS; b++) for (const t of [b / BITS, (b + 1) / BITS]) {
          points[at++] = k.from[0] + (x - k.from[0]) * t;
          points[at++] = k.from[1] + (y - k.from[1]) * t - t * (1 - t) * k.far * 0.16;
          points[at++] = k.from[2] + (z - k.from[2]) * t;
        }
      });
      kites.instanceMatrix.needsUpdate = true;
      lines.attributes.position.needsUpdate = true;
    },
  };
}
