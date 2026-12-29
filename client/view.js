import * as THREE from 'three';
import { stringsCross } from '../shared/fight.js';
import { kitePos, newKite, roofX } from '../shared/flight.js';
import { H_FOV, cameraPose, crossingPoint, handPoint, toWorld } from './space.js';
import { buildPlace } from './place.js';
import { createDetail } from './smooth.js';
import { colourOf, makeHands, makeKite, makePerson, makeString, text } from './kite3d.js';

const vec = ({ x, y, z }) => new THREE.Vector3(x, y, z);
const DETAIL = [2, 1.5, 1, 0.75]; // screen sharpness steps, dropped on slow phones

function roundGlow() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const c = canvas.getContext('2d');
  const glow = c.createRadialGradient(16, 16, 0, 16, 16, 16);
  glow.addColorStop(0, '#fff');
  glow.addColorStop(0.3, '#fffc');
  glow.addColorStop(1, '#fff0');
  c.fillStyle = glow;
  c.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(canvas);
}

function makeSparks(scene) {
  const MAX = 240;
  const positions = new Float32Array(MAX * 3).fill(-999);
  const colours = new Float32Array(MAX * 3);
  const sparks = Array.from({ length: MAX }, () => ({ life: 0, v: new THREE.Vector3() }));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({
    map: roundGlow(), size: 9, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: THREE.AdditiveBlending,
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
        sparks[i].v.randomDirection().multiplyScalar(speed * (0.3 + Math.random()));
        positions.set([at.x, at.y, at.z], i * 3);
      }
    },
    update(dt) {
      sparks.forEach((s, i) => {
        s.life = Math.max(0, s.life - dt);
        s.v.y -= 9 * dt;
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
  const string = makeString(colourOf(kite));
  const label = isMe ? text('You', '#ffe14d') : text(kite.name);
  const bar = (color) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ color, depthTest: false, fog: false, toneMapped: false, sizeAttenuation: false }));
    sprite.center.set(0, 0.5);
    return sprite;
  };
  const [back, fill] = [bar('#12202e'), bar('#8fd14f')];
  back.scale.set(0.15, 0.022, 1);
  label.renderOrder = isMe ? 8 : 5;
  back.renderOrder = 6;
  fill.renderOrder = 7;
  const person = isMe ? null : makePerson(colourOf(kite));
  if (person) {
    const stand = toWorld(roofX(kite), 0);
    person.group.position.set(stand.x, stand.y - 1.36, 0.45);
    scene.add(person.group);
  }
  scene.add(paper.group, string.mesh, label, back, fill);
  return {
    paper, string, label, back, fill, sag: 1, bubble: null, bubbleLeft: 0,
    say(words) {
      this.hush();
      this.bubble = text(words, '#ffffff', 'rgba(18,32,46,0.88)');
      this.bubble.renderOrder = 9;
      this.bubbleLeft = 2.4;
      scene.add(this.bubble);
    },
    hush() {
      if (!this.bubble) return;
      scene.remove(this.bubble);
      this.bubble.material.map.dispose();
      this.bubble.material.dispose();
      this.bubble = null;
    },
    hide() {
      for (const part of [paper.group, string.mesh, label, back, fill, person?.group]) if (part) part.visible = false;
    },
    dispose() {
      this.hush();
      scene.remove(paper.group, string.mesh, label, back, fill);
      if (person) { scene.remove(person.group); person.dispose(); }
      paper.dispose();
      string.dispose();
      label.material.map.dispose();
      for (const sprite of [label, back, fill]) sprite.material.dispose();
    },
  };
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
  const nobody = newKite({ id: null, name: '', roof: 51 }); // the view before joining
  const sparks = makeSparks(scene);
  const actors = new Map();
  let hands = null;
  let handsOf = null;
  let look = null;
  let time = 0;
  let shake = 0;
  const sharpest = DETAIL.findIndex((d) => d <= devicePixelRatio);
  // The last level keeps the lowest sharpness and also drops the shadows.
  const detail = createDetail(sharpest < 0 ? DETAIL.length - 1 : sharpest, DETAIL.length);

  // Get one of everything ready now, so nothing stops the picture when a player arrives.
  const spare = makeActor(scene, nobody, true);
  const spareRival = makeActor(scene, nobody, false);
  const spareHands = makeHands('#ffffff');
  scene.add(spareHands.group);
  renderer.compile(scene, camera);
  for (const actor of [spare, spareRival]) actor.hide();
  spareHands.group.visible = false;

  function resize() {
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    const sharp = DETAIL[Math.min(detail.level(), DETAIL.length - 1)];
    place.sun.castShadow = detail.level() < DETAIL.length;
    if (renderer.getPixelRatio() === sharp && canvas.width === Math.floor(w * sharp) && canvas.height === Math.floor(h * sharp)) return;
    renderer.setPixelRatio(sharp);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(H_FOV / 2)) / camera.aspect));
    camera.updateProjectionMatrix();
    sparks.points.material.size = 9 * sharp;
  }

  function aim(mine, dt) {
    const goal = mine
      ? cameraPose(mine)
      : { ...cameraPose(nobody), yaw: Math.sin(time * 0.08) * 0.3 };
    if (!look || Math.abs(look.x - goal.x) > 12) look = goal;
    const ease = 1 - Math.exp(-dt * 6);
    for (const key of Object.keys(goal)) look[key] += (goal[key] - look[key]) * ease;
    shake = Math.max(0, shake - dt * 1.6);
    const jolt = shake * shake * 0.05;
    camera.position.set(look.x, look.y, look.z);
    camera.rotation.set(look.pitch + (Math.random() - 0.5) * jolt, -look.yaw + (Math.random() - 0.5) * jolt, 0);
    camera.updateMatrixWorld();
  }

  function holdReel(mine, dt) {
    if (handsOf !== mine?.id) {
      if (hands) scene.remove(hands.group);
      hands = mine ? makeHands(colourOf(mine)) : null;
      handsOf = mine?.id;
      if (hands) scene.add(hands.group);
    }
    if (!hands) return null;
    const at = vec(handPoint(look, mine, Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))));
    hands.group.position.copy(at);
    // A pull draws the hands back sharply.
    const strain = Math.max(0, -mine.reel) / 140;
    hands.group.position.y -= strain * 0.05;
    hands.group.rotation.set(strain * 0.35, camera.rotation.y, 0, 'YXZ');
    hands.update(dt, mine.down ? 0 : mine.reel, time);
    return at;
  }

  function pose(actor, kite, wind, dt, start) {
    const at = vec(toWorld(...Object.values(kitePos(kite))));
    const gone = kite.down ? 3 - kite.down : 0;
    at.x += wind * gone * 6;
    at.y -= gone * gone * 1.6;
    at.z -= gone * 4;
    const { paper, string, label, back, fill } = actor;
    const size = 0.9 + at.distanceTo(camera.position) * 0.034;
    paper.group.position.copy(at);
    paper.group.scale.setScalar(size);
    paper.group.lookAt(camera.position);
    paper.face.rotation.set(kite.down ? gone * 2.6 : -0.25, kite.down ? gone * 1.7 : 0, -kite.nose + Math.sin(time * 5 + kite.roof) * 0.04);
    paper.update(time, kite.safe > 0 ? 0.45 : 1);

    const slack = kite.crossed ? 0 : 1 - Math.min(1, Math.abs(kite.reel) / 140) * 0.7;
    actor.sag += (slack - actor.sag) * Math.min(1, dt * 9);
    if (kite.down) string.update(at.clone().add(new THREE.Vector3(-wind * 2, -6 + Math.sin(time * 5), 1.5)), at, 0.8, camera);
    else string.update(start ?? vec(toWorld(roofX(kite), 0)), at, actor.sag * kite.len * 0.003, camera);

    label.position.copy(at).y += size * 1.5;
    if (actor.bubble) {
      actor.bubbleLeft -= dt;
      if (actor.bubbleLeft < 0) actor.hush();
      else actor.bubble.position.copy(at).y += size * 1.5 + at.distanceTo(camera.position) * 0.075;
    }
    const showBar = !kite.down && (kite.crossed || kite.str < 100);
    back.visible = fill.visible = showBar;
    if (!showBar) return;
    back.position.copy(at).addScaledVector(new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion), -0.075 * at.distanceTo(camera.position)).y -= size * 1.7;
    fill.position.copy(back.position);
    fill.scale.set(Math.max(0.001, 0.15 * (kite.str / 100)), 0.015, 1);
    fill.material.color.set(kite.str > 35 ? '#8fd14f' : '#ff4d4d');
  }

  return {
    say(id, words) {
      actors.get(id)?.say(words);
    },
    cut(id, minePlaysPart) {
      const actor = actors.get(id);
      if (!actor) return;
      sparks.emit(actor.lastCrossing ?? actor.paper.group.position, 90, 9);
      if (minePlaysPart) shake = 1;
    },
    draw({ kites, me, wind, dt }) {
      time += dt;
      detail.frame(dt);
      resize();
      const mine = kites.find((kite) => kite.id === me);
      aim(mine, dt);
      const reelAt = holdReel(mine, dt);

      for (const [id, actor] of actors) {
        if (kites.some((kite) => kite.id === id)) continue;
        actor.dispose();
        actors.delete(id);
      }
      for (const kite of kites) {
        if (!actors.has(kite.id)) actors.set(kite.id, makeActor(scene, kite, kite.id === me));
        pose(actors.get(kite.id), kite, wind, dt, kite.id === me ? reelAt : null);
      }
      const crossed = kites.filter((kite) => kite.crossed);
      crossed.forEach((a, i) => {
        for (const b of crossed.slice(i + 1)) {
          if (!stringsCross(a, b)) continue;
          const p = crossingPoint(a, b);
          const at = vec(toWorld(p.x, p.y));
          for (const kite of [a, b]) actors.get(kite.id).lastCrossing = at;
          // Sparks fly only while a string is moving, because only then is there damage.
          if (a.reel || b.reel) sparks.emit(at, 2, 4);
        }
      });
      sparks.update(dt);
      place.update(time, camera);
      renderer.render(scene, camera);
    },
  };
}
