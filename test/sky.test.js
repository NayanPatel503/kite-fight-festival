import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@colyseus/sdk';

process.env.PORT = '25670';
const { server } = await import('../server/index.js');

const LIMIT = { timeout: 5000 };
const rooms = new Set();

async function join(name, design) {
  const room = await new Client('ws://localhost:25670').joinOrCreate('sky', { name, design });
  rooms.add(room);
  const watchers = new Set();
  room.onMessage('sky', (sky) => { for (const watch of [...watchers]) watch(sky); });
  room.onMessage('cut', () => {});
  room.onMessage('shout', () => {});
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

test('a tug darts my kite and turns its nose the other way', LIMIT, async () => {
  const room = await join('Asha');
  const before = room.mine(await room.until(() => true));
  room.send('tug');
  const after = room.mine(await room.until((sky) => room.mine(sky).len < 190));
  assert.equal(after.turn, -before.turn);
});

test('everyone sees the kite I picked, and a wrong pick falls back to the first', LIMIT, async () => {
  const [r1, r2, r3, r4] = [await join('A', 7), await join('B', 99), await join('C', 'x'), await join('D')];
  const sky = await r1.until((s) => s.kites.length === 4);
  assert.deepEqual([r1, r2, r3, r4].map((r) => r.mine(sky).design), [7, 0, 0, 0]);
});

test('everyone hears a shout, but only one every 3 seconds', LIMIT, async () => {
  const [r1, r2] = [await join('Asha'), await join('Ravi')];
  const heard = [];
  r2.onMessage('shout', (shout) => heard.push(shout));
  for (const bad of [99, -1, 'kapyo', null, 1.5]) r1.send('shout', bad);
  r1.send('shout', 2);
  r1.send('shout', 3);
  let seen = 0;
  await r2.until(() => ++seen > 4);
  assert.deepEqual(heard, [{ id: r1.sessionId, shout: 2 }]);
  await new Promise((resolve) => { setTimeout(resolve, 3000); });
  r1.send('shout', 3);
  seen = 0;
  await r2.until(() => ++seen > 4);
  assert.equal(heard.length, 2);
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
