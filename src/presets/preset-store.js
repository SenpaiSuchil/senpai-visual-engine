import { Emitter } from '../core/emitter.js';

const PRESETS = 'senpai-visuals.presets';

/** Named presets in localStorage. Saving under an existing name replaces it. */
export class PresetStore extends Emitter {
  constructor(storage = localStorage, key = PRESETS) {
    super();
    this.storage = storage;
    this.key = key;
    this.list = this.#read();
  }

  save(preset) {
    const rest = this.list.filter((p) => p.name !== preset.name);
    this.#write([...rest, preset].sort((a, b) => a.name.localeCompare(b.name)));
  }

  /** Like save, but never replaces: a taken name gets a number. Returns the name used. */
  add(preset) {
    let { name } = preset;
    for (let n = 2; this.list.some((p) => p.name === name); n++) name = `${preset.name} ${n}`;
    this.save({ ...preset, name });
    return name;
  }

  remove(name) {
    this.#write(this.list.filter((p) => p.name !== name));
  }

  #read() {
    const text = this.storage.getItem(this.key);
    if (text === null) return [];
    try {
      const list = JSON.parse(text);
      if (Array.isArray(list)) return list.filter((p) => p?.scene?.module && typeof p.name === 'string');
    } catch { /* handled below */ }
    // Keep damaged data aside instead of overwriting it with the next save.
    this.storage.setItem(`${this.key}.damaged`, text);
    return [];
  }

  /** The list only changes if the browser accepted the write. */
  #write(list) {
    try {
      this.storage.setItem(this.key, JSON.stringify(list));
    } catch {
      throw new Error('The browser refused to store the preset. Its storage may be full or turned off.');
    }
    this.list = list;
    this.emit('change');
  }
}
