import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client } from '@colyseus/sdk';
import { openSettings } from '../server/settings.js';
import { STAGES, currentSettings, useSettings } from '../shared/stages.js';

process.env.PORT = '25674';
const file = process.env.SETTINGS_FILE = join(mkdtempSync(join(tmpdir(), 'kite-')), 'settings.json');
const { log } = console;
let printed = '';
console.log = (line) => { printed += line; };
const { server } = await import('../server/index.js');
console.log = log;
after(() => server.gracefullyShutdown(false));
const first = printed.match(/Password for \/admin: (\w+)/)[1];

const url = 'http://localhost:25674';
const ask = async (body) => {
  const res = await fetch(`${url}/admin`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { status: res.status, answer: await res.json() };
};
const changed = (change) => {
  const settings = structuredClone(currentSettings());
  change(settings);
  return settings;
};

test('the admin page is there, and only the right password opens or changes the settings', async () => {
  assert.match(await (await fetch(`${url}/admin`)).text(), /Kite Fight settings/);
  const settings = changed((s) => { s.stages.sunset.target = 2; });
  for (const password of ['wrong', '', undefined, 5]) assert.equal((await ask({ password, settings })).status, 401);
  assert.notEqual(STAGES[0].target, 2);
  assert.deepEqual((await ask({ password: first })).answer, currentSettings());
});

test('saved settings reach the players and the next game, and are kept in the file', async () => {
  const settings = changed((s) => { s.multiplayer = 'surat'; s.minutes = 3; Object.assign(s.stages.sunset, { target: 2, rivals: 3, wind: 0.5 }); });
  assert.equal((await ask({ password: first, settings })).status, 200);
  assert.deepEqual(await (await fetch(`${url}/settings`)).json(), settings);
  const room = await new Client(url.replace('http', 'ws')).create('festival', { name: 'Asha', stage: 0 });
  for (const type of ['cut', 'cleared']) room.onMessage(type, () => {});
  const sky = await new Promise((resolve) => { room.onMessage('sky', resolve); });
  assert.deepEqual([sky.kites.length, sky.wind], [4, 0.5]);
  await room.leave();
  STAGES[0].target = 50;
  await openSettings(file); // as after a restart
  assert.equal(STAGES[0].target, 2);
});

test('settings saved before there were rounds still work', () => {
  const before = structuredClone(currentSettings());
  const { minutes, ...old } = before;
  useSettings(old);
  assert.equal(currentSettings().minutes, 5);
  useSettings(before);
});

test('settings that would break the game are refused', async () => {
  const bad = [
    (s) => { s.multiplayer = 'moon'; }, (s) => { s.stages.kutch.rivals = 10; }, (s) => { s.stages.kutch.target = 0; },
    (s) => { s.stages.kutch.target = 1.5; }, (s) => { s.stages.kutch.wind = '1'; }, (s) => { delete s.stages.kutch; },
    (s) => { s.minutes = 0; }, (s) => { s.minutes = 61; }, (s) => { s.minutes = 2.5; }, (s) => { delete s.minutes; },
  ];
  const before = structuredClone(currentSettings());
  for (const change of bad) assert.equal((await ask({ password: first, settings: changed(change) })).status, 400);
  assert.deepEqual(currentSettings(), before);
});

test('the password can be changed, and is not written down as it is', async () => {
  assert.equal((await ask({ password: first, newPassword: 'પતંગ 2027', settings: currentSettings() })).status, 200);
  assert.equal((await ask({ password: first })).status, 401);
  assert.equal((await ask({ password: 'પતંગ 2027' })).status, 200);
  assert.ok(!readFileSync(file, 'utf8').includes('પતંગ'));
});
