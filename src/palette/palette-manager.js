import { PALETTES, ROLES } from './palettes.js';
import { labToRgb, parseHex, rgbToLab, shiftColor } from './color.js';
import { Emitter } from '../core/emitter.js';

const FADE_SECONDS = 0.8;
const BODY_DEGREES = 26;
const ACCENT_DEGREES = 48;
const CHROMA_RANGE = 0.3;

export const css = (rgb) => `rgb(${rgb[0] | 0},${rgb[1] | 0},${rgb[2] | 0})`;

export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

const unit = (v) => (Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0);

/** Small departures from a palette: each value is -1..1. Null means the original colours. */
export const createVariation = (rng) => ({ body: rng.range(-1, 1), accent: rng.range(-1, 1), chroma: rng.range(-1, 1) });

function resolve(id, variation) {
  const palette = PALETTES.find((p) => p.id === id);
  return Object.fromEntries(ROLES.map((role) => {
    const rgb = parseHex(palette[role]);
    if (!variation || role === 'alert') return [role, rgb]; // alerts must stay recognisable
    const turn = role === 'accent' ? unit(variation.accent) * ACCENT_DEGREES : unit(variation.body) * BODY_DEGREES;
    return [role, shiftColor(rgb, turn, 1 + unit(variation.chroma) * CHROMA_RANGE)];
  }));
}

/**
 * `current` is a stable object whose colours ease toward the selected palette, through OKLab so
 * that fades do not pass through grey mud. Its `version` changes whenever a colour does; scenes
 * compare it to know when to re-tint.
 */
export class PaletteManager extends Emitter {
  constructor() {
    super();
    this.current = { version: 0 };
    this.from = {};
    this.to = {};
    this.select(PALETTES[0].id, { instant: true });
  }

  select(id, { instant = false, variation = null } = {}) {
    if (!this.has(id)) return;
    this.selected = id;
    this.target = resolve(id, variation);
    for (const role of ROLES) {
      this.from[role] = rgbToLab(this.current[role] ?? this.target[role]);
      this.to[role] = rgbToLab(this.target[role]);
      this.current[role] ??= [0, 0, 0];
    }
    this.progress = 0;
    if (instant) this.update(FADE_SECONDS);
    this.emit('select', { id, varied: variation !== null, accent: css(this.target.accent), bg: css(this.target.bg) });
  }

  get ids() {
    return PALETTES.map((p) => p.id);
  }

  has(id) {
    return PALETTES.some((p) => p.id === id);
  }

  update(dt) {
    if (this.progress >= 1) return;
    this.progress = Math.min(1, this.progress + dt / FADE_SECONDS);
    const t = this.progress * this.progress * (3 - 2 * this.progress);
    for (const role of ROLES) {
      const a = this.from[role];
      const b = this.to[role];
      const out = this.current[role];
      if (this.progress === 1) for (let i = 0; i < 3; i++) out[i] = this.target[role][i];
      else labToRgb(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, out);
    }
    this.current.version++;
  }
}
