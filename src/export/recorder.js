import { Emitter } from '../core/emitter.js';
import { mimeOf } from './formats.js';
import { openSink } from './sinks.js';
import { durationBytes, reserveDuration } from './webm-duration.js';

const PIECE_MS = 1000;
const TICK_MS = 100;
const SOUND_BITS = 192000;

/**
 * Records a canvas and an audio track to a file. Knows nothing about scenes.
 * States: idle, starting, recording, paused, saving. Emits `state`, `time`, `done` and `error`.
 */
export class Recorder extends Emitter {
  state = 'idle';
  bytes = 0;
  #active = 0;
  #since = 0;

  constructor() {
    super();
    // A hidden page draws nothing, so its frames would be frozen.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'recording') {
        this.pause();
        this.autoPaused = true;
      } else if (!document.hidden && this.autoPaused) this.resume();
    });
  }

  /** Recorded time in seconds, without pauses. */
  get seconds() {
    return (this.#active + (this.state === 'recording' ? performance.now() - this.#since : 0)) / 1000;
  }

  /**
   * @param {object} job
   * @param {MediaStreamTrack|null} job.sound left running afterwards
   * @param {number} job.limit seconds, 0 for none
   */
  async start({ canvas, sound, format, fps, mbps, limit, name }) {
    if (this.state !== 'idle') return;
    this.#enter('starting');
    this.#active = this.bytes = 0;
    this.problem = null;
    this.autoPaused = false;
    this.position = null;
    this.limit = limit;
    this.name = name;
    try {
      const mimeType = mimeOf(format, Boolean(sound));
      this.stream = canvas.captureStream(fps);
      if (sound) this.stream.addTrack(sound.clone());
      this.media = new MediaRecorder(this.stream, { mimeType, videoBitsPerSecond: mbps * 1e6, audioBitsPerSecond: SOUND_BITS });
      if (!this.media.mimeType.startsWith(`video/${format.ext}`)) throw new Error(`This browser records ${this.media.mimeType} instead of ${format.label}.`);
      this.sink = await openSink(name, `video/${format.ext}`);
      this.first = true;
      this.queue = Promise.resolve();
      this.media.ondataavailable = ({ data }) => {
        this.queue = this.queue.then(() => this.#store(data)).catch((error) => this.#fail(error));
      };
      this.media.onerror = ({ error }) => this.#fail(error ?? new Error('The encoder stopped.'));
      this.media.onstop = () => this.#finish();
      const began = performance.now();
      await new Promise((resolve, reject) => {
        this.media.onstart = resolve;
        setTimeout(() => reject(new Error('The encoder did not start.')), 5000);
        this.media.start(PIECE_MS);
      });
      this.#since = began; // the file holds what came before the encoder reported back
      this.#enter('recording');
      this.timer = setInterval(() => this.#tick(), TICK_MS);
    } catch (error) {
      if (this.media) this.media.onstop = this.media.ondataavailable = null;
      if (this.media?.state !== 'inactive') this.media?.stop();
      await this.sink?.discard();
      this.#release();
      this.#enter('idle');
      this.emit('error', `Recording could not start. ${error.message}`);
    }
  }

  pause() {
    if (this.state !== 'recording') return;
    this.media.pause();
    this.#active += performance.now() - this.#since;
    this.#enter('paused');
  }

  resume() {
    if (this.state !== 'paused') return;
    this.autoPaused = false;
    this.media.resume();
    this.#since = performance.now();
    this.#enter('recording');
  }

  stop() {
    if (!['recording', 'paused'].includes(this.state)) return;
    if (this.state === 'recording') this.#active += performance.now() - this.#since;
    clearInterval(this.timer);
    this.#enter('saving');
    if (this.media.state !== 'inactive') this.media.stop();
  }

  #tick() {
    this.emit('time', this.seconds);
    if (this.limit && this.seconds >= this.limit) this.stop();
  }

  async #store(data) {
    if (this.problem || !data.size) return;
    let piece = data;
    if (this.first) {
      this.first = false;
      piece = new Uint8Array(await data.arrayBuffer());
      if (this.name.endsWith('.webm')) ({ bytes: piece, position: this.position } = reserveDuration(piece));
    }
    await this.sink.write(piece);
    this.bytes += data.size;
  }

  /** Keeps what was recorded so far. */
  #fail(error) {
    if (this.problem) return;
    this.problem = error.name === 'QuotaExceededError' ? new Error('The disk space for this site is full.') : error;
    // The recorder may already have stopped itself; onstop then does the rest.
    this.stop();
  }

  async #finish() {
    // The encoder can also stop on its own, for example when the canvas goes away.
    if (this.state !== 'saving') {
      this.problem ??= new Error('The encoder stopped.');
      this.stop();
    }
    const { sink, name, seconds } = this;
    try {
      await this.queue;
      const { position } = this;
      if (position !== null) await sink.patch(position, durationBytes(seconds * 1000));
      const file = await sink.finish();
      if (file.size) this.emit('done', { file, name, seconds, problem: this.problem?.message ?? null });
      else this.emit('error', `Nothing was recorded. ${this.problem?.message ?? ''}`);
    } catch (error) {
      await sink.discard();
      this.emit('error', `The recording could not be saved. ${this.problem?.message ?? error.message}`);
    }
    this.#release();
    this.#enter('idle');
  }

  #release() {
    clearInterval(this.timer);
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = this.media = this.sink = null;
  }

  #enter(state) {
    this.state = state;
    this.emit('state', state);
  }
}
