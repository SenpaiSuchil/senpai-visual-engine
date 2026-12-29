import { Rng, deriveSeed } from '../../../core/rng.js';
import { CHARACTERS, generateCharacter } from './characters.js';
import { EXPRESSIONS, EXPRESSION_IDS, easePose } from './expressions.js';
import { drawEye } from './eye.js';
import { drawBackdrop, drawBody, drawHead, drawMouthAndCheeks, drawWear } from './face.js';
import { createHair, drawBackHair, drawFrontHair } from './hair.js';

const BLINK_SECONDS = 0.2;
const EYE_SCALE = 0.31;

/** An animated vector portrait. Origin is the middle of the face; a unit is 1/1000 of its frame. */
export class Portrait {
  constructor(seed, id) {
    this.id = id;
    const design = new Rng(deriveSeed(seed, `face:${id}`));
    this.look = CHARACTERS[id] ?? generateCharacter(design);
    this.hair = createHair(design, this.look);
    this.rng = new Rng(deriveSeed(seed, 'motion'));
    this.time = 0;
    this.pose = { ...EXPRESSIONS[this.look.rest] };
    this.mood = this.look.rest;
    this.moodUntil = 4;
    this.accentMood = null;
    this.accentUntil = 0;
    this.blinkAt = 1.5;
    this.gaze = { x: 0, y: 0, toX: 0, toY: 0, at: 1 };
  }

  /** A short grimace on a beat; the running expression returns by itself. */
  react(strength) {
    this.accentMood = this.rng.pick(['surprised', 'angry', 'happy', 'void']);
    this.accentUntil = this.time + 0.14 + strength * 0.22;
  }

  step(dt, { expression, motion }) {
    const { rng, gaze } = this;
    this.time += dt;
    if (this.time > this.blinkAt + BLINK_SECONDS) this.blinkAt = this.time + (rng.chance(0.2) ? 0.1 : rng.range(1.8, 5.5));
    if (this.time > gaze.at) {
      gaze.toX = rng.range(-1, 1);
      gaze.toY = rng.range(-0.7, 0.8);
      gaze.at = this.time + rng.range(0.6, 3.2);
    }
    gaze.x += (gaze.toX * motion - gaze.x) * 0.28;
    gaze.y += (gaze.toY * motion - gaze.y) * 0.28;
    if (this.time > this.moodUntil) {
      this.mood = rng.chance(0.45) ? this.look.rest : rng.pick(EXPRESSION_IDS);
      this.moodUntil = this.time + rng.range(2.5, 7);
    }
    const accented = this.time < this.accentUntil;
    const id = accented ? this.accentMood : expression === 'auto' ? this.mood : expression;
    easePose(this.pose, EXPRESSIONS[id], accented ? 0.6 : 0.2);
  }

  draw(ctx, { motion, glint }) {
    const { look, hair, time } = this;
    const sway = Math.sin(time * 0.8) * motion;
    drawBackdrop(ctx, look);
    ctx.save();
    ctx.translate(sway * 9, Math.sin(time * 1.1) * 6 * motion);
    drawBackHair(ctx, look, hair, sway);
    drawBody(ctx, look);
    ctx.rotate(Math.sin(time * 0.53) * 0.035 * motion);
    drawHead(ctx, look);
    drawWear(ctx, look, 'skin');
    drawMouthAndCheeks(ctx, this.pose);
    const phase = (time - this.blinkAt) / BLINK_SECONDS;
    const lid = phase > 0 && phase < 1 ? 1 - Math.sin(phase * Math.PI) : 1;
    const pose = lid < 1 ? { ...this.pose, open: this.pose.open * lid } : this.pose;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 90, 28);
      ctx.scale(EYE_SCALE, EYE_SCALE);
      drawEye(ctx, side, look, pose, this.gaze, glint);
      ctx.restore();
    }
    drawFrontHair(ctx, look, hair, sway);
    drawWear(ctx, look, 'top');
    ctx.restore();
  }
}
