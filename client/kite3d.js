import * as THREE from 'three';
import { DESIGNS, paintKite } from './designs.js';

export const colourOf = (kite) => DESIGNS[kite.design].colour;

const papers = new Map(); // painted once per design
function paper(kite) {
  if (papers.has(kite.design)) return papers.get(kite.design);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  paintKite(canvas.getContext('2d'), kite.design);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  papers.set(kite.design, texture);
  return texture;
}

// A diamond-shaped sheet, so the paper can bend across its whole face.
function diamond() {
  const n = 14;
  const [positions, uvs, index] = [[], [], []];
  for (let j = 0; j <= n; j++) {
    for (let i = 0; i <= n; i++) {
      const [u, v] = [(i / n) * 2 - 1, (j / n) * 2 - 1];
      const [x, y] = [(u - v) / 2, (u + v) / 2];
      positions.push(x, y, 0);
      uvs.push(x / 2 + 0.5, y / 2 + 0.5);
      if (i < n && j < n) {
        const k = j * (n + 1) + i;
        index.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

const DIAMOND = diamond();
const RIBBON = new THREE.PlaneGeometry(0.07, 0.9, 1, 12).translate(0, -1.55, 0);
// The small paper fin at the foot of a patang.
const FIN = new THREE.BufferGeometry();
FIN.setAttribute('position', new THREE.Float32BufferAttribute([0, -0.82, 0.01, 0.3, -1.22, 0.01, -0.3, -1.22, 0.01], 3));
FIN.computeVertexNormals();
const BODY = new THREE.CapsuleGeometry(0.27, 0.55, 4, 10);
const HEAD = new THREE.SphereGeometry(0.19, 14, 10);
const LIMB = new THREE.CapsuleGeometry(0.075, 0.5, 3, 8);
const SKIN = new THREE.MeshLambertMaterial({ color: '#c98d62', emissive: '#5a3420', emissiveIntensity: 0.35 });
const HAIR = new THREE.MeshLambertMaterial({ color: '#1c1418' });

function flutter(material, bend) {
  const time = { value: 0 };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.time = time;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float time;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${bend}`);
  };
  return time;
}

export function text(words, colour = '#fff5e6', box) {
  const canvas = document.createElement('canvas');
  const c = canvas.getContext('2d');
  const font = '700 44px system-ui, sans-serif';
  c.font = font;
  canvas.width = Math.ceil(c.measureText(words).width) + 24;
  canvas.height = 64;
  c.font = font;
  if (box) {
    c.fillStyle = box;
    c.beginPath();
    c.roundRect(0, 0, canvas.width, 64, 20);
    c.fill();
  }
  c.lineWidth = 9;
  c.lineJoin = 'round';
  c.strokeStyle = '#12202e';
  c.fillStyle = colour;
  c.strokeText(words, 12, 47);
  c.fillText(words, 12, 47);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, fog: false, toneMapped: false, sizeAttenuation: false }));
  sprite.scale.set((canvas.width / 64) * 0.062, 0.062, 1);
  return sprite;
}

const TIP = new THREE.BufferGeometry();
TIP.setAttribute('position', new THREE.Float32BufferAttribute([0, 1.62, 0.02, -0.24, 1.14, 0.02, 0.24, 1.14, 0.02], 3));
const YELLOW = new THREE.MeshBasicMaterial({ color: '#ffe14d', side: THREE.DoubleSide, fog: false, toneMapped: false });

export function makeKite(kite, isMe) {
  const group = new THREE.Group();
  const map = paper(kite);
  const sheet = new THREE.MeshStandardMaterial({
    map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.3, roughness: 0.45, metalness: 0.05, side: THREE.DoubleSide, transparent: true,
  });
  const sheetTime = flutter(sheet, `
    transformed.z -= 0.34 * position.x * position.x;
    transformed.z += 0.05 * sin(time * 13.0 + position.y * 7.0) * abs(position.x);
    transformed.z += 0.03 * sin(time * 21.0 + position.x * 9.0) * max(0.0, -position.y);`);
  const ribbon = new THREE.MeshStandardMaterial({ color: colourOf(kite), emissive: colourOf(kite), emissiveIntensity: 0.3, side: THREE.DoubleSide, transparent: true });
  const ribbonTime = flutter(ribbon, `
    float down = max(0.0, -1.1 - position.y) * step(abs(position.x), 0.1);
    transformed.x += 0.16 * down * sin(time * 7.0 - down * 5.0);
    transformed.z += 0.16 * down * cos(time * 5.0 - down * 4.0);`);
  const face = new THREE.Group();
  face.add(new THREE.Mesh(DIAMOND, sheet), new THREE.Mesh(RIBBON, ribbon), new THREE.Mesh(FIN, ribbon));
  if (isMe) face.add(new THREE.Mesh(TIP, YELLOW)); // shows its flyer where a tug will take it
  face.scale.x = 1.12; // a patang is a little wider than it is tall
  group.add(face);
  return {
    group,
    face,
    update(time, alpha) {
      sheetTime.value = ribbonTime.value = time + kite.roof;
      sheet.opacity = ribbon.opacity = alpha;
    },
    dispose() { sheet.dispose(); ribbon.dispose(); },
  };
}

const SEGMENTS = 28;
const along = new THREE.Vector3();
const toCamera = new THREE.Vector3();
const across = new THREE.Vector3();
const point = new THREE.Vector3();

// A thin strip that always faces the camera and keeps the same thickness on screen.
export function makeString(colour) {
  const positions = new Float32Array((SEGMENTS + 1) * 6);
  const index = [];
  for (let i = 0; i < SEGMENTS; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(index);
  const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).lerp(new THREE.Color('#ffffff'), 0.6), side: THREE.DoubleSide, fog: false, toneMapped: false });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return {
    mesh,
    update(from, to, sag, camera) {
      along.subVectors(to, from).normalize();
      for (let i = 0; i <= SEGMENTS; i++) {
        const t = i / SEGMENTS;
        point.lerpVectors(from, to, t);
        point.y -= sag * 4 * t * (1 - t);
        toCamera.subVectors(camera.position, point);
        const half = Math.max(0.0012, toCamera.length() * 0.0012);
        across.crossVectors(along, toCamera).normalize().multiplyScalar(half);
        positions.set([point.x - across.x, point.y - across.y, point.z - across.z, point.x + across.x, point.y + across.y, point.z + across.z], i * 6);
      }
      geometry.attributes.position.needsUpdate = true;
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}

export function makePerson(colour) {
  const group = new THREE.Group();
  const shirt = new THREE.MeshLambertMaterial({ color: colour });
  const add = (geometry, material, x, y, z, rx = 0, rz = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, 0, rz);
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };
  add(LIMB, HAIR, -0.13, 0.33, 0);
  add(LIMB, HAIR, 0.13, 0.33, 0);
  add(BODY, shirt, 0, 1.02, 0);
  add(HEAD, SKIN, 0, 1.68, 0);
  add(HEAD, HAIR, 0, 1.74, 0.05).scale.set(1.06, 0.9, 1);
  add(LIMB, SKIN, -0.2, 1.3, -0.26, -1.2, -0.35);
  add(LIMB, SKIN, 0.2, 1.3, -0.26, -1.2, 0.35);
  return { group, dispose: () => shirt.dispose() };
}

// The player's own hands with a charkhi, the reel used in Indian kite flying.
export function makeHands(colour) {
  const group = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: '#8a5228', roughness: 0.6 });
  const thread = new THREE.MeshStandardMaterial({ color: new THREE.Color(colour).lerp(new THREE.Color('#ffffff'), 0.25), roughness: 0.8 });
  const sleeve = new THREE.MeshLambertMaterial({ color: '#f3ead8' });
  const reel = new THREE.Group();
  const roll = (radius, length, material, x) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 24), material);
    mesh.rotation.z = Math.PI / 2;
    mesh.position.x = x;
    reel.add(mesh);
  };
  roll(0.085, 0.24, thread, 0);
  roll(0.13, 0.018, wood, -0.13);
  roll(0.13, 0.018, wood, 0.13);
  roll(0.018, 0.62, wood, 0);
  for (const x of [-0.141, 0.141]) {
    for (let i = 0; i < 6; i++) {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), thread);
      dot.position.set(x, Math.cos((i * Math.PI) / 3) * 0.095, Math.sin((i * Math.PI) / 3) * 0.095);
      reel.add(dot);
    }
  }
  reel.position.y = -0.1;
  group.add(reel);
  const finger = new THREE.CapsuleGeometry(0.0155, 0.05, 4, 8);
  for (const side of [-1, 1]) {
    const hand = new THREE.Group();
    const palm = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.05, 6, 12), SKIN);
    palm.rotation.z = Math.PI / 2;
    palm.scale.set(1, 1, 0.75);
    palm.position.set(0, -0.012, 0.042);
    hand.add(palm);
    // Four fingers curl over the handle, and the thumb rests along it.
    for (let i = 0; i < 4; i++) {
      const upper = new THREE.Mesh(finger, SKIN);
      upper.position.set((i - 1.5) * 0.03, 0.026, 0.016);
      upper.rotation.x = -1.15;
      const lower = new THREE.Mesh(finger, SKIN);
      lower.position.set((i - 1.5) * 0.03, 0.008, -0.026);
      lower.rotation.x = 0.35;
      hand.add(upper, lower);
    }
    const thumb = new THREE.Mesh(finger, SKIN);
    thumb.scale.setScalar(1.15);
    thumb.position.set(-side * 0.062, 0.012, 0.045);
    thumb.rotation.z = side * 1.1;
    hand.add(thumb);
    hand.position.set(side * 0.222, -0.1, 0);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.033, 0.26, 4, 12), SKIN);
    arm.position.set(side * 0.262, -0.2, 0.17);
    arm.rotation.set(0.95, 0, side * 0.3);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.36, 14), sleeve);
    cuff.position.set(side * 0.33, -0.36, 0.39);
    cuff.rotation.copy(arm.rotation);
    group.add(hand, arm, cuff);
  }
  group.scale.setScalar(0.8);
  return {
    group,
    update(dt, speed, time) {
      reel.rotation.x += speed * dt * 0.16;
      const effort = Math.min(1, Math.abs(speed) / 140);
      reel.position.y = -0.1 + Math.sin(time * 16) * 0.008 * effort;
    },
  };
}
