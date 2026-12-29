import { Style } from './glyph-grid.js';
import { GLYPHS, glyphIndex, glyphIndices, KANA_INDICES } from './charset.js';

/** Sorts characters from least to most ink, measured in the font actually installed. */
function byInk(indices) {
  const canvas = document.createElement('canvas');
  canvas.width = 20;
  canvas.height = 30;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.font = '24px "Cascadia Mono", Consolas, "DejaVu Sans Mono", Menlo, "MS Gothic", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const ink = (index) => {
    ctx.clearRect(0, 0, 20, 30);
    ctx.fillText(GLYPHS[index], 10, 15);
    const { data } = ctx.getImageData(0, 0, 20, 30);
    let sum = 0;
    for (let i = 3; i < data.length; i += 4) sum += data[i];
    return sum;
  };
  return Uint8Array.from([...indices].map((index) => [ink(index), index]).sort((a, b) => a[0] - b[0]).map(([, index]) => index));
}

const SOURCES = {
  ascii: () => byInk(glyphIndices(" .'`,:;-~=+*?cozXOQ0#%&8B@")),
  code: () => byInk(glyphIndices(' .:/<>|!=+(){}[]$#%@')),
  blocks: () => glyphIndices(' ░▒▓█'),
  kana: () => byInk([0, ...glyphIndices('.:'), ...KANA_INDICES]),
  binary: () => byInk(glyphIndices(' .01')),
  hex: () => byInk(glyphIndices(' .-0123456789ABCDEF')),
};
const cache = new Map();

export function charset(id) {
  if (!cache.has(id)) cache.set(id, SOURCES[id]());
  return cache.get(id);
}

const EDGES = ['|', '/', '-', '\\'].map(glyphIndex);
const EDGE_STRENGTH = 0.3;

/** Quarter-turn bucket of an edge line: 0 vertical, 1 rising, 2 horizontal, 3 falling. */
const edgeGlyph = (gx, gy) => EDGES[(Math.round((Math.atan2(gy, gx) / Math.PI) * 4) + 8) % 4];

/**
 * Turns pictures into characters. Draw anything into `ctx` (one pixel per cell), then `apply`.
 * Portraits and loaded images share this path.
 */
export class LumaAscii {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true, alpha: false });
    this.curve = new Float32Array(256);
    this.curveKey = '';
  }

  resize(cols, rows, rng) {
    this.canvas.width = cols;
    this.canvas.height = rows;
    this.luma = new Float32Array(cols * rows);
    // Fixed per-cell noise: chooses among similar characters without shimmering.
    this.grain = Float32Array.from({ length: cols * rows }, () => rng.range(-1, 1));
  }

  /**
   * @param {object} o set, brightness, contrast, gamma, invert, ink, variety, edges, scatter,
   *   color ('mono' | 'palette' | 'source'), encoded (portrait accent encoding), jitter
   */
  apply(grid, o) {
    const { cols, rows } = grid;
    const { luma, grain, curve } = this;
    const { data } = this.ctx.getImageData(0, 0, cols, rows);
    const n = cols * rows;
    this.#buildCurve(o);
    for (let i = 0, p = 0; i < n; i++, p += 4) {
      luma[i] = curve[o.encoded ? data[p] : (data[p] * 54 + data[p + 1] * 183 + data[p + 2] * 19) >> 8];
    }
    const { set } = o;
    const top = set.length - 1;
    const spread = o.variety * Math.min(3, top * 0.12);
    for (let i = 0; i < n; i++) {
      let from = i;
      if (o.scatter > 0.004) {
        // Only cells whose grain is high enough move, so the picture breaks up gradually.
        const g = grain[i];
        if (Math.abs(g) < o.scatter) from = Math.max(0, Math.min(n - 1, i + Math.round(grain[(i * 7) % n] * o.scatter * 16) + cols * Math.round(g * 5)));
      }
      let v = luma[from] + o.jitter[i];
      v = v < 0 ? 0 : v > 1 ? 1 : v;
      let index = Math.round(v * top + (v > 0.03 ? grain[i] * spread + o.ink * top * 0.5 : 0));
      index = index < 0 ? 0 : index > top ? top : index;
      grid.glyph[i] = set[index];
      if (o.edges > 0.01 && from % cols > 0 && from % cols < cols - 1 && from >= cols && from < n - cols) {
        const gx = luma[from + 1] - luma[from - 1];
        const gy = (luma[from + cols] - luma[from - cols]) * 0.6;
        if (gx * gx + gy * gy > (EDGE_STRENGTH / o.edges) ** 2 && v > 0.12) grid.glyph[i] = edgeGlyph(gx, gy);
      }
      const p = from * 4;
      if (o.color === 'source') grid.style[i] = Style.rgb(data[p], data[p + 1], data[p + 2]);
      else {
        const hot = o.color === 'palette' && (o.encoded ? data[p] - data[p + 1] > 24 : data[p] - Math.max(data[p + 1], data[p + 2]) > 46);
        grid.style[i] = hot ? Style.accent(v * 0.9 + 0.08) : Style.ramp(v * 0.95 + 0.05);
      }
    }
  }

  #buildCurve({ brightness, contrast, gamma, invert }) {
    const key = `${brightness}|${contrast}|${gamma}|${invert}`;
    if (key === this.curveKey) return;
    this.curveKey = key;
    for (let i = 0; i < 256; i++) {
      let v = (i / 255) ** (1 / gamma);
      v = (v - 0.5) * contrast + 0.5 + brightness;
      v = v < 0 ? 0 : v > 1 ? 1 : v;
      this.curve[i] = invert ? 1 - v : v;
    }
  }
}
