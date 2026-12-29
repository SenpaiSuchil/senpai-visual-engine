import { Emitter } from './emitter.js';

const SMOOTHING_PER_SECOND = 7;

/** Ranges that move smoothly. Whole-number ranges often trigger rebuilds, so they step. */
export const isContinuous = (def) => def.type === 'range' && !Number.isInteger(def.step);

/**
 * Holds a set of parameters described by a schema.
 *   target  what the user or a preset asked for
 *   base    follows target smoothly
 *   offset  what modulation adds, written from outside every frame
 *   live    base + offset inside the allowed range; the only thing scenes read
 * Parameters with `bypass: true` can be switched off without losing their value.
 */
export class ParamStore extends Emitter {
  constructor(schema) {
    super();
    this.schema = schema;
    this.byId = new Map(schema.map((def) => [def.id, def]));
    this.target = {};
    this.base = {};
    this.offset = {};
    this.live = {};
    this.bypassed = new Set();
    this.continuous = schema.filter(isContinuous);
    for (const def of schema) {
      this.target[def.id] = this.base[def.id] = this.live[def.id] = def.default;
      this.offset[def.id] = 0;
    }
  }

  set(id, value) {
    const def = this.byId.get(id);
    if (!def) return false;
    const clean = sanitize(def, value);
    if (clean === undefined) return false;
    this.target[id] = clean;
    if (!isContinuous(def)) this.live[id] = clean;
    this.emit('change', id);
    return true;
  }

  setBypass(id, off) {
    if (!this.byId.get(id)?.bypass) return;
    if (off) this.bypassed.add(id);
    else this.bypassed.delete(id);
    this.emit('change', id);
  }

  reset() {
    for (const def of this.schema) {
      this.setBypass(def.id, false);
      this.set(def.id, def.default);
    }
  }

  /** @param {number} amount 0 gives the defaults, 1 the whole art-directed range */
  randomize(rng, amount = 1) {
    for (const def of this.schema) {
      // Every definition consumes one draw, so locking one never shifts the others.
      const roll = rng.next();
      if (def.random === false) continue;
      if (def.type === 'range') {
        const [lo, hi] = def.random ?? [def.min, def.max];
        this.set(def.id, def.default + (lo + (hi - lo) * roll - def.default) * amount);
      } else if (def.type === 'choice') {
        const options = def.random ?? def.options.map((o) => o.value);
        // The digits after the first few decide whether this one takes part.
        const joins = (roll * 9973) % 1 < amount;
        this.set(def.id, joins ? options[Math.floor(roll * options.length)] : def.default);
      } else {
        this.set(def.id, (roll * 9973) % 1 < amount ? roll < 0.5 : def.default);
      }
    }
  }

  update(dt) {
    const k = 1 - Math.exp(-SMOOTHING_PER_SECOND * dt);
    for (const def of this.continuous) {
      const { id, min, max, step } = def;
      const off = this.bypassed.has(id);
      const goal = off ? min : this.target[id];
      const gap = goal - this.base[id];
      this.base[id] = Math.abs(gap) < step * 0.01 ? goal : this.base[id] + gap * k;
      const value = this.base[id] + (off ? 0 : this.offset[id]);
      this.live[id] = value < min ? min : value > max ? max : value;
    }
  }
}

function sanitize(def, value) {
  if (def.type === 'toggle') return Boolean(value);
  if (def.type === 'choice') return def.options.some((o) => o.value === value) ? value : undefined;
  const number = Number(value);
  if (value === null || value === '' || !Number.isFinite(number)) return undefined;
  const stepped = def.min + Math.round((number - def.min) / def.step) * def.step;
  return Number(Math.min(def.max, Math.max(def.min, stepped)).toFixed(4));
}
