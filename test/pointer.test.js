import test from 'node:test';
import assert from 'node:assert/strict';
import { watchPointer } from '../client/pointer.js';

const fire = (on, type, props) => on.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), props));
const makeSky = () => Object.assign(new EventTarget(), { clientWidth: 1000, clientHeight: 500 });

test('a runner turns towards the mouse and stops when it is at the bottom', () => {
  const sky = makeSky();
  const pointer = watchPointer(sky);
  fire(sky, 'pointermove', { pointerType: 'mouse', offsetX: 900, offsetY: 200 });
  assert.ok(pointer.steer().turn > 0.5 && pointer.steer().go);
  fire(sky, 'pointermove', { pointerType: 'mouse', offsetX: 500, offsetY: 480 });
  assert.ok(pointer.steer().turn === 0 && !pointer.steer().go);
});

test('dragging steers a runner until the finger lifts', () => {
  const sky = makeSky();
  const pointer = watchPointer(sky);
  const finger = { pointerType: 'touch', pointerId: 1, offsetX: 500, offsetY: 300 };
  fire(sky, 'pointerdown', finger);
  fire(sky, 'pointermove', { ...finger, offsetX: 400 });
  assert.equal(pointer.steer().turn, -1);
  fire(sky, 'pointerup', finger);
  assert.equal(pointer.steer().go, false);
});
