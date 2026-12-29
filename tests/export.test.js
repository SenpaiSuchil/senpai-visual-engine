import { alike, equal, ok, run, setup, snapshot, test } from './harness.js';
import { AudioEngine } from '../src/audio/audio-engine.js';
import { Screensaver } from '../src/core/screensaver.js';
import { exportName } from '../src/export/download.js';
import { Exporter } from '../src/export/exporter.js';
import { FORMATS, mimeOf } from '../src/export/formats.js';
import { Recorder } from '../src/export/recorder.js';
import { MemorySink, openSink } from '../src/export/sinks.js';
import { durationBytes, reserveDuration } from '../src/export/webm-duration.js';
import { GLYPHS } from '../src/render/charset.js';
import { GlyphGrid } from '../src/render/glyph-grid.js';
import { GridPass } from '../src/render/grid-pass.js';
import { SCENES } from '../src/scenes/index.js';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const once = (emitter, type) => new Promise((resolve) => emitter.on(type, resolve));
const NAME = 'test-recording.webm';

/** A canvas that keeps changing without needing animation frames. */
function movingCanvas() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 320, height: 180 });
  const ctx = canvas.getContext('2d');
  let i = 0;
  const timer = setInterval(() => {
    ctx.fillStyle = `hsl(${(i++ * 9) % 360} 80% 50%)`;
    ctx.fillRect(0, 0, 320, 180);
  }, 30);
  return { canvas, stop: () => clearInterval(timer) };
}

async function durationOf(file) {
  const video = document.createElement('video');
  video.preload = 'metadata';
  video.src = URL.createObjectURL(file);
  await new Promise((resolve, reject) => {
    video.onloadedmetadata = resolve;
    video.onerror = () => reject(new Error('not playable'));
  });
  URL.revokeObjectURL(video.src);
  return video.duration;
}

export async function exportTests() {
  for (const rgb of [false, true]) {
    await test(`grid: the GPU pass and drawing cell by cell give the same picture${rgb ? ', direct colours' : ''}`, () => {
      const { palettes } = setup();
      palettes.select('cybernetic', { instant: true });
      const pictures = [GridPass.get(), null].map((pass) => {
        const grid = new GlyphGrid(palettes.current, pass);
        grid.setRgb(rgb);
        grid.resize(1000, 540, 17);
        for (let i = 0; i < grid.glyph.length; i++) {
          grid.glyph[i] = i % GLYPHS.length;
          grid.style[i] = (i * 7) % (rgb ? 149 : 24);
        }
        const canvas = Object.assign(document.createElement('canvas'), { width: 1000, height: 540 });
        canvas.getContext('2d').drawImage(grid.render(), 0, 0);
        return snapshot({ canvas });
      });
      ok(GridPass.get(), 'no WebGL2 here');
      ok(alike(...pictures), 'pictures differ');
      ok(new Set(pictures[0]).size > 20, 'empty picture');
    });
  }

  await test('export: names hold module, seed and time, and are safe as file names', () => {
    const name = exportName({ module: 'glitch', seed: '00AB12CD' }, 'webm', new Date(2026, 0, 2, 3, 4, 5));
    equal(name, 'sve-glitch-00AB12CD-20260102-030405.webm');
  });

  await test('export: formats offered are ones the browser accepts, with matching extension', () => {
    ok(FORMATS.length > 0, 'no format');
    for (const f of FORMATS) {
      ok(MediaRecorder.isTypeSupported(mimeOf(f, false)), f.id);
      ok(mimeOf(f, true).startsWith(`video/${f.ext};`), f.ext);
    }
  });

  await test('export: data without a known header is left unchanged', () => {
    const bytes = new Uint8Array(300).fill(7);
    const result = reserveDuration(bytes);
    ok(result.bytes === bytes && result.position === null, 'changed');
  });

  await test('export: memory storage patches the first piece', async () => {
    const sink = new MemorySink('video/webm');
    await sink.write(new Uint8Array(20));
    await sink.write(new Blob(['tail']));
    await sink.patch(4, durationBytes(2500));
    const file = await sink.finish();
    equal(file.size, 24);
    equal(new DataView(await file.arrayBuffer()).getFloat64(4), 2500);
  });

  await test('export: disk storage writes, patches and discards', async () => {
    const sink = await openSink('test-disk.webm', 'video/webm');
    equal(sink.kind, 'disk');
    await sink.write(new Uint8Array(20));
    await sink.write(new Blob(['tail']));
    await sink.patch(4, durationBytes(1234));
    const file = await sink.finish();
    equal(file.size, 24);
    equal(new DataView(await file.arrayBuffer()).getFloat64(4), 1234);
    await sink.discard();
    let gone = false;
    await sink.folder.getFileHandle('test-disk.webm').catch(() => (gone = true));
    ok(gone, 'file is still there');
  });

  for (const format of FORMATS) {
    await test(`export: ${format.id} records, pauses, stops at the limit and gives a playable file of that length`, async () => {
      const { canvas, stop } = movingCanvas();
      const recorder = new Recorder();
      const errors = [];
      recorder.on('error', (e) => errors.push(e));
      const done = once(recorder, 'done');
      const name = NAME.replace('webm', format.ext);
      await recorder.start({ canvas, sound: null, format, fps: 30, mbps: 4, limit: 2, name });
      equal(errors, []);
      equal(recorder.state, 'recording');
      await wait(700);
      recorder.pause();
      const at = recorder.seconds;
      await wait(900);
      equal(recorder.seconds, at, 'time while paused');
      recorder.resume();
      const { file, seconds, problem } = await done;
      stop();
      equal(problem, null);
      ok(seconds >= 2 && seconds < 2.4, `recorder says ${seconds}`);
      const length = await durationOf(file);
      ok(Math.abs(length - seconds) < 0.35, `file says ${length}, recorder ${seconds}`);
      await wait(0);
      equal(recorder.state, 'idle');
    });
  }

  await test('export: records with sound on while no audio source is chosen', async () => {
    const { canvas, stop } = movingCanvas();
    const track = await new AudioEngine().recordingTrack();
    if (!track) return stop(); // the browser wants a click on the page before any sound
    const recorder = new Recorder();
    const errors = [];
    recorder.on('error', (e) => errors.push(e));
    const done = once(recorder, 'done');
    await recorder.start({ canvas, sound: track, format: FORMATS[0], fps: 30, mbps: 4, limit: 1, name: NAME });
    equal(errors, []);
    ok((await done).file.size > 0, 'empty');
    stop();
  });

  await test('export: a format that cannot work reports an error and leaves the recorder usable', async () => {
    const { canvas, stop } = movingCanvas();
    const recorder = new Recorder();
    const error = once(recorder, 'error');
    const bad = { id: 'x', label: 'X', ext: 'webm', video: 'nonsense', audio: 'opus' };
    recorder.start({ canvas, sound: null, format: bad, fps: 30, mbps: 4, limit: 0, name: NAME });
    ok(/could not start/.test(await error), 'message');
    equal(recorder.state, 'idle');
    const done = once(recorder, 'done');
    await recorder.start({ canvas, sound: null, format: FORMATS[0], fps: 30, mbps: 4, limit: 0.5, name: NAME });
    ok((await done).file.size > 0, 'second recording');
    stop();
  });

  await test('export: a write failure keeps what was recorded before it', async () => {
    const { canvas, stop } = movingCanvas();
    const recorder = new Recorder();
    const done = once(recorder, 'done');
    await recorder.start({ canvas, sound: null, format: FORMATS[0], fps: 30, mbps: 4, limit: 0, name: NAME });
    const { sink } = recorder;
    const write = sink.write.bind(sink);
    let pieces = 0;
    sink.write = (data) => (++pieces > 1 ? Promise.reject(new DOMException('', 'QuotaExceededError')) : write(data));
    const { file, problem } = await done;
    stop();
    ok(/disk space/.test(problem), problem);
    ok(file.size > 0, 'empty');
  });

  await test('export: the frame size cannot change during a recording', () => {
    const { renderer } = setup();
    renderer.locked = true;
    renderer.setMode('1080');
    equal([renderer.width, renderer.mode], [960, '540']);
    renderer.locked = false;
    renderer.setMode('720');
    equal(renderer.width, 1280);
  });

  for (const { id } of SCENES) {
    await test(`export: ${id} still at 4K shows the same moment and does not disturb the stage`, () => {
      const env = setup();
      const twin = setup();
      for (const e of [env, twin]) {
        e.scenes.activate(id);
        e.scenes.setSeed(77);
        run(e, 3, 30);
      }
      const frame = { time: 3, dt: 0, wallDt: 0, index: 90, signal: env.signal };
      const big = env.scenes.still(4, frame);
      equal([big.width, big.height], [3840, 2160]);
      const mean = (data) => data.reduce((a, b) => a + b, 0) / data.length;
      const a = mean(snapshot({ canvas: big }));
      const b = mean(snapshot(env.renderer));
      ok(Math.abs(a - b) < 12, `brightness ${a.toFixed(1)} and ${b.toFixed(1)}`);
      run(env, 1, 30);
      run(twin, 1, 30);
      ok(alike(snapshot(env.renderer), snapshot(twin.renderer)), 'the stage went another way');
    });
  }

  await test('export: exporter saves PNG and preset with the seed', async () => {
    const env = setup();
    env.scenes.activate('terminal');
    env.scenes.setSeed(0xabcdef);
    run(env, 1, 30);
    const saved = [];
    const exporter = new Exporter({ ...env, audio: new AudioEngine(), engine: { frame: { time: 1, dt: 0, wallDt: 0, index: 1, signal: env.signal } }, notify: () => {}, save: (file, name) => saved.push([file, name]) });
    exporter.settings.set('sidecar', true);
    exporter.settings.set('still', '4k');
    await exporter.still();
    equal(saved.length, 2);
    ok(/00ABCDEF/i.test(saved[0][1]) && saved[0][1].endsWith('.png'), saved[0][1]);
    const bitmap = await createImageBitmap(saved[0][0]);
    equal([bitmap.width, bitmap.height], [3840, 2160]);
    equal(JSON.parse(await saved[1][0].text()).scene.seed.toUpperCase().endsWith('ABCDEF'), true);
  });

  await test('screensaver: changes by itself, visits every module, and puts everything back', () => {
    const env = setup();
    const saver = new Screensaver(env);
    env.scenes.activate('glitch');
    env.scenes.setSeed(5);
    env.scenes.setPalette('phosphor');
    const before = env.scenes.slots.map((slot) => env.scenes.capture(slot));
    const seen = new Set();
    let changes = 0;
    env.scenes.on('scene', ({ def }) => (seen.add(def.id), changes++));
    saver.settings.set('every', 10);
    saver.start(1);
    for (let s = 0; s < 200; s++) saver.update(1);
    ok(changes >= 14 && changes <= 26, `${changes} changes`);
    equal(seen.size, SCENES.length);
    saver.stop();
    equal(env.scenes.slots.map((slot) => env.scenes.capture(slot)), before);
    equal(env.scenes.slot.def.id, 'glitch');
    saver.update(100);
    equal(saver.active, false);
  });

  await test('screensaver: can stay in one module and palette', () => {
    const env = setup();
    const saver = new Screensaver(env);
    env.scenes.activate('faces');
    env.scenes.setPalette('corrupted');
    saver.settings.set('modules', false);
    saver.settings.set('palettes', false);
    saver.start(2);
    const seeds = new Set();
    for (let s = 0; s < 400; s++) {
      saver.update(1);
      seeds.add(env.scenes.slot.seed);
      equal([env.scenes.slot.def.id, env.scenes.slot.palette.id], ['faces', 'corrupted']);
    }
    ok(seeds.size > 5, `${seeds.size} seeds`);
  });
}
