import { MAX_LEN, MAX_REEL } from '../shared/flight.js';
import { STROKE, strokesOf } from './space.js';

const VOICES = ['kapyo', 'lapet', 'kaipoche'];
// Recordings that repeat, and how many seconds each repeat lasts.
const REPEATS = { flutter: 5.4, string: 1.15 };
const REPEAT_FROM = 0.1; // MP3 files start with a little silence

export function createSound() {
  const Context = window.AudioContext ?? window.webkitAudioContext;
  let on = localStorage.getItem('sound') !== 'off';
  let audio = null;
  let master;
  let noise;
  let loops;
  let nextDrums = 4;
  let strokes = 0;
  let calls = []; // the calls from the songs that a newer one replaces
  const voices = new Map();

  function loadVoice(name) {
    fetch(`/sounds/${name}.mp3`)
      .then((res) => res.arrayBuffer())
      .then((data) => audio.decodeAudioData(data))
      .then((buffer) => {
        voices.set(name, buffer);
        if (REPEATS[name]) loops[name] = repeat(name);
      })
      .catch((error) => console.error('Could not load sound', name, error));
  }

  // A recording that plays all the time and is only turned up when needed.
  function repeat(name) {
    const source = audio.createBufferSource();
    const gain = audio.createGain();
    Object.assign(source, { buffer: voices.get(name), loop: true, loopStart: REPEAT_FROM, loopEnd: REPEAT_FROM + REPEATS[name] });
    gain.gain.value = 0;
    source.connect(gain).connect(master);
    source.start(0, REPEAT_FROM);
    return { set: (level, rate) => {
      gain.gain.setTargetAtTime(level, audio.currentTime, 0.05);
      source.playbackRate.setTargetAtTime(rate, audio.currentTime, 0.08);
    } };
  }

  // One hand draws the string down: a short rub that starts fast and dies away.
  function rub(volume) {
    if (!voices.has('string')) return;
    const source = audio.createBufferSource();
    const gain = audio.createGain();
    const now = audio.currentTime;
    source.buffer = voices.get('string');
    source.playbackRate.setValueAtTime(1.35 + Math.random() * 0.25, now);
    source.playbackRate.linearRampToValueAtTime(0.85, now + STROKE);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + STROKE * 0.95);
    source.connect(gain).connect(master);
    source.start(now, REPEAT_FROM + Math.random() * 0.6);
    source.stop(now + STROKE);
  }

  // Filtered noise that plays all the time and is only turned up when needed.
  function loop(type, frequency, q) {
    const source = audio.createBufferSource();
    const filter = audio.createBiquadFilter();
    const gain = audio.createGain();
    source.buffer = noise;
    source.loop = true;
    Object.assign(filter, { type });
    filter.frequency.value = frequency;
    filter.Q.value = q;
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(master);
    source.start();
    return { set: (level, pitch = frequency) => {
      gain.gain.setTargetAtTime(level, audio.currentTime, 0.06);
      filter.frequency.setTargetAtTime(pitch, audio.currentTime, 0.06);
    } };
  }

  // Browsers allow sound only after a tap, so this runs when Play is pressed.
  function start() {
    if (audio || !Context) return;
    audio = new Context();
    master = audio.createGain();
    master.gain.value = on ? 1 : 0;
    const limiter = audio.createDynamicsCompressor();
    master.connect(limiter).connect(audio.destination);
    noise = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    loops = { wind: loop('lowpass', 420, 0.4), scrape: loop('bandpass', 3800, 7) };
    [...VOICES, ...Object.keys(REPEATS)].forEach(loadVoice);
    document.addEventListener('visibilitychange', () => (document.hidden ? audio.suspend() : audio.resume()));
  }

  function voice(name, { after = 0 } = {}) {
    if (!voices.has(name)) return;
    const source = audio.createBufferSource();
    source.buffer = voices.get(name);
    source.connect(master);
    source.start(audio.currentTime + after);
    return source;
  }

  // These are cut from songs, so two at once would be a mess.
  function call(...parts) {
    for (const old of calls) old.stop();
    calls = parts.map(([name, options]) => voice(name, options)).filter(Boolean);
  }

  function tone(type, from, to, volume, seconds, at) {
    const source = audio.createOscillator();
    const gain = audio.createGain();
    source.type = type;
    source.frequency.setValueAtTime(from, at);
    source.frequency.exponentialRampToValueAtTime(to, at + seconds);
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + seconds);
    source.connect(gain).connect(master);
    source.start(at);
    source.stop(at + seconds);
  }

  function hiss(frequency, volume, seconds, at) {
    const source = audio.createBufferSource();
    const filter = audio.createBiquadFilter();
    const gain = audio.createGain();
    source.buffer = noise;
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + seconds);
    source.connect(filter).connect(gain).connect(master);
    source.start(at, Math.random());
    source.stop(at + seconds);
  }

  // A dhol: D is the deep side, t the sharp side.
  function dhol(volume, after) {
    [...'D-tD-tD-D-tDttD-'].forEach((hit, i) => {
      const at = audio.currentTime + after + i * 0.115;
      if (hit === 'D') tone('sine', 150, 52, 0.75 * volume, 0.24, at);
      if (hit === 't') { hiss(2300, 0.5 * volume, 0.07, at); tone('triangle', 420, 300, 0.22 * volume, 0.07, at); }
    });
  }

  return {
    start,
    isOn: () => on,
    toggle() {
      on = !on;
      localStorage.setItem('sound', on ? 'on' : 'off');
      if (audio) master.gain.setTargetAtTime(on ? 1 : 0, audio.currentTime, 0.03);
    },
    spin() {
      if (audio) hiss(1300, 0.35, 0.16, audio.currentTime);
    },
    cut({ by, cut }, me) {
      if (!audio) return;
      const involved = by === me || cut === me;
      const now = audio.currentTime;
      hiss(5200, involved ? 0.6 : 0.2, 0.05, now);
      tone('triangle', 900, 180, involved ? 0.4 : 0.12, 0.14, now);
      // Only the two in the pench hear a call: the one who cut, and the one who was cut.
      if (by === me) call(['kapyo', { after: 0.12 }]);
      else if (cut === me) call(['lapet', { after: 0.12 }]);
    },
    pench() {
      if (!audio) return;
      tone('triangle', 520, 240, 0.25, 0.12, audio.currentTime);
    },
    caught() {
      if (!audio) return;
      dhol(0.5, 0);
    },
    cleared() {
      if (!audio) return;
      call(['kaipoche', { after: 0.2 }], ['kapyo', { after: 3.5 }]);
    },
    // `pulled` is how long the string has been pulled without a break.
    frame(mine, dt, pulled) {
      if (!audio) return;
      const flying = mine && !mine.down;
      const speed = flying ? Math.abs(mine.reel) / MAX_REEL : 0;
      loops.wind.set(flying ? 0.05 + (mine.len / MAX_LEN) * 0.06 + Math.abs(mine.va) * 0.05 : 0.04, 320 + (flying ? Math.abs(mine.va) * 260 : 0));
      // The string runs out through the fingers, or comes in hand over hand.
      loops.string?.set(flying && mine.reel > 0 ? speed * 0.5 : 0, 0.8 + speed * 0.5);
      const stroke = Math.floor(strokesOf(pulled)); // one rub for each grip
      if (stroke > strokes) rub(0.9);
      strokes = stroke;
      loops.scrape.set(flying && mine.pench.length ? 0.04 + Math.max(speed, mine.input.to ? mine.strain * mine.grip : 0) * 0.3 : 0);
      // The paper flaps when the string drives it hard through the wind, and further away it is fainter.
      const near = flying ? 1 / (1 + mine.len / 700) : 0;
      loops.flutter?.set(near * (0.12 + (mine?.taut ?? 0) * 1.3), 0.85 + (flying ? mine.taut * 0.35 + Math.abs(mine.va) * 0.2 : 0));
      // Someone is always drumming a few streets away.
      nextDrums -= dt;
      if (mine && nextDrums < 0) {
        nextDrums = 9 + Math.random() * 8;
        dhol(0.05, 0);
        dhol(0.05, 1.84);
      }
    },
  };
}
