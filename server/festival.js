import { DESIGN_COUNT, LINES } from '../shared/gear.js';
import { DT } from '../shared/flight.js';
import { floorOf } from '../shared/loot.js';
import { STAGES } from '../shared/stages.js';
import { fly, newFlyer } from './flyer.js';
import { Sky } from './sky.js';

const NAMES = ['Jignesh', 'Hetal', 'Bhavin', 'Komal', 'Chirag', 'Nisha', 'Mehul', 'Foram', 'Parth'];
const any = (count) => Math.floor(Math.random() * count);

// A sky for one player, filled with computer flyers. Cut enough of them to clear the stage.
export class Festival extends Sky {
  maxClients = 1;
  minds = new Map();
  cleared = false;
  left = null; // a stage ends when it is cleared, not by the clock

  onCreate(options) {
    super.onCreate(options);
    this.number = STAGES[options?.stage] ? Number(options.stage) : 0;
    this.stage = { ...STAGES[this.number] }; // a copy, so new settings do not change a game that is under way
    this.photo = this.stage.photo;
    this.wind = this.stage.wind;
    this.floor = floorOf(this.stage);
  }

  onJoin(client, options) {
    super.onJoin(client, options); // first, so the player gets the middle roof
    this.player = this.kites.get(client.sessionId);
    const first = any(NAMES.length);
    for (let i = 0; i < this.stage.rivals; i++) {
      const id = `flyer-${i}`;
      const kite = this.addKite(id, { name: NAMES[(first + i) % NAMES.length], design: any(DESIGN_COUNT), line: any(LINES.length) });
      kite.bot = true;
      this.minds.set(id, newFlyer());
    }
  }

  onCut(cut) {
    super.onCut(cut);
    this.check();
  }

  onCaught(caught) {
    super.onCaught(caught);
    this.check();
  }

  check() {
    if (this.cleared || this.player.score < this.stage.target) return;
    this.cleared = true;
    this.broadcast('cleared', { stage: this.number });
  }

  step() {
    const player = this.player?.away ? null : this.player;
    for (const [id, mind] of this.minds) fly(this.kites.get(id), mind, player, this.stage.skill, DT);
    super.step();
  }
}
