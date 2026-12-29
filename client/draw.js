import { ROOF_GAP, ROOFS, VIEW_WIDTH, kitePos, roofX } from '../shared/flight.js';

const GROUND = 90; // sky units shown below roof level, behind the buttons
const COLOURS = ['#ffc53d', '#3ddbc4', '#ff6b8b', '#8fd14f', '#6cb8ff', '#ffffff'];
const colour = (kite) => COLOURS[kite.roof % COLOURS.length];

// Where the kite is drawn: a cut one drifts off with the wind and sinks.
function shownPos(kite, wind) {
  const { x, y } = kitePos(kite);
  if (!kite.down) return { x, y };
  const gone = 3 - kite.down;
  return { x: x + wind * gone * 130, y: y - gone * gone * 14 };
}

function crossingPoint(a, b) {
  const [p, q] = [kitePos(a), kitePos(b)];
  const [ax, bx] = [roofX(a), roofX(b)];
  const [dx, ex] = [p.x - ax, q.x - bx];
  const t = ((bx - ax) * q.y) / (dx * q.y - p.y * ex);
  return { x: ax + dx * t, y: p.y * t };
}

function drawBackdrop(ctx, height, camX) {
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#2b2350');
  sky.addColorStop(0.55, '#a3476b');
  sky.addColorStop(1, '#f2955a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_WIDTH, height);
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.arc(VIEW_WIDTH * 0.72, height - GROUND - 70, 48, 0, Math.PI * 2);
  ctx.fill();
  // Far skyline moves slower than the roofs, to give depth.
  ctx.fillStyle = '#7a3560';
  const offset = camX * 0.3;
  for (let i = Math.floor(offset / 70); i * 70 < offset + VIEW_WIDTH; i++) {
    const tall = 40 + ((i * 37) % 50 + 50) % 50;
    ctx.fillRect(i * 70 - offset, height - GROUND - tall, 71, tall + GROUND);
  }
}

function drawRoofs(ctx, height, toScreen, kites) {
  const owners = new Map(kites.map((kite) => [kite.roof, kite]));
  for (let roof = 0; roof < ROOFS; roof++) {
    const { x, y } = toScreen({ x: roof * ROOF_GAP, y: 0 });
    if (x < -ROOF_GAP || x > VIEW_WIDTH + ROOF_GAP) continue;
    ctx.fillStyle = roof % 2 ? '#241d45' : '#2d2452';
    ctx.fillRect(x - ROOF_GAP / 2, y, ROOF_GAP + 1, height - y);
    ctx.fillStyle = '#ffd98a';
    if (roof % 3 === 0) ctx.fillRect(x - 14, y + 22, 9, 12);
    if (roof % 4 === 1) ctx.fillRect(x + 6, y + 30, 9, 12);
    const owner = owners.get(roof);
    if (!owner) continue;
    ctx.fillStyle = colour(owner);
    ctx.beginPath();
    ctx.arc(x, y - 16, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x - 4, y - 11, 8, 11);
  }
}

function drawKite(ctx, kite, pos, isMe) {
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.globalAlpha = kite.safe > 0 ? 0.5 : 1;

  ctx.save();
  ctx.rotate(kite.down ? kite.down * 3 : kite.a * 0.6);
  ctx.fillStyle = colour(kite);
  ctx.strokeStyle = '#1d1838';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.lineTo(24, 0);
  ctx.lineTo(0, 26);
  ctx.lineTo(-24, 0);
  ctx.closePath();
  ctx.fill();
  ctx.moveTo(0, -26);
  ctx.lineTo(0, 26);
  ctx.moveTo(-24, 0);
  ctx.quadraticCurveTo(0, -22, 24, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 22);
  ctx.lineTo(8, 36);
  ctx.lineTo(-8, 36);
  ctx.closePath();
  ctx.fillStyle = '#1d1838';
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#fff5e6';
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(isMe ? 'You' : kite.name, 0, -36);
  if (!kite.down && (kite.crossed || kite.str < 100)) {
    ctx.fillStyle = '#1d1838';
    ctx.fillRect(34, -26, 10, 52);
    ctx.fillStyle = kite.str > 35 ? '#8fd14f' : '#ff4d4d';
    const full = 48 * (kite.str / 100);
    ctx.fillRect(36, 24 - full, 6, full);
  }
  ctx.restore();
}

function drawSparks(ctx, { x, y }) {
  ctx.strokeStyle = '#fff2b0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 7; i++) {
    const angle = Math.random() * Math.PI * 2;
    const size = 6 + Math.random() * 14;
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * size, y + Math.sin(angle) * size);
  }
  ctx.stroke();
}

function drawWind(ctx, wind) {
  ctx.save();
  ctx.translate(VIEW_WIDTH - 90, 36);
  ctx.fillStyle = '#fff5e6';
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('Wind', -8, 6);
  ctx.scale(Math.sign(wind) || 1, 1);
  ctx.strokeStyle = '#fff5e6';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(4, 0);
  ctx.lineTo(50, 0);
  ctx.moveTo(38, -10);
  ctx.lineTo(50, 0);
  ctx.lineTo(38, 10);
  ctx.stroke();
  ctx.restore();
}

export function draw(ctx, { kites, me, wind }) {
  const { canvas } = ctx;
  const scale = canvas.width / VIEW_WIDTH;
  const height = canvas.height / scale;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);

  const mine = kites.find((kite) => kite.id === me);
  const focus = mine ? kitePos(mine) : { x: (ROOFS * ROOF_GAP) / 2, y: 0 };
  const camX = focus.x - VIEW_WIDTH / 2;
  const camY = Math.max(0, focus.y + GROUND + 70 - height); // rise only when the kite nears the top
  const toScreen = ({ x, y }) => ({ x: x - camX, y: height - GROUND - y + camY });

  drawBackdrop(ctx, height, camX);
  drawRoofs(ctx, height, toScreen, kites);
  for (const kite of kites) {
    const kiteAt = toScreen(shownPos(kite, wind));
    const from = kite.down ? { x: kiteAt.x - wind * 30, y: kiteAt.y + 110 } : toScreen({ x: roofX(kite), y: 14 });
    ctx.strokeStyle = colour(kite);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(kiteAt.x, kiteAt.y);
    ctx.stroke();
  }
  for (const kite of kites) drawKite(ctx, kite, toScreen(shownPos(kite, wind)), kite.id === me);
  const crossed = kites.filter((kite) => kite.crossed);
  if (crossed.length === 2) drawSparks(ctx, toScreen(crossingPoint(...crossed)));
  drawWind(ctx, wind);
}
