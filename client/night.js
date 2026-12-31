import * as THREE from 'three';
import { HOUSES, seeded } from '../shared/town.js';

// What is lit on Uttarayan night: paper lanterns, strings of bulbs along the roofs, and fireworks far away.
function makeLanterns() {
  const count = 130;
  const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 0.7, 2, 8), new THREE.MeshBasicMaterial({ toneMapped: false, fog: false }), count);
  const colour = new THREE.Color();
  const spots = Array.from({ length: count }, (_, i) => {
    mesh.setColorAt(i, colour.set(['#ffb347', '#ff8a3c', '#ffd98a'][i % 3]));
    return { turn: (Math.random() - 0.5) * 5, y: Math.random() * 170, far: 120 + Math.random() * 260, phase: Math.random() * 9 };
  });
  mesh.frustumCulled = false;
  const dummy = new THREE.Object3D();
  return {
    mesh,
    move(time) {
      spots.forEach((s, i) => {
        const turn = s.turn + Math.sin(time * 0.11 + s.phase) * 0.03;
        dummy.position.set(Math.sin(turn) * s.far, 6 + ((s.y + time * 1.4) % 170), -Math.cos(turn) * s.far);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

const glowing = (map, size, props) => new THREE.PointsMaterial({ map, size, transparent: true, depthWrite: false, toneMapped: false, fog: false, blending: THREE.AdditiveBlending, ...props });

// Bulbs hang in loops along the wall of a roof, on the side that faces me.
function makeBulbs(glow) {
  const random = seeded(41);
  const points = [];
  for (const h of HOUSES) {
    if (h.mine || h.tiled || h.z > 6 || Math.hypot(h.x, h.z) > 110 || random() > 0.55) continue;
    const loops = 3;
    for (let k = 0; k <= loops * 6; k++) {
      const t = k / (loops * 6);
      points.push(h.x + (t - 0.5) * h.wide, h.top + 0.75 - Math.abs(Math.sin(t * loops * Math.PI)) * 0.4, h.z + h.deep / 2 + 0.12);
    }
  }
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  const bulbs = new THREE.Points(geometry, glowing(glow, 0.85, { color: '#ffd27a' }));
  bulbs.frustumCulled = false;
  return bulbs;
}

// A lamp on many of the roofs, with its light in the air around it.
function makeLamps(glow) {
  const random = seeded(59);
  const points = HOUSES.filter((h) => !h.mine && h.z < -6 && random() < 0.5).flatMap((h) => [h.x + random(-3, 3), h.top + (h.tiled ? 2.6 : 1.9), h.z + random(-3, 3)]);
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  const group = new THREE.Group();
  for (const [size, opacity] of [[11, 0.32], [1.6, 1]]) {
    const lamps = new THREE.Points(geometry, glowing(glow, size, { color: '#ffb052', opacity }));
    lamps.frustumCulled = false;
    group.add(lamps);
  }
  return group;
}

function makeFireworks(glow) {
  const [BURSTS, SPARKS, SECONDS] = [3, 70, 2.2];
  const positions = new Float32Array(BURSTS * SPARKS * 3);
  const colours = new Float32Array(positions.length);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  const points = new THREE.Points(geometry, glowing(glow, 2.6, { vertexColors: true }));
  points.frustumCulled = false;
  const ways = Array.from({ length: SPARKS }, () => new THREE.Vector3().randomDirection().multiplyScalar(0.75 + Math.random() * 0.25));
  const bursts = Array.from({ length: BURSTS }, (_, i) => ({ from: i * 2.3, at: new THREE.Vector3(), colour: new THREE.Color() }));
  return {
    points,
    move(time) {
      bursts.forEach((b, n) => {
        if (time - b.from > SECONDS || !b.size) {
          if (time < b.from) return;
          const turn = (Math.random() - 0.5) * 2.4;
          b.at.set(Math.sin(turn) * 230, 25 + Math.random() * 45, -Math.cos(turn) * 230);
          b.colour.set(['#ffd98a', '#ff8f7a', '#a5f0c0', '#c9d8ff'][Math.floor(Math.random() * 4)]);
          b.size = 12 + Math.random() * 12;
          b.from = time + 1 + Math.random() * 5;
        }
        const age = Math.max(0, time - b.from) / SECONDS;
        const light = age ? (1 - age) ** 1.5 : 0;
        const wide = b.size * (1 - (1 - age) ** 3);
        ways.forEach((way, i) => {
          const at = (n * SPARKS + i) * 3;
          positions.set([b.at.x + way.x * wide, b.at.y + way.y * wide - age * age * 9, b.at.z + way.z * wide], at);
          colours.set([b.colour.r * light, b.colour.g * light, b.colour.b * light], at);
        });
      });
      geometry.attributes.position.needsUpdate = geometry.attributes.color.needsUpdate = true;
    },
  };
}

export function makeNight(glow) {
  const group = new THREE.Group();
  const [lanterns, fireworks] = [makeLanterns(), makeFireworks(glow)];
  group.add(lanterns.mesh, makeBulbs(glow), makeLamps(glow), fireworks.points);
  return {
    group,
    move(time) {
      lanterns.move(time);
      fireworks.move(time);
    },
  };
}
