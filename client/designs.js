// The twelve kites a player can pick. Each paints a 256 x 256 square; the kite is the diamond inside it.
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
];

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
  c.beginPath();
  c.moveTo(C, 0);
  c.lineTo(256, C);
  c.lineTo(C, 256);
  c.lineTo(0, C);
  c.clip();
  paintKite(c, design);
  return canvas;
}
