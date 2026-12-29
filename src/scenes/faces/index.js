import { GlyphGrid } from '../../render/glyph-grid.js';
import { CellFx } from '../../render/cell-fx.js';
import { LumaAscii, charset } from '../../render/luma-ascii.js';
import { Rng, deriveSeed } from '../../core/rng.js';
import { Portrait } from './portrait/index.js';
import { MAPPING } from './mapping.js';
import { SCHEMA } from './schema.js';
import { Slideshow } from './slideshow.js';

const STEP = 1 / 30;

class FacesScene {
  constructor({ seed, palette, params, media }) {
    this.seed = seed;
    this.slides = new Slideshow(media, seed);
    this.rng = new Rng(deriveSeed(seed, 'noise'));
    this.grid = new GlyphGrid(palette);
    this.luma = new LumaAscii();
    this.fx = new CellFx(new Rng(deriveSeed(seed, 'fx')), charset(params.charset));
    this.sketch = document.createElement('canvas');
    this.sketchCtx = this.sketch.getContext('2d', { willReadFrequently: true, alpha: false });
    this.portrait = new Portrait(seed, params.character);
    this.cell = params.cell;
    this.time = 0;
    this.stepDebt = 0;
    this.flash = 0;
  }

  resize(width, height) {
    this.width = width;
    this.height = height;
    this.grid.resize(width, height, (this.cell * height) / 1080);
    const { cols, rows } = this.grid;
    this.luma.resize(cols, rows, new Rng(deriveSeed(this.seed, 'grain')));
    this.fx.resize(cols * rows);
    this.jitter = new Float32Array(cols * rows);
  }

  beat(strength) {
    this.flash = Math.max(this.flash, strength);
    this.portrait.react(strength);
    this.slides.kick();
  }

  update(frame, p) {
    if (p.character !== this.portrait.id) this.portrait = new Portrait(this.seed, p.character);
    if (p.cell !== this.cell) {
      this.cell = p.cell;
      this.resize(this.width, this.height);
    }
    this.slides.update(frame.dt, p);
    this.stepDebt += frame.dt;
    while (this.stepDebt >= STEP) {
      this.stepDebt -= STEP;
      this.#step(p);
    }
  }

  #step(p) {
    const { rng, jitter } = this;
    this.time += STEP;
    this.portrait.step(STEP, p);
    this.fx.pool = charset(p.charset);
    this.fx.step(p.corrupt, p.flicker * 0.5);
    this.flash *= 0.8;
    for (let i = 0; i < jitter.length; i++) jitter[i] *= 0.8;
    for (let n = Math.round(jitter.length * p.flicker * 0.06); n > 0; n--) jitter[rng.int(0, jitter.length - 1)] = rng.range(-0.35, 0.35);
  }

  render(ctx, frame, p) {
    const photo = p.source === 'image' ? this.slides.image : null;
    this.#sketch(p, photo);
    this.#warp(p);
    this.grid.setRgb(p.color === 'source' && photo !== null);
    this.luma.apply(this.grid, {
      set: charset(p.charset), brightness: p.brightness + Math.round(this.flash * 20) / 60, contrast: p.contrast, gamma: p.gamma, invert: p.invert,
      ink: p.ink, variety: p.variety, edges: p.edges, scatter: p.scatter, color: p.color === 'source' && !photo ? 'palette' : p.color,
      encoded: photo === null, jitter: this.jitter,
    });
    this.fx.apply(this.grid, true);
    ctx.drawImage(this.grid.render(), 0, 0);
  }

  /** Draws the subject small: one pixel per character, or fewer when Output resolution is low. */
  #sketch(p, photo) {
    const { grid, sketch, sketchCtx: ctx, width, height } = this;
    const w = Math.max(8, Math.round((grid.cols * p.detail) / 100));
    const h = Math.max(6, Math.round((grid.rows * p.detail) / 100));
    if (sketch.width !== w || sketch.height !== h) {
      sketch.width = w;
      sketch.height = h;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    // From here on, coordinates are thousandths of the stage height around its middle.
    const sx = ((width / height) * 1000) / (grid.cols * grid.cellW / width);
    const sy = 1000 / ((grid.rows * grid.cellH) / height);
    ctx.setTransform((w / ((width / height) * 1000)) * (sx / ((width / height) * 1000)), 0, 0, (h / 1000) * (sy / 1000), 0, 0);
    const span = (width / height) * 1000;
    const zoom = p.zoom * (1 + p.pulse * 0.35 + this.flash * 0.04);
    const frame = () => {
      ctx.translate(span / 2, 500);
      ctx.scale(zoom, zoom);
      ctx.translate(p.x * 500, p.y * 500);
    };
    if (photo) {
      ctx.imageSmoothingQuality = 'high';
      this.slides.draw(ctx, span, p.swap, (image) => {
        const w = (image.width * 1000) / image.height;
        frame();
        ctx.drawImage(image, -w / 2, -500, w, 1000);
      });
    } else {
      frame();
      ctx.translate(0, 10);
      this.portrait.draw(ctx, p);
    }
  }

  /** Copies the sketch into the sampling canvas row by row, bending it on the way. */
  #warp(p) {
    const { cols, rows } = this.grid;
    const { sketch, luma: { ctx }, time } = this;
    ctx.imageSmoothingEnabled = p.detail === 100;
    if (p.warp < 0.005) return void ctx.drawImage(sketch, 0, 0, cols, rows);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, cols, rows);
    const amount = p.warp * cols;
    for (let r = 0; r < rows; r++) {
      const t = r / rows;
      const shift = (Math.sin(t * 9 + time * 1.7) * 0.05 + Math.sin(t * 23 - time * 2.9) * 0.02) * amount;
      const swell = Math.sin(t * 5 - time * 1.3) * 0.12 * amount;
      ctx.drawImage(sketch, 0, (r / rows) * sketch.height, sketch.width, sketch.height / rows, shift - swell, r, cols + swell * 2, 1);
    }
  }

  /** For stills: same moment, other size. */
  rescale(scale) {
    this.width = Math.round(this.width * scale);
    this.height = Math.round(this.height * scale);
    this.grid.rescale(scale);
  }

  destroy() {
    this.grid = this.luma = null;
  }
}

export default {
  id: 'faces',
  code: 'ASCII//CORE',
  title: 'ANIME FACES',
  jp: '顔',
  defaultPalette: 'cybernetic',
  acceptsImage: true,
  imageBank: true,
  schema: SCHEMA,
  mapping: MAPPING,
  create: (env) => new FacesScene(env),
};
