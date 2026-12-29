/** Minimal event emitter. `on` returns its own unsubscribe function. */
export class Emitter {
  #listeners = new Map();

  on(type, fn) {
    if (!this.#listeners.has(type)) this.#listeners.set(type, new Set());
    this.#listeners.get(type).add(fn);
    return () => this.#listeners.get(type).delete(fn);
  }

  emit(type, payload) {
    this.#listeners.get(type)?.forEach((fn) => fn(payload));
  }
}
