// Where things are, seen from the player's eye, which is the middle of the dome. x is right, y is up, z is behind.
const SIZE = 0.54; // world units per unit of string
export const EYE = 3; // above the roof
export const HAND_BELOW = 0.5; // my own string hangs this far below my kite, then ends in my hand
const RIVAL_HANDS = 1.35; // above their feet

const cross = (p, q) => ({ x: p.y * q.z - p.z * q.y, y: p.z * q.x - p.x * q.z, z: p.x * q.y - p.y * q.x });
const dot = (p, q) => p.x * q.x + p.y * q.y + p.z * q.z;
const times = (p, n) => ({ x: p.x * n, y: p.y * n, z: p.z * n });

export const towards = (a, el) => ({ x: Math.sin(a) * Math.cos(el), y: Math.sin(el), z: -Math.cos(a) * Math.cos(el) });
// When a kite goes where its player points, the picture turns only part of the way after it, so it also moves on screen.
// `lift` is how far above the middle of the picture it is, as an angle.
export const FOLLOW_TURN = 0.5;
export const lift = (el) => 0.37 * (Math.max(0, (el - 0.1) / 1.26) ** 0.6 - 0.15);
const HAND_DROP = 0.3; // my hand is this far below the middle
// The direction in which I see the lower end of my string, in my hand.
export const handAt = ({ a, el, input }) => (input?.to ? towards(a * FOLLOW_TURN, el - lift(el) - HAND_DROP) : towards(a, el - HAND_BELOW));

export const kitePos = (kite) => times(towards(kite.a, kite.el), kite.len * SIZE);

// The town is a grid of houses, and I stand on the one in the middle. x and z are the size of a plot.
export const PLOT = { x: 10.5, z: 12 };
// The houses other flyers stand on, nearest first: how many to the side, and how many ahead.
const SEATS = [[1, 1], [2, 1], [1, 2], [2, 2], [3, 1], [3, 2], [1, 3], [2, 3], [3, 3]];
export const isSeat = (i, j) => SEATS.some(([x, z]) => Math.abs(i) === x && -j === z);

// Where another flyer's feet are, on the roof in front of me.
export function standPoint(me, other) {
  const apart = other.roof - me.roof;
  const [x, z] = SEATS[Math.min(SEATS.length, Math.max(1, Math.round(Math.abs(apart) / 2))) - 1];
  return { x: Math.sign(apart) * x * PLOT.x, y: -EYE, z: -z * PLOT.z };
}
export function handsOf(me, other) {
  const feet = standPoint(me, other);
  return { ...feet, y: feet.y + RIVAL_HANDS };
}

const within = (p, at, q, normal) => dot(cross(p, at), normal) > 0 && dot(cross(at, q), normal) > 0;

// The direction in which I see the other string cross mine, or null. This is exactly what is on my screen.
export function crossing(me, other) {
  const [low, high] = [handAt(me), towards(me.a, me.el)];
  const [from, to] = [handsOf(me, other), kitePos(other)];
  const [mine, theirs] = [cross(low, high), cross(from, to)];
  let at = cross(mine, theirs);
  const size = Math.sqrt(dot(at, at));
  if (size < 1e-9) return null;
  at = times(at, (dot(at, low) + dot(at, high) > 0 ? 1 : -1) / size);
  return within(low, at, high, mine) && within(from, at, to, theirs) ? at : null;
}

const STRETCH = 0.44; // radians two hooked kites can be pulled apart past the point where their strings would part
// Where two hooked strings hold each other. Pulled apart, each runs from its kite to this knot and back to its hand.
export function knotOf(me, other) {
  const straight = crossing(me, other);
  if (straight) return straight;
  for (let part = 0.02; part <= STRETCH / 2; part += 0.02) {
    for (const way of [part, -part]) {
      const at = crossing({ ...me, a: me.a + way }, { ...other, a: other.a - way });
      if (at) return at;
    }
  }
  return null;
}
