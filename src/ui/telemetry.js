import { $ } from './dom.js';

const BARS = '▁▂▃▄▅▆▇█';
const GRAPH_BARS = 24;

const mean = (values, count) => values.reduce((a, b) => a + b, 0) / count;

/** Status strip. Updates four times a second and only while it is visible. */
export function startTelemetry({ engine, renderer }) {
  setInterval(() => {
    if (document.hidden || ['live', 'saver'].includes(document.body.dataset.mode)) return;
    const filled = Math.max(1, Math.min(engine.frame.index, engine.intervals.length));
    const interval = mean(engine.intervals, filled);
    $('t-fps').textContent = `${interval ? Math.round(1000 / interval) : 0} FPS`;
    $('t-work').textContent = `${mean(engine.work, filled).toFixed(1)} ms JS`;
    $('t-size').textContent = `${renderer.width}x${renderer.height}${renderer.mode === 'auto' ? ' auto' : ''}`;

    // Each bar is the worst of five frames; full height is 33 ms.
    const { intervals } = engine;
    const newest = engine.frame.index % intervals.length;
    let graph = '';
    for (let b = GRAPH_BARS - 1; b >= 0; b--) {
      let worst = 0;
      for (let k = 0; k < 5; k++) worst = Math.max(worst, intervals[(newest - b * 5 - k + intervals.length * 2) % intervals.length]);
      graph += BARS[Math.min(7, Math.floor((worst / 33.4) * 7.99))];
    }
    $('t-graph').textContent = graph;
  }, 250);
}
