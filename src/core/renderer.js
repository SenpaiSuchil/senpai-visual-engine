import { Emitter } from './emitter.js';

export const RESOLUTIONS = [
  { id: '1080', width: 1920, height: 1080 },
  { id: '900', width: 1600, height: 900 },
  { id: '720', width: 1280, height: 720 },
  { id: '540', width: 960, height: 540 },
];

const SLOW_FRAME_MS = 21;
const SLOW_SECONDS = 2.5;
const SETTLE_SECONDS = 2;

/**
 * Owns the stage canvas. Its size follows the resolution setting, never the window,
 * so captured output keeps a fixed frame size. CSS scales it for display.
 */
export class Renderer extends Emitter {
  constructor(canvas) {
    super();
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.mode = 'auto';
    this.level = 0;
    /** While true the size cannot change, for example during a recording. */
    this.locked = false;
    this.#resetAuto();
    this.#apply(0);
  }

  get width() { return this.canvas.width; }
  get height() { return this.canvas.height; }

  /** @param {string} mode 'auto' or an id from RESOLUTIONS */
  setMode(mode) {
    if (this.locked) return this.emit('mode', this.mode);
    const level = RESOLUTIONS.findIndex((r) => r.id === mode);
    this.mode = level < 0 ? 'auto' : mode;
    this.#resetAuto();
    this.#apply(Math.max(0, level));
    this.emit('mode', this.mode);
  }

  /**
   * Auto mode: step down after sustained slow frames. If a step does not help, the limit is
   * something else (a 30 Hz display, a throttled window), so go back up and stop trying.
   */
  monitor(intervalMs, dt) {
    if (this.mode !== 'auto' || this.held || this.locked) return;
    this.average += (intervalMs - this.average) * Math.min(1, dt * 2);
    this.sinceChange += dt;
    if (this.sinceChange < SETTLE_SECONDS) return;

    if (this.before !== null) {
      const helped = this.average < this.before * 0.9;
      this.before = null;
      if (!helped) {
        this.held = true;
        this.#apply(this.level - 1);
        return;
      }
    }
    this.slowFor = this.average > SLOW_FRAME_MS ? this.slowFor + dt : 0;
    if (this.slowFor > SLOW_SECONDS && this.level < RESOLUTIONS.length - 1) {
      this.before = this.average;
      this.slowFor = 0;
      this.sinceChange = 0;
      this.#apply(this.level + 1);
    }
  }

  /** Lets auto mode try again, for example because a different scene has a different cost. */
  retryAuto() {
    this.#resetAuto();
  }

  #resetAuto() {
    this.average = 16;
    this.slowFor = 0;
    this.sinceChange = 0;
    this.before = null;
    this.held = false;
  }

  #apply(level) {
    this.level = level;
    const { width, height } = RESOLUTIONS[level];
    if (this.canvas.width === width && this.canvas.height === height) return;
    this.canvas.width = width;
    this.canvas.height = height;
    this.emit('resize', { width, height });
  }
}
