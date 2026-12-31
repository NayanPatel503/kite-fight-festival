import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client } from '@colyseus/sdk';
import { matchMaker } from 'colyseus';
import { STAGES } from '../shared/stages.js';
import { newKite, stepKite } from '../shared/flight.js';
import { fly, newFlyer } from '../server/flyer.js';

process.env.PORT = '25671';
process.env.SETTINGS_FILE = join(mkdtempSync(join(tmpdir(), 'kite-')), 'settings.json');
const { server } = await import('../server/index.js');
after(() => server.gracefullyShutdown(false));

async function enter(stage) {
  const room = await new Client('ws://localhost:25671').create('festival', { name: 'Asha', stage });
  const inbox = { cleared: [], cut: [] };
  for (const type of Object.keys(inbox)) room.onMessage(type, (message) => inbox[type].push(message));
  const sky = await new Promise((resolve) => { room.onMessage('sky', resolve); });
  return { room, inbox, sky, sky2: () => matchMaker.getLocalRoomById(room.roomId) };
}
const soon = () => new Promise((resolve) => { setTimeout(resolve, 200); });

test('a stage fills the sky with its flyers, and nobody else can join it', { timeout: 5000 }, async () => {
  const [a, b] = [await enter(1), await enter(1)];
  assert.equal(a.sky.kites.length, STAGES[1].rivals + 1);
  assert.equal(new Set(a.sky.kites.map((k) => k.roof)).size, a.sky.kites.length);
  assert.equal(a.sky.wind, STAGES[1].wind);
  assert.equal(a.sky.left, null); // no clock here
  assert.notEqual(a.room.roomId, b.room.roomId);
  await Promise.all([a.room.leave(), b.room.leave()]);
});

test('a stage that does not exist becomes the first', { timeout: 5000 }, async () => {
  for (const bad of [99, 'x', null]) {
    const { room, sky } = await enter(bad);
    assert.equal(sky.kites.length, STAGES[0].rivals + 1);
    await room.leave();
  }
});

test('reaching the target clears the stage once', { timeout: 5000 }, async () => {
  const { room, inbox, sky2 } = await enter(0);
  const here = sky2();
  const cut = { by: room.sessionId, cut: 'flyer-0' };
  here.player.score = STAGES[0].target - 1;
  here.onCut(cut);
  await soon();
  assert.equal(inbox.cleared.length, 0);
  here.player.score++;
  here.onCut(cut);
  here.onCut(cut);
  await soon();
  assert.deepEqual(inbox.cleared, [{ stage: 0 }]);
  await room.leave();
});

test('a flyer keeps moving about, and a sharp one fights back sooner', () => {
  const kite = newKite({ id: 'f', name: 'F', roof: 50 });
  const mind = newFlyer();
  const [round, up] = [[], []];
  for (let i = 0; i < 40 * 30; i++) {
    fly(kite, mind, null, 0.5, 1 / 30);
    stepKite(kite, 1);
    round.push(kite.a);
    up.push(kite.el);
  }
  assert.ok(Math.max(...round) - Math.min(...round) > 0.5);
  assert.ok(Math.max(...up) - Math.min(...up) > 0.2);

  const reaction = (skill) => {
    const me = Object.assign(newKite({ id: 'p', name: 'P', roof: 50 }), { a: 0, el: 0.6, safe: 0 });
    const flyer = Object.assign(newKite({ id: 'f', name: 'F', roof: 52 }), { a: -0.4, el: 0.6, safe: 0 });
    const thoughts = newFlyer();
    for (let i = 1; i < 300; i++) {
      flyer.pench = [me.id];
      fly(flyer, thoughts, me, skill, 1 / 30, () => 0.1);
      if (flyer.input.pull || flyer.input.release) return i;
    }
    return Infinity;
  };
  assert.ok(reaction(1) < reaction(0) && reaction(0) < 300);
});
