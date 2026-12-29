import { parseAnsi } from './ansi.js';

/** Fixed ring of text rows. Rows are reused, so scrolling allocates nothing. */
export class ScreenBuffer {
  constructor(cols, rows) {
    this.cols = cols;
    this.rows = rows;
    this.lines = Array.from({ length: rows }, () => ({ glyph: new Uint8Array(cols), role: new Uint8Array(cols), born: -99, id: 0 }));
    this.head = 0;
    this.count = 0;
    this.serial = 0;
  }

  /** Row r counted from the oldest visible line. */
  at(r) {
    return this.lines[(this.head + r) % this.rows];
  }

  clear() {
    for (const line of this.lines) this.#blank(line, -99);
    this.head = 0;
    this.count = 0;
  }

  /** Appends text, wrapping at the right edge unless clip is set. */
  push(text, time, clip = false) {
    let line = this.#next(time);
    let col = 0;
    parseAnsi(text, (glyph, role) => {
      if (col >= this.cols) {
        if (clip) return;
        line = this.#next(time);
        col = 0;
      }
      line.glyph[col] = glyph;
      line.role[col++] = role;
    });
    return line;
  }

  #next(time) {
    let line;
    if (this.count < this.rows) line = this.at(this.count++);
    else {
      line = this.lines[this.head];
      this.head = (this.head + 1) % this.rows;
    }
    this.#blank(line, time);
    line.id = ++this.serial;
    return line;
  }

  #blank(line, time) {
    line.glyph.fill(0);
    line.role.fill(0);
    line.born = time;
  }
}
