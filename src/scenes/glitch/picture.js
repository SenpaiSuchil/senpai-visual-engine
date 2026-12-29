import { css } from '../../palette/palette-manager.js';
import { Rng, deriveSeed } from '../../core/rng.js';
import { corruptText, createComposition, drawShapes, drawWords } from './composition.js';

const IMAGE_SAMPLE = 640;

/**
 * The undamaged picture that the effects work on: a seeded poster or the loaded image, each
 * with optional corrupted type on top. Keeps a full-size canvas and can redraw itself small
 * for the pixel sorter, which avoids reading pixels back from the GPU.
 */
export class Picture {
  constructor(seed, palette, media, stageName) {
    Object.assign(this, { seed, palette, media, stageName });
    this.typeRng = new Rng(deriveSeed(seed, 'type'));
    this.shapes = document.createElement('canvas');
    this.canvas = document.createElement('canvas');
    this.edition = 0;
    this.version = 0;
    this.shapesKey = '';
    this.key = '';
    this.typeTick = 0;
  }

  resize(width, height) {
    for (const canvas of [this.shapes, this.canvas]) {
      canvas.width = width;
      canvas.height = height;
    }
    this.shapesKey = this.key = '';
  }

  /** Next poster in this seed's series. */
  compose(density) {
    this.density = density;
    this.items = createComposition(new Rng(deriveSeed(this.seed, `poster${this.edition}`)), density);
    this.words = this.items.filter((it) => it.kind === 'word').map((it) => this.stageName.rename(it.text));
    this.texts = this.words;
    this.edition++;
    this.shapesKey = this.key = '';
  }

  /** Rolls new type damage. */
  corrupt(amount) {
    if (amount < 0.02 && this.texts === this.words) return;
    this.texts = amount < 0.02 ? this.words : this.words.map((text) => corruptText(text, amount, this.typeRng));
    this.typeTick++;
  }

  /** Redraws if anything it depends on changed. Returns true when it did. */
  refresh(p) {
    const photo = p.source === 'image' ? this.media.image : null;
    const typed = !photo || p.typo > 0.02;
    const view = photo ? `${this.media.version}|${p.zoom.toFixed(3)}|${p.x.toFixed(3)}|${p.y.toFixed(3)}` : '';
    const key = `${this.palette.version}|${this.edition}|${view}|${typed ? this.typeTick : '-'}`;
    if (key === this.key) return false;
    this.key = key;
    this.version++;
    const { width, height } = this.canvas;
    const ctx = this.canvas.getContext('2d');
    if (photo) this.#drawPhoto(ctx, photo, p, width, height);
    else {
      const shapesKey = `${this.palette.version}|${this.edition}`;
      if (shapesKey !== this.shapesKey) {
        this.shapesKey = shapesKey;
        drawShapes(this.shapes.getContext('2d'), this.items, this.palette, width, height);
      }
      ctx.drawImage(this.shapes, 0, 0);
    }
    if (typed) drawWords(ctx, this.items, this.texts, this.palette, width, height);
    return true;
  }

  drawSmall(ctx, p, width, height) {
    const photo = p.source === 'image' ? this.media.reduced(IMAGE_SAMPLE) : null;
    if (photo) this.#drawPhoto(ctx, photo, p, width, height);
    else drawShapes(ctx, this.items, this.palette, width, height);
    if (!photo || p.typo > 0.02) drawWords(ctx, this.items, this.texts, this.palette, width, height);
  }

  #drawPhoto(ctx, photo, p, width, height) {
    ctx.fillStyle = css(this.palette.bg);
    ctx.fillRect(0, 0, width, height);
    const scale = (height / photo.height) * p.zoom;
    const w = photo.width * scale;
    const h = photo.height * scale;
    ctx.drawImage(photo, (width - w) / 2 + (p.x * width) / 2, (height - h) / 2 + (p.y * height) / 2, w, h);
  }
}
