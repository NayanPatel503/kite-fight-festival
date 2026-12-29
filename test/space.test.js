import test from 'node:test';
import assert from 'node:assert/strict';
import { kitePos, newKite, roofX } from '../shared/flight.js';
import { H_FOV, cameraPose, crossingPoint, toWorld } from '../client/space.js';

const kite = (roof, a, len) => Object.assign(newKite({ id: String(roof), name: 'K', roof }), { a, len });

test('a crossing is one point on both strings in 3D', () => {
  const [a, b] = [kite(48, 1, 300), kite(51, 0.1, 300)];
  const p = crossingPoint(a, b);
  const at = toWorld(p.x, p.y);
  for (const k of [a, b]) {
    const from = toWorld(roofX(k), 0);
    const tip = kitePos(k);
    const to = toWorld(tip.x, tip.y);
    const t = (at.y - from.y) / (to.y - from.y);
    assert.ok(t > 0 && t < 1);
    for (const axis of ['x', 'z']) assert.ok(Math.abs(from[axis] + (to[axis] - from[axis]) * t - at[axis]) < 1e-9);
  }
});

test('my kite and my hands are always in view on a wide phone', () => {
  const halfWide = (H_FOV * Math.PI) / 360;
  const halfTall = Math.atan(Math.tan(halfWide) * (330 / 844));
  for (let a = -1.4; a <= 1.4; a += 0.1) {
    for (let len = 80; len <= 480; len += 40) {
      const k = kite(50, a, len);
      const tip = kitePos(k);
      const cam = cameraPose(roofX(k), tip);
      for (const target of [toWorld(tip.x, tip.y), toWorld(roofX(k), 0)]) {
        const [dx, dy, dz] = [target.x - cam.x, target.y - cam.y, target.z - cam.z];
        // Into camera space: undo the turn, then the tilt.
        const side = dx * Math.cos(cam.yaw) + dz * Math.sin(cam.yaw);
        const flat = dx * Math.sin(cam.yaw) - dz * Math.cos(cam.yaw);
        const ahead = flat * Math.cos(cam.pitch) + dy * Math.sin(cam.pitch);
        const up = dy * Math.cos(cam.pitch) - flat * Math.sin(cam.pitch);
        const where = `angle ${a.toFixed(1)}, length ${len}`;
        assert.ok(ahead > 0, where);
        assert.ok(Math.abs(side / ahead) < Math.tan(halfWide) * 0.9, where);
        assert.ok(Math.abs(up / ahead) < Math.tan(halfTall) * 0.95, where);
      }
    }
  }
});
