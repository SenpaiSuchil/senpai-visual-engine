import { $, el } from './dom.js';
import { mountParams, optionRow } from './controls.js';
import { PALETTES } from '../palette/palettes.js';
import { RESOLUTIONS } from '../core/renderer.js';
import { formatSeed, parseSeed } from '../core/rng.js';

const NOTICE_MS = 5000;

export function createNotifier() {
  let timer = 0;
  return (text) => {
    $('notice').textContent = text;
    clearTimeout(timer);
    timer = setTimeout(() => ($('notice').textContent = ''), NOTICE_MS);
  };
}

/** Binds the dashboard to the engine. The engine never calls into this file. */
export function createStudio({ engine, scenes, palettes, renderer, notify }) {
  const modules = new Map(scenes.slots.map(({ def }, i) => {
    const button = el('button', { type: 'button' },
      el('span', { textContent: i + 1 }),
      el('span', {},
        el('span', { className: 'name', textContent: def.title }),
        el('span', { className: 'code', textContent: `${def.code}${def.stage ? `  ${def.stage}` : ''}` })),
      el('span', { className: 'jp', textContent: def.jp }));
    button.addEventListener('click', () => scenes.activate(def.id));
    return [def.id, button];
  }));
  $('modules').replaceChildren(...modules.values());

  const swatches = new Map(PALETTES.map((p) => {
    const chips = el('span', { className: 'chips' });
    for (const role of ['bg', 'dim', 'base', 'bright', 'accent', 'alert']) {
      const chip = el('i');
      chip.style.background = p[role];
      chips.append(chip);
    }
    const button = el('button', { type: 'button' }, chips, p.name);
    button.addEventListener('click', () => scenes.setPalette(p.id));
    return [p.id, button];
  }));
  $('palettes').replaceChildren(...swatches.values());

  const resolution = optionRow('Internal resolution',
    [{ value: 'auto', label: 'AUTO' }, ...RESOLUTIONS.map((r) => ({ value: r.id, label: r.id }))],
    (mode) => renderer.setMode(mode));
  renderer.on('mode', resolution.sync);
  $('resolution').replaceChildren(resolution.node);
  resolution.sync(renderer.mode);

  const press = (buttons, id) => buttons.forEach((b, key) => b.setAttribute('aria-pressed', key === id));
  const showSeed = (seed) => ($('seed').value = formatSeed(seed));

  let unmountParams = () => {};
  scenes.on('scene', (slot) => {
    unmountParams();
    unmountParams = mountParams($('params'), slot.params);
    press(modules, slot.def.id);
    showSeed(slot.seed);
  });
  scenes.on('seed', showSeed);
  scenes.on('error', ({ id, error }) => notify(`Module "${id}" stopped: ${error.message}. Load a seed or switch module to restart it.`));

  palettes.on('select', ({ id, varied, accent, bg }) => {
    press(swatches, id);
    $('palette-original').disabled = !varied;
    document.documentElement.style.setProperty('--accent', accent);
    document.documentElement.style.setProperty('--accent-ink', bg);
  });

  engine.on('pause', (paused) => {
    $('pause').textContent = paused ? 'Resume' : 'Pause';
    $('pause').setAttribute('aria-pressed', paused);
  });
  $('pause').addEventListener('click', () => engine.setPaused(!engine.paused));
  $('reset').addEventListener('click', () => scenes.slot.params.reset());
  $('randomize').addEventListener('click', () => scenes.randomize());
  $('palette-vary').addEventListener('click', () => scenes.varyPalette());
  $('palette-original').addEventListener('click', () => scenes.setPalette(scenes.slot.palette.id));
  mountParams($('options'), scenes.options);
  $('seed-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const seed = parseSeed($('seed').value);
    if (seed === null) showSeed(scenes.slot.seed);
    else scenes.setSeed(seed);
    $('seed').blur();
  });
}
