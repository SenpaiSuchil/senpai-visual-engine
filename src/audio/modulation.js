import { Emitter } from '../core/emitter.js';
import { isContinuous } from '../core/params.js';
import { SOURCES } from './signal.js';

/**
 * One scene's mapping from bands to parameters. Each amount is -1..1, as a share of the
 * parameter's whole range. Any band can drive any number of parameters, and the other way round.
 */
export class ModMatrix extends Emitter {
  constructor(schema, defaults = {}) {
    super();
    this.targets = schema.filter(isContinuous);
    this.defaults = defaults;
    this.amounts = {};
    this.beatEvents = 1;
    this.reset();
  }

  reset() {
    this.load({ amounts: this.defaults, beatEvents: 1 });
  }

  clear() {
    this.load({ amounts: {}, beatEvents: 0 });
  }

  /** Replaces the whole mapping. Unknown names and bad numbers are ignored. */
  load({ amounts = {}, beatEvents = 1 }) {
    for (const { id } of this.targets) {
      const row = Object.hasOwn(amounts, id) && amounts[id] ? amounts[id] : {};
      this.amounts[id] = SOURCES.map((source) => clamp(row[source]));
    }
    this.beatEvents = Math.max(0, clamp(beatEvents));
    this.emit('change');
  }

  /** Rebalances the module's own map: same connections, different weights. */
  randomize(rng, amount) {
    this.reset();
    for (const { id } of this.targets) {
      const row = this.amounts[id];
      for (let i = 0; i < row.length; i++) row[i] = clamp(row[i] * (1 + rng.range(-0.7, 0.9) * amount));
    }
    this.emit('change');
  }

  set(id, source, amount) {
    const row = this.amounts[id];
    if (!row || !SOURCES.includes(source)) return;
    row[SOURCES.indexOf(source)] = clamp(amount);
    this.emit('change');
  }

  setBeatEvents(amount) {
    this.beatEvents = Math.max(0, clamp(amount));
    this.emit('change');
  }

  /** Plain object with the non-zero amounts only. */
  save() {
    const amounts = {};
    for (const { id } of this.targets) {
      const row = Object.fromEntries(SOURCES.map((source, i) => [source, this.amounts[id][i]]).filter(([, v]) => v !== 0));
      if (Object.keys(row).length) amounts[id] = row;
    }
    return { amounts, beatEvents: this.beatEvents };
  }

  apply(signal, params) {
    for (const { id, min, max } of this.targets) {
      const row = this.amounts[id];
      let sum = 0;
      for (let i = 0; i < SOURCES.length; i++) if (row[i] !== 0) sum += row[i] * signal[SOURCES[i]];
      params.offset[id] = sum * (max - min);
    }
  }
}

const clamp = (value) => (Number.isFinite(value) ? Math.max(-1, Math.min(1, value)) : 0);
