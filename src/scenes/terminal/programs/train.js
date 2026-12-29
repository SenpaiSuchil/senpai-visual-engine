import { Style } from '../../../render/glyph-grid.js';

const TRAIN = [
  '      ▄▄      ░░▒▒                                                   ',
  '      ██  ▄▄                                                         ',
  ' ▄▄▄▄▄██▄▄██▄▄┌──────┐ ┌────────────────────┐ ┌────────────────────┐ ',
  '▐█████████████│ ｾﾝﾊﾟｲ│ │ ▄▄▄  ▄▄▄  ▄▄▄  ▄▄▄ │ │ ▄▄▄  ▄▄▄  ▄▄▄  ▄▄▄ │ ',
  '▐█████████████│▄▄▄▄▄▄│═│ ███  ███  ███  ███ │═│ ███  ███  ███  ███ │ ',
  '/▀(O)=(O)=(O)▀└(O)(O)┘ └─(O)(O)──────(O)(O)─┘ └─(O)(O)──────(O)(O)─┘ ',
];

export class Train {
  fullscreen = true;
  x = null;

  step(dt, term) {
    this.x ??= term.cols;
    this.x -= dt * 34;
    if (this.x < -TRAIN[0].length) this.finished = true;
  }

  draw(pane) {
    const top = Math.floor(pane.rows / 2) - 3;
    const x = Math.floor(this.x ?? pane.cols);
    TRAIN.forEach((line, i) => pane.text(x, top + i, line, i < 2 ? Style.ramp(0.6) : i === 5 ? Style.accent(0.7) : Style.ramp(0.95)));
    for (let c = 0; c < pane.cols; c++) pane.text(c, top + TRAIN.length, '═', Style.ramp(0.4));
  }
}
