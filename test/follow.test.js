import test from 'node:test';
import assert from 'node:assert/strict';
import { LOWEST, WIDEST, newKite, stepKite } from '../shared/flight.js';
import { stepFight } from '../shared/fight.js';

const kite = (id, over) => Object.assign(newKite({ id, name: id, roof: 50 }), { safe: 0 }, over);
const fly = (k, input, seconds) => {
  k.input = input;
  for (let i = 0; i < Math.round(seconds * 30); i++) stepKite(k, 1);
  return k;
};

test('the kite goes to where I point, quickly, and stays there', () => {
  for (const to of [{ a: 0.9, el: 1 }, { a: -0.9, el: 0.2 }]) {
    const k = kite('a', { a: 0, el: 0.6 });
    fly(k, { to }, 0.3);
    assert.ok(Math.abs(k.a) > 0.05 && Math.abs(k.a) < 0.5, `${k.a}`);
    fly(k, { to }, 2.2);
    assert.ok(Math.hypot(k.a - to.a, k.el - to.el) < 0.03, `${k.a} ${k.el}`);
    assert.ok(Math.abs(k.nose) < 0.3); // upright again
  }
});

test('it points where it flies, and never leaves the sky', () => {
  const k = fly(kite('a', { a: 0, el: 0.6 }), { to: { a: 1.5, el: 0.6 } }, 0.6);
  assert.ok(Math.abs(k.nose - Math.PI / 2) < 0.3);
  fly(k, { to: { a: 9, el: -9 } }, 9);
  assert.deepEqual([k.a, k.el], [WIDEST, LOWEST]);
});

test('holding lets string out and the kite nearly stops', () => {
  const k = fly(kite('a', { a: 0, el: 0.6 }), { to: { a: 1, el: 0.6 }, release: true }, 1);
  assert.ok(k.len > 320);
  assert.ok(k.a < 0.35);
});

// My string caught on a still one; returns the seconds it takes me to cut it with this rhythm.
function cutTime(input) {
  const me = kite('me', { a: 0, el: 0.6 });
  const other = kite('b', { roof: 52, a: -0.4, el: 0.6, bot: true });
  for (let i = 0; i < 400; i++) {
    me.input = input(i / 30, me);
    // Held in place, so only the rhythm counts.
    stepKite(me, 0);
    Object.assign(me, { a: 0, el: 0.6, va: 0, ve: 0 });
    if (stepFight([me, other]).length) return i / 30;
  }
  return Infinity;
}
const away = (now, me) => ({ to: { a: me.a + 0.5, el: me.el } });

test('pull, let go, pull again cuts faster than one long pull, and doing nothing cuts nothing', () => {
  const long = cutTime(away);
  const rhythm = cutTime((now, me) => (now % 0.9 < 0.65 ? away(now, me) : { to: { a: me.a, el: me.el }, release: true }));
  assert.ok(rhythm < long * 0.8, `${rhythm} ${long}`);
  assert.ok(rhythm > 1, `${rhythm}`);
  assert.equal(cutTime((now, me) => ({ to: { a: me.a, el: me.el } })), Infinity);
});

test('swooping fast across a string bites at once', () => {
  const strength = (va) => {
    const other = kite('b', { roof: 52, a: -0.4, el: 0.6, bot: true });
    stepFight([kite('me', { a: 0, el: 0.6, va, input: { to: { a: 0, el: 0.6 } } }), other]);
    return other.str;
  };
  assert.ok(strength(1) < strength(0) - 15);
});
