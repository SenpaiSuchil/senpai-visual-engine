import { alike, equal, ok, run, setup, snapshot, test } from './harness.js';
import { Rng, formatSeed, parseSeed } from '../src/core/rng.js';
import { ParamStore } from '../src/core/params.js';
import { Renderer, RESOLUTIONS } from '../src/core/renderer.js';
import { PaletteManager } from '../src/palette/palette-manager.js';
import { PALETTES } from '../src/palette/palettes.js';
import { SCENES } from '../src/scenes/index.js';

export async function coreTests() {
await test('rng repeats for a seed and differs between seeds', () => {
  const draw = (seed) => { const r = new Rng(seed); return [r.next(), r.next(), r.int(0, 99)]; };
  equal(draw(5), draw(5));
  ok(draw(5)[0] !== draw(6)[0], 'seeds 5 and 6 gave the same value');
});
await test('seed text round-trips, words hash, blank is rejected', () => {
  equal(parseSeed(formatSeed(0xdeadbeef)), 0xdeadbeef);
  equal(parseSeed('0x1F'), 31);
  ok(parseSeed('senpai') > 0, 'word was not hashed');
  equal(parseSeed('  '), null);
});
await test('params clamp, snap and refuse bad values', () => {
  const store = new ParamStore([
    { id: 'a', type: 'range', min: 0, max: 1, step: 0.1, default: 0.5 },
    { id: 'c', type: 'choice', default: 'x', options: [{ value: 'x' }, { value: 'y' }] },
  ]);
  store.set('a', 9); equal(store.target.a, 1);
  store.set('a', 0.33); equal(store.target.a, 0.3);
  equal(store.set('a', 'junk'), false); equal(store.target.a, 0.3);
  equal(store.set('c', 'z'), false); equal(store.target.c, 'x');
});
await test('params ease toward their target', () => {
  const store = new ParamStore([{ id: 'a', type: 'range', min: 0, max: 1, step: 0.01, default: 0 }]);
  store.set('a', 1);
  store.update(1 / 60);
  ok(store.live.a > 0 && store.live.a < 1, `live is ${store.live.a}`);
  for (let i = 0; i < 200; i++) store.update(1 / 60);
  equal(store.live.a, 1);
});
await test('palette fade ends exactly on the target', () => {
  const p = new PaletteManager();
  p.select('industrial');
  for (let i = 0; i < 100; i++) p.update(1 / 60);
  equal(p.current.bg, [15, 14, 13]);
});
await test('auto resolution steps down when slow and that helps', () => {
  const r = new Renderer(document.createElement('canvas'));
  for (let i = 0; i < 400; i++) r.monitor(r.level === 0 ? 40 : 16, 1 / 30);
  equal(r.level, 1);
});
await test('auto resolution reverts when stepping down does not help', () => {
  const r = new Renderer(document.createElement('canvas'));
  for (let i = 0; i < 1000; i++) r.monitor(33.3, 1 / 30);
  equal(r.level, 0);
  r.retryAuto();
  for (let i = 0; i < 400; i++) r.monitor(r.level === 0 ? 40 : 16, 1 / 30);
  equal(r.level, 1, 'level after a retry');
});
await test('a failing scene is contained and reported once', () => {
  const env = setup();
  let errors = 0;
  env.scenes.on('error', () => errors++);
  env.scenes.activate('glitch');
  env.scenes.instance.render = () => { throw new Error('expected by this test'); };
  run(env, 0.2, 60);
  equal(errors, 1);
  env.scenes.activate('terminal');
  ok(env.scenes.instance, 'next scene did not start');
});

for (const { id } of SCENES) {
  await test(`${id}: same seed gives the same picture`, () => {
    const picture = (seed) => {
      const env = setup();
      env.scenes.activate(id);
      env.scenes.randomize(seed);
      run(env, 2, 60);
      ok(env.scenes.instance, 'scene stopped');
      return snapshot(env.renderer);
    };
    ok(alike(picture(1234), picture(1234)), 'the pictures differ');
    ok(!alike(picture(1234), picture(99)), 'two seeds gave the same picture');
  });
  await test(`${id}: survives 40 random seeds, every palette and resolution`, () => {
    const env = setup();
    env.scenes.activate(id);
    for (let seed = 1; seed <= 40; seed++) {
      env.scenes.randomize(seed);
      env.scenes.setPalette(PALETTES[seed % PALETTES.length].id);
      if (seed % 10 === 0) env.renderer.setMode(RESOLUTIONS[(seed / 10) % RESOLUTIONS.length].id);
      run(env, 0.1, 60);
      ok(env.scenes.instance, `stopped at seed ${seed}`);
    }
  });
  await test(`${id}: survives every parameter at both extremes`, () => {
    const env = setup();
    env.scenes.activate(id);
    for (const def of env.scenes.slot.def.schema) {
      for (const value of def.type === 'range' ? [def.min, def.max] : def.type === 'toggle' ? [false, true] : def.options.map((o) => o.value)) {
        env.scenes.slot.params.set(def.id, value);
        run(env, 0.5, 30);
        ok(env.scenes.instance, `stopped at ${def.id} = ${value}`);
      }
    }
  });
}
}
