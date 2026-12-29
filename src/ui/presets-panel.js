import { $, el } from './dom.js';
import { applyPreset, capturePreset, cleanName, parsePreset } from '../presets/format.js';
import { FACTORY } from '../presets/factory.js';

const MAX_FILE_BYTES = 1024 * 1024;
const CONFIRM_MS = 2500;

const fileName = (name) => `${name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'preset'}.senpai.json`;

function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  el('a', { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Presets tab. Returns { importFile } so dropped files can use the same path. */
export function createPresetsPanel({ app, store, notify }) {
  const { scenes } = app;
  const field = $('preset-name');
  const file = $('preset-file');
  const attempt = (action) => {
    try {
      action();
    } catch (error) {
      notify(error.message);
    }
  };
  const button = (textContent, onClick) => {
    const node = el('button', { type: 'button', textContent });
    node.addEventListener('click', () => onClick(node));
    return node;
  };

  const load = (preset) => attempt(() => {
    applyPreset(preset, app);
    const { params, media } = scenes.slot;
    notify(params.target.source === 'image' && !media.image ? `Loaded "${preset.name}". It was made with an image: load one to see it.` : `Loaded "${preset.name}".`);
  });

  /** First press asks, second press within a moment deletes. */
  const remove = (node, name) => {
    if (node.dataset.armed) return attempt(() => store.remove(name));
    node.dataset.armed = 'yes';
    node.textContent = 'Sure?';
    setTimeout(() => {
      delete node.dataset.armed;
      node.textContent = 'Delete';
    }, CONFIRM_MS);
  };

  const row = (preset, ...actions) => {
    const module = scenes.slots.find((s) => s.def.id === preset.scene.module)?.def.title ?? preset.scene.module;
    const open = el('button', { type: 'button', className: 'name' }, el('b', { textContent: preset.name }), el('span', { textContent: module }));
    open.addEventListener('click', () => load(preset));
    return el('li', {}, open, ...actions);
  };
  const show = () => {
    $('presets').replaceChildren(...store.list.map((preset) => row(preset,
      button('Export', () => download(fileName(preset.name), JSON.stringify(preset, null, 2))),
      button('Delete', (node) => remove(node, preset.name)))));
    $('presets-empty').hidden = store.list.length > 0;
  };

  async function importFile(chosen) {
    if (!chosen) return;
    if (chosen.size > MAX_FILE_BYTES) return notify('This file is too large to be a preset.');
    const text = await chosen.text();
    attempt(() => {
      const preset = parsePreset(text, scenes.slots.map((s) => s.def.id));
      const name = store.add(preset);
      load({ ...preset, name });
    });
  }

  $('preset-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const name = cleanName(field.value);
    if (!name) return notify('Give the preset a name first.');
    attempt(() => {
      const replaced = store.list.some((p) => p.name === name);
      store.save(capturePreset(name, app));
      notify(replaced ? `Replaced "${name}".` : `Saved "${name}".`);
      field.value = '';
      field.blur();
    });
  });
  $('preset-import').addEventListener('click', () => file.click());
  file.addEventListener('change', () => {
    importFile(file.files[0]);
    file.value = '';
  });
  $('factory').replaceChildren(...FACTORY.map((preset) => row(preset)));
  store.on('change', show);
  show();
  return { importFile };
}
