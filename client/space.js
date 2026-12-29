import { roofX, kitePos } from '../shared/flight.js';

// 1 world unit is about a metre; the sky is 100 rooftops, each 6 units wide.
const SCALE = 0.1;
const LEAN = 1.6; // how far the sheet of sky leans away from the roofs
export const ROOF_TOP = 12;
const HAND_HEIGHT = 1.4;
const BACK = 4.5; // camera distance behind the hands
export const H_FOV = 90;

// Kites fly in one flat sheet, so strings look crossed exactly when the rules say so.
export const toWorld = (x, y) => ({
  x: x * SCALE,
  y: ROOF_TOP + HAND_HEIGHT + y * SCALE,
  z: -y * SCALE * LEAN,
});

export function crossingPoint(a, b) {
  const [p, q] = [kitePos(a), kitePos(b)];
  const [ax, bx] = [roofX(a), roofX(b)];
  const [dx, ex] = [p.x - ax, q.x - bx];
  const t = ((bx - ax) * q.y) / (dx * q.y - p.y * ex);
  return { x: ax + dx * t, y: p.y * t };
}

// Behind the player's hands, turned most of the way to the kite. Yaw is positive to the right.
export function cameraPose(roof, kiteAt) {
  const hands = toWorld(roof, 0);
  const target = toWorld(kiteAt.x, kiteAt.y);
  const yaw = 0.8 * Math.atan2(target.x - hands.x, hands.z - target.z);
  const x = hands.x - Math.sin(yaw) * BACK;
  const z = hands.z + Math.cos(yaw) * BACK;
  const y = hands.y + 0.35;
  const pitch = 0.5 * Math.atan2(target.y - y, Math.hypot(target.x - x, target.z - z));
  return { x, y, z, yaw, pitch };
}
