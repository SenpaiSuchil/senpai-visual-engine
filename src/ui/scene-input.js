import { $ } from './dom.js';

/** Hands the keyboard to a scene that accepts typing, and takes it back on Esc. */
export function createSceneInput({ scenes, notify }) {
  const button = $('keyboard');
  const input = {
    active: false,
    begin() {
      if (input.active || !scenes.slot?.def.interactive) return;
      set(true);
      notify('Keyboard is in the terminal. Esc brings the shortcuts back.');
    },
    end() {
      if (input.active) set(false);
    },
    handle(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        return input.end();
      }
      const ctrl = event.ctrlKey && !event.altKey;
      // Browser shortcuts keep working, except the two the shell uses.
      if (event.metaKey || (ctrl && !/^[cl]$/i.test(event.key))) return;
      if (/^F\d+$/.test(event.key) && event.key !== 'F10') return;
      event.preventDefault();
      scenes.sendKey({ key: event.key, ctrl });
    },
  };
  function set(active) {
    input.active = active;
    scenes.setFocus(active);
    button.setAttribute('aria-pressed', active);
    button.textContent = active ? 'Release keyboard' : 'Type in terminal';
    button.ownerDocument.activeElement?.blur();
  }

  button.addEventListener('click', () => (input.active ? input.end() : input.begin()));
  // On the audience's window a click must stay without effect.
  $('stage').addEventListener('click', () => document.body.dataset.mode !== 'output' && input.begin());
  // Using any other control means the user has left the terminal.
  document.querySelector('.rack').addEventListener('pointerdown', input.end);
  document.addEventListener('fullscreenchange', () => document.fullscreenElement || input.end());
  scenes.on('scene', ({ def }) => {
    input.end();
    button.hidden = !def.interactive;
  });
  return input;
}
