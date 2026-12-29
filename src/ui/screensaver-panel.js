import { $, eachDocument } from './dom.js';
import { mountParams } from './controls.js';

const GRACE_MS = 1000;
const MOVE_PX = 12;
const IDLE_CHECK_MS = 5000;
const KEEP_KEYS = ['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'];
const KEEP_CODES = ['KeyP', 'KeyV'];

/** Starting and ending the screensaver. With detached controls it runs until switched off. */
export function createScreensaverPanel({ screensaver, engine, recorder }) {
  const button = $('saver');
  let lastInput = performance.now();
  let startedAt = 0;
  let origin = null;
  let ownFullscreen = false;
  const covering = () => document.body.dataset.mode === 'saver';

  /** @param {boolean} asked false when it starts by itself, where fullscreen is not allowed */
  const start = async (asked) => {
    engine.setPaused(false);
    startedAt = performance.now();
    origin = null;
    screensaver.start();
    if (!asked || !covering() || document.fullscreenElement) return;
    ownFullscreen = true;
    // Without fullscreen it still fills the window.
    await document.documentElement.requestFullscreen().catch(() => (ownFullscreen = false));
  };
  const stop = () => {
    lastInput = performance.now();
    screensaver.stop();
    if (ownFullscreen && document.fullscreenElement) document.exitFullscreen();
    ownFullscreen = false;
  };
  const toggle = () => (screensaver.active ? stop() : start(true));

  eachDocument((doc) => {
    for (const type of ['pointermove', 'pointerdown', 'keydown', 'wheel']) {
      doc.addEventListener(type, () => (lastInput = performance.now()), { passive: true, capture: true });
    }
  });
  document.addEventListener('keydown', (event) => {
    if (!covering() || KEEP_KEYS.includes(event.key) || KEEP_CODES.includes(event.code)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat) stop();
  }, true);
  document.addEventListener('pointerdown', () => covering() && stop());
  document.addEventListener('pointermove', ({ screenX, screenY }) => {
    if (!covering() || performance.now() - startedAt < GRACE_MS) return;
    origin ??= { screenX, screenY };
    if (Math.hypot(screenX - origin.screenX, screenY - origin.screenY) > MOVE_PX) stop();
  });
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && covering()) stop();
  });
  setInterval(() => {
    const { idle } = screensaver.settings.target;
    if (!idle || screensaver.active || engine.paused || document.hidden || recorder.state !== 'idle') return;
    if (performance.now() - lastInput > idle * 60000) start(false);
  }, IDLE_CHECK_MS);

  screensaver.on('change', (active) => {
    button.textContent = active ? 'Stop screensaver (S)' : 'Start screensaver (S)';
    button.setAttribute('aria-pressed', active);
  });
  button.addEventListener('click', toggle);
  mountParams($('saver-params'), screensaver.settings);
  return { toggle };
}
