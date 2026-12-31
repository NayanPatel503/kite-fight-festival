import test from 'node:test';
import assert from 'node:assert/strict';
import { HAND_BELOW, kitePos, standPoint, towards } from '../shared/dome.js';
import { HIGHEST, LOWEST, MAX_LEN, newKite } from '../shared/flight.js';
import { H_FOV, KITE_AT, cameraPose, followPose, leanOf, nearness, onScreen, pointAt } from '../client/space.js';

const kite = (roof, over) => Object.assign(newKite({ id: String(roof), name: 'K', roof }), over);
const wide = Math.tan((H_FOV * Math.PI) / 360);
const SCREENS = { computer: wide * (9 / 16), phone: wide * (330 / 844) };

test('my kite is always in the same spot on screen, wherever it flies', () => {
  for (const tall of Object.values(SCREENS)) {
    for (let a = -4; a <= 4; a += 0.4) for (let el = LOWEST; el <= HIGHEST; el += 0.2) {
      const k = kite(50, { a, el });
      const p = onScreen(cameraPose(k, tall), kitePos(k));
      assert.ok(p.ahead > 0 && Math.abs(p.x) < 1e-9 && Math.abs(p.y - KITE_AT * tall) < 1e-9, `${a} ${el}`);
    }
  }
});

test('my string counts from my kite down to about where my hand is on screen', () => {
  for (const [screen, tall] of Object.entries(SCREENS)) {
    const k = kite(50, { a: 0.7, el: 0.8 });
    const p = onScreen(cameraPose(k, tall), towards(k.a, k.el - HAND_BELOW));
    assert.ok(Math.abs(p.x) < 1e-9);
    assert.ok(p.y / tall < -0.3 && p.y / tall > -0.95, `${screen} ${p.y / tall}`);
  }
});

test('letting string out takes my kite much further away', () => {
  const far = (len) => Math.hypot(...Object.values(kitePos(kite(50, { len }))));
  assert.ok(far(MAX_LEN) > far(80) * 4);
});

test('the players next to me stand on the roof in front of me, and never move', () => {
  const me = kite(50, { a: 0, el: 0.4 });
  for (const roof of [48, 52]) {
    const p = onScreen(cameraPose(me, SCREENS.computer), standPoint(me, kite(roof)));
    assert.ok(p.ahead > 5 && Math.abs(p.x) < wide && p.y < 0, `roof ${roof}`);
    assert.deepEqual(standPoint(me, kite(roof)), standPoint(kite(50, { a: -1 }), kite(roof, { a: 1, len: 90 })));
  }
});

test('the kite ends up under the mouse, anywhere it can fly', () => {
  for (const zoom of [1, 2]) for (const x of [-0.8, 0, 0.5]) for (const y of [0, 0.15, 0.28]) {
    const spot = { x: x / zoom, y: y / zoom };
    const to = pointAt(spot, zoom);
    const seen = onScreen(followPose(to, zoom), towards(to.a, to.el));
    if (Math.abs(to.a) < 1.55 && to.el > LOWEST && to.el < HIGHEST) assert.ok(Math.hypot(seen.x - spot.x, seen.y - spot.y) < 0.02, `${zoom} ${x} ${y} ${seen.x} ${seen.y}`);
  }
  assert.ok(pointAt({ x: 1, y: 0.1 }).a > 1.3 && pointAt({ x: -1, y: 0.1 }).a < -1.3);
  assert.ok(pointAt({ x: 0, y: 0.5 }).el > 1.3);
  assert.equal(pointAt({ x: 0, y: -0.3 }).el, LOWEST);
});

test('only kites close to mine stand out', () => {
  const mine = kite(50, { a: 0.4, el: 0.7 });
  assert.equal(nearness(mine, mine), 1);
  assert.equal(nearness(mine, kite(52, { a: 0.5, el: 0.75 })), 1);
  assert.equal(nearness(mine, kite(52, { a: 1.4, el: 0.7 })), 0);
  const between = nearness(mine, kite(52, { a: 0.4, el: 0.35 }));
  assert.ok(between > 0 && between < 1);
});

test('the view tilts into a turn, but never far', () => {
  assert.ok(leanOf(0.1, 0) < 0 && leanOf(-0.1, 0) > 0);
  assert.ok(Math.abs(leanOf(0, 0)) < 1e-9);
  for (const behind of [-9, 9]) assert.ok(Math.abs(leanOf(behind, 1)) <= 0.13);
});
