import { css } from '../../palette/palette-manager.js';
import { Rng, deriveSeed } from '../../core/rng.js';
import { corruptText, createComposition, drawShapes, drawWords } from './composition.js';

const IMAGE_SAMPLE = 640;

/** Long text gets a wider, lower box, so letters are never squeezed beyond reading. */
function legible(item, text) {
  const length = Math.max(3, [...text].length);
  const w = Math.min(1800, Math.max(item.w, length * 110));
  const h = Math.min(item.h, Math.max(130, (w / length) * 2.9));
  return { ...item, w, h, x: Math.min(Math.max(60, item.x), 1860 - w), y: Math.min(item.y + (item.h - h) / 2, 1020 - h) };
}

/**
 * The undamaged picture that the effects work on: a seeded poster or the loaded image, each
 * with optional corrupted type on top. Keeps a full-size canvas and can redraw itself small
 * for the pixel sorter, which avoids reading pixels back from the GPU.
 */
export class Picture {
  /** @param {'mix'|'mine'} mode whether built-in words go with the performer's own */
  constructor({ seed, palette, media, stageName, words }, mode) {
    Object.assign(this, { seed, palette, media, stageName, own: words, mode });
    this.ownVersion = words.version;
    this.cues = words.cues;
    this.lead = Math.max(-1, words.items.indexOf(words.cued) - 1); // compose moves on by one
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
    this.lead++;
    this.#chooseWords();
    this.edition++;
    this.shapesKey = this.key = '';
  }

  /** The performer's words take turns in the big place; the newest or clicked one goes at once. */
  #chooseWords() {
    const { items: own } = this.own;
    const words = this.items.filter((it) => it.kind === 'word');
    this.lead = own.length ? this.lead % own.length : -1;
    this.words = words.map((it, i) => (own.length && (i === 0 || this.mode === 'mine') ? own[(this.lead + i) % own.length] : this.stageName.rename(it.text)));
    this.texts = this.words;
    // The big word goes last, so nothing covers it, in a box where it stays legible.
    this.type = own.length ? [...words.slice(1), legible(words[0], this.words[0])] : words;
    if (own.length) this.words.push(this.words.shift());
    this.typeTick++;
  }

  /** True once after a word was added or clicked. */
  takeCue() {
    const cue = this.cue;
    this.cue = false;
    return cue;
  }

  /** Rolls new type damage. */
  corrupt(amount) {
    if (amount < 0.02 && this.texts === this.words) return;
    this.texts = amount < 0.02 ? this.words : this.words.map((text) => corruptText(text, amount, this.typeRng));
    this.typeTick++;
  }

  /** Redraws if anything it depends on changed. Returns true when it did. */
  refresh(p) {
    if (this.own.version !== this.ownVersion || p.words !== this.mode) {
      this.ownVersion = this.own.version;
      this.mode = p.words;
      this.cue = this.own.cues !== this.cues;
      this.cues = this.own.cues;
      // Unless one was asked for, the word on screen stays.
      const at = this.own.items.indexOf(this.cue ? this.own.cued : this.words.at(-1));
      if (at >= 0) this.lead = at;
      this.#chooseWords();
    }
    const photo = p.source === 'image' ? this.media.image : null;
    const typed = !photo || p.typo > 0.02 || this.own.items.length > 0;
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
    if (typed) this.#drawType(ctx, p, photo, width, height);
    return true;
  }

  drawSmall(ctx, p, width, height) {
    const photo = p.source === 'image' ? this.media.reduced(IMAGE_SAMPLE) : null;
    if (photo) this.#drawPhoto(ctx, photo, p, width, height);
    else drawShapes(ctx, this.items, this.palette, width, height);
    this.#drawType(ctx, p, photo, width, height);
  }

  /** Over an image, undamaged type is left out, except for the performer's word. */
  #drawType(ctx, p, photo, width, height) {
    const all = !photo || p.typo > 0.02;
    if (all) drawWords(ctx, this.type, this.texts, this.palette, width, height);
    else if (this.own.items.length) drawWords(ctx, this.type.slice(-1), this.texts.slice(-1), this.palette, width, height);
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
