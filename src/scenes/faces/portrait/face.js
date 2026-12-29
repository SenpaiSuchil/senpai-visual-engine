import { accent, grey } from './tone.js';

const SKIN = 208;
const SHADOW = 138;

const headPath = (ctx, jaw) => {
  const chin = 206 + jaw * 14;
  ctx.moveTo(-172, -40);
  ctx.bezierCurveTo(-184, 70, -160 + jaw * 14, 118, -112, 156);
  ctx.quadraticCurveTo(-60 + jaw * 22, chin - 6, 0, chin);
  ctx.quadraticCurveTo(60 - jaw * 22, chin - 6, 112, 156);
  ctx.bezierCurveTo(160 - jaw * 14, 118, 184, 70, 172, -40);
  ctx.bezierCurveTo(170, -250, -170, -250, -172, -40);
};

export function drawBody(ctx, look) {
  ctx.fillStyle = grey(SHADOW);
  ctx.fillRect(-54, 150, 108, 170);
  const hood = look.wear.includes('hood');
  ctx.fillStyle = grey(hood ? 104 : 84);
  ctx.beginPath();
  ctx.moveTo(-60, 292);
  ctx.quadraticCurveTo(-300, 330, -400, 520);
  ctx.lineTo(-430, 800);
  ctx.lineTo(430, 800);
  ctx.lineTo(400, 520);
  ctx.quadraticCurveTo(300, 330, 60, 292);
  ctx.quadraticCurveTo(0, 372, -60, 292);
  ctx.fill();
  ctx.strokeStyle = grey(200);
  ctx.lineWidth = 9;
  ctx.stroke();
  ctx.beginPath();
  if (hood) {
    ctx.moveTo(-150, 262);
    ctx.quadraticCurveTo(-120, 400, 0, 440);
    ctx.quadraticCurveTo(120, 400, 150, 262);
    ctx.moveTo(-42, 424);
    ctx.lineTo(-52, 560);
    ctx.moveTo(42, 424);
    ctx.lineTo(50, 530);
  } else {
    ctx.moveTo(-62, 294);
    ctx.lineTo(-10, 400);
    ctx.lineTo(0, 800);
    ctx.moveTo(62, 294);
    ctx.lineTo(10, 400);
  }
  ctx.stroke();
  if (look.wear.includes('choker')) {
    ctx.fillStyle = accent(210);
    ctx.fillRect(-56, 238, 112, 22);
  }
}

export function drawHead(ctx, look) {
  ctx.fillStyle = grey(SHADOW);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(s * 176, 40, 22, 42, s * -0.15, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  headPath(ctx, look.jaw);
  ctx.fillStyle = grey(SKIN);
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = grey(SHADOW + 14);
  ctx.beginPath(); // light comes from the left
  ctx.moveTo(190, -220);
  ctx.quadraticCurveTo(116, 90, 40, 230);
  ctx.lineTo(200, 230);
  ctx.fill();
  ctx.beginPath(); // shadow under the fringe
  ctx.moveTo(-200, -230);
  ctx.lineTo(200, -230);
  ctx.lineTo(200, -20);
  ctx.quadraticCurveTo(0, -84, -200, -20);
  ctx.fill();
  ctx.restore();
}

export function drawMouthAndCheeks(ctx, pose) {
  ctx.fillStyle = grey(70);
  ctx.beginPath();
  ctx.moveTo(-3, 88);
  ctx.lineTo(11, 104);
  ctx.lineTo(-5, 107);
  ctx.fill();

  if (pose.blush > 0.05) {
    ctx.strokeStyle = accent(120 + 135 * pose.blush);
    ctx.lineWidth = 6;
    for (const s of [-1, 1]) {
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(s * 116 + i * 15 + 6, 92);
        ctx.lineTo(s * 116 + i * 15 - 6, 92 + 24 * pose.blush);
        ctx.stroke();
      }
    }
  }
  const w = 34 * pose.mouthWidth;
  const bend = 15 * pose.mouthCurve;
  const y = 146 - bend * 0.4;
  ctx.fillStyle = grey(12);
  ctx.strokeStyle = grey(12);
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(-w, y);
  ctx.quadraticCurveTo(0, y + bend * 1.6, w, y);
  ctx.stroke();
  if (pose.mouthOpen > 0.05) {
    ctx.beginPath();
    ctx.moveTo(-w, y);
    ctx.quadraticCurveTo(0, y + bend * 0.8 - 6 * pose.mouthOpen, w, y);
    ctx.bezierCurveTo(w * 0.8, y + bend + 46 * pose.mouthOpen, -w * 0.8, y + bend + 46 * pose.mouthOpen, -w, y);
    ctx.fill();
    ctx.fillStyle = accent(200);
    ctx.beginPath();
    ctx.ellipse(0, y + bend * 0.8 + 25 * pose.mouthOpen, w * 0.46, 8 * pose.mouthOpen, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (pose.tear > 0.1) {
    ctx.fillStyle = grey(255);
    ctx.beginPath();
    ctx.ellipse(-112, 98 + 10 * pose.tear, 7, 17 * pose.tear, 0.1, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Items worn under the fringe go first, the rest on top of the hair. */
export function drawWear(ctx, look, layer) {
  for (const item of look.wear) if (WEAR[item]?.layer === layer) WEAR[item].draw(ctx, look);
}

const line = (ctx, color, width, points) => {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  points.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.stroke();
};

const WEAR = {
  seams: {
    layer: 'skin',
    draw(ctx) {
      line(ctx, grey(40), 6, [[-170, 74], [-128, 86], [-112, 120], [-122, 150]]);
      line(ctx, grey(40), 6, [[170, 74], [128, 86], [112, 120], [122, 150]]);
      ctx.fillStyle = accent(255);
      ctx.fillRect(-10, 184, 20, 8);
    },
  },
  plaster: {
    layer: 'skin',
    draw(ctx) {
      ctx.save();
      ctx.translate(104, 112);
      ctx.rotate(-0.35);
      ctx.fillStyle = grey(236);
      ctx.fillRect(-32, -11, 64, 22);
      ctx.fillStyle = grey(110);
      ctx.fillRect(-11, -11, 22, 22);
      ctx.restore();
    },
  },
  glasses: {
    layer: 'top',
    draw(ctx) {
      ctx.strokeStyle = grey(250);
      ctx.lineWidth = 9;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(s * 90, 36, 78, 68, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      line(ctx, grey(250), 9, [[-14, 28], [14, 28]]);
    },
  },
  goggles: {
    layer: 'top',
    draw(ctx) {
      ctx.fillStyle = grey(12);
      ctx.fillRect(-206, -170, 412, 34);
      for (const s of [-1, 1]) {
        ctx.fillStyle = grey(200);
        ctx.beginPath();
        ctx.roundRect(s * 78 - 70, -196, 140, 84, 26);
        ctx.fill();
        ctx.fillStyle = accent(180);
        ctx.beginPath();
        ctx.roundRect(s * 78 - 56, -183, 112, 58, 16);
        ctx.fill();
        line(ctx, grey(255), 9, [[s * 78 - 36, -138], [s * 78 - 8, -172]]);
      }
    },
  },
  headphones: {
    layer: 'top',
    draw(ctx) {
      ctx.strokeStyle = grey(30);
      ctx.lineWidth = 34;
      ctx.beginPath();
      ctx.ellipse(0, -10, 222, 236, 0, Math.PI * 1.02, Math.PI * 1.98);
      ctx.stroke();
      ctx.strokeStyle = grey(230);
      ctx.lineWidth = 8;
      ctx.stroke();
      for (const s of [-1, 1]) {
        ctx.fillStyle = grey(236);
        ctx.beginPath();
        ctx.roundRect(s * 214 - 36, -30, 72, 134, 24);
        ctx.fill();
        ctx.fillStyle = accent(235);
        ctx.fillRect(s * 214 - 14, 6, 28, 62);
      }
    },
  },
  clip: {
    layer: 'top',
    draw(ctx) {
      line(ctx, accent(255), 15, [[108, -104], [164, -58]]);
      line(ctx, accent(255), 15, [[164, -104], [108, -58]]);
    },
  },
  ribbons: {
    layer: 'top',
    draw(ctx) {
      ctx.fillStyle = accent(225);
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(s * 186, -122);
        ctx.lineTo(s * 254, -190);
        ctx.lineTo(s * 262, -96);
        ctx.lineTo(s * 122, -176);
        ctx.lineTo(s * 128, -84);
        ctx.fill();
      }
    },
  },
};

const BACKDROPS = {
  moon(ctx) {
    ctx.fillStyle = accent(96);
    ctx.beginPath();
    ctx.arc(150, -60, 400, 0, Math.PI * 2);
    ctx.fill();
  },
  bars(ctx) {
    ctx.fillStyle = grey(74);
    for (let i = -14; i < 14; i++) ctx.fillRect(i * 90, -900, 18 + ((i * i * 7) % 40), 2400);
  },
  grid(ctx) {
    ctx.fillStyle = grey(80);
    for (let i = -14; i <= 14; i++) {
      ctx.fillRect(i * 110, -900, 9, 2400);
      ctx.fillRect(-1600, i * 110, 3200, 9);
    }
  },
  rays(ctx) {
    ctx.fillStyle = grey(72);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 2000, Math.sin(a) * 2000);
      ctx.lineTo(Math.cos(a + 0.17) * 2000, Math.sin(a + 0.17) * 2000);
      ctx.fill();
    }
  },
};
export const drawBackdrop = (ctx, look) => BACKDROPS[look.backdrop](ctx);
