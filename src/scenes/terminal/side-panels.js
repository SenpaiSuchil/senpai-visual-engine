import { Style } from '../../render/glyph-grid.js';
import { glyphIndex, glyphIndices, KANA_INDICES } from '../../render/charset.js';
import { NET_HISTORY } from './sim-system.js';

const HEX = glyphIndices('0123456789abcdef');
const SHADES = glyphIndices(' ░▒▓█');
const FULL = glyphIndex('█');
const LOW = glyphIndex('▄');
const EMPTY = glyphIndex('░');

/** Right-hand column: monitor, processes, hex stream and memory map. */
export class SidePanels {
  constructor(rng, cols, rows) {
    this.rng = rng;
    this.cols = cols;
    this.rows = rows;
    this.bytesPerRow = Math.max(4, Math.floor((cols - 7) / 3));
    this.procRows = Math.min(8, Math.max(0, Math.floor((rows - 16) * 0.22)));
    this.hexTop = 16 + this.procRows + 1;
    this.hexRows = Math.max(0, Math.floor((rows - this.hexTop) * 0.55));
    this.memTop = this.hexTop + this.hexRows + 1;
    this.address = 0x4000;
    this.first = 0;
    this.debt = 0;
    this.bytes = Uint8Array.from({ length: this.bytesPerRow * this.hexRows }, () => rng.int(0, 255));
    this.heat = new Float32Array(this.bytes.length);
    this.memory = Float32Array.from({ length: cols * Math.max(0, rows - this.memTop) }, () => (rng.chance(0.55) ? rng.next() : 0));
  }

  step(dt, p) {
    const { rng, heat, bytes, memory, bytesPerRow } = this;
    for (let i = 0; i < heat.length; i++) heat[i] *= 0.9;
    this.debt += p.rate * 0.5 * dt;
    while (this.debt >= 1 && this.hexRows) {
      this.debt--;
      for (let b = 0; b < bytesPerRow; b++) {
        const i = this.first * bytesPerRow + b;
        bytes[i] = rng.int(0, 255);
        heat[i] = rng.chance(0.3) ? 1 : 0.2;
      }
      this.first = (this.first + 1) % this.hexRows;
      this.address = (this.address + bytesPerRow) & 0xffff;
    }
    for (let n = Math.round(p.churn * 10); n > 0 && memory.length; n--) {
      const start = rng.int(0, memory.length - 1);
      const value = rng.chance(0.5) ? rng.next() : 0;
      const end = Math.min(memory.length, start + rng.int(2, 14));
      for (let i = start; i < end; i++) memory[i] = value;
    }
  }

  draw(pane, sim, p) {
    this.#monitor(pane, sim);
    pane.text(0, 14, '  PID  CPU  COMMAND', Style.accent(0.7));
    for (let i = 0; i < this.procRows; i++) {
      const proc = sim.processes[i];
      pane.text(0, 15 + i, `${String(proc.pid).padStart(5)}${proc.cpu.toFixed(1).padStart(5)}`, Style.ramp(0.6));
      pane.text(12, 15 + i, proc.command.slice(0, this.cols - 12), Style.ramp(0.8));
    }
    this.#hex(pane, p);
    for (let i = 0; i < this.memory.length; i++) {
      const v = this.memory[i];
      const kana = v > 0.9;
      pane.put(i % this.cols, this.memTop + Math.floor(i / this.cols), kana ? KANA_INDICES[i % KANA_INDICES.length] : SHADES[Math.min(4, (v * 5.5) | 0)], kana ? Style.accent(0.7) : Style.ramp(0.2 + v * 0.42));
    }
  }

  #monitor(pane, sim) {
    const width = this.cols - 10;
    const bar = (row, label, value, text) => {
      pane.text(0, row, label, Style.ramp(0.62));
      for (let i = 0; i < width; i++) {
        const on = i < value * width;
        pane.put(5 + i, row, on ? FULL : EMPTY, on ? (value > 0.85 ? Style.ALERT : Style.ramp(0.45 + (i / width) * 0.4)) : Style.ramp(0.18));
      }
      pane.text(this.cols - 4, row, text.padStart(4), Style.ramp(0.8));
    };
    for (let i = 0; i < 8; i++) bar(1 + i, `CPU${i}`, sim.cores[i], `${Math.round(sim.cores[i] * 100)}%`);
    const { memory: m, net } = sim;
    bar(9, 'MEM', m.used / m.total, `${m.used.toFixed(0)}G`);
    bar(10, 'SWP', m.swap / m.swapTotal, `${m.swap.toFixed(1)}G`);
    pane.text(0, 11, 'NET', Style.ramp(0.62));
    for (let i = 0; i < width; i++) {
      // Two rows tall, half a cell per step.
      const v = net.history[(net.cursor + NET_HISTORY - 1 - ((width - 1 - i) % NET_HISTORY)) % NET_HISTORY] * 4;
      pane.put(5 + i, 11, v > 3 ? FULL : v > 2 ? LOW : 0, Style.accent(0.75));
      pane.put(5 + i, 12, v > 1 ? FULL : LOW, Style.accent(0.55));
    }
    pane.text(this.cols - 4, 12, `${net.rx.toFixed(0)}M`.padStart(4), Style.ramp(0.8));
  }

  #hex(pane, p) {
    for (let r = 0; r < this.hexRows; r++) {
      const address = (this.address + r * this.bytesPerRow) & 0xffff;
      const row = this.hexTop + r;
      for (let d = 0; d < 4; d++) pane.put(d, row, HEX[(address >> (12 - d * 4)) & 15], Style.ramp(0.36));
      for (let b = 0; b < this.bytesPerRow; b++) {
        const i = ((this.first + r) % this.hexRows) * this.bytesPerRow + b;
        const heat = this.heat[i] * p.heat;
        const style = heat > 0.35 ? Style.accent(heat) : Style.ramp(0.36 + (this.bytes[i] / 255) * 0.36);
        pane.put(6 + b * 3, row, HEX[this.bytes[i] >> 4], style);
        pane.put(7 + b * 3, row, HEX[this.bytes[i] & 15], style);
      }
    }
  }
}
