import { spin, stepKite } from '../shared/flight.js';
import { floorOf, loosePos, newRunner, stepRunner } from '../shared/loot.js';
import { STAGES, multiplayerPlace, useSettings } from '../shared/stages.js';
import { thumbnail } from './designs.js';
import { createMenu, starText, starsFor, throwConfetti } from './menu.js';
import { createView } from './view.js';
import { watchInput } from './input.js';
import { watchPointer } from './pointer.js';
import { createSound } from './sound.js';
import { correct, createPlayback, settle } from './smooth.js';

const SPIN_ECHO_MS = 500; // how long our own spin may be ahead of the server
const COME_BACK_MS = 20000; // the server holds a dropped player's place this long
const SEND_MS = 45; // where the mouse points is sent at most this often
const SILENCE_SECONDS = 3; // without updates, before we connect again

// Seconds to move this frame. Capped, so a paused tab does not fast-forward.
export const frameTime = (elapsed) => Math.min(elapsed, 1 / 6);

export function forRoom(joined, current) {
  return (handle) => (message) => {
    if (current() === joined) handle(message);
  };
}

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

export const clockText = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

export function winnerText(kites, me) {
  const best = Math.max(...kites.map((kite) => kite.score));
  const winners = kites.filter((kite) => kite.score === best);
  if (winners.length !== 1) return 'It’s a draw!';
  return winners[0].id === me ? 'You won!' : `${winners[0].name} won!`;
}

// The owner can change the stages on the admin page.
const loadSettings = async () => useSettings(await (await fetch('/settings')).json());

function startPage() {
  const el = (id) => document.getElementById(id);
  let view;
  try {
    view = createView(el('sky'));
  } catch (error) {
    console.error(error);
    el('problem').hidden = false;
    el('problem').textContent = 'This browser cannot show 3D graphics.';
    for (const button of document.querySelectorAll('#home button')) button.disabled = true;
    return;
  }
  el('jump').addEventListener('pointerdown', () => { hopUntil = performance.now() + 150; });
  const sound = createSound();

  let room = null;
  let mine = null;
  let input = {}; // what the buttons, keys and mouse hold down
  let loose = []; // cut kites on their way down
  let floor = null;
  let steered = {}; // what the server was last told
  let sentAt = 0;
  let hopUntil = 0;
  let sky = { wind: 1, kites: [] };
  let playback = createPlayback();
  let owed = null;
  let stage = null; // null in multiplayer
  let zoomed = false;
  let away = false;
  let giveUp;
  let silent = 0;
  let scores = '';
  const hasMouse = matchMedia('(any-pointer: fine)').matches;
  const pointer = watchPointer(el('sky'));
  let released = false;
  let spins = 0;
  let newsTimer;
  let scoresTimer;
  let spunAt = -Infinity;
  let joinedAt = 0;
  let lost = 0; // how often my kite was cut since I joined

  // New players are shown one control at a time; everyone else sees only what matters now.
  function restingText() {
    if (away) return 'Weak connection. Bringing you back…';
    if (mine?.running) return `${hasMouse ? 'Steer with the mouse. Click' : 'Drag to steer. Tap Jump'} to jump`;
    if (!localStorage.getItem('learned')) {
      if (!released) return hasMouse ? "Scroll up or hold D to let out line" : "Swipe up to let out line";
      if (spins < 3) return `${hasMouse ? 'Click or press S' : 'Tap the sky'} to spin your kite`;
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

  function stopFlying() {
    room = mine = owed = null;
    loose = [];
    away = false;
    silent = 0;
    clearTimeout(giveUp);
    sky = { wind: 1, kites: [] };
    playback = createPlayback();
    document.body.classList.remove('playing', 'running');
    steered = {};
    clearTimeout(newsTimer);
    clearTimeout(shoutTimer);
    clearTimeout(scoresTimer);
    scores = '';
    el('scores').hidden = true;
    el('scores').replaceChildren();
    el('cuts').textContent = '0';
    el('news').textContent = '';
    el('game').hidden = el('shout').hidden = el('run').hidden = el('pench').hidden = el('clock').hidden = el('over').hidden = true;
    openSettings(false);
    zoom(false);
  }

  // Leaves the sky on purpose, so the closed connection is not a problem to report.
  function quit() {
    const left = room;
    stopFlying();
    left?.leave();
  }

  function zoom(on) {
    zoomed = on;
    view.zoom(on);
    el('zoom').setAttribute('aria-pressed', on);
  }

  function onCleared({ stage: done }) {
    const stars = starsFor(lost);
    const more = menu.cleared(done, stars);
    sound.cleared();
    el('done-title').textContent = `${STAGES[done].name} cleared!`;
    el('done-photo').style.backgroundImage = `linear-gradient(#12202e33, #12202e99), url(/photos/${STAGES[done].photo}-small.webp)`;
    el('done-kite').replaceChildren(thumbnail(mine?.design ?? 0));
    el('done-stars').textContent = starText(stars);
    el('done-stars').setAttribute('aria-label', `${stars} of 3 stars`);
    const facts = { Points: stage.target, 'Kites lost': lost, Time: clockText(Math.round((performance.now() - joinedAt) / 1000)) };
    el('done-facts').replaceChildren(...Object.entries(facts).map(([name, value]) => {
      const fact = document.createElement('div');
      fact.append(Object.assign(document.createElement('dt'), { textContent: name }), Object.assign(document.createElement('dd'), { textContent: value }));
      return fact;
    }));
    el('done-text').textContent = stars < 3 ? 'Lose no kite to earn 3 stars.' : more ? 'Not one kite lost. The next flyers are sharper.' : 'You cut your way through the whole festival.';
    el('next').textContent = more ? `Next: ${STAGES[done + 1].name}` : 'Play it again';
    throwConfetti(document.querySelector('#done .confetti'));
    // Progress is saved. Close the room so late fight events cannot cover the result.
    quit();
    el('done').showModal();
    el('next').focus();
  }

  function onSky(next) {
    const alone = sky.kites.length < 2;
    const first = !sky.kites.length;
    // A late joiner may have fetched newer admin settings than this room uses.
    if (!stage && next.photo !== sky.photo) {
      const place = STAGES.find((item) => item.photo === next.photo) ?? multiplayerPlace;
      view.showPlace(place);
      floor = floorOf(place);
    }
    sky = next;
    silent = 0;
    playback.push(next, performance.now());
    loose = next.loose;
    showClock();
    const server = sky.kites.find((kite) => kite.id === room.sessionId);
    if (!server) return;
    const hooked = server.pench.find((id) => !mine?.pench.includes(id));
    if (hooked) onPench(server, sky.kites.find((kite) => kite.id === hooked));
    const wasRunning = !!mine?.running;
    if (mine) owed = correct(mine, server, performance.now() - spunAt < SPIN_ECHO_MS);
    else mine = { ...server, input };
    if (!!mine.running !== wasRunning) onRunning();
    if (alone !== sky.kites.length < 2 || first) rest();
    const rows = topScores(sky.kites, room.sessionId).map(({ kite, place }) => [place, kite.name, kite.score, kite.id]);
    if (el('cuts').textContent !== String(server.score)) {
      el('cuts').textContent = server.score;
      if (server.score) el('mine').animate([{ transform: 'scale(1.18)' }, { transform: 'none' }], 300);
    }
    if (JSON.stringify(rows) === scores) return;
    scores = JSON.stringify(rows);
    const make = (tag, props) => Object.assign(document.createElement(tag), props);
    el('scores').replaceChildren(...rows.map(([place, name, cuts, id]) => {
      const row = make('li', { className: id === room.sessionId ? 'me' : '' });
      row.append(...[place, name, cuts].map((textContent) => make('span', { textContent })));
      return row;
    }));
    // Seen for a moment whenever it changes, then the sky is clear again.
    el('scores').hidden = false;
    clearTimeout(scoresTimer);
    scoresTimer = setTimeout(() => { el('scores').hidden = true; }, 4000);
  }

  // In multiplayer: the time left, and between two rounds who won.
  function showClock() {
    const { left, next, kites } = sky;
    el('clock').hidden = left == null; // the Festival has no clock
    if (left == null) return;
    el('clock').textContent = clockText(left);
    el('clock').classList.toggle('ending', left <= 10);
    const starts = next > 0 && el('over').hidden;
    el('over').hidden = !next;
    if (!next) return;
    el('over-next').textContent = `Next round in ${next}`;
    if (!starts) return;
    el('over-title').textContent = winnerText(kites, room.sessionId);
    el('over-scores').replaceChildren(...topScores(kites, room.sessionId).map(({ kite, place }) => {
      const row = Object.assign(document.createElement('li'), { className: kite.id === room.sessionId ? 'me' : '' });
      row.append(...[place, kite.name, kite.score].map((textContent) => Object.assign(document.createElement('span'), { textContent })));
      return row;
    }));
    const winner = [...kites].sort((a, b) => b.score - a.score)[0];
    el('over-kite').replaceChildren(thumbnail(winner.design));
    throwConfetti(document.querySelector('#over .confetti'));
    openSettings(false);
    sound.cleared();
  }

  function onCut({ by, cut }) {
    sound.cut({ by, cut }, room.sessionId);
    if (cut === room.sessionId) lost += 1;
    view.cut(cut, by === room.sessionId || cut === room.sessionId);
    const name = (id) => sky.kites.find((kite) => kite.id === id)?.name ?? 'Someone';
    const words = cutText({ by, cut }, room.sessionId, name);
    if (by === room.sessionId) shout('Kai po chhe!', `${words} +1`);
    else if (cut === room.sessionId) shout('Lapet!', words, true);
    else return tell(words);
    navigator.vibrate?.(120);
    rest();
  }

  function onCaught({ by, name }) {
    if (by !== room.sessionId) return tell(`${sky.kites.find((kite) => kite.id === by)?.name ?? 'Someone'} caught ${name}’s kite`);
    sound.caught();
    tell(`You caught ${name}’s kite! +1`, 3500);
  }

  function onRunning() {
    const on = !!mine?.running;
    document.body.classList.toggle('running', on);
    rest();
  }
  function run() {
    if (!mine || away || !(loose.length || mine.running)) return;
    mine.running = mine.running ? null : newRunner(mine.a);
    room.send('run', !!mine.running);
    onRunning();
  }

  // Predict locally and send changes to the room.
  function steer(now) {
    if (!mine) return;
    const next = { ...input };
    if (mine.running) {
      const { turn, go, look } = pointer.steer();
      mine.running.pitch = look;
      next.run = { turn, go, jump: !!input.release || now < hopUntil };
    }
    mine.input = next;
    const pressed = next.pull !== steered.pull || next.release !== steered.release || next.run?.jump !== steered.run?.jump;
    if (away || (!pressed && (now - sentAt < SEND_MS || JSON.stringify(next) === JSON.stringify(steered)))) return;
    sentAt = now;
    steered = next;
    room?.send('input', next);
  }

  // Beside the knot: how much of each string is left, and when to pull or let go. A string cuts well only at the start of a pull.
  function showPench(kites) {
    const knot = mine && !mine.down && !mine.running ? view.knot() : null;
    const rival = knot && kites.find((kite) => kite.id === knot.id);
    el('pench').hidden = !rival;
    if (!rival) return;
    el('pench-word').textContent = rival.name;
    el('my-string').style.width = `${mine.str}%`;
    el('their-string').style.width = `${rival.str}%`;
    el('pench').style.left = `${Math.max(14, Math.min(86, knot.x * 100))}%`;
    el('pench').style.top = `${Math.max(12, Math.min(72, knot.y * 100))}%`;
  }

  let shoutTimer;
  function shout(words, small, lost = false) {
    const [big, under] = el('shout').children;
    big.textContent = words;
    under.textContent = small;
    el('shout').classList.toggle('lost', lost);
    el('shout').hidden = true;
    void el('shout').offsetWidth; // starts the animation again
    el('shout').hidden = false;
    clearTimeout(shoutTimer);
    shoutTimer = setTimeout(() => { el('shout').hidden = true; }, 2000);
  }

  // The way to the nearest falling kite.
  function showChase() {
    el('run').hidden = !mine || !(loose.length || mine.running) || mine.pench.length > 0;
    if (el('run').hidden) return;
    let text = 'Run for it';
    if (mine.running) {
      const { x, y, z, yaw } = mine.running;
      const [near] = loose.map(loosePos).map((at) => ({ at, far: Math.hypot(at.x - x, at.y - y, at.z - z) })).sort((p, q) => p.far - q.far);
      if (near) {
        const off = Math.atan2(near.at.x - x, z - near.at.z) - yaw;
        const side = Math.atan2(Math.sin(off), Math.cos(off));
        text = `${side < -0.5 ? '← ' : ''}${Math.round(near.far)} m${side > 0.5 ? ' →' : ''} · Go back`;
      }
    }
    if (el('run-word').textContent !== text) el('run-word').textContent = text;
  }

  function onPench(server, rival) {
    if (!rival) return;
    sound.pench();
    navigator.vibrate?.(30);
    tell(`Pench with ${rival.name}! ${server.el >= rival.el ? '↑ Fly up' : '↓ Fly down'} to get out`, 3000);
  }

  function showSound() {
    el('sound').setAttribute('aria-pressed', sound.isOn());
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
  showSound();
  el('sound').addEventListener('click', () => {
    sound.toggle();
    showSound();
    el('sound').blur();
  });
  el('full').hidden = !!navigator.standalone; // opened from an iPhone's home screen, so already full
  document.body.classList.toggle('standalone', !!navigator.standalone);
  el('full').addEventListener('click', async () => {
    el('full').blur(); // or the space key would press it again
    if (!document.fullscreenEnabled) { // iPhones, and pages opened inside other apps
      el('full-help').hidden = false;
      return openSettings(true);
    }
    if (document.fullscreenElement) return document.exitFullscreen();
    try {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      await screen.orientation.lock('portrait');
    } catch { /* computers cannot turn the screen */ }
  });
  document.addEventListener('fullscreenchange', () => {
    el('full').setAttribute('aria-label', document.fullscreenElement ? 'Leave full screen' : 'Full screen');
  });
  async function join(mode, chosen, options) {
    sound.start();
    stage = mode === 'festival' ? STAGES[chosen] : null;
    try {
      await loadSettings();
      if (stage) {
        view.showPlace(stage);
        floor = floorOf(stage);
      }
      const client = new Colyseus.Client(location.origin);
      const joined = await (stage ? client.create('festival', { ...options, stage: chosen }) : client.joinOrCreate('sky', options));
      room = joined;
      joinedAt = performance.now();
      lost = 0;
      Object.assign(room.reconnection, { minUptime: 0, maxRetries: Infinity, backoff: (attempt) => Math.min(2000, attempt * 400) });
      const whileHere = forRoom(joined, () => room);
      room.onDrop(whileHere(() => {
        if (away) return;
        away = true;
        giveUp = setTimeout(() => joined.leave(), COME_BACK_MS);
        rest();
      }));
      room.onReconnect(whileHere(() => {
        away = false;
        silent = 0;
        clearTimeout(giveUp);
        room.send('input', input);
        rest();
      }));
      room.send('input', input); // a button may already be held
      room.onMessage('sky', whileHere(onSky));
      room.onMessage('cut', whileHere(onCut));
      room.onMessage('caught', whileHere(onCaught));
      room.onMessage('cleared', whileHere(onCleared));
      room.onLeave(whileHere(() => {
        stopFlying();
        menu.show('kit', 'Connection lost');
      }));
      menu.hide();
      el('target').textContent = stage ? `/ ${stage.target}` : 'cuts';
      el('game').hidden = false;
      document.body.classList.add('playing');
      document.activeElement?.blur(); // or the keys would not reach the kite
    } catch (error) {
      console.error(error);
      stopFlying();
      menu.show('kit', 'Could not join. Check your connection and try again.');
    }
  }
  loadSettings().catch((error) => console.error('Could not load the settings', error));
  const menu = createMenu({ onFly: join, onLook: view.showPlace });
  el('zoom').addEventListener('click', () => {
    zoom(!zoomed);
    el('zoom').blur();
  });
  el('quit').addEventListener('click', () => {
    quit();
    menu.show(stage ? 'stages' : 'home');
  });
  function backToStages() {
    el('done').close();
    menu.show('stages');
  }
  el('back-stages').addEventListener('click', backToStages);
  el('done').addEventListener('cancel', (event) => {
    event.preventDefault();
    backToStages();
  });
  el('leave').addEventListener('click', () => {
    el('done').close();
    menu.show('home');
  });
  el('next').addEventListener('click', () => {
    el('done').close();
    menu.fly();
  });

  watchInput(window, el('sky'), (next) => {
    input = next;
    steer(performance.now());
    if (mine && next.release && !released) {
      released = true;
      rest();
    }
  }, {
    spin() {
      if (mine?.running) hopUntil = performance.now() + 150;
      if (!mine || mine.down || away || mine.running) return;
      spunAt = performance.now();
      spin(mine);
      sound.spin();
      room?.send('spin');
      if (++spins !== 3 || localStorage.getItem('learned')) return;
      localStorage.setItem('learned', 'yes');
      released = true;
      tell(`Now ${hasMouse ? 'scroll down' : 'pull down'} when the yellow tip points where you want to go`, 6000);
    },
    zoom: () => { if (room) zoom(!zoomed); },
    run,
  }, () => !!mine?.running);
  el('run').addEventListener('click', () => {
    run();
    el('run').blur();
  });

  // Closing the page gives the place to someone else at once.
  window.addEventListener('pagehide', () => room?.leave());

  let pulled = 0; // seconds the string has been pulled without a break
  let lastFrame = performance.now();
  function frame(now) {
    const dt = frameTime(Math.max(0, now - lastFrame) / 1000);
    lastFrame = now;
    steer(now);
    for (const kite of loose) kite.age += dt;
    const kites = playback.at(now).map((kite) => (kite.id === mine?.id ? mine : kite));
    if (mine?.running && !away) stepRunner(mine.running, mine.input.run, dt, floor);
    if (mine?.down) mine.down = Math.max(0.01, mine.down - dt);
    else if (mine && !away && !mine.running) {
      stepKite(mine, sky.wind, dt);
      settle(mine, owed, dt);
    }
    if (room && !away && (silent += dt) > SILENCE_SECONDS) {
      silent = 0;
      room.connection.close(Colyseus.CloseCode.MAY_TRY_RECONNECT); // does not wait for the dead connection to answer
    }
    const pulling = mine && !mine.down && !mine.running && (mine.input.pull);
    pulled = pulling ? pulled + dt : 0;
    showChase();
    sound.frame(mine, dt, pulled);
    view.draw({ kites, me: mine?.id, dt, pulled, loose });
    showPench(kites);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (typeof document !== 'undefined') startPage();
