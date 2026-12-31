import test from 'node:test';
import assert from 'node:assert/strict';
import { FALL_SECONDS, canCatch, floorOf, isGone, loosePos, newLoose, newRunner, stepRunner } from '../shared/loot.js';
import { HOUSES, MY_FLOOR, STREET, floorAt } from '../shared/town.js';
import { newKite } from '../shared/flight.js';
import { STAGES } from '../shared/stages.js';

const DT = 1 / 30;
const cutKite = (a) => Object.assign(newKite({ id: 'k', name: 'K', roof: 50 }), { a, el: 0.6, len: 300 });

test('a cut kite floats from where it was onto a roof', () => {
  const kite = cutKite(0.4);
  const loose = newLoose(kite, floorAt);
  assert.ok(Math.hypot(loosePos(loose).x - loose.from.x, loosePos(loose).z - loose.from.z) < 0.01);
  loose.age = FALL_SECONDS;
  const end = loosePos(loose);
  assert.ok(Math.abs(end.y - floorAt(end.x, end.z) - 0.4) < 0.01 && end.y > STREET + 8);
  loose.age += 11;
  assert.ok(isGone(loose));
});

test('a runner who falls in the lane is back on the last roof', () => {
  const r = newRunner(Math.PI / 2);
  let lowest = 0;
  for (let i = 0; i < 150; i++) {
    // Stops in the middle of the lane and drops.
    stepRunner(r, { go: r.x < 4.4 }, DT, floorAt);
    lowest = Math.min(lowest, r.y);
    if (r.x > 5) break;
  }
  assert.ok(r.y > STREET + 7);
});

// Runs straight at the kite, jumping whenever there is no roof a little way ahead, or a wall.
function chase(loose, floor) {
  const r = newRunner(0);
  for (let t = 0; !isGone(loose); t += DT) {
    loose.age += DT;
    const at = loosePos(loose);
    const off = Math.atan2(at.x - r.x, -(at.z - r.z)) - r.yaw;
    const turn = Math.max(-1, Math.min(1, Math.atan2(Math.sin(off), Math.cos(off)) * 3));
    const ahead = floor(r.x + Math.sin(r.yaw) * 0.9, r.z - Math.cos(r.yaw) * 0.9);
    stepRunner(r, { turn, go: Math.hypot(at.x - r.x, at.z - r.z) > 1, jump: Math.abs(ahead - r.y) > 1.2 }, DT, floor);
    if (canCatch(r, loose)) return t;
  }
  return null;
}

test('a good runner catches most kites, in town and in the desert', () => {
  for (const stage of [STAGES[0], STAGES.find((s) => s.ground)]) {
    const floor = floorOf(stage);
    let caught = 0;
    for (let i = 0; i < 40; i++) if (chase(newLoose(cutKite((i / 39 - 0.5) * 2.4), floor), floor) !== null) caught++;
    assert.ok(caught >= 34, `${stage.name} ${caught}`);
  }
});

test('I start on my own roof', () => {
  assert.equal(floorAt(0, 0), MY_FLOOR);
  assert.equal(HOUSES.filter((h) => h.mine).length, 1);
});
