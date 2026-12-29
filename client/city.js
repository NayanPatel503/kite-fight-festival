import * as THREE from 'three';
import { ROOFS } from '../shared/flight.js';
import { ROOF_TOP, toWorld } from './space.js';

const ROOF_WIDTH = 6;
const CITY_WIDTH = ROOFS * ROOF_WIDTH;
const HAZE = '#d98a6a';
const SUN = new THREE.Vector3(0.35, 0.16, -1).normalize();
const WALLS = ['#d9a066', '#c97b5a', '#e0c08a', '#7fa3a8', '#c98a94', '#b8b09a', '#9a7fa8', '#d0785a'];

// Same city on every screen and every visit.
function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeSky() {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { time: { value: 0 }, sun: { value: SUN } },
    vertexShader: `
      varying vec3 dir;
      void main() {
        dir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float time;
      uniform vec3 sun;
      varying vec3 dir;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      float cloud(vec2 p) {
        return noise(p) * 0.5 + noise(p * 2.1) * 0.27 + noise(p * 4.3) * 0.15 + noise(p * 8.7) * 0.08;
      }
      void main() {
        vec3 d = normalize(dir);
        float h = max(d.y, 0.0);
        vec3 low = vec3(1.0, 0.60, 0.34), mid = vec3(0.86, 0.42, 0.46), high = vec3(0.20, 0.22, 0.47);
        vec3 c = mix(low, mid, smoothstep(0.0, 0.22, h));
        c = mix(c, high, smoothstep(0.15, 0.75, h));
        float s = max(dot(d, sun), 0.0);
        c += vec3(1.0, 0.62, 0.28) * (pow(s, 10.0) * 0.32 + pow(s, 90.0) * 0.45);
        vec2 at = d.xz / (h + 0.16);
        float k = smoothstep(0.46, 0.80, cloud(at * 1.3 + vec2(time * 0.012, 0.0)));
        vec3 lit = mix(vec3(0.72, 0.42, 0.52), vec3(1.0, 0.80, 0.58), pow(s, 3.0) * 0.8 + 0.2);
        c = mix(c, lit, k * 0.75 * smoothstep(0.02, 0.2, h));
        c = mix(c, vec3(1.0, 0.95, 0.78), smoothstep(0.9986, 0.9990, s));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), material);
  sky.renderOrder = -1;
  return sky;
}

// Windows are worked out in the shader, so one box shape serves the whole city.
function wallMaterial() {
  const material = new THREE.MeshLambertMaterial();
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 wallAt;\nvarying vec3 wallFacing;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        wallAt = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
        wallFacing = normal;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 wallAt;\nvarying vec3 wallFacing;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (abs(wallFacing.y) < 0.5) {
          vec2 p = vec2(abs(wallFacing.x) > 0.5 ? wallAt.z : wallAt.x, wallAt.y) / vec2(2.4, 3.0);
          vec2 f = fract(p);
          vec2 id = floor(p);
          float near = 1.0 - smoothstep(90.0, 260.0, distance(wallAt, cameraPosition));
          float pane = step(0.28, f.x) * step(f.x, 0.72) * step(0.30, f.y) * step(f.y, 0.78);
          float ledge = step(0.94, f.y);
          float pick = fract(sin(dot(id, vec2(12.9898, 78.233)) + floor(wallAt.z * 0.02)) * 43758.5453);
          float lit = step(0.66, pick);
          diffuseColor.rgb *= 1.0 - near * (pane * 0.72 + ledge * 0.25);
          totalEmissiveRadiance += vec3(1.0, 0.62, 0.24) * pane * lit * mix(0.25, 1.1, near);
        }`);
  };
  return material;
}

// Collects boxes (or other shapes) and turns them into one fast instanced mesh.
function batch(geometry, material) {
  const items = [];
  const dummy = new THREE.Object3D();
  return {
    add(x, y, z, sx, sy, sz, colour, turn = 0) {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, turn, 0);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      items.push([dummy.matrix.clone(), new THREE.Color(colour)]);
    },
    build({ cast = false, receive = false } = {}) {
      const mesh = new THREE.InstancedMesh(geometry, material, items.length);
      items.forEach(([matrix, colour], i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, colour);
      });
      mesh.castShadow = cast;
      mesh.receiveShadow = receive;
      mesh.frustumCulled = false;
      return mesh;
    },
  };
}

function addPlayerRoofs(random, { walls, plain, tanks, bulbs, cloths }) {
  for (let roof = 0; roof < ROOFS; roof++) {
    const { x } = toWorld(roof * 60, 0);
    const wall = WALLS[Math.floor(random() * WALLS.length)];
    walls.add(x, ROOF_TOP / 2, 3, ROOF_WIDTH, ROOF_TOP, 14, wall);
    plain.add(x, ROOF_TOP + 0.03, 3, ROOF_WIDTH, 0.06, 14, '#b98f78');
    plain.add(x, ROOF_TOP + 0.35, -3.9, ROOF_WIDTH, 0.7, 0.22, wall); // front wall
    plain.add(x, ROOF_TOP + 0.74, -3.9, ROOF_WIDTH, 0.1, 0.36, '#ead2b0');
    plain.add(x + ROOF_WIDTH / 2, ROOF_TOP + 0.25, 3, 0.18, 0.5, 14, wall); // between neighbours
    for (let i = 0; i < 5; i++) {
      const t = i / 5;
      const sag = Math.sin(t * Math.PI) * 0.35;
      bulbs.add(x - 3 + t * 6, ROOF_TOP + 1.55 - sag, -3.9, 1, 1, 1, ['#ffd27a', '#ff8a7a', '#8ae0ff'][(roof + i) % 3]);
    }
    plain.add(x - 3, ROOF_TOP + 0.8, -3.9, 0.07, 1.6, 0.07, '#5a4038');
    // Players stand on even roofs, so the view-blocking tanks go on odd ones.
    if (roof % 4 === 1) tanks.add(x + 1.7, ROOF_TOP + 0.95, -2.6, 0.75, 1.7, 0.75, '#20222c');
    if (roof % 5 === 1) {
      for (let i = 0; i < 3; i++) {
        cloths.add(x - 1.6 + i * 1.1, ROOF_TOP + 1.25, -2.9, 0.85, 1.0, 0.03, ['#e8524a', '#f2e6c8', '#3a9fb0', '#e9b13c'][(roof + i) % 4]);
      }
      plain.add(x - 0.5, ROOF_TOP + 1.77, -2.9, 4, 0.03, 0.03, '#e8dcc8');
    }
  }
}

function addCity(random, { walls, plain, tanks, domes }) {
  for (let z = -17; z > -330; z -= 9 + Math.abs(z) * 0.016) {
    const step = 8 + Math.abs(z) * 0.02;
    for (let x = -260; x < CITY_WIDTH + 260; x += step) {
      if (random() < 0.07) continue;
      const far = Math.abs(z);
      const tall = far > 70 && random() < 0.12 ? 6 + random() * 12 : 0;
      const height = 4 + random() * 7 + tall;
      const wide = step * (0.78 + random() * 0.2);
      const deep = 6.5 + random() * 2 + far * 0.012;
      const [bx, bz] = [x + random() * 2, z + random() * 2];
      const wall = WALLS[Math.floor(random() * WALLS.length)];
      walls.add(bx, height / 2, bz, wide, height, deep, wall);
      if (far > 170) continue;
      plain.add(bx, height + 0.3, bz + deep / 2 - 0.1, wide, 0.6, 0.2, wall);
      if (random() < 0.45) plain.add(bx - wide * 0.22, height + 1.1, bz, 2.3, 2.2, 2.3, wall); // stair room
      if (random() < 0.4) tanks.add(bx + wide * 0.25, height + 0.9, bz, 0.8, 1.6, 0.8, random() < 0.6 ? '#20222c' : '#d8d4c4');
      if (random() < 0.12) plain.add(bx, height + 2.5, bz - 1, 0.08, 5, 0.08, '#4a3a3a');
    }
  }
  for (let i = 0; i < 9; i++) {
    const [x, z, size] = [-60 + i * 88 + random() * 30, -95 - random() * 110, 4 + random() * 3];
    walls.add(x, 7, z, size * 2.2, 14, size * 2.2, '#ead2b0');
    domes.add(x, 14, z, size, size * 1.25, size, '#f0dcc0');
    plain.add(x, 14 + size * 1.25 + 1.2, z, 0.25, 3, 0.25, '#e9b13c');
  }
}

// Small, far-off kites that only fill the festival sky. They sit well behind the players' kites.
function makeFarKites(random) {
  const shape = new THREE.PlaneGeometry(2.6, 2.6);
  shape.rotateZ(Math.PI / 4);
  const count = 60;
  const mesh = new THREE.InstancedMesh(shape, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), count);
  const spots = [];
  const colour = new THREE.Color();
  for (let i = 0; i < count; i++) {
    spots.push({ x: random() * (CITY_WIDTH + 300) - 150, y: 40 + random() * 90, z: -200 - random() * 60, phase: random() * 9 });
    mesh.setColorAt(i, colour.set(['#8d3b52', '#5c4a86', '#a8553f', '#3f6b80'][i % 4]));
  }
  mesh.frustumCulled = false;
  const dummy = new THREE.Object3D();
  const move = (time) => {
    spots.forEach((s, i) => {
      dummy.position.set(s.x + Math.sin(time * 0.3 + s.phase) * 5, s.y + Math.sin(time * 0.47 + s.phase * 2) * 3, s.z);
      dummy.rotation.set(0, 0, Math.sin(time * 0.8 + s.phase) * 0.4);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  return { mesh, move };
}

export function buildCity(scene) {
  const random = seeded(2026);
  scene.fog = new THREE.Fog(HAZE, 60, 400);

  const sky = makeSky();
  scene.add(sky);
  scene.add(new THREE.HemisphereLight('#c9b6e8', '#a8634a', 2.1));
  const sun = new THREE.DirectionalLight('#ffb878', 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 16, bottom: -16, near: 1, far: 90 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);

  const box = new THREE.BoxGeometry(1, 1, 1);
  const lambert = () => new THREE.MeshLambertMaterial();
  const parts = {
    walls: batch(box, wallMaterial()),
    plain: batch(box, lambert()),
    cloths: batch(box, lambert()),
    tanks: batch(new THREE.CylinderGeometry(1, 1.06, 1, 14), new THREE.MeshStandardMaterial({ roughness: 0.5 })),
    domes: batch(new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), lambert()),
    bulbs: batch(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false })),
  };
  addPlayerRoofs(random, parts);
  addCity(random, parts);
  scene.add(
    parts.walls.build({ receive: true }),
    parts.plain.build({ cast: true, receive: true }),
    parts.cloths.build({ cast: true }),
    parts.tanks.build({ cast: true }),
    parts.domes.build(),
    parts.bulbs.build(),
  );

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2400, 1200), new THREE.MeshLambertMaterial({ color: '#5a4048' }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(CITY_WIDTH / 2, 0, -300);
  scene.add(ground);

  const farKites = makeFarKites(random);
  scene.add(farKites.mesh);

  return {
    sun,
    update(time, camera) {
      sky.position.copy(camera.position);
      sky.material.uniforms.time.value = time;
      farKites.move(time);
      // Shadows only follow the roofs around the player.
      sun.target.position.set(camera.position.x, ROOF_TOP, 0);
      sun.position.copy(sun.target.position).addScaledVector(SUN, 45);
      sun.position.y += 14;
    },
  };
}
