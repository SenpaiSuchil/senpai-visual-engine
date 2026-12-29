import { Rng, deriveSeed } from '../../core/rng.js';

const SWAP_SECONDS = 0.7;

/** Decides when the image bank moves on, and draws the change from one image to the next. */
export class Slideshow {
  constructor(bank, seed) {
    this.bank = bank;
    this.rng = new Rng(deriveSeed(seed, 'queue'));
    this.shown = bank.current;
    this.previous = null;
    this.progress = 1;
    this.age = 0;
    this.kicks = 0;
  }

  /** The image on show, or null when the portrait should be drawn. */
  get image() {
    return this.shown?.image ?? null;
  }

  kick() {
    this.kicks++;
  }

  /** @param {number} dt 0 while paused: the picture then changes at once if one is chosen */
  update(dt, p) {
    this.age += dt;
    const due = { timer: this.age >= p.every, kick: this.kicks >= p.kicks }[p.rotate];
    if (due && p.source === 'image') this.bank.advance(p.order === 'shuffle' ? this.rng : null);
    if (due) this.age = this.kicks = 0;
    const { current } = this.bank;
    if (current !== this.shown) {
      this.previous = this.shown;
      this.shown = current;
      // From or to the portrait there is nothing to slide.
      this.progress = this.previous && current && p.swap !== 'cut' ? 0 : 1;
      this.age = this.kicks = 0;
    }
    this.progress = dt > 0 ? Math.min(1, this.progress + dt / SWAP_SECONDS) : 1;
    if (this.progress === 1) this.previous = null;
  }

  /**
   * @param {number} width stage width in thousandths of its height
   * @param {(image: HTMLCanvasElement) => void} place draws one image with the current framing
   */
  draw(ctx, width, swap, place) {
    if (!this.previous) return place(this.image);
    const t = this.progress * this.progress * (3 - 2 * this.progress);
    const layer = (image, offset, alpha) => {
      ctx.save();
      ctx.translate(offset, 0);
      // Each image keeps to its own frame, or a zoomed one would cover its neighbour.
      ctx.beginPath();
      ctx.rect(0, 0, width, 1000);
      ctx.clip();
      ctx.globalAlpha = alpha;
      ctx.globalCompositeOperation = 'lighter';
      place(image);
      ctx.restore();
    };
    const push = swap === 'push';
    layer(this.previous.image, push ? -t * width : 0, push ? 1 : 1 - t);
    layer(this.image, push ? (1 - t) * width : 0, push ? 1 : t);
  }
}
