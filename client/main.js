import { stepKite, tug } from '../shared/flight.js';
import { DESIGNS, thumbnail } from './designs.js';
import { createView } from './view.js';
import { watchInput } from './input.js';
import { createSound } from './sound.js';
import { SHOUTS, SHOUT_SECONDS } from '../shared/shouts.js';

const SNAPSHOT_MS = 1000 / 15;
const TUG_ECHO_MS = 500; // how long our own tug may be ahead of the server

// Seconds to move this frame. Capped, so a paused tab does not fast-forward.
export const frameTime = (elapsed) => Math.min(elapsed, 1 / 6);

export function cutText({ by, cut }, me, name) {
  if (by === me) return `You cut ${name(cut)}!`;
  if (cut === me) return `${name(by)} cut you!`;
  return `${name(by)} cut ${name(cut)}`;
}

// The top three, plus the player if they are lower down.
export const topScores = (kites, me) => [...kites]
  .sort((a, b) => b.score - a.score)
  .map((kite, i) => ({ kite, place: i + 1 }))
  .filter(({ kite, place }) => place <= 3 || kite.id === me);

const mix = (from, to, t) => from + (to - from) * t;

// Nudge our own predicted kite towards what the server says.
function correct(mine, server, tuggedLately) {
  const jump = Math.abs(mine.len - server.len) > 60 || (mine.down > 0) !== (server.down > 0);
  const { a, va, len, reel, nose, turn, tug: tugLeft, ...exact } = server;
  Object.assign(mine, exact);
  if (jump || !tuggedLately) Object.assign(mine, { turn, tug: tugLeft });
  for (const key of ['a', 'va', 'len', 'reel', 'nose']) mine[key] = mix(mine[key], server[key], jump ? 1 : 0.1);
}

function between(before, now, t) {
  if (!before || (before.down > 0) !== (now.down > 0)) return now;
  return { ...now, a: mix(before.a, now.a, t), len: mix(before.len, now.len, t), nose: mix(before.nose, now.nose, t), down: mix(before.down, now.down, t) };
}

function startPage() {
  const el = (id) => document.getElementById(id);
  let view;
  try {
    view = createView(el('sky'));
  } catch (error) {
    console.error(error);
    el('problem').hidden = false;
    el('problem').textContent = 'This browser cannot show 3D graphics.';
    el('play').disabled = true;
    return;
  }
  const buttons = { pull: el('pull'), release: el('release'), tug: el('tug'), shout: el('shout') };
  const sound = createSound();

  let room = null;
  let mine = null;
  let input = {};
  let sky = { wind: 1, kites: [] };
  let before = new Map();
  let skyAt = 0;
  let newsTimer;
  let tuggedAt = -Infinity;
  let shoutedAt = -Infinity;
  let favourite = SHOUTS[localStorage.getItem('shout')] ? Number(localStorage.getItem('shout')) : 0;

  const waitingText = () => (sky.kites.length < 2 ? 'Waiting for another player' : '');
  function tell(text) {
    el('news').textContent = text;
    clearTimeout(newsTimer);
    newsTimer = setTimeout(() => { el('news').textContent = waitingText(); }, 2500);
  }

  function showStart(problem) {
    room = mine = null;
    sky = { wind: 1, kites: [] };
    document.body.classList.remove('playing');
    el('game').hidden = true;
    el('start').hidden = false;
    el('play').disabled = false;
    el('problem').hidden = !problem;
    el('problem').textContent = problem;
    if (problem) el('play').textContent = 'Play again';
  }

  function onSky(next) {
    const alone = sky.kites.length < 2;
    before = new Map(sky.kites.map((kite) => [kite.id, kite]));
    sky = next;
    skyAt = performance.now();
    const server = sky.kites.find((kite) => kite.id === room.sessionId);
    if (!server) return;
    if (mine) correct(mine, server, performance.now() - tuggedAt < TUG_ECHO_MS);
    else mine = { ...server, input };
    if (alone !== sky.kites.length < 2 || !before.size) el('news').textContent = waitingText();
    el('scores').replaceChildren(...topScores(sky.kites, room.sessionId).map(({ kite, place }) => {
      const row = document.createElement('li');
      row.textContent = `${place}. ${kite.name}${kite.id === room.sessionId ? ' (you)' : ''}  ✂ ${kite.score}`;
      return row;
    }));
  }

  function onCut({ by, cut }) {
    sound.cut({ by, cut }, room.sessionId, sky.kites);
    if (by === room.sessionId) {
      el('shout').classList.add('glow');
      setTimeout(() => el('shout').classList.remove('glow'), 4000);
    }
    view.cut(cut, by === room.sessionId || cut === room.sessionId);
    const name = (id) => sky.kites.find((kite) => kite.id === id)?.name ?? 'Someone';
    tell(cutText({ by, cut }, room.sessionId, name));
  }

  function onShout({ id, shout }) {
    const from = sky.kites.find((kite) => kite.id === id);
    if (!from) return;
    view.say(id, SHOUTS[shout].text);
    sound.shout(shout, from, room.sessionId, sky.kites);
  }

  function shoutOut() {
    if (!room || performance.now() - shoutedAt < SHOUT_SECONDS * 1000) return;
    shoutedAt = performance.now();
    room.send('shout', favourite);
    el('shout').disabled = true;
    setTimeout(() => { el('shout').disabled = false; }, SHOUT_SECONDS * 1000);
  }

  function pickShout(i) {
    favourite = i;
    localStorage.setItem('shout', i);
    el('shout').textContent = SHOUTS[i].text;
  }

  function showSound() {
    el('sound').textContent = sound.isOn() ? '🔊' : '🔇';
    el('sound').setAttribute('aria-pressed', sound.isOn());
  }

  pickShout(favourite);
  showSound();
  el('sound').addEventListener('click', () => {
    sound.toggle();
    showSound();
    el('sound').blur();
  });
  el('more').addEventListener('click', () => {
    el('shouts').hidden = !el('shouts').hidden;
    el('more').setAttribute('aria-expanded', !el('shouts').hidden);
    el('more').blur();
  });
  el('shouts').append(...SHOUTS.map((choice, i) => {
    const button = Object.assign(document.createElement('button'), { type: 'button', textContent: `${choice.gujarati}  ${choice.text}` });
    button.addEventListener('click', () => {
      pickShout(i);
      el('shouts').hidden = true;
      el('more').setAttribute('aria-expanded', false);
      shoutOut();
    });
    return button;
  }));

  const savedDesign = Number(localStorage.getItem('design')) || 0;
  el('designs').append(...DESIGNS.map(({ name }, i) => {
    const choice = document.createElement('label');
    choice.title = name;
    const radio = Object.assign(document.createElement('input'), { type: 'radio', name: 'design', value: i, checked: i === savedDesign });
    radio.setAttribute('aria-label', name);
    choice.append(radio, thumbnail(i));
    return choice;
  }));
  el('name').value = localStorage.getItem('name') ?? '';
  el('start').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = el('name').value.trim();
    const design = Number(new FormData(el('start')).get('design'));
    localStorage.setItem('name', name);
    localStorage.setItem('design', design);
    el('play').disabled = true;
    sound.start();
    try {
      const joined = await new Colyseus.Client(location.origin).joinOrCreate('sky', { name, design });
      room = joined;
      room.reconnection.enabled = false; // the server does not hold places yet, so retries only delay the message
      room.send('input', input); // a button may already be held
      room.onMessage('sky', onSky);
      room.onMessage('cut', onCut);
      room.onMessage('shout', onShout);
      room.onLeave(() => showStart('Connection lost'));
      el('start').hidden = true;
      el('game').hidden = false;
      document.body.classList.add('playing');
      el('play').blur();
    } catch (error) {
      console.error(error);
      showStart('Could not join. Check your connection and try again.');
    }
  });

  watchInput(window, buttons, (next) => {
    input = next;
    if (mine) mine.input = next;
    room?.send('input', next);
  }, {
    tug() {
      if (!mine || mine.down) return;
      tuggedAt = performance.now();
      tug(mine);
      sound.tug();
      room?.send('tug');
    },
    shout: shoutOut,
  });

  let lastFrame = performance.now();
  function frame(now) {
    const dt = frameTime(Math.max(0, now - lastFrame) / 1000);
    lastFrame = now;
    if (mine && !mine.down) stepKite(mine, sky.wind, dt);
    sound.frame(mine, dt);
    const t = Math.min(1, Math.max(0, now - skyAt) / SNAPSHOT_MS);
    const kites = sky.kites.map((kite) => (kite.id === mine?.id ? mine : between(before.get(kite.id), kite, t)));
    view.draw({ kites, me: mine?.id, wind: sky.wind, dt });
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (typeof document !== 'undefined') startPage();
