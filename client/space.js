import { roofX, kitePos } from '../shared/flight.js';

const SCALE = 0.07; // world units (about metres) per sky unit
const LEAN = 1.6; // how far the sheet of sky leans away from the roofs
const BACK = 18; // the player looks out from behind and above the row of roofs
const ABOVE = 2.6;
export const H_FOV = 90;

// Kites fly in one flat sheet, so strings look crossed exactly when the rules say so.
export const toWorld = (x, y) => ({ x: x * SCALE, y: y * SCALE, z: -y * SCALE * LEAN });

export function crossingPoint(a, b) {
  const [p, q] = [kitePos(a), kitePos(b)];
  const [ax, bx] = [roofX(a), roofX(b)];
  const [dx, ex] = [p.x - ax, q.x - bx];
  const t = ((bx - ax) * q.y) / (dx * q.y - p.y * ex);
  return { x: ax + dx * t, y: p.y * t };
}

// The eye stays put and only turns, so the city photo behind never slides. Yaw is positive to the right.
export function cameraPose(kite) {
  const tip = kitePos(kite);
  const target = toWorld(tip.x, tip.y);
  const [x, y, z] = [toWorld(roofX(kite), 0).x, ABOVE, BACK];
  const yaw = 0.7 * Math.atan2(target.x - x, z - target.z);
  const pitch = 0.5 * Math.atan2(target.y - y, Math.hypot(target.x - x, target.z - z)) - 0.03;
  return { x, y, z, yaw, pitch };
}

const axes = ({ yaw, pitch }) => ({
  right: [Math.cos(yaw), 0, Math.sin(yaw)],
  up: [-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), Math.cos(yaw) * Math.sin(pitch)],
  ahead: [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)],
});
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// Where a point appears: x and y are distances from the middle of the picture, one unit ahead of the eye.
export function onScreen(cam, p) {
  const { right, up, ahead } = axes(cam);
  const d = [p.x - cam.x, p.y - cam.y, p.z - cam.z];
  const depth = dot(d, ahead);
  return { x: dot(d, right) / depth, y: dot(d, up) / depth, ahead: depth };
}

// The hands sit close to the eye, on the player's string carried on past its start, so the
// string they hold covers the real one exactly. `tall` is half the picture height.
export function handPoint(cam, kite, tall) {
  const tip = kitePos(kite);
  const start = onScreen(cam, toWorld(roofX(kite), 0));
  const end = onScreen(cam, toWorld(tip.x, tip.y));
  const [dx, dy] = [start.x - end.x, start.y - end.y];
  const down = dy < -1e-6 ? (-0.42 * tall - end.y) / dy : Infinity;
  const sideways = Math.abs(dx) > 1e-6 ? (Math.sign(dx) * 0.6 - end.x) / dx : Infinity;
  const t = Math.min(down, sideways);
  const [x, y] = [end.x + dx * t, end.y + dy * t];
  const { right, up, ahead } = axes(cam);
  const at = (i) => (right[i] * x + up[i] * y + ahead[i]) * 1.05;
  return { x: cam.x + at(0), y: cam.y + at(1), z: cam.z + at(2) };
}
