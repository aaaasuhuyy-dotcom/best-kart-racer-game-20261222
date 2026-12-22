// Painting the bowl: a warm gouache storybook table, one giant soup bowl,
// and the glazed ceramic rim the karts race on. The static world is painted
// once to an offscreen canvas; karts, items and steam are drawn per frame.
import { SAMPLES, WORLD, TRACK_HALF, seededScatter } from './bowl-circuit.js';

export const PALETTE = {
  ink: '#3a1c0d', cream: '#fff3d6', parchment: '#ffe9bd',
  chili: '#d93a1e', chiliDark: '#a8230f', teal: '#14665e', tealDark: '#0c453f',
  broth: '#c96a1e', gold: '#f2a71b', leaf: '#4d8f2f',
};

function rimPath(ctx, inset = 0) {
  ctx.beginPath();
  SAMPLES.forEach((s, i) => {
    const x = s.x + -s.ty * inset, y = s.y + s.tx * inset;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.closePath();
}

function paintTable(ctx) {
  ctx.fillStyle = '#6b3a17';
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  for (let y = 0, row = 0; y < WORLD.h; y += 168, row++) {
    ctx.fillStyle = row % 2 ? '#74401b' : '#63340f';
    ctx.fillRect(0, y, WORLD.w, 168);
    ctx.fillStyle = 'rgba(40,18,4,.55)';
    ctx.fillRect(0, y, WORLD.w, 5);
  }
  // Wood grain: long seeded strokes, low contrast so the bowl pops.
  const grain = seededScatter(77, 260, WORLD.w / 2, WORLD.h / 2, WORLD.w / 2, WORLD.h / 2);
  ctx.strokeStyle = 'rgba(46,22,6,.28)';
  ctx.lineWidth = 3;
  for (const g of grain) {
    ctx.beginPath();
    ctx.moveTo(g.x - 90 * g.r, g.y);
    ctx.quadraticCurveTo(g.x, g.y + 14 * Math.sin(g.rot), g.x + 90 * g.r, g.y);
    ctx.stroke();
  }
  // Woven placemat under the bowl.
  ctx.save();
  ctx.translate(WORLD.w / 2, WORLD.h / 2);
  ctx.scale(1, 0.76);
  for (let r = 1420; r > 1180; r -= 42) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = (r / 42) % 2 ? '#8c2f1b' : '#a83c20';
    ctx.fill();
  }
  ctx.restore();
}

function paintSoup(ctx, images) {
  rimPath(ctx);
  const grad = ctx.createRadialGradient(1400, 980, 120, 1400, 1000, 1050);
  grad.addColorStop(0, '#e08a2e');
  grad.addColorStop(0.65, '#c96a1e');
  grad.addColorStop(1, '#9c4c10');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.save();
  rimPath(ctx);
  ctx.clip();
  // Oil swirls and herb flecks floating in the broth.
  const swirls = seededScatter(31, 46, 1400, 1000, 900, 560);
  for (const s of swirls) {
    ctx.beginPath();
    ctx.arc(s.x, s.y, 26 + 44 * s.r, s.rot, s.rot + 3.6);
    ctx.strokeStyle = 'rgba(255,196,92,.5)';
    ctx.lineWidth = 9;
    ctx.stroke();
  }
  const herbs = seededScatter(53, 220, 1400, 1000, 950, 590);
  ctx.fillStyle = 'rgba(63,120,38,.75)';
  for (const h of herbs) {
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(h.rot);
    ctx.fillRect(-7, -2.5, 14, 5);
    ctx.restore();
  }
  // Meatballs and dumplings bobbing in the soup (the same painted sprites).
  const bobbers = seededScatter(97, 15, 1400, 1000, 780, 470);
  bobbers.forEach((b, i) => {
    const img = images[i % 3 === 0 ? 'rintangan-pangsit' : 'rintangan-bakso'];
    if (!img) return;
    const size = 74 + 40 * b.r;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.rot);
    ctx.globalAlpha = 0.92;
    ctx.drawImage(img, -size / 2, -size / 2, size, size * img.height / img.width);
    ctx.restore();
  });
  // A ladle resting in the broth, handle over the rim.
  ctx.save();
  ctx.translate(1960, 760);
  ctx.rotate(-0.7);
  ctx.fillStyle = '#8a8f96';
  ctx.fillRect(-14, -330, 28, 330);
  ctx.beginPath();
  ctx.ellipse(0, 26, 86, 64, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#aeb4bc';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, 20, 66, 46, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#d98a2e';
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

function paintRimTrack(ctx) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Bowl wall outside the racing surface, then the patterned glaze band.
  rimPath(ctx); ctx.strokeStyle = '#7a4a22'; ctx.lineWidth = TRACK_HALF * 2 + 132; ctx.stroke();
  rimPath(ctx); ctx.strokeStyle = '#f7e3b8'; ctx.lineWidth = TRACK_HALF * 2 + 104; ctx.stroke();
  rimPath(ctx); ctx.strokeStyle = PALETTE.teal; ctx.lineWidth = TRACK_HALF * 2 + 62; ctx.stroke();
  // Painted diamond pattern on the glaze band.
  ctx.save();
  for (let i = 0; i < SAMPLES.length; i += 12) {
    const s = SAMPLES[i];
    for (const side of [-1, 1]) {
      const x = s.x + -s.ty * side * (TRACK_HALF + 22);
      const y = s.y + s.tx * side * (TRACK_HALF + 22);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(s.angle);
      ctx.fillStyle = side < 0 ? '#ffd94d' : '#ff8a5c';
      ctx.beginPath();
      ctx.moveTo(0, -11); ctx.lineTo(15, 0); ctx.lineTo(0, 11); ctx.lineTo(-15, 0);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
  // The racing surface itself: warm cream ceramic with a worn centre.
  rimPath(ctx); ctx.strokeStyle = '#e8cf9e'; ctx.lineWidth = TRACK_HALF * 2; ctx.stroke();
  rimPath(ctx); ctx.strokeStyle = '#f3dfae'; ctx.lineWidth = TRACK_HALF * 2 - 44; ctx.stroke();
  // Speckle wear so the rim reads hand-glazed, not flat vector.
  const speck = seededScatter(13, 900, 1400, 1000, 1250, 820);
  ctx.fillStyle = 'rgba(150,104,44,.20)';
  for (const s of speck) { ctx.beginPath(); ctx.arc(s.x, s.y, 2.6 * s.r, 0, Math.PI * 2); ctx.fill(); }
  // Edge lines and a dashed chili-red racing guide.
  for (const side of [-1, 1]) {
    rimPath(ctx, side * (TRACK_HALF - 7));
    ctx.strokeStyle = side < 0 ? PALETTE.chili : PALETTE.tealDark;
    ctx.lineWidth = 9;
    ctx.stroke();
  }
  rimPath(ctx);
  ctx.setLineDash([34, 30]);
  ctx.strokeStyle = 'rgba(217,58,30,.4)';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.setLineDash([]);
  paintStartLine(ctx);
}

function paintStartLine(ctx) {
  const s = SAMPLES[0];
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  const rows = 3, cols = 10, cell = (TRACK_HALF * 2) / cols;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#2b1a10' : '#fff8e8';
      ctx.fillRect(-cell * 0.75 + r * cell * 0.5, -TRACK_HALF + c * cell, cell * 0.5, cell);
    }
  }
  // Two chili-pepper pylons marking the line.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(0, side * (TRACK_HALF + 34), 30, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.chili;
    ctx.fill();
    ctx.lineWidth = 6; ctx.strokeStyle = PALETTE.cream; ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = '900 30px Arial';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('★', 0, side * (TRACK_HALF + 35));
  }
  ctx.restore();
}

export function paintStaticWorld(images) {
  const c = document.createElement('canvas');
  c.width = WORLD.w; c.height = WORLD.h;
  const ctx = c.getContext('2d');
  paintTable(ctx);
  paintSoup(ctx, images);
  paintRimTrack(ctx);
  // Garnishes strewn on the table around the bowl.
  const spots = [[210, 240, 'item-cabai-boost', 150], [2620, 300, 'item-jeruk-licin', 170],
    [240, 1780, 'item-kerupuk-perisai', 180], [2600, 1760, 'item-cabai-boost', 140],
    [1400, 120, 'item-jeruk-licin', 130]];
  for (const [x, y, key, size] of spots) {
    const img = images[key];
    if (img) ctx.drawImage(img, x - size / 2, y - size / 2, size, size * img.height / img.width);
  }
  return c;
}

// One kart: soft shadow, painted sprite nose-up rotated to heading, spice
// flames trailing when the meter is hot, shield bubble, name plaque.
export function drawKart(ctx, kart, img, time, isPlayer) {
  const { x, y } = kart;
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.ellipse(6, 14, 46, 34, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(60,26,6,.35)';
  ctx.fill();
  ctx.rotate(kart.angle + Math.PI / 2);
  const squash = 1 - kart.squash * 0.12;
  ctx.scale(2 - squash > 1.12 ? 1.12 : 1 / squash, squash);
  const w = 96, h = w * (img ? img.height / img.width : 1.25);
  if (img) ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.restore();

  if (kart.shield > 0) {
    ctx.beginPath();
    ctx.arc(x, y, 66 + Math.sin(time * 6) * 4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,190,90,.20)';
    ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(242,167,27,.85)'; ctx.stroke();
  }
  if (kart.star > 0) {
    for (let i = 0; i < 6; i++) {
      const a = time * 5 + i * Math.PI / 3;
      ctx.fillStyle = '#ffd94d';
      ctx.font = '900 26px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('★', x + Math.cos(a) * 62, y + Math.sin(a) * 62);
    }
  }
  // Name plaque, always upright so the field reads at a glance.
  ctx.font = '900 17px Arial';
  const label = kart.nameTag;
  const tw = ctx.measureText(label).width + 20;
  ctx.fillStyle = isPlayer ? PALETTE.chili : 'rgba(58,28,13,.82)';
  ctx.strokeStyle = PALETTE.cream; ctx.lineWidth = 2.5;
  roundRect(ctx, x - tw / 2, y - 96, tw, 26, 13);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff8e8';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y - 82);
  if (isPlayer) {
    const bob = Math.sin(time * 5) * 6;
    ctx.fillStyle = '#ffd94d';
    ctx.strokeStyle = PALETTE.ink; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y - 104 + bob);
    ctx.lineTo(x - 15, y - 130 + bob);
    ctx.lineTo(x + 15, y - 130 + bob);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
