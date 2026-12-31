import * as THREE from 'three';
import { LINES, typeIndex } from '../shared/gear.js';
import { DESIGNS, outline, paintKite } from './designs.js';

export const colourOf = (kite) => DESIGNS[kite.design].colour;
export const lineColour = (kite) => LINES[kite.line].colour;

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

// A sheet in the kite's outline, so the paper can bend across its whole face.
function sheetOf(design) {
  const n = 14;
  const [positions, uvs, index] = [[], [], []];
  for (let j = 0; j <= n; j++) {
    for (let i = 0; i <= n; i++) {
      const [u, v] = [(i / n) * 2 - 1, (j / n) * 2 - 1];
      const [x, y] = outline(design, (u - v) / 2, (u + v) / 2);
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

const SHEETS = [0, 12, 18].map(sheetOf); // one design of each type
const FIN_SIZE = [1, 0.7, 1.5];
const RIBBON = new THREE.PlaneGeometry(0.07, 0.9, 1, 12).translate(0, -1.55, 0);
// The small paper fin at the foot of a patang.
const FIN = new THREE.BufferGeometry();
FIN.setAttribute('position', new THREE.Float32BufferAttribute([0, -0.82, 0.01, 0.3, -1.22, 0.01, -0.3, -1.22, 0.01], 3));
FIN.computeVertexNormals();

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
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, toneMapped: false, sizeAttenuation: false, fog: false }));
  sprite.scale.set((canvas.width / 64) * 0.045, 0.045, 1);
  return sprite;
}

const TIP = new THREE.BufferGeometry();
TIP.setAttribute('position', new THREE.Float32BufferAttribute([0, 1.62, 0.02, -0.24, 1.14, 0.02, 0.24, 1.14, 0.02], 3));
const YELLOW = new THREE.MeshBasicMaterial({ color: '#ffe14d', side: THREE.DoubleSide, toneMapped: false, fog: false });

export function makeKite(kite, isMe) {
  const group = new THREE.Group();
  const map = paper(kite);
  const sheet = new THREE.MeshStandardMaterial({
    map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.3, roughness: 0.45, metalness: 0.05, side: THREE.DoubleSide, transparent: true, fog: false,
  });
  const sheetTime = flutter(sheet, `
    transformed.z -= 0.34 * position.x * position.x;
    transformed.z += 0.05 * sin(time * 13.0 + position.y * 7.0) * abs(position.x);
    transformed.z += 0.03 * sin(time * 21.0 + position.x * 9.0) * max(0.0, -position.y);`);
  const ribbon = new THREE.MeshStandardMaterial({ color: colourOf(kite), emissive: colourOf(kite), emissiveIntensity: 0.3, side: THREE.DoubleSide, transparent: true, fog: false });
  const ribbonTime = flutter(ribbon, `
    float down = max(0.0, -1.1 - position.y) * step(abs(position.x), 0.1);
    transformed.x += 0.16 * down * sin(time * 7.0 - down * 5.0);
    transformed.z += 0.16 * down * cos(time * 5.0 - down * 4.0);`);
  const face = new THREE.Group();
  const type = typeIndex(kite.design);
  const fin = new THREE.Mesh(FIN, ribbon);
  fin.scale.x = FIN_SIZE[type];
  face.add(new THREE.Mesh(SHEETS[type], sheet), new THREE.Mesh(RIBBON, ribbon), fin);
  if (isMe) face.add(new THREE.Mesh(TIP, YELLOW)); // shows its flyer where a pull will take it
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

const SEGMENTS = 110; // enough for a sharp corner where two strings hold each other
const ahead = new THREE.Vector3();
const toCamera = new THREE.Vector3();
const across = new THREE.Vector3();
const side = new THREE.Vector3();
const [here, next] = [new THREE.Vector3(), new THREE.Vector3()];

// A thin strip that always faces the camera and keeps the same thickness on screen.
const white = new THREE.Color(0xffffff);
export function stringTint(colour, target = new THREE.Color()) {
  return target.set(colour).lerp(white, 0.4);
}

export function makeString(colour) {
  const positions = new Float32Array((SEGMENTS + 1) * 6);
  const index = [];
  for (let i = 0; i < SEGMENTS; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setIndex(index);
  const material = new THREE.MeshBasicMaterial({ color: stringTint(colour), side: THREE.DoubleSide, transparent: true, toneMapped: false, fog: false });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return {
    mesh,
    // `sag` hangs the string down, and `ripple` runs waves along it while it is slack.
    // `hum` shakes it while it is pulled tight, and `bow` is how far the wind carries it sideways.
    update({ from, tip, sag, ripple, hum, time, camera, bends = [], wide = 0.0012, bow = 0 }) {
      // `bends` are the directions from the eye in which other strings hold this one. It runs straight from one to the next.
      const stops = [{ t: 0, at: from }, ...bends.map((knot) => {
        let [t, best] = [0.5, Infinity];
        for (let n = 1; n < 60; n++) {
          const off = here.lerpVectors(from, tip, (n / 60) ** 2).angleTo(knot);
          if (off < best) [t, best] = [(n / 60) ** 2, off];
        }
        return { t, at: knot.clone().setLength(here.lerpVectors(from, tip, t).length()) };
      }).sort((p, q) => p.t - q.t), { t: 1, at: tip }];
      const place = (i, into) => {
        const t = (i / SEGMENTS) ** 2; // more points near the hand, which is close to the eye
        const k = Math.max(1, stops.findIndex((stop) => stop.t >= t));
        const [low, high] = [stops[k - 1], stops[k]];
        into.lerpVectors(low.at, high.at, (t - low.t) / (high.t - low.t || 1));
        const middle = 4 * t * (1 - t);
        into.y -= sag * middle;
        into.addScaledVector(side, bow * middle);
        into.addScaledVector(side, ripple * middle * Math.sin(t * 16 - time * 5));
        into.addScaledVector(side, hum * middle * Math.sin(t * 22) * Math.sin(time * 75));
      };
      side.set(1, 0, 0).applyQuaternion(camera.quaternion);
      place(0, here);
      for (let i = 0; i <= SEGMENTS; i++) {
        if (i < SEGMENTS) {
          place(i + 1, next);
          ahead.subVectors(next, here);
        }
        toCamera.subVectors(camera.position, here);
        across.crossVectors(ahead, toCamera).normalize().multiplyScalar(toCamera.length() * wide);
        positions.set([here.x - across.x, here.y - across.y, here.z - across.z, here.x + across.x, here.y + across.y, here.z + across.z], i * 6);
        here.copy(next);
      }
      geometry.attributes.position.needsUpdate = true;
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}
