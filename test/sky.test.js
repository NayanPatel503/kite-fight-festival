import { currentSettings, useSettings } from '../shared/stages.js';
import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Client } from '@colyseus/sdk';
import { matchMaker } from 'colyseus';

process.env.PORT = '25670';
process.env.SETTINGS_FILE = path.join(mkdtempSync(path.join(tmpdir(), 'kite-')), 'settings.json');
const { server } = await import('../server/index.js');

const LIMIT = { timeout: 5000 };
const rooms = new Set();

async function join(name, design) {
  const room = await new Client('ws://localhost:25670').joinOrCreate('sky', { name, design });
  rooms.add(room);
  const watchers = new Set();
  room.onMessage('sky', (sky) => { for (const watch of [...watchers]) watch(sky); });
  room.onMessage('cut', () => {});
  // Resolves with the first sky message that satisfies `wanted`.
  room.until = (wanted) => new Promise((resolve) => {
    const watch = (sky) => {
      if (!wanted(sky)) return;
      watchers.delete(watch);
      resolve(sky);
    };
    watchers.add(watch);
  });
  room.mine = (sky) => sky.kites.find((k) => k.id === room.sessionId);
  return room;
}

const leave = async (room) => {
  rooms.delete(room);
  await room.leave();
};

afterEach(() => Promise.all([...rooms].map(leave)));
after(() => server.gracefullyShutdown(false));

test('ten players share a sky, each on their own roof, and the next gets a new one', LIMIT, async () => {
  const ten = [];
  for (let i = 0; i < 10; i++) ten.push(await join(`P${i}`));
  assert.equal(new Set(ten.map((r) => r.roomId)).size, 1);
  const sky = await ten[0].until((s) => s.kites.length === 10);
  assert.equal(new Set(sky.kites.map((k) => k.roof)).size, 10);
  assert.equal('recent' in sky.kites[0], false);
  assert.notEqual((await join('Late')).roomId, ten[0].roomId);
});

test('both players see both names', LIMIT, async () => {
  const both = (sky) => sky.kites.length === 2;
  const [r1, r2] = [await join('Asha'), await join('Ravi')];
  for (const sky of await Promise.all([r1.until(both), r2.until(both)])) {
    assert.deepEqual(sky.kites.map((k) => k.name).sort(), ['Asha', 'Ravi']);
    assert.equal(sky.wind, 1);
    assert.equal('input' in sky.kites[0], false);
  }
});

test('holding release lengthens my string', LIMIT, async () => {
  const room = await join('Asha');
  room.send('input', { release: true });
  await room.until((sky) => room.mine(sky).len > 220);
});

test('my kite goes to the point I send, and a point outside the sky is pulled back in', LIMIT, async () => {
  const room = await join('Asha');
  room.send('input', { to: { a: 99, el: 0.9 } });
  const mine = room.mine(await room.until((s) => room.mine(s)?.a > 0.7));
  assert.ok(mine.a <= Math.PI / 2);
  room.send('input', { to: { a: 'x', el: null } });
  assert.ok(room.mine(await room.until((s) => s.kites.length)).el > 0);
});

test('nobody can run while no kite is falling', LIMIT, async () => {
  const room = await join('Asha');
  room.send('run', true);
  const from = (await room.until((s) => s.kites.length)).time;
  assert.ok(!room.mine(await room.until((s) => s.time > from + 200)).running);
});

test('a spin whirls my kite round', LIMIT, async () => {
  const room = await join('Asha');
  const before = room.mine(await room.until(() => true)).nose;
  room.send('spin');
  await room.until((sky) => room.mine(sky).nose < before - 3);
});

test('everyone sees the kite I picked, and a wrong pick falls back to the first', LIMIT, async () => {
  const [r1, r2, r3, r4] = [await join('A', 7), await join('B', 99), await join('C', 'x'), await join('D')];
  const sky = await r1.until((s) => s.kites.length === 4);
  assert.deepEqual([r1, r2, r3, r4].map((r) => r.mine(sky).design), [7, 0, 0, 0]);
});

test('a player whose connection drops is hidden, then gets the same kite back', LIMIT, async () => {
  const [r1, r2] = [await join('Asha'), await join('Ravi', 5)];
  await r1.until((sky) => sky.kites.length === 2);
  Object.assign(r2.reconnection, { minUptime: 0, backoff: () => 500 });
  const back = new Promise((resolve) => { r2.onReconnect(resolve); });
  r2.leave(false);
  await r1.until((sky) => sky.kites.length === 1);
  await back;
  const sky = await r1.until((s) => s.kites.length === 2);
  const { name, design, roof, safe } = r2.mine(sky);
  assert.deepEqual([name, design, roof], ['Ravi', 5, 52]);
  assert.ok(safe > 1.5);
});

test('every update carries the server time', LIMIT, async () => {
  const room = await join('Asha');
  const first = await room.until(() => true);
  const next = await room.until(() => true);
  assert.ok(Math.abs(next.time - first.time - 1000 / 15) < 1);
});

test('empty and malformed input means no buttons', LIMIT, async () => {
  const room = await join('Asha');
  for (const bad of [undefined, null, 'x', 7, { pull: {} }, { release: 'yes' }]) room.send('input', bad);
  let seen = 0;
  const sky = await room.until(() => ++seen > 8);
  assert.equal(room.mine(sky).len, 200);
});

test('when a player leaves, their kite goes, scores stay, and the place opens', LIMIT, async () => {
  const [r1, r2] = [await join('Asha'), await join('Ravi')];
  await r1.until((sky) => sky.kites.length === 2);
  const alone = r1.until((sky) => sky.kites.length === 1);
  await leave(r2);
  assert.equal(r1.mine(await alone).score, 0);
  const r3 = await join('Meena');
  assert.equal(r3.roomId, r1.roomId);
  const sky = await r1.until((s) => s.kites.length === 2);
  assert.notEqual(sky.kites[0].roof, sky.kites[1].roof);
});

test('the big library files are served compressed', LIMIT, async () => {
  for (const path of ['/colyseus.js', '/three/three.module.js', '/three/three.core.js']) {
    const res = await fetch(`http://localhost:25670${path}`, { headers: { connection: 'close', 'accept-encoding': 'gzip' } });
    assert.equal(res.status, 200, path);
    assert.match(res.headers.get('content-type'), /javascript/, path);
    assert.equal(res.headers.get('content-encoding'), 'gzip', path);
  }
});

test('server cleans and limits player names before broadcasting', LIMIT, async () => {
  const a = await join('  A\u202Esha\n12345678901😀 ');
  const b = await join({ name: 'invalid' });
  const c = await join('  ');
  const sky = await a.until((s) => s.kites.length === 3);
  assert.equal(a.mine(sky).name, 'Asha12345678901');
  assert.equal(b.mine(sky).name, 'Player');
  assert.equal(c.mine(sky).name, 'Player');
});

test('late joiners share the original landscape and wind until a new room opens', LIMIT, async (t) => {
  const saved = currentSettings();
  t.after(() => useSettings(saved));
  const a = await join('Asha');
  const settings = currentSettings();
  settings.multiplayer = 'kutch';
  settings.stages.kutch.wind = 0;
  settings.stages.sunset.wind = 2;
  useSettings(settings);
  const b = await join('Ravi');
  assert.equal(a.roomId, b.roomId);
  const old = await b.until(() => true);
  assert.equal(old.photo, 'sunset');
  assert.equal(old.wind, 1);
  await leave(a);
  await leave(b);
  const c = await join('Mehul');
  const fresh = await c.until(() => true);
  assert.equal(fresh.photo, 'kutch');
  assert.equal(fresh.wind, 0);
});

test('a round starts with the second player, ends with a result, and the next one starts from 0', LIMIT, async (t) => {
  const saved = currentSettings();
  t.after(() => useSettings(saved));
  const a = await join('Asha');
  const here = matchMaker.getLocalRoomById(a.roomId);
  const from = await a.until(() => true);
  const later = await a.until((s) => s.time > from.time + 1200);
  assert.deepEqual([later.left, later.next], [300, 0]); // alone, so the clock waits
  here.kites.get(a.sessionId).score = 4;
  const b = await join('Ravi');
  assert.equal(a.mine(await a.until((s) => s.left < 300)).score, 0);

  here.kites.get(b.sessionId).score = 2;
  here.left = 0.1;
  const over = await a.until((s) => s.next > 0);
  assert.deepEqual([over.left, b.mine(over).score], [0, 2]);
  useSettings({ ...saved, minutes: 2 });
  here.next = 0.1;
  const fresh = await a.until((s) => !s.next);
  assert.deepEqual([fresh.left, b.mine(fresh).score, b.mine(fresh).str], [120, 0, 100]);
});
