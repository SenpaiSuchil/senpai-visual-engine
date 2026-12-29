import { $, el } from './dom.js';
import { mountParams } from './controls.js';
import { MAX_WORD, MAX_WORDS } from '../core/word-list.js';

/** Own words for modules with `usesWords`: a field in the rack and one in the live bar. */
export function createWordsPanel({ scenes, view, notify }) {
  const { words } = scenes;
  let unmount = () => {};

  for (const [formId, fieldId] of [['words-form', 'word'], ['hud-words', 'hud-word']]) {
    const field = $(fieldId);
    field.maxLength = MAX_WORD;
    $(formId).addEventListener('submit', (event) => {
      event.preventDefault();
      if (!field.value.trim()) return field.blur();
      if (!words.add(field.value)) return notify(`The list is full at ${MAX_WORDS} words. Remove some first.`);
      field.value = '';
      field.blur(); // give the keyboard back to the shortcuts
    });
  }
  $('words-clear').addEventListener('click', () => words.clear());

  const show = () => {
    $('words').replaceChildren(...words.items.map((word) => {
      const cue = el('button', { type: 'button', className: 'cue', textContent: word, title: 'Show now' });
      cue.addEventListener('click', () => words.cue(word));
      const remove = el('button', { type: 'button', textContent: '×', title: 'Remove' });
      remove.setAttribute('aria-label', `Remove ${word}`);
      remove.addEventListener('click', () => words.remove(word));
      return el('li', {}, cue, remove);
    }));
    $('words-clear').disabled = !words.items.length;
  };
  words.on('change', show);
  scenes.on('scene', ({ def, params }) => {
    unmount();
    unmount = mountParams($('words-params'), params, 'words');
    $('unit-words').hidden = $('hud-words').hidden = !def.usesWords;
  });
  show();

  return {
    /** Shortcut: puts the cursor in whichever field is in view. */
    focus() {
      if (!scenes.slot.def.usesWords) return notify('Words are shown by Glitch. Press 3 first.');
      if (document.body.dataset.mode === 'live') {
        view.wake();
        $('hud-word').focus();
      } else {
        $('word').ownerDocument.defaultView.focus();
        $('tab-scene').click();
        $('word').focus();
      }
    },
  };
}
