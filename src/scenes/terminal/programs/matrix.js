import { Style } from '../../../render/glyph-grid.js';
import { KANA_INDICES, glyphIndices } from '../../../render/charset.js';

const POOL = [...KANA_INDICES, ...glyphIndices('0123456789Z:."=*+<>')];

export class Matrix {
  fullscreen = true;
  columns = null;

  step(dt, term, params) {
    const { rng, cols, rows } = term;
    if (!this.columns) {
      this.columns = Array.from({ length: cols }, () => ({ y: rng.range(-rows, rows), speed: rng.range(6, 26), tail: rng.int(6, rows) }));
      this.cells = Uint8Array.from({ length: cols * rows }, () => rng.pick(POOL));
    }
    const pace = 0.6 + params.rate / 14;
    for (const c of this.columns) {
      c.y += c.speed * pace * dt;
      if (c.y - c.tail > rows) {
        c.y = rng.range(-10, 0);
        c.speed = rng.range(6, 26);
        c.tail = rng.int(6, rows);
      }
    }
    for (let i = 0; i < 60; i++) this.cells[rng.int(0, this.cells.length - 1)] = rng.pick(POOL);
  }

  key(key) {
    return key === 'q';
  }

  draw(pane) {
    if (!this.columns) return;
    for (let c = 0; c < pane.cols; c++) {
      const { y, tail } = this.columns[c];
      const top = Math.floor(y);
      for (let r = Math.max(0, top - tail); r <= Math.min(pane.rows - 1, top); r++) {
        const age = (top - r) / tail;
        pane.put(c, r, this.cells[r * pane.cols + c], age === 0 ? Style.ramp(1) : age < 0.08 ? Style.accent(0.9) : Style.ramp(0.85 * (1 - age)));
      }
    }
  }
}
