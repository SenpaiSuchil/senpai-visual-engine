const BPM = 138;
const BARS = 8;
const RATE = 44100;

/**
 * Renders a short industrial loop, so every band can be checked without a microphone or file.
 * Parts drop in and out per bar: kick and sub first, then mids, then highs, then all of them.
 */
export async function renderTestLoop() {
  const beat = 60 / BPM;
  const context = new OfflineAudioContext(1, Math.round(beat * 4 * BARS * RATE), RATE);
  const master = new DynamicsCompressorNode(context, { threshold: -10, ratio: 6 });
  master.connect(context.destination);
  const noise = context.createBuffer(1, RATE, RATE);
  const data = noise.getChannelData(0);
  let state = 7;
  for (let i = 0; i < data.length; i++) {
    state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff;
    data[i] = state / 0x3fffffff - 1;
  }

  const envelope = (at, peak, decay) => {
    const gain = new GainNode(context, { gain: 0 });
    gain.gain.setValueAtTime(peak, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    gain.connect(master);
    return gain;
  };
  const tone = (type, at, from, to, slide, peak, decay) => {
    const osc = new OscillatorNode(context, { type, frequency: from });
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + slide);
    osc.connect(envelope(at, peak, decay));
    osc.start(at);
    osc.stop(at + decay);
  };
  const hiss = (at, type, frequency, peak, decay) => {
    const source = new AudioBufferSourceNode(context, { buffer: noise });
    source.connect(new BiquadFilterNode(context, { type, frequency, Q: 1.2 })).connect(envelope(at, peak, decay));
    source.start(at, (at * 7) % 0.5, decay);
  };

  for (let bar = 0; bar < BARS; bar++) {
    const mids = bar >= 2 && bar !== 4;
    const highs = bar >= 4;
    for (let step = 0; step < 16; step++) {
      const at = (bar * 4 + step / 4) * beat;
      if (step % 4 === 0) tone('sine', at, 170, 47, 0.07, 0.9, 0.26);
      if (step % 4 === 2) tone('sine', at, 44, 43, 0.1, 0.5, 0.2);
      if ([3, 6, 11, 14].includes(step)) tone('sawtooth', at, 98, 97, 0.1, 0.16, 0.16);
      if (mids && [2, 5, 10, 13].includes(step)) tone('square', at, 520 + ((bar * step) % 5) * 110, 480, 0.1, 0.12, 0.14);
      if (mids && step % 8 === 4) hiss(at, 'bandpass', 3600, 0.7, 0.16);
      if (highs) hiss(at, 'highpass', 9500, step % 4 === 2 ? 0.4 : 0.14, step % 4 === 2 ? 0.12 : 0.04);
    }
  }
  return context.startRendering();
}
