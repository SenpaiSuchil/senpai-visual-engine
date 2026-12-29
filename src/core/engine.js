import { Emitter } from './emitter.js';

const MAX_DT = 0.1;
const HISTORY = 120;

/** Animation loop. Knows nothing about what scenes draw or how the UI looks. */
export class Engine extends Emitter {
  constructor({ renderer, scenes, palettes, audio }) {
    super();
    Object.assign(this, { renderer, scenes, palettes, audio });
    this.paused = false;
    this.frame = { time: 0, dt: 0, wallDt: 0, index: 0, signal: audio.signal };
    this.intervals = new Float32Array(HISTORY);
    this.work = new Float32Array(HISTORY);
    this.request = 0;
    this.last = 0;
    this.tick = this.tick.bind(this);
    document.addEventListener('visibilitychange', () => (document.hidden ? this.stop() : this.start()));
  }

  start() {
    if (this.request || document.hidden) return;
    this.last = 0;
    this.request = requestAnimationFrame(this.tick);
  }

  stop() {
    cancelAnimationFrame(this.request);
    this.request = 0;
  }

  /** Paused scenes get dt = 0 but still redraw, so parameter and colour edits stay visible. */
  setPaused(paused) {
    this.paused = paused;
    this.emit('pause', paused);
  }

  tick(now) {
    this.request = requestAnimationFrame(this.tick);
    const interval = this.last ? now - this.last : 16.7;
    this.last = now;

    const { frame } = this;
    frame.wallDt = Math.min(interval / 1000, MAX_DT);
    frame.dt = this.paused ? 0 : frame.wallDt;
    frame.time += frame.dt;
    frame.index++;

    const started = performance.now();
    this.audio.update(frame.wallDt);
    this.palettes.update(frame.wallDt);
    this.scenes.update(frame);
    this.scenes.render(frame);

    const slot = frame.index % HISTORY;
    this.work[slot] = performance.now() - started;
    this.intervals[slot] = interval;
    this.renderer.monitor(interval, frame.wallDt);
    this.emit('frame', frame);
  }
}
