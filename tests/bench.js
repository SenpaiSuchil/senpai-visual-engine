import { run, setup } from './harness.js';
import { SCENES } from '../src/scenes/index.js';

const FRAMES = 120;

/**
 * Cost of a 1080p frame including GPU work. Reading one pixel back makes the browser finish
 * drawing, so the result does not depend on vsync or on a throttled window.
 */
function cost(id, prepare) {
  const env = setup();
  env.renderer.setMode('1080');
  env.scenes.activate(id);
  prepare?.(env);
  run(env, 1, 60);
  const times = [];
  for (let i = 0; i < FRAMES; i++) {
    const started = performance.now();
    run(env, 1 / 60, 60);
    env.renderer.ctx.getImageData(0, 0, 1, 1);
    times.push(performance.now() - started);
  }
  times.sort((a, b) => a - b);
  return `${(times.reduce((a, b) => a + b) / FRAMES).toFixed(1).padStart(6)} ms mean ${times[Math.floor(FRAMES * 0.95)].toFixed(1).padStart(6)} ms p95`;
}

const allUp = ({ scenes }) => {
  for (const def of scenes.slot.def.schema) if (def.type === 'range' && Array.isArray(def.random)) scenes.slot.params.set(def.id, def.random[1]);
};

cost(SCENES[0].id); // warm up the JIT and the GPU process
const lines = ['Frame cost at 1920x1080. The 60 FPS budget is 16.7 ms.', ''];
for (const { id } of SCENES) {
  lines.push(`${id.padEnd(10)} default  ${cost(id)}`, `${''.padEnd(10)} busy     ${cost(id, allUp)}`);
  document.getElementById('out').textContent = lines.join('\n');
  await new Promise((resolve) => setTimeout(resolve));
}
document.title = 'BENCHMARK DONE';
