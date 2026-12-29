// Distances are in sky units, angles in radians from straight up (positive is right).
export const DT = 1 / 30;
export const ROOF_GAP = 60;
export const ROOFS = 100;
export const VIEW_WIDTH = 20 * ROOF_GAP;
export const MIN_LEN = 80;
export const MAX_LEN = 8 * ROOF_GAP;
export const MAX_REEL = 140;

const REEL_ACCEL = 350;
const STEER = 1.4;
const MAX_ANGLE = 1.4;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const freshFlight = () => ({ a: 0, va: 0, len: 200, reel: 0, str: 100 });

export const newKite = ({ id, name, roof }) => ({
  id, name, roof, ...freshFlight(), score: 0, down: 0, safe: 2, crossed: false, input: {}, recent: [],
});

export const roofX = (kite) => kite.roof * ROOF_GAP;

export const kitePos = (kite) => ({
  x: roofX(kite) + kite.len * Math.sin(kite.a),
  y: kite.len * Math.cos(kite.a),
});

export function stepKite(k, wind, dt = DT) {
  const { left, right, pull, release } = k.input;

  const wanted = (!!release - !!pull) * MAX_REEL;
  k.reel += clamp(wanted - k.reel, -REEL_ACCEL * dt, REEL_ACCEL * dt);
  k.len = clamp(k.len + k.reel * dt, MIN_LEN, MAX_LEN);
  if (k.len === MIN_LEN || k.len === MAX_LEN) k.reel = 0;

  const pulling = Math.max(0, -k.reel) / MAX_REEL;
  const releasing = Math.max(0, k.reel) / MAX_REEL;
  const turn = (!!right - !!left) * STEER
    + wind * (0.15 + 0.35 * releasing)
    - clamp(k.a / 0.1, -1, 1) * 0.9 * pulling;
  k.va += (turn - k.va) * Math.min(1, dt * 5);
  k.a = clamp(k.a + k.va * dt, -MAX_ANGLE, MAX_ANGLE);
  if (Math.abs(k.a) === MAX_ANGLE) k.va = 0;
}
