const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'pull', KeyS: 'release' };

export function watchInput(target, buttons, onChange) {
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

  for (const [action, button] of Object.entries(buttons)) {
    button.addEventListener('pointerdown', (e) => {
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
