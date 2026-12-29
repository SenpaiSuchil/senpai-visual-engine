import { alike, duplicates, equal, ok, run, setup, snapshot, test } from './harness.js';
import { AudioEngine } from '../src/audio/audio-engine.js';
import { SOURCES } from '../src/audio/signal.js';
import { rgbToLab, labToRgb } from '../src/palette/color.js';
import { createVariation } from '../src/palette/palette-manager.js';
import { PALETTES } from '../src/palette/palettes.js';
import { FACTORY } from '../src/presets/factory.js';
import { applyPreset, capturePreset, parsePreset } from '../src/presets/format.js';
import { PresetStore } from '../src/presets/preset-store.js';
import { restoreSession, watchSession } from '../src/presets/session.js';
import { TRANSITION_IDS } from '../src/render/transitions.js';
import { Rng } from '../src/core/rng.js';
import { SCENES } from '../src/scenes/index.js';

const IDS = SCENES.map((s) => s.id);

class FakeStorage {
  data = new Map();
  full = false;
  getItem(key) { return this.data.get(key) ?? null; }
  setItem(key, value) {
    if (this.full) throw new DOMException('full', 'QuotaExceededError');
    this.data.set(key, value);
  }
}
const newApp = () => ({ ...setup(), audio: new AudioEngine() });
const message = (fn) => {
  try {
    fn();
  } catch (error) {
    return error.message;
  }
  throw new Error('nothing was thrown');
};

export async function systemTests() {
  await test('colour: OKLab round-trips', () => {
    for (const rgb of [[0, 0, 0], [255, 255, 255], [240, 166, 58], [6, 10, 16]]) {
      labToRgb(...rgbToLab(rgb), [0, 0, 0]).forEach((v, i) => ok(Math.abs(v - rgb[i]) < 0.5, `${rgb} became ${v}`));
    }
  });
  await test('palettes: variations keep contrast and the alert colour, and differ from each other', () => {
    const { palettes } = setup();
    for (const { id } of PALETTES) {
      palettes.select(id, { instant: true });
      const alertColor = [...palettes.current.alert];
      const original = [...palettes.current.accent];
      for (let seed = 1; seed <= 20; seed++) {
        palettes.select(id, { instant: true, variation: createVariation(new Rng(seed)) });
        const { bg, bright, alert, accent } = palettes.current;
        ok(rgbToLab(bright)[0] - rgbToLab(bg)[0] > 0.6, `${id} seed ${seed} lost contrast`);
        equal(alert, alertColor);
        ok(accent.some((v, i) => Math.abs(v - original[i]) > 1), 'accent did not move');
      }
    }
  });
  await test('palettes: a fade moves in small steps', () => {
    const { palettes } = setup();
    palettes.select('phosphor', { instant: true });
    palettes.select('corrupted');
    let previous = [...palettes.current.accent];
    for (let i = 0; i < 60; i++) {
      palettes.update(1 / 60);
      palettes.current.accent.forEach((v, c) => ok(Math.abs(v - previous[c]) < 16, `jump of ${Math.abs(v - previous[c]).toFixed(0)}`));
      previous = [...palettes.current.accent];
    }
  });

  await test('transitions: each type starts on the old picture, mixes, and ends on the new one', () => {
    const middles = [];
    for (const type of TRANSITION_IDS) {
      const env = setup();
      const { scenes, renderer } = env;
      scenes.activate('faces');
      run(env, 1, 30);
      const before = snapshot(renderer);
      scenes.options.set('transition', type);
      scenes.options.set('seconds', 1);
      scenes.activate('glitch');
      run(env, 1 / 120, 120);
      const share = (a, b) => a.reduce((n, v, i) => n + (Math.abs(v - b[i]) > 12 ? 1 : 0), 0) / a.length;
      ok(share(snapshot(renderer), before) < 0.12, `${type} jumps at the start`);
      run(env, 0.5, 60);
      middles.push(snapshot(renderer));
      run(env, 0.6, 60);
      ok(scenes.transition.progress >= 1, `${type} did not finish`);
      ok(env.scenes.instance, 'scene stopped');
    }
    equal(duplicates(middles), [], 'types that look the same');
  });
  await test('transitions: rapid switching and resizing in the middle are safe', () => {
    const env = setup();
    env.scenes.activate('terminal');
    env.scenes.options.set('transition', 'random');
    for (let i = 0; i < 30; i++) {
      env.scenes.next();
      if (i % 7 === 0) env.renderer.setMode(i % 2 ? '720' : '540');
      run(env, 0.1, 30);
      ok(env.scenes.instance, `stopped at switch ${i}`);
    }
  });

  await test('randomize: amount 0 gives the defaults, and the scopes are respected', () => {
    const { scenes } = setup();
    for (const id of IDS) {
      scenes.activate(id);
      const { params, mods, def } = scenes.slot;
      const defaults = Object.fromEntries(def.schema.map((d) => [d.id, d.default]));
      const map = JSON.stringify(mods.save());
      scenes.options.set('amount', 0);
      scenes.randomize(5);
      equal(params.target, defaults, id);
      scenes.options.set('amount', 1);
      scenes.options.set('params', false);
      scenes.options.set('colors', false);
      scenes.randomize(5);
      equal(params.target, defaults, `${id} with parameters locked`);
      equal(JSON.stringify(mods.save()), map, 'mapping was not asked for');
      scenes.options.set('mapping', true);
      scenes.randomize(5);
      ok(JSON.stringify(mods.save()) !== map, 'mapping did not change');
      scenes.options.reset();
      scenes.options.set('transition', 'cut');
    }
  });
  await test('randomize: stays inside the art-directed ranges and keeps the palette', () => {
    const { scenes } = setup();
    for (const id of IDS) {
      scenes.activate(id);
      for (let seed = 0; seed < 100; seed++) {
        scenes.randomize(seed);
        equal(scenes.slot.palette.id, scenes.slot.def.defaultPalette);
        for (const def of scenes.slot.def.schema) {
          const v = scenes.slot.params.target[def.id];
          if (def.type === 'range' && Array.isArray(def.random)) ok(v >= def.random[0] - def.step && v <= def.random[1] + def.step, `${id}.${def.id} = ${v}`);
          if (def.random === false) equal(v, def.default, `${id}.${def.id}`);
        }
      }
    }
  });

  for (const id of IDS) {
    await test(`presets: ${id} survives export and import, picture included`, () => {
      const a = newApp();
      a.scenes.activate(id);
      a.scenes.randomize(42);
      const { params, mods } = a.scenes.slot;
      const first = mods.targets[0].id;
      mods.set(first, 'high', -0.35);
      mods.setBeatEvents(0.4);
      if (id === 'glitch') params.setBypass('noise', true);
      a.audio.settings.set('gain_mid', 2.2);
      a.audio.settings.set('lo_sub', 33);
      const text = JSON.stringify(capturePreset('  My   preset ', a));

      const b = newApp();
      b.scenes.activate(IDS[(IDS.indexOf(id) + 1) % IDS.length]);
      const preset = parsePreset(text, IDS);
      equal(preset.name, 'My preset');
      applyPreset(preset, b);
      equal(b.scenes.capture(), a.scenes.capture());
      equal(b.audio.settings.target, a.audio.settings.target);
      a.scenes.setSeed(a.scenes.slot.seed); // both start from time zero
      for (const app of [a, b]) {
        app.scenes.slot.params.update(100);
        run(app, 2, 30);
      }
      a.scenes.setSeed(42);
      b.scenes.setSeed(42);
      run(a, 1.5, 30);
      run(b, 1.5, 30);
      ok(alike(snapshot(a.renderer), snapshot(b.renderer)), 'the pictures differ');
    });
  }
  await test('presets: bad files are refused with a reason', () => {
    const cases = {
      'not json': 'not valid JSON', '[]': 'not a SENPAI', 'null': 'not a SENPAI', '{"format":"other"}': 'not a SENPAI',
      '{"format":"senpai-visuals/preset","version":99,"scene":{"module":"faces"}}': 'newer version',
      '{"format":"senpai-visuals/preset","version":1,"scene":{"module":"tetris"}}': 'tetris',
    };
    for (const [text, wanted] of Object.entries(cases)) ok(message(() => parsePreset(text, IDS)).includes(wanted), text);
  });
  await test('presets: junk values inside a valid file fall back to defaults', () => {
    const app = newApp();
    app.scenes.activate('terminal');
    applyPreset(parsePreset(JSON.stringify({
      format: 'senpai-visuals/preset', version: 1, name: '<img src=x>',
      scene: { module: 'glitch', seed: {}, params: { rgb: 'NaN', density: 1e9, axis: 'q', ghost: 1, constructor: 1 }, off: 'all', palette: { id: 'nope', variation: 7 }, mapping: { amounts: { rgb: 'x' } } },
      audio: { gain_mid: null, attack: -5, nothing: 1 },
    }), IDS), app);
    run(app, 0.5, 30);
    ok(app.scenes.instance, 'scene stopped');
    const { target } = app.scenes.slot.params;
    equal([target.density, target.axis, app.scenes.slot.palette.id], [1, 'x', 'corrupted']);
    equal([app.audio.settings.target.gain_mid, app.audio.settings.target.attack], [1, 1]);
  });
  await test('presets: every factory preset loads and looks different', () => {
    const shots = FACTORY.map((preset) => {
      const app = newApp();
      app.scenes.activate('terminal');
      applyPreset(preset, app);
      const { target } = app.scenes.slot.params;
      for (const [id, value] of Object.entries(preset.scene.params)) equal(target[id], value, `${preset.name}.${id}`);
      run(app, 2, 30);
      ok(app.scenes.instance, `${preset.name} stopped`);
      return snapshot(app.renderer);
    });
    equal(duplicates(shots), []);
  });
  await test('preset store: saves, replaces, numbers, removes and survives reloading', () => {
    const storage = new FakeStorage();
    const store = new PresetStore(storage);
    const preset = (name, seed) => ({ name, scene: { module: 'faces', seed } });
    store.save(preset('b', '1'));
    store.save(preset('a', '1'));
    store.save(preset('a', '2'));
    equal(store.add(preset('a', '3')), 'a 2');
    equal(new PresetStore(storage).list.map((p) => p.name + p.scene.seed), ['a2', 'a 23', 'b1']);
    store.remove('a');
    equal(new PresetStore(storage).list.length, 2);
    storage.full = true;
    ok(message(() => store.save(preset('c', '1'))).includes('refused'), 'wrong message');
    equal(store.list.length, 2, 'the list changed although nothing was stored');
  });
  await test('preset store: damaged data is set aside, not lost', () => {
    const storage = new FakeStorage();
    storage.setItem('senpai-visuals.presets', '{broken');
    equal(new PresetStore(storage).list, []);
    equal(storage.getItem('senpai-visuals.presets.damaged'), '{broken');
  });
  await test('session: all modules, audio and options come back; a broken one is ignored', async () => {
    const storage = new FakeStorage();
    const a = newApp();
    a.scenes.activate('faces');
    watchSession(a, storage);
    a.scenes.randomize(9);
    a.scenes.activate('glitch');
    a.scenes.slot.mods.set('rgb', SOURCES[4], 0.5);
    a.audio.settings.set('release', 700);
    a.renderer.setMode('720');
    a.scenes.options.set('seconds', 2);
    a.scenes.setStageName('megumi');
    a.scenes.words.add('DJ MEGUMI');
    await new Promise((resolve) => setTimeout(resolve, 950));
    const b = newApp();
    ok(restoreSession(b, storage), 'nothing was restored');
    equal(b.scenes.slots.map((s) => b.scenes.capture(s)), a.scenes.slots.map((s) => a.scenes.capture(s)));
    equal([b.scenes.slot.def.id, b.audio.settings.target.release, b.renderer.mode, b.scenes.options.target.seconds], ['glitch', 700, '720', 2]);
    equal([b.scenes.stageName.text, b.scenes.words.items], ['megumi', ['DJ MEGUMI']]);
    storage.setItem('senpai-visuals.session', '{"scenes":[{"module":"gone"}]}');
    equal(restoreSession(newApp(), storage), false);
  });
}
