import * as THREE from 'three';
import { stringTint } from './kite3d.js';
import { strokesOf } from './space.js';

// Atlas rows, measured from the top. Each origin is the contact between finger and line.
const POSES = {
  pinch: [0, 312, 112, 162],
  pull: [330, 620, 169, 461],
  guide: [630, 905, 104, 790],
  open: [908, 1254, 329, 1028],
};
const SIZE = 1254;
const UNIT = 1 / 1210;
// Where the hands meet on the string, in their own units. The middle of the picture is at x = -0.1.
const MEET = { x: -0.1, y: -0.08 };
const APART = 0.09; // the left hand takes the string this far above the right one
const mix = THREE.MathUtils.lerp;
const ease = THREE.MathUtils.smoothstep;

function poseGeometry([top, bottom, x, y]) {
  const geometry = new THREE.PlaneGeometry(SIZE * UNIT, (bottom - top) * UNIT);
  geometry.translate((SIZE / 2 - x) * UNIT, (y - (top + bottom) / 2) * UNIT, 0);
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setY(i, 1 - mix(bottom, top, uv.getY(i)) / SIZE);
  }
  return geometry;
}

// Local to the hands, with a vertex exactly at each grip. The slack end trails
// the lower wrist. Keep it behind pinched fingers but visible over an open palm.
function makeTail() {
  const steps = 12;
  const geometry = new THREE.PlaneGeometry(1, 1, 1, steps * 2);
  const positions = geometry.attributes.position;
  positions.setUsage(THREE.DynamicDrawUsage);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  let drift = 0;
  let previousX = 0;
  function draw(dt, high, low, loose, tension, slip, colour, width) {
    stringTint(colour, mesh.material.color);
    mesh.position.copy(high);
    const dx = low.x - high.x;
    const dy = low.y - high.y;
    const dz = low.z - high.z;
    drift = THREE.MathUtils.clamp((drift + previousX - low.x) * Math.exp(-dt * 7), -0.14, 0.14);
    previousX = low.x;
    const sag = Math.min(0.06, Math.hypot(dx, dy) * 0.13) * (1 - tension);
    const sway = loose * Math.sin(slip * 0.12) * Math.min(0.018, -dy * 0.1);
    function pair(i, x, y, z, angle) {
      const a = width * Math.cos(angle);
      const b = width * Math.sin(angle);
      positions.setXYZ(i * 2, x - a, y - b, z);
      positions.setXYZ(i * 2 + 1, x + a, y + b, z);
    }
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const bow = 4 * t * (1 - t);
      const angle = Math.atan2(dx + sway * 4 * (1 - 2 * t), -dy + sag * 4 * (1 - 2 * t));
      pair(i, dx * t + sway * bow, dy * t - sag * bow, dz * t, angle);
      if (i) pair(steps + i, dx + drift * (1 - Math.exp(-6 * t)) + sway * t, dy - t * 1.6, dz, 0);
    }
    positions.needsUpdate = true;
  }
  return { mesh, draw };
}

export function makeHands(texture = new THREE.TextureLoader().load('/photos/flight-hands.webp')) {
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  const poses = Object.fromEntries(Object.entries(POSES).map(([key, row]) => [key, poseGeometry(row)]));
  const group = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({
    map: texture, transparent: true, alphaTest: 0.12, depthTest: false, depthWrite: false, toneMapped: false, fog: false,
  });
  const sides = [1, -1].map((side) => {
    const hand = new THREE.Mesh(poses.pinch, material);
    hand.scale.x = side;
    hand.frustumCulled = false;
    group.add(hand);
    return hand;
  });
  const tail = makeTail();
  group.add(tail.mesh);
  let work = 0;
  let reach = 0; // the left hand comes in faster, to be there for the first grip
  let loose = 0;
  let beat = 0;
  let flick = 0;
  let slip = 0;
  let idle = 0;
  const low = new THREE.Vector3();
  return {
    group,
    // `kite` is where the kite appears, on the plane of the hands.
    update(dt, { reel, spin, input, taut = 0, down }, pulled, colour = '#f7f2e6', width = 0.0012, kite = null) {
      tail.mesh.visible = !down;
      const sending = !down && !pulled && (input?.release || reel > 20);
      work += ((pulled ? 1 : 0) - work) * (1 - Math.exp(-dt * 15));
      reach += ((pulled ? 1 : 0) - reach) * (1 - Math.exp(-dt * (pulled ? 32 : 13)));
      loose += ((sending ? 1 : 0) - loose) * (1 - Math.exp(-dt * 13));
      flick += ((!down && spin > 5 ? 1 : 0) - flick) * (1 - Math.exp(-dt * 22));
      if (pulled) beat = strokesOf(pulled); // let go, the hands leave from where they are
      slip += dt * Math.max(0, reel);
      idle += dt;

      // The left hand takes the string where the hands meet, both arms open wide, and the string runs through
      // the loose fingers of the right. Then the right holds it while the left lets go and comes back.
      const phase = beat % 1;
      const drawing = phase < 0.5;
      const wide = Math.sin(phase * Math.PI) ** 2;
      const lean = kite ? THREE.MathUtils.clamp((kite.x - MEET.x) / Math.max(0.3, kite.y - MEET.y), -0.3, 0.3) * APART : 0;
      const [right, left] = sides;
      right.position.set(
        mix(-0.03 + loose * 0.05, MEET.x + wide * 0.32, work),
        mix(-0.04 - loose * 0.03, MEET.y + wide * 0.03, work) + flick * 0.055 + Math.sin(idle * 1.9) * 0.004 + loose * Math.sin(slip * 0.17) * 0.007,
        0,
      );
      left.position.set(
        mix(-1.05, MEET.x + lean - wide * 0.46, reach),
        mix(-0.2, MEET.y + APART - wide * 0.1, reach),
        0,
      );
      right.rotation.set(0, 0.075, mix(-0.12 - flick * 0.2, -0.17 + wide * 0.13, work));
      left.rotation.set(0, -0.075, mix(0, 0.1 - wide * 0.16, work));
      const near = 1 + work * 0.07 * (1 - wide);
      right.scale.set(near, near, 1);
      left.scale.set(-near, near, 1);
      const pulling = work > 0.48;
      if (pulling) right.geometry = drawing && phase > 0.06 ? poses.guide : poses.pinch;
      else right.geometry = loose > 0.55 ? poses.open : loose > 0.18 ? poses.guide : poses.pinch;
      left.geometry = pulling && drawing ? poses.pull : poses.guide;
      right.renderOrder = right.geometry === poses.open ? 1 : 4;
      left.renderOrder = 3;
      // The slack falls from the left hand while it holds the string, and from the right one otherwise.
      const anchor = right.position;
      const held = work * (drawing ? 1 : 1 - ease(phase, 0.5, 0.7));
      low.set(anchor.x, anchor.y - 0.2, 0).lerp(left.position, held);
      tail.draw(dt, anchor, low, loose, taut * held, slip, colour, width);
      return anchor;
    },
  };
}
