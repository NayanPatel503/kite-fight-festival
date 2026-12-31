import * as THREE from 'three';
import { handAt, handsOf, kitePos, knotOf, standPoint, towards } from '../shared/dome.js';
import { MAX_REEL, newKite } from '../shared/flight.js';
import { FALL_SECONDS, loosePos } from '../shared/loot.js';
import { MY_FLOOR } from '../shared/town.js';
import { H_FOV, STROKE, cameraPose, leanOf, nearness, strokesOf } from './space.js';
import { buildPlace } from './place.js';
import { createDetail } from './smooth.js';
import { STAGES } from '../shared/stages.js';
import { makeHands } from './hands.js';
import { colourOf, lineColour, makeKite, makeString, text } from './kite3d.js';
import { roundGlow } from './paint.js';
import { makePerson } from './people.js';

const vec = ({ x, y, z }) => new THREE.Vector3(x, y, z);
const BAR = 0.09; // width of the strength bar
const ZOOM = 2;
const DETAIL = [2, 1.5, 1, 0.75]; // screen sharpness steps, dropped on slow phones

function makeSparks(scene) {
  const MAX = 240;
  const positions = new Float32Array(MAX * 3).fill(-999);
  const colours = new Float32Array(MAX * 3);
  const sparks = Array.from({ length: MAX }, () => ({ life: 0, pull: 0, v: new THREE.Vector3() }));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({
    map: roundGlow(), size: 6, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, fog: false, blending: THREE.AdditiveBlending,
  }));
  points.frustumCulled = false;
  scene.add(points);
  let next = 0;
  return {
    points,
    emit(at, count, speed) {
      for (let n = 0; n < count; n++) {
        const i = next++ % MAX;
        sparks[i].life = 0.35 + Math.random() * 0.5;
        sparks[i].pull = speed;
        sparks[i].v.randomDirection().multiplyScalar(speed * (0.3 + Math.random()));
        positions.set([at.x, at.y, at.z], i * 3);
      }
    },
    update(dt) {
      sparks.forEach((s, i) => {
        s.life = Math.max(0, s.life - dt);
        s.v.y -= s.pull * 1.5 * dt;
        for (const [a, axis] of ['x', 'y', 'z'].entries()) positions[i * 3 + a] += s.v[axis] * dt;
        const glow = Math.min(1, s.life * 3);
        colours.set([glow, glow * 0.78, glow * 0.35], i * 3);
      });
      geometry.attributes.position.needsUpdate = geometry.attributes.color.needsUpdate = true;
    },
  };
}

function makeActor(scene, kite, isMe) {
  const paper = makeKite(kite, isMe);
  const string = makeString(isMe ? lineColour(kite) : colourOf(kite)); // rivals' strings are easy to tell apart
  const label = isMe ? text('You', '#ffe14d') : text(kite.name);
  const bar = (color) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ color, depthTest: false, toneMapped: false, sizeAttenuation: false, fog: false }));
    sprite.center.set(0, 0.5);
    return sprite;
  };
  const [back, fill] = [bar('#12202e'), bar('#8fd14f')];
  back.scale.set(BAR, 0.014, 1);
  label.renderOrder = isMe ? 8 : 5;
  back.renderOrder = 6;
  fill.renderOrder = 7;
  const person = isMe ? null : makePerson(colourOf(kite), Math.floor(kite.roof / 2));
  if (person) scene.add(person.group);
  scene.add(paper.group, string.mesh, label, back, fill);
  return {
    colour: isMe ? lineColour(kite) : colourOf(kite), paper, string, person, label, back, fill, sag: 1, ripple: 0, age: 0,
    hide() {
      for (const part of [paper.group, string.mesh, label, back, fill, person?.group]) if (part) part.visible = false;
    },
    dispose() {
      scene.remove(paper.group, string.mesh, label, back, fill);
      if (person) { scene.remove(person.group); person.dispose(); }
      paper.dispose();
      string.dispose();
      label.material.map.dispose();
      for (const sprite of [label, back, fill]) sprite.material.dispose();
    },
  };
}

// A cut kite on its way down, trailing what is left of its string.
function makeFalling(scene, loose) {
  const paper = makeKite({ ...loose, roof: 50 }, false);
  const string = makeString(lineColour(loose));
  const ring = new THREE.Sprite(new THREE.SpriteMaterial({ map: roundRing(), depthTest: false, toneMapped: false, sizeAttenuation: false, fog: false }));
  ring.scale.set(0.075, 0.075, 1);
  ring.renderOrder = 4;
  scene.add(paper.group, string.mesh, ring);
  return {
    update(now, time, camera) {
      const at = vec(loosePos(now));
      const down = now.age / FALL_SECONDS;
      const size = Math.max(0.55, 0.32 * Math.sqrt(at.distanceTo(camera.position)));
      paper.group.position.copy(at);
      paper.group.scale.setScalar(size);
      if (down < 1) {
        paper.group.lookAt(camera.position);
        paper.face.rotation.set(Math.sin(time * 2.3) * 0.7, Math.sin(time * 1.7) * 0.8, Math.sin(time * 1.1) * 1.4);
      } else {
        paper.group.rotation.set(-1.3, 0.4, 0);
        paper.face.rotation.set(0, 0, 0.6);
      }
      paper.update(time, 1);
      const end = at.clone().add({ x: Math.sin(time) * size, y: -size * (down < 1 ? 7 : 0.2), z: size * 1.5 });
      string.update({ from: end, tip: at, sag: size * 0.6, ripple: size * 0.35, hum: 0, time, camera });
      ring.position.copy(at);
    },
    dispose() {
      scene.remove(paper.group, string.mesh, ring);
      paper.dispose();
      string.dispose();
      ring.material.dispose();
    },
  };
}
let ringPicture;
function roundRing() {
  if (ringPicture) return ringPicture;
  const canvas = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
  const c = canvas.getContext('2d');
  for (const [colour, width] of [['#12202e99', 9], ['#ffffff', 4]]) {
    c.strokeStyle = colour;
    c.lineWidth = width;
    c.beginPath();
    c.arc(32, 32, 26, 0, 7);
    c.stroke();
  }
  ringPicture = new THREE.CanvasTexture(canvas);
  return ringPicture;
}

export function createView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1200);
  camera.rotation.order = 'YXZ';
  const place = buildPlace(scene);
  place.show(STAGES[0]);
  const nobody = newKite({ id: null, name: '', roof: 51 }); // the view before joining
  const sparks = makeSparks(scene);
  const actors = new Map();
  const falling = new Map(); // cut kite -> its drawing
  const eye = new THREE.Vector3(); // where I stand, away from the middle only when I run
  let steps = 0;
  const knots = new Map(); // rival -> where our strings hold each other, eased
  const snapped = []; // ends of cut strings, falling
  let knot = null; // where my string is caught, for the bars beside it
  let look = null;
  let time = 0;
  let shake = 0;
  let lean = 0;
  let stroke = 0; // strokes made since I began to pull; 0 when I do not
  let zoomed = false;
  let closeness = 1; // eases towards the zoom that is wanted
  const sharpest = DETAIL.findIndex((d) => d <= devicePixelRatio);
  const detail = createDetail(sharpest < 0 ? DETAIL.length - 1 : sharpest, DETAIL.length - 1);

  // Get one of everything ready now, so nothing stops the picture when a player arrives.
  const spare = makeActor(scene, nobody, true);
  const spareRival = makeActor(scene, nobody, false);
  const hands = makeHands();
  scene.add(hands.group);
  renderer.compile(scene, camera);
  for (const actor of [spare, spareRival]) actor.hide();
  hands.group.visible = false;

  function resize() {
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    const sharp = DETAIL[detail.level()];
    if (renderer.getPixelRatio() === sharp && canvas.width === Math.floor(w * sharp) && canvas.height === Math.floor(h * sharp)) return;
    renderer.setPixelRatio(sharp);
    renderer.setSize(w, h, false);
    sparks.points.material.size = 6 * sharp;
  }

  function lens(dt) {
    closeness += ((zoomed ? ZOOM : 1) - closeness) * Math.min(1, dt * 8);
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(H_FOV / 2)) / Math.max(0.85, camera.aspect) / closeness));
    camera.updateProjectionMatrix();
  }

  const tall = () => Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));

  function aim(mine, dt) {
    const runner = mine?.running;
    const goal = runner ? { yaw: runner.yaw, pitch: runner.pitch ?? 0.12 } : mine ? cameraPose(mine, tall()) : { yaw: Math.sin(time * 0.08) * 0.3, pitch: 0.2 };
    look ??= goal;
    const ease = 1 - Math.exp(-dt * (runner ? 14 : 5.5));
    lean += ((mine && !runner ? leanOf(goal.yaw - look.yaw, mine.a) : 0) - lean) * (1 - Math.exp(-dt * 5));
    if (runner) steps += dt * runner.speed * 1.5;
    eye.lerp(runner ? new THREE.Vector3(runner.x, runner.y - MY_FLOOR + Math.abs(Math.sin(steps)) * 0.09, runner.z) : new THREE.Vector3(), 1 - Math.exp(-dt * 16));
    camera.position.copy(eye);
    for (const key of Object.keys(goal)) look[key] += (goal[key] - look[key]) * ease;
    shake = Math.max(0, shake - dt * 1.6);
    const jolt = shake * shake * 0.05;
    // Each stroke tugs at my shoulders, left and right in turn.
    const tug = Math.sin((stroke % 1) * Math.PI) * 0.007;
    camera.rotation.set(look.pitch + tug + (Math.random() - 0.5) * jolt, -look.yaw + (Math.random() - 0.5) * jolt, lean + (stroke % 2 < 1 ? -tug : tug));
    camera.updateMatrixWorld();
  }

  // Shows my hands and returns where they hold the string.
  function holdReel(mine, dt, pulled) {
    hands.group.visible = !!mine && !mine.running;
    if (!mine) return null;
    if (mine.running) return vec(handAt(mine));
    const width = tall() * camera.aspect;
    const at = camera.localToWorld(new THREE.Vector3(width * 0.24, -0.44 * tall(), -1));
    hands.group.position.copy(at);
    hands.group.quaternion.copy(camera.quaternion);
    hands.group.scale.setScalar(Math.min(1.45 / closeness, width * 2.45));
    const halfWidth = (mine.pench.length ? 0.0016 : 0.0009) * at.distanceTo(camera.position) / hands.group.scale.x;
    const kite = camera.worldToLocal(vec(kitePos(mine)));
    kite.multiplyScalar(1 / Math.max(0.1, -kite.z)); // seen on the plane of the hands, one unit ahead
    hands.group.worldToLocal(camera.localToWorld(kite));
    const grip = hands.update(dt, mine, pulled, lineColour(mine), halfWidth, kite);
    return hands.group.localToWorld(grip.clone());
  }

  // Where my string and a hooked one hold each other, and how hard they saw.
  function bendAt(mine, kite, dt) {
    const spot = knotOf(mine, kite);
    if (!spot) return null;
    const goal = vec(spot);
    const at = knots.get(kite.id)?.lerp(goal, 1 - Math.exp(-dt * 14)) ?? goal;
    knots.set(kite.id, at);
    const saw = Math.max(mine.strain * mine.grip, Math.abs(mine.reel) / MAX_REEL, Math.abs(kite.reel) / MAX_REEL);
    // It runs back and forth along my string while someone pulls.
    const along = vec(towards(mine.a, mine.el)).sub(at).normalize();
    return { at: at.clone().addScaledVector(along, Math.sin(time * 38) * 0.006 * saw), saw };
  }

  function pose(actor, kite, me, dt, hand, bends, quiet) {
    const at = vec(kitePos(kite));
    const far = at.length();
    const { paper, string, person, label, back, fill } = actor;
    const size = 0.32 * Math.sqrt(far); // shrinks with distance, but never to a dot
    paper.group.position.copy(at);
    paper.group.scale.setScalar(size);
    paper.group.lookAt(camera.position);
    // Every stroke of the hands jerks the kite, and pulled tight its paper trembles.
    const beat = kite === me && stroke ? stroke : time / STROKE + kite.roof * 0.37;
    const jerk = kite.taut * Math.sin((beat % 1) * Math.PI);
    paper.face.rotation.set(-0.25 - jerk * 0.3, kite.taut * Math.sin(time * 43) * 0.08, -kite.nose + Math.sin(time * 5 + kite.roof) * 0.04 + kite.taut * Math.sin(time * 57) * 0.02);
    paper.update(time, kite.safe > 0 ? 0.45 : 1);

    paper.group.visible = string.mesh.visible = label.visible = !kite.down; // the falling kite is drawn on its own

    const stand = vec(standPoint(me, kite));
    if (person && kite.running) {
      const { x, y, z, yaw, speed } = kite.running;
      person.group.position.set(x, y, z);
      person.group.rotation.y = -yaw;
      person.run(speed > 1 ? time * 11 : 0);
    } else if (person) {
      person.group.position.copy(stand);
      person.group.rotation.y = Math.atan2(stand.x - at.x, stand.z - at.z);
      person.pull(kite.taut, Math.sin(beat * Math.PI));
    }
    const slack = kite.pench.length ? 0 : 1 - kite.taut;
    actor.sag += (slack - actor.sag) * Math.min(1, dt * (slack < actor.sag ? 14 : 5)); // tight at once, loose slowly
    // Let out, it hangs in a long curve that the wind pushes about.
    const hang = actor.sag * far * (0.045 + 0.08 * Math.max(0, kite.reel) / MAX_REEL);
    const near = kite === me || bends.length ? 1 : me === nobody ? 0 : nearness(me, kite);
    string.mesh.material.opacity = 0.22 + near * 0.78;
    label.material.opacity = kite === me ? 1 : near;
    actor.age += dt;
    actor.ripple += ((kite.pench.length ? 0 : Math.max(0, kite.reel) / MAX_REEL) - actor.ripple) * Math.min(1, dt * 4);
    if (!kite.down) {
      const from = hand ?? vec(handsOf(me, kite));
      actor.held = from;
      string.update({ from, tip: at, sag: hang, bow: hang * 0.7 * Math.sin(time * 0.5 + kite.roof), ripple: actor.ripple * far * 0.006 + actor.sag * far * 0.0015, hum: kite.taut * far * 0.0006, time, camera, bends, wide: bends.length ? 0.0016 : kite === me ? 0.0009 : 0.0008 });
    }

    const above = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion); // on screen, even when looking straight up
    label.position.copy(at).addScaledVector(above, size * 1.5);
    if (quiet || !near || (kite === me && actor.age > 5)) label.visible = false; // only what is close to my kite matters
    const showBar = !kite.down && near > 0.5 && !(quiet && bends.length) && (kite.pench.length || kite.str < 100);
    back.visible = fill.visible = showBar;
    if (!showBar) return;
    back.position.copy(at).addScaledVector(new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion), (-BAR / 2) * far).addScaledVector(above, -size * 1.7);
    fill.position.copy(back.position);
    fill.scale.set(Math.max(0.001, BAR * (kite.str / 100)), 0.009, 1);
    fill.material.color.set(kite.str > 35 ? '#8fd14f' : '#ff4d4d');
  }

  return {
    showPlace: place.show,
    zoom(on) { zoomed = on; },
    cut(id, minePlaysPart) {
      const actor = actors.get(id);
      if (!actor) return;
      const at = actor.lastCrossing ?? actor.paper.group.position;
      sparks.emit(at, 70, at.distanceTo(camera.position) * 0.12);
      if (minePlaysPart) shake = 1;
      // What is left in their hand whips back and drops.
      if (actor.held && snapped.length < 6) {
        const string = makeString(actor.colour);
        scene.add(string.mesh);
        snapped.push({ id, string, from: actor.held.clone(), tip: at.clone(), age: 0 });
      }
    },
    knot: () => knot,
    draw({ kites, me, dt, pulled, loose }) {
      stroke = strokesOf(pulled);
      time += dt;
      detail.frame(dt);
      resize();
      lens(dt);
      const mine = kites.find((kite) => kite.id === me);
      aim(mine, dt);
      const held = holdReel(mine, dt, pulled);

      for (const [id, actor] of actors) {
        if (kites.some((kite) => kite.id === id)) continue;
        actor.dispose();
        actors.delete(id);
      }
      const hooked = new Map(); // rival -> where our strings hold each other
      for (const kite of kites) {
        if (!actors.has(kite.id)) actors.set(kite.id, makeActor(scene, kite, kite.id === me));
        const bend = mine?.pench.includes(kite.id) && bendAt(mine, kite, dt);
        if (!bend) {
          if (knots.delete(kite.id)) for (const id of [kite.id, me]) if (actors.has(id)) actors.get(id).ripple = 2.5; // let go, both strings swing
          continue;
        }
        hooked.set(kite, bend);
      }
      for (const kite of kites) {
        const bends = kite === mine ? [...hooked.values()].map(({ at }) => at) : hooked.has(kite) ? [hooked.get(kite).at] : [];
        pose(actors.get(kite.id), kite, mine ?? nobody, dt, kite.id === me ? held : null, bends, hooked.size > 0);
      }
      knot = null;
      for (const [kite, { at: spot, saw }] of hooked) {
        const at = spot.clone().multiplyScalar(Math.min(vec(kitePos(kite)).length(), vec(kitePos(mine)).length()) * 0.8);
        for (const { id } of [mine, kite]) actors.get(id).lastCrossing = at;
        // Sparks fly only while a string is moving, because only then is there damage.
        if (saw > 0.15) sparks.emit(at, Math.random() < saw ? 2 : 0, at.length() * 0.05);
        const seen = at.clone().project(camera);
        if (!knot || kite.str < knot.str) knot = { id: kite.id, str: kite.str, // of several, the one nearest to snapping
          x: (seen.x + 1) / 2, y: (1 - seen.y) / 2 };
      }
      for (const [id, drawing] of falling) {
        if (loose.some((kite) => kite.id === id)) continue;
        drawing.dispose();
        falling.delete(id);
      }
      for (const kite of loose) {
        if (!falling.has(kite.id)) falling.set(kite.id, makeFalling(scene, kite));
        falling.get(kite.id).update(kite, time, camera);
      }
      for (const s of [...snapped]) {
        s.age += dt;
        if (s.id === me && held && !mine.running) s.from.copy(held);
        s.tip.lerp(s.from, dt * 1.6);
        s.tip.y -= dt * s.age * s.tip.length() * 0.7;
        const size = s.tip.distanceTo(s.from);
        s.string.update({ from: s.from, tip: s.tip, sag: size * s.age * 0.2, ripple: size * 0.05, hum: 0, time: time * 3, camera });
        if (s.age < 1.1) continue;
        scene.remove(s.string.mesh);
        s.string.dispose();
        snapped.splice(snapped.indexOf(s), 1);
      }
      sparks.update(dt);
      place.update(time);
      renderer.render(scene, camera);
    },
  };
}
