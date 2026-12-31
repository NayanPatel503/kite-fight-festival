const KEYS = {
  KeyA: 'pull', KeyW: 'pull', ArrowUp: 'pull', KeyD: 'release', ArrowDown: 'release', KeyS: 'spin', Space: 'spin', KeyZ: 'zoom', KeyR: 'run',
};
const WHEEL_MS = 165; // a turning wheel counts as held for this long after each click of it

export function watchInput(target, sky, onChange, taps, running = () => false) {
  const held = new Map(); // what is pressing -> action, so a key and a finger can overlap
  let last = '';
  const touches = new Map();
  const update = () => {
    const action = [...held.values()].at(-1);
    const input = { pull: action === 'pull', release: action === 'release' };
    const state = JSON.stringify(input);
    if (state === last || (!last && !held.size)) return;
    last = state;
    onChange(input);
  };

  function reel(source, direction) {
    held.delete(source);
    held.set(source, direction);
    update();
  }

  target.addEventListener('keydown', (e) => {
    if (!KEYS[e.code] || e.ctrlKey || e.metaKey || e.target.tagName === 'INPUT') return;
    e.preventDefault();
    const tap = taps[KEYS[e.code]];
    if (tap) {
      if (!e.repeat) tap();
      return;
    }
    if (!e.repeat && ['pull', 'release'].includes(KEYS[e.code])) reel(e.code, KEYS[e.code]);
  });
  target.addEventListener('keyup', (e) => {
    held.delete(e.code);
    update();
  });
  target.addEventListener('blur', () => {
    touches.clear();
    held.clear();
    update();
  });

  sky.addEventListener('contextmenu', (e) => e.preventDefault());
  sky.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    taps.spin();
  });

  // The last direction wins. Hold after the swipe to keep reeling.
  sky.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    e.preventDefault();
    if (running()) return;
    sky.setPointerCapture?.(e.pointerId);
    touches.set(e.pointerId, e.clientY);
  });
  sky.addEventListener('pointermove', (e) => {
    if (!touches.has(e.pointerId)) return;
    const dy = e.clientY - touches.get(e.pointerId);
    if (Math.abs(dy) < (held.has(e.pointerId) ? 6 : 9)) return;
    touches.set(e.pointerId, e.clientY);
    reel(e.pointerId, dy > 0 ? 'pull' : 'release');
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    sky.addEventListener(type, (e) => {
      if (!touches.delete(e.pointerId)) return;
      if (!held.delete(e.pointerId) && type === 'pointerup' && !running()) taps.spin();
      update();
    });
  }

  let wheelStop;
  sky.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (!e.deltaY || running()) return;
    reel('wheel', e.deltaY > 0 ? 'pull' : 'release');
    clearTimeout(wheelStop);
    wheelStop = setTimeout(() => {
      held.delete('wheel');
      update();
    }, WHEEL_MS);
  }, { passive: false });
}
