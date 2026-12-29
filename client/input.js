const KEYS = {
  KeyA: 'pull', KeyW: 'pull', ArrowUp: 'pull', KeyD: 'release', ArrowDown: 'release', KeyS: 'tug', Space: 'tug', KeyQ: 'shout',
};
const HOLD_MS = 220; // holding the left button this long turns a tug into a pull
const WHEEL_MS = 220; // a turning wheel counts as held for this long after each click of it

export function watchInput(target, { tug, shout, sky, ...buttons }, onChange, taps, mouseOn) {
  const held = new Map(); // what is pressing -> action, so a key and a finger can overlap
  let last = '';
  let pullStart;

  const update = () => {
    const actions = new Set(held.values());
    const input = Object.fromEntries(Object.keys(buttons).map((action) => [action, actions.has(action)]));
    const state = JSON.stringify(input);
    if (state === last || (!last && !actions.size)) return;
    last = state;
    onChange(input);
  };

  target.addEventListener('keydown', (e) => {
    if (!KEYS[e.code] || e.ctrlKey || e.metaKey || e.target.tagName === 'INPUT') return;
    e.preventDefault();
    const tap = taps[KEYS[e.code]];
    if (tap) {
      if (!e.repeat) tap();
      return;
    }
    held.set(e.code, KEYS[e.code]);
    update();
  });
  target.addEventListener('keyup', (e) => {
    held.delete(e.code);
    update();
  });
  target.addEventListener('blur', () => {
    clearTimeout(pullStart);
    touches.forEach((timer) => clearTimeout(timer));
    touches.clear();
    held.clear();
    update();
  });

  for (const [button, tap] of [[tug, taps.tug], [shout, taps.shout]]) {
    button.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      tap();
    });
    button.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  sky.addEventListener('contextmenu', (e) => e.preventDefault());
  sky.addEventListener('mousedown', (e) => {
    e.preventDefault();
    if (!mouseOn()) return;
    if (e.button === 0) {
      taps.tug();
      pullStart = setTimeout(() => {
        held.set('mouse0', 'pull');
        update();
      }, HOLD_MS);
    }
    if (e.button === 1) taps.shout();
    if (e.button === 2) {
      held.set('mouse2', 'release');
      update();
    }
  });
  target.addEventListener('mouseup', (e) => {
    if (e.button === 0) clearTimeout(pullStart);
    held.delete(`mouse${e.button}`);
    update();
  });

  // Fingers: the left half of the sky is the left mouse button, the right half is the right one.
  const touches = new Map(); // finger -> the timer that turns its tug into a pull
  sky.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch' || !mouseOn()) return;
    e.preventDefault(); // no pretend mouse click afterwards
    if (e.offsetX < sky.clientWidth / 2) {
      taps.tug();
      touches.set(e.pointerId, setTimeout(() => {
        held.set(e.pointerId, 'pull');
        update();
      }, HOLD_MS));
    } else {
      held.set(e.pointerId, 'release');
      update();
    }
  });
  for (const type of ['pointerup', 'pointercancel']) {
    sky.addEventListener(type, (e) => {
      clearTimeout(touches.get(e.pointerId));
      touches.delete(e.pointerId);
      held.delete(e.pointerId);
      update();
    });
  }

  let wheelStop;
  sky.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (!e.deltaY || !mouseOn()) return;
    held.set('wheel', e.deltaY > 0 ? 'pull' : 'release');
    update();
    clearTimeout(wheelStop);
    wheelStop = setTimeout(() => {
      held.delete('wheel');
      update();
    }, WHEEL_MS);
  }, { passive: false });

  for (const [action, button] of Object.entries(buttons)) {
    button.addEventListener('pointerdown', (e) => {
      e.preventDefault(); // keeps keyboard focus off the button, or space would press it
      button.setPointerCapture?.(e.pointerId);
      held.set(e.pointerId, action);
      update();
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      button.addEventListener(type, (e) => {
        held.delete(e.pointerId);
        update();
      });
    }
    button.addEventListener('contextmenu', (e) => e.preventDefault());
  }
}
