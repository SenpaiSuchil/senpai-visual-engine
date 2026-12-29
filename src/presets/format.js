const FORMAT = 'senpai-visuals/preset';
const VERSION = 1;
const MAX_NAME = 60;
const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);

export const cleanName = (name) => String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);

/** The current module plus the analyser settings. Images and audio sources are not included. */
export function capturePreset(name, { scenes, audio }) {
  return { format: FORMAT, version: VERSION, name: cleanName(name), scene: scenes.capture(), audio: { ...audio.settings.target } };
}

/** Applies a preset. Values are checked one by one by the stores that receive them. */
export function applyPreset(preset, { scenes, audio }) {
  scenes.restore(preset.scene);
  if (!isObject(preset.audio)) return; // factory presets keep the user's analyser settings
  for (const [id, value] of Object.entries(preset.audio)) audio.settings.set(id, value);
}

/** Reads an exported file. Throws an Error that can be shown to the user. */
export function parsePreset(text, moduleIds) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('This file is not valid JSON.');
  }
  if (!isObject(data) || data.format !== FORMAT || !isObject(data.scene)) throw new Error('This file is not a SENPAI VISUAL ENGINE preset.');
  if (!(data.version <= VERSION)) throw new Error('This preset was made by a newer version.');
  if (!moduleIds.includes(data.scene.module)) throw new Error(`This preset needs a module called "${String(data.scene.module).slice(0, 40)}".`);
  return { ...data, name: cleanName(data.name) || 'Imported preset' };
}
