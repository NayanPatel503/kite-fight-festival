const STEER = 90; // pixels a finger moves for a full turn when running
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Pointer steering is reserved for running.
export function watchPointer(sky) {
  let mouse = null; // -1 to 1 each way, up is positive
  let finger = null;
  const size = () => ({ w: sky.clientWidth, h: sky.clientHeight });

  sky.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch' || finger) return;
    e.preventDefault();
    finger = { id: e.pointerId, from: { x: e.offsetX, y: e.offsetY }, by: { x: 0, y: 0 } };
    sky.setPointerCapture?.(e.pointerId);
  });
  sky.addEventListener('pointermove', (e) => {
    const { w, h } = size();
    if (e.pointerType !== 'touch') mouse = { x: (e.offsetX / w) * 2 - 1, y: 1 - (e.offsetY / h) * 2 };
    else if (e.pointerId === finger?.id) finger.by = { x: e.offsetX - finger.from.x, y: finger.from.y - e.offsetY };
  });
  for (const type of ['pointerup', 'pointercancel']) sky.addEventListener(type, (e) => { if (e.pointerId === finger?.id) finger = null; });

  return {
    // A runner goes forward by themselves. The mouse steers, and at the bottom of the picture it stops them.
    steer() {
      if (finger) return { turn: clamp(finger.by.x / STEER, -1, 1), go: finger.by.y > -70, look: 0.12 };
      if (!mouse) return { turn: 0, go: false, look: 0.12 };
      return { turn: Math.sign(mouse.x) * Math.max(0, Math.abs(mouse.x) - 0.06), go: mouse.y > -0.7, look: 0.12 + Math.max(0, mouse.y) * 0.7 };
    },
  };
}
