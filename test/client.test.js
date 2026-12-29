import test from 'node:test';
import assert from 'node:assert/strict';
import { watchInput } from '../client/input.js';
import { cutText, frameTime, topScores } from '../client/main.js';

function setup({ mouse = true } = {}) {
  const target = new EventTarget();
  const buttons = Object.fromEntries(['pull', 'release', 'tug', 'shout', 'sky'].map((k) => [k, new EventTarget()]));
  const seen = [];
  let tugs = 0;
  let shouts = 0;
  watchInput(target, buttons, (input) => seen.push(input), { tug: () => { tugs++; }, shout: () => { shouts++; } }, () => mouse);
  const fire = (on, type, props) => on.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), props));
  return { target, buttons, seen, fire, last: () => seen.at(-1), tugs: () => tugs, shouts: () => shouts };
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

test('each press of space or the button is one tug, however long it is held', () => {
  const { target, buttons, fire, tugs, seen } = setup();
  fire(target, 'keydown', { code: 'Space' });
  fire(target, 'keydown', { code: 'Space', repeat: true });
  fire(target, 'keyup', { code: 'Space' });
  fire(buttons.tug, 'pointerdown', { pointerId: 1 });
  fire(buttons.tug, 'pointerup', { pointerId: 1 });
  assert.equal(tugs(), 2);
  assert.equal(seen.length, 0);
});

test('S or a click on the sky tugs', () => {
  const { target, buttons, fire, tugs } = setup();
  fire(target, 'keydown', { code: 'KeyS' });
  fire(buttons.sky, 'mousedown', { button: 0 });
  fire(target, 'mouseup', { button: 0 });
  assert.equal(tugs(), 2);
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

test('holding the left button tugs once, then pulls until let go', async () => {
  const { target, buttons, fire, last, seen, tugs } = setup();
  fire(buttons.sky, 'mousedown', { button: 0 });
  assert.equal(seen.length, 0);
  await new Promise((resolve) => { setTimeout(resolve, 300); });
  assert.deepEqual(last(), { ...none, pull: true });
  fire(target, 'mouseup', { button: 0 });
  assert.deepEqual(last(), none);
  assert.equal(tugs(), 1);
});

test('a quick click never starts a pull', async () => {
  const { target, buttons, fire, seen } = setup();
  fire(buttons.sky, 'mousedown', { button: 0 });
  fire(target, 'mouseup', { button: 0 });
  await new Promise((resolve) => { setTimeout(resolve, 300); });
  assert.equal(seen.length, 0);
});

test('holding the right button releases, and the middle button shouts', () => {
  const { target, buttons, fire, last, shouts, tugs } = setup();
  fire(buttons.sky, 'mousedown', { button: 2 });
  assert.deepEqual(last(), { ...none, release: true });
  fire(target, 'mouseup', { button: 2 });
  assert.deepEqual(last(), none);
  fire(buttons.sky, 'mousedown', { button: 1 });
  assert.equal(shouts(), 1);
  assert.equal(tugs(), 0);
});

test('when playing with buttons, clicking and scrolling the sky do nothing', () => {
  const { buttons, fire, tugs, seen } = setup({ mouse: false });
  for (const button of [0, 1, 2]) fire(buttons.sky, 'mousedown', { button });
  fire(buttons.sky, 'wheel', { deltaY: 100 });
  assert.equal(tugs(), 0);
  assert.equal(seen.length, 0);
  fire(buttons.tug, 'pointerdown', { pointerId: 1 });
  assert.equal(tugs(), 1);
});

test('Q or the button shouts once per press', () => {
  const { target, buttons, fire, shouts, tugs } = setup();
  fire(target, 'keydown', { code: 'KeyQ' });
  fire(target, 'keydown', { code: 'KeyQ', repeat: true });
  fire(buttons.shout, 'pointerdown', { pointerId: 1 });
  assert.equal(shouts(), 2);
  assert.equal(tugs(), 0);
});

test('a player can tug while releasing', () => {
  const { buttons, fire, last, tugs } = setup();
  fire(buttons.release, 'pointerdown', { pointerId: 1 });
  fire(buttons.tug, 'pointerdown', { pointerId: 2 });
  fire(buttons.tug, 'pointerup', { pointerId: 2 });
  assert.equal(tugs(), 1);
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
  fire(buttons.release, 'pointerdown', { pointerId: 1 });
  fire(target, 'blur');
  assert.deepEqual(last(), none);
});

test('a cancelled touch lets go', () => {
  const { buttons, fire, last } = setup();
  fire(buttons.pull, 'pointerdown', { pointerId: 1 });
  fire(buttons.pull, 'pointercancel', { pointerId: 1 });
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

test('the score list shows the top three and always me', () => {
  const kites = [3, 0, 5, 1, 4].map((score, i) => ({ id: `k${i}`, score }));
  assert.deepEqual(topScores(kites, 'k1').map((r) => [r.place, r.kite.id]), [[1, 'k2'], [2, 'k4'], [3, 'k0'], [5, 'k1']]);
  assert.deepEqual(topScores(kites, 'k2').map((r) => r.kite.id), ['k2', 'k4', 'k0']);
});

test('touching the left of the sky tugs, then pulls while held; the right side releases', async () => {
  const { buttons: { sky }, fire, last, tugs } = setup();
  sky.clientWidth = 800;
  fire(sky, 'pointerdown', { pointerType: 'touch', pointerId: 1, offsetX: 100 });
  assert.equal(tugs(), 1);
  await new Promise((r) => setTimeout(r, 300));
  assert.deepEqual(last(), { ...none, pull: true });
  fire(sky, 'pointerdown', { pointerType: 'touch', pointerId: 2, offsetX: 700 });
  assert.deepEqual(last(), { pull: true, release: true });
  fire(sky, 'pointerup', { pointerType: 'touch', pointerId: 1 });
  assert.deepEqual(last(), { ...none, release: true });
  fire(sky, 'pointercancel', { pointerType: 'touch', pointerId: 2 });
  assert.deepEqual(last(), none);
  assert.equal(tugs(), 1);
});

test('a quick touch on the left only tugs', async () => {
  const { buttons: { sky }, fire, seen, tugs } = setup();
  sky.clientWidth = 800;
  fire(sky, 'pointerdown', { pointerType: 'touch', pointerId: 1, offsetX: 100 });
  fire(sky, 'pointerup', { pointerType: 'touch', pointerId: 1 });
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(tugs(), 1);
  assert.equal(seen.length, 0);
});

test('touching the sky does nothing when playing with buttons', () => {
  const { buttons: { sky }, fire, seen, tugs } = setup({ mouse: false });
  sky.clientWidth = 800;
  for (const offsetX of [100, 700]) fire(sky, 'pointerdown', { pointerType: 'touch', pointerId: offsetX, offsetX });
  assert.equal(tugs() + seen.length, 0);
});
