import { shade } from './tone.js';

/** Seeded lock variations, made once per character so the hair does not boil. */
export function createHair(rng, look) {
  const locks = [];
  const count = { hime: 9, bangs: 8, spikes: 9, parted: 8, curtain: 7 }[look.front];
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count; // 0 left, 1 right
    const x = (t - 0.5) * 390;
    const side = Math.abs(t - 0.5) * 2;
    const jitter = rng.range(-1, 1);
    const lock = { x, width: rng.range(34, 48) };
    if (look.front === 'hime') Object.assign(lock, { tip: x * 1.02, end: side > 0.85 ? 190 : -42 + jitter * 4, flat: true });
    else if (look.front === 'spikes') Object.assign(lock, { tip: x * 1.1 + 50 * jitter, end: -58 + side * 110 + jitter * 34 });
    else if (look.front === 'parted') Object.assign(lock, { tip: x + (t < 0.34 ? -60 : 78), end: -70 + Math.abs(t - 0.34) * 260 + jitter * 16 });
    else if (look.front === 'curtain') Object.assign(lock, { tip: x + (t < 0.5 ? -34 : 34), end: -96 + side * 235 + jitter * 18, width: 46 });
    else Object.assign(lock, { tip: x * 0.96 + jitter * 22, end: -30 + side * side * 130 + jitter * 24 });
    locks.push(lock);
  }
  const crown = Array.from({ length: 13 }, () => rng.range(0, 1));
  const strands = Array.from({ length: 16 }, () => rng.range(-1, 1));
  return { locks, crown, strands };
}

const capPath = (ctx) => {
  ctx.moveTo(-206, 40);
  ctx.bezierCurveTo(-240, -300, 240, -300, 206, 40);
};

export function drawBackHair(ctx, look, hair, sway) {
  const tone = look.hair;
  const dark = tone.v > 120 ? -90 : -26;
  ctx.fillStyle = shade(tone, dark);
  ctx.beginPath();
  capPath(ctx);
  if (look.back === 'long') {
    ctx.bezierCurveTo(250, 240, 270 + sway * 22, 520, 230 + sway * 34, 760);
    ctx.lineTo(-230 + sway * 34, 760);
    ctx.bezierCurveTo(-270 + sway * 22, 520, -250, 240, -206, 40);
  } else if (look.back === 'bob') {
    ctx.bezierCurveTo(246, 150, 236, 230, 176 + sway * 8, 262);
    ctx.lineTo(-176 + sway * 8, 262);
    ctx.bezierCurveTo(-236, 230, -246, 150, -206, 40);
  } else {
    ctx.bezierCurveTo(214, 130, 180, 190, 130, 200);
    ctx.lineTo(-130, 200);
    ctx.bezierCurveTo(-180, 190, -214, 130, -206, 40);
  }
  ctx.fill();
  // Rim light keeps dark hair apart from a dark background.
  ctx.strokeStyle = shade(tone, 70);
  ctx.lineWidth = 10;
  ctx.stroke();
  if (look.back === 'twin') {
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 176, -150);
      ctx.bezierCurveTo(s * 400, -190, s * 400 + sway * 40, 240, s * 290 + sway * 80, 560);
      ctx.bezierCurveTo(s * 300 + sway * 40, 300, s * 250, 60, s * 176, -60);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.strokeStyle = shade(tone, dark + 44);
  ctx.lineWidth = 6;
  const bottom = { long: 740, bob: 250, twin: 180, short: 180 }[look.back];
  hair.strands.forEach((k, i) => {
    if (i % 2 && look.back !== 'long') return;
    ctx.beginPath();
    ctx.moveTo(k * 196, 30);
    ctx.quadraticCurveTo(k * 236, bottom * 0.5, k * 214 + sway * 28, bottom);
    ctx.stroke();
  });
}

export function drawFrontHair(ctx, look, hair, sway) {
  const tone = look.hair;
  ctx.fillStyle = shade(tone);
  // Crown with the face cut out below the hairline
  ctx.beginPath();
  capPath(ctx);
  ctx.bezierCurveTo(190, -60, 150, -128, 0, -134);
  ctx.bezierCurveTo(-150, -128, -190, -60, -206, 40);
  ctx.fill();
  if (look.front === 'spikes') {
    ctx.beginPath();
    ctx.moveTo(-210, 0);
    hair.crown.forEach((k, i) => {
      const a = Math.PI * (1.04 + (i / 12) * 0.92);
      const r = 258 + k * 62;
      ctx.lineTo(Math.cos(a) * r * 0.92 + sway * 6, Math.sin(a) * r - 6);
      ctx.lineTo(Math.cos(a + 0.13) * 200, Math.sin(a + 0.13) * 220);
    });
    ctx.lineTo(210, 0);
    ctx.lineTo(0, -120);
    ctx.fill();
  }
  hair.locks.forEach((lock, i) => drawLock(ctx, lock, tone, sway * (1 + (i % 3) * 0.4)));
  // Band of light across the crown
  ctx.strokeStyle = shade(tone, tone.v > 150 ? 42 : 92);
  ctx.lineWidth = 15;
  ctx.setLineDash([34, 12, 9, 12]);
  ctx.beginPath();
  ctx.moveTo(-150, -132);
  ctx.quadraticCurveTo(0, -206, 150, -132);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawLock(ctx, { x, width, tip, end, flat }, tone, sway) {
  // Locks grow out of the crown: roots sit on the skull curve and are narrower than the lock.
  const skull = (px) => -196 * Math.sqrt(Math.max(0, 1 - (px / 214) ** 2)) - 4;
  const left = Math.max(-200, (x - width) * 0.8);
  const right = Math.min(200, (x + width) * 0.8);
  const tx = tip + sway * 7;
  ctx.fillStyle = shade(tone, x > 0 ? -8 : 6);
  ctx.beginPath();
  ctx.moveTo(left, skull(left));
  if (flat) {
    ctx.quadraticCurveTo(tx - width * 0.7, -120, tx - width * 0.62, end);
    ctx.lineTo(tx + width * 0.62, end);
    ctx.quadraticCurveTo(tx + width * 0.7, -120, right, skull(right));
  } else {
    ctx.quadraticCurveTo(x - width * 0.8, end * 0.4 - 60, tx, end);
    ctx.quadraticCurveTo(x + width * 0.9, end * 0.3 - 50, right, skull(right));
  }
  ctx.fill();
  // Dark separation so neighbouring locks read as separate shapes
  ctx.strokeStyle = shade(tone, tone.v > 120 ? -120 : 46);
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(right * 0.94, skull(right) + 50);
  if (flat) ctx.lineTo(tx + width * 0.6, end);
  else ctx.quadraticCurveTo(x + width * 0.7, end * 0.3 - 50, tx, end);
  ctx.stroke();
}
