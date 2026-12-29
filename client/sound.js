import { MAX_LEN, MAX_REEL, roofX } from '../shared/flight.js';
import { SHOUTS } from '../shared/shouts.js';

const VOICES = [...SHOUTS.map((s) => s.file), 'crowd-kapyo', 'crowd-lapet'];

export function createSound() {
  const Context = window.AudioContext ?? window.webkitAudioContext;
  let on = localStorage.getItem('sound') !== 'off';
  let audio = null;
  let master;
  let noise;
  let loops;
  let nextCall = 6;
  const voices = new Map();

  function loadVoice(name) {
    fetch(`/sounds/${name}.mp3`)
      .then((res) => res.arrayBuffer())
      .then((data) => audio.decodeAudioData(data))
      .then((buffer) => voices.set(name, buffer))
      .catch((error) => console.error('Could not load sound', name, error));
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
    loops = { wind: loop('lowpass', 420, 0.4), reel: loop('bandpass', 900, 5), scrape: loop('bandpass', 3800, 7) };
    VOICES.forEach(loadVoice);
    document.addEventListener('visibilitychange', () => (document.hidden ? audio.suspend() : audio.resume()));
  }

  function voice(name, { volume = 1, pan = 0, rate = 1, after = 0, muffled = false } = {}) {
    if (!voices.has(name)) return;
    const source = audio.createBufferSource();
    const gain = audio.createGain();
    const side = audio.createStereoPanner();
    const filter = audio.createBiquadFilter();
    source.buffer = voices.get(name);
    source.playbackRate.value = rate;
    gain.gain.value = volume;
    side.pan.value = Math.max(-0.9, Math.min(0.9, pan));
    filter.type = 'lowpass';
    filter.frequency.value = muffled ? 1100 : 12000;
    source.connect(filter).connect(gain).connect(side).connect(master);
    source.start(audio.currentTime + after);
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

  // The little paper horn, a pipudi, blown from the roofs.
  function horn(volume, after) {
    for (const [i, long] of [0.12, 0.12, 0.4].entries()) {
      tone('sawtooth', 640, 600, 0.11 * volume, long, audio.currentTime + after + i * 0.17);
    }
  }

  // Volume and side of something at `other`, heard from `mine`.
  function heardFrom(mine, other) {
    const away = mine && other ? (roofX(other) - roofX(mine)) / 600 : 0;
    return { pan: away, volume: 1 / (1 + Math.abs(away) * 1.6) };
  }

  return {
    start,
    isOn: () => on,
    toggle() {
      on = !on;
      localStorage.setItem('sound', on ? 'on' : 'off');
      if (audio) master.gain.setTargetAtTime(on ? 1 : 0, audio.currentTime, 0.03);
    },
    tug() {
      if (audio) hiss(1300, 0.35, 0.16, audio.currentTime);
    },
    cut({ by, cut }, me, kites) {
      if (!audio) return;
      const find = (id) => kites.find((kite) => kite.id === id);
      const { pan, volume } = heardFrom(find(me), find(by));
      const involved = by === me || cut === me;
      const now = audio.currentTime;
      hiss(5200, involved ? 0.6 : 0.2, 0.05, now);
      tone('triangle', 900, 180, involved ? 0.4 : 0.12, 0.14, now);
      voice('crowd-kapyo', { volume: by === me ? 1.25 : involved ? 0.9 : 0.5 * volume, pan: by === me ? 0 : pan, after: 0.12 });
      if (by === me) {
        dhol(0.8, 0.5);
        horn(1, 0.9);
      }
      if (cut === me) voice('crowd-lapet', { volume: 0.75, pan, after: 1.35 });
    },
    shout(index, from, me, kites) {
      if (!audio) return;
      const { pan, volume } = heardFrom(kites.find((kite) => kite.id === me), from);
      // Each rooftop keeps its own voice: a little higher or lower.
      voice(SHOUTS[index].file, { volume: 1.1 * volume, pan, rate: 0.9 + ((from.roof / 2) % 5) * 0.05 });
    },
    frame(mine, dt) {
      if (!audio) return;
      const flying = mine && !mine.down;
      const speed = flying ? Math.abs(mine.reel) / MAX_REEL : 0;
      loops.wind.set(flying ? 0.05 + (mine.len / MAX_LEN) * 0.06 + Math.abs(mine.va) * 0.05 : 0.04, 320 + (flying ? Math.abs(mine.va) * 260 : 0));
      loops.reel.set(speed * 0.16, 600 + speed * 900);
      loops.scrape.set(flying && mine.crossed ? 0.03 + speed * 0.2 : 0);
      // Far-off roofs call out now and then, so the city feels alive.
      nextCall -= dt;
      if (mine && nextCall < 0) {
        nextCall = 7 + Math.random() * 11;
        voice(['crowd-kapyo', 'crowd-lapet', 'uttarayan', 'jaay'][Math.floor(Math.random() * 4)], { volume: 0.11, pan: Math.random() * 1.6 - 0.8, rate: 0.92 + Math.random() * 0.16, muffled: true });
      }
    },
  };
}
