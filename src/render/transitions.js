import { css } from '../palette/palette-manager.js';
import { Rng } from '../core/rng.js';

const ROWS = 40;
const GRID_X = 32;
const GRID_Y = 18;
const FLASH = 0.07;

/** Each draws over the new picture. t runs 0..1, `shot` is the last frame of the old one. */
const TYPES = {
  /** Rows of the old picture slide out, each with its own delay and direction. */
  slices(ctx, shot, t, noise, w, h) {
    const rowH = h / ROWS;
    for (let r = 0; r < ROWS; r++) {
      const local = Math.min(1, Math.max(0, (t - noise[r] * 0.55) / 0.45));
      if (local >= 1) continue;
      const x = (noise[r + ROWS] > 0.5 ? 1 : -1) * local * local * local * w;
      copy(ctx, shot, 0, r / ROWS, 1, 1 / ROWS, x, r * rowH, w, rowH);
    }
  },
  /** Cells flip one by one, flashing in the accent colour first. */
  blocks(ctx, shot, t, noise, w, h, palette) {
    const cw = w / GRID_X;
    const ch = h / GRID_Y;
    ctx.fillStyle = css(palette.accent);
    for (let i = 0; i < GRID_X * GRID_Y; i++) {
      const at = FLASH + noise[i] * (1 - FLASH);
      if (t >= at) continue;
      const c = i % GRID_X;
      const r = Math.floor(i / GRID_X);
      if (t > at - FLASH) ctx.fillRect(Math.floor(c * cw), Math.floor(r * ch), Math.ceil(cw), Math.ceil(ch));
      else copy(ctx, shot, c / GRID_X, r / GRID_Y, 1 / GRID_X, 1 / GRID_Y, c * cw, r * ch, cw, ch);
    }
  },
  /** A bright line sweeps down and drags torn rows with it. */
  scan(ctx, shot, t, noise, w, h, palette) {
    const edge = t * 1.12;
    for (let r = 0; r < ROWS; r++) {
      const y = r / ROWS;
      if (y + 1 / ROWS < edge - 0.12) continue;
      const torn = y < edge ? (noise[r] - 0.5) * (1 - (edge - y) / 0.12) : 0;
      if (y < edge && noise[r + ROWS] < (edge - y) / 0.12) continue;
      copy(ctx, shot, 0, y, 1, 1 / ROWS, torn * w, y * h, w, h / ROWS);
    }
    ctx.fillStyle = css(palette.bright);
    ctx.fillRect(0, edge * h, w, Math.max(2, h / 180));
  },
  /** The old picture collapses into large pixels and the new one resolves out of them. */
  crush(ctx, shot, t, noise, w, h, palette, small) {
    const half = t < 0.5 ? t * 2 : (1 - t) * 2;
    const size = 2 ** Math.round(half * 6.5);
    const sw = Math.max(4, Math.round(w / (size * (h / 1080) + 1)));
    const sh = Math.max(3, Math.round((sw * h) / w));
    small.width = sw;
    small.height = sh;
    small.getContext('2d').drawImage(t < 0.5 ? shot : ctx.canvas, 0, 0, sw, sh);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(small, 0, 0, w, h);
    ctx.imageSmoothingEnabled = true;
  },
};

function copy(ctx, shot, sx, sy, sw, sh, x, y, w, h) {
  const W = shot.width;
  const H = shot.height;
  // Whole pixels on both sides, otherwise seams show between neighbours.
  const top = Math.floor(y);
  const left = Math.floor(x);
  ctx.drawImage(shot, Math.floor(sx * W), Math.floor(sy * H), Math.ceil(sw * W), Math.ceil(sh * H), left, top, Math.ceil(w), Math.ceil(h));
}

export const TRANSITION_IDS = Object.keys(TYPES);

/** Plays from a frozen copy of the outgoing picture, so only one scene is ever alive. */
export class Transition {
  constructor() {
    this.shot = document.createElement('canvas');
    this.small = document.createElement('canvas');
    this.noise = new Float32Array(GRID_X * GRID_Y);
    this.progress = 1;
  }

  /** @param {string} type an id from TRANSITION_IDS, 'random' or 'cut' */
  begin(stage, type, seconds, seed) {
    this.progress = 1;
    if (type === 'cut' || seconds <= 0) return;
    const rng = new Rng(seed);
    this.type = type === 'random' ? rng.pick(TRANSITION_IDS) : type;
    for (let i = 0; i < this.noise.length; i++) this.noise[i] = rng.next();
    this.shot.width = stage.width;
    this.shot.height = stage.height;
    this.shot.getContext('2d').drawImage(stage, 0, 0);
    this.seconds = seconds;
    this.progress = 0;
  }

  render(ctx, dt, palette) {
    if (this.progress >= 1) return;
    this.progress += dt / this.seconds;
    if (this.progress < 1) TYPES[this.type](ctx, this.shot, this.progress, this.noise, ctx.canvas.width, ctx.canvas.height, palette, this.small);
    else this.shot.width = this.shot.height = 1; // free the memory
  }
}
