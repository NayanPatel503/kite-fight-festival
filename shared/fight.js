import { crossing, knotOf } from './dome.js';
import { DT, MAX_REEL, REEL_IN, freshFlight } from './flight.js';
import { LINES, typeOf } from './gear.js';

const WEAR = 65; // strength lost per second to a string moving at full speed
const SWOOP = 22;
const REFILL = 10;
const APART = 0.28; // radians the kites must move apart, up and down, to unhook
const FREE_SECONDS = 1.2; // after unhooking, before the same two can hook again
const DOWN_SECONDS = 3;
const SAFE_SECONDS = 2;
const CREDIT_SECONDS = 2; // damage older than this earns no cut

// Whether two strings touch. People go by their own screen; against a computer flyer only the person's counts.
export function touch(a, b, meet = crossing) {
  if (a.bot && b.bot) return false; // they are here to fight the player, not each other
  if (a.bot) return !!meet(b, a);
  if (b.bot) return !!meet(a, b);
  return !!meet(a, b) || !!meet(b, a);
}

const canFight = (kite) => kite.down === 0 && kite.safe === 0 && !kite.running;

function countDown(kite, dt) {
  if (kite.down > 0) {
    kite.down = Math.max(0, kite.down - dt);
    if (kite.down === 0) Object.assign(kite, freshFlight(kite.roof), { safe: SAFE_SECONDS, recent: [] }, { was: undefined });
  } else {
    kite.safe = Math.max(0, kite.safe - dt);
  }
}

const gear = (kite, what) => typeOf(kite.design)[what] * LINES[kite.line][what];

// How hard a string saws: by moving through the hand, or by being pulled away to where its player points.
const effort = ({ input, reel, strain, grip }) => {
  if (!input.to) return reel < 0 ? -reel / REEL_IN : reel / MAX_REEL;
  return Math.max(strain, reel < 0 ? 1 : 0) * grip + (reel > 0 ? 0.25 : 0);
};
// Flying fast across another string bites at once.
const swoop = (kite) => (kite.input.to ? SWOOP * Math.min(1, Math.hypot(kite.va * Math.cos(kite.el), kite.ve) / 0.9) : 0);

const damage = (attacker, victim, dt) =>
  WEAR * (gear(attacker, 'cut') / gear(victim, 'guard')) * effort(attacker) * (victim.reel === 0 ? 1 : 0.5) * dt;

// Whoever did most damage lately gets the cut.
function topAttacker(recent) {
  const sums = new Map();
  for (const { by, amount } of recent) sums.set(by, (sums.get(by) ?? 0) + amount);
  return [...sums].reduce((best, next) => (next[1] > best[1] ? next : best))[0];
}

// Two strings that touch are hooked, and neither can pass through the other. They come apart only when the
// upper kite climbs away, the lower one drops away, or a string snaps.
function stepHook(a, b, fighting, dt) {
  const hook = a.hooks.get(b);
  const drop = () => { a.hooks.delete(b); b.hooks.delete(a); };
  if (!fighting) {
    if (hook) drop();
    return false;
  }
  const touching = () => touch(a, b);
  if (!hook) {
    if (!touching()) return false;
    const [over, under] = a.el >= b.el ? [a, b] : [b, a];
    const made = { over, under, gap: over.el - under.el, free: 0 };
    a.hooks.set(b, made);
    b.hooks.set(a, made);
    return true;
  }
  if (hook.free > 0) { // apart: one string is now clear above the other
    hook.free -= dt;
    if (hook.free <= 0 || !touching()) drop();
    return false;
  }
  const gap = hook.over.el - hook.under.el;
  hook.gap = Math.min(hook.gap, gap);
  if (gap - hook.gap > APART) {
    hook.free = FREE_SECONDS;
    return false;
  }
  // Hooked strings drag each other along.
  const together = (a.va + b.va) / 2;
  for (const kite of [a, b]) kite.va += (together - kite.va) * Math.min(1, dt * 3);
  const held = () => touch(a, b, knotOf);
  if (held()) return true;
  const [round, up] = ['a', 'el'].map((way) => (a[way] - a.was[way] + b[way] - b.was[way]) / 2);
  const move = (part) => { for (const kite of [a, b]) Object.assign(kite, { a: kite.was.a + round * part, el: kite.was.el + up * part }); };
  move(1);
  if (!held()) move(0);
  for (const kite of [a, b]) Object.assign(kite, { va: together, ve: (a.ve + b.ve) / 2 });
  return true;
}

export function stepFight(kites, dt = DT) {
  for (const kite of kites) {
    countDown(kite, dt);
    kite.was ??= { a: kite.a, el: kite.el };
    kite.pench = [];
    for (const entry of kite.recent) entry.age += dt;
    kite.recent = kite.recent.filter((entry) => entry.age < CREDIT_SECONDS);
    for (const other of kite.hooks.keys()) if (!kites.includes(other)) kite.hooks.delete(other);
  }

  // Add up all damage before applying any, so list order gives nobody an edge.
  const totals = new Map(kites.filter(canFight).map((kite) => [kite, 0]));
  const hit = (attacker, victim, first) => {
    const amount = damage(attacker, victim, dt) + (first ? swoop(attacker) : 0);
    if (!amount) return;
    totals.set(victim, totals.get(victim) + amount);
    victim.recent.push({ by: attacker, amount, age: 0 });
  };
  // shortcut: checks every pair, fine for 10 kites; limit to neighbours if a sky grows to 100
  for (let i = 0; i < kites.length; i++) {
    for (let j = i + 1; j < kites.length; j++) {
      const [a, b] = [kites[i], kites[j]];
      const first = !a.hooks.has(b);
      if (!stepHook(a, b, canFight(a) && canFight(b), dt)) continue;
      a.pench.push(b.id);
      b.pench.push(a.id);
      hit(a, b, first);
      hit(b, a, first);
    }
  }
  for (const kite of kites) kite.was = { a: kite.a, el: kite.el };

  const cuts = [];
  for (const [kite, total] of totals) {
    if (!kite.pench.length) {
      kite.str = Math.min(100, kite.str + REFILL * dt);
      continue;
    }
    kite.str = Math.max(0, kite.str - total);
    if (kite.str > 0) continue;
    kite.down = DOWN_SECONDS;
    kite.pench = [];
    const by = topAttacker(kite.recent);
    by.score += 1;
    cuts.push({ by: by.id, cut: kite.id });
  }
  return cuts;
}
