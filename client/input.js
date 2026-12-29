const KEYS = { KeyW: 'pull', ArrowUp: 'pull', KeyS: 'release', ArrowDown: 'release', Space: 'tug' };

export function watchInput(target, { tug, ...buttons }, onChange, onTug) {
  const held = new Map(); // what is pressing -> action, so a key and a finger can overlap
  let last = '';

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
    if (KEYS[e.code] === 'tug') {
      if (!e.repeat) onTug();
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
    held.clear();
    update();
  });

  tug.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    onTug();
  });
  tug.addEventListener('contextmenu', (e) => e.preventDefault());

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
