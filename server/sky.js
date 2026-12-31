import { Room } from 'colyseus';
import { HIGHEST, LOWEST, WIDEST, DT, freshFlight, newKite, spin, stepKite } from '../shared/flight.js';
import { stepFight } from '../shared/fight.js';
import { canCatch, floorOf, isGone, newLoose, newRunner, stepRunner } from '../shared/loot.js';
import { multiplayerPlace, roundMinutes } from '../shared/stages.js';
import { DESIGN_COUNT, LINES, USUAL_LINE } from '../shared/gear.js';

// Every second roof, filled from the middle so early players start close together.
const PLACES = [50, 52, 48, 54, 46, 56, 44, 58, 42, 60];

const COME_BACK_SECONDS = 20;
const RESULT_SECONDS = 10; // how long everyone sees who won before the next round
function playerName(value) {
  if (typeof value !== 'string') return 'Player';
  const clean = value.replace(/[\p{Cc}\p{Bidi_Control}]/gu, '').trim();
  return clean.slice(0, 16).replace(/[\uD800-\uDBFF]$/, '').trimEnd() || 'Player';
}

const pick = (choice, count, usual) => (Number.isInteger(choice) && choice >= 0 && choice < count ? choice : usual);

// Where a player points: two numbers, kept inside the sky. Anything else means they fly with pull and spin.
const point = (to) => (Number.isFinite(to?.a) && Number.isFinite(to?.el)
  ? { a: Math.max(-WIDEST, Math.min(WIDEST, to.a)), el: Math.max(LOWEST, Math.min(HIGHEST, to.el)) } : null);

const steps = (run) => ({ turn: Number.isFinite(run?.turn) ? Math.max(-1, Math.min(1, run.turn)) : 0, go: run?.go === true, jump: run?.jump === true });

export class Sky extends Room {
  maxClients = PLACES.length;
  kites = new Map();
  steps = 0;
  photo = multiplayerPlace.photo;
  wind = multiplayerPlace.wind;
  loose = []; // cut kites on their way down
  cuts = 0;
  left = roundMinutes * 60; // seconds left in this round
  next = 0; // seconds until the next round, while the result is shown
  floor = floorOf(multiplayerPlace);

  onCreate() {
    this.onMessage('input', (client, pressed) => {
      const kite = this.kites.get(client.sessionId);
      if (!kite) return;
      kite.input = {
        pull: pressed?.pull === true,
        release: pressed?.release === true,
        to: point(pressed?.to),
        run: steps(pressed?.run),
      };
    });
    this.onMessage('spin', (client) => {
      const kite = this.kites.get(client.sessionId);
      if (kite) spin(kite);
    });
    this.onMessage('run', (client, on) => {
      const kite = this.kites.get(client.sessionId);
      if (kite) kite.running = on === true && this.loose.length ? kite.running ?? newRunner(kite.a) : null;
    });
    this.setSimulationInterval(() => this.step(), 1000 / 30);
  }

  onJoin(client, options) {
    this.addKite(client.sessionId, options);
    if (this.left !== null && this.kites.size === 2 && !this.next) this.startRound();
  }

  // The owner's latest minutes count from here.
  startRound() {
    this.left = roundMinutes * 60;
    for (const kite of this.kites.values()) kite.score = 0;
  }

  // The clock stands still while someone waits alone.
  keepTime() {
    if (this.next) {
      this.next = Math.max(0, this.next - DT);
      if (this.next) return;
      for (const kite of this.kites.values()) Object.assign(kite, freshFlight(kite.roof), { down: 0, safe: 2, recent: [], was: undefined });
      this.startRound();
    } else if (this.left !== null && this.kites.size > 1) {
      this.left = Math.max(0, this.left - DT);
      if (this.left) return;
      this.next = RESULT_SECONDS;
      this.loose = [];
      for (const kite of this.kites.values()) {
        Object.assign(kite, { running: null, pench: [] });
        kite.hooks.clear();
      }
    }
  }

  addKite(id, options) {
    const taken = [...this.kites.values()].map((kite) => kite.roof);
    const kite = newKite({
      id,
      name: playerName(options?.name),
      design: pick(options?.design, DESIGN_COUNT, 0),
      line: pick(options?.line, LINES.length, USUAL_LINE),
      roof: PLACES.find((roof) => !taken.includes(roof)),
    });
    this.kites.set(id, kite);
    return kite;
  }

  onCut(cut) {
    this.broadcast('cut', cut);
    const kite = this.kites.get(cut.cut);
    this.loose.push({ ...newLoose(kite, this.floor), id: ++this.cuts, name: kite.name }); // one flyer can lose two kites in a row
  }

  onCaught(caught) {
    this.broadcast('caught', caught);
  }

  // A caught kite counts as much as a cut one.
  loot(kites) {
    for (const loose of this.loose) loose.age += DT;
    this.loose = this.loose.filter((loose) => !isGone(loose));
    for (const kite of kites) {
      if (!kite.running) continue;
      const found = this.loose.find((loose) => canCatch(kite.running, loose));
      if (found) {
        this.loose.splice(this.loose.indexOf(found), 1);
        kite.score += 1;
        kite.safe = 2; // time to take the string again
        this.onCaught({ by: kite.id, name: found.name });
      }
      if (found || !this.loose.length) kite.running = null;
    }
  }

  // A dropped player keeps their roof and score for a while. Until they return, nobody sees or cuts their kite.
  onDrop(client) {
    const kite = this.kites.get(client.sessionId);
    if (!kite) return;
    Object.assign(kite, { away: true, input: {}, running: null, reel: 0, pench: [] });
    this.allowReconnection(client, COME_BACK_SECONDS);
  }

  onReconnect(client) {
    Object.assign(this.kites.get(client.sessionId), { away: false, safe: 2 });
  }

  onLeave(client) {
    this.kites.delete(client.sessionId);
  }

  step() {
    const kites = [...this.kites.values()].filter((kite) => !kite.away);
    for (const kite of kites) {
      if (kite.running) stepRunner(kite.running, kite.input.run, DT, this.floor);
      else if (kite.down === 0) stepKite(kite, this.wind);
    }
    this.keepTime();
    if (!this.next) { // the result stands: nothing counts until the next round
      for (const cut of stepFight(kites)) this.onCut(cut);
      this.loot(kites);
    }
    if (++this.steps % 2 === 0) {
      this.broadcast('sky', { time: (this.steps * 1000) / 30, wind: this.wind, photo: this.photo, left: this.left === null ? null : Math.ceil(this.left), next: Math.ceil(this.next), loose: this.loose, kites: kites.map(({ input, recent, away, bot, hooks, was, ...shown }) => shown) });
    }
  }
}
