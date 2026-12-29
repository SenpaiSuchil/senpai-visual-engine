import { css } from '../../palette/palette-manager.js';

/** Reduced effect set for browsers without WebGL2: displacement, tearing and scanlines. */
export function renderFallback(ctx, picture, tears, bands, palette, p) {
  const { width: W, height: H } = picture;
  ctx.drawImage(picture, 0, 0);
  const slice = (y, h, dx) => {
    const x = Math.round(dx * W);
    ctx.drawImage(picture, 0, y, W, h, x, y, W, h);
    if (x) ctx.drawImage(picture, 0, y, W, h, x - Math.sign(x) * W, y, W, h);
  };
  const bandH = Math.ceil(H / bands.length);
  bands.forEach((shift, i) => shift && slice(i * bandH, bandH, shift * p.displace * 0.55));
  for (let i = 0; i < tears.length; i += 4) {
    if (tears[i + 1] > 0) slice(Math.round(tears[i] * H), Math.max(1, Math.round(tears[i + 1] * H)), tears[i + 2]);
  }
  if (p.scan < 0.01) return;
  ctx.globalAlpha = p.scan * 0.55;
  ctx.fillStyle = css(palette.bg);
  ctx.beginPath();
  for (let y = 0; y < H; y += 4) ctx.rect(0, y, W, 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}
