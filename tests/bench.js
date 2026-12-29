import { run, setup } from './harness.js';
import { SOURCES } from '../src/audio/signal.js';
import { SCENES } from '../src/scenes/index.js';

const FRAMES = 240;
const nextFrame = () => new Promise(requestAnimationFrame);

/**
 * Real time between frames at 1080p, with a signal that moves like music. Timing the drawing calls
 * alone, or forcing the browser to finish with a pixel readback, gives very different and wrong
 * results. The page must be visible.
 */
async function pace(id, prepare) {
  const env = setup();
  env.renderer.setMode('1080');
  env.renderer.canvas.style.width = '640px';
  document.body.append(env.renderer.canvas);
  env.scenes.activate(id);
  prepare?.(env);
  const times = [];
  let last = 0;
  for (let i = -30; i < FRAMES; i++) {
    const now = await nextFrame();
    if (i >= 0) times.push(now - last);
    last = now;
    const beat = (now / 435) % 1;
    for (const band of [...SOURCES, 'level']) env.signal[band] = (1 - beat) ** 2;
    run(env, 1 / 60, 60);
  }
  env.renderer.canvas.remove();
  times.sort((a, b) => a - b);
  const mean = times.reduce((a, b) => a + b) / FRAMES;
  const late = times.filter((t) => t > Math.max(17.5, times[FRAMES >> 1] * 1.5)).length;
  return `${(1000 / mean).toFixed(0).padStart(4)} FPS ${times[Math.floor(FRAMES * 0.95)].toFixed(1).padStart(6)} ms p95 ${String(late).padStart(4)} late`;
}

const allUp = ({ scenes }) => {
  for (const def of scenes.slot.def.schema) if (def.type === 'range' && Array.isArray(def.random)) scenes.slot.params.set(def.id, def.random[1]);
};

const lines = [`Time between frames at 1920x1080, ${FRAMES} frames each. The best possible is the refresh rate of the screen.`, ''];
for (const { id } of SCENES) {
  for (const [name, prepare] of [['default', null], ['busy', allUp]]) {
    lines.push(`${id.padEnd(10)}${name.padEnd(9)}${await pace(id, prepare)}`);
    document.getElementById('out').textContent = lines.join('\n');
  }
}
document.title = 'BENCHMARK DONE';
