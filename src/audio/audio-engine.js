import { Emitter } from '../core/emitter.js';
import { ParamStore } from '../core/params.js';
import { Analysis, kickDecay } from './analysis.js';
import { AUDIO_SCHEMA } from './settings.js';
import { BANDS, createSignal } from './signal.js';
import { renderTestLoop } from './test-loop.js';

const RAW_INPUT = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };

const REASONS = {
  NotAllowedError: 'Permission was not given.',
  NotFoundError: 'No audio input was found.',
  NotReadableError: 'The device is in use by another program or did not respond.',
  OverconstrainedError: 'That device is no longer connected.',
  NotSupportedError: 'This browser does not support that source.',
};

/**
 * Owns the AudioContext and the current input, and fills one shared signal per frame.
 *   input -> bus -> Analysis
 *   file and test loop also: bus -> volume -> speakers. Live inputs stay silent, to avoid feedback.
 */
export class AudioEngine extends Emitter {
  constructor() {
    super();
    /** The share dialog must be asked for by the window the user clicked in. */
    this.askingWindow = () => window;
    this.settings = new ParamStore(AUDIO_SCHEMA);
    this.signal = createSignal();
    this.source = 'none';
    this.label = 'No audio';
    this.volume = 0.8;
    this.context = null;
    this.stop = null;
    this.ticket = 0;
    this.pendingBeat = 0;
    this.player = null;
  }

  /** Called once per frame, before the scenes. Works without any input for manual modulation. */
  update(dt) {
    const { signal, settings: { target: s } } = this;
    if (this.analysis && this.context.state === 'running') this.analysis.read(dt, s, signal);
    else {
      signal.beat = 0;
      for (const band of BANDS) signal[band] = kickDecay(signal[band], dt);
      signal.level = kickDecay(signal.level, dt);
    }
    if (this.pendingBeat) {
      signal.beat = Math.max(signal.beat, this.pendingBeat);
      this.pendingBeat = 0;
    }
    signal.kick = Math.max(kickDecay(this.kick ?? 0, dt), signal.beat);
    this.kick = signal.kick;
    for (const band of BANDS) signal[band] = Math.min(1, Math.max(signal[band], s[`manual_${band}`]) * s.master);
    signal.level = Math.min(1, signal.level * s.master);
    signal.kick = Math.min(1, signal.kick * s.master);
    signal.beat = Math.min(1, signal.beat * s.master);
  }

  /** Manual hit. */
  tap(strength = 1) {
    this.pendingBeat = strength;
  }

  setVolume(volume) {
    this.volume = volume;
    if (this.speaker) this.speaker.gain.value = volume;
  }

  /**
   * Sound for recordings, taken before the speaker volume. The track stays the same and keeps
   * running when the source changes, and is silent when there is none.
   * Null if the browser does not let sound start, because that would stall the recording.
   */
  async recordingTrack() {
    this.context ??= new AudioContext({ latencyHint: 'interactive' });
    await Promise.race([this.context.resume(), new Promise((resolve) => setTimeout(resolve, 500))]);
    if (this.context.state !== 'running') return null;
    if (!this.tape) {
      this.tape = new MediaStreamAudioDestinationNode(this.context);
      // Without any input the node sends nothing at all, and an encoder waits for it forever.
      const silence = new ConstantSourceNode(this.context, { offset: 0 });
      silence.connect(this.tape);
      silence.start();
      this.bus?.connect(this.tape);
    }
    return this.tape.stream.getAudioTracks()[0];
  }

  useNone() {
    this.ticket++;
    this.#release();
    this.#announce('none', 'No audio');
  }

  /** @param {string} [deviceId] empty for the system default input */
  useDevice(deviceId = '') {
    return this.#switch(async () => {
      if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('', 'NotSupportedError');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { ...RAW_INPUT, ...(deviceId && { deviceId: { exact: deviceId } }) } });
      return this.#fromStream(stream, 'device', stream.getAudioTracks()[0].label || 'Audio input');
    });
  }

  /** Tab or system sound through the browser's share dialog. */
  useSystem() {
    return this.#switch(async () => {
      const { navigator } = this.askingWindow();
      if (!navigator.mediaDevices?.getDisplayMedia) throw new DOMException('', 'NotSupportedError');
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: { ...RAW_INPUT, suppressLocalAudioPlayback: false }, systemAudio: 'include' });
      if (!stream.getAudioTracks().length) {
        stream.getTracks().forEach((track) => track.stop());
        throw new Error('Nothing with sound was shared. Turn on the audio switch in the share dialog.');
      }
      return this.#fromStream(stream, 'system', 'Shared audio');
    });
  }

  useFile(file) {
    return this.#switch(async () => {
      const url = URL.createObjectURL(file);
      const player = Object.assign(new Audio(url), { loop: true });
      const discard = () => {
        player.pause();
        player.removeAttribute('src');
        URL.revokeObjectURL(url);
      };
      try {
        await new Promise((resolve, reject) => {
          player.addEventListener('canplay', resolve, { once: true });
          player.addEventListener('error', () => reject(new Error(`${file.name} is not audio this browser can play.`)), { once: true });
        });
      } catch (error) {
        discard();
        throw error;
      }
      return {
        kind: 'file', label: file.name, node: new MediaElementAudioSourceNode(this.context, { mediaElement: player }), audible: true, stop: discard, player,
        start: () => player.play(),
      };
    });
  }

  useTest() {
    return this.#switch(async () => {
      this.testBuffer ??= await renderTestLoop();
      const node = new AudioBufferSourceNode(this.context, { buffer: this.testBuffer, loop: true });
      return { kind: 'test', label: 'Test loop, 138 BPM', node, audible: true, start: () => node.start(), stop: () => node.stop() };
    });
  }

  /** Names stay blank until the user has allowed audio input once. */
  async devices() {
    const all = (await navigator.mediaDevices?.enumerateDevices?.()) ?? [];
    return all.filter((d) => d.kind === 'audioinput' && d.deviceId);
  }

  #fromStream(stream, kind, label) {
    const stop = () => stream.getTracks().forEach((track) => track.stop());
    stream.getAudioTracks()[0].addEventListener('ended', () => {
      if (this.stop !== stop) return;
      this.useNone();
      this.emit('error', `${label} stopped sending audio.`);
    });
    return { kind, label, node: new MediaStreamAudioSourceNode(this.context, { mediaStream: stream }), audible: false, stop };
  }

  /** Opens a source. The old one keeps running until the new one works; the latest request wins. */
  async #switch(open) {
    const ticket = ++this.ticket;
    try {
      this.context ??= new AudioContext({ latencyHint: 'interactive' });
      this.context.resume();
      const next = await open();
      if (ticket !== this.ticket) return void next.stop();
      this.#release();
      this.bus = new GainNode(this.context);
      next.node.connect(this.bus);
      this.analysis = new Analysis(this.context, this.bus);
      if (this.tape) this.bus.connect(this.tape);
      if (next.audible) {
        this.speaker = new GainNode(this.context, { gain: this.volume });
        this.bus.connect(this.speaker).connect(this.context.destination);
      }
      this.stop = next.stop;
      this.player = next.player ?? null;
      this.#announce(next.kind, next.label);
      await next.start?.();
    } catch (error) {
      if (ticket === this.ticket) this.emit('error', REASONS[error.name] ?? error.message);
    }
  }

  #release() {
    this.stop?.();
    this.analysis?.disconnect(this.bus);
    this.bus?.disconnect();
    this.speaker?.disconnect();
    this.stop = this.analysis = this.bus = this.speaker = this.player = null;
  }

  #announce(source, label) {
    this.source = source;
    this.label = label;
    this.emit('source', { source, label });
  }
}
