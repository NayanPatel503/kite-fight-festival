import test from 'node:test';
import assert from 'node:assert/strict';
import { HIGHEST, LOWEST, MAX_LEN, WIDEST, newKite, spin, stepKite } from '../shared/flight.js';

const fly = (kite, input, seconds, wind = 0) => {
  kite.input = input;
  for (let i = 0; i < Math.round(seconds * 30); i++) stepKite(kite, wind);
  return kite;
};
const kite = (over) => Object.assign(newKite({ id: 'a', name: 'A', roof: 51 }), over);
const right = Math.PI / 2;

test('left alone, the nose keeps turning, and a click whirls it nearly all the way round in a second', () => {
  const idle = fly(kite(), {}, 1);
  assert.ok(idle.nose < -0.5 && idle.nose > -1.2);
  const spun = kite();
  spin(spun);
  fly(spun, {}, 1);
  assert.ok(spun.nose < -4 && spun.nose > -7, `${spun.nose}`);
  assert.equal(spun.len, 200);
});

test('a pull flies the kite where its nose points and shortens the string', () => {
  for (const side of [1, -1]) {
    const k = fly(kite({ nose: side * right, len: 300 }), { pull: true }, 1.5);
    assert.ok(k.a * side > 0.4, `${k.a}`);
    assert.ok(k.len < 200);
  }
  assert.ok(fly(kite({ nose: Math.PI, el: 1 }), { pull: true }, 1).el < 0.8);
});

test('three seconds of pulling lift a kite from the roofs to overhead', () => {
  assert.ok(fly(kite({ el: 0.2 }), { pull: true }, 3).el > 1.2);
});

test('a kite reaches both sides of the sky in front, and never goes behind me', () => {
  for (const side of [1, -1]) {
    const k = kite({ len: 500, nose: side * right });
    fly(k, { pull: true }, 6);
    assert.equal(k.a, side * WIDEST);
    assert.equal(k.va, 0);
  }
});

test('after a pull the kite glides on, then stops', () => {
  const k = fly(kite({ nose: right, len: 300 }), { pull: true }, 1);
  const atRelease = k.a;
  fly(k, {}, 1.5);
  assert.ok(k.a > atRelease + 0.1);
  assert.ok(Math.abs(k.va) < 0.15);
});

test('letting out string leaves the kite where it is in the sky, but further away', () => {
  const k = fly(kite(), { release: true }, 2, 1);
  assert.ok(Math.abs(k.a) < 0.1 && Math.abs(k.el - 0.5) < 0.15);
  assert.ok(k.len > 420);
});

test('a string at either limit counts as still', () => {
  assert.deepEqual([80, 0], (({ len, reel }) => [len, reel])(fly(kite(), { pull: true }, 10)));
  assert.deepEqual([MAX_LEN, 0], (({ len, reel }) => [len, reel])(fly(kite(), { release: true }, 10)));
});

test('a kite stays above the roofs and short of straight up', () => {
  for (const nose of [0, 0.3, 2, Math.PI]) {
    const k = kite({ nose });
    for (let i = 0; i < 300; i++) {
      fly(k, { pull: true }, 1 / 30, 1);
      assert.ok(k.el >= LOWEST && k.el <= HIGHEST && Number.isFinite(k.a));
    }
  }
});

test('an idle kite drifts back in front of me at a middling height', () => {
  const k = fly(kite({ a: 1, el: 1.2 }), {}, 60, 1);
  assert.ok(Math.abs(k.a) < 0.4 && Math.abs(k.el - 0.5) < 0.1);
});

test('a short pull arrests a flick and starts moving on the chosen heading', () => {
  const k = kite({ nose: right });
  spin(k);
  fly(k, { pull: true }, 0.1);
  assert.ok(Math.abs(k.nose - right) < 0.05);
  assert.ok(k.va > 0.2);
  assert.equal(k.spin, 0);
  fly(k, { release: true }, 0.2);
  assert.ok(k.reel > 0);
});
