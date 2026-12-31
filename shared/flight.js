import { USUAL_LINE, typeOf } from './gear.js';

// Kites fly on the half of a dome in front of the rooftop. Angles are in radians: `a` goes round it (0 is straight ahead, positive is
// to the right) and `el` goes up it (0 is the horizon). String is in sky units.
export const DT = 1 / 30;
export const MIN_LEN = 80;
export const MAX_LEN = 1200;
export const MAX_REEL = 180;
export const LOWEST = 0.1;
export const HIGHEST = 1.36; // nearly overhead
export const WIDEST = Math.PI / 2; // to either side: the sky in front, not behind

export const REEL_IN = 90;
const REEL_ACCEL = 720;
const FLY_SPEED = 0.62; // how fast a pulled kite crosses the dome on 300 of string
const SPIN_SPEED = 7.4; // right after a click
const SPIN_FADE = 1.4;
const IDLE_SPIN = 0.8; // a slack kite's nose never stops turning
const REST = 0.5; // the height an idle kite settles at

const FOLLOW_SPEED = 0.95; // radians a second, when a kite flies to where its player points
const HOOKED = 0.25; // the part of that speed left while its string is caught on another

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// va, ve: speed round and up the dome. nose: where the kite points, from straight up, positive to the right.
// spin: extra turning after a click. taut: how hard the string drives the kite, 0 to 1.
// strain: how hard its player pulls away towards the point they want. grip: how well the string still cuts, 0 to 1; a long pull dulls it.
export const freshFlight = (roof) => ({
  a: (roof - 51) * 0.1, el: REST, va: 0, ve: 0, len: 200, reel: 0, str: 100, nose: 0, spin: 0, taut: 0, strain: 0, grip: 1,
});

export const newKite = ({ id, name, roof, design = 0, line = USUAL_LINE }) => ({
  id, name, roof, design, line, ...freshFlight(roof), score: 0, down: 0, safe: 2, pench: [], input: {}, recent: [], hooks: new Map(),
});

// A flick of the string: the kite whirls round until it is pulled.
export function spin(k) {
  k.spin = SPIN_SPEED;
}

// The simple way to fly: the kite goes to the point its player shows, `input.to`.
function follow(k, { pull, release, type, dt }) {
  const [right, up] = [(k.input.to.a - k.a) * Math.cos(k.el), k.input.to.el - k.el];
  const far = Math.hypot(right, up);
  const hooked = k.pench.length > 0;
  k.strain = release ? 0 : pull ? 1 : Math.min(1, far / 0.25);
  k.grip = clamp(k.grip + (hooked && k.strain > 0.3 ? -0.9 * k.strain : 3) * dt, 0.35, 1);

  const fastest = FOLLOW_SPEED * type.speed * (hooked ? HOOKED : 1) * (release ? 0.3 : 1) * (300 / clamp(k.len, 150, 720)) ** 0.25;
  const speed = far ? Math.min(fastest, far * 5) / far : 0;
  const ease = Math.min(1, dt * 7);
  k.va += ((right * speed) / Math.max(0.25, Math.cos(k.el)) - k.va) * ease;
  k.ve += (up * speed - (release ? 0.08 : 0) - k.ve) * ease;
  k.a = clamp(k.a + k.va * dt, -WIDEST, WIDEST);
  k.el = clamp(k.el + k.ve * dt, LOWEST, HIGHEST);
  k.taut += (k.strain - k.taut) * Math.min(1, dt * 8);
  k.spin = 0;
  // It points where it flies, and upright when it hangs still.
  const turn = (far > 0.05 ? Math.atan2(right, up) : 0) - k.nose;
  k.nose += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 8 * type.turn);
}

export function stepKite(k, wind, dt = DT) {
  const type = typeOf(k.design);
  const pull = !!k.input.pull;
  const release = !!k.input.release && !pull;

  const wanted = pull ? -REEL_IN : release ? MAX_REEL : 0;
  k.reel += clamp(wanted - k.reel, -REEL_ACCEL * dt, REEL_ACCEL * dt);
  k.len = clamp(k.len + k.reel * dt, MIN_LEN, MAX_LEN);
  if (k.len === MIN_LEN || k.len === MAX_LEN) k.reel = 0;

  if (k.input.to) return follow(k, { pull, release, type, dt });

  // A taut string holds the nose still and drives the kite where it points; a slack one lets it turn.
  // Catch the heading on the first tug. Tension and translation still build progressively.
  const tensionRate = pull ? 13 : release ? 9 : 4;
  k.taut += ((pull ? 1 : 0) - k.taut) * (1 - Math.exp(-dt * tensionRate));
  if (pull) k.spin = 0;
  k.nose -= (IDLE_SPIN + k.spin) * type.turn * (1 - k.taut) * dt;
  k.spin *= Math.exp(-SPIN_FADE * dt);

  const slack = 1 - k.taut;
  const loose = Math.max(0, k.reel) / MAX_REEL;
  const speed = k.taut * type.speed * FLY_SPEED * Math.sqrt(300 / clamp(k.len, 150, 720));
  const round = (speed * Math.sin(k.nose)) / Math.cos(k.el) - k.a * 0.03 * wind * slack; // the wind blows straight ahead
  const up = speed * Math.cos(k.nose) + ((REST - k.el) * 0.06 - loose * 0.03 * wind) * slack;
  const ease = 1 - Math.exp(-dt * (pull ? 7 : release ? 3.8 : 2.2)); // glides on for a moment after a pull
  k.va += (round - k.va) * ease;
  k.ve += (up - k.ve) * ease;
  k.a = clamp(k.a + k.va * dt, -WIDEST, WIDEST);
  if (Math.abs(k.a) === WIDEST) k.va = 0;
  k.el = clamp(k.el + k.ve * dt, LOWEST, HIGHEST);
  if (k.el === LOWEST || k.el === HIGHEST) k.ve = 0;
}
