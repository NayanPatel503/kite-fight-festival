import test from 'node:test';
import assert from 'node:assert/strict';
import { watchInput } from '../client/input.js';
import { cutText, frameTime, topScores } from '../client/main.js';

function setup() {
  const target = new EventTarget();
  const buttons = Object.fromEntries(['left', 'right', 'pull', 'release'].map((k) => [k, new EventTarget()]));
  const seen = [];
  watchInput(target, buttons, (input) => seen.push(input));
  const fire = (on, type, props) => on.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), props));
  return { target, buttons, seen, fire, last: () => seen.at(-1) };
}
const none = { left: false, right: false, pull: false, release: false };

test('arrow keys steer, W pulls, S releases', () => {
  for (const [code, action] of Object.entries({ ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'pull', KeyS: 'release' })) {
    const { target, fire, last } = setup();
    fire(target, 'keydown', { code });
    assert.deepEqual(last(), { ...none, [action]: true });
    fire(target, 'keyup', { code });
    assert.deepEqual(last(), none);
  }
});

test('holding a key does not repeat onChange', () => {
  const { target, fire, seen } = setup();
  fire(target, 'keydown', { code: 'KeyW' });
  fire(target, 'keydown', { code: 'KeyW' });
  fire(target, 'keydown', { code: 'KeyQ' });
  assert.equal(seen.length, 1);
});

test('two buttons can be held at once', () => {
  const { buttons, fire, last } = setup();
  fire(buttons.right, 'pointerdown', { pointerId: 1 });
  fire(buttons.pull, 'pointerdown', { pointerId: 2 });
  assert.deepEqual(last(), { ...none, right: true, pull: true });
  fire(buttons.right, 'pointerup', { pointerId: 1 });
  assert.deepEqual(last(), { ...none, pull: true });
});

test('losing focus lets go of everything', () => {
  const { target, buttons, fire, last } = setup();
  fire(target, 'keydown', { code: 'KeyW' });
  fire(buttons.right, 'pointerdown', { pointerId: 1 });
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
