import { Room } from 'colyseus';
import { newKite, stepKite, tug } from '../shared/flight.js';
import { stepFight } from '../shared/fight.js';
import { SHOUTS, SHOUT_SECONDS } from '../shared/shouts.js';

const WIND = 1;
// Every second roof, filled from the middle so early players start close together.
const PLACES = [50, 52, 48, 54, 46, 56, 44, 58, 42, 60];

const COME_BACK_SECONDS = 20;
const DESIGNS = [...Array(12).keys()];

export class Sky extends Room {
  maxClients = PLACES.length;
  kites = new Map();
  shoutedAt = new Map();
  steps = 0;

  onCreate() {
    this.onMessage('input', (client, pressed) => {
      const kite = this.kites.get(client.sessionId);
      if (!kite) return;
      kite.input = {
        pull: pressed?.pull === true,
        release: pressed?.release === true,
      };
    });
    this.onMessage('tug', (client) => {
      const kite = this.kites.get(client.sessionId);
      if (kite) tug(kite);
    });
    this.onMessage('shout', (client, shout) => {
      const last = this.shoutedAt.get(client.sessionId) ?? -Infinity;
      if (!SHOUTS[shout] || Date.now() - last < SHOUT_SECONDS * 1000) return;
      this.shoutedAt.set(client.sessionId, Date.now());
      this.broadcast('shout', { id: client.sessionId, shout });
    });
    this.setSimulationInterval(() => this.step(), 1000 / 30);
  }

  onJoin(client, options) {
    const taken = [...this.kites.values()].map((kite) => kite.roof);
    this.kites.set(client.sessionId, newKite({
      id: client.sessionId,
      name: String(options?.name || 'Player'),
      design: DESIGNS.includes(options?.design) ? options.design : 0,
      roof: PLACES.find((roof) => !taken.includes(roof)),
    }));
  }

  // A dropped player keeps their roof and score for a while. Until they return, nobody sees or cuts their kite.
  onDrop(client) {
    const kite = this.kites.get(client.sessionId);
    if (!kite) return;
    Object.assign(kite, { away: true, input: {}, reel: 0, crossed: false });
    this.allowReconnection(client, COME_BACK_SECONDS);
  }

  onReconnect(client) {
    Object.assign(this.kites.get(client.sessionId), { away: false, safe: 2 });
  }

  onLeave(client) {
    this.kites.delete(client.sessionId);
    this.shoutedAt.delete(client.sessionId);
  }

  step() {
    const kites = [...this.kites.values()].filter((kite) => !kite.away);
    for (const kite of kites) if (kite.down === 0) stepKite(kite, WIND);
    for (const cut of stepFight(kites)) this.broadcast('cut', cut);
    if (++this.steps % 2 === 0) {
      this.broadcast('sky', { time: (this.steps * 1000) / 30, wind: WIND, kites: kites.map(({ input, recent, away, ...shown }) => shown) });
    }
  }
}
