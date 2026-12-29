import { $, addDocument, el, removeDocument } from './dom.js';

const FEATURES = 'popup,width=460,height=940';
const PREVIEW_WIDTH = 480;
const PREVIEW_EVERY = 4; // frames

/**
 * Moves the controls to a window of their own, so this one shows only the visuals.
 * The elements themselves move, with their listeners; the engine stays with the canvas, which
 * keeps it at full speed while the controls window is behind something.
 */
export function createDetach({ view, engine, stage, notify }) {
  const parts = ['.masthead', '.rack', '.telemetry'].map((selector) => document.querySelector(selector));
  const home = document.querySelector('.stage');
  const button = $('detach');
  const preview = el('canvas', { className: 'preview', width: PREVIEW_WIDTH, height: (PREVIEW_WIDTH * 9) / 16 });
  preview.setAttribute('aria-label', 'Preview of the visuals window');
  const previewCtx = preview.getContext('2d', { alpha: false });
  let win = null;

  engine.on('frame', ({ index }) => {
    if (win && index % PREVIEW_EVERY === 0) previewCtx.drawImage(stage, 0, 0, preview.width, preview.height);
  });

  function attach() {
    if (!win) return;
    const closing = win;
    win = null;
    const [masthead, rack, telemetry] = parts;
    home.before(masthead);
    home.after(rack, telemetry);
    removeDocument(closing.document);
    button.textContent = 'Detach controls';
    view.setDetached(false);
    closing.close();
  }

  function detach() {
    if (win) return win.focus();
    win = window.open('', 'sve-controls', FEATURES);
    if (!win) return notify('The browser blocked the controls window. Allow pop-ups for this address and try again.');
    const { document: doc } = win;
    doc.open();
    doc.write('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Controls / SENPAI VISUAL ENGINE</title></head><body data-mode="controls"></body></html>');
    doc.close();
    for (const link of document.querySelectorAll('link')) {
      const copy = doc.importNode(link);
      copy.href = link.href; // absolute: the new window has no address of its own
      doc.head.append(copy);
    }
    doc.documentElement.style.cssText = document.documentElement.style.cssText;
    const [masthead, rack, telemetry] = parts;
    doc.body.append(masthead, preview, rack, telemetry);
    win.addEventListener('pagehide', attach);
    addDocument(doc);
    button.textContent = 'Attach controls';
    view.setDetached(true);
    notify('Move the other window to the audience screen and double-click it for fullscreen.');
  }

  button.addEventListener('click', () => (win ? attach() : detach()));
  window.addEventListener('pagehide', () => win?.close());
  document.addEventListener('visibilitychange', () => {
    if (win && document.hidden) notify('The visuals window is covered or minimised, so the visuals have stopped.');
  });
  // The shortcut only opens: a slip of the finger must not put menus in front of an audience.
  return { open: detach };
}
