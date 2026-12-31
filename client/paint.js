import * as THREE from 'three';

// Pictures for the town, painted once when the game starts.
const random = (lo, hi) => lo + Math.random() * (hi - lo);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

function paint(width, height, draw, repeat) {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  draw(canvas.getContext('2d'), width, height);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  if (repeat) {
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(...repeat);
  }
  return map;
}

export function roundGlow() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const c = canvas.getContext('2d');
  const glow = c.createRadialGradient(16, 16, 0, 16, 16, 16);
  glow.addColorStop(0, '#fff');
  glow.addColorStop(0.3, '#fffc');
  glow.addColorStop(1, '#fff0');
  c.fillStyle = glow;
  c.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(canvas);
}

function stains(c, w, h, count, colour, size) {
  for (let i = 0; i < count; i++) {
    c.fillStyle = `rgba(${colour},${random(0.02, 0.09)})`;
    c.beginPath();
    c.ellipse(random(0, w), random(0, h), random(size / 4, size), random(size / 6, size * 0.7), random(0, 3), 0, 7);
    c.fill();
  }
}
// Rain has run down from every ledge.
function streaks(c, x, y, w, length, count) {
  for (let i = 0; i < count; i++) {
    const [sx, l] = [x + random(0, w), random(length * 0.3, length)];
    const g = c.createLinearGradient(0, y, 0, y + l);
    g.addColorStop(0, 'rgba(50,42,36,0.28)');
    g.addColorStop(1, 'rgba(50,42,36,0)');
    c.fillStyle = g;
    c.fillRect(sx, y, random(1, 7), l);
  }
}
function bricks(c, x, y, w, h) {
  c.fillStyle = '#b9a48f';
  c.fillRect(x, y, w, h);
  for (let row = 0; row * 11 < h; row++) {
    for (let col = -1; col * 30 < w; col++) {
      const left = Math.max(x, x + col * 30 + (row % 2) * 15);
      const right = Math.min(x + w, x + col * 30 + (row % 2) * 15 + 27);
      const tone = random(0.75, 1.1);
      c.fillStyle = `rgb(${178 * tone},${88 * tone},${60 * tone})`;
      if (right > left) c.fillRect(left, y + row * 11, right - left, Math.min(9, h - row * 11));
    }
  }
}
function window_(c, x, y, wood) {
  const [w, h] = [84, 128];
  c.fillStyle = '#cfc6b8';
  c.fillRect(x - 10, y - 10, w + 20, h + 22);
  c.fillStyle = '#1c2329';
  c.fillRect(x, y, w, h);
  c.fillStyle = '#54616a';
  for (let i = 1; i < 6; i++) c.fillRect(x + i * 14, y, 3, h);
  for (const [sx, sw] of [[x - 22, 30], [x + w - 8, 30]]) {
    c.fillStyle = wood;
    c.fillRect(sx, y - 2, sw, h + 4);
    c.fillStyle = 'rgba(0,0,0,0.22)';
    for (let k = 0; k < 12; k++) c.fillRect(sx + 4, y + 6 + k * 10, sw - 8, 4);
  }
  c.fillStyle = 'rgba(0,0,0,0.3)';
  c.fillRect(x - 24, y - 12, w + 48, 12);
  c.fillStyle = '#d8d0c3'; // the slab that keeps the sun out
  c.fillRect(x - 30, y - 30, w + 60, 16);
  streaks(c, x - 30, y + h + 10, w + 60, 90, 16);
}
const WINDOWS = { x: [110, 520], y: [96, 420, 760] };
// A wall is 9 wide and 14 high in the town.
const wall = (brick) => paint(720, 1120, (c, w, h) => {
  if (brick) bricks(c, 0, 0, w, h);
  else {
    c.fillStyle = '#ece6da';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 5; i++) if (Math.random() < 0.6) bricks(c, random(0, w - 160), random(0, h - 90), random(60, 160), random(30, 90));
  }
  stains(c, w, h, 160, '70,58,46', 90);
  stains(c, w, h, 60, '255,255,255', 60);
  c.fillStyle = 'rgba(0,0,0,0.22)';
  for (const y of [300, 640]) c.fillRect(0, y + 14, w, 8);
  c.fillStyle = '#d9d1c4';
  for (const y of [300, 640]) c.fillRect(0, y, w, 14);
  streaks(c, 0, 0, w, 260, 90);
  const wood = pick(['#2f7fb8', '#2f8a7c', '#7a4a2c']);
  for (const y of WINDOWS.y) for (const x of WINDOWS.x) window_(c, x, y, wood);
});
// Only the light of those windows, for the night.
const lamps = () => paint(360, 560, (c, w, h) => {
  c.fillStyle = '#000';
  c.fillRect(0, 0, w, h);
  c.scale(0.5, 0.5);
  for (const y of WINDOWS.y) for (const x of WINDOWS.x) {
    const glow = c.createRadialGradient(x + 42, y + 64, 20, x + 42, y + 64, 170);
    glow.addColorStop(0, 'rgba(255,150,50,0.5)');
    glow.addColorStop(1, 'rgba(255,150,50,0)');
    c.fillStyle = glow;
    c.fillRect(x - 130, y - 110, 344, 348);
    c.fillStyle = '#ffc766';
    c.fillRect(x + 8, y, 68, 128);
    c.fillStyle = '#6b3d12';
    for (let i = 1; i < 6; i++) c.fillRect(x + i * 14, y, 3, 128);
  }
});

export function townPictures() {
  return {
    plaster: wall(false),
    brick: wall(true),
    lamps: lamps(),
    floor: paint(1024, 1024, (c, w, h) => {
      c.fillStyle = '#c9c1b4';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 9000; i++) { // broken china and small stones set in lime
        const tone = random(150, 235);
        c.fillStyle = `rgba(${tone},${tone * 0.97},${tone * 0.9},0.5)`;
        c.fillRect(random(0, w), random(0, h), random(2, 7), random(2, 6));
      }
      stains(c, w, h, 90, '60,50,42', 160);
      c.strokeStyle = 'rgba(70,60,50,0.35)';
      for (let i = 0; i < 9; i++) {
        c.beginPath();
        let [x, y] = [random(0, w), random(0, h)];
        c.moveTo(x, y);
        for (let k = 0; k < 14; k++) c.lineTo(x += random(-34, 34), y += random(-10, 40));
        c.stroke();
      }
    }),
    // Clay tiles in rows, each with a lit edge and a dark gap.
    tiles: paint(512, 512, (c, w, h) => {
      c.fillStyle = '#4a2417';
      c.fillRect(0, 0, w, h);
      for (let row = 0; row < 12; row++) for (let col = 0; col < 16; col++) {
        const [x, y, tone] = [col * 32, row * 42.7, random(0.72, 1.12)];
        const g = c.createLinearGradient(x, 0, x + 32, 0);
        for (const [at, light] of [[0, 0.55], [0.35, 1.18], [0.7, 0.92], [1, 0.45]]) g.addColorStop(at, `rgb(${186 * tone * light},${88 * tone * light},${54 * tone * light})`);
        c.fillStyle = g;
        c.fillRect(x + 1, y + 2, 30, 39);
        c.fillStyle = 'rgba(20,8,4,0.45)';
        c.fillRect(x, y + 37, 32, 6);
      }
      stains(c, w, h, 40, '30,26,20', 60);
    }, [2, 1]),
    // A pierced parapet: round and pointed holes that the city shows through.
    jali: paint(256, 128, (c, w, h) => {
      c.fillStyle = '#e4ebe6';
      c.fillRect(0, 0, w, h);
      stains(c, w, h, 24, '60,60,50', 40);
      c.globalCompositeOperation = 'destination-out';
      const hole = (x, y, r) => { c.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; const q = k % 2 ? r * 0.82 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.fill(); };
      for (let row = 0; row < 2; row++) for (let col = 0; col < 5; col++) hole(25.6 + col * 51.2, 40 + row * 50, 19);
      for (let col = 0; col < 5; col++) hole(col * 51.2, 65, 9);
    }, [4, 1]),
    speaker: paint(128, 256, (c, w, h) => {
      c.fillStyle = '#17181b';
      c.fillRect(0, 0, w, h);
      for (const [y, r] of [[52, 34], [168, 54]]) for (const [part, colour] of [[1, '#3a3c42'], [0.86, '#0c0d0f'], [0.4, '#4b4e55'], [0.3, '#1b1c1f']]) {
        c.fillStyle = colour;
        c.beginPath();
        c.arc(64, y, r * part, 0, 7);
        c.fill();
      }
    }),
  };
}
