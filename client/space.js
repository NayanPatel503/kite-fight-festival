import { roofX, kitePos } from '../shared/flight.js';

// World units per sky unit: sideways, up, and away from the player.
const [SIDE, UP, AWAY] = [0.12, 0.3, 0.45];
const BACK = 30; // the player looks out from behind and above the row where the strings start
const ABOVE = 7;
const LOOK_BELOW = 0.13; // radians the camera aims under the kite, so more of the city shows
export const EYE_HEIGHT = 3; // above the roof in the photo
export const H_FOV = 90;

// Kites fly in one flat sheet, so strings look crossed exactly when the rules say so.
export const toWorld = (x, y) => ({ x: x * SIDE, y: y * UP, z: -y * AWAY });

export function crossingPoint(a, b) {
  const [p, q] = [kitePos(a), kitePos(b)];
  const [ax, bx] = [roofX(a), roofX(b)];
  const [dx, ex] = [p.x - ax, q.x - bx];
  const t = ((bx - ax) * q.y) / (dx * q.y - p.y * ex);
  return { x: ax + dx * t, y: p.y * t };
}

// The eye stays put and only turns, so the photo and the people on it never slide apart. Yaw is positive to the right.
export function cameraPose(kite) {
  const tip = kitePos(kite);
  const target = toWorld(tip.x, tip.y);
  const [x, y, z] = [toWorld(roofX(kite), 0).x, ABOVE, BACK];
  const yaw = Math.atan2(target.x - x, z - target.z);
  const pitch = Math.atan2(target.y - y, Math.hypot(target.x - x, target.z - z)) - LOOK_BELOW;
  return { x, y, z, yaw, pitch };
}

// Where another player's feet are, seen from mine: in the direction of their string, on the photo's roof.
export function standPoint(mine, other) {
  const across = toWorld(roofX(other) - roofX(mine), 0).x;
  const turn = Math.atan2(across, BACK);
  const far = 13 + ((Math.abs(other.roof - mine.roof) / 2) * 2) % 3 * 2.5;
  return { x: toWorld(roofX(mine), 0).x + Math.sin(turn) * far, y: ABOVE - EYE_HEIGHT, z: BACK - Math.cos(turn) * far };
}

// A string starts in its flyer's hand and soon joins the true line, where the cutting happens.
export function stringPoint(anchor, tip, hand, t) {
  if (t === 1) return { ...tip };
  const loose = hand ? (1 - t) ** 5 : 0;
  const at = (i) => anchor[i] + (tip[i] - anchor[i]) * t + (hand ? (hand[i] - anchor[i]) * loose : 0);
  return { x: at('x'), y: at('y'), z: at('z') };
}

// The point that looks to be in the same spot as `p`, but is as far away as `like`.
export function sameSpot(cam, p, like) {
  const grow = onScreen(cam, like).ahead / onScreen(cam, p).ahead;
  const at = (i) => cam[i] + (p[i] - cam[i]) * grow;
  return { x: at('x'), y: at('y'), z: at('z') };
}

// Where my hands go: on my own string, at height `y` in the picture. `t` is how far along the string that is.
export function handSpot(cam, kite, y) {
  const tip = kitePos(kite);
  const [start, end] = [onScreen(cam, toWorld(roofX(kite), 0)), onScreen(cam, toWorld(tip.x, tip.y))];
  const up = (y - start.y) / (end.y - start.y);
  const x = start.x + (end.x - start.x) * up;
  return { x: Math.max(-0.25, Math.min(0.25, x)), t: (up * start.ahead) / (end.ahead - up * (end.ahead - start.ahead)) };
}

// Where a point appears: x and y are distances from the middle of the picture, one unit ahead of the eye.
export function onScreen({ x, y, z, yaw, pitch }, p) {
  const [dx, dy, dz] = [p.x - x, p.y - y, p.z - z];
  const level = dx * Math.sin(yaw) - dz * Math.cos(yaw);
  const ahead = level * Math.cos(pitch) + dy * Math.sin(pitch);
  return { x: (dx * Math.cos(yaw) + dz * Math.sin(yaw)) / ahead, y: (dy * Math.cos(pitch) - level * Math.sin(pitch)) / ahead, ahead };
}
