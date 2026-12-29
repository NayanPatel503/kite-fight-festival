import * as THREE from 'three';
import { DESIGNS, paintKite } from './designs.js';
import { stringPoint } from './space.js';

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
  sprite.scale.set((canvas.width / 64) * 0.045, 0.045, 1);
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

const SEGMENTS = 44;
const ahead = new THREE.Vector3();
const toCamera = new THREE.Vector3();
const across = new THREE.Vector3();
const [here, next] = [new THREE.Vector3(), new THREE.Vector3()];

// A thin strip that always faces the camera and keeps the same thickness on screen.
export function makeString(colour) {
  const positions = new Float32Array((SEGMENTS + 1) * 6);
  const index = [];
  for (let i = 0; i < SEGMENTS; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(index);
  const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).lerp(new THREE.Color('#ffffff'), 0.7), side: THREE.DoubleSide, toneMapped: false });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return {
    mesh,
    // `sag` hangs the string down, and `ripple` runs waves along it while it is slack.
    update({ anchor, tip, hand, sag, ripple, time, camera }) {
      const place = (i, into) => {
        const t = (i / SEGMENTS) ** 2; // more points near the hand, where it bends most
        into.copy(stringPoint(anchor, tip, hand, t));
        const middle = 4 * t * (1 - t);
        into.y -= sag * middle;
        into.x += ripple * middle * Math.sin(t * 16 - time * 5);
      };
      place(0, here);
      for (let i = 0; i <= SEGMENTS; i++) {
        if (i < SEGMENTS) {
          place(i + 1, next);
          ahead.subVectors(next, here);
        }
        toCamera.subVectors(camera.position, here);
        across.crossVectors(ahead, toCamera).normalize().multiplyScalar(toCamera.length() * 0.001);
        positions.set([here.x - across.x, here.y - across.y, here.z - across.z, here.x + across.x, here.y + across.y, here.z + across.z], i * 6);
        here.copy(next);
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

// Pictures of a right hand and arm, drawn by tools/draw-hands.py, which uses the same edges.
const HAND_SIZE = 0.33; // one drawing unit, about a hand's length, one step ahead of the eye
const [LEFT, RIGHT, TOP, BOTTOM] = [-0.75, 6.2, 0.85, -1.75];

// `x` and `y` say which point of the drawing holds the string.
function makeHand(name, x, y, order) {
  const map = new THREE.TextureLoader().load(`/photos/hand-${name}.webp`);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const geometry = new THREE.PlaneGeometry(RIGHT - LEFT, TOP - BOTTOM).translate((LEFT + RIGHT) / 2 - x, (TOP + BOTTOM) / 2 - y, 0).scale(HAND_SIZE, HAND_SIZE, 1);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  mesh.renderOrder = order;
  return mesh;
}

// The player's own hands. They ride with the camera, so x is right, y is up and z is towards the player.
export function makeHands() {
  const group = new THREE.Group();
  const [grip, open, left] = [makeHand('grip', -0.2, 0.13, 11), makeHand('open', 0.12, 0.17, 11), makeHand('pull', -0.38, -0.06, 12)];
  left.scale.x = -1;
  const right = new THREE.Group();
  right.add(grip, open);
  const string = new THREE.Mesh(new THREE.PlaneGeometry(0.0022, 1.2), new THREE.MeshBasicMaterial({ color: '#f4efe4', depthTest: false, toneMapped: false }));
  string.position.y = -0.6;
  string.renderOrder = 10;
  group.add(string, right, left);
  let reach = 0; // 0 one hand, 1 both hands working
  let turn = 0;
  let jerk = 0;
  return {
    group,
    update(dt, { reel, tug, input }) {
      const pulling = !!input.pull && !tug;
      reach += ((pulling ? 1 : 0) - reach) * Math.min(1, dt * 9);
      jerk += ((tug > 0 ? 1 : 0) - jerk) * Math.min(1, dt * (tug > 0 ? 26 : 7));
      turn = pulling ? turn + dt * 8 : 0;
      open.visible = reel > 20;
      grip.visible = !open.visible;
      // Pulling: one hand draws down while the other reaches up for more. A tug is one sharp draw.
      const stroke = Math.sin(turn);
      right.position.set(0, stroke * 0.05 * reach - jerk * 0.1, 0);
      right.rotation.z = jerk * 0.1 + stroke * 0.03 * reach;
      left.position.set(-1.5 * (1 - reach), 0.1 - stroke * 0.06 - 0.25 * (1 - reach), 0);
      left.rotation.z = stroke * 0.04;
      left.visible = reach > 0.03;
    },
  };
}
