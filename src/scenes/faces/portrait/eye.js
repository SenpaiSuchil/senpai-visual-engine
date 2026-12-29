import { accent, grey } from './tone.js';

/** One eye in local units, about 500 wide. +x points to the temple; side is -1 or 1. */
export function drawEye(ctx, side, look, pose, gaze, glint) {
  const [irisW, irisH] = look.iris;
  ctx.save();
  ctx.scale(side, 1);
  ctx.rotate(-look.tilt);
  drawBrow(ctx, pose);
  if (pose.open < 0.16) {
    drawClosed(ctx, pose, look);
    ctx.restore();
    return;
  }
  const top = 60 - 225 * pose.open;
  const bottom = 170 - 70 * pose.squint - 60 * Math.max(0, 0.6 - pose.open);

  const lid = () => {
    ctx.moveTo(-205, 62);
    ctx.bezierCurveTo(-150, top - 10, 60, top - 40, 218, 6);
  };
  ctx.save();
  ctx.beginPath();
  lid();
  ctx.bezierCurveTo(200, bottom - 20, 40, bottom + 22, -120, bottom - 18);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = grey(240);
  ctx.fillRect(-260, -260, 520, 560);

  ctx.save();
  ctx.translate(gaze.x * side * 46, gaze.y * 26);
  if (pose.pupil > 0.05) drawIris(ctx, side, 118 * irisW, 160 * irisH, look.eye, pose.pupil, glint);
  else {
    ctx.strokeStyle = grey(70);
    ctx.lineWidth = 12;
    ring(ctx, 0, 8, 90, 124);
  }
  ctx.restore();

  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 56;
  ctx.beginPath();
  lid();
  ctx.stroke();
  ctx.restore();

  const w = 46 * look.lash;
  ctx.fillStyle = grey(2);
  ctx.beginPath();
  ctx.moveTo(-226, 84);
  ctx.bezierCurveTo(-168, top - w * 0.7, 50, top - 36 - w, 226, -28);
  ctx.lineTo(276, -34 - w * 0.6);
  ctx.lineTo(256, 4);
  ctx.lineTo(290, 0);
  ctx.quadraticCurveTo(262, 48, 214, 46);
  ctx.bezierCurveTo(70, top + 2, -120, top + 18, -200, 72);
  ctx.fill();
  ctx.strokeStyle = grey(14);
  ctx.lineWidth = 15;
  ctx.beginPath();
  ctx.moveTo(-104, bottom - 12);
  ctx.quadraticCurveTo(60, bottom + 24, 190, bottom - 62);
  ctx.stroke();
  ctx.strokeStyle = grey(60);
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(-140, top - 14);
  ctx.quadraticCurveTo(40, top - 56 - w, 214, -84);
  ctx.stroke();
  ctx.restore();
}

function drawIris(ctx, side, rx, ry, kind, pupil, glint) {
  ctx.fillStyle = grey(12);
  ellipse(ctx, 0, 8, rx, ry);
  const fill = ctx.createLinearGradient(0, -ry, 0, ry);
  fill.addColorStop(0, accent(70));
  fill.addColorStop(0.45, accent(165));
  fill.addColorStop(1, accent(255));
  ctx.fillStyle = fill;
  ellipse(ctx, 0, 10, rx * 0.87, ry * 0.9);
  ctx.fillStyle = grey(6);
  ctx.strokeStyle = grey(6);
  ctx.lineWidth = 16;
  if (kind === 'slit') ellipse(ctx, 0, 4, 17 * pupil, ry * 0.62);
  else ellipse(ctx, 0, 4, 42 * pupil, 66 * pupil);
  if (kind === 'ring') ring(ctx, 0, 6, rx * 0.64, ry * 0.64);
  if (kind === 'target') {
    ctx.fillRect(-rx, -2, rx * 2, 12);
    ctx.fillRect(-6, -ry, 12, ry * 2);
  }
  // The light does not mirror, so both highlights stay on the same side in both eyes.
  ctx.fillStyle = grey(255);
  const s = 1 + glint * 0.8;
  ellipse(ctx, -44 * side, -62, 32 * s, 42 * s);
  ellipse(ctx, 46 * side, 72, 17 * s, 21 * s);
  if (glint > 0.25) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 ? 12 : 120 * glint;
      ctx.lineTo(-44 * side + Math.cos((i * Math.PI) / 4) * r, -62 + Math.sin((i * Math.PI) / 4) * r);
    }
    ctx.fill();
  }
}

function drawClosed(ctx, pose, look) {
  const bend = 70 * pose.arc;
  ctx.strokeStyle = grey(4);
  ctx.lineCap = 'round';
  ctx.lineWidth = 30 * look.lash;
  ctx.beginPath();
  ctx.moveTo(-190, 70 + bend * 0.5);
  ctx.quadraticCurveTo(10, 100 - bend * 2.6, 220, 50 + bend * 0.5);
  ctx.stroke();
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(214, 50 + bend * 0.5);
  ctx.lineTo(262, 66 + bend * 0.2);
  ctx.stroke();
  ctx.lineCap = 'butt';
}

function drawBrow(ctx, pose) {
  const y = -pose.browY * 46;
  const inner = pose.browTilt * 74;
  ctx.fillStyle = grey(16);
  ctx.beginPath();
  ctx.moveTo(-190, -206 + y + inner);
  ctx.quadraticCurveTo(20, -318 + y, 236, -232 + y - inner * 0.4);
  ctx.quadraticCurveTo(20, -274 + y, -186, -172 + y + inner);
  ctx.fill();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function ring(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
}
