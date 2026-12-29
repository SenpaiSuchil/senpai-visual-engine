import { BeatDetector } from './beat-detector.js';
import { BANDS } from './signal.js';

const FFT_SIZE = 4096;
const FLOOR_DB = -75;
const FIXED_TOP_DB = -18;
const DYNAMIC_RANGE_DB = 32;
const QUIETEST_REFERENCE_DB = -58;
const REFERENCE_FALL_DB_PER_SECOND = 1.5;
/** A band never scales up to more than this far below the loudest one, or leakage would fill it. */
const BAND_SPREAD_DB = 22;
/** The body of a kick drum: above a sub-bass line, below the bass melody. */
const KICK_LOW_HZ = 75;
const KICK_HIGH_HZ = 150;
const KICK_RELEASE_SECONDS = 0.16;

/**
 * The one analyser of the application. It hangs off any AudioNode and turns it into the
 * normalised signal. It does not know where the sound comes from or who reads the result.
 */
export class Analysis {
  constructor(context, input) {
    this.context = context;
    this.spectrum = new AnalyserNode(context, { fftSize: FFT_SIZE, smoothingTimeConstant: 0 });
    this.highpass = new BiquadFilterNode(context, { type: 'highpass', frequency: KICK_LOW_HZ });
    this.lowpass = new BiquadFilterNode(context, { type: 'lowpass', frequency: KICK_HIGH_HZ });
    this.kickTap = new AnalyserNode(context, { fftSize: 2048 });
    input.connect(this.spectrum);
    input.connect(this.highpass).connect(this.lowpass).connect(this.kickTap);
    this.bins = new Float32Array(this.spectrum.frequencyBinCount);
    this.wave = new Float32Array(this.kickTap.fftSize);
    this.detector = new BeatDetector();
    this.envelope = Object.fromEntries(BANDS.map((b) => [b, 0]));
    this.output = Object.fromEntries(BANDS.map((b) => [b, 0]));
    this.reference = Object.fromEntries(BANDS.map((b) => [b, QUIETEST_REFERENCE_DB]));
  }

  /** Writes band values and the beat into `out`. @param {object} s settings by id */
  read(dt, s, out) {
    this.spectrum.getFloatFrequencyData(this.bins);
    const hzPerBin = this.context.sampleRate / FFT_SIZE;
    const attack = 1 - Math.exp(-dt / (s.attack / 1000));
    const release = 1 - Math.exp(-dt / (s.release / 1000));
    const smooth = s.smoothing > 0 ? 1 - Math.exp(-dt / (s.smoothing * 0.3)) : 1;
    let level = 0;
    const quietest = Math.max(QUIETEST_REFERENCE_DB, Math.max(...Object.values(this.reference)) - BAND_SPREAD_DB);
    for (const band of BANDS) {
      const db = this.#bandLevel(s[`lo_${band}`], s[`hi_${band}`], hzPerBin) + s.sensitivity;
      let value;
      if (s.autoLevel) {
        // The top of the scale follows the loudest recent moment of this band.
        this.reference[band] = Math.max(db, quietest, this.reference[band] - REFERENCE_FALL_DB_PER_SECOND * dt);
        value = (db - (this.reference[band] - DYNAMIC_RANGE_DB)) / DYNAMIC_RANGE_DB;
      } else value = (db - FLOOR_DB) / (FIXED_TOP_DB - FLOOR_DB);
      value = value < 0 ? 0 : value > 1 ? 1 : value * value; // squared: more contrast near the top
      value = value <= s.threshold ? 0 : (value - s.threshold) / (1 - s.threshold);
      value = Math.min(1, value * s[`gain_${band}`]);
      const env = this.envelope[band];
      this.envelope[band] = env + (value - env) * (value > env ? attack : release);
      this.output[band] += (this.envelope[band] - this.output[band]) * smooth;
      out[band] = this.output[band];
      level += out[band] / BANDS.length;
    }
    out.level = level;
    out.beat = s.beats ? this.detector.update(this.#kickLoudness(dt), dt, s.beatSensitivity, s.beatGap / 1000) : 0;
  }

  /** Total power between two frequencies in dB. */
  #bandLevel(from, to, hzPerBin) {
    const lo = Math.min(from, to);
    const hi = Math.max(from, to);
    const first = Math.min(this.bins.length - 1, Math.max(1, Math.ceil(lo / hzPerBin)));
    const last = Math.min(this.bins.length - 1, Math.max(first, Math.floor(hi / hzPerBin)));
    let power = 0;
    for (let i = first; i <= last; i++) {
      const db = this.bins[i];
      if (db > -140) power += 10 ** (db / 10);
    }
    return power > 0 ? 10 * Math.log10(power) : -140;
  }

  /** RMS of the low end over roughly the time since the last frame. */
  #kickLoudness(dt) {
    this.kickTap.getFloatTimeDomainData(this.wave);
    const n = Math.min(this.wave.length, Math.max(512, Math.round(dt * this.context.sampleRate)));
    let sum = 0;
    for (let i = this.wave.length - n; i < this.wave.length; i++) sum += this.wave[i] ** 2;
    return Math.sqrt(sum / n);
  }

  disconnect(input) {
    input.disconnect(this.spectrum);
    input.disconnect(this.highpass);
    this.lowpass.disconnect();
  }
}

export const kickDecay = (value, dt) => value * Math.exp(-dt / KICK_RELEASE_SECONDS);
