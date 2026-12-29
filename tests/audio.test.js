import { alike, duplicates, equal, ok, run, setup, snapshot, test } from './harness.js';
import { Analysis } from '../src/audio/analysis.js';
import { AudioEngine } from '../src/audio/audio-engine.js';
import { ModMatrix } from '../src/audio/modulation.js';
import { BANDS, SOURCES, createSignal } from '../src/audio/signal.js';
import { renderTestLoop } from '../src/audio/test-loop.js';
import { SCENES } from '../src/scenes/index.js';

const RATE = 48000;
const defaults = () => ({ ...new AudioEngine().settings.target });

/** Plays a graph through the real analyser offline, sampling it like a 60 FPS render loop. */
async function analyse(seconds, build, settings = {}) {
  const context = new OfflineAudioContext(1, seconds * RATE, RATE);
  const bus = new GainNode(context);
  bus.connect(context.destination);
  build(context, bus);
  const analysis = new Analysis(context, bus);
  const s = { ...defaults(), ...settings };
  const frames = [];
  const dt = 1 / 60;
  for (let t = dt; t < seconds - 0.01; t += dt) {
    context.suspend(t).then(() => {
      const out = createSignal();
      analysis.read(dt, s, out);
      frames.push({ t, ...out });
      context.resume();
    });
  }
  await context.startRendering();
  return frames;
}
const sine = (frequency, gain = 0.3) => (context, bus) => {
  const osc = new OscillatorNode(context, { frequency });
  osc.connect(new GainNode(context, { gain })).connect(bus);
  osc.start();
};
const kicks = (bpm, seconds) => (context, bus) => {
  for (let at = 0.2; at < seconds; at += 60 / bpm) {
    const osc = new OscillatorNode(context, { frequency: 150 });
    osc.frequency.setValueAtTime(150, at);
    osc.frequency.exponentialRampToValueAtTime(48, at + 0.07);
    const gain = new GainNode(context, { gain: 0 });
    gain.gain.setValueAtTime(0.8, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.25);
    osc.connect(gain).connect(bus);
    osc.start(at);
    osc.stop(at + 0.25);
  }
};
const last = (frames) => frames[frames.length - 1];
const beats = (frames) => frames.filter((f) => f.beat > 0);

export async function audioTests() {
  for (const [band, frequency] of [['sub', 40], ['bass', 130], ['mid', 900], ['highMid', 4500], ['high', 11000]]) {
    await test(`audio: ${frequency} Hz lands in ${band} only`, async () => {
      const f = last(await analyse(1, sine(frequency)));
      ok(f[band] > 0.6, `${band} is ${f[band].toFixed(2)}`);
      for (const other of BANDS) if (other !== band) ok(f[other] < 0.15, `${other} is ${f[other].toFixed(2)}`);
    });
  }
  await test('audio: silence gives zero in every band and no beats', async () => {
    const frames = await analyse(1, () => {});
    ok(frames.every((f) => SOURCES.every((s) => f[s] === 0) && f.beat === 0), 'something moved');
  });
  await test('audio: band ranges can be moved', async () => {
    const f = last(await analyse(1, sine(900), { lo_sub: 700, hi_sub: 1100, lo_mid: 3000, hi_mid: 4000 }));
    ok(f.sub > 0.6 && f.mid < 0.1, `sub ${f.sub}, mid ${f.mid}`);
  });
  await test('audio: a reversed or empty range does not break the analyser', async () => {
    const f = last(await analyse(0.5, sine(900), { lo_mid: 2000, hi_mid: 250, lo_sub: 50, hi_sub: 50 }));
    ok(f.mid > 0.6 && BANDS.every((b) => Number.isFinite(f[b])), JSON.stringify(f));
  });
  await test('audio: gain, threshold and fixed sensitivity act on the level', async () => {
    ok(last(await analyse(1, sine(900), { gain_mid: 0 })).mid === 0, 'gain 0 still passes');
    const fixed = { autoLevel: false };
    const plain = last(await analyse(1, sine(900, 0.02), fixed)).mid;
    ok(last(await analyse(1, sine(900, 0.02), { ...fixed, sensitivity: 12 })).mid > plain + 0.1, 'sensitivity does nothing');
    ok(last(await analyse(1, sine(900, 0.02), { ...fixed, threshold: 0.9 })).mid === 0, 'threshold does nothing');
  });
  await test('audio: following loudness makes quiet and loud material similar', async () => {
    const quiet = last(await analyse(1, sine(900, 0.02))).mid;
    const loud = last(await analyse(1, sine(900, 0.8))).mid;
    ok(Math.abs(quiet - loud) < 0.1, `quiet ${quiet.toFixed(2)}, loud ${loud.toFixed(2)}`);
  });
  await test('audio: release is slower than attack', async () => {
    const burst = (context, bus) => {
      const osc = new OscillatorNode(context, { frequency: 900 });
      osc.connect(bus);
      osc.start(0.2);
      osc.stop(0.6);
    };
    const frames = await analyse(1.6, burst, { attack: 5, release: 600, smoothing: 0 });
    const at = (t) => frames.find((f) => f.t >= t).mid;
    ok(at(0.35) > 0.8, `after attack ${at(0.35).toFixed(2)}`);
    ok(at(0.9) > 0.3 && at(0.9) < at(0.6), `during release ${at(0.9).toFixed(2)}`);
  });
  for (const bpm of [90, 128, 174]) {
    await test(`beats: ${bpm} BPM is counted correctly`, async () => {
      const found = beats(await analyse(6, kicks(bpm, 6)));
      const expected = Math.floor((6 - 0.2) / (60 / bpm)) + 1;
      ok(Math.abs(found.length - expected) <= 1, `${found.length} found, ${expected} played`);
      const late = found.map(({ t }) => (t - 0.2) % (60 / bpm));
      ok(Math.max(...late) < 0.06, `latest detection ${(Math.max(...late) * 1000).toFixed(0)} ms after the hit`);
    });
  }
  await test('beats: a held bass note and hi-hats are not beats', async () => {
    const held = beats(await analyse(4, sine(55, 0.5)));
    ok(held.length <= 1, `${held.length} beats in a held note`);
    const hats = beats(await analyse(3, (context, bus) => {
      for (let at = 0.1; at < 3; at += 0.2) {
        const osc = new OscillatorNode(context, { type: 'square', frequency: 9000 });
        osc.connect(new GainNode(context, { gain: 0.2 })).connect(bus);
        osc.start(at);
        osc.stop(at + 0.03);
      }
    }));
    equal(hats.length, 0, 'beats in hi-hats');
  });
  await test('audio: the test loop exercises every band and the beat', async () => {
    const buffer = await renderTestLoop();
    const frames = await analyse(13, (context, bus) => {
      const node = new AudioBufferSourceNode(context, { buffer });
      node.connect(bus);
      node.start();
    });
    for (const band of BANDS) {
      const values = frames.map((f) => f[band]);
      ok(Math.max(...values) > 0.6 && Math.min(...values.slice(60)) < 0.4, `${band} spans ${Math.min(...values).toFixed(2)} to ${Math.max(...values).toFixed(2)}`);
    }
    const n = beats(frames).length;
    ok(n >= 27 && n <= 32, `${n} beats, about 30 kicks`);
  });

  await test('engine: manual modulation, tap and master work without any input', () => {
    const audio = new AudioEngine();
    audio.settings.set('manual_mid', 0.5);
    audio.update(1 / 60);
    equal(audio.signal.mid, 0.5);
    audio.tap();
    audio.update(1 / 60);
    equal([audio.signal.beat, audio.signal.kick], [1, 1]);
    audio.update(1 / 60);
    ok(audio.signal.beat === 0 && audio.signal.kick > 0.8, 'the kick envelope did not decay smoothly');
    audio.settings.set('master', 0);
    audio.update(1 / 60);
    ok(SOURCES.every((s) => audio.signal[s] === 0), 'master 0 lets something through');
  });
  await test('engine: a file that is not audio is reported and leaves the source alone', async () => {
    const audio = new AudioEngine();
    let message = '';
    audio.on('error', (text) => (message = text));
    await audio.useFile(new File(['not audio'], 'notes.txt'));
    ok(message.includes('notes.txt'), `message was "${message}"`);
    equal(audio.source, 'none');
    await audio.context.close();
  });
  await test('mapping: loads only known names and sane numbers', () => {
    const m = new ModMatrix(SCENES[0].schema, SCENES[0].mapping);
    m.load({ amounts: { rate: { bass: 9, nope: 1, mid: 'x' }, ghost: { bass: 1 }, __proto__: { bass: 1 } }, beatEvents: NaN });
    equal(m.save(), { amounts: { rate: { bass: 1 } }, beatEvents: 0 });
    m.reset();
    const flat = (amounts) => Object.entries(amounts).flatMap(([id, row]) => Object.entries(row).map(([source, v]) => `${id}.${source}=${v}`)).sort();
    equal(flat(m.save().amounts), flat(SCENES[0].mapping));
  });
  for (const { id, mapping } of SCENES) {
    await test(`${id}: every band changes the picture, and each in its own way`, () => {
      for (const source of SOURCES) ok(Object.values(mapping).filter((row) => row[source]).length >= 2, `${source} drives fewer than two parameters`);
      const picture = (source) => {
        const env = setup();
        env.scenes.activate(id);
        env.scenes.setSeed(11);
        if (source) env.signal[source] = 0.9;
        const moments = [];
        for (let i = 0; i < 5; i++) {
          run(env, 0.5, 30);
          ok(env.scenes.instance, `stopped with ${source}`);
          moments.push(snapshot(env.renderer));
        }
        return moments;
      };
      equal(duplicates([picture(null), ...SOURCES.map(picture)]), [], 'bands that look the same (0 is silence)');
    });
    await test(`${id}: a beat triggers a visible event`, () => {
      const picture = (hit) => {
        const env = setup();
        env.scenes.activate(id);
        env.scenes.setSeed(11);
        run(env, 3, 30);
        env.signal.beat = hit;
        run(env, 1 / 30, 30);
        env.signal.beat = 0;
        run(env, 0.07, 30);
        return snapshot(env.renderer);
      };
      ok(!alike(picture(1), picture(0)), 'nothing happened');
    });
  }
}
