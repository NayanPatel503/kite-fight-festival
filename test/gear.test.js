import test from 'node:test';
import assert from 'node:assert/strict';
import { DESIGNS, outline } from '../client/designs.js';
import { openStages } from '../client/menu.js';
import { DESIGN_COUNT, typeIndex } from '../shared/gear.js';
import { MAX_REEL, newKite, stepKite } from '../shared/flight.js';
import { stepFight } from '../shared/fight.js';
import { STAGES } from '../shared/stages.js';

test('every kite has a type, and the painted kites match the count the server checks', () => {
  assert.equal(DESIGNS.length, DESIGN_COUNT);
  assert.deepEqual([0, 11, 12, 17, 18, 23].map(typeIndex), [0, 0, 1, 1, 2, 2]);
});

test('every outline stays inside its painted square', () => {
  for (const design of [0, 12, 18]) {
    for (let t = 0; t <= 1; t += 0.05) for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      for (const v of outline(design, sx * t, sy * (1 - t))) assert.ok(Math.abs(v) <= 1, `${design} ${v}`);
    }
  }
});

test('a racer flies further than a patang, and a tukkal less', () => {
  const [patang, racer, tukkal] = [0, 12, 18].map((design) => {
    const kite = newKite({ id: 'a', name: 'A', roof: 50, design });
    Object.assign(kite, { a: 0, nose: 1.2, input: { pull: true } });
    for (let i = 0; i < 25; i++) stepKite(kite, 0);
    return kite.a;
  });
  assert.ok(racer > patang && patang > tukkal && tukkal > 0, `${racer} ${patang} ${tukkal}`);
});

// Two crossed strings; only `a` moves.
function wear(a, b) {
  const kites = [
    newKite({ id: 'a', name: 'A', roof: 50, ...a }), newKite({ id: 'b', name: 'B', roof: 52, ...b }),
  ];
  Object.assign(kites[0], { a: 0, el: 0.6, reel: MAX_REEL, safe: 0 });
  Object.assign(kites[1], { a: -0.4, el: 0.6, safe: 0 });
  stepFight(kites);
  return 100 - kites[1].str;
}

test('a sharp string cuts faster, and cotton and tukkals hold out longer', () => {
  const usual = wear({}, {});
  assert.ok(usual > 0);
  assert.ok(wear({ line: 2 }, {}) > usual);
  assert.ok(wear({}, { line: 2 }) > usual);
  assert.ok(wear({}, { line: 0 }) < usual);
  assert.ok(wear({}, { design: 18 }) < usual);
});

test('clearing a stage opens the next, up to the last', () => {
  assert.equal(openStages(0), 1);
  assert.equal(openStages(2), 3);
  assert.equal(openStages(99), STAGES.length);
});
