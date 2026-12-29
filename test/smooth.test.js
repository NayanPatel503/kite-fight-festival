import test from 'node:test';
import assert from 'node:assert/strict';
import { newKite } from '../shared/flight.js';
import { correct, createDetail, createPlayback, settle } from '../client/smooth.js';

const FRAME = 1000 / 60;
const SHOT = 1000 / 15;

// Updates leave every 1/15 s and arrive in order, each held up by a repeating 0-150 ms.
function bumpy(onArrive, onFrame, seconds = 12) {
  const holdUps = [0, 20, 150, 60, 0, 110, 10, 90, 150, 30];
  let latest = 0;
  const arrivals = Array.from({ length: seconds * 15 }, (_, i) => {
    latest = Math.max(latest, i * SHOT + 40 + holdUps[i % holdUps.length]);
    return { at: latest, time: i * SHOT };
  });
  for (let now = 0; now < seconds * 1000; now += FRAME) {
    while (arrivals.length && arrivals[0].at <= now) onArrive(arrivals.shift().time, now);
    onFrame(now);
  }
}

test('a rival glides evenly on a bumpy connection', () => {
  const playback = createPlayback();
  const moves = [];
  let last;
  bumpy(
    (time, now) => playback.push({ time, kites: [{ id: 'r', a: time / 1000, len: 200, nose: 0, down: 0 }] }, now),
    (now) => {
      const a = playback.at(now)?.[0]?.a;
      if (now > 3000) moves.push((a - last) / (FRAME / 1000));
      last = a;
    },
  );
  assert.ok(Math.min(...moves) > 0.7, `slowest ${Math.min(...moves)}`);
  assert.ok(Math.max(...moves) < 1.3, `fastest ${Math.max(...moves)}`);
});

test('on a steady connection rivals are shown no more than 90 ms late', () => {
  const playback = createPlayback();
  let shown;
  let now = 0;
  for (let i = 0; i < 100; i++) {
    playback.push({ time: i * SHOT, kites: [{ id: 'r', a: i * SHOT, len: 200, nose: 0, down: 0 }] }, now = i * SHOT);
    for (let f = 0; f < 4; f++) shown = playback.at(now += FRAME)[0].a;
  }
  assert.ok(now - shown < 90, `${now - shown}`);
});

test('after a long silence rivals jump straight to the present', () => {
  const playback = createPlayback();
  const shot = (time) => ({ time, kites: [{ id: 'r', a: time, len: 200, nose: 0, down: 0 }] });
  for (let i = 0; i < 30; i++) { playback.push(shot(i * SHOT), i * SHOT); playback.at(i * SHOT); }
  for (let i = 150; i < 153; i++) playback.push(shot(i * SHOT), i * SHOT);
  assert.ok(playback.at(152 * SHOT)[0].a >= 150 * SHOT);
});

const kite = (props) => Object.assign(newKite({ id: 'me', name: 'M', roof: 50 }), props);

test('a correction is spread over the frames, not made in one jump', () => {
  const mine = kite({ a: 0 });
  const owed = correct(mine, { ...kite({ a: 0.5 }) }, false);
  assert.equal(mine.a, 0);
  let biggest = 0;
  for (let f = 0; f < 10; f++) {
    const was = mine.a;
    settle(mine, owed, FRAME / 1000);
    biggest = Math.max(biggest, mine.a - was);
  }
  assert.ok(Math.abs(mine.a - 0.05) < 1e-9);
  assert.ok(biggest < 0.015);
});

test('my cut kite falls from where I saw it, evenly, then starts again from the server', () => {
  const mine = kite({ a: 0.4, len: 300 });
  correct(mine, kite({ a: 0.5, len: 310, down: 3 }), false);
  assert.deepEqual([mine.a, mine.len, mine.down], [0.4, 300, 3]);
  mine.down = 2.5;
  correct(mine, kite({ a: 0.5, len: 310, down: 2.6 }), false);
  assert.equal(mine.down, 2.5);
  correct(mine, kite({ a: 0, len: 200, down: 0 }), false);
  assert.deepEqual([mine.a, mine.len, mine.down], [0, 200, 0]);
});

test('a tug I just made is not undone by an older update', () => {
  const mine = kite({ turn: -1, tug: 0.3 });
  correct(mine, kite({ turn: 1, tug: 0 }), true);
  assert.deepEqual([mine.turn, mine.tug], [-1, 0.3]);
  correct(mine, kite({ turn: 1, tug: 0 }), false);
  assert.deepEqual([mine.turn, mine.tug], [1, 0]);
});

const run = (detail, fps, seconds) => { for (let i = 0; i < fps * seconds; i++) detail.frame(1 / fps); return detail.level(); };

test('detail drops while that makes the game faster', () => {
  const detail = createDetail(0, 4);
  for (const fps of [20, 26, 34, 50]) run(detail, fps, 1.6);
  assert.equal(detail.level(), 3);
  assert.equal(run(detail, 60, 10), 3);
});

test('a screen that only shows 30 pictures a second keeps its detail', () => {
  assert.equal(run(createDetail(0, 4), 30, 20), 0);
});

test('loading pauses do not lower the detail', () => {
  const detail = createDetail(0, 4);
  for (let i = 0; i < 200; i++) detail.frame(i % 10 ? 1 / 60 : 0.5);
  assert.equal(detail.level(), 0);
});
