import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_ANGLE, newKite, kitePos, stepKite, tug } from '../shared/flight.js';

const fly = (kite, input, seconds, wind = 0) => {
  kite.input = input;
  for (let i = 0; i < Math.round(seconds * 30); i++) stepKite(kite, wind);
  return kitePos(kite);
};
const kite = (over) => Object.assign(newKite({ id: 'a', name: 'A', roof: 0 }), over);

test('left alone, the nose keeps turning', () => {
  const k = kite();
  fly(k, {}, 1);
  assert.ok(k.nose > 1);
});

test('pull flies the kite where its nose points and shortens the string', () => {
  const right = kite({ nose: Math.PI / 2, len: 300 });
  assert.ok(fly(right, { pull: true }, 0.7).x > 80);
  assert.ok(right.len < 260);
  const left = kite({ nose: -Math.PI / 2, len: 300 });
  assert.ok(fly(left, { pull: true }, 0.7).x < -80);
});

test('pull with the nose up makes a leaning kite climb', () => {
  const k = kite({ a: 1.1, len: 300 });
  const before = kitePos(k).y;
  assert.ok(fly(k, { pull: true }, 0.8).y > before + 25);
});

test('a tug is a short dart that then turns the nose the other way', () => {
  const k = kite({ nose: Math.PI / 2, len: 300 });
  tug(k);
  assert.ok(fly(k, {}, 0.5).x > 30);
  assert.ok(k.len < 300);
  const nose = k.nose;
  fly(k, {}, 0.5);
  assert.ok(k.nose < nose);
});

test('release lets the wind carry the kite further than idling', () => {
  const idle = fly(kite(), {}, 1, 1).x;
  const released = fly(kite(), { release: true }, 1, 1).x;
  assert.ok(released > idle * 3);
});

test('a string at either limit counts as still', () => {
  const short = kite();
  fly(short, { pull: true }, 10);
  assert.deepEqual([short.len, short.reel], [80, 0]);
  const long = kite();
  fly(long, { release: true }, 10);
  assert.deepEqual([long.len, long.reel], [720, 0]);
});

test('an idle kite settles in the sky instead of sliding to the edge', () => {
  const k = kite();
  fly(k, {}, 60, 1);
  assert.ok(k.a > 0 && k.a < 0.8);
});

test('a kite never goes below the roofs', () => {
  const k = kite({ nose: Math.PI * 0.6 });
  assert.ok(fly(k, { pull: true }, 10, 1).y > 0);
  assert.ok(k.a <= MAX_ANGLE);
});

test('a player who times their tugs can reach both sides of the sky', () => {
  for (const side of [-1, 1]) {
    const k = kite({ len: 300 });
    let seconds = 0;
    let lettingOut = false;
    while (k.a * side < 0.9 && seconds < 12) {
      // Tug whenever the nose points roughly at the wanted side; when short of string, let some out.
      if (k.len < 170) lettingOut = true;
      if (k.len > 300) lettingOut = false;
      if (!lettingOut && k.tug === 0 && Math.sin(k.nose) * side > 0.8) tug(k);
      k.input = { release: lettingOut };
      stepKite(k, 1);
      seconds += 1 / 30;
    }
    assert.ok(seconds < 12, `side ${side} took ${seconds.toFixed(1)} s`);
  }
});
