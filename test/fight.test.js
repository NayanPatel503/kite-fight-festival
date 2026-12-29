import test from 'node:test';
import assert from 'node:assert/strict';
import { newKite } from '../shared/flight.js';
import { stepFight, stringsCross } from '../shared/fight.js';

// A leans across B's upright string.
const pair = () => {
  const a = Object.assign(newKite({ id: 'a', name: 'A', roof: 0 }), { a: 1, len: 300, safe: 0 });
  const b = Object.assign(newKite({ id: 'b', name: 'B', roof: 3 }), { len: 300, safe: 0 });
  return [a, b];
};
const run = (kites, seconds) => {
  const cuts = [];
  for (let i = 0; i < Math.round(seconds * 30); i++) cuts.push(...stepFight(kites));
  return cuts;
};

test('crossing is detected both ways round', () => {
  const [a, b] = pair();
  assert.equal(stringsCross(a, b), true);
  assert.equal(stringsCross(b, a), true);
  a.a = -1;
  assert.equal(stringsCross(a, b), false);
});

test('two still strings do no damage', () => {
  const kites = pair();
  run(kites, 5);
  assert.deepEqual(kites.map((k) => k.str), [100, 100]);
  assert.equal(kites[0].crossed, true);
});

for (const reel of [140, -140]) {
  test(`a string moving at ${reel} cuts a still one`, () => {
    const kites = pair();
    kites[0].reel = reel;
    assert.deepEqual(run(kites, 1.4), [{ by: 'a', cut: 'b' }]);
    assert.equal(kites[0].score, 1);
    assert.equal(kites[0].str, 100);
  });
}

test('both strings snapping in one step scores for both', () => {
  const kites = pair();
  kites.forEach((k) => { k.reel = 140; });
  assert.equal(run(kites, 1.4).length, 0);
  assert.equal(run(kites, 1.4).length, 2);
  assert.deepEqual(kites.map((k) => k.score), [1, 1]);
});

test('the attacker doing most damage gets the cut', () => {
  const [a, b] = pair();
  const c = Object.assign(newKite({ id: 'c', name: 'C', roof: 6 }), { a: -1, len: 300, safe: 0, reel: 70 });
  a.reel = 140;
  assert.deepEqual(run([c, b, a], 1).filter((cut) => cut.cut === 'b'), [{ by: 'a', cut: 'b' }]);
});

test('a cut kite returns after 3 seconds and is safe for 2', () => {
  const kites = pair();
  kites[0].reel = 140;
  run(kites, 1.4);
  run(kites, 2.5);
  assert.ok(kites[1].down > 0);
  run(kites, 1);
  assert.equal(kites[1].down, 0);
  assert.equal(kites[1].str, 100);
  assert.ok(kites[1].safe > 0);
  assert.equal(run(kites, 1).length, 0);
  assert.equal(kites[1].str, 100);
});

test('strength refills when nothing is crossing', () => {
  const kites = pair();
  kites[0].a = -1;
  kites[1].str = 50;
  run(kites, 1);
  assert.ok(Math.abs(kites[1].str - 60) < 0.01);
});
