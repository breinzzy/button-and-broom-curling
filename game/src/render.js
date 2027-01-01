// Rendering v2: Blackwater arena at night, camera low behind the far hog line looking
// down the sheet in perspective. The hack is small and far on the left, the house looms
// large on the right, sweepers are full figures leaning over the travelling stone, and
// the five-skip ladder hangs as banners over the stands. HUD: end, hammer, score,
// shot calls, scoreboard, ledger.
import { ICE_READS, MATCH, SHEET, SHOT_CALLS, SKIPS, TEAMS, VIEW } from './config.js';
import { distanceToButton, inHouse, shotRock } from './physics.js';

// Perspective projection. t runs 0 at the delivery end to 1 past the back line.
// The sheet widens and sinks toward the viewer, so the house end reads close and big.
function depth(x) { return Math.max(0, Math.min(1.04, x / 98)); }
export function toScreen(x, y) {
  const t = depth(x);
  const sx = 42 + 826 * Math.pow(t, 0.86);
  const cy = 294 + 60 * t;
  const halfH = 46 + 150 * Math.pow(t, 1.25);
  return { x: sx, y: cy - (y / SHEET.halfWidth) * halfH };
}
// Local pixels-per-metre at a world x, for stones, rings and figures.
function scaleAt(x) {
  const t = depth(x);
  return {
    x: 826 * 0.86 * Math.pow(Math.max(t, 0.02), -0.14) / 98,
    y: (46 + 150 * Math.pow(t, 1.25)) / SHEET.halfWidth,
    s: 0.34 + 0.95 * Math.pow(t, 1.15), // figure/stone size factor
  };
}

const INK = '#eaf4ff';
const DIM = '#9db8d2';
const PANEL = 'rgba(8,20,38,0.90)';
const LINE = 'rgba(150,190,230,0.35)';

function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function text(ctx, str, x, y, size, colour = INK, align = 'left', weight = 700, font = 'Arial, sans-serif') {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function poly(ctx, points, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
  ctx.fill();
}

function drawArena(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#050f1f');
  grad.addColorStop(0.5, '#0a1e36');
  grad.addColorStop(1, '#040b16');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Stands: three raked tiers of crowd behind the far boards.
  const rand = seeded(20261231);
  for (let tier = 0; tier < 3; tier++) {
    const y0 = 84 + tier * 26;
    ctx.fillStyle = ['#0d2440', '#0b1e36', '#091830'][tier];
    ctx.fillRect(0, y0, 960, 26);
    for (let i = 0; i < 210; i++) {
      const cx = rand() * 960;
      const cy = y0 + 6 + rand() * 15;
      ctx.fillStyle = `hsla(${Math.floor(rand() * 360)},34%,${30 + rand() * 20}%,0.9)`;
      ctx.beginPath();
      ctx.arc(cx, cy, 3.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx, cy + 5.4, 4.6, 3.2, 0, Math.PI, Math.PI * 2);
      ctx.fill();
    }
  }
  // Floodlight towers and their cones washing the sheet.
  for (const lx of [120, 480, 850]) {
    ctx.strokeStyle = '#2a3f57';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(lx, 170);
    ctx.lineTo(lx, 96);
    ctx.stroke();
    const cone = ctx.createRadialGradient(lx, 92, 4, lx, 92, 210);
    cone.addColorStop(0, 'rgba(255,240,200,0.34)');
    cone.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(lx, 92);
    ctx.lineTo(lx - 190, 430);
    ctx.lineTo(lx + 190, 430);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff3cf';
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
      ctx.beginPath();
      ctx.arc(lx - 14 + c * 14, 84 + r * 13, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Ladder banners: the five skips Mara has to climb, tonight's lit gold.
  SKIPS.forEach((skip, i) => {
    const x = 40 + i * 168;
    const active = i === state.skipIndex;
    const beaten = i < state.skipIndex;
    ctx.fillStyle = active ? '#8a6a12' : beaten ? '#0e3a34' : '#12283f';
    roundRect(ctx, x, 88, 154, 52, 7);
    ctx.fill();
    ctx.strokeStyle = active ? '#ffd94d' : LINE;
    ctx.lineWidth = active ? 2.5 : 1;
    ctx.stroke();
    text(ctx, `${i + 1}. ${skip.name.toUpperCase()}`, x + 77, 106, 13.5, active ? '#ffe98a' : INK, 'center');
    text(ctx, beaten ? 'BEATEN' : active ? 'TONIGHT' : skip.rink, x + 77, 126, 11, active ? '#ffd94d' : DIM, 'center', 400);
  });
  // Falling snow in the light, deterministic for stable screenshots.
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 120; i++) {
    const x = (rand() * VIEW.width + state.time * 14 * (0.4 + rand())) % VIEW.width;
    const y = (rand() * VIEW.height + state.time * 30 * (0.5 + rand())) % VIEW.height;
    ctx.beginPath();
    ctx.arc(x, y, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }
}

function sheetCorners(inset) {
  return [
    toScreen(-2, SHEET.halfWidth + inset),
    toScreen(100, SHEET.halfWidth + inset),
    toScreen(100, -SHEET.halfWidth - inset),
    toScreen(-2, -SHEET.halfWidth - inset),
  ];
}

function drawSheet(ctx, state) {
  // Boards, then the ice slab with a lit sheen running toward the house.
  poly(ctx, sheetCorners(2.6), '#3d2817');
  poly(ctx, sheetCorners(1.4), '#5d4028');
  const near = toScreen(100, 0);
  const far = toScreen(-2, 0);
  const ice = ctx.createLinearGradient(far.x, far.y, near.x, near.y);
  ice.addColorStop(0, '#b9d9f2');
  ice.addColorStop(0.45, '#d7ecfb');
  ice.addColorStop(0.8, '#eef7ff');
  ice.addColorStop(1, '#ffffff');
  poly(ctx, sheetCorners(0), ice);
  // Pebble sparkle, denser where the light hits.
  const rand = seeded(777);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  for (let i = 0; i < 650; i++) {
    const wx = rand() * 100 - 1;
    const wy = (rand() * 2 - 1) * SHEET.halfWidth;
    const p = toScreen(wx, wy);
    ctx.fillRect(p.x, p.y, 2, 2);
  }
  // Skate scratches along the playing lanes.
  ctx.strokeStyle = 'rgba(110,160,205,0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 42; i++) {
    const wx = rand() * 92;
    const wy = (rand() * 2 - 1) * 11;
    const a = toScreen(wx, wy);
    const b = toScreen(wx + 6 + rand() * 14, wy + (rand() - 0.5) * 1.6);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  if (state.iceWear > 0.25) {
    const house = toScreen(SHEET.houseX, 0);
    ctx.fillStyle = `rgba(140,175,210,${Math.min(0.30, state.iceWear * 0.36)})`;
    ctx.beginPath();
    ctx.ellipse(house.x - 70, house.y, 210, 105, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const line = (x1, y1, x2, y2, colour, width) => {
    const a = toScreen(x1, y1);
    const b = toScreen(x2, y2);
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  };
  // Free-guard zone shading between hog line and house.
  poly(ctx, [
    toScreen(SHEET.hogX, SHEET.halfWidth),
    toScreen(SHEET.houseX - SHEET.houseR, SHEET.halfWidth),
    toScreen(SHEET.houseX - SHEET.houseR, -SHEET.halfWidth),
    toScreen(SHEET.hogX, -SHEET.halfWidth),
  ], 'rgba(25,184,166,0.13)');
  const fgLabel = toScreen((SHEET.hogX + SHEET.houseX - SHEET.houseR) / 2, 13.4);
  text(ctx, 'FREE-GUARD ZONE', fgLabel.x, fgLabel.y, 13, 'rgba(9,95,84,0.9)', 'center');
  line(0, 0, 100, 0, 'rgba(40,90,140,0.5)', 2);
  line(SHEET.hogX, SHEET.halfWidth, SHEET.hogX, -SHEET.halfWidth, '#d64550', 6);
  const hogLabel = toScreen(SHEET.hogX, 14.2);
  text(ctx, 'HOG LINE', hogLabel.x, hogLabel.y, 12, '#b02a35', 'center');
  line(SHEET.houseX, SHEET.halfWidth, SHEET.houseX, -SHEET.halfWidth, 'rgba(40,90,140,0.55)', 2);
  line(SHEET.backX, SHEET.halfWidth, SHEET.backX, -SHEET.halfWidth, '#d64550', 5);
  const backLabel = toScreen(SHEET.backX, -14.6);
  text(ctx, 'BACK LINE', backLabel.x, backLabel.y, 12, '#b02a35', 'center');

  // The house, big and close: 12-foot blue, 8-foot white, 4-foot red, button.
  const house = toScreen(SHEET.houseX, 0);
  const hs = scaleAt(SHEET.houseX);
  const rings = [
    [SHEET.houseR, '#2b6cb0'],
    [SHEET.houseR * 0.66, '#f4f9ff'],
    [SHEET.houseR * 0.38, '#d64550'],
    [0.55, '#f4f9ff'],
  ];
  for (const [r, colour] of rings) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.ellipse(house.x, house.y, r * hs.x * 1.55, r * hs.y, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(20,60,100,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(house.x, house.y, SHEET.houseR * hs.x * 1.55, SHEET.houseR * hs.y, 0, 0, Math.PI * 2);
  ctx.stroke();
  text(ctx, 'THE HOUSE', house.x, house.y - SHEET.houseR * hs.y - 18, 14, '#1d4e79', 'center');

  // Rink name painted under the ice, stretched by the perspective.
  const paint = toScreen(34, -9);
  ctx.save();
  ctx.translate(paint.x, paint.y);
  ctx.transform(1, 0.10, -0.32, 0.62, 0, 0);
  text(ctx, 'BLACKWATER C.C.', 0, 0, 44, 'rgba(43,108,176,0.30)', 'center', 800, 'Georgia, serif');
  ctx.restore();

  // Stone rack along the near boards, big enough to count.
  for (let i = 0; i < 8; i++) {
    const p = toScreen(44 + i * 5.4, -17.6);
    const r = 11 * scaleAt(44 + i * 5.4).s + 3;
    ctx.fillStyle = '#8b99a8';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i % 2 ? TEAMS.foe.colour : TEAMS.venn.colour;
    roundRect(ctx, p.x - r * 0.62, p.y - r * 0.30, r * 1.24, r * 0.52, r * 0.24);
    ctx.fill();
  }
  const rackLabel = toScreen(63, -20.4);
  text(ctx, 'STONE RACK', rackLabel.x, rackLabel.y, 11, DIM, 'center');

  // The hack Mara delivers from, far end.
  const hack = toScreen(SHEET.hackX, 0);
  ctx.fillStyle = '#22303f';
  roundRect(ctx, hack.x - 8, hack.y - 16, 10, 32, 4);
  ctx.fill();
  text(ctx, 'HACK', hack.x, hack.y + 30, 11, '#33506e', 'center');
}

function drawBrushTrail(ctx, state) {
  if (!state.brushTrail || state.brushTrail.length < 2) return;
  ctx.lineCap = 'round';
  for (const [colour, extra] of [['rgba(11,140,125,0.80)', 8], ['rgba(255,255,255,0.97)', 0]]) {
    for (let i = 1; i < state.brushTrail.length; i++) {
      const a = toScreen(state.brushTrail[i - 1].x, state.brushTrail[i - 1].y);
      const b = toScreen(state.brushTrail[i].x, state.brushTrail[i].y);
      const fade = i / state.brushTrail.length;
      ctx.strokeStyle = colour;
      ctx.lineWidth = (3 + fade * 13 + extra) * scaleAt(state.brushTrail[i].x).s;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }
  const head = state.brushTrail[state.brushTrail.length - 1];
  const hp = toScreen(head.x, head.y);
  ctx.fillStyle = 'rgba(7,30,40,0.90)';
  roundRect(ctx, hp.x - 132, hp.y - 58, 104, 24, 12);
  ctx.fill();
  text(ctx, 'BRUSH TRAIL', hp.x - 80, hp.y - 46, 12, '#7df0dd', 'center');
}


// The lantern ghost: the previous stone's line stays lit on the ice, ending in a
// translucent stone where it came to rest. Both skips read it before calling.
function drawGhost(ctx, state) {
  if (!state.ghostPath || state.ghostPath.length < 3) return;
  ctx.lineCap = 'round';
  for (const [colour, width] of [['rgba(255,170,40,0.30)', 13], ['rgba(255,205,90,0.95)', 4]]) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.setLineDash(colour.includes('0.95') ? [14, 10] : []);
    ctx.beginPath();
    state.ghostPath.forEach((pt, i) => {
      const p = toScreen(pt.x, pt.y);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
  }
  ctx.setLineDash([]);
  if (state.ghostStone) {
    const g = state.ghostStone;
    const p = toScreen(g.x, g.y);
    const r = 17 * scaleAt(g.x).s + 3;
    ctx.fillStyle = 'rgba(255,205,90,0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * 1.12, r * 0.92, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,190,70,0.95)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
    const mid = state.ghostPath[Math.floor(state.ghostPath.length * 0.34)];
    const mp = toScreen(mid.x, mid.y);
    ctx.fillStyle = 'rgba(60,36,4,0.92)';
    roundRect(ctx, mp.x - 92, mp.y - 92, 184, 24, 12);
    ctx.fill();
    text(ctx, 'GHOST OF THE LAST STONE', mp.x, mp.y - 80, 12, '#ffd98a', 'center');
  }
}

function drawStone(ctx, stone, counting) {
  const p = toScreen(stone.x, stone.y);
  const r = 17 * scaleAt(stone.x).s + 3;
  const team = TEAMS[stone.team];
  // Long shadow toward the viewer, then the granite body with a lit top.
  ctx.fillStyle = 'rgba(20,50,80,0.32)';
  ctx.beginPath();
  ctx.ellipse(p.x + r * 0.25, p.y + r * 0.62, r * 1.05, r * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  const granite = ctx.createLinearGradient(p.x, p.y - r, p.x, p.y + r * 0.8);
  granite.addColorStop(0, '#f2f5f8');
  granite.addColorStop(0.45, '#aeb9c6');
  granite.addColorStop(1, '#576575');
  ctx.fillStyle = granite;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, r, r * 0.82, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = counting ? '#ffd94d' : 'rgba(30,45,60,0.75)';
  ctx.lineWidth = counting ? 4 : 1.8;
  ctx.stroke();
  // Running band and the coloured handle on its gooseneck.
  ctx.strokeStyle = 'rgba(70,85,100,0.8)';
  ctx.lineWidth = Math.max(1.4, r * 0.10);
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + r * 0.18, r * 0.96, r * 0.72, 0, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.save();
  ctx.translate(p.x, p.y - r * 0.30);
  ctx.rotate(Math.sin(stone.spin || 0) * 0.35);
  ctx.fillStyle = team.dark;
  roundRect(ctx, -r * 0.16, -r * 0.34, r * 0.32, r * 0.42, r * 0.12);
  ctx.fill();
  ctx.fillStyle = team.colour;
  roundRect(ctx, -r * 0.72, -r * 0.62, r * 1.44, r * 0.40, r * 0.20);
  ctx.fill();
  ctx.fillStyle = team.handle;
  roundRect(ctx, -r * 0.72, -r * 0.62, r * 1.44, r * 0.17, r * 0.09);
  ctx.fill();
  ctx.restore();
}

// A curler in side view, leaning over the broom: skates, legs, jacket, head, brush.
function drawFigure(ctx, wx, wy, colour, dark, label, lean = 1) {
  const p = toScreen(wx, wy);
  const s = scaleAt(wx).s;
  const h = 118 * s; // figure height in pixels at this depth
  const hipX = p.x - 14 * s * lean;
  const hipY = p.y - h * 0.52;
  const shoulderX = p.x + 16 * s * lean;
  const shoulderY = p.y - h * 0.84;
  ctx.lineCap = 'round';
  // Shadow.
  ctx.fillStyle = 'rgba(20,50,80,0.30)';
  ctx.beginPath();
  ctx.ellipse(p.x + 8 * s, p.y + 4 * s, 34 * s, 8 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // Legs: one planted, one trailing slider.
  ctx.strokeStyle = '#1d2c3d';
  ctx.lineWidth = 11 * s;
  ctx.beginPath();
  ctx.moveTo(hipX, hipY);
  ctx.lineTo(p.x - 4 * s, p.y - 2 * s);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(hipX, hipY);
  ctx.lineTo(p.x - 42 * s * lean, p.y - 8 * s);
  ctx.stroke();
  // Slider shoe.
  ctx.strokeStyle = '#e8eef4';
  ctx.lineWidth = 5 * s;
  ctx.beginPath();
  ctx.moveTo(p.x - 52 * s * lean, p.y - 6 * s);
  ctx.lineTo(p.x - 30 * s * lean, p.y - 6 * s);
  ctx.stroke();
  // Jacket torso, leaning into the sweep.
  ctx.strokeStyle = colour;
  ctx.lineWidth = 21 * s;
  ctx.beginPath();
  ctx.moveTo(hipX, hipY);
  ctx.lineTo(shoulderX, shoulderY);
  ctx.stroke();
  ctx.strokeStyle = dark;
  ctx.lineWidth = 21 * s;
  ctx.beginPath();
  ctx.moveTo(hipX, hipY);
  ctx.lineTo(hipX + (shoulderX - hipX) * 0.34, hipY + (shoulderY - hipY) * 0.34);
  ctx.stroke();
  // Jacket detail: chest stripe, zipper line and a shaded far side, so the
  // figure reads as kit, not a flat capsule.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 4.5 * s;
  ctx.beginPath();
  const stripeT = 0.62;
  ctx.moveTo(hipX + (shoulderX - hipX) * stripeT - 8 * s, hipY + (shoulderY - hipY) * stripeT);
  ctx.lineTo(hipX + (shoulderX - hipX) * stripeT + 9 * s, hipY + (shoulderY - hipY) * stripeT + 3 * s);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(6,24,36,0.55)';
  ctx.lineWidth = 2.4 * s;
  ctx.beginPath();
  ctx.moveTo(hipX + 3 * s * lean, hipY - 2 * s);
  ctx.lineTo(shoulderX + 3 * s * lean, shoulderY + 2 * s);
  ctx.stroke();
  // Trouser shading on the planted leg.
  ctx.strokeStyle = 'rgba(120,160,200,0.35)';
  ctx.lineWidth = 4 * s;
  ctx.beginPath();
  ctx.moveTo(hipX - 3 * s, hipY + 4 * s);
  ctx.lineTo(p.x - 7 * s, p.y - 4 * s);
  ctx.stroke();
  // Broom: shaft from the hands down to the brush head on the ice ahead.
  const handX = shoulderX + 20 * s * lean;
  const handY = shoulderY + 30 * s;
  const brushX = p.x + 46 * s * lean;
  const brushY = p.y - 3 * s;
  ctx.strokeStyle = '#7a5326';
  ctx.lineWidth = 5.5 * s;
  ctx.beginPath();
  ctx.moveTo(shoulderX - 8 * s * lean, shoulderY + 6 * s);
  ctx.lineTo(brushX, brushY);
  ctx.stroke();
  // Arms to the shaft.
  ctx.strokeStyle = colour;
  ctx.lineWidth = 9 * s;
  ctx.beginPath();
  ctx.moveTo(shoulderX, shoulderY);
  ctx.lineTo(handX, handY);
  ctx.stroke();
  // Gloves on the shaft.
  ctx.fillStyle = '#142636';
  ctx.beginPath();
  ctx.arc(handX, handY, 6 * s, 0, Math.PI * 2);
  ctx.fill();
  // Brush head.
  ctx.fillStyle = '#c9a35f';
  ctx.save();
  ctx.translate(brushX, brushY);
  ctx.rotate(0.16 * lean);
  roundRect(ctx, -19 * s, -6 * s, 38 * s, 11 * s, 4 * s);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,64,28,0.8)';
  ctx.lineWidth = 1.6 * s;
  for (let b = -3; b <= 3; b++) {
    ctx.beginPath();
    ctx.moveTo(b * 5 * s, 4 * s);
    ctx.lineTo(b * 5 * s - 2 * s, 9 * s);
    ctx.stroke();
  }
  ctx.restore();
  // Head with team beanie.
  const headX = shoulderX + 9 * s * lean;
  const headY = shoulderY - 17 * s;
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath();
  ctx.arc(headX, headY, 12.5 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.arc(headX, headY - 2 * s, 12.5 * s, Math.PI * 1.02, Math.PI * 2.02);
  ctx.fill();
  roundRect(ctx, headX - 13 * s, headY - 6 * s, 26 * s, 6 * s, 3 * s);
  ctx.fill();
  // Hair bun and a nose in profile, facing down the sheet.
  ctx.fillStyle = '#3a2a1c';
  ctx.beginPath();
  ctx.arc(headX - 11 * s * lean, headY - 8 * s, 5.5 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8b98d';
  ctx.beginPath();
  ctx.arc(headX + 12 * s * lean, headY + 2 * s, 3.4 * s, 0, Math.PI * 2);
  ctx.fill();
  if (label) {
    ctx.font = '700 12px Arial, sans-serif';
    const w = ctx.measureText(label).width + 18;
    ctx.fillStyle = 'rgba(7,24,40,0.90)';
    roundRect(ctx, p.x - w / 2, p.y - h - 30, w, 22, 11);
    ctx.fill();
    text(ctx, label, p.x, p.y - h - 19, 12, INK, 'center');
  }
}

function drawPeople(ctx, state) {
  // The skip stands behind the house, broom down as the target.
  const skipTeam = TEAMS[state.turnTeam];
  drawFigure(ctx, SHEET.houseX + 9.5, state.turnTeam === 'venn' ? -13.5 : 13.5,
    skipTeam.colour, skipTeam.dark,
    state.turnTeam === 'venn' ? 'JUNO (VICE)' : `${state.skip.name.split(' ')[0].toUpperCase()} (SKIP)`, -1);
  // Sweepers flank the travelling stone, big and leaning in.
  const moving = state.movingStone;
  if (moving && moving.live) {
    const team = TEAMS[moving.team];
    const names = moving.team === 'venn' ? ['JUNO', 'ELLIS'] : ['SWEEP', 'SWEEP'];
    const wobble = Math.sin(state.time * 14) * 0.5;
    drawFigure(ctx, moving.x - 0.5, moving.y + 5.4 + wobble, team.colour, team.dark, names[0]);
    drawFigure(ctx, moving.x + 3.2, moving.y - 5.4 - wobble, team.colour, team.dark, names[1]);
    if (state.sweeping) {
      const p = toScreen(moving.x, moving.y);
      ctx.fillStyle = 'rgba(7,24,40,0.92)';
      roundRect(ctx, p.x + 26, p.y - 168 * scaleAt(moving.x).s, 116, 28, 14);
      ctx.fill();
      text(ctx, 'SWEEPING!', p.x + 84, p.y - 168 * scaleAt(moving.x).s + 14, 16, '#ffd94d', 'center');
    }
  }
  // Mara in the hack while aiming, stone at her slider.
  if (state.screen === 'aim') {
    drawFigure(ctx, SHEET.hackX - 0.5, 3.6, TEAMS.venn.colour, TEAMS.venn.dark, 'MARA');
  }
}

function drawPreview(ctx, state) {
  if (state.screen !== 'aim' || !state.previewPoints) return;
  const limit = Math.floor(state.previewPoints.length * state.previewShare);
  for (let i = 2; i < limit; i += 2) {
    const pt = state.previewPoints[i];
    const p = toScreen(pt.x, pt.y);
    ctx.fillStyle = 'rgba(9,110,99,0.92)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.4 + 3.4 * scaleAt(pt.x).s, 0, Math.PI * 2);
    ctx.fill();
  }
  if (state.previewEnd) {
    const p = toScreen(state.previewEnd.x, state.previewEnd.y);
    const r = 17 * scaleAt(state.previewEnd.x).s + 3;
    ctx.strokeStyle = '#0b6e63';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * 0.82, 0, 0, Math.PI * 2);
    ctx.stroke();
    text(ctx, 'LINE', p.x, p.y - r - 14, 12, '#0b6e63', 'center');
  }
}

function drawTopBar(ctx, state) {
  panel(ctx, 24, 14, 1232, 58);
  text(ctx, 'BUTTON & BROOM', 44, 36, 27, INK, 'left', 800, 'Georgia, serif');
  text(ctx, 'Blackwater Curling Club · est. 1911 · Mara\'s winter ladder', 44, 60, 13, DIM, 'left', 400, 'Georgia, serif');
  const mid = 640;
  text(ctx, `END ${Math.min(state.end, MATCH.ends)} / ${MATCH.ends}`, mid, 32, 20, '#ffd94d', 'center');
  const hammerName = state.hammer === 'venn' ? 'VENN' : state.skip.name.split(' ').pop().toUpperCase();
  text(ctx, `HAMMER: ${hammerName}  (last stone)`, mid, 58, 13, DIM, 'center');
  text(ctx, `VENN ${state.scores.venn}`, 930, 36, 26, TEAMS.venn.handle, 'center');
  text(ctx, '-', 1010, 36, 22, DIM, 'center');
  text(ctx, `${state.scores.foe} ${state.skip.name.split(' ').pop().toUpperCase()}`, 1100, 36, 26, TEAMS.foe.handle, 'center');
  text(ctx, `${state.skip.rink}  ·  ${state.skip.iceName}`, 1020, 60, 12, DIM, 'center', 400);
}

function drawSidePanel(ctx, state) {
  const x = 968;
  panel(ctx, x, 86, 288, 478);
  text(ctx, 'SHOT CALL', x + 18, 108, 16, '#ffd94d');
  text(ctx, 'keys 1-4', x + 270, 108, 12, DIM, 'right', 400);
  SHOT_CALLS.forEach((call, i) => {
    const y = 126 + i * 66;
    const selected = state.aim.call === call.id;
    ctx.fillStyle = selected ? 'rgba(25,184,166,0.30)' : 'rgba(255,255,255,0.06)';
    roundRect(ctx, x + 14, y, 260, 56, 10);
    ctx.fill();
    ctx.strokeStyle = selected ? TEAMS.venn.handle : LINE;
    ctx.lineWidth = selected ? 2.5 : 1;
    ctx.stroke();
    text(ctx, `${call.key}  ${call.name}`, x + 28, y + 19, 17, selected ? '#ffffff' : INK);
    text(ctx, call.blurb, x + 28, y + 41, 12.5, DIM, 'left', 400);
  });
  const py = 402;
  text(ctx, 'WEIGHT (hold mouse / SPACE, release)', x + 18, py, 12, DIM);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  roundRect(ctx, x + 18, py + 14, 252, 18, 8);
  ctx.fill();
  const power = state.screen === 'aim' ? state.aim.power : 0;
  const grad = ctx.createLinearGradient(x + 18, 0, x + 270, 0);
  grad.addColorStop(0, '#19b8a6');
  grad.addColorStop(0.7, '#ffd94d');
  grad.addColorStop(1, '#d64550');
  ctx.fillStyle = grad;
  if (power > 0.01) {
    roundRect(ctx, x + 18, py + 14, 252 * Math.min(1, power), 18, 8);
    ctx.fill();
  }
  text(ctx, `${Math.round(power * 100)}%`, x + 270, py + 40, 13, INK, 'right');
  const turnLabel = state.aim.turn > 0 ? 'IN-TURN  (curls up)' : 'OUT-TURN  (curls down)';
  text(ctx, `TURN: ${turnLabel}   Q / E`, x + 18, py + 40, 13, INK);
  const iy = 486;
  text(ctx, 'ICE REPORT', x + 18, iy, 13, '#ffd94d');
  text(ctx, `Pebble wear ${Math.round(state.iceWear * 100)}%  ·  sweep ${state.bonuses.sweep.toFixed(1)}x`, x + 18, iy + 22, 12.5, DIM, 'left', 400);
  const rock = shotRock(state.stones);
  const rockText = rock
    ? `Shot rock: ${rock.team === 'venn' ? 'VENN' : state.skip.name.split(' ').pop().toUpperCase()} by ${rock.margin === Infinity ? 'a mile' : `${rock.margin.toFixed(1)} m`}`
    : 'Shot rock: house is empty';
  text(ctx, rockText, x + 18, iy + 44, 12.5, INK, 'left', 400);
}

function drawBottomBar(ctx, state) {
  panel(ctx, 24, 580, 1232, 126);
  text(ctx, 'SCOREBOARD', 44, 600, 13, '#ffd94d');
  const cellW = 52;
  for (let e = 1; e <= MATCH.ends; e++) {
    const x = 44 + (e - 1) * cellW;
    ctx.fillStyle = e === state.end ? 'rgba(255,217,77,0.22)' : 'rgba(255,255,255,0.06)';
    roundRect(ctx, x, 614, cellW - 6, 44, 7);
    ctx.fill();
    text(ctx, `E${e}`, x + (cellW - 6) / 2, 626, 11, DIM, 'center');
    const row = state.endScores[e - 1];
    const label = row ? (row.team === 'venn' ? `V+${row.points}` : row.team === 'foe' ? `F+${row.points}` : 'blank') : '·';
    text(ctx, label, x + (cellW - 6) / 2, 646, 14, row && row.team === 'venn' ? TEAMS.venn.handle : row && row.team === 'foe' ? TEAMS.foe.handle : DIM, 'center');
  }
  const sx = 486;
  text(ctx, 'STONES LEFT THIS END', sx, 600, 13, '#ffd94d');
  for (const [team, y] of [['venn', 626], ['foe', 650]]) {
    text(ctx, team === 'venn' ? 'VENN' : state.skip.name.split(' ').pop().toUpperCase(), sx, y, 12, TEAMS[team].handle);
    for (let i = 0; i < MATCH.stonesPerTeam; i++) {
      ctx.fillStyle = i < state.stonesLeft[team] ? TEAMS[team].colour : 'rgba(255,255,255,0.14)';
      ctx.beginPath();
      ctx.arc(sx + 86 + i * 24, y, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  text(ctx, state.message, 820, 606, 16, INK, 'left', 700);
  text(ctx, 'Mouse aims · hold + release delivers · SPACE sweeps a travelling stone', 820, 634, 12.5, DIM, 'left', 400);
  text(ctx, '1-4 shot call · Q/E turn · P pause · M mute · R restart match', 820, 656, 12.5, DIM, 'left', 400);
  const ladder = SKIPS.map((s, i) => (i < state.skipIndex ? `${s.name.split(' ')[0]} ✓` : i === state.skipIndex ? `▶ ${s.name.split(' ')[0]}` : s.name.split(' ')[0])).join('  ·  ');
  text(ctx, `Ladder: ${ladder}`, 820, 682, 12.5, '#ffd94d', 'left', 400);
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(4,12,24,0.62)';
  ctx.fillRect(24, 150, 920, 414);
  text(ctx, 'BUTTON & BROOM', 484, 226, 58, INK, 'center', 800, 'Georgia, serif');
  text(ctx, 'Eight Ends at Blackwater Curling Club, est. 1911', 484, 274, 24, '#ffd94d', 'center', 400, 'Georgia, serif');
  text(ctx, 'Mara Venn has one winter to climb five skips, from Bram Kettle', 484, 322, 17, INK, 'center', 400);
  text(ctx, 'on the millpond to Odette Crane under the final-night lanterns.', 484, 348, 17, INK, 'center', 400);
  text(ctx, '8 ends · 16 stones an end · hammer + free-guard rules · sweeping physics', 484, 392, 15, DIM, 'center');
  text(ctx, '4 shot calls · the ghost of the last stone stays lit on the ice', 484, 418, 15, DIM, 'center');
  ctx.fillStyle = TEAMS.venn.colour;
  roundRect(ctx, 364, 448, 240, 54, 12);
  ctx.fill();
  text(ctx, 'CLICK TO PLAY', 484, 476, 20, '#ffffff', 'center');
  text(ctx, `"${state.skip.quote}" — ${state.skip.name}`, 484, 534, 14, DIM, 'center', 400, 'Georgia, serif');
}

function drawChoice(ctx, state) {
  ctx.fillStyle = 'rgba(4,12,24,0.52)';
  ctx.fillRect(24, 150, 920, 414);
  text(ctx, state.choiceTitle, 484, 196, 30, INK, 'center', 800, 'Georgia, serif');
  text(ctx, state.choiceBlurb, 484, 234, 16, DIM, 'center', 400);
  ICE_READS.forEach((read, i) => {
    const x = 84 + i * 292;
    ctx.fillStyle = 'rgba(25,184,166,0.18)';
    roundRect(ctx, x, 272, 268, 190, 14);
    ctx.fill();
    ctx.strokeStyle = TEAMS.venn.handle;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, `${i + 1}`, x + 134, 314, 30, '#ffd94d', 'center');
    text(ctx, read.name, x + 134, 362, 19, INK, 'center');
    const words = read.blurb.split(' ');
    let line1 = '';
    let line2 = '';
    for (const w of words) {
      if ((line1 + ' ' + w).length < 26) line1 = (line1 + ' ' + w).trim();
      else line2 = (line2 + ' ' + w).trim();
    }
    text(ctx, line1, x + 134, 398, 14, DIM, 'center', 400);
    text(ctx, line2, x + 134, 422, 14, DIM, 'center', 400);
  });
  text(ctx, 'Click a card, or press 1 / 2 / 3', 484, 514, 15, DIM, 'center', 400);
}

function drawDebrief(ctx, state) {
  ctx.fillStyle = 'rgba(4,12,24,0.88)';
  roundRect(ctx, 24, 150, 496, 414, 14);
  ctx.fill();
  const won = state.scores.venn > state.scores.foe;
  text(ctx, won ? 'MARA TAKES THE MATCH' : `${state.skip.name.toUpperCase()} HOLDS THE SHEET`, 272, 196, 25, won ? '#ffd94d' : INK, 'center', 800, 'Georgia, serif');
  text(ctx, `Final: VENN ${state.scores.venn} — ${state.scores.foe} ${state.skip.name.split(' ').pop().toUpperCase()} over ${MATCH.ends} ends`, 272, 236, 16, INK, 'center');
  text(ctx, 'SHOT LEDGER', 272, 276, 15, '#ffd94d', 'center');
  const rows = state.ledger.slice(-6);
  rows.forEach((row, i) => {
    text(ctx, row, 272, 306 + i * 30, 14, i % 2 ? DIM : INK, 'center', 400);
  });
  const next = state.nextSkipName;
  text(ctx, won && next ? `Next on the ladder: ${next}. Click to play on.` : won ? 'Blackwater champion. Click to defend the sheet.' : 'Click to run it back. The ice remembers.', 272, 524, 15, DIM, 'center', 400);
}

function drawMeasure(ctx, state) {
  if (state.screen !== 'debrief') return;
  const house = toScreen(SHEET.houseX, 0);
  let measureIndex = 0;
  for (const stone of state.stones) {
    if (!inHouse(stone)) continue;
    measureIndex += 1;
    const p = toScreen(stone.x, stone.y);
    ctx.strokeStyle = stone.team === 'venn' ? TEAMS.venn.handle : TEAMS.foe.handle;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(house.x, house.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const mx = (house.x + p.x) / 2;
    const my = (house.y + p.y) / 2 - 16 - (measureIndex % 3) * 20;
    ctx.fillStyle = 'rgba(7,24,40,0.88)';
    roundRect(ctx, mx - 26, my - 11, 52, 22, 11);
    ctx.fill();
    text(ctx, `${distanceToButton(stone).toFixed(1)}m`, mx, my, 12, INK, 'center');
  }
}

export function drawScene(ctx, state) {
  drawArena(ctx, state);
  drawSheet(ctx, state);
  drawGhost(ctx, state);
  drawBrushTrail(ctx, state);
  drawPreview(ctx, state);
  // Stones far to near so the close ones overlap correctly.
  const rock = shotRock(state.stones);
  const ordered = [...state.stones].filter((s) => s.live).sort((a, b) => a.x - b.x);
  for (const stone of ordered) drawStone(ctx, stone, rock && rock.stone === stone);
  drawPeople(ctx, state);
  if (state.movingStone && state.movingStone.live) drawStone(ctx, state.movingStone, false);
  drawTopBar(ctx, state);
  drawSidePanel(ctx, state);
  drawBottomBar(ctx, state);
  if (state.screen === 'title') drawTitle(ctx, state);
  if (state.screen === 'choice') drawChoice(ctx, state);
  if (state.screen === 'debrief') { drawDebrief(ctx, state); drawMeasure(ctx, state); }
  if (state.paused) {
    ctx.fillStyle = 'rgba(4,12,24,0.65)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    text(ctx, 'PAUSED — press P to resume', VIEW.width / 2, VIEW.height / 2, 34, INK, 'center');
  }
}
