import { EYE, PLOT, isSeat } from './dome.js';

// The old town: houses on a grid, with lanes between them that a runner can jump. I stand on the house in the middle.
export const MY_FLOOR = -1.9;
export const STREET = -16;
export const RIDGE = 2.1; // a tiled roof rises this much to its ridge
const PAINTS = ['#7fc0bd', '#e9dcc0', '#f1b8a0', '#a9c6dc', '#f3ecdc', '#dcc06f', '#c7dcc0', '#e2a58c'];

// The same numbers for everybody, every time.
export const seeded = (seed) => (lo = 0, hi = 1) => {
  seed = (seed * 16807) % 2147483647;
  return lo + (seed / 2147483647) * (hi - lo);
};

const random = seeded(7);
export const HOUSES = [];
for (let j = -12; j <= 3; j++) {
  for (let i = -10; i <= 10; i++) {
    const mine = !i && !j;
    const seat = isSeat(i, j);
    const near = Math.abs(i) < 2 && j > -3;
    HOUSES.push({
      x: i * PLOT.x, z: j * PLOT.z, wide: random(8.9, 9.4), deep: random(10.2, 10.8), mine, seat,
      top: mine ? MY_FLOOR : seat ? -EYE : near ? random(-5, -4) : random(-5.6, -2.4),
      tiled: !mine && !seat && random() < 0.3,
      paint: mine ? PAINTS[0] : PAINTS[Math.floor(random(0, PAINTS.length))],
      brick: random() < 0.28,
      jali: mine || random() < 0.35,
    });
  }
}

const byPlot = new Map(HOUSES.map((h) => [`${h.x / PLOT.x},${h.z / PLOT.z}`, h]));
export function houseAt(x, z) {
  const h = byPlot.get(`${Math.round(x / PLOT.x) || 0},${Math.round(z / PLOT.z) || 0}`);
  return h && Math.abs(x - h.x) < h.wide / 2 && Math.abs(z - h.z) < h.deep / 2 ? h : null;
}
// How high someone's feet are at this spot, or the street between two houses.
export function floorAt(x, z) {
  const h = houseAt(x, z);
  if (!h) return STREET;
  return h.tiled ? h.top + RIDGE * (1 - Math.abs(x - h.x) / (h.wide / 2)) : h.top;
}
