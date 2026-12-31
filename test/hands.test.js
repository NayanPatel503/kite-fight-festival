import { Texture } from 'three';
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeHands } from '../client/hands.js';
import { STROKE } from '../client/space.js';

const rest = { reel: 0, spin: 0 };
const dt = STROKE / 60;
// The hands after `strokes` of pulling, starting where the left hand first takes the string.
function pulling(strokes) {
  const hands = makeHands(new Texture());
  const pull = (n) => { for (let i = 1; i <= Math.round(n * 60); i++) hands.update(dt, { reel: -90, spin: 0, taut: 1 }, (time += dt)); };
  let time = 0;
  pull(4.4 + strokes);
  const [right, left, tail] = hands.group.children;
  return { hands, right, left, tail, pull };
}

test('only the right hand holds the string until I pull', () => {
  const hands = makeHands(new Texture());
  const [right, left] = hands.group.children;
  assert.ok(hands.update(dt, rest, 0).equals(right.position));
  assert.ok(left.position.x < -0.9); // out of the picture
});

test('in a pull the hands meet, open wide, and meet again', () => {
  const { right, left, pull } = pulling(0.02);
  const apart = () => right.position.x - left.position.x;
  assert.ok(apart() < 0.05);
  assert.ok(left.position.y > right.position.y);
  pull(0.48);
  assert.ok(apart() > 0.7);
  pull(0.48);
  assert.ok(apart() < 0.05);
});

test('one hand grips while the other is loose, and they swap at the widest', () => {
  const { right, left, pull } = pulling(0.25);
  const out = [right.geometry, left.geometry];
  pull(0.5);
  assert.notEqual(right.geometry, out[0]);
  assert.notEqual(left.geometry, out[1]);
});

test('the string runs from the right hand to the left one while it pulls, then falls from the right', () => {
  const { right, left, tail, pull } = pulling(0.25);
  const points = tail.geometry.attributes.position;
  const lowX = () => (points.getX(points.count / 2 - 1) + points.getX(points.count / 2)) / 2 + tail.position.x;
  assert.ok(tail.position.equals(right.position));
  assert.ok(Math.abs(lowX() - left.position.x) < 0.01);
  pull(0.6);
  assert.ok(Math.abs(lowX() - right.position.x) < 0.01);
});

test('no hand jumps through a pull, a reversal and a release', () => {
  const hands = makeHands(new Texture());
  const [right, left, tail] = hands.group.children;
  hands.update(1 / 60, rest, 0);
  let before = [right.position.clone(), left.position.clone()];
  for (let frame = 0; frame < 120; frame++) {
    const pull = frame < 40 || (frame >= 60 && frame < 75);
    const grip = hands.update(1 / 60, { reel: pull ? -90 : frame < 90 ? 80 : 0, spin: 0 }, pull ? (frame % 60 + 1) / 60 : 0, '#7fe0a0');
    assert.ok(tail.position.equals(grip));
    assert.ok(right.position.distanceTo(before[0]) < 0.08 && left.position.distanceTo(before[1]) < 0.4, `frame ${frame}`);
    assert.ok(tail.material.color.g > tail.material.color.r);
    before = [right.position.clone(), left.position.clone()];
  }
  assert.ok(left.position.x < -0.9);
  hands.update(1 / 60, { down: 1, reel: 0, spin: 0 }, 0);
  assert.equal(tail.visible, false);
});

test('quick short pulls, one after another, do not make the hands jump', () => {
  const hands = makeHands(new Texture());
  const [right] = hands.group.children;
  let before = right.position.clone();
  for (let frame = 0; frame < 200; frame++) {
    const at = frame % 20; // 14 frames of pulling, 6 of rest
    hands.update(1 / 60, { reel: at < 14 ? -90 : 0, spin: 0 }, at < 14 ? (at + 1) / 60 : 0);
    assert.ok(right.position.distanceTo(before) < 0.08, `frame ${frame}`);
    before = right.position.clone();
  }
});

test('sending line opens the hand, then the original grip returns', () => {
  const hands = makeHands(new Texture());
  const [right] = hands.group.children;
  const pinch = right.geometry;
  hands.update(0.03, { reel: 35, spin: 0 }, 0);
  const guide = right.geometry;
  assert.notEqual(guide, pinch);
  hands.update(0.1, { reel: 65, spin: 0 }, 0);
  assert.notEqual(right.geometry, guide);
  assert.notEqual(right.geometry, pinch);
  hands.update(0.2, rest, 0);
  assert.equal(right.geometry, pinch);
});
