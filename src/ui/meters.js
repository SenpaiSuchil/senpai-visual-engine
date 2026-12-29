import { el } from './dom.js';
import { SOURCES, SOURCE_LABELS } from '../audio/signal.js';

/** Level bars for the bands and the kick. update() is cheap enough to call every frame. */
export function createMeters(container) {
  const bars = SOURCES.map((source) => {
    const fill = el('i');
    container.append(el('span', { className: 'meter' }, el('span', { className: 'slot' }, fill), SOURCE_LABELS[source]));
    return [source, fill];
  });
  return (signal) => {
    for (const [source, fill] of bars) fill.style.transform = `scaleY(${signal[source].toFixed(3)})`;
  };
}
