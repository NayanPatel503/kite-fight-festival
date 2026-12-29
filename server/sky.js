import { Room } from 'colyseus';
import { newKite, stepKite } from '../shared/flight.js';
import { stepFight } from '../shared/fight.js';

const WIND = 1;
const PLACES = [48, 51]; // two roofs close enough for the strings to meet

export class Sky extends Room {
  maxClients = PLACES.length;
  kites = new Map();
  steps = 0;

  onCreate() {
    this.onMessage('input', (client, pressed) => {
      const kite = this.kites.get(client.sessionId);
      if (!kite) return;
      kite.input = {
        left: pressed?.left === true,
        right: pressed?.right === true,
        pull: pressed?.pull === true,
        release: pressed?.release === true,
      };
    });
    this.setSimulationInterval(() => this.step(), 1000 / 30);
  }

  onJoin(client, options) {
    const taken = [...this.kites.values()].map((kite) => kite.roof);
    this.kites.set(client.sessionId, newKite({
      id: client.sessionId,
      name: String(options?.name || 'Player'),
      roof: PLACES.find((roof) => !taken.includes(roof)),
    }));
  }

  onLeave(client) {
    this.kites.delete(client.sessionId);
  }

  step() {
    const kites = [...this.kites.values()];
    for (const kite of kites) if (kite.down === 0) stepKite(kite, WIND);
    for (const cut of stepFight(kites)) this.broadcast('cut', cut);
    if (++this.steps % 2 === 0) {
      this.broadcast('sky', { wind: WIND, kites: kites.map(({ input, ...shown }) => shown) });
    }
  }
}
