import test from 'node:test';
import assert from 'node:assert/strict';
import { watchInput } from '../client/input.js';
import { clockText, cutText, forRoom, frameTime, topScores, winnerText } from '../client/main.js';
import { starText, starsFor } from '../client/menu.js';

function setup({ running = false } = {}) {
  const target = new EventTarget();
  const buttons = Object.fromEntries(['sky'].map((k) => [k, new EventTarget()]));
  const seen = [];
  let spins = 0;
  watchInput(target, buttons.sky, (input) => seen.push(input), { spin: () => { spins++; } }, () => running);
  const fire = (on, type, props) => on.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), props));
  return { target, buttons, seen, fire, last: () => seen.at(-1), spins: () => spins };
}
const none = { pull: false, release: false };

test('A, W or up pulls; D or down releases', () => {
  for (const [code, action] of Object.entries({ KeyA: 'pull', KeyW: 'pull', ArrowUp: 'pull', KeyD: 'release', ArrowDown: 'release' })) {
    const { target, fire, last } = setup();
    fire(target, 'keydown', { code });
    assert.deepEqual(last(), { ...none, [action]: true });
    fire(target, 'keyup', { code });
    assert.deepEqual(last(), none);
  }
});

test('each press of space is one spin, however long it is held', () => {
  const { target, buttons, fire, spins, seen } = setup();
  fire(target, 'keydown', { code: 'Space' });
  fire(target, 'keydown', { code: 'Space', repeat: true });
  fire(target, 'keyup', { code: 'Space' });
  fire(target, 'keydown', { code: 'Space' });
  assert.equal(spins(), 2);
  assert.equal(seen.length, 0);
});

test('S or a click on the sky spins the kite', () => {
  const { target, buttons, fire, spins } = setup();
  fire(target, 'keydown', { code: 'KeyS' });
  fire(buttons.sky, 'mousedown', { button: 0 });
  fire(target, 'mouseup', { button: 0 });
  assert.equal(spins(), 2);
});

test('scrolling down pulls and up releases, until the wheel stops', async () => {
  const { buttons, fire, last } = setup();
  fire(buttons.sky, 'wheel', { deltaY: 100 });
  assert.deepEqual(last(), { ...none, pull: true });
  fire(buttons.sky, 'wheel', { deltaY: -100 });
  assert.deepEqual(last(), { ...none, release: true });
  await new Promise((resolve) => { setTimeout(resolve, 300); });
  assert.deepEqual(last(), none);
});

test('pressing the mouse turns immediately and does not reel', () => {
  const { buttons, fire, spins, seen } = setup();
  for (const button of [0, 1, 2]) fire(buttons.sky, 'mousedown', { button });
  assert.equal(spins(), 1);
  assert.deepEqual(seen, []);
});

test('a player can turn while sending line', () => {
  const { target, fire, last, spins } = setup();
  fire(target, 'keydown', { code: 'KeyD' });
  fire(target, 'keydown', { code: 'KeyS' });
  assert.equal(spins(), 1);
  assert.deepEqual(last(), { ...none, release: true });
});

test('holding a key does not repeat onChange', () => {
  const { target, fire, seen } = setup();
  fire(target, 'keydown', { code: 'KeyW' });
  fire(target, 'keydown', { code: 'KeyW' });
  fire(target, 'keydown', { code: 'KeyZ' });
  assert.equal(seen.length, 1);
});

test('losing focus lets go of everything', () => {
  const { target, buttons, fire, last } = setup();
  fire(target, 'keydown', { code: 'KeyW' });
  fire(target, 'keydown', { code: 'KeyD' });
  fire(target, 'blur');
  assert.deepEqual(last(), none);
});

test('a long pause does not fast-forward', () => {
  assert.equal(frameTime(60), 1 / 6);
  assert.equal(frameTime(1 / 60), 1 / 60);
});

test('typing in the name box and browser shortcuts are left alone', () => {
  const { target, fire, seen } = setup();
  fire(target, 'keydown', { code: 'KeyW', ctrlKey: true });
  target.tagName = 'INPUT';
  fire(target, 'keydown', { code: 'KeyS' });
  assert.equal(seen.length, 0);
});

test('cut messages name the right people', () => {
  const names = { a: 'Asha', b: 'Ravi', c: 'Meena' };
  const name = (id) => names[id] ?? 'Someone';
  assert.equal(cutText({ by: 'a', cut: 'b' }, 'a', name), 'You cut Ravi!');
  assert.equal(cutText({ by: 'b', cut: 'a' }, 'a', name), 'Ravi cut you!');
  assert.equal(cutText({ by: 'b', cut: 'c' }, 'a', name), 'Ravi cut Meena');
});

test('the clock and the winner read well', () => {
  assert.deepEqual([300, 65, 9, 0].map(clockText), ['5:00', '1:05', '0:09', '0:00']);
  const kites = [{ id: 'a', name: 'Asha', score: 2 }, { id: 'b', name: 'Ravi', score: 1 }];
  assert.equal(winnerText(kites, 'a'), 'You won!');
  assert.equal(winnerText(kites, 'b'), 'Asha won!');
  assert.equal(winnerText(kites.map((kite) => ({ ...kite, score: 1 })), 'a'), 'It’s a draw!');
});

test('stars go down with the kites I lose', () => {
  assert.deepEqual([0, 1, 2, 3, 9].map((lost) => starText(starsFor(lost))), ['★★★', '★★☆', '★★☆', '★☆☆', '★☆☆']);
});

test('the score list shows the top three and always me', () => {
  const kites = [3, 0, 5, 1, 4].map((score, i) => ({ id: `k${i}`, score }));
  assert.deepEqual(topScores(kites, 'k1').map((r) => [r.place, r.kite.id]), [[1, 'k2'], [2, 'k4'], [3, 'k0'], [5, 'k1']]);
  assert.deepEqual(topScores(kites, 'k2').map((r) => r.kite.id), ['k2', 'k4', 'k0']);
});

const finger = { pointerId: 1, pointerType: 'touch', clientY: 100 };
test('swiping down pulls, reversing sends and lifting ends the gesture without a turn', () => {
  const { buttons: { sky }, fire, last, spins } = setup();
  fire(sky, 'pointerdown', finger);
  fire(sky, 'pointermove', { ...finger, clientY: 140 });
  assert.deepEqual(last(), { ...none, pull: true });
  fire(sky, 'pointermove', finger);
  assert.deepEqual(last(), { ...none, release: true });
  fire(sky, 'pointerup', finger);
  assert.deepEqual(last(), none);
  assert.equal(spins(), 0);
});

for (const end of ['pointercancel', 'lostpointercapture']) {
  test(end + ' releases the line without a turn', () => {
    const { buttons: { sky }, fire, last, spins } = setup();
    fire(sky, 'pointerdown', finger);
    fire(sky, 'pointermove', { ...finger, clientY: 60 });
    fire(sky, end, finger);
    fire(sky, 'pointerup', finger);
    assert.deepEqual(last(), none);
    assert.equal(spins(), 0);
  });
}

test('a tap tolerates small movements and turns once', () => {
  const { buttons: { sky }, fire, spins } = setup();
  fire(sky, 'pointerdown', finger);
  fire(sky, 'pointermove', { ...finger, clientY: 104 });
  fire(sky, 'pointerup', finger);
  assert.equal(spins(), 1);
});

test('running reserves touch gestures for steering', () => {
  const { buttons: { sky }, fire, spins, seen } = setup({ running: true });
  fire(sky, 'pointerdown', finger);
  fire(sky, 'pointermove', { ...finger, clientY: 140 });
  fire(sky, 'pointerup', finger);
  assert.deepEqual(seen, []);
  assert.equal(spins(), 0);
});

test('late reconnect callbacks cannot affect another room or the menu', () => {
  let room = {};
  const seen = [];
  const reconnect = forRoom(room, () => room)((value) => seen.push(value));
  reconnect('current');
  room = null;
  reconnect('left');
  room = {};
  reconnect('switched');
  assert.deepEqual(seen, ['current']);
});

test('the latest line direction wins across devices until lifted', () => {
  const { target, buttons: { sky }, fire, last } = setup();
  fire(target, 'keydown', { code: 'KeyA' });
  fire(sky, 'pointerdown', finger);
  fire(sky, 'pointermove', { ...finger, clientY: 90 });
  assert.deepEqual(last(), { ...none, release: true });
  fire(sky, 'pointermove', { ...finger, clientY: 97 });
  assert.deepEqual(last(), { ...none, pull: true });
  fire(sky, 'pointerup', finger);
  assert.deepEqual(last(), { ...none, pull: true });
  fire(target, 'keyup', { code: 'KeyA' });
  assert.deepEqual(last(), none);
});
