import { DT, MAX_REEL, freshFlight, kitePos, roofX } from './flight.js';

const WEAR = 80; // strength lost per second to a string moving at full speed
const REFILL = 10;
const DOWN_SECONDS = 3;
const SAFE_SECONDS = 2;
const CREDIT_SECONDS = 2; // damage older than this earns no cut

// Which side of the line p->q the point r is on.
const side = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);

export function stringsCross(kiteA, kiteB) {
  const a0 = { x: roofX(kiteA), y: 0 };
  const b0 = { x: roofX(kiteB), y: 0 };
  const a1 = kitePos(kiteA);
  const b1 = kitePos(kiteB);
  return side(a0, a1, b0) * side(a0, a1, b1) < 0
    && side(b0, b1, a0) * side(b0, b1, a1) < 0;
}

const canFight = (kite) => kite.down === 0 && kite.safe === 0;

function countDown(kite, dt) {
  if (kite.down > 0) {
    kite.down = Math.max(0, kite.down - dt);
    if (kite.down === 0) Object.assign(kite, freshFlight(), { safe: SAFE_SECONDS, recent: [] });
  } else {
    kite.safe = Math.max(0, kite.safe - dt);
  }
}

const damage = (attacker, victim, dt) =>
  WEAR * (Math.abs(attacker.reel) / MAX_REEL) * (victim.reel === 0 ? 1 : 0.5) * dt;

// Whoever did most damage lately gets the cut.
function topAttacker(recent) {
  const sums = new Map();
  for (const { by, amount } of recent) sums.set(by, (sums.get(by) ?? 0) + amount);
  return [...sums].reduce((best, next) => (next[1] > best[1] ? next : best))[0];
}

export function stepFight(kites, dt = DT) {
  for (const kite of kites) countDown(kite, dt);

  // Add up every crossing before applying any, so list order gives nobody an edge.
  const fighters = kites.filter(canFight);
  const totals = new Map(fighters.map((kite) => [kite, 0]));
  for (const kite of kites) {
    kite.crossed = false;
    for (const entry of kite.recent) entry.age += dt;
    kite.recent = kite.recent.filter((entry) => entry.age < CREDIT_SECONDS);
  }
  const hit = (attacker, victim) => {
    const amount = damage(attacker, victim, dt);
    if (!amount) return;
    totals.set(victim, totals.get(victim) + amount);
    victim.recent.push({ by: attacker, amount, age: 0 });
  };
  // shortcut: checks every pair, fine for 10 kites; limit to neighbours if a sky grows to 100
  for (let i = 0; i < fighters.length; i++) {
    for (let j = i + 1; j < fighters.length; j++) {
      const [a, b] = [fighters[i], fighters[j]];
      if (!stringsCross(a, b)) continue;
      a.crossed = b.crossed = true;
      hit(a, b);
      hit(b, a);
    }
  }

  const cuts = [];
  for (const [kite, total] of totals) {
    if (!kite.crossed) {
      kite.str = Math.min(100, kite.str + REFILL * dt);
      continue;
    }
    kite.str = Math.max(0, kite.str - total);
    if (kite.str > 0) continue;
    kite.down = DOWN_SECONDS;
    kite.crossed = false;
    const by = topAttacker(kite.recent);
    by.score += 1;
    cuts.push({ by: by.id, cut: kite.id });
  }
  return cuts;
}
