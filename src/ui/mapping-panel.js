import { $, el } from './dom.js';
import { SOURCES, SOURCE_LABELS } from '../audio/signal.js';

const STEP = 0.05;

/** Mapping tab: a grid of parameters by bands. Each cell is a small slider from -1 to 1. */
export function createMappingPanel({ scenes }) {
  let unsubscribe = () => {};
  const events = $('beat-events');

  function mount({ mods }) {
    unsubscribe();
    const cells = [];
    const head = el('tr', {}, el('td'), ...SOURCES.map((s) => el('th', { scope: 'col', textContent: SOURCE_LABELS[s] })));
    const rows = mods.targets.map(({ id, label }) => el('tr', {},
      el('th', { scope: 'row', textContent: label, title: label }),
      ...SOURCES.map((source, i) => {
        const input = el('input', { type: 'range', min: -1, max: 1, step: STEP, className: 'cell' });
        input.setAttribute('aria-label', `${SOURCE_LABELS[source]} to ${label}`);
        input.addEventListener('input', () => mods.set(id, source, input.valueAsNumber));
        input.addEventListener('dblclick', () => mods.set(id, source, 0));
        cells.push([input, id, i]);
        return el('td', {}, input);
      })));
    $('mapping').replaceChildren(el('thead', {}, head), el('tbody', {}, ...rows));
    const sync = () => {
      for (const [input, id, i] of cells) {
        const value = mods.amounts[id][i];
        input.value = value;
        input.title = value.toFixed(2);
        input.style.setProperty('--from', `${50 + Math.min(0, value) * 50}%`);
        input.style.setProperty('--to', `${50 + Math.max(0, value) * 50}%`);
      }
      events.value = mods.beatEvents;
      events.style.setProperty('--fill', `${mods.beatEvents * 100}%`);
    };
    sync();
    unsubscribe = mods.on('change', sync);
  }

  scenes.on('scene', mount);
  events.addEventListener('input', () => scenes.slot.mods.setBeatEvents(events.valueAsNumber));
  $('mapping-reset').addEventListener('click', () => scenes.slot.mods.reset());
  $('mapping-clear').addEventListener('click', () => scenes.slot.mods.clear());
}
