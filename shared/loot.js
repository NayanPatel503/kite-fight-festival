import { EYE, kitePos } from './dome.js';
import { HOUSES, MY_FLOOR, STREET, floorAt, houseAt } from './town.js';

// Looting: a cut kite floats down onto a roof, and whoever runs there first keeps it.
export const FALL_SECONDS = 13;
const REST_SECONDS = 10; // it lies there this long
const SPEED = 7.5;
const TURN = 2.4; // radians a second
const JUMP = 8.5;
const GRAVITY = 17;
const CLIMB = 1.5; // a runner gets over anything this high without a jump
const REACH = { along: 2.2, up: 3 };

const desert = () => -EYE;
export const floorOf = (stage) => (stage.ground ? desert : floorAt);

// A kite that has just been cut, on its way to a roof somewhere below it.
export function newLoose(kite, floor, random = Math.random) {
  const near = HOUSES.filter(({ x, z }) => {
    const far = Math.hypot(x, z);
    return far > 20 && far < 48 && Math.abs(Math.atan2(x, -z) - kite.a) < 0.8;
  });
  const { x, z } = near[Math.floor(random() * near.length)];
  return { design: kite.design, line: kite.line, from: kitePos(kite), to: { x, y: floor(x, z) + 0.4, z }, age: 0 };
}
export const isGone = (loose) => loose.age > FALL_SECONDS + REST_SECONDS;

export function loosePos({ from, to, age }) {
  const t = Math.min(1, age / FALL_SECONDS);
  const over = 1 - (1 - t) ** 2;
  const sway = (1 - t) * Math.min(1, age);
  return {
    x: from.x + (to.x - from.x) * over + Math.sin(age * 1.7) * 3 * sway,
    y: from.y + (to.y - from.y) * t + Math.sin(age * 2.9) * 1.2 * sway,
    z: from.z + (to.z - from.z) * over,
  };
}

export const newRunner = (yaw = 0) => ({ x: 0, y: MY_FLOOR, z: 0, vy: 0, speed: 0, yaw, roof: { x: 0, z: 0 } });

// `turn` is -1 (left) to 1 (right).
export function stepRunner(r, { turn = 0, go = false, jump = false } = {}, dt, floor) {
  r.yaw += turn * TURN * dt;
  r.speed += ((go ? SPEED : 0) - r.speed) * Math.min(1, dt * 6);
  if (jump && r.y <= floor(r.x, r.z) + 0.01) r.vy = JUMP;
  const [x, z] = [r.x + Math.sin(r.yaw) * r.speed * dt, r.z - Math.cos(r.yaw) * r.speed * dt];
  // Walls stop them, but they can slide along one.
  if (floor(x, r.z) <= r.y + CLIMB) r.x = x;
  if (floor(r.x, z) <= r.y + CLIMB) r.z = z;
  r.vy -= GRAVITY * dt;
  r.y += r.vy * dt;
  const ground = floor(r.x, r.z);
  if (r.y <= ground) {
    Object.assign(r, { y: ground, vy: 0 });
    const roof = houseAt(r.x, r.z);
    if (roof) r.roof = { x: roof.x, z: roof.z };
  }
  // Fallen between two houses: back up on the last roof.
  if (r.y < STREET + 7) Object.assign(r, r.roof, { y: floor(r.roof.x, r.roof.z), vy: 0, speed: 0 });
}

export function canCatch(r, loose) {
  const at = loosePos(loose);
  return Math.hypot(at.x - r.x, at.z - r.z) < REACH.along && at.y - r.y < REACH.up && at.y - r.y > -1;
}
