import { alike, duplicates, equal, ok, run, setup, snapshot, test } from './harness.js';
import { imageFile } from './faces.test.js';
import { GlitchPass } from '../src/render/glitch-pass.js';
import { PixelSorter } from '../src/render/pixel-sort.js';
import { Rng } from '../src/core/rng.js';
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
