import { Style } from '../../../render/glyph-grid.js';
import { glyphIndex } from '../../../render/charset.js';

const BAR = glyphIndex('|');

/** Full-pane process monitor over the simulated system. */
export class Htop {
  fullscreen = true;
  selected = 0;

  step() {}

  key(key) {
    if (key === 'ArrowDown') this.selected++;
    if (key === 'ArrowUp') this.selected--;
    return key === 'q' || key === 'F10';
  }

  draw(pane, sim) {
    const half = Math.floor(pane.cols / 2);
    const meter = (col, row, width, label, value, text) => {
      pane.text(col, row, label, Style.accent(0.7));
      pane.text(col + 4, row, '[', Style.ramp(0.9));
      const inner = width - 7;
      const start = inner - text.length;
      for (let i = 0; i < inner; i++) {
        const on = i < value * inner;
        const style = i >= start ? Style.ramp(0.8) : !on ? Style.ramp(0.3) : i > inner * 0.8 ? Style.ALERT : i > inner * 0.5 ? Style.accent(0.7) : Style.ramp(0.8);
        pane.put(col + 5 + i, row, i >= start ? glyphIndex(text[i - start]) : on ? BAR : 0, style);
      }
      pane.text(col + 5 + inner, row, ']', Style.ramp(0.9));
    };
    for (let i = 0; i < 8; i++) meter(1 + (i > 3 ? half : 0), 1 + (i % 4), half - 1, String(i).padStart(3), sim.cores[i], `${(sim.cores[i] * 100).toFixed(1)}%`);
    const { memory: m } = sim;
    meter(1, 5, half - 1, 'Mem', m.used / m.total, `${m.used.toFixed(1)}G/${m.total}G`);
    meter(1, 6, half - 1, 'Swp', m.swap / m.swapTotal, `${m.swap.toFixed(1)}G/${m.swapTotal}G`);
    pane.text(half + 1, 5, `Load average: ${sim.load.toFixed(2)}`, Style.ramp(0.8));
    pane.text(half + 1, 6, `Uptime: ${sim.uptimeText()}`, Style.ramp(0.8));

    pane.fill(8, Style.INVERSE);
    pane.text(1, 8, '  PID USER       CPU%  MEM%   TIME+  Command', Style.INVERSE);
    const visible = Math.min(sim.processes.length, pane.rows - 10);
    this.selected = Math.max(0, Math.min(visible - 1, this.selected));
    for (let i = 0; i < visible; i++) {
      const p = sim.processes[i];
      const chosen = i === this.selected;
      const row = 9 + i;
      if (chosen) pane.fill(row, Style.INVERSE_ACCENT);
      const style = (normal) => (chosen ? Style.INVERSE_ACCENT : normal);
      const time = `${Math.floor(p.time / 60)}:${(p.time % 60).toFixed(2).padStart(5, '0')}`;
      pane.text(1, row, `${String(p.pid).padStart(5)} ${p.user.padEnd(9)}`, style(Style.ramp(0.6)));
      pane.text(17, row, `${p.cpu.toFixed(1).padStart(5)} ${p.mem.toFixed(1).padStart(5)} ${time.padStart(8)}`, style(p.cpu > 12 ? Style.ALERT : Style.ramp(0.85)));
      pane.text(39, row, p.command, style(Style.ramp(0.95)));
    }
    pane.fill(pane.rows - 1, Style.INVERSE);
    pane.text(1, pane.rows - 1, 'Up/Down select   q quit', Style.INVERSE);
  }
}
