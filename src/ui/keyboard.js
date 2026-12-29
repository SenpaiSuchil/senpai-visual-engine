import { eachDocument } from './dom.js';

/**
 * Global shortcuts. `actions` maps KeyboardEvent.code to a function.
 * While `sceneInput` is active, every key goes to the scene instead.
 */
export function bindKeyboard(actions, sceneInput) {
  eachDocument((doc) => {
    doc.addEventListener('keydown', (event) => {
      if (sceneInput.active) return sceneInput.handle(event);
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target.matches('input[type="text"], input[type="number"], textarea')) {
        if (event.code === 'Escape') event.target.blur();
        return;
      }
      // A button reached with the keyboard keeps Space as its own activation key.
      if (['Space', 'Enter'].includes(event.code) && event.target.matches('button, select')) return;
      // Sliders and tabs use the arrow keys themselves.
      if (event.code.startsWith('Arrow') && event.target.matches('input, select, [role="tab"]')) return;
      const action = actions[event.code];
      if (!action) return;
      event.preventDefault();
      action();
    });
    // A mouse click should not leave focus on a button, or Space would press it again.
    doc.addEventListener('click', (event) => {
      if (event.detail > 0) event.target.closest?.('button')?.blur();
    });
  });
}
