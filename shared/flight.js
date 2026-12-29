// Distances are in sky units, angles in radians from straight up (positive is right).
export const DT = 1 / 30;
export const ROOF_GAP = 60;
export const MIN_LEN = 80;
export const MAX_LEN = 12 * ROOF_GAP;
export const MAX_REEL = 140;
export const MAX_ANGLE = 1.25;

const REEL_ACCEL = 500;
const TUG_ACCEL = 1200;
const TUG_SECONDS = 0.3;
const TURN_SPEED = 2.4; // how fast a slack kite's nose goes round
const PULL_SPEED = 320;
const TUG_SPEED = 560;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// a: string angle, va: its speed, nose: where the kite points, turn: which way the nose goes round
export const freshFlight = () => ({ a: 0, va: 0, len: 200, reel: 0, str: 100, nose: 0, turn: 1, tug: 0 });

export const newKite = ({ id, name, roof, design = 0 }) => ({
  id, name, roof, design, ...freshFlight(), score: 0, down: 0, safe: 2, crossed: false, input: {}, recent: [],
});

export const roofX = (kite) => kite.roof * ROOF_GAP;

export const kitePos = (kite) => ({
  x: roofX(kite) + kite.len * Math.sin(kite.a),
  y: kite.len * Math.cos(kite.a),
});

// A sharp pull: the kite darts, then its nose goes round the other way.
export function tug(k) {
  k.tug = TUG_SECONDS;
  k.turn = -k.turn;
}

export function stepKite(k, wind, dt = DT) {
  const { pull, release } = k.input;
  const tugging = k.tug > 0;
  k.tug = Math.max(0, k.tug - dt);

  const wanted = tugging ? -MAX_REEL : (!!release - !!pull) * MAX_REEL;
  const accel = (tugging ? TUG_ACCEL : REEL_ACCEL) * dt;
  k.reel += clamp(wanted - k.reel, -accel, accel);
  k.len = clamp(k.len + k.reel * dt, MIN_LEN, MAX_LEN);
  if (k.len === MIN_LEN || k.len === MAX_LEN) k.reel = 0;

  // A tight string holds the nose still and drives the kite where it points; a slack one lets it turn.
  const tight = Math.max(0, -k.reel) / MAX_REEL;
  const loose = Math.max(0, k.reel) / MAX_REEL;
  k.nose += k.turn * TURN_SPEED * (1 - tight) * dt;
  const speed = tight * (tugging ? TUG_SPEED : PULL_SPEED);
  const swing = (speed * Math.sin(k.nose - k.a)) / Math.max(160, k.len)
    + wind * (0.06 + 0.2 * loose)
    - k.a * 0.15; // lift
  k.va += (swing - k.va) * Math.min(1, dt * 9);
  k.a = clamp(k.a + k.va * dt, -MAX_ANGLE, MAX_ANGLE);
  if (Math.abs(k.a) === MAX_ANGLE) k.va = 0;
}
