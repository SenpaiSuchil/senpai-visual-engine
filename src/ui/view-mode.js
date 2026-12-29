import { $ } from './dom.js';

const HUD_MS = 2200;

/**
 * What this window shows, as `data-mode` on the body:
 *   studio  everything            live    visuals, controls on pointer movement
 *   output  only visuals, controls are in their own window
 *   saver   only visuals, any input ends it
 */
export function createViewMode({ screensaver, notify }) {
  const { body } = document;
  let timer = 0;
  let live = false;
  let detached = false;

  const show = () => {
    body.dataset.mode = detached ? 'output' : screensaver.active ? 'saver' : live ? 'live' : 'studio';
    body.classList.remove('awake');
  };
  const sleep = () => {
    // Stay while a control is in use.
    if ($('hud').matches(':hover, :focus-within')) timer = setTimeout(sleep, HUD_MS);
    else body.classList.remove('awake');
  };
  const setLive = (on) => {
    live = on;
    show();
  };

  const view = {
    /** Shows the live controls for a moment. */
    wake() {
      if (body.dataset.mode !== 'live') return;
      body.classList.add('awake');
      clearTimeout(timer);
      timer = setTimeout(sleep, HUD_MS);
    },
    toggleInterface() {
      if (detached) return notify('The visuals window is already clean. Close this window to bring the controls back.');
      setLive(!live);
    },
    async toggleFullscreen() {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch (error) {
        // Browsers only accept this from the window that was clicked last.
        notify(detached ? 'Double-click the visuals window for fullscreen, or click it and press F.' : `Fullscreen was refused: ${error.message}`);
      }
    },
    /** Esc in a fullscreen window is handled by the browser; this covers the windowed live view. */
    escape: () => setLive(false),
    /** After the controls return, a fullscreen window stays in the live view. */
    setDetached(on) {
      detached = on;
      setLive(Boolean(document.fullscreenElement));
    },
  };

  screensaver.on('change', show);
  document.addEventListener('fullscreenchange', () => setLive(Boolean(document.fullscreenElement)));
  document.addEventListener('pointermove', view.wake);
  $('stage').addEventListener('dblclick', () => detached && view.toggleFullscreen());
  $('live').addEventListener('click', view.toggleInterface);
  $('fullscreen').addEventListener('click', view.toggleFullscreen);
  return view;
}
