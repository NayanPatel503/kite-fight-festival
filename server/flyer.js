import { HIGHEST, LOWEST, WIDEST, spin } from '../shared/flight.js';

const CLOSE = 0.12; // radians from where it wants to be that a flyer is content with

// What a computer flyer has in mind: where in the sky, and how much string.
export const newFlyer = () => ({ a: 0, el: 0.6, len: 260, plan: 0, rest: 1, noticed: 0, move: null, moveLeft: 0 });

const between = (random, lo, hi) => lo + random() * (hi - lo);

// Works the string of `kite` the way a person would, through the same buttons.
export function fly(kite, mind, player, skill, dt, random = Math.random) {
  const pulling = kite.input.pull;
  kite.input = {};
  if (kite.down) return;
  mind.rest -= dt;

  if (player && kite.pench.includes(player.id)) {
    mind.noticed += dt;
    mind.moveLeft -= dt;
    if (mind.noticed < 1.5 - 1.3 * skill) return; // has not seen it yet
    if (mind.moveLeft <= 0) {
      // Works the string, then forgets to for a moment. Better flyers forget less.
      mind.move = mind.move || random() > 0.35 + 0.6 * skill ? null : random() < 0.5 ? 'pull' : 'release';
      mind.moveLeft = mind.move ? between(random, 0.3, 0.8) : between(random, 0.2, 1.3 - skill);
    }
    if (mind.move) kite.input = { [mind.move]: true };
    return;
  }
  Object.assign(mind, { noticed: 0, move: null, moveLeft: 0 });

  mind.plan -= dt;
  if (mind.plan <= 0) {
    mind.plan = between(random, 3, 7);
    mind.a = between(random, -1.1, 1.1);
    mind.el = between(random, 0.3, 1);
    mind.len = between(random, 180, 450);
    // Now and then it lays its string across the player's.
    if (player && !player.down && !player.pench.length && random() < 0.35 + 0.5 * skill) {
      mind.a = Math.max(-WIDEST, Math.min(WIDEST, player.a + Math.sign(player.roof - kite.roof) * between(random, 0.3, 0.6)));
      mind.el = Math.max(LOWEST, Math.min(HIGHEST, player.el + between(random, -0.25, 0.1)));
    }
  }
  const [right, up] = [(mind.a - kite.a) * Math.cos(kite.el), mind.el - kite.el];
  const aimed = Math.cos(kite.nose - Math.atan2(right, up));
  if (Math.hypot(right, up) > CLOSE && kite.len > 110) {
    if (aimed > (pulling ? 0.6 : 0.88)) {
      kite.input = { pull: true };
      return;
    }
    if (kite.spin < 1.5 && mind.rest <= 0) {
      spin(kite);
      mind.rest = between(random, 0.6, 1.6 - 0.8 * skill);
    }
  }
  if (kite.len < mind.len - 25) kite.input = { release: true };
}
