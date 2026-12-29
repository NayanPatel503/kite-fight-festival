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
const SKIN = new THREE.MeshLambertMaterial({ color: '#c98a5e', emissive: '#5a3420', emissiveIntensity: 0.3 });
const SHADE = new THREE.MeshBasicMaterial({ color: '#1b1c2a', transparent: true, opacity: 0.35, depthWrite: false });
const SPOT = new THREE.CircleGeometry(0.62, 20).rotateX(-Math.PI / 2);
const SHORTS = new THREE.MeshLambertMaterial({ color: '#2b3350' });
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
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, toneMapped: false, sizeAttenuation: false }));
  sprite.scale.set((canvas.width / 64) * 0.062, 0.062, 1);
  return sprite;
}

const TIP = new THREE.BufferGeometry();
TIP.setAttribute('position', new THREE.Float32BufferAttribute([0, 1.62, 0.02, -0.24, 1.14, 0.02, 0.24, 1.14, 0.02], 3));
const YELLOW = new THREE.MeshBasicMaterial({ color: '#ffe14d', side: THREE.DoubleSide, toneMapped: false });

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
  const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).lerp(new THREE.Color('#ffffff'), 0.6), side: THREE.DoubleSide, toneMapped: false });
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
    group.add(mesh);
    return mesh;
  };
  add(SPOT, SHADE, 0.2, 0.01, 0.1);
  for (const side of [-1, 1]) {
    add(LIMB, SKIN, side * 0.11, 0.36, 0).scale.set(0.9, 1, 0.9);
    add(LIMB, SHORTS, side * 0.115, 0.68, 0).scale.set(1.5, 0.5, 1.5);
    add(LIMB, HAIR, side * 0.11, 0.05, -0.05, Math.PI / 2).scale.set(1, 0.35, 0.7);
    add(LIMB, shirt, side * 0.25, 1.3, -0.06, -0.7, side * 0.3).scale.set(1.15, 0.5, 1.15);
  }
  add(BODY, shirt, 0, 1.12, 0).scale.set(0.82, 0.68, 0.55);
  add(LIMB, SKIN, 0, 1.5, 0).scale.set(0.9, 0.3, 0.9);
  add(HEAD, SKIN, 0, 1.7, 0).scale.set(0.8, 0.95, 0.85);
  add(HEAD, HAIR, 0, 1.75, 0.035).scale.set(0.86, 0.9, 0.86);
  // Both hands are up in front, on the string.
  add(LIMB, SKIN, -0.17, 1.3, -0.3, -1.35, -0.35).scale.set(0.75, 0.75, 0.75);
  add(LIMB, SKIN, 0.17, 1.38, -0.28, -1.1, 0.35).scale.set(0.75, 0.75, 0.75);
  return { group, dispose: () => shirt.dispose() };
}

// A right fist holding the string upright, with the arm reaching in from the side.
function makeFist() {
  const fist = new THREE.Group();
  const add = (geometry, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, SKIN);
    mesh.position.set(x, y, z);
    fist.add(mesh);
    return mesh;
  };
  // Four fingers curl round the string, thickest in the middle.
  for (const [i, thick] of [0.0215, 0.023, 0.022, 0.019].entries()) {
    const [around, y] = [0.034 - i * 0.002, 0.052 - i * 0.037];
    const arc = 4.1;
    add(new THREE.TorusGeometry(around, thick, 12, 22, arc), 0, y, 0).rotation.set(Math.PI / 2, 0, -0.9);
    const tip = new THREE.SphereGeometry(thick, 12, 10);
    add(tip, Math.cos(arc - 0.9) * around, y, Math.sin(arc - 0.9) * around);
  }
  add(new THREE.SphereGeometry(0.062, 20, 16), 0.052, -0.002, 0.012).scale.set(0.82, 1.32, 0.8);
  const thumb = add(new THREE.CapsuleGeometry(0.0225, 0.062, 6, 12), 0.012, 0.074, 0.03);
  thumb.rotation.set(0.35, 0, 1.25);
  add(new THREE.SphereGeometry(0.034, 14, 12), 0.05, 0.05, 0.03);
  // The wrist widens into the forearm, towards the player's side.
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.078, 0.95, 20), SKIN);
  arm.geometry.translate(0, -0.475, 0);
  arm.position.set(0.062, -0.006, 0.02);
  arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0.88, -0.36, 0.3).normalize());
  fist.add(arm);
  return fist;
}

// The player's own hands: one holds the string, the other reaches over it to pull.
export function makeHands(colour) {
  const group = new THREE.Group();
  const right = makeFist();
  const left = makeFist();
  left.scale.x = -1;
  const string = new THREE.Mesh(new THREE.CylinderGeometry(0.0013, 0.0013, 1.2, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).lerp(new THREE.Color('#ffffff'), 0.6), toneMapped: false }));
  string.position.y = -0.6;
  group.add(string, right, left);
  let reach = 0; // 0 one hand, 1 both hands working
  let turn = 0;
  return {
    group,
    update(dt, speed) {
      const effort = Math.min(1, Math.abs(speed) / 140);
      reach += ((speed < -8 ? 1 : 0) - reach) * Math.min(1, dt * 10);
      turn += dt * (4 + effort * 9) * effort;
      // Pulling: hand over hand. Letting out: the string slips through one hand.
      right.position.y = speed < 0 ? Math.sin(turn) * 0.035 * reach : Math.sin(turn * 3) * 0.004 * effort;
      left.position.set(-0.55 * (1 - reach), 0.14 - Math.sin(turn) * 0.05, -0.02);
      left.visible = reach > 0.03;
    },
  };
}
