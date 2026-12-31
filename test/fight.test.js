import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_REEL, newKite, stepKite } from '../shared/flight.js';
import { stepFight, touch } from '../shared/fight.js';
import { crossing, handsOf, kitePos, knotOf, towards } from '../shared/dome.js';

// Where to put a kite so that its string crosses the middle one's, or stays clear of it.
const [ACROSS, CLEAR] = [{ a: -0.4, el: 0.6 }, { a: 1.2, el: 0.6 }];
const kite = (id, roof, over) => Object.assign(newKite({ id, name: id, roof }), { safe: 0 }, over);
// B is in the middle, and the computer flyer A lies across its string.
const pair = () => [kite('a', 52, { ...ACROSS, bot: true }), kite('b', 50, { a: 0, el: 0.6 })];
const run = (kites, seconds) => {
  const cuts = [];
  for (let i = 0; i < Math.round(seconds * 30); i++) cuts.push(...stepFight(kites));
  return cuts;
};
// Flies the kites for real, with their own input.
const play = (kites, seconds, each = () => {}) => {
  for (let i = 0; i < Math.round(seconds * 30); i++) {
    kites.forEach((k) => stepKite(k, 0));
    stepFight(kites);
    each();
  }
};
// Flown by hand in a straight line, whatever the wind and string do.
const push = (k, a, el) => { k.a += a; k.el += el; };

test('a crossing is where I see it: below my kite, on the other string', () => {
  const [a, b] = pair();
  const at = crossing(b, a);
  assert.ok(at);
  assert.ok(Math.abs(Math.atan2(at.x, -at.z)) < 1e-9); // straight below my kite
  const height = Math.asin(at.y);
  assert.ok(height < 0.6 && height > 0.1);
  // On the plane through my eye and the other string.
  const [p, q] = [handsOf(b, a), kitePos(a)];
  const flat = at.x * (p.y * q.z - p.z * q.y) + at.y * (p.z * q.x - p.x * q.z) + at.z * (p.x * q.y - p.y * q.x);
  assert.ok(Math.abs(flat) < 1e-6);
  assert.equal(crossing(b, kite('a', 52, CLEAR)), null);
  assert.ok(towards(Math.PI, 0).z > 0.99);
});

test('against a computer flyer only what the person sees counts, and computers leave each other alone', () => {
  const [a, b] = pair();
  assert.equal(touch(a, b), true);
  assert.equal(touch(b, a), true);
  assert.equal(touch({ ...a, ...CLEAR }, b), false);
  assert.equal(touch(a, { ...b, bot: true }), false);
});

test('strings that meet are hooked, and both kites know it', () => {
  const kites = pair();
  run(kites, 0.1);
  assert.deepEqual(kites.map((k) => k.pench), [['b'], ['a']]);
});

test('a hooked string never passes through the other, however hard a kite is flown sideways', () => {
  for (const way of [1, -1]) {
    const [a, b] = pair();
    a.el = 0.5; // level kites would only touch with their tips
    run([a, b], 0.1);
    for (let i = 0; i < 90; i++) {
      push(a, 0.02 * way, 0);
      stepFight([a, b]);
      assert.deepEqual(b.pench, ['a'], `way ${way} step ${i}`);
      assert.ok(touch(a, b, knotOf), `way ${way} step ${i}`);
    }
    if (way === 1) assert.ok(b.a > 0.1, 'the other kite is dragged along');
  }
});

test('the upper kite gets out by climbing, and the lower one by dropping', () => {
  for (const [who, up] of [['a', 0.02], ['b', -0.02]]) {
    const [a, b] = pair();
    Object.assign(a, { el: 0.7 }); // a is the upper one
    run([a, b], 0.1);
    assert.deepEqual(b.pench, ['a']);
    let steps = 0;
    while (b.pench.length && steps < 60) { push(who === 'a' ? a : b, 0, up); stepFight([a, b]); steps++; }
    assert.ok(steps > 3 && steps < 25, `${who} took ${steps}`);
    assert.equal(run([a, b], 0.5).length, 0);
    assert.deepEqual(b.pench, []);
  }
});

test('the upper kite dropping, or the lower one climbing a little, does not let go', () => {
  for (const [who, up] of [['a', -0.01], ['b', 0.01]]) {
    const [a, b] = pair();
    Object.assign(a, { el: 0.7 });
    run([a, b], 0.1);
    for (let i = 0; i < 10; i++) { push(who === 'a' ? a : b, 0, up); stepFight([a, b]); }
    assert.deepEqual(b.pench, ['a'], who);
  }
});

test('left alone, a pench holds', () => {
  const kites = pair();
  play(kites, 4);
  assert.deepEqual(kites[1].pench, ['a']);
});

test('two still strings do no damage', () => {
  const kites = pair();
  run(kites, 5);
  assert.deepEqual(kites.map((k) => k.str), [100, 100]);
});

for (const reel of [MAX_REEL, -90]) {
  test(`a string moving at ${reel} cuts a still one in under two seconds, but not at once`, () => {
    const kites = pair();
    kites[0].reel = reel;
    assert.deepEqual(run(kites, 1), []);
    assert.deepEqual(run(kites, 0.8), [{ by: 'a', cut: 'b' }]);
    assert.equal(kites[0].score, 1);
    assert.equal(kites[0].str, 100);
    assert.deepEqual(kites.map((k) => k.pench), [[], []]);
  });
}

test('both strings snapping in one step scores for both', () => {
  const kites = pair();
  kites.forEach((k) => { k.reel = MAX_REEL; });
  assert.equal(run(kites, 2.5).length, 0);
  assert.equal(run(kites, 1).length, 2);
  assert.deepEqual(kites.map((k) => k.score), [1, 1]);
});

test('the attacker doing most damage gets the cut', () => {
  const [a, b] = pair();
  const c = kite('c', 48, { a: 0.4, el: 0.6, reel: 70, bot: true });
  a.reel = MAX_REEL;
  assert.deepEqual(run([c, b, a], 1.8).filter((cut) => cut.cut === 'b'), [{ by: 'a', cut: 'b' }]);
});

test('a cut kite returns after 3 seconds, is safe for 2, and hooks nobody meanwhile', () => {
  const kites = pair();
  kites[0].reel = MAX_REEL;
  run(kites, 1.8);
  run(kites, 2);
  assert.ok(kites[1].down > 0);
  run(kites, 1.2);
  assert.equal(kites[1].down, 0);
  assert.equal(kites[1].str, 100);
  assert.ok(kites[1].safe > 0);
  Object.assign(kites[1], { a: 0, el: 0.6 });
  assert.equal(run(kites, 1).length, 0);
  assert.deepEqual([kites[1].str, kites[1].pench], [100, []]);
});

test('strength refills when nothing is hooked', () => {
  const kites = pair();
  Object.assign(kites[0], CLEAR);
  kites[1].str = 50;
  run(kites, 1);
  assert.ok(Math.abs(kites[1].str - 60) < 0.01);
});

test('a player who leaves lets go of the string', () => {
  const [a, b] = pair();
  run([a, b], 0.1);
  run([b], 0.1);
  assert.deepEqual([b.pench, b.hooks.size], [[], 0]);
});

test('old damage earns no cut', () => {
  const [a, b] = pair();
  const c = kite('c', 48, { a: 0.4, el: 0.6, bot: true });
  a.reel = MAX_REEL;
  run([a, b, c], 1);
  a.reel = 0;
  run([a, b, c], 2.2);
  c.reel = MAX_REEL;
  assert.deepEqual(run([a, b, c], 1), [{ by: 'c', cut: 'b' }]);
});

test('hooked strings can be pulled apart a little and still hold, at a knot between the kites', () => {
  const [a, b] = pair();
  a.el = 0.5;
  run([a, b], 0.1);
  for (let i = 0; i < 25; i++) { push(b, -0.02, 0); stepFight([a, b]); }
  assert.deepEqual(b.pench, ['a']);
  assert.equal(crossing(b, a), null);
  assert.ok(knotOf(b, a));
});
