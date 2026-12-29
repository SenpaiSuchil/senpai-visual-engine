import { Emitter } from './emitter.js';
import { ParamStore } from './params.js';
import { Rng, freshSeed } from './rng.js';

const SCHEMA = [
  { id: 'every', label: 'Seconds between changes', type: 'range', min: 10, max: 300, step: 5, default: 40 },
  { id: 'modules', label: 'Change module too', type: 'toggle', default: true },
  { id: 'palettes', label: 'Change palette too', type: 'toggle', default: true },
  { id: 'idle', label: 'Start by itself after (min), 0 = never', type: 'range', widget: 'number', min: 0, max: 120, step: 1, default: 0 },
];

/**
 * Lets the engine run by itself: new seeds, modules and palettes at intervals, within what
 * Randomize may touch. Everything the user had set comes back when it stops.
 */
export class Screensaver extends Emitter {
  constructor({ scenes, palettes }) {
    super();
    Object.assign(this, { scenes, palettes });
    this.settings = new ParamStore(SCHEMA);
    this.active = false;
    this.wait = 0;
  }

  start(seed = freshSeed()) {
    if (this.active) return;
    const { scenes } = this;
    this.rng = new Rng(seed);
    this.before = { active: scenes.slot.def.id, scenes: scenes.slots.map((slot) => scenes.capture(slot)) };
    this.active = true;
    this.emit('change', true);
    this.#change();
  }

  stop() {
    if (!this.active) return;
    const { scenes, before } = this;
    for (const state of before.scenes) if (state.module !== before.active) scenes.restore(state, false);
    scenes.restore(before.scenes.find((state) => state.module === before.active));
    this.active = false;
    this.emit('change', false);
  }

  /** @param {number} dt seconds, 0 while paused */
  update(dt) {
    if (this.active && (this.wait -= dt) <= 0) this.#change();
  }

  #change() {
    const { scenes, palettes, rng, settings: { target: s } } = this;
    this.wait = s.every * rng.range(0.8, 1.2);
    const { slot } = scenes;
    const next = s.modules ? rng.pick(scenes.slots.filter((other) => other !== slot)) : slot;
    const seed = rng.int(0, 0xffffffff);
    const palette = s.palettes ? rng.pick(palettes.ids) : next.palette.id;
    scenes.randomize(seed, next, palette);
  }
}
