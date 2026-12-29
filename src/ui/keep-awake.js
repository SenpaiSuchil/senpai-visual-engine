/** Stops the screen from switching off while `wanted()` is true. Browsers drop the lock when the page is hidden. */
export function createKeepAwake(wanted) {
  let lock = null;
  let busy = false;
  const update = async () => {
    if (busy || document.hidden || !navigator.wakeLock) return;
    busy = true;
    try {
      if (wanted() && (!lock || lock.released)) lock = await navigator.wakeLock.request('screen');
      else if (!wanted() && lock) {
        await lock.release();
        lock = null;
      }
    } catch { /* refused, for example on low battery */ }
    busy = false;
  };
  setInterval(update, 5000);
  return update;
}
