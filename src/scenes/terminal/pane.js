import { glyphIndex } from '../../render/charset.js';

/** A rectangle of a GlyphGrid with its own origin. Writes outside it are dropped. */
export class Pane {
  constructor(grid, left, top, cols, rows) {
    Object.assign(this, { grid, left, top, cols, rows });
  }

  put(col, row, glyph, style) {
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) return;
    this.grid.put(this.left + col, this.top + row, glyph, style);
  }

  text(col, row, text, style) {
    for (const ch of text) this.put(col++, row, glyphIndex(ch), style);
  }

  fill(row, style) {
    for (let c = 0; c < this.cols; c++) this.put(c, row, 0, style);
  }
}
