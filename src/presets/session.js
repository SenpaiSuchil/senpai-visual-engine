const KEY = 'senpai-visuals.session';
const DELAY_MS = 800;

/** Remembers the state of every module between visits. Returns true if one was restored. */
export function restoreSession({ scenes, audio, renderer, exporter, screensaver }, storage = localStorage) {
  try {
    const data = JSON.parse(storage.getItem(KEY));
    if (!data) return false;
    for (const [id, value] of Object.entries(data.audio ?? {})) audio.settings.set(id, value);
    for (const [id, value] of Object.entries(data.options ?? {})) scenes.options.set(id, value);
    for (const [id, value] of Object.entries(data.exports ?? {})) exporter?.settings.set(id, value);
    for (const [id, value] of Object.entries(data.screensaver ?? {})) screensaver?.settings.set(id, value);
    scenes.setStageName(data.stageName);
    scenes.words.load(data.words);
    for (const state of data.scenes) scenes.restore(state, false);
    renderer.setMode(data.resolution);
    scenes.activate(data.active);
    return scenes.slot !== null;
  } catch (error) {
    console.warn('[session] could not be restored:', error);
    return false;
  }
}

/** Saves shortly after the last change, and when the page closes. */
export function watchSession({ scenes, audio, renderer, exporter, screensaver }, storage = localStorage) {
  let timer = 0;
  const save = () => {
    clearTimeout(timer);
    timer = 0;
    if (screensaver?.active) return; // what it shows is not what the user set
    try {
      storage.setItem(KEY, JSON.stringify({
        active: scenes.slot.def.id,
        scenes: scenes.slots.map((slot) => scenes.capture(slot)),
        audio: audio.settings.target,
        options: scenes.options.target,
        stageName: scenes.stageName.text,
        words: scenes.words.items,
        resolution: renderer.mode,
        exports: exporter?.settings.target,
        screensaver: screensaver?.settings.target,
      }));
    } catch (error) {
      console.warn('[session] could not be saved:', error);
    }
  };
  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(save, DELAY_MS);
  };
  for (const { params, mods } of scenes.slots) {
    params.on('change', later);
    mods.on('change', later);
  }
  for (const type of ['scene', 'seed', 'palette', 'name']) scenes.on(type, later);
  scenes.options.on('change', later);
  scenes.words.on('change', later);
  audio.settings.on('change', later);
  renderer.on('mode', later);
  exporter?.settings.on('change', later);
  screensaver?.settings.on('change', later);
  window.addEventListener('pagehide', save);
}
