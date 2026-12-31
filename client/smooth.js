// Turns uneven updates from the server into even movement on screen.
const SNAPSHOT_MS = 1000 / 15;
const EASED = ['a', 'el', 'va', 've', 'len', 'reel', 'nose', 'taut'];
const mix = (from, to, t) => from + (to - from) * t;

function between(before, now, t) {
  if (!before || (before.down > 0) !== (now.down > 0)) return now;
  return { ...now, a: mix(before.a, now.a, t), el: mix(before.el, now.el, t), taut: mix(before.taut, now.taut, t), len: mix(before.len, now.len, t), nose: mix(before.nose, now.nose, t), down: mix(before.down, now.down, t) };
}

// Shows everyone else slightly in the past, so a late update is there before it is needed.
// The delay grows on a bumpy connection and shrinks again when it calms down.
export function createPlayback() {
  const shots = [];
  let base = Infinity; // our clock minus the server's, for the fastest updates
  let bumps = 0;
  let clock = null; // the server time now on screen
  let lastNow = 0;
  return {
    push(sky, now) {
      const late = now - sky.time;
      base = Math.min(base + 0.5, late); // creeps up, in case the clocks run at different speeds
      bumps = Math.max(late - base, bumps * 0.99);
      shots.push(sky);
    },
    at(now) {
      if (!shots.length) return [];
      const goal = now - base - SNAPSHOT_MS - Math.min(bumps, 400);
      const passed = now - lastNow;
      lastNow = now;
      if (clock === null || Math.abs(goal - clock - passed) > 500) clock = goal;
      else clock += passed * Math.max(0.85, Math.min(1.15, 1 + (goal - clock - passed) / 500));
      while (shots.length > 2 && shots[1].time <= clock) shots.shift();
      const [before, next = before] = shots;
      const t = next === before ? 1 : Math.max(0, Math.min(1, (clock - before.time) / (next.time - before.time)));
      return next.kites.map((kite) => between(before.kites.find((k) => k.id === kite.id), kite, t));
    },
  };
}

// Compares our own predicted kite with the server's. Returns the small correction still owed.
export function correct(mine, server, spunLately) {
  const { a, el, va, ve, len, reel, nose, taut, spin, down, running, ...exact } = server;
  Object.assign(mine, exact);
  if (!running || !mine.running) mine.running = running && { ...running };
  else for (const key of ['x', 'y', 'z']) mine.running[key] += (running[key] - mine.running[key]) * (Math.hypot(running.x - mine.running.x, running.z - mine.running.z) > 4 ? 1 : 0.1);
  if (down > 0) {
    mine.down ||= down; // from here it falls on our own clock
    return null;
  }
  const jump = mine.down > 0 || Math.abs(mine.len - len) > 60;
  mine.down = 0;
  if (jump || !spunLately) mine.spin = spin;
  if (jump) {
    Object.assign(mine, { a, el, va, ve, len, reel, nose, taut });
    return null;
  }
  return { left: 1, by: Object.fromEntries(EASED.map((key) => [key, (server[key] - mine[key]) * (server.pench.length ? 0.3 : 0.1)])) };
}

// Pays the correction evenly until the next update is due.
export function settle(mine, owed, dt) {
  if (!owed) return;
  const part = Math.min(owed.left, (dt * 1000) / SNAPSHOT_MS);
  owed.left -= part;
  for (const key of EASED) mine[key] += owed.by[key] * part;
}

// Finds the sharpest picture the device can draw smoothly. Level 0 is the sharpest.
export function createDetail(level, lowest) {
  let frames = 0;
  let seconds = 0;
  let before = null; // the speed before the last drop, while we wait to see if it helped
  let enough = 45; // below this many pictures a second, try less detail
  return {
    level: () => level,
    frame(dt) {
      if (dt > 0.1) return; // loading, or a hidden tab
      frames++;
      seconds += dt;
      if (seconds < 1.5) return;
      const speed = frames / seconds;
      frames = seconds = 0;
      if (before && speed < before * 1.1) {
        level--; // it did not help, so detail is not what limits the speed
        enough = before * 0.75;
        before = null;
      } else if (speed < enough && level < lowest) {
        level++;
        before = speed;
      } else before = null;
    },
  };
}
