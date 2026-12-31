// What a player flies. 1 is normal: `turn` and `speed` for the kite, `cut` for the harm done, `guard` for the harm withstood.
export const TYPES = [
  { name: 'Patang', about: 'Good at everything', turn: 1, speed: 1, cut: 1, guard: 1 },
  { name: 'Racer', about: 'Quick and nimble, but its string wears sooner', turn: 1.35, speed: 1.2, cut: 1, guard: 0.8 },
  { name: 'Tukkal', about: 'Big and slow, and hard to cut', turn: 0.7, speed: 0.8, cut: 1.1, guard: 1.3 },
];

export const LINES = [
  { name: 'Saddi', about: 'Plain cotton. Lasts long, cuts slowly', colour: '#f7f2e6', cut: 0.7, guard: 1.5 },
  { name: 'Manja', about: 'The usual choice', colour: '#ff8fb8', cut: 1, guard: 1 },
  { name: 'Sharp manja', about: 'Cuts fast, but snaps fast', colour: '#7fe0a0', cut: 1.5, guard: 0.7 },
];
export const USUAL_LINE = 1;

const PER_TYPE = [12, 6, 6]; // the designs of client/designs.js, in order
export const DESIGN_COUNT = PER_TYPE.reduce((a, b) => a + b);

export function typeIndex(design) {
  let first = 0;
  return PER_TYPE.findIndex((count) => design < (first += count));
}
export const typeOf = (design) => TYPES[typeIndex(design)];
