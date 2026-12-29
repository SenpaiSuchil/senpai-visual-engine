import { Rng, deriveSeed } from '../../core/rng.js';
import { GlitchPass } from '../../render/glitch-pass.js';
import { PixelSorter } from '../../render/pixel-sort.js';
import { renderFallback } from './fallback.js';
import { Picture } from './picture.js';
import { MAPPING } from './mapping.js';
import { SCHEMA } from './schema.js';

const STEP = 1 / 60;
const TEARS = 6;
const BANDS = 26;
const FOREVER = 30;

class GlitchScene {
  constructor({ seed, palette, params, media, stageName, words }) {
    this.palette = palette;
    this.pass = GlitchPass.get();
    this.rng = new Rng(deriveSeed(seed, 'motion'));
    this.sorter = new PixelSorter(new Rng(deriveSeed(seed, 'sort')));
    this.picture = new Picture({ seed, palette, media, stageName, words }, params.words);
    this.picture.compose(params.density);
    this.tearLife = new Float32Array(TEARS);
    this.tears = new Float32Array(TEARS * 4);
    this.tearCursor = 0;
    this.bands = new Float32Array(BANDS);
    this.time = 0;
    this.age = 0;
    this.tick = seed % 9973;
    this.fine = seed % 7919;
    this.stepDebt = 0;
    this.eventDebt = 0;
    this.fineDebt = 0;
    this.burst = 0;
    this.uniforms = {};
    this.sortDue = true;
  }

  resize(width, height) {
    this.width = width;
    this.height = height;
    this.picture.resize(width, height);
  }

  /** Discrete hit: several tears at once, a surge in the block effects, sometimes a new poster. */
  beat(strength) {
    this.burst = Math.max(this.burst, strength);
    this.tick++;
    for (let i = 0; i < 1 + Math.round(strength * 3); i++) this.#tear(0.35 + strength * 0.65);
    if (this.rng.chance(strength * 0.12)) this.recompose = true;
  }

  update(frame, p) {
    this.stepDebt += frame.dt;
    while (this.stepDebt >= STEP) {
      this.stepDebt -= STEP;
      this.#step(p);
    }
  }

  #step(p) {
    const { rng } = this;
    this.time += STEP;
    this.age += STEP;
    this.burst *= 0.9;
    if (this.picture.takeCue()) this.age = 0; // a word just asked for stays its full time
    if ((p.hold < FOREVER && this.age > p.hold) || this.recompose || Math.abs(p.density - this.picture.density) > 0.04) {
      this.age = 0;
      this.recompose = false;
      this.picture.compose(p.density);
      this.sortDue = true;
    }
    this.eventDebt += p.rate * STEP;
    while (this.eventDebt >= 1) {
      this.eventDebt--;
      this.tick++;
      if (rng.chance(p.tear)) this.#tear(p.tear);
      this.picture.corrupt(p.typo);
      for (let i = 0; i < BANDS; i++) this.bands[i] = rng.chance(p.displace * 0.55) ? rng.range(-0.5, 0.5) : 0;
      this.sortDue = true;
    }
    this.fineDebt += STEP;
    if (this.fineDebt > 1 / 24) {
      this.fineDebt = 0;
      this.fine++;
    }
    for (let i = 0; i < TEARS; i++) {
      this.tearLife[i] -= STEP;
      if (this.tearLife[i] <= 0) this.tears[i * 4 + 1] = 0;
    }
  }

  #tear(strength) {
    const { rng } = this;
    const i = this.tearCursor;
    this.tearCursor = (i + 1) % TEARS;
    const h = rng.pick([0.02, 0.06, 0.14, 0.3]);
    this.tears.set([rng.range(0, 1 - h), h, rng.range(-0.5, 0.5) * strength, rng.range(-0.12, 0.12) * strength], i * 4);
    this.tearLife[i] = rng.range(0.05, 0.28);
  }

  render(ctx, frame, p) {
    const { picture, pass, sorter, palette, uniforms: u } = this;
    // After rescale the picture is new but its content is not, so the sorted streaks stay.
    const changed = picture.refresh(p) && !this.rescaled;
    this.rescaled = false;
    if (!pass?.available) return renderFallback(ctx, picture.canvas, this.tears, this.bands, palette, p);

    if (p.sort > 0.01 && (changed || this.sortDue || this.sortAxis !== p.axis)) {
      if (changed || !sorter.pixels || this.sortedVersion !== picture.version) {
        picture.drawSmall(sorter.ctx, p, sorter.canvas.width, sorter.canvas.height);
        sorter.capture();
        this.sortedVersion = picture.version;
      }
      sorter.sort(p.sort, p.axis);
      this.sortAxis = p.axis;
      this.sortDue = false;
    }
    pass.upload(0, picture.canvas, this, picture.version);
    pass.upload(1, sorter.output, this, sorter.version);

    u.uTime = this.time;
    u.uTick = this.tick;
    u.uFine = this.fine;
    u.uTint = p.source === 'image' && picture.media.image ? p.tint : 0;
    u.uWarp = p.warp;
    u.uDisplace = p.displace;
    u.uBlocks = p.blocks > 0 ? Math.min(1, p.blocks + this.burst * 0.4) : 0;
    u.uFragment = p.fragment;
    u.uSortOn = p.sort > 0.01 ? 1 : 0;
    u.uRgb = p.rgb > 0 ? Math.min(1, p.rgb + this.burst * 0.3) : 0;
    u.uAberration = p.aberration;
    u.uNoise = p.noise;
    u.uDust = p.dust;
    u.uScan = p.scan;
    u.uFlicker = p.flicker;
    u.uTears = this.tears;
    u.uBg = palette.bg;
    u.uBase = palette.base;
    u.uBright = palette.bright;
    u.uAccent = palette.accent;
    ctx.drawImage(pass.render(this.width, this.height, u), 0, 0);
  }

  /** For stills: same moment, other size. */
  rescale(scale) {
    this.resize(Math.round(this.width * scale), Math.round(this.height * scale));
    this.rescaled = true;
  }

  destroy() {
    this.picture = this.sorter = null;
  }
}

export default {
  id: 'glitch',
  code: 'DIGITAL CORRUPTION',
  title: 'GLITCH//PROTOCOL',
  jp: '破損',
  defaultPalette: 'corrupted',
  acceptsImage: true,
  usesName: true,
  usesWords: true,
  schema: SCHEMA,
  mapping: MAPPING,
  create: (env) => new GlitchScene(env),
};
