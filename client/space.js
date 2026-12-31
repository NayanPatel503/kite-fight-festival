import { FOLLOW_TURN, lift, towards } from '../shared/dome.js';
import { HIGHEST, LOWEST, WIDEST } from '../shared/flight.js';

export const STROKE = 0.34; // seconds from one grip of the pulling hand to the next
// Grips made after pulling for this long, as a number that grows evenly. The left hand first has to come in, so it starts part way.
export const strokesOf = (pulled) => (pulled ? pulled / STROKE + 0.6 : 0);
export const H_FOV = 90;
export const KITE_AT = 0.5; // how far above the middle of the picture my kite stays; 1 is the top edge

// The eye stays put and only turns, with my kite always in the same spot. `tall` is half the picture's height, one unit ahead.
export const cameraPose = (kite, tall) => ({ yaw: kite.a, pitch: kite.el - Math.atan(KITE_AT * tall) });

// How close a rival's kite looks to mine: 1 right beside it, 0 across the sky.
export function nearness(mine, other) {
  const [p, q] = [towards(mine.a, mine.el), towards(other.a, other.el)];
  const apart = Math.acos(Math.min(1, p.x * q.x + p.y * q.y + p.z * q.z));
  return Math.max(0, Math.min(1, (0.45 - apart) / 0.2));
}

// How far I tilt my head: into the turn while the view catches up with my kite, and a little when it stands to one side.
export const leanOf = (behind, a) => Math.max(-0.13, Math.min(0.13, -behind * 0.7 - Math.sin(a) * 0.05));

// Where a point appears: x and y are distances from the middle of the picture, one unit ahead of the eye.
export function onScreen({ yaw, pitch }, { x, y, z }) {
  const level = x * Math.sin(yaw) - z * Math.cos(yaw);
  const ahead = level * Math.cos(pitch) + y * Math.sin(pitch);
  return { x: (x * Math.cos(yaw) + z * Math.sin(yaw)) / ahead, y: (y * Math.cos(pitch) - level * Math.sin(pitch)) / ahead, ahead };
}

// The picture while my kite follows the mouse: it turns part of the way, and more of it when zoomed in.
export const followPose = ({ a, el }, zoom = 1) => ({ yaw: a * (1 - (1 - FOLLOW_TURN) / zoom), pitch: el - lift(el) / zoom });

// Where in the sky the kite must be to appear at this point of the picture. The point is measured as in onScreen.
export function pointAt({ x, y }, zoom = 1) {
  let [a, el] = [0, 0.6];
  for (let i = 0; i < 30; i++) {
    const { yaw, pitch } = followPose({ a, el }, zoom);
    const level = Math.cos(pitch) - y * Math.sin(pitch);
    a = Math.max(-WIDEST, Math.min(WIDEST, yaw + Math.atan2(x, level)));
    el = Math.max(LOWEST, Math.min(HIGHEST, Math.atan2(Math.sin(pitch) + y * Math.cos(pitch), Math.hypot(x, level))));
  }
  return { a, el };
}
