import { alike, duplicates, equal, ok, run, setup, snapshot, test } from './harness.js';
import { imageFile } from './faces.test.js';
import { GlitchPass } from '../src/render/glitch-pass.js';
import { PixelSorter } from '../src/render/pixel-sort.js';
import { Rng } from '../src/core/rng.js';
import { WordList } from '../src/core/word-list.js';
import { corruptText } from '../src/scenes/glitch/composition.js';

const EFFECTS = ['warp', 'displace', 'tear', 'blocks', 'fragment', 'sort', 'rgb', 'aberration', 'noise', 'dust', 'typo', 'scan', 'flicker'];

/** Fresh scene with every effect at zero except those given. */
function picture(amounts, { image, prepare } = {}) {
  const env = setup();
  env.scenes.activate('glitch');
  const { params, media } = env.scenes.slot;
  for (const id of EFFECTS) params.set(id, amounts[id] ?? 0);
  params.update(100); // skip the easing
  if (image) {
    media.image = image.image;
    media.version = image.version;
    params.set('source', 'image');
  }
  prepare?.(env);
  env.scenes.setSeed(5);
  // Several moments, because events such as tears last only a few frames.
  const moments = [];
  for (let i = 0; i < 6; i++) {
    run(env, 0.2, 60);
    ok(env.scenes.instance, 'scene stopped');
    moments.push(snapshot(env.renderer));
  }
  return moments;
}

export async function glitchTests() {
  await test('glitch: WebGL2 pass compiles', () => ok(GlitchPass.get()?.available, 'not available in this browser'));
  const clean = picture({});
  const distinct = [clean];
  for (const id of EFFECTS) {
    await test(`glitch: "${id}" changes the picture and repeats for a seed`, () => {
      const result = picture({ [id]: 0.8 });
      distinct.push(result);
      ok(!alike(result, clean), 'no visible effect');
      ok(alike(picture({ [id]: 0.8 }), result), 'a second run looks different');
    });
  }
  await test('glitch: all effects differ and combine', () => {
    distinct.push(picture(Object.fromEntries(EFFECTS.map((id) => [id, 0.5]))));
    equal(duplicates(distinct), [], 'pairs that look the same');
  });
  await test('glitch: switching an effect off equals zero and keeps its value', () => {
    let stored;
    const off = picture({ rgb: 0.8 }, { prepare: ({ scenes }) => {
      scenes.slot.params.setBypass('rgb', true);
      scenes.slot.params.update(100);
      stored = scenes.slot.params.target.rgb;
    } });
    ok(alike(off, clean), 'the effect is still visible');
    equal(stored, 0.8);
  });
  await test('glitch: image mode uses the image, with effects on top', async () => {
    const { ImageSource } = await import('../src/core/image-source.js');
    const image = new ImageSource();
    await image.load(await imageFile('image/jpeg', 1600, 900));
    const plain = picture({}, { image });
    ok(!alike(plain, clean), 'the image is not visible');
    ok(!alike(picture({ sort: 0.8 }, { image }), plain), 'sorting does nothing to an image');
    ok(!alike(picture({ typo: 0.5 }, { image }), plain), 'type does nothing to an image');
  });
  await test('words: cleaned, not repeated, limited, and cued when added', () => {
    const list = new WordList();
    equal([list.add('   '), list.add('  DJ \n Megumi '), list.add('DJ Megumi'), list.items, list.cued], [false, true, true, ['DJ Megumi'], 'DJ Megumi']);
    list.add('x'.repeat(500));
    equal(list.items[1].length, 40);
    for (let i = 0; i < 100; i++) list.add(`w${i}`);
    equal([list.items.length, list.add('one more')], [60, false]);
    list.remove(list.cued);
    equal([list.items.length, list.cued], [59, null]);
    list.load({ junk: 1 });
    equal(list.items, []);
    list.load(['a', 5, null, 'a', 'b']);
    equal(list.items, ['a', 'b']);
  });
  await test('words: a new one shows at once, also while paused, then they take turns', () => {
    const env = setup();
    const { scenes } = env;
    scenes.activate('glitch');
    for (const id of EFFECTS) scenes.slot.params.set(id, 0);
    scenes.slot.params.set('hold', scenes.slot.params.byId.get('hold').min);
    run(env, 1, 60);
    const { picture: art } = scenes.instance;
    const big = () => art.words.at(-1);
    const paused = { time: 0, dt: 0, wallDt: 1 / 60, index: 0, signal: env.signal };
    const step = () => { scenes.update(paused); scenes.render(paused); };
    step();
    const before = snapshot(env.renderer);
    scenes.words.add('megumi');
    step();
    ok(!alike(before, snapshot(env.renderer)), 'nothing changed on screen');
    equal(big(), 'megumi');
    for (const word of ['夜', 'A VERY LONG LINE FOR THE LAST TRACK']) scenes.words.add(word);
    step();
    equal(big(), 'A VERY LONG LINE FOR THE LAST TRACK');
    const seen = new Set();
    for (let i = 0; i < 600 && seen.size < 3; i++) {
      run(env, 0.1, 30);
      seen.add(big());
    }
    equal(seen.size, 3, 'words that got a turn');
    scenes.words.cue('夜');
    step();
    equal(big(), '夜');
    scenes.words.remove('megumi');
    step();
    equal(big(), '夜', 'after removing another');
    scenes.setSeed(9);
    equal(scenes.instance.picture.words.at(-1), '夜', 'after a new seed');
    scenes.setSeed(1);
    scenes.slot.params.set('words', 'mine');
    step();
    const { picture: rebuilt } = scenes.instance;
    ok(rebuilt.words.every((word) => scenes.words.items.includes(word)), `built-in words remain: ${rebuilt.words}`);
    scenes.words.clear();
    step();
    ok(rebuilt.words.length >= 2 && !rebuilt.words.includes('夜'), 'did not go back to the built-in words');
    ok(scenes.instance, 'scene stopped');
  });
  await test('words: shown over an image too, and long ones stay inside the frame', async () => {
    const { ImageSource } = await import('../src/core/image-source.js');
    const image = new ImageSource();
    await image.load(await imageFile('image/jpeg', 1600, 900));
    const plain = picture({}, { image });
    const worded = picture({}, { image, prepare: ({ scenes }) => scenes.words.add('MEGUMI') });
    ok(!alike(plain, worded), 'the word is not visible');
    const env = setup();
    env.scenes.activate('glitch');
    for (const word of ['a', 'MEGUMI', 'x'.repeat(40)]) {
      env.scenes.words.add(word);
      for (let seed = 0; seed < 30; seed++) {
        env.scenes.setSeed(seed);
        env.scenes.words.cue(word);
        run(env, 1 / 30, 30);
        const { x, y, w, h } = env.scenes.instance.picture.type.at(-1);
        ok(x >= 0 && y >= 0 && x + w <= 1920 && y + h <= 1080, `${word} leaves the frame: ${[x, y, w, h]}`);
      }
    }
  });
  await test('glitch: the 2D fallback draws when WebGL is missing', () => {
    const result = picture({ displace: 0.8, scan: 0.5 }, { prepare: ({ scenes }) => {
      const { create } = scenes.slot.def;
      scenes.slot.def = { ...scenes.slot.def, create: (env) => Object.assign(create(env), { pass: null }) };
    } });
    ok(!alike(result, clean) && !alike(result, picture({ displace: 0.8, scan: 0.5 })), 'fallback was not used');
  });
  await test('glitch: recovers from a lost WebGL context', async () => {
    const pass = GlitchPass.get();
    const before = picture({ rgb: 0.6 });
    const control = pass.gl.getExtension('WEBGL_lose_context');
    control.loseContext();
    await new Promise((resolve) => setTimeout(resolve, 100));
    ok(!pass.available, 'context was not lost');
    picture({ rgb: 0.6 });
    control.restoreContext();
    await new Promise((resolve) => setTimeout(resolve, 300));
    ok(pass.available, 'context did not come back');
    ok(alike(picture({ rgb: 0.6 }), before), 'the picture changed');
  });
  await test('pixel sort: runs are ordered by brightness, the rest is transparent', () => {
    const sorter = new PixelSorter(new Rng(3));
    const { ctx, canvas: { width, height } } = sorter;
    const data = ctx.createImageData(width, height);
    const rng = new Rng(4);
    for (let i = 0; i < data.data.length; i += 4) data.data.set([rng.int(0, 255), rng.int(0, 255), rng.int(0, 255), 255], i);
    ctx.putImageData(data, 0, 0);
    sorter.capture();
    sorter.sort(0.5, 'x');
    const { data: d } = sorter.output;
    let runs = 0;
    let falls = 0;
    let opaque = 0;
    for (let i = 4; i < d.length; i += 4) {
      if (d[i + 3] && d[i - 1]) {
        const luma = (k) => (d[k] * 54 + d[k + 1] * 183 + d[k + 2] * 19) >> 8;
        runs++;
        if (luma(i) < luma(i - 4)) falls++;
      }
      if (d[i + 3]) opaque++;
    }
    ok(runs > 1000 && falls < runs * 0.02, `${falls} of ${runs} neighbours are out of order`);
    ok(opaque < width * height, 'everything was sorted');
  });
  await test('type corruption: zero leaves text alone, more changes it', () => {
    equal(corruptText('SENPAI', 0, new Rng(1)), 'SENPAI');
    ok(corruptText('SENPAI//VISUALS', 0.8, new Rng(1)) !== 'SENPAI//VISUALS', 'unchanged');
  });
}
