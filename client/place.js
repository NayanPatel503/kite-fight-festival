import * as THREE from 'three';
import { toWorld } from './space.js';

const FLOOR = -1.4; // roof level: people stand here and hold their strings at 0
const FAR = 500;
const SUN = new THREE.Vector3(0.55, 0.5, -0.35).normalize();

// The city is a real photo of Jodhpur, bent round the front half of the view.
function makePhoto() {
  const group = new THREE.Group();
  const fade = document.createElement('canvas');
  fade.width = 4;
  fade.height = 256;
  const c = fade.getContext('2d');
  const haze = c.createLinearGradient(0, 0, 0, 256);
  haze.addColorStop(0, '#000');
  haze.addColorStop(0.09, '#fff');
  c.fillStyle = haze;
  c.fillRect(0, 0, 4, 256);
  const alphaMap = new THREE.CanvasTexture(fade);
  const loader = new THREE.TextureLoader();
  const top = FAR * 0.035;
  const tall = (FAR * Math.PI * 1492) / 6144;
  for (const [i, side] of ['left', 'right'].entries()) {
    const geometry = new THREE.PlaneGeometry(1, 1, 32, 1);
    const { position, uv } = geometry.attributes;
    for (let v = 0; v < position.count; v++) {
      const turn = ((uv.getX(v) + i) / 2 - 0.5) * Math.PI;
      position.setXYZ(v, Math.sin(turn) * FAR, top - (1 - uv.getY(v)) * tall, -Math.cos(turn) * FAR);
    }
    const map = loader.load(`/photos/jodhpur-${side}.webp`);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map, alphaMap, transparent: true, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide }));
    mesh.frustumCulled = false;
    mesh.renderOrder = -1;
    group.add(mesh);
  }
  return group;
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
        return noise(p) * 0.48 + noise(p * 2.1) * 0.26 + noise(p * 4.3) * 0.14 + noise(p * 8.7) * 0.08 + noise(p * 17.0) * 0.04;
      }
      void main() {
        vec3 d = normalize(dir);
        float h = max(d.y, 0.0);
        vec3 c = mix(vec3(0.80, 0.83, 0.83), vec3(0.60, 0.75, 0.88), smoothstep(0.0, 0.22, h));
        c = mix(c, vec3(0.27, 0.50, 0.78), smoothstep(0.12, 0.8, h));
        float s = max(dot(d, sun), 0.0);
        c += vec3(1.0, 0.88, 0.66) * (pow(s, 6.0) * 0.20 + pow(s, 60.0) * 0.35);
        vec2 at = d.xz / (h + 0.22);
        float wisps = smoothstep(0.50, 0.86, cloud(vec2(at.x * 0.9, at.y * 1.9) + vec2(time * 0.008, 0.0)));
        c = mix(c, vec3(1.0, 0.98, 0.95), wisps * 0.62 * smoothstep(0.03, 0.22, h));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), material);
  sky.renderOrder = -2;
  return sky;
}

// Weathered lime plaster: stains running down, patches and fine grain.
function plaster(random) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const c = canvas.getContext('2d');
  c.fillStyle = '#f4f4f4';
  c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 260; i++) {
    c.fillStyle = `rgba(${random() < 0.6 ? '70,62,56' : '255,255,255'},${0.02 + random() * 0.05})`;
    c.beginPath();
    c.ellipse(random() * 512, random() * 512, 8 + random() * 60, 6 + random() * 40, random() * 3, 0, Math.PI * 2);
    c.fill();
  }
  for (let i = 0; i < 70; i++) {
    const [x, long] = [random() * 512, 60 + random() * 260];
    const run = c.createLinearGradient(0, 0, 0, long);
    run.addColorStop(0, `rgba(52,46,42,${0.1 + random() * 0.22})`);
    run.addColorStop(1, 'rgba(52,46,42,0)');
    c.fillStyle = run;
    c.fillRect(x, 0, 2 + random() * 12, long);
  }
  for (let i = 0; i < 9000; i++) {
    c.fillStyle = `rgba(${random() < 0.5 ? '0,0,0' : '255,255,255'},0.06)`;
    c.fillRect(random() * 512, random() * 512, 2, 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// Same rooftops on every screen and every visit.
function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const HOUSES = ['#7fa6d6', '#e9e2d2', '#6d97cf', '#d9b48a', '#93b7dd', '#f0ece2', '#5f8cc8', '#c9a27c'];

// One house top for each place in the row, each a little different.
function addHouse(group, x, i, random, wallMap) {
  const colour = new THREE.Color(HOUSES[i % HOUSES.length]);
  const wall = new THREE.MeshLambertMaterial({ map: wallMap, color: colour });
  const trim = new THREE.MeshLambertMaterial({ map: wallMap, color: colour.clone().lerp(new THREE.Color('#ffffff'), 0.55) });
  const floor = new THREE.MeshLambertMaterial({ map: wallMap, color: '#c4b5a2' });
  const dark = new THREE.MeshLambertMaterial({ color: '#2a2f38' });
  const shutter = new THREE.MeshLambertMaterial({ color: ['#2f6f6a', '#7a4a2c', '#2c4f86'][i % 3] });
  const box = (material, bx, by, bz, w, h, d) => {
    const geometry = new THREE.BoxGeometry(w, h, d);
    // Keep the plaster the same scale on every face.
    const { position, normal, uv } = geometry.attributes;
    for (let v = 0; v < uv.count; v++) {
      const side = Math.abs(normal.getX(v)) > 0.5 ? position.getZ(v) : position.getX(v);
      const up = Math.abs(normal.getY(v)) > 0.5 ? position.getZ(v) : position.getY(v);
      uv.setXY(v, (side + x + bx) / 5, (up + by) / 5);
    }
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x + bx, by, bz);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const [wide, deep, middle] = [5.2 + random() * 0.8, 5.6, 0.6];
  const [front, back] = [middle - deep / 2, middle + deep / 2];
  box(wall, 0, FLOOR - 15, middle, wide, 30, deep);
  box(floor, 0, FLOOR + 0.02, middle, wide - 0.3, 0.06, deep - 0.3);
  // Low walls with a pale cap, open towards the player's side.
  for (const [bx, bz, w, d] of [[0, front, wide, 0.2], [-wide / 2, middle, 0.2, deep], [wide / 2, middle, 0.2, deep]]) {
    box(wall, bx, FLOOR + 0.28, bz, w, 0.56, d);
    box(trim, bx, FLOOR + 0.6, bz, w + 0.1, 0.09, d + 0.12);
  }
  box(trim, 0, FLOOR - 0.14, back + 0.06, wide + 0.24, 0.26, 0.3);
  // The wall facing the player: windows with stone surrounds and shutters.
  for (const bx of [-1.45, 0, 1.45]) {
    const open = random() < 0.5;
    box(trim, bx, FLOOR - 1.75, back + 0.03, 1.02, 1.62, 0.12);
    box(dark, bx, FLOOR - 1.75, back + 0.07, 0.76, 1.36, 0.1);
    for (const s of [-1, 1]) box(shutter, bx + s * (open ? 0.6 : 0.19), FLOOR - 1.75, back + 0.13, 0.36, 1.32, 0.05);
    box(trim, bx, FLOOR - 0.84, back + 0.24, 1.2, 0.08, 0.5);
  }
  if (i % 3 === 1) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.95, 18), new THREE.MeshStandardMaterial({ color: '#23262c', roughness: 0.55 }));
    tank.position.set(x + wide / 2 - 0.7, FLOOR + 0.5, 1.9);
    tank.castShadow = true;
    group.add(tank);
  }
  if (i % 4 === 2) {
    box(wall, -wide / 2 + 0.85, FLOOR + 0.95, 1.7, 1.5, 1.9, 1.6);
    box(trim, -wide / 2 + 0.85, FLOOR + 1.95, 1.7, 1.75, 0.12, 1.85);
    box(shutter, -wide / 2 + 0.85, FLOOR + 0.78, 2.53, 0.7, 1.45, 0.06);
  }
  if (i % 4 === 3) {
    for (const px of [-1.7, 1.2]) box(dark, px, FLOOR + 0.95, 2.2, 0.06, 1.9, 0.06);
    box(trim, -0.25, FLOOR + 1.8, 2.2, 2.9, 0.02, 0.02);
    ['#c8402f', '#f1e8d6', '#e0a32a'].forEach((shade, n) => {
      box(new THREE.MeshLambertMaterial({ color: shade }), -1.2 + n * 0.92, FLOOR + 1.38, 2.2, 0.74, 0.82, 0.03);
    });
  }
}

// Tiny far-off kites that only fill the festival sky.
function makeFarKites(random) {
  const shape = new THREE.PlaneGeometry(2.4, 2.4);
  shape.rotateZ(Math.PI / 4);
  const count = 34;
  const mesh = new THREE.InstancedMesh(shape, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, opacity: 0.55, fog: false, toneMapped: false }), count);
  const colour = new THREE.Color();
  const spots = Array.from({ length: count }, (_, i) => {
    mesh.setColorAt(i, colour.set(['#9c4a4a', '#4f5f8a', '#a8803f', '#5a7f78'][i % 4]));
    const turn = (random() - 0.5) * Math.PI * 0.95;
    return { turn, y: 40 + random() * 130, phase: random() * 9 };
  });
  mesh.frustumCulled = false;
  const dummy = new THREE.Object3D();
  return {
    mesh,
    move(time) {
      spots.forEach((s, i) => {
        const turn = s.turn + Math.sin(time * 0.11 + s.phase) * 0.02;
        dummy.position.set(Math.sin(turn) * 420, s.y + Math.sin(time * 0.3 + s.phase * 2) * 4, -Math.cos(turn) * 420);
        dummy.rotation.set(0, -turn, Math.sin(time * 0.8 + s.phase) * 0.6);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

export function buildPlace(scene) {
  const random = seeded(2026);
  const sky = makeSky();
  const photo = makePhoto();
  const farKites = makeFarKites(random);
  const distance = new THREE.Group(); // moves with the eye, so it always looks far away
  distance.add(sky, photo, farKites.mesh);

  const houses = new THREE.Group();
  const wallMap = plaster(random);
  for (let roof = 26, i = 0; roof <= 76; roof += 2, i++) addHouse(houses, toWorld(roof * 60, 0).x, i, random, wallMap);
  scene.fog = new THREE.Fog('#b9c6cc', 35, 260);

  scene.add(distance, houses, new THREE.HemisphereLight('#d5e6fb', '#b59a7c', 2.3));
  const sun = new THREE.DirectionalLight('#ffe2b4', 2.7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 12, bottom: -12, near: 1, far: 80 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  return {
    sun,
    update(time, camera) {
      distance.position.copy(camera.position);
      sky.material.uniforms.time.value = time;
      farKites.move(time);
      sun.target.position.set(camera.position.x, FLOOR, 0);
      sun.position.copy(sun.target.position).addScaledVector(SUN, 40);
    },
  };
}
