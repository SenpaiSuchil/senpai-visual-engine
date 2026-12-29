import { GLYPHS } from './charset.js';
import { GridPass } from './grid-pass.js';
import { css, mix } from '../palette/palette-manager.js';

const FONT = '"Cascadia Mono", Consolas, "DejaVu Sans Mono", Menlo, "MS Gothic", monospace';
const RAMP = 12;
const ACCENT_RAMP = 8;
const RGB_LEVELS = 5;
const RGB_START = RAMP + ACCENT_RAMP + 4;

/** Style indices understood by GlyphGrid. ramp/accent take 0..1. */
export const Style = {
  ramp: (v) => Math.max(0, Math.min(RAMP - 1, (v * RAMP) | 0)),
  accent: (v) => RAMP + Math.max(0, Math.min(ACCENT_RAMP - 1, (v * ACCENT_RAMP) | 0)),
  ALERT: RAMP + ACCENT_RAMP,
  INVERSE: RAMP + ACCENT_RAMP + 1,
  INVERSE_ACCENT: RAMP + ACCENT_RAMP + 2,
  INVERSE_ALERT: RAMP + ACCENT_RAMP + 3,
  /** Direct colour, quantised to 125 values. Needs setRgb(true). */
  rgb: (r, g, b) => RGB_START + (((r * 4.99) / 255) | 0) * 25 + (((g * 4.99) / 255) | 0) * 5 + (((b * 4.99) / 255) | 0),
};

function styleColors(p, rgb) {
  const list = [];
  for (let i = 0; i < RAMP; i++) {
    const t = i / (RAMP - 1);
    const fg = t < 0.35 ? mix(mix(p.bg, p.dim, 0.5), p.dim, t / 0.35)
      : t < 0.75 ? mix(p.dim, p.base, (t - 0.35) / 0.4)
      : mix(p.base, p.bright, (t - 0.75) / 0.25);
    list.push([fg, p.bg]);
  }
  for (let i = 0; i < ACCENT_RAMP; i++) {
    const t = i / (ACCENT_RAMP - 1);
    list.push([t < 0.7 ? mix(mix(p.bg, p.accent, 0.25), p.accent, t / 0.7) : mix(p.accent, p.bright, (t - 0.7) / 0.6), p.bg]);
  }
  list.push([p.alert, p.bg], [p.bg, p.base], [p.bg, p.accent], [p.bg, p.alert]);
  if (rgb) {
    const level = (i) => (i * 255) / (RGB_LEVELS - 1);
    for (let i = 0; i < RGB_LEVELS ** 3; i++) list.push([[level(Math.floor(i / 25)), level(Math.floor(i / 5) % 5), level(i % 5)], p.bg]);
  }
  return list;
}

/**
 * Character grid. The GPU draws it in one step where it can (see GridPass). Otherwise it comes
 * from a pre-tinted atlas, one opaque tile per glyph and style, and only changed cells are drawn.
 * The result is a layer, which scenes then place on the stage however they like.
 */
export class GlyphGrid {
  /** @param {GridPass|null} pass null to draw without the GPU pass */
  constructor(palette, pass = GridPass.get()) {
    this.palette = palette;
    this.pass = pass;
    this.layer = document.createElement('canvas');
    this.layerCtx = this.layer.getContext('2d', { alpha: false });
    this.mask = document.createElement('canvas');
    this.row = document.createElement('canvas');
    this.atlas = document.createElement('canvas');
    this.cols = this.rows = 0;
    this.rgb = false;
  }

  /** Adds or drops the direct-colour styles. They make the atlas about six times larger. */
  setRgb(on) {
    if (on === this.rgb) return;
    this.rgb = on;
    this.version = -1;
  }

  /** @param {number} cellH cell height in stage pixels; width follows from the font */
  resize(width, height, cellH) {
    const h = Math.max(6, Math.round(cellH));
    const w = Math.max(4, Math.round(h * 0.55));
    this.cellW = w;
    this.cellH = h;
    this.cols = Math.ceil(width / w);
    this.rows = Math.ceil(height / h);
    this.layer.width = width;
    this.layer.height = height;
    const n = this.cols * this.rows;
    this.glyph = new Uint8Array(n);
    this.style = new Uint8Array(n);
    this.cells = new Uint8Array(n * 2);
    this.shown = new Uint16Array(n).fill(0xffff);
    this.#buildMask();
    this.version = -1;
  }

  /** Same cells, larger or smaller. `scale` must keep the cell size whole. */
  rescale(scale) {
    this.cellW = Math.round(this.cellW * scale);
    this.cellH = Math.round(this.cellH * scale);
    this.layer.width = Math.round(this.layer.width * scale);
    this.layer.height = Math.round(this.layer.height * scale);
    this.#buildMask();
    this.version = -1;
  }

  put(col, row, glyph, style) {
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) return;
    const i = row * this.cols + col;
    this.glyph[i] = glyph;
    this.style[i] = style;
  }

  write(col, row, indices, style) {
    for (let i = 0; i < indices.length; i++) this.put(col + i, row, indices[i], style);
  }

  /** Returns the picture. Use it before the next grid renders. */
  render() {
    return this.pass?.accepts(this.mask) ? this.#renderPass() : this.#renderCells();
  }

  #renderPass() {
    const { glyph, style, cells, palette } = this;
    if (this.version !== palette.version) {
      this.version = palette.version;
      this.colorsKey = {};
      this.shown.fill(0xffff); // in case the other way of drawing has to take over
      this.tinted = false;
    }
    for (let i = 0, j = 0; i < glyph.length; i++) {
      cells[j++] = glyph[i];
      cells[j++] = style[i];
    }
    return this.pass.render({
      width: this.layer.width, height: this.layer.height, cols: this.cols, rows: this.rows, cellW: this.cellW, cellH: this.cellH,
      cells, mask: this.mask, maskKey: this.maskKey, colors: () => styleColors(palette, this.rgb), colorsKey: this.colorsKey,
    });
  }

  #renderCells() {
    if (this.version !== this.palette.version || !this.tinted) this.#tint();
    const { glyph, style, shown, cols, rows, cellW, cellH, layerCtx, atlas } = this;
    for (let r = 0, i = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++, i++) {
        const key = (style[i] << 8) | glyph[i];
        if (shown[i] === key) continue;
        shown[i] = key;
        layerCtx.drawImage(atlas, glyph[i] * cellW, style[i] * cellH, cellW, cellH, c * cellW, r * cellH, cellW, cellH);
      }
    }
    return this.layer;
  }

  #buildMask() {
    const { mask, cellW: w, cellH: h } = this;
    this.maskKey = {};
    this.tinted = false;
    mask.width = this.row.width = w * GLYPHS.length;
    mask.height = this.row.height = h;
    const ctx = mask.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `${Math.round(h * 0.86)}px ${FONT}`;
    GLYPHS.forEach((ch, i) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(i * w, 0, w, h);
      ctx.clip();
      if (ch === '█') ctx.fillRect(i * w, 0, w, h);
      else if (ch === '▀') ctx.fillRect(i * w, 0, w, h / 2);
      else if (ch === '▄') ctx.fillRect(i * w, h / 2, w, h / 2);
      else ctx.fillText(ch, i * w + w / 2, h * 0.54);
      ctx.restore();
    });
  }

  #tint() {
    const { atlas, mask, row, cellH: h } = this;
    const styles = styleColors(this.palette, this.rgb);
    if (atlas.width !== mask.width || atlas.height !== h * styles.length) {
      atlas.width = mask.width;
      atlas.height = h * styles.length;
    }
    const ctx = atlas.getContext('2d');
    const rowCtx = row.getContext('2d');
    styles.forEach(([fg, bg], i) => {
      rowCtx.globalCompositeOperation = 'copy';
      rowCtx.drawImage(mask, 0, 0);
      rowCtx.globalCompositeOperation = 'source-in';
      rowCtx.fillStyle = css(fg);
      rowCtx.fillRect(0, 0, row.width, h);
      ctx.fillStyle = css(bg);
      ctx.fillRect(0, i * h, atlas.width, h);
      ctx.drawImage(row, 0, i * h);
    });
    this.version = this.palette.version;
    this.tinted = true;
    this.shown.fill(0xffff);
  }
}
