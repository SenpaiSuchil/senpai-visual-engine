import { alike, duplicates, equal, ok, run, setup, snapshot, test } from './harness.js';
import { ImageBank } from '../src/core/image-bank.js';
import { ImageSource } from '../src/core/image-source.js';
import { CHARACTER_IDS } from '../src/scenes/faces/portrait/characters.js';
import { EXPRESSION_IDS } from '../src/scenes/faces/portrait/expressions.js';
import { Rng } from '../src/core/rng.js';

/** A gradient with a red square, encoded as a real file. */
export async function imageFile(type = 'image/png', width = 320, height = 200) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const fill = ctx.createLinearGradient(0, 0, width, 0);
  fill.addColorStop(0, '#000');
  fill.addColorStop(1, '#fff');
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#f00';
  ctx.fillRect(width * 0.4, height * 0.3, width * 0.2, height * 0.4);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, type));
  return new File([blob], `test.${type.split('/')[1]}`, { type });
}

const rejects = async (promise) => {
  try {
    await promise;
  } catch (error) {
    return error.message;
  }
  throw new Error('was accepted');
};

export async function facesTests() {
  await test('image source: loads PNG and JPEG and limits their size', async () => {
    const source = new ImageSource();
    await source.load(await imageFile('image/png'));
    await source.load(await imageFile('image/jpeg', 2400, 1200));
    equal([source.image.width, source.image.height, source.version], [1920, 960, 2]);
  });
  await test('image source: refuses other types and damaged files, keeps the old image', async () => {
    const source = new ImageSource();
    await source.load(await imageFile());
    ok((await rejects(source.load(new File(['x'], 'a.gif', { type: 'image/gif' })))).includes('not a PNG or JPEG'), 'wrong message');
    ok((await rejects(source.load(new File(['x'], 'a.png', { type: 'image/png' })))).includes('could not be decoded'), 'wrong message');
    equal([source.name, source.version], ['test.png', 1]);
  });
  await test('faces: every character with every expression draws something different', () => {
    const env = setup();
    env.scenes.activate('faces');
    env.scenes.setSeed(1);
    const { params } = env.scenes.slot;
    for (const id of ['flicker', 'corrupt', 'motion', 'warp']) params.set(id, 0);
    const seen = [];
    for (const character of [...CHARACTER_IDS, 'seed']) {
      params.set('character', character);
      for (const expression of EXPRESSION_IDS) {
        params.set('expression', expression);
        run(env, 1, 30);
        ok(env.scenes.instance, `stopped at ${character}/${expression}`);
        seen.push(snapshot(env.renderer));
      }
    }
    equal(seen.length, (CHARACTER_IDS.length + 1) * EXPRESSION_IDS.length);
    equal(duplicates(seen), [], 'pairs that look the same');
  });
  await test('faces: image mode converts, and every tone control changes the result', async () => {
    const env = setup();
    env.scenes.activate('faces');
    env.scenes.setSeed(1);
    const { params, media } = env.scenes.slot;
    await media.add([await imageFile()]);
    for (const id of ['flicker', 'corrupt', 'motion', 'warp']) params.set(id, 0);
    params.set('source', 'image');
    const picture = () => {
      run(env, 2, 30);
      ok(env.scenes.instance, 'scene stopped');
      return snapshot(env.renderer);
    };
    const base = picture();
    const changes = { brightness: 0.3, contrast: 2, gamma: 2, invert: true, cell: 20, detail: 30, charset: 'kana', color: 'source', zoom: 2, x: 0.4, y: 0.3, variety: 1, edges: 0, ink: 0.5 };
    for (const [id, value] of Object.entries(changes)) {
      const before = params.target[id];
      params.set(id, value);
      ok(!alike(picture(), base), `${id} had no effect`);
      params.set(id, before);
      ok(alike(picture(), base), `${id} did not return to the original`);
    }
  });
  const bankOf = async (bank, count) => {
    const file = await imageFile();
    await bank.add(Array.from({ length: count }, (_, i) => new File([file], `${i}.png`, { type: 'image/png' })));
  };
  await test('image bank: goes round in order, and keeps its place when images are removed', async () => {
    const bank = new ImageBank();
    bank.advance();
    await bankOf(bank, 4);
    const names = [];
    for (let i = 0; i < 5; i++) {
      names.push(bank.current.name[0]);
      bank.advance();
    }
    equal(names.join(''), '01230');
    equal(bank.current.name, '1.png');
    bank.remove(bank.items[0]);
    equal(bank.current.name, '1.png');
    bank.remove(bank.current);
    equal(bank.current.name, '2.png');
    bank.advance();
    bank.remove(bank.current);
    equal([bank.current.name, bank.items.length], ['2.png', 1]);
    bank.remove(bank.current);
    equal([bank.current, bank.image], [null, null]);
  });
  await test('image bank: shuffle shows every image before repeating, never twice in a row', async () => {
    const bank = new ImageBank();
    await bankOf(bank, 6);
    const rng = new Rng(3);
    let last = bank.current;
    for (let round = 0; round < 20; round++) {
      const seen = new Set([last]);
      for (let i = 0; i < 5; i++) {
        bank.advance(rng);
        ok(bank.current !== last, 'same image twice');
        seen.add((last = bank.current));
      }
      if (round === 0) equal(seen.size, 6);
    }
  });
  await test('image bank: bad files are reported and the rest is added, up to the limit', async () => {
    const bank = new ImageBank();
    const good = await imageFile('image/jpeg', 2400, 1200);
    const problems = await bank.add([good, new File(['x'], 'a.gif', { type: 'image/gif' }), new File(['x'], 'b.png', { type: 'image/png' }), good]);
    equal([bank.items.length, problems.length, bank.image.width], [2, 2, 900]);
    await bankOf(bank, 99);
    equal(bank.items.length, 100);
  });
  await test('faces: images rotate by timer or kick, and stop when switched off', async () => {
    const env = setup();
    env.scenes.activate('faces');
    const { params, media } = env.scenes.slot;
    await bankOf(media, 3);
    const shown = () => Number(media.current.name[0]);
    params.set('every', 2);
    run(env, 5, 30, false);
    equal(shown(), 0, 'portrait mode must not rotate');
    params.set('source', 'image');
    env.scenes.setSeed(1);
    run(env, 1.5, 30, false);
    equal(shown(), 0);
    run(env, 1, 30, false);
    equal(shown(), 1);
    run(env, 4, 30, false);
    equal(shown(), 0, 'after the last one');
    params.set('rotate', 'off');
    run(env, 10, 30, false);
    equal(shown(), 0);
    params.set('rotate', 'kick');
    params.set('kicks', 3);
    env.scenes.setSeed(1);
    for (let i = 1; i <= 6; i++) {
      env.signal.beat = 1;
      run(env, 1 / 30, 30, false);
      env.signal.beat = 0;
      run(env, 0.4, 30, false);
      equal(shown(), Math.floor(i / 3), `after kick ${i}`);
    }
  });
  await test('faces: push and fade mix both images; cut and a paused change are immediate', async () => {
    const middles = [];
    for (const swap of ['cut', 'push', 'fade']) {
      const env = setup();
      env.scenes.activate('faces');
      env.scenes.setSeed(1);
      const { params, media } = env.scenes.slot;
      await media.add([await imageFile('image/png', 320, 200), await imageFile('image/png', 200, 300)]);
      for (const id of ['flicker', 'corrupt', 'warp']) params.set(id, 0);
      params.set('rotate', 'off');
      params.set('source', 'image');
      params.set('swap', swap);
      run(env, 2, 30);
      media.advance();
      run(env, 0.35, 30);
      const middle = snapshot(env.renderer);
      middles.push(middle);
      run(env, 1, 30);
      equal(alike(middle, snapshot(env.renderer)), swap === 'cut', `${swap} was already finished`);
      const before = snapshot(env.renderer);
      media.advance();
      const frame = { time: 0, dt: 0, wallDt: 1 / 30, index: 0, signal: env.signal };
      env.scenes.update(frame);
      env.scenes.render(frame);
      ok(!alike(before, snapshot(env.renderer)), `${swap}: choosing an image while paused did nothing`);
    }
    equal(duplicates(middles), []);
  });
  await test('faces: image mode without an image falls back to the portrait', () => {
    const env = setup();
    env.scenes.activate('faces');
    env.scenes.slot.params.set('source', 'image');
    env.scenes.slot.params.set('color', 'source');
    run(env, 0.5, 30);
    ok(env.scenes.instance, 'scene stopped');
  });
}
