import { stepKite, tug } from '../shared/flight.js';
import { DESIGNS, thumbnail } from './designs.js';
import { createView } from './view.js';
import { watchInput } from './input.js';
import { createSound } from './sound.js';
import { correct, createPlayback, settle } from './smooth.js';
import { SHOUTS, SHOUT_SECONDS } from '../shared/shouts.js';

const TUG_ECHO_MS = 500; // how long our own tug may be ahead of the server
const COME_BACK_MS = 20000; // the server holds a dropped player's place this long
const SILENCE_SECONDS = 3; // without updates, before we connect again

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
  const buttons = { pull: el('pull'), release: el('release'), tug: el('tug'), shout: el('shout'), sky: el('sky') };
  const sound = createSound();

  let room = null;
  let mine = null;
  let input = {};
  let sky = { wind: 1, kites: [] };
  let playback = createPlayback();
  let owed = null;
  let away = false;
  let giveUp;
  let silent = 0;
  let scores = '';
  const hasMouse = matchMedia('(any-pointer: fine)').matches;
  // On the sky itself, with a mouse or fingers, instead of the buttons. Phones start with the buttons.
  let withMouse = (localStorage.getItem('controls') ?? (hasMouse ? 'mouse' : 'buttons')) === 'mouse';
  let released = false;
  let tugs = 0;
  let newsTimer;
  let tuggedAt = -Infinity;
  let shoutedAt = -Infinity;
  let favourite = SHOUTS[localStorage.getItem('shout')] ? Number(localStorage.getItem('shout')) : 0;

  // New players are shown one control at a time; everyone else sees only what matters now.
  function restingText() {
    if (away) return 'Weak connection. Bringing you back…';
    if (!localStorage.getItem('learned')) {
      if (!released) return `Hold ${!withMouse ? 'Release' : hasMouse ? 'the right mouse button' : 'the right side'} to let your kite fly out`;
      if (tugs < 3) return `${!withMouse ? 'Tap Tug' : hasMouse ? 'Click' : 'Tap the left side'} when the yellow tip points where you want to go`;
    }
    return sky.kites.length < 2 ? 'Waiting for another player' : '';
  }
  const rest = () => {
    clearTimeout(newsTimer);
    el('news').textContent = restingText();
  };
  function tell(text, ms = 2500) {
    el('news').textContent = text;
    clearTimeout(newsTimer);
    newsTimer = setTimeout(rest, ms);
  }

  function showStart(problem) {
    room = mine = owed = null;
    away = false;
    clearTimeout(giveUp);
    sky = { wind: 1, kites: [] };
    playback = createPlayback();
    document.body.classList.remove('playing');
    el('game').hidden = el('mine').hidden = true;
    el('start').hidden = false;
    el('play').disabled = false;
    el('problem').hidden = !problem;
    el('problem').textContent = problem;
    if (problem) el('play').textContent = 'Play again';
  }

  function onSky(next) {
    const alone = sky.kites.length < 2;
    const first = !sky.kites.length;
    sky = next;
    silent = 0;
    playback.push(next, performance.now());
    const server = sky.kites.find((kite) => kite.id === room.sessionId);
    if (!server) return;
    if (mine) owed = correct(mine, server, performance.now() - tuggedAt < TUG_ECHO_MS);
    else mine = { ...server, input };
    if (alone !== sky.kites.length < 2 || first) rest();
    const rows = topScores(sky.kites, room.sessionId).map(({ kite, place }) => (
      `${place}. ${kite.name}${kite.id === room.sessionId ? ' (you)' : ''}  ✂ ${kite.score}`));
    el('cuts').textContent = server.score;
    if (rows.join('\n') === scores) return;
    scores = rows.join('\n');
    el('scores').replaceChildren(...rows.map((textContent) => Object.assign(document.createElement('li'), { textContent })));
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
    if (!room || away || performance.now() - shoutedAt < SHOUT_SECONDS * 1000) return;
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

  function showControls() {
    document.body.classList.toggle('mouse', withMouse);
    el(withMouse ? 'with-mouse' : 'with-buttons').checked = true;
    if (room) rest();
  }
  function openSettings(open) {
    el('settings').hidden = !open;
    el('gear').setAttribute('aria-expanded', open);
  }
  document.body.classList.toggle('phone', !hasMouse);
  el('gear').addEventListener('click', () => {
    el('full-help').hidden = true;
    openSettings(el('settings').hidden);
    el('gear').blur();
  });
  el('settings').addEventListener('change', (e) => {
    withMouse = e.target.value === 'mouse';
    localStorage.setItem('controls', e.target.value);
    e.target.blur(); // or the keys would not reach the kite
    openSettings(false);
    showControls();
  });
  showControls();
  pickShout(favourite);
  showSound();
  el('sound').addEventListener('click', () => {
    sound.toggle();
    showSound();
    el('sound').blur();
  });
  el('full').hidden = !!navigator.standalone; // opened from an iPhone's home screen, so already full
  el('full').addEventListener('click', async () => {
    el('full').blur(); // or the space key would press it again
    if (!document.fullscreenEnabled) { // iPhones, and pages opened inside other apps
      el('full-help').hidden = false;
      return openSettings(true);
    }
    if (document.fullscreenElement) return document.exitFullscreen();
    try {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      await screen.orientation.lock('landscape'); // Android turns the screen even with auto-rotate off
    } catch { /* computers cannot turn the screen */ }
  });
  document.addEventListener('fullscreenchange', () => {
    el('full').setAttribute('aria-label', document.fullscreenElement ? 'Leave full screen' : 'Full screen');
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
      Object.assign(room.reconnection, { minUptime: 0, maxRetries: Infinity, backoff: (attempt) => Math.min(2000, attempt * 400) });
      room.onDrop(() => {
        if (away) return;
        away = true;
        giveUp = setTimeout(() => joined.leave(), COME_BACK_MS);
        rest();
      });
      room.onReconnect(() => {
        away = false;
        silent = 0;
        clearTimeout(giveUp);
        room.send('input', input);
        rest();
      });
      room.send('input', input); // a button may already be held
      room.onMessage('sky', onSky);
      room.onMessage('cut', onCut);
      room.onMessage('shout', onShout);
      room.onLeave(() => showStart('Connection lost'));
      el('start').hidden = true;
      el('game').hidden = el('mine').hidden = false;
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
    if (!away) room?.send('input', next);
    if (mine && next.release && !released) {
      released = true;
      rest();
    }
  }, {
    tug() {
      if (!mine || mine.down || away) return;
      tuggedAt = performance.now();
      tug(mine);
      sound.tug();
      room?.send('tug');
      if (++tugs !== 3 || localStorage.getItem('learned')) return;
      localStorage.setItem('learned', 'yes');
      released = true;
      tell('Well flown! Now cross a rival’s string, then pull to cut it', 6000);
    },
    shout: shoutOut,
  }, () => withMouse);

  // Closing the page gives the place to someone else at once.
  window.addEventListener('pagehide', () => room?.leave());

  let lastFrame = performance.now();
  function frame(now) {
    const dt = frameTime(Math.max(0, now - lastFrame) / 1000);
    lastFrame = now;
    if (mine?.down) mine.down = Math.max(0.01, mine.down - dt);
    else if (mine && !away) {
      stepKite(mine, sky.wind, dt);
      settle(mine, owed, dt);
    }
    if (room && !away && (silent += dt) > SILENCE_SECONDS) {
      silent = 0;
      room.connection.close(Colyseus.CloseCode.MAY_TRY_RECONNECT); // does not wait for the dead connection to answer
    }
    sound.frame(mine, dt);
    const kites = playback.at(now).map((kite) => (kite.id === mine?.id ? mine : kite));
    view.draw({ kites, me: mine?.id, wind: sky.wind, dt });
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (typeof document !== 'undefined') startPage();
