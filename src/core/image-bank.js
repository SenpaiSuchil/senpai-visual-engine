import { Emitter } from './emitter.js';
import { decodeImage } from './image-source.js';

/** Smaller than a single image's limit: enough for one pixel per character, light enough for many. */
const MAX_SIDE = 900;
export const MAX_IMAGES = 100;

/**
 * An ordered set of images with one on show. It stays in this browser tab and is never uploaded.
 * Emits `change` when images come or go and when another one is shown.
 */
export class ImageBank extends Emitter {
  /** @type {{ name: string, image: HTMLCanvasElement }[]} */
  items = [];
  current = null;
  #round = [];

  get image() {
    return this.current?.image ?? null;
  }

  /** Adds files in order, skipping bad ones. Returns the readable reasons for those. */
  async add(files) {
    const problems = [];
    for (const file of files) {
      try {
        if (this.items.length >= MAX_IMAGES) throw new Error(`The bank is full at ${MAX_IMAGES} images.`);
        const item = { name: file.name, image: await decodeImage(file, MAX_SIDE, { willReadFrequently: true }) };
        this.items.push(item);
        this.current ??= item;
        this.emit('change');
      } catch (error) {
        problems.push(error.message);
      }
    }
    return problems;
  }

  remove(item) {
    const index = this.items.indexOf(item);
    if (index < 0) return;
    this.items.splice(index, 1);
    if (item === this.current) this.current = this.items[index] ?? this.items[0] ?? null;
    this.emit('change');
  }

  clear() {
    this.items = [];
    this.current = null;
    this.emit('change');
  }

  show(item) {
    if (item === this.current || !this.items.includes(item)) return;
    this.current = item;
    this.emit('change');
  }

  /**
   * Shows the next image and starts over after the last one.
   * @param {Rng} [rng] shuffles instead: every image is shown once before any repeats
   */
  advance(rng) {
    if (this.items.length < 2) return;
    if (!rng) return this.show(this.items[(this.items.indexOf(this.current) + 1) % this.items.length]);
    const waiting = () => this.#round.filter((item) => item !== this.current && this.items.includes(item));
    this.#round = waiting();
    if (!this.#round.length) {
      this.#round = [...this.items];
      this.#round = waiting();
    }
    this.show(rng.pick(this.#round));
  }
}
