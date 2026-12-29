import { ParamStore } from '../core/params.js';
import { formatSeed } from '../core/rng.js';
import { capturePreset } from '../presets/format.js';
import { exportName } from './download.js';
import { FORMATS } from './formats.js';
import { Recorder } from './recorder.js';
import { EXPORT_SCHEMA } from './settings.js';

const STILL_HEIGHT = 2160;

/** Turns what is on stage into files: video through Recorder, and still pictures. */
export class Exporter {
  /** @param {(file: Blob, name: string) => void} options.save hands a finished file to the user */
  constructor({ renderer, scenes, audio, engine, notify, save }) {
    Object.assign(this, { renderer, scenes, audio, engine, notify, save });
    this.settings = new ParamStore(EXPORT_SCHEMA);
    this.recorder = new Recorder();
    this.recorder.on('error', notify);
    // The frame size must not change inside a file.
    this.recorder.on('state', (state) => (renderer.locked = state !== 'idle'));
    this.recorder.on('done', ({ file, name, problem }) => {
      save(file, name);
      this.#sidecar(this.preset, name);
      notify(problem ? `Recording stopped early: ${problem} The part before that was saved as ${name}.` : `Saved ${name} to your downloads.`);
    });
  }

  toggleRecording() {
    const { state } = this.recorder;
    if (state === 'idle') return this.record();
    this.recorder.stop();
  }

  togglePause() {
    if (this.recorder.state === 'paused') this.recorder.resume();
    else this.recorder.pause();
  }

  async record() {
    const { settings: { target: s }, renderer } = this;
    const format = FORMATS.find((f) => f.id === s.format);
    if (!format) return this.notify('This browser cannot record video. Use a current Chrome, Edge or Firefox.');
    const name = this.#name(format.ext);
    this.preset = this.#preset(name);
    const sound = s.sound ? await this.audio.recordingTrack() : null;
    if (s.sound && !sound) this.notify('Recording without sound: the browser has not allowed audio yet.');
    await this.recorder.start({
      canvas: renderer.canvas, sound, format, fps: Number(s.fps), mbps: s.mbps, limit: s.limit, name,
    });
  }

  /** PNG of the picture as shown, or drawn again with at least 2160 lines. */
  async still() {
    const { settings: { target: s }, renderer, scenes, engine } = this;
    const name = this.#name('png');
    const canvas = s.still === '4k' ? scenes.still(Math.ceil(STILL_HEIGHT / renderer.height), engine.frame) : renderer.canvas;
    const size = canvas && `${canvas.width}x${canvas.height}`;
    const file = canvas && await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!file) return this.notify('The picture could not be made. Try the smaller size.');
    this.save(file, name);
    this.#sidecar(this.#preset(name), name);
    this.notify(`Saved ${name}, ${size}.`);
  }

  #name(ext) {
    const { def, seed } = this.scenes.slot;
    return exportName({ module: def.id, seed: formatSeed(seed) }, ext);
  }

  #preset(name) {
    return capturePreset(name.replace(/\.\w+$/, ''), this);
  }

  #sidecar(preset, name) {
    if (!this.settings.target.sidecar) return;
    this.save(new Blob([JSON.stringify(preset, null, 2)], { type: 'application/json' }), name.replace(/\.\w+$/, '.senpai.json'));
  }
}
