import { Renderer } from '../src/core/renderer.js';
import { SceneManager } from '../src/core/scene-manager.js';
import { createSignal } from '../src/audio/signal.js';
import { PaletteManager } from '../src/palette/palette-manager.js';
import { SCENES } from '../src/scenes/index.js';

export const results = [];

/** Runs one check, then yields so the page can repaint. */
export async function test(name, fn) {
  try {
    await fn();
    results.push(['PASS', name]);
  } catch (error) {
    results.push(['FAIL', `${name}: ${error.message}`]);
  }
  document.getElementById('out').textContent = `${results.length} done, now after: ${name}`;
  await new Promise((resolve) => setTimeout(resolve));
}

export const equal = (a, b, what = 'value') => {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${what}: ${JSON.stringify(a)} is not ${JSON.stringify(b)}`);
};
export const ok = (value, what) => {
  if (!value) throw new Error(what);
};

export function setup() {
  const renderer = new Renderer(document.createElement('canvas'));
  renderer.setMode('540');
  const palettes = new PaletteManager();
  const scenes = new SceneManager(SCENES, { renderer, palettes });
  scenes.options.set('transition', 'cut'); // tests look at scenes, not at the way between them
  return { renderer, palettes, scenes, signal: createSignal() };
}

/** @param {boolean} draw false simulates without rendering, for long runs */
export function run({ scenes, palettes, signal }, seconds, fps, draw = true) {
  const frame = { time: 0, dt: 1 / fps, wallDt: 1 / fps, index: 0, signal };
  for (let i = 0; i < seconds * fps; i++) {
    frame.time += frame.dt;
    palettes.update(frame.wallDt);
    scenes.update(frame);
    if (draw) scenes.render(frame);
  }
}

const SNAP_W = 480;
const SNAP_H = 270;
const TINY = 3;
const ALLOWED = SNAP_W * SNAP_H * 4 * 0.0005;

/** Half-size copy of the stage. */
export function snapshot({ canvas }) {
  const small = document.createElement('canvas');
  small.width = SNAP_W;
  small.height = SNAP_H;
  const ctx = small.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(canvas, 0, 0, SNAP_W, SNAP_H);
  return ctx.getImageData(0, 0, SNAP_W, SNAP_H).data;
}

/**
 * Same picture to the eye. Not bit by bit: a browser may draw the same canvas on the GPU one
 * time and on the CPU the next, and those round differently.
 */
export function alike(a, b) {
  if (Array.isArray(a)) return a.every((moment, i) => alike(moment, b[i]));
  let count = 0;
  for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > TINY && ++count > ALLOWED) return false;
  return true;
}

/** Index pairs of pictures that look the same. */
export function duplicates(pictures) {
  const pairs = [];
  pictures.forEach((a, i) => pictures.slice(0, i).forEach((b, j) => alike(a, b) && pairs.push([j, i])));
  return pairs;
}

export function report() {
  const failed = results.filter(([state]) => state === 'FAIL').length;
  document.getElementById('out').textContent = `${results.map((r) => r.join('  ')).join('\n')}\n\n${results.length - failed} passed, ${failed} failed`;
  document.title = failed ? `${failed} FAILED` : 'ALL PASSED';
}
