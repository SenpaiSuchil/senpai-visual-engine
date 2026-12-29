import { $, el } from './dom.js';
import { createMeters } from './meters.js';

/** Controls of the live view. They appear while the pointer moves; see view-mode.js. */
export function createLiveHud({ scenes, audio }) {
  const buttons = new Map(scenes.slots.map(({ def }, i) => {
    const button = el('button', { type: 'button', textContent: `${i + 1} ${def.title}` });
    button.addEventListener('click', () => scenes.activate(def.id));
    return [def.id, button];
  }));
  $('hud-modules').replaceChildren(...buttons.values());
  scenes.on('scene', ({ def }) => buttons.forEach((b, id) => b.setAttribute('aria-pressed', id === def.id)));

  $('hud-random').addEventListener('click', () => scenes.randomize());
  $('hud-tap').addEventListener('click', () => audio.tap());
  const master = $('hud-master');
  const sync = () => {
    master.value = audio.settings.target.master;
    master.style.setProperty('--fill', `${audio.settings.target.master * 50}%`);
    $('hud-master-value').textContent = audio.settings.target.master.toFixed(2);
  };
  master.addEventListener('input', () => audio.settings.set('master', master.valueAsNumber));
  audio.settings.on('change', (id) => id === 'master' && sync());
  audio.on('source', ({ label }) => ($('hud-source').textContent = label));
  sync();
  return createMeters($('hud-meters'));
}
