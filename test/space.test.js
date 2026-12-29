import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_ANGLE, MAX_LEN, kitePos, newKite, roofX } from '../shared/flight.js';
import { H_FOV, cameraPose, crossingPoint, handSpot, onScreen, sameSpot, standPoint, stringPoint, toWorld } from '../client/space.js';

const kite = (roof, a, len) => Object.assign(newKite({ id: String(roof), name: 'K', roof }), { a, len });
const tipOf = (k) => { const p = kitePos(k); return toWorld(p.x, p.y); };
const anchorOf = (k) => toWorld(roofX(k), 0);
const wide = Math.tan((H_FOV * Math.PI) / 360);
const tall = wide * (330 / 844); // a wide phone with its address bar showing

const everyKite = function* () {
  for (let a = -MAX_ANGLE; a <= MAX_ANGLE; a += 0.125) for (let len = 80; len <= MAX_LEN; len += 40) yield kite(50, a, len);
};

test('a crossing is one point on both strings in 3D', () => {
  const [a, b] = [kite(48, 1, 300), kite(51, 0.1, 300)];
  const p = crossingPoint(a, b);
  const at = toWorld(p.x, p.y);
  for (const k of [a, b]) {
    const [from, to] = [anchorOf(k), tipOf(k)];
    const t = (at.y - from.y) / (to.y - from.y);
    assert.ok(t > 0 && t < 1);
    for (const axis of ['x', 'z']) assert.ok(Math.abs(from[axis] + (to[axis] - from[axis]) * t - at[axis]) < 1e-9);
  }
});

test('the camera keeps my kite in the middle, a little above centre', () => {
  for (const k of everyKite()) {
    const p = onScreen(cameraPose(k), tipOf(k));
    const where = `angle ${k.a.toFixed(2)}, length ${k.len}`;
    assert.ok(p.ahead > 0 && Math.abs(p.x) < 1e-9, where);
    assert.ok(p.y > 0 && p.y < tall * 0.6, where);
  }
});

test('letting string out takes my kite much further away', () => {
  const far = (len) => { const k = kite(50, 0, len); return onScreen(cameraPose(k), tipOf(k)).ahead; };
  assert.ok(far(MAX_LEN) > far(80) * 4);
});

test('my hands hold the string where it really is, unless that would be off to the side', () => {
  for (const k of everyKite()) {
    const cam = cameraPose(k);
    const { x, t } = handSpot(cam, k, -0.45 * tall);
    const where = `angle ${k.a.toFixed(2)}, length ${k.len}`;
    assert.ok(Math.abs(x) <= 0.25 && t > -0.5 && t < 1, where);
    const line = onScreen(cam, stringPoint(anchorOf(k), tipOf(k), null, t));
    assert.ok(Math.abs(line.y + 0.45 * tall) < 1e-9, where);
    if (Math.abs(line.x) < 0.25) assert.ok(Math.abs(line.x - x) < 1e-9, where);
  }
});

test('a string starts at the hand on screen and is close to the true line where strings meet', () => {
  const [me, k] = [kite(50, 0, 300), kite(52, -0.3, 400)];
  const cam = cameraPose(me);
  const [anchor, tip] = [anchorOf(k), tipOf(k)];
  const stand = standPoint(me, k);
  const hand = { ...stand, y: stand.y + 1.35 };
  const [seen, start] = [onScreen(cam, hand), onScreen(cam, stringPoint(anchor, tip, sameSpot(cam, hand, anchor), 0))];
  assert.ok(Math.abs(seen.x - start.x) < 1e-9 && Math.abs(seen.y - start.y) < 1e-9);
  assert.deepEqual(stringPoint(anchor, tip, sameSpot(cam, hand, anchor), 1), tip);
  const [drawn, exact] = [sameSpot(cam, hand, anchor), null].map((h) => onScreen(cam, stringPoint(anchor, tip, h, 0.5)));
  assert.ok(Math.hypot(drawn.x - exact.x, drawn.y - exact.y) < 0.01);
});

test('the players next to me stand in front of me, in view, and never move', () => {
  const me = kite(50, 0.1, 240);
  for (const roof of [48, 52]) {
    const p = onScreen(cameraPose(me), standPoint(me, kite(roof, 0, 200)));
    assert.ok(p.ahead > 5 && Math.abs(p.x) < wide && p.y < 0, `roof ${roof}`);
    assert.deepEqual(standPoint(me, kite(roof, 0, 200)), standPoint(kite(50, -1, 600), kite(roof, 1, 90)));
  }
});
