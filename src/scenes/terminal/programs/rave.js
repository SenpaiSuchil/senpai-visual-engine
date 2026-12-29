import { Style } from '../../../render/glyph-grid.js';
import { glyphIndices } from '../../../render/charset.js';

const SHADES = glyphIndices(' ░▒▓█');

/** Interference field. The two emitters wander, so it never settles into a loop. */
export class Rave {
  fullscreen = true;
  t = 0;

  step(dt, term, params) {
    this.t += dt * (0.7 + params.rate / 16);
  }

  key(key) {
    return key === 'q';
  }

  draw(pane) {
    const { t } = this;
    const ax = pane.cols * (0.5 + 0.35 * Math.sin(t * 0.37));
    const ay = pane.rows * (0.5 + 0.35 * Math.cos(t * 0.51));
    const bx = pane.cols * (0.5 + 0.35 * Math.cos(t * 0.29));
    const by = pane.rows * (0.5 + 0.35 * Math.sin(t * 0.43));
    for (let r = 0; r < pane.rows; r++) {
      for (let c = 0; c < pane.cols; c++) {
        const a = Math.hypot((c - ax) * 0.55, r - ay);
        const b = Math.hypot((c - bx) * 0.55, r - by);
        const v = (Math.sin(a * 0.55 - t * 4) + Math.sin(b * 0.55 - t * 3.1)) * 0.25 + 0.5;
        const hot = v > 0.82;
        pane.put(c, r, SHADES[Math.min(4, (v * 5) | 0)], hot ? Style.accent(v) : Style.ramp(v * 0.9));
      }
    }
  }
}
