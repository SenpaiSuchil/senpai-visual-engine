import { Emitter } from './emitter.js';
import { ImageBank } from './image-bank.js';
import { ImageSource } from './image-source.js';
import { OPTIONS_SCHEMA } from './options.js';
import { ParamStore } from './params.js';
import { StageName } from './stage-name.js';
import { WordList } from './word-list.js';
import { Rng, deriveSeed, formatSeed, freshSeed, parseSeed } from './rng.js';
import { ModMatrix } from '../audio/modulation.js';
import { createVariation } from '../palette/palette-manager.js';
import { Transition } from '../render/transitions.js';

/**
 * Creates, runs and destroys scenes. Only one instance is alive at a time.
 * Each module has a slot that keeps its parameters, seed, colours and audio map across switches.
 */
export class SceneManager extends Emitter {
  constructor(definitions, { renderer, palettes }) {
    super();
    this.renderer = renderer;
    this.palettes = palettes;
    this.options = new ParamStore(OPTIONS_SCHEMA);
    this.transition = new Transition();
    this.stageName = new StageName();
    this.words = new WordList();
    this.slots = definitions.map((def) => ({
      def,
      params: new ParamStore(def.schema),
      mods: new ModMatrix(def.schema, def.mapping),
      seed: freshSeed(),
      palette: { id: def.defaultPalette, variation: null },
      media: def.imageBank ? new ImageBank() : new ImageSource(),
    }));
    this.slot = null;
    this.instance = null;
    renderer.on('resize', ({ width, height }) => {
      this.#guard(() => this.instance?.resize(width, height));
    });
  }

  activate(id) {
    const slot = this.slots.find((s) => s.def.id === id);
    if (slot && slot !== this.slot) this.#enter(slot);
  }

  next() {
    const index = this.slots.indexOf(this.slot);
    this.activate(this.slots[(index + 1) % this.slots.length].def.id);
  }

  /** @param {object|null} variation see createVariation; null for the original colours */
  setPalette(id, variation = null) {
    this.slot.palette = { id, variation };
    this.palettes.select(id, { variation });
    this.emit('palette', id);
  }

  varyPalette(rng = new Rng(freshSeed())) {
    this.setPalette(this.slot.palette.id, createVariation(rng));
  }

  /** Changes the performer's name everywhere. Modules that show it start again with the new one. */
  setStageName(typed) {
    const before = this.stageName.text;
    this.stageName = new StageName(typed);
    if (this.stageName.text !== before && this.slot?.def.usesName) this.#build();
    this.emit('name', this.stageName);
  }

  /** Rebuilds the composition from a seed and leaves everything else alone. */
  setSeed(seed) {
    this.slot.seed = seed >>> 0;
    this.#build();
    this.emit('seed', this.slot.seed);
  }

  /**
   * New seed. What else it changes, and how far, is set in `options`.
   * Another slot or palette can be asked for, which then changes in the same step.
   */
  randomize(seed = freshSeed(), slot = this.slot, palette = slot.palette.id) {
    const { options: { target: o } } = this;
    if (o.params) slot.params.randomize(new Rng(deriveSeed(seed, 'params')), o.amount);
    if (o.mapping) slot.mods.randomize(new Rng(deriveSeed(seed, 'mapping')), o.amount);
    let variation = palette === slot.palette.id ? slot.palette.variation : null;
    if (o.colors) {
      variation = createVariation(new Rng(deriveSeed(seed, 'colors')));
      for (const key in variation) variation[key] *= o.amount;
    }
    if (slot === this.slot) {
      this.setPalette(palette, variation);
      return this.setSeed(seed);
    }
    slot.palette = { id: palette, variation };
    slot.seed = seed >>> 0;
    this.#enter(slot);
  }

  /** Everything needed to rebuild one module's picture, as plain data. */
  capture(slot = this.slot) {
    return {
      module: slot.def.id,
      seed: formatSeed(slot.seed),
      params: { ...slot.params.target },
      off: [...slot.params.bypassed],
      palette: { ...slot.palette },
      mapping: slot.mods.save(),
    };
  }

  /**
   * Counterpart of capture. Missing or invalid values fall back to the module's defaults.
   * @param {boolean} show false only stores it, without switching to the module
   */
  restore(state, show = true) {
    const slot = this.slots.find((s) => s.def.id === state.module);
    if (!slot) throw new Error(`There is no module called "${state.module}".`);
    slot.params.reset();
    for (const [id, value] of Object.entries(state.params ?? {})) slot.params.set(id, value);
    for (const id of Array.isArray(state.off) ? state.off : []) slot.params.setBypass(id, true);
    if (state.mapping) slot.mods.load(state.mapping);
    else slot.mods.reset();
    slot.seed = parseSeed(String(state.seed ?? '')) ?? freshSeed();
    const known = this.palettes.has(state.palette?.id);
    slot.palette = known ? { id: state.palette.id, variation: state.palette.variation ?? null } : { id: slot.def.defaultPalette, variation: null };
    if (show) this.#enter(slot);
  }

  /** Typed input for scenes whose definition says `interactive`. */
  sendKey(event) {
    this.#guard(() => this.instance?.key?.(event));
  }

  setFocus(focused) {
    this.focused = focused;
    this.#guard(() => this.instance?.setFocus?.(focused));
  }

  update(frame) {
    const { params, mods } = this.slot;
    mods.apply(frame.signal, params);
    params.update(frame.wallDt);
    this.#guard(() => {
      const strength = frame.signal.beat * mods.beatEvents;
      if (strength > 0.05 && frame.dt > 0) this.instance?.beat?.(strength);
      this.instance?.update(frame, params.live);
    });
  }

  render(frame) {
    const { ctx } = this.renderer;
    this.#guard(() => this.instance?.render(ctx, frame, this.slot.params.live));
    this.transition.render(ctx, frame.wallDt, this.palettes.current);
  }

  /**
   * Draws the current moment again, `scale` times larger, on a canvas of its own.
   * The scene is put back before returning, so nothing changes on stage. Null if it failed.
   */
  still(scale, frame) {
    const canvas = document.createElement('canvas');
    canvas.width = this.renderer.width * scale;
    canvas.height = this.renderer.height * scale;
    const ctx = canvas.getContext('2d', { alpha: false });
    const { instance } = this;
    this.#guard(() => {
      instance.rescale(scale);
      instance.render(ctx, frame, this.slot.params.live);
      instance.rescale(1 / scale);
    });
    return instance && this.instance === instance ? canvas : null;
  }

  #enter(slot) {
    const first = this.slot === null;
    this.slot = slot;
    this.palettes.select(slot.palette.id, { instant: first, variation: slot.palette.variation });
    this.#build(first);
    this.emit('scene', slot);
  }

  #build(first = false) {
    const { target: o } = this.options;
    if (!first) this.transition.begin(this.renderer.canvas, o.transition, o.seconds, freshSeed());
    this.#guard(() => this.instance?.destroy());
    this.instance = null;
    const { def, seed, params, media } = this.slot;
    this.#guard(() => {
      const instance = def.create({ seed, palette: this.palettes.current, params: params.live, media, stageName: this.stageName, words: this.words });
      instance.resize(this.renderer.width, this.renderer.height);
      this.instance = instance;
      if (this.focused) instance.setFocus?.(true);
    });
  }

  /** A failing scene is dropped and reported once, so the rest of the app keeps running. */
  #guard(fn) {
    try {
      fn();
    } catch (error) {
      this.instance = null;
      console.error(`[scene:${this.slot?.def.id}]`, error);
      this.emit('error', { id: this.slot?.def.id, error });
    }
  }
}
