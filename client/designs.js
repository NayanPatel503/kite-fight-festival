import { typeIndex } from '../shared/gear.js';

// The kites a player can pick, grouped by type in shared/gear.js. Each paints a 256 x 256 square; the kite is cut out of it.
const C = 128;
const shape = (c, colour, ...points) => {
  c.fillStyle = colour;
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.fill();
};
const disc = (c, colour, x, y, r) => {
  c.fillStyle = colour;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
};
const all = (c, colour) => { c.fillStyle = colour; c.fillRect(0, 0, 256, 256); };

export const DESIGNS = [
  { name: 'Marigold', colour: '#ffae1a', paint(c) { all(c, '#ffae1a'); shape(c, '#c81f3a', [0, 128], [128, 0], [128, 256]); } },
  { name: 'Blue City', colour: '#2f7fd6', paint(c) { all(c, '#2f7fd6'); shape(c, '#f6f1e4', [128, 30], [180, 128], [128, 226], [76, 128]); disc(c, '#2f7fd6', C, C, 26); } },
  { name: 'Peacock', colour: '#0f8f86', paint(c) { all(c, '#0f8f86'); disc(c, '#1b4fa3', C, 108, 58); disc(c, '#f2c230', C, 108, 36); disc(c, '#12306b', C, 108, 18); } },
  { name: 'Chequers', colour: '#e8432e', paint(c) { all(c, '#f8f3e7'); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if ((x + y) % 2) { c.fillStyle = '#d5321f'; c.fillRect(x * 32, y * 32, 32, 32); } } },
  { name: 'Night Eyes', colour: '#ffd84a', paint(c) { all(c, '#17181f'); for (const x of [88, 168]) { disc(c, '#ffd84a', x, 116, 24); disc(c, '#17181f', x, 120, 11); } shape(c, '#e0402f', [104, 172], [152, 172], [128, 200]); } },
  { name: 'Lotus', colour: '#f05a94', paint(c) { all(c, '#fbe3ea'); for (const a of [-1, -0.5, 0, 0.5, 1]) { c.save(); c.translate(128, 176); c.rotate(a); c.fillStyle = a % 1 ? '#f58bb2' : '#e23f80'; c.beginPath(); c.ellipse(0, -52, 20, 54, 0, 0, Math.PI * 2); c.fill(); c.restore(); } } },
  { name: 'Three Bands', colour: '#8a49d8', paint(c) { all(c, '#8a49d8'); for (const [y, col] of [[70, '#ffd23f'], [128, '#ff6b4a'], [186, '#ffd23f']]) shape(c, col, [0, y + 34], [128, y - 34], [256, y + 34], [256, y + 62], [128, y - 6], [0, y + 62]); } },
  { name: 'Green Kite', colour: '#4fae3d', paint(c) { all(c, '#4fae3d'); shape(c, '#f5efdc', [128, 0], [256, 128], [128, 128]); shape(c, '#f5efdc', [0, 128], [128, 128], [128, 256]); } },
  { name: 'Sunset', colour: '#ff7a3c', paint(c) { const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#ffcf4a'); g.addColorStop(0.5, '#ff6a3c'); g.addColorStop(1, '#8c2a6b'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); disc(c, '#fff2c4', C, 118, 30); } },
  { name: 'Arrow', colour: '#e8e2d2', paint(c) { all(c, '#f7f2e6'); shape(c, '#b3202e', [128, 0], [214, 128], [128, 92], [42, 128]); shape(c, '#23325c', [128, 110], [186, 190], [128, 256], [70, 190]); } },
  { name: 'Mirror Work', colour: '#d23a86', paint(c) { all(c, '#b3246c'); for (let i = 0; i < 12; i++) disc(c, '#ffd23f', C + Math.cos(i * 0.5236) * 62, C + Math.sin(i * 0.5236) * 62, 11); for (let i = 0; i < 6; i++) disc(c, '#7fe0e8', C + Math.cos(i * 1.047) * 32, C + Math.sin(i * 1.047) * 32, 9); disc(c, '#fff', C, C, 13); } },
  { name: 'Monsoon', colour: '#6fc3e6', paint(c) { all(c, '#21364f'); c.strokeStyle = '#6fc3e6'; c.lineWidth = 10; for (let i = -6; i < 10; i++) { c.beginPath(); c.moveTo(i * 40, 0); c.lineTo(i * 40 - 60, 256); c.stroke(); } disc(c, '#f7f2e6', C, 116, 34); } },
  // Racers
  { name: 'Bijli', colour: '#ffe04a', paint(c) { all(c, '#1c2a6b'); shape(c, '#ffe04a', [150, 20], [84, 138], [122, 138], [100, 236], [176, 108], [134, 108]); } },
  { name: 'Shikra', colour: '#e2612b', paint(c) { all(c, '#f3e3c6'); shape(c, '#7a3b1c', [0, 128], [128, 40], [256, 128], [128, 104]); shape(c, '#e2612b', [128, 104], [176, 160], [128, 250], [80, 160]); for (const x of [108, 148]) disc(c, '#1a1410', x, 92, 8); } },
  { name: 'Mirchi', colour: '#d8202f', paint(c) { all(c, '#d8202f'); shape(c, '#2f9e44', [128, 0], [176, 70], [128, 96], [80, 70]); shape(c, '#ffb3a8', [128, 120], [142, 180], [128, 240], [114, 180]); } },
  { name: 'Neon', colour: '#28e0c2', paint(c) { all(c, '#14141c'); for (const [r, col] of [[104, '#28e0c2'], [74, '#ff3f9e'], [44, '#ffe14d']]) { c.strokeStyle = col; c.lineWidth = 11; c.strokeRect(C - r / 1.42, C - r / 1.42, r * 1.41, r * 1.41); } } },
  { name: 'Teal Wing', colour: '#12a5a0', paint(c) { all(c, '#eafaf5'); shape(c, '#12a5a0', [0, 128], [128, 0], [128, 90]); shape(c, '#0b5f73', [256, 128], [128, 0], [128, 90]); shape(c, '#ff9d3c', [128, 150], [160, 200], [128, 256], [96, 200]); } },
  { name: 'Black Dart', colour: '#c9ccd6', paint(c) { all(c, '#20222b'); shape(c, '#c9ccd6', [128, 24], [140, 128], [128, 236], [116, 128]); shape(c, '#e8372c', [20, 128], [104, 112], [104, 144]); shape(c, '#e8372c', [236, 128], [152, 112], [152, 144]); } },
  // Tukkals
  { name: 'Maharaja', colour: '#a5182f', paint(c) { all(c, '#a5182f'); for (const [r, col] of [[76, '#f3c33c'], [62, '#a5182f'], [44, '#f3c33c'], [30, '#1f5b4a']]) disc(c, col, C, 122, r); for (let i = 0; i < 16; i++) disc(c, '#fbe9b0', C + Math.cos(i * 0.3927) * 69, 122 + Math.sin(i * 0.3927) * 69, 5); } },
  { name: 'Full Moon', colour: '#f2ead0', paint(c) { all(c, '#141c40'); disc(c, '#f2ead0', C, 112, 54); for (const [x, y, r] of [[108, 96, 10], [146, 120, 14], [118, 138, 8]]) disc(c, '#d8cda8', x, y, r); for (const [x, y] of [[44, 120], [70, 160], [208, 136], [188, 176], [128, 206], [128, 34]]) disc(c, '#ffffff', x, y, 4); } },
  { name: 'Mor Pankh', colour: '#1f9c6b', paint(c) { all(c, '#0d5c50'); for (const x of [58, 128, 198]) { disc(c, '#1f9c6b', x, 124, 34); disc(c, '#e6b422', x, 124, 24); disc(c, '#1b6fc2', x, 124, 16); disc(c, '#101b52', x, 128, 8); } } },
  { name: 'Haveli', colour: '#d98a3d', paint(c) { all(c, '#f1d7a4'); for (const [x, w] of [[36, 48], [104, 48], [172, 48]]) { c.fillStyle = '#a34a24'; c.fillRect(x, 122, w, 60); disc(c, '#a34a24', x + w / 2, 122, w / 2); c.fillStyle = '#5b2412'; c.fillRect(x + 13, 134, w - 26, 48); } c.fillStyle = '#d98a3d'; c.fillRect(0, 182, 256, 74); } },
  { name: 'Two Hearts', colour: '#ef4d6a', paint(c) { all(c, '#fff0ee'); for (const [x, col] of [[90, '#ef4d6a'], [166, '#8c2350']]) { disc(c, col, x - 13, 108, 17); disc(c, col, x + 13, 108, 17); shape(c, col, [x - 29, 114], [x + 29, 114], [x, 158]); } } },
  { name: 'Garba', colour: '#ff8a1f', paint(c) { all(c, '#5a1f7a'); ['#ff8a1f', '#ffe14d', '#2fc7a0', '#ff4f8a'].forEach((col, ring) => { for (let i = 0; i < 14; i++) { const a = (i + ring / 2) * 0.4488; disc(c, col, C + Math.cos(a) * (96 - ring * 23), C + Math.sin(a) * (96 - ring * 23), 9 - ring); } }); } },
];

// Turns a point of the plain diamond (each side of the kite is 1 long) into this type's outline.
export function outline(design, x, y) {
  const size = Math.abs(x) + Math.abs(y);
  const middle = size ? (4 * Math.abs(x * y)) / (size * size) : 0; // 1 halfway along an edge, 0 at the corners
  if (typeIndex(design) === 1) return [x * 0.88 * (1 - 0.13 * middle), y * (1 - 0.13 * middle)]; // slim, edges curve in
  if (typeIndex(design) === 2) return [x * (1 + 0.27 * middle), y * (y > 0 ? 0.85 : 1) * (1 + 0.2 * middle)]; // round wings
  return [x, y];
}

// Paper with its bamboo: a straight spine and a bowed cross stick.
export function paintKite(c, design) {
  DESIGNS[design].paint(c);
  c.strokeStyle = '#6b4320';
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(C, 0);
  c.lineTo(C, 256);
  c.moveTo(0, C);
  c.quadraticCurveTo(C, 14, 256, C);
  c.stroke();
}

export function thumbnail(design) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const c = canvas.getContext('2d');
  const corners = [[0, 1], [1, 0], [0, -1], [-1, 0], [0, 1]];
  c.beginPath();
  for (let i = 0; i < 40; i++) {
    const [[ax, ay], [bx, by]] = corners.slice(Math.floor(i / 10));
    const t = (i % 10) / 10;
    const [x, y] = outline(design, ax + (bx - ax) * t, ay + (by - ay) * t);
    c.lineTo(C + x * C, C - y * C);
  }
  c.clip();
  paintKite(c, design);
  return canvas;
}
