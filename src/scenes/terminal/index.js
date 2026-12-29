import { GlyphGrid, Style } from '../../render/glyph-grid.js';
import { CellFx } from '../../render/cell-fx.js';
import { KANA_INDICES, glyphIndices } from '../../render/charset.js';
import { css } from '../../palette/palette-manager.js';
import { Rng, deriveSeed, formatSeed } from '../../core/rng.js';
import { Role, parseAnsi } from './ansi.js';
import { Autopilot } from './autopilot.js';
import { Pane } from './pane.js';
import { Shell } from './shell.js';
import { SidePanels } from './side-panels.js';
import { SimSystem } from './sim-system.js';
import { MAPPING } from './mapping.js';
import { SCHEMA } from './schema.js';

const STEP = 1 / 30;
const AUTOPILOT_DELAY = 5;
const CORRUPTION = [...glyphIndices('#%&/\\?!<>[]{}░▒▓█'), ...KANA_INDICES];

class TerminalScene {
  constructor({ seed, palette, params, stageName }) {
    this.seed = seed;
    this.palette = palette;
    this.stageName = stageName;
    this.cell = params.cell;
    this.panelsOn = params.panels;
    this.grid = new GlyphGrid(palette);
    this.rng = new Rng(deriveSeed(seed, 'terminal'));
    this.fx = new CellFx(new Rng(deriveSeed(seed, 'fx')), CORRUPTION);
    this.sim = new SimSystem(new Rng(deriveSeed(seed, 'system')), stageName);
    this.pilot = new Autopilot(new Rng(deriveSeed(seed, 'pilot')));
    this.shell = null;
    this.focused = false;
    this.idle = 0;
    this.time = 0;
    this.stepDebt = 0;
    this.flash = 0;
    this.jolt = 0;
  }

  resize(width, height) {
    this.width = width;
    this.height = height;
    this.grid.resize(width, height, (this.cell * height) / 1080);
    const { cols, rows } = this.grid;
    const mainCols = this.panelsOn ? Math.floor(cols * 0.63) : cols - 2;
    this.main = new Pane(this.grid, 1, 1, mainCols - 1, rows - 1);
    this.side = this.panelsOn ? new Pane(this.grid, mainCols + 2, 1, cols - mainCols - 3, rows - 1) : null;
    this.panels = this.side && new SidePanels(new Rng(deriveSeed(this.seed, 'panels')), this.side.cols, this.side.rows);
    this.fx.resize(cols * rows);
    this.rowShift = new Float32Array(rows);
    // The bottom row of the pane belongs to the prompt.
    if (this.shell) {
      this.shell.resize(this.main.cols, this.main.rows - 1);
      // A full-pane program sized its state for the old pane.
      if (this.shell.program?.fullscreen) this.shell.interrupt();
    } else {
      this.shell = new Shell({ rng: this.rng, sim: this.sim, stageName: this.stageName, seed: this.seed, cols: this.main.cols, rows: this.main.rows - 1, boot: true, onBurst: (s) => this.beat(s) });
    }
  }

  /** Typed input. Called only while the user has handed the keyboard to this scene. */
  key(event) {
    this.idle = 0;
    this.shell.key(event);
  }

  setFocus(focused) {
    this.focused = focused;
    this.idle = 0;
    if (focused) {
      this.shell.interrupt();
      this.shell.input = '';
    }
    if (!focused) this.pilot.typing = '';
    this.shownSecond = -1; // redraw the header
  }

  /** Discrete hit: flash, sideways jolt and an entry in the log. */
  beat(strength) {
    this.flash = Math.max(this.flash, strength);
    this.jolt = Math.max(this.jolt, strength);
    const { shell } = this;
    if (shell.program && !shell.program.fullscreen && !this.focused) shell.writeLog(true);
  }

  update(frame, p) {
    if (p.cell !== this.cell || p.panels !== this.panelsOn) {
      this.cell = p.cell;
      this.panelsOn = p.panels;
      this.resize(this.width, this.height);
    }
    this.stepDebt += frame.dt;
    while (this.stepDebt >= STEP) {
      this.stepDebt -= STEP;
      this.#step(frame, p);
    }
  }

  #step(frame, p) {
    this.time += STEP;
    this.sim.step(STEP, frame.signal);
    this.shell.step(STEP, p);
    this.idle += STEP;
    if (p.autopilot && !this.focused && this.idle > (this.shell.history.length ? AUTOPILOT_DELAY : 0)) this.pilot.step(STEP, this.shell);
    this.panels?.step(STEP, p);
    this.fx.step(p.corrupt, p.sparkle);
    this.flash *= 0.8;
    this.jolt *= 0.84;
    const { rowShift, rng } = this;
    const strength = p.distort + this.jolt * 0.35;
    for (let r = 0; r < rowShift.length; r++) {
      const torn = rng.chance(strength * 0.09) ? rng.range(-1, 1) * strength * 9 : 0;
      rowShift[r] = torn || rowShift[r] * 0.75;
    }
  }

  render(ctx, frame, p) {
    const { grid, shell } = this;
    grid.glyph.fill(0);
    grid.style.fill(0);
    if (shell.program?.fullscreen) shell.program.draw(this.main, this.sim);
    else this.#drawShell(p);
    this.panels?.draw(this.side, this.sim, p);
    this.#drawHeader();
    this.fx.apply(grid, true);
    this.#present(ctx, p);
  }

  #drawHeader() {
    const second = Math.floor(this.time);
    if (second !== this.shownSecond) {
      this.shownSecond = second;
      const clock = new Date(second * 1000).toISOString().slice(11, 19);
      this.header = glyphIndices(` ${this.stageName.upper}//VISUALS   ascii//core   tty1   seed ${formatSeed(this.seed)}   up ${clock}${this.focused ? '   INPUT' : ''} `);
    }
    const style = this.focused ? Style.INVERSE_ACCENT : Style.INVERSE;
    for (let c = 0; c < this.grid.cols; c++) this.grid.put(c, 0, 0, style);
    this.grid.write(0, 0, this.header, style);
  }

  #drawShell(p) {
    const { shell, main, time } = this;
    const { buffer } = shell;
    const inUse = buffer.count;
    for (let r = 0; r < inUse; r++) {
      const line = buffer.at(r);
      const heat = Math.exp(-(shell.time - line.born) * 2.2) * p.heat + this.flash * 0.35;
      // Tint recolours a share of the lines; the share is stable per line, so it does not flicker.
      const tinted = ((line.id * 0.618034) % 1) < p.tint;
      const depth = 0.82 + 0.18 * (r / inUse);
      const hit = this.flash > 0.3 && (line.id * 7) % 11 === 0;
      for (let c = 0; c < main.cols; c++) {
        if (line.glyph[c] || line.role[c]) main.put(c, r, line.glyph[c], hit ? Style.INVERSE_ACCENT : cellStyle(line.role[c], heat, depth, tinted, c, time));
      }
    }
    if (!shell.ready) return;
    let col = 0;
    parseAnsi(`${shell.prompt()}${shell.input.slice(-(main.cols - 20))}`, (glyph, role) => main.put(col++, inUse, glyph, cellStyle(role, 0.2, 1, false, col, time)));
    if (time % 1 < 0.55 || !this.focused) main.put(col, inUse, 0, this.focused ? Style.INVERSE_ACCENT : Style.INVERSE);
  }

  /** Places the glyph layer on the stage row by row, so rows can slip sideways. */
  #present(ctx, p) {
    const layer = this.grid.render();
    const { cellH, cellW, rows } = this.grid;
    const wave = p.distort * p.distort;
    if (wave < 0.0005 && this.jolt < 0.02) return void ctx.drawImage(layer, 0, 0);
    ctx.fillStyle = css(this.palette.bg);
    ctx.fillRect(0, 0, this.width, this.height);
    for (let r = 0; r < rows; r++) {
      const y = r * cellH;
      const h = Math.min(cellH, this.height - y);
      if (h <= 0) break;
      const swell = Math.sin(r * 0.21 + this.time * 2.3) * Math.sin(r * 0.047 - this.time * 0.9) * wave * 14;
      ctx.drawImage(layer, 0, y, this.width, h, Math.round((swell + this.rowShift[r]) * cellW), y, this.width, h);
    }
  }

  /** For stills: same moment, other size. */
  rescale(scale) {
    this.width = Math.round(this.width * scale);
    this.height = Math.round(this.height * scale);
    this.grid.rescale(scale);
  }

  destroy() {
    this.grid = this.shell = null;
  }
}

function cellStyle(role, heat, depth, tinted, col, time) {
  switch (role) {
    case Role.ALERT: return Style.ALERT;
    case Role.INVERSE: return Style.INVERSE;
    case Role.ACCENT: return tinted ? Style.ramp(0.95) : Style.accent((0.66 + heat * 0.4) * depth);
    case Role.CYCLE: return Style.accent(0.65 + 0.35 * Math.sin(col * 0.5 - time * 7));
    default: {
      const level = ((role === Role.DIM ? 0.5 : role === Role.BRIGHT ? 0.97 : 0.78) + heat * 0.4) * depth;
      return tinted ? Style.accent(level * 0.8) : Style.ramp(level);
    }
  }
}

export default {
  id: 'terminal',
  code: 'ASCII//CORE',
  title: 'TERMINAL',
  jp: '端末',
  defaultPalette: 'phosphor',
  interactive: true,
  usesName: true,
  schema: SCHEMA,
  mapping: MAPPING,
  create: (env) => new TerminalScene(env),
};
