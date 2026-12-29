import { $ } from './dom.js';
import { DEFAULT_NAME, MAX_NAME } from '../core/stage-name.js';

/** Field for the performer's name, shown for the modules that write it. */
export function createNamePanel({ scenes, notify }) {
  const field = $('stage-name');
  field.maxLength = MAX_NAME;
  field.placeholder = DEFAULT_NAME;
  const show = () => (field.value = scenes.stageName.isDefault ? '' : scenes.stageName.text);

  $('name-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const typed = field.value;
    scenes.setStageName(typed);
    if (!scenes.stageName.complete) notify('Some characters were left out. Use Latin letters, numbers or half-width katakana.');
    show();
    field.blur();
  });
  scenes.on('name', show);
  scenes.on('scene', ({ def }) => ($('unit-name').hidden = !def.usesName));
  show();
}
