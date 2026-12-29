import { css } from '../../palette/palette-manager.js';

const WORDS = ['破損', '信号断', '同期不能', '検出', '故障', 'NO SIGNAL', 'SENPAI//', 'ERR 0x7F', 'CORRUPT', 'ﾉｲｽﾞ', '通信途絶'];
const DEBRIS = [...'█▓▒░#%&$@/\\|<>_=+?!ｱｶｻﾀﾅﾊﾏﾔﾗﾜ破損錯誤零無'];
const HEAVY = '900 100px "Arial Black", "Yu Gothic", "Meiryo", "Noto Sans CJK JP", sans-serif';

/**
 * Seeded poster in a 1920x1080 space, stored as data so it can be redrawn in new colours or
 * at a new size without changing. Everything snaps to an 8-column, 12-row grid.
 */
export function createComposition(rng, density) {
  const items = [];
  const place = (w, h) => ({ x: rng.int(0, 8 - w) * 240, y: rng.int(0, 12 - h) * 90, w: w * 240, h: h * 90 });

  const slabs = Math.round(3 + density * 7);
  for (let i = 0; i < slabs; i++) {
    items.push({ kind: 'slab', ...place(rng.int(1, 5), rng.int(1, 4)), color: rng.pick(['dim', 'dim', 'base', 'bright', 'accent']) });
  }
  for (let i = 0; i < Math.round(2 + density * 5); i++) {
    const bars = [];
    for (let x = 0; x < 1; ) {
      const w = rng.pick([0.006, 0.01, 0.018, 0.034]);
      bars.push(x, w);
      x += w + rng.pick([0.006, 0.012, 0.03]);
    }
    items.push({ kind: 'bars', ...place(rng.int(2, 4), rng.int(1, 2)), bars, color: rng.pick(['bright', 'base', 'bg', 'alert']) });
  }
  for (let i = 0; i < Math.round(2 + density * 4); i++) {
    items.push({ kind: 'dither', ...place(rng.int(1, 3), rng.int(1, 4)), size: rng.pick([6, 10, 18, 30]), color: rng.pick(['base', 'bright', 'accent', 'bg']) });
  }
  const words = 2 + Math.round(density * 2);
  for (let i = 0; i < words; i++) {
    items.push({ kind: 'word', ...place(rng.int(3, 6), i === 0 ? 5 : rng.int(1, 3)), text: rng.pick(WORDS), color: i === 0 ? 'bright' : rng.pick(['bg', 'accent', 'bright']) });
  }
  return items;
}

/** Everything except type. Type goes on top and is redrawn more often. */
export function drawShapes(ctx, items, palette, width, height) {
  ctx.setTransform(width / 1920, 0, 0, height / 1080, 0, 0);
  ctx.fillStyle = css(palette.bg);
  ctx.fillRect(0, 0, 1920, 1080);
  for (const it of items) {
    if (it.kind === 'word') continue;
    ctx.fillStyle = css(palette[it.color]);
    DRAW[it.kind](ctx, it);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

/** @param {string[]} texts one string per word item, possibly corrupted */
export function drawWords(ctx, items, texts, palette, width, height) {
  ctx.setTransform(width / 1920, 0, 0, height / 1080, 0, 0);
  items.filter((it) => it.kind === 'word').forEach((it, i) => {
    ctx.fillStyle = css(palette[it.color]);
    drawWord(ctx, it, texts[i]);
  });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

/** Swaps, repeats and drops characters. Amount 0 returns the text unchanged. */
export function corruptText(text, amount, rng) {
  let out = '';
  for (const ch of text) {
    if (!rng.chance(amount * 0.7)) out += ch;
    else {
      const kind = rng.next();
      if (kind < 0.6) out += rng.pick(DEBRIS);
      else if (kind < 0.85) out += ch + ch;
    }
  }
  return out || rng.pick(DEBRIS);
}

const DRAW = {
  slab: (ctx, it) => ctx.fillRect(it.x, it.y, it.w, it.h),
  bars(ctx, it) {
    for (let i = 0; i < it.bars.length; i += 2) ctx.fillRect(it.x + it.bars[i] * it.w, it.y, it.bars[i + 1] * it.w, it.h);
  },
  dither(ctx, it) {
    ctx.beginPath();
    for (let row = 0, y = 0; y < it.h; y += it.size, row++) {
      for (let x = (row % 2) * it.size; x < it.w; x += it.size * 2) ctx.rect(it.x + x, it.y + y, it.size, it.size);
    }
    ctx.fill();
  },
};

/** Type is stretched to fill its box, like a printer that lost its margins. */
function drawWord(ctx, it, text) {
  ctx.save();
  ctx.font = HEAVY;
  ctx.textBaseline = 'alphabetic';
  const m = ctx.measureText(text);
  const inkW = Math.max(1, m.actualBoundingBoxRight + m.actualBoundingBoxLeft);
  const inkH = Math.max(12, m.actualBoundingBoxAscent + m.actualBoundingBoxDescent);
  ctx.translate(it.x, it.y);
  ctx.scale(it.w / inkW, it.h / inkH);
  ctx.fillText(text, m.actualBoundingBoxLeft, m.actualBoundingBoxAscent);
  ctx.restore();
}
