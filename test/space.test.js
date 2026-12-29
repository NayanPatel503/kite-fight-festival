import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_ANGLE, kitePos, newKite, roofX } from '../shared/flight.js';
import { H_FOV, cameraPose, crossingPoint, handPoint, onScreen, toWorld } from '../client/space.js';

const kite = (roof, a, len) => Object.assign(newKite({ id: String(roof), name: 'K', roof }), { a, len });
const tipOf = (k) => { const p = kitePos(k); return toWorld(p.x, p.y); };
const standOf = (k) => toWorld(roofX(k), 0);
const wide = Math.tan((H_FOV * Math.PI) / 360);
const tall = wide * (330 / 844); // a wide phone with its address bar showing

const everyKite = function* () {
  for (let a = -MAX_ANGLE; a <= MAX_ANGLE; a += 0.125) for (let len = 80; len <= 480; len += 40) yield kite(50, a, len);
};

test('a crossing is one point on both strings in 3D', () => {
  const [a, b] = [kite(48, 1, 300), kite(51, 0.1, 300)];
  const p = crossingPoint(a, b);
  const at = toWorld(p.x, p.y);
  for (const k of [a, b]) {
    const [from, to] = [standOf(k), tipOf(k)];
    const t = (at.y - from.y) / (to.y - from.y);
    assert.ok(t > 0 && t < 1);
    for (const axis of ['x', 'z']) assert.ok(Math.abs(from[axis] + (to[axis] - from[axis]) * t - at[axis]) < 1e-9);
  }
});

test('my kite is always in view', () => {
  for (const k of everyKite()) {
    const p = onScreen(cameraPose(k), tipOf(k));
    const where = `angle ${k.a.toFixed(2)}, length ${k.len}`;
    assert.ok(p.ahead > 0 && Math.abs(p.x) < wide * 0.9 && Math.abs(p.y) < tall * 0.9, where);
  }
});

test('my hands are in view and exactly in line with my string', () => {
  for (const k of everyKite()) {
    const cam = cameraPose(k);
    const [hand, stand, tip] = [handPoint(cam, k, tall), standOf(k), tipOf(k)].map((p) => onScreen(cam, p));
    const where = `angle ${k.a.toFixed(2)}, length ${k.len}`;
    assert.ok(Math.abs(hand.x) < wide * 0.8 && Math.abs(hand.y) < tall, where);
    const bend = (stand.x - hand.x) * (tip.y - hand.y) - (stand.y - hand.y) * (tip.x - hand.x);
    assert.ok(Math.abs(bend) < 1e-9, where);
  }
});

test('the players next to me stand in front of me, in view', () => {
  const me = kite(50, 0.3, 240);
  for (const roof of [48, 52]) {
    const p = onScreen(cameraPose(me), standOf(kite(roof, 0, 200)));
    assert.ok(Math.abs(p.x) < wide * 0.9 && p.y < 0 && p.y > -tall, `roof ${roof}`);
  }
});
