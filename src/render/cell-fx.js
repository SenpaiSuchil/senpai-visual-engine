import { Style } from './glyph-grid.js';

const SPARKS = [Style.accent(1), Style.ramp(0.9), Style.ramp(1)];

/**
 * Short-lived per-cell disturbances on top of a finished GlyphGrid:
 * corruption swaps the character, sparkle lifts the brightness.
 */
export class CellFx {
  constructor(rng, pool) {
    this.rng = rng;
    this.pool = pool;
  }

  resize(cells) {
    this.alt = new Uint8Array(cells);
    this.altLife = new Uint8Array(cells);
    this.sparkLife = new Uint8Array(cells);
  }

  /** Call at a fixed 30 Hz. Amounts are 0..1. */
  step(corrupt, sparkle) {
    const { rng, alt, altLife, sparkLife, pool } = this;
    const n = altLife.length;
    for (let i = 0; i < n; i++) {
      if (altLife[i]) altLife[i]--;
      if (sparkLife[i]) sparkLife[i]--;
    }
    for (let k = Math.round(n * corrupt * corrupt * 0.06); k > 0; k--) {
      const i = rng.int(0, n - 1);
      alt[i] = rng.pick(pool);
      altLife[i] = rng.int(2, 6);
    }
    for (let k = Math.round(n * sparkle * sparkle * 0.09); k > 0; k--) sparkLife[rng.int(0, n - 1)] = 3;
  }

  /** @param {boolean} skipBlank leave empty cells empty */
  apply(grid, skipBlank) {
    const { glyph, style } = grid;
    for (let i = 0; i < glyph.length; i++) {
      if (skipBlank && glyph[i] === 0) continue;
      if (this.altLife[i]) glyph[i] = this.alt[i];
      if (this.sparkLife[i]) style[i] = SPARKS[this.sparkLife[i] - 1];
    }
  }
}
