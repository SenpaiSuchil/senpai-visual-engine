import { $ } from './dom.js';

const HUD_MS = 2200;

/** Studio and live views. Fullscreen always implies live; leaving it returns to studio. */
export function createViewMode(notify) {
  const { body } = document;
  let timer = 0;

  const setMode = (mode) => {
    body.dataset.mode = mode;
    body.classList.remove('awake');
  };
  const sleep = () => {
    // Stay while a control is in use.
    if ($('hud').matches(':hover, :focus-within')) timer = setTimeout(sleep, HUD_MS);
    else body.classList.remove('awake');
  };

  const view = {
    /** Shows the live controls for a moment. */
    wake() {
      if (body.dataset.mode !== 'live') return;
      body.classList.add('awake');
      clearTimeout(timer);
      timer = setTimeout(sleep, HUD_MS);
    },
    toggleInterface: () => setMode(body.dataset.mode === 'live' ? 'studio' : 'live'),
    async toggleFullscreen() {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch (error) {
        notify(`Fullscreen was refused: ${error.message}`);
      }
    },
    /** Esc in a fullscreen window is handled by the browser; this covers the windowed live view. */
    escape: () => setMode('studio'),
  };

  document.addEventListener('fullscreenchange', () => setMode(document.fullscreenElement ? 'live' : 'studio'));
  document.addEventListener('pointermove', view.wake);
  $('live').addEventListener('click', view.toggleInterface);
  $('fullscreen').addEventListener('click', view.toggleFullscreen);
  return view;
}
