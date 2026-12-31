import * as THREE from 'three';
import { EYE } from '../shared/dome.js';
import { makeCrowd } from './crowd.js';
import { makeNight } from './night.js';
import { roundGlow } from './paint.js';
import { makeTown } from './town.js';

const FAR = 500;
// The part of the 360 photo we keep, in degrees. tools/cut-photo.py uses the same numbers.
const [PARTS, TOP, BOTTOM] = [4, 90, -60];
const rad = THREE.MathUtils.degToRad;

// The player stands inside the photo. Four pictures go all the way round, starting behind the player.
function makePhoto() {
  const sheets = [];
  const group = new THREE.Group();
  const loader = new THREE.TextureLoader();
  for (let i = 0; i < PARTS; i++) {
    const geometry = new THREE.PlaneGeometry(1, 1, 32, 60);
    const { position, uv } = geometry.attributes;
    for (let v = 0; v < position.count; v++) {
      const turn = rad(((uv.getX(v) + i) / PARTS) * 360 - 180);
      const rise = rad(uv.getY(v) * 180 - 90);
      position.setXYZ(v, Math.sin(turn) * Math.cos(rise) * FAR, Math.sin(rise) * FAR, -Math.cos(turn) * Math.cos(rise) * FAR);
      // Below the photo, its last row of colour simply carries on.
      uv.setY(v, (THREE.MathUtils.radToDeg(rise) - BOTTOM) / (TOP - BOTTOM));
    }
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: '#9fb6c4', depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide }));
    mesh.frustumCulled = false;
    mesh.renderOrder = -1;
    sheets.push(mesh.material);
    group.add(mesh);
  }
  let shown;
  return {
    group,
    show(photo) {
      if (photo === shown) return;
      shown = photo;
      for (const [i, material] of sheets.entries()) {
        loader.load(`/photos/${photo}-${i}.webp`, (map) => {
          if (photo !== shown) return map.dispose(); // the player has already gone somewhere else
          map.colorSpace = THREE.SRGBColorSpace;
          map.anisotropy = 4;
          material.map?.dispose();
          material.map = map;
          material.color.set('#ffffff');
          material.needsUpdate = true;
        });
      }
    },
  };
}

// The salt desert under everyone's feet. It melts into the photo further out.
function makeSalt() {
  const size = 512;
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const c = canvas.getContext('2d');
  c.fillStyle = '#7d7880';
  c.fillRect(0, 0, size, size);
  // Each point is drawn on every side it reaches over, so the picture repeats without a seam.
  const around = (x, y, draw) => { for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) draw(x + dx, y + dy); };
  for (let i = 0; i < 1500; i++) {
    const [r, light] = [2 + Math.random() ** 3 * 26, Math.random()];
    c.fillStyle = light > 0.45 ? `rgba(196,196,214,${0.08 + light * 0.12})` : 'rgba(70,60,62,0.16)';
    around(Math.random() * size, Math.random() * size, (x, y) => {
      c.beginPath();
      c.ellipse(x, y, r, r * 0.7, light * 9, 0, 7);
      c.fill();
    });
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(9, 9);
  map.anisotropy = 8;
  const geometry = new THREE.RingGeometry(0.1, 30, 64, 12).rotateX(-Math.PI / 2);
  const { position } = geometry.attributes;
  const fade = new Float32Array(position.count * 4).fill(1);
  for (let i = 0; i < position.count; i++) fade[i * 4 + 3] = 1 - THREE.MathUtils.smoothstep(Math.hypot(position.getX(i), position.getZ(i)), 13, 28);
  geometry.setAttribute('color', new THREE.BufferAttribute(fade, 4));
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, fog: false }));
  mesh.position.y = -EYE;
  mesh.renderOrder = -1;
  return mesh;
}

// The light of each photo: its haze, and where the sun stands (to the right, up, behind).
const DAY = { haze: '#c9d9e6', sun: '#fff0d8', strength: 3.2, from: [38, 60, 22], sky: '#cfe2f6', ground: '#a08f7c', soft: 2.1 };
const LIGHT = {
  sunset: { haze: '#b59a8c', sun: '#ffb06a', strength: 3.4, from: [-60, 24, 20], sky: '#b7c6de', ground: '#7d6257', soft: 1.7 },
  dusk: { haze: '#6d5a52', sun: '#ff9a5c', strength: 1.5, from: [-60, 18, 10], sky: '#8f93a8', ground: '#54443e', soft: 1.2 },
  late: { haze: '#4a3220', sun: '#9fb8e8', strength: 0.5, from: [30, 50, 20], sky: '#3a4c6c', ground: '#ff9a3c', soft: 1.5 },
};

export function buildPlace(scene) {
  const night = makeNight(roundGlow());
  const crowd = makeCrowd();
  const photo = makePhoto();
  const salt = makeSalt();
  const town = makeTown();
  const sun = new THREE.DirectionalLight();
  // The town does not move, so its shadows are worked out once for each place.
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 1, far: 220 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.06;
  sun.shadow.autoUpdate = false;
  sun.target.position.set(0, -4, -36);
  const daylight = new THREE.HemisphereLight();
  scene.fog = new THREE.Fog('#ffffff', 30, 215);
  scene.add(photo.group, salt, town.group, crowd.group, night.group, daylight, sun, sun.target);
  return {
    show({ photo: name, dark = false, ground = false }) {
      const light = LIGHT[name] ?? DAY;
      photo.show(name);
      salt.visible = ground;
      town.group.visible = !ground;
      town.light(dark);
      night.group.visible = dark;
      scene.fog.color.set(light.haze);
      sun.color.set(light.sun);
      sun.intensity = light.strength;
      sun.position.set(...light.from).add(sun.target.position);
      sun.shadow.needsUpdate = true;
      daylight.color.set(light.sky);
      daylight.groundColor.set(light.ground);
      daylight.intensity = light.soft;
    },
    update(time) {
      crowd.move(time);
      if (night.group.visible) night.move(time);
    },
  };
}
