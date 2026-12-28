// Rendering: a night sheet at Blackwater seen from above — lanterns, pine silhouettes,
// pebbled ice, painted house, granite stones with coloured handles, sweepers and their
// brush trail, plus the full match HUD (end, hammer, score, shot calls, ledger).
import { ICE_READS, MATCH, SHEET, SHOT_CALLS, TEAMS, VIEW } from './config.js';
import { distanceToButton, inHouse, shotRock } from './physics.js';

// World -> screen. Uniform scale so stones and house stay round.
const SCALE = 9.2;
const ORIGIN_X = 30;
const ORIGIN_Y = 332;
export function toScreen(x, y) {
  return { x: ORIGIN_X + x * SCALE, y: ORIGIN_Y - y * SCALE };
}
function px(units) { return units * SCALE; }

const INK = '#eaf4ff';
const DIM = '#9db8d2';
const PANEL = 'rgba(10,24,42,0.88)';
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

function drawNight(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#071426');
  grad.addColorStop(0.55, '#0b2138');
  grad.addColorStop(1, '#06101f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Stars and falling snow, deterministic so screenshots are stable.
  const rand = seeded(20261228);
  ctx.fillStyle = 'rgba(220,238,255,0.7)';
  for (let i = 0; i < 90; i++) ctx.fillRect(rand() * VIEW.width, rand() * 120, 2, 2);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 110; i++) {
    const x = (rand() * VIEW.width + time * 12 * (0.4 + rand())) % VIEW.width;
    const y = (rand() * VIEW.height + time * 26 * (0.5 + rand())) % VIEW.height;
    ctx.beginPath();
    ctx.arc(x, y, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Pine silhouettes along the top and bottom banks.
  ctx.fillStyle = '#04101e';
  for (let x = -10; x < VIEW.width; x += 34) {
    const h = 34 + ((x * 7919) % 26);
    ctx.beginPath();
    ctx.moveTo(x, 96);
    ctx.lineTo(x + 15, 96 - h);
    ctx.lineTo(x + 30, 96);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 8, 640);
    ctx.lineTo(x + 23, 640 + h * 0.8);
    ctx.lineTo(x + 38, 640);
    ctx.closePath();
    ctx.fill();
  }
  // Lanterns on posts around the sheet.
  for (const lx of [70, 300, 530, 760, 930]) {
    for (const ly of [158, 508]) {
      const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 30);
      glow.addColorStop(0, 'rgba(255,190,90,0.38)');
      glow.addColorStop(1, 'rgba(255,190,90,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lx, ly, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd28a';
      ctx.beginPath();
      ctx.arc(lx, ly, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawSheet(ctx, state) {
  const left = toScreen(0, SHEET.halfWidth);
  const right = toScreen(98, -SHEET.halfWidth);
  // Wooden boards, then ice.
  ctx.fillStyle = '#4a3220';
  roundRect(ctx, left.x - 14, left.y - 14, right.x - left.x + 28, right.y - left.y + 28, 16);
  ctx.fill();
  ctx.fillStyle = '#5d4028';
  roundRect(ctx, left.x - 8, left.y - 8, right.x - left.x + 16, right.y - left.y + 16, 12);
  ctx.fill();
  const ice = ctx.createLinearGradient(left.x, left.y, right.x, right.y);
  ice.addColorStop(0, '#dceefb');
  ice.addColorStop(0.5, '#c4e2f6');
  ice.addColorStop(1, '#e6f3fd');
  ctx.fillStyle = ice;
  roundRect(ctx, left.x, left.y, right.x - left.x, right.y - left.y, 8);
  ctx.fill();

  // Pebble texture and skate scratches; wear shows as duller patches late in a match.
  const rand = seeded(777);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 700; i++) {
    ctx.fillRect(left.x + rand() * (right.x - left.x), left.y + rand() * (right.y - left.y), 2, 2);
  }
  ctx.strokeStyle = 'rgba(120,165,205,0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 46; i++) {
    const x = left.x + rand() * (right.x - left.x);
    const y = left.y + rand() * (right.y - left.y);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 30 + rand() * 90, y + (rand() - 0.5) * 14);
    ctx.stroke();
  }
  if (state.iceWear > 0.25) {
    ctx.fillStyle = `rgba(150,180,210,${Math.min(0.35, state.iceWear * 0.4)})`;
    const house = toScreen(SHEET.houseX, 0);
    ctx.beginPath();
    ctx.ellipse(house.x - 60, house.y, 190, 92, 0, 0, Math.PI * 2);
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
  // Free-guard zone shading, centre line, hog line, tee line, back line.
  const fgA = toScreen(SHEET.hogX, SHEET.halfWidth);
  const fgB = toScreen(SHEET.houseX - SHEET.houseR, -SHEET.halfWidth);
  ctx.fillStyle = 'rgba(25,184,166,0.10)';
  ctx.fillRect(fgA.x, fgA.y, fgB.x - fgA.x, fgB.y - fgA.y);
  text(ctx, 'FREE-GUARD ZONE', (fgA.x + fgB.x) / 2, fgA.y + 16, 11, 'rgba(11,110,99,0.85)', 'center');
  line(0, 0, 98, 0, 'rgba(40,90,140,0.45)', 2);
  line(SHEET.hogX, SHEET.halfWidth, SHEET.hogX, -SHEET.halfWidth, '#d64550', 7);
  text(ctx, 'HOG LINE', toScreen(SHEET.hogX, 0).x, left.y + 16, 11, '#b02a35', 'center');
  line(SHEET.houseX, SHEET.halfWidth, SHEET.houseX, -SHEET.halfWidth, 'rgba(40,90,140,0.5)', 2);
  line(SHEET.backX, SHEET.halfWidth, SHEET.backX, -SHEET.halfWidth, '#d64550', 4);
  text(ctx, 'BACK LINE', toScreen(SHEET.backX, 0).x, right.y - 14, 11, '#b02a35', 'center');

  // The house: 12-foot blue, 8-foot white, 4-foot red, button.
  const house = toScreen(SHEET.houseX, 0);
  const rings = [
    [SHEET.houseR, '#2b6cb0'],
    [SHEET.houseR * 0.66, '#f4f9ff'],
    [SHEET.houseR * 0.38, '#d64550'],
    [0.55, '#f4f9ff'],
  ];
  for (const [r, colour] of rings) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(house.x, house.y, px(r), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(20,60,100,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(house.x, house.y, px(SHEET.houseR), 0, Math.PI * 2);
  ctx.stroke();
  text(ctx, 'THE HOUSE', house.x, house.y - px(SHEET.houseR) - 14, 12, '#1d4e79', 'center');

  // Painted rink name under the ice and the stone rack along the near board.
  const paint = toScreen(20, -10.5);
  text(ctx, 'B L A C K W A T E R', paint.x, paint.y, 26, 'rgba(43,108,176,0.28)', 'center', 800, 'Georgia, serif');
  for (let i = 0; i < 8; i++) {
    const rx = left.x + 60 + i * 34;
    const ry = right.y + 18;
    ctx.fillStyle = '#8b99a8';
    ctx.beginPath();
    ctx.arc(rx, ry, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i % 2 ? TEAMS.foe.colour : TEAMS.venn.colour;
    roundRect(ctx, rx - 7, ry - 3, 14, 6, 3);
    ctx.fill();
  }
  text(ctx, 'STONE RACK', left.x + 60 + 3.5 * 34, right.y + 40, 10, DIM, 'center');

  // The hack Mara delivers from.
  const hack = toScreen(SHEET.hackX, 0);
  ctx.fillStyle = '#22303f';
  roundRect(ctx, hack.x - 16, hack.y - 20, 12, 40, 4);
  ctx.fill();
  text(ctx, 'HACK', hack.x - 4, hack.y + 38, 11, '#33506e', 'center');
}

function drawBrushTrail(ctx, state) {
  if (!state.brushTrail || state.brushTrail.length < 2) return;
  ctx.lineCap = 'round';
  // A swept path reads as polished glass: teal edge under a bright core, so it
  // stays visible on pale ice in a still frame.
  for (const [colour, extra] of [['rgba(11,140,125,0.75)', 7], ['rgba(255,255,255,0.95)', 0]]) {
    for (let i = 1; i < state.brushTrail.length; i++) {
      const a = toScreen(state.brushTrail[i - 1].x, state.brushTrail[i - 1].y);
      const b = toScreen(state.brushTrail[i].x, state.brushTrail[i].y);
      const fade = i / state.brushTrail.length;
      ctx.strokeStyle = colour;
      ctx.lineWidth = 3 + fade * 12 + extra;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }
  const head = state.brushTrail[state.brushTrail.length - 1];
  const hp = toScreen(head.x, head.y);
  ctx.fillStyle = 'rgba(7,30,40,0.88)';
  roundRect(ctx, hp.x - 118, hp.y - 52, 96, 22, 11);
  ctx.fill();
  text(ctx, 'BRUSH TRAIL', hp.x - 70, hp.y - 41, 11, '#7df0dd', 'center');
}

function drawStone(ctx, stone, counting) {
  const p = toScreen(stone.x, stone.y);
  const r = px(SHEET.stoneR);
  const team = TEAMS[stone.team];
  ctx.fillStyle = 'rgba(20,50,80,0.30)';
  ctx.beginPath();
  ctx.ellipse(p.x + 3, p.y + 5, r, r * 0.82, 0, 0, Math.PI * 2);
  ctx.fill();
  const granite = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.4, r * 0.15, p.x, p.y, r);
  granite.addColorStop(0, '#e8edf2');
  granite.addColorStop(0.65, '#9aa7b4');
  granite.addColorStop(1, '#5d6b7a');
  ctx.fillStyle = granite;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = counting ? '#ffd94d' : 'rgba(30,45,60,0.7)';
  ctx.lineWidth = counting ? 3.5 : 1.5;
  ctx.stroke();
  // Coloured handle, rotating with the stone's turn.
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(stone.spin || 0);
  ctx.fillStyle = team.colour;
  roundRect(ctx, -r * 0.62, -r * 0.30, r * 1.24, r * 0.60, r * 0.28);
  ctx.fill();
  ctx.fillStyle = team.handle;
  roundRect(ctx, -r * 0.62, -r * 0.30, r * 1.24, r * 0.24, r * 0.12);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 0.16, 0, Math.PI * 2);
  ctx.fill();
}

function drawFigure(ctx, x, y, colour, broomAngle, label) {
  // A little curler from above: head, shoulders, broom angled to the ice.
  ctx.strokeStyle = '#6b4a2a';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(broomAngle) * 34, y + Math.sin(broomAngle) * 34);
  ctx.stroke();
  ctx.fillStyle = '#8a6a42';
  const bx = x + Math.cos(broomAngle) * 38;
  const by = y + Math.sin(broomAngle) * 38;
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(broomAngle + Math.PI / 2);
  roundRect(ctx, -13, -4, 26, 8, 3);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.ellipse(x, y, 11, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath();
  ctx.arc(x, y - 4, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(x, y - 7, 7, Math.PI, Math.PI * 2);
  ctx.fill();
  if (label) {
    ctx.font = '700 11px Arial, sans-serif';
    const w = ctx.measureText(label).width + 16;
    ctx.fillStyle = 'rgba(7,24,40,0.88)';
    roundRect(ctx, x - w / 2, y + 17, w, 20, 10);
    ctx.fill();
    text(ctx, label, x, y + 27, 11, INK, 'center');
  }
}

function drawPeople(ctx, state) {
  // The skip stands at the house with the broom down as the target.
  const skipPos = toScreen(SHEET.houseX + 9.5, state.turnTeam === 'venn' ? -6 : 6);
  const skipColour = TEAMS[state.turnTeam].colour;
  drawFigure(ctx, skipPos.x, skipPos.y, skipColour, Math.PI, state.turnTeam === 'venn' ? 'JUNO (VICE)' : `${state.skip.name.split(' ')[0].toUpperCase()} (SKIP)`);
  // Sweepers flank the travelling stone.
  const moving = state.movingStone;
  if (moving && moving.live) {
    const p = toScreen(moving.x, moving.y);
    const colour = TEAMS[moving.team].colour;
    const names = moving.team === 'venn' ? ['JUNO', 'ELLIS'] : ['SWEEP', 'SWEEP'];
    const wobble = Math.sin(state.time * 14) * 5;
    drawFigure(ctx, p.x + 36, p.y - 42 + wobble, colour, Math.PI / 2.4, names[0]);
    drawFigure(ctx, p.x + 36, p.y + 42 - wobble, colour, -Math.PI / 2.4, names[1]);
    if (state.sweeping) {
      ctx.fillStyle = 'rgba(7,24,40,0.9)';
      roundRect(ctx, p.x - 52, p.y - 86, 104, 26, 13);
      ctx.fill();
      text(ctx, 'SWEEPING!', p.x, p.y - 73, 15, '#ffd94d', 'center');
    }
  }
  // Mara in the hack while aiming.
  if (state.screen === 'aim') {
    const hack = toScreen(SHEET.hackX - 0.6, 3.4);
    drawFigure(ctx, hack.x, hack.y, TEAMS.venn.colour, 0.5, 'MARA');
  }
}

function drawPreview(ctx, state) {
  if (state.screen !== 'aim' || !state.previewPoints) return;
  ctx.fillStyle = 'rgba(11,110,99,0.9)';
  const limit = Math.floor(state.previewPoints.length * state.previewShare);
  for (let i = 2; i < limit; i += 2) {
    const p = toScreen(state.previewPoints[i].x, state.previewPoints[i].y);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  if (state.previewEnd) {
    const p = toScreen(state.previewEnd.x, state.previewEnd.y);
    ctx.strokeStyle = '#0b6e63';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, px(SHEET.stoneR), 0, Math.PI * 2);
    ctx.stroke();
    text(ctx, 'LINE', p.x, p.y - 24, 11, '#0b6e63', 'center');
  }
}

function drawTopBar(ctx, state) {
  panel(ctx, 24, 14, 1232, 58);
  text(ctx, 'BUTTON & BROOM', 44, 36, 27, INK, 'left', 800, 'Georgia, serif');
  text(ctx, 'Eight Ends at Blackwater', 44, 60, 13, DIM, 'left', 400, 'Georgia, serif');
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
  // Power and turn.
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
  // Ice report.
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
  // Scoreboard by end.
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
  // Stones remaining.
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
  // Message and controls.
  text(ctx, state.message, 820, 606, 16, INK, 'left', 700);
  text(ctx, 'Mouse aims · hold + release delivers · SPACE sweeps a travelling stone', 820, 634, 12.5, DIM, 'left', 400);
  text(ctx, '1-4 shot call · Q/E turn · P pause · M mute · R restart match', 820, 656, 12.5, DIM, 'left', 400);
  text(ctx, `Skip ${state.skipIndex + 1}/5: ${state.skip.name}, ${state.skip.rink}`, 820, 682, 12.5, DIM, 'left', 400);
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(4,12,24,0.72)';
  ctx.fillRect(24, 86, 920, 478);
  text(ctx, 'BUTTON & BROOM', 484, 190, 58, INK, 'center', 800, 'Georgia, serif');
  text(ctx, 'Eight Ends at Blackwater', 484, 238, 26, '#ffd94d', 'center', 400, 'Georgia, serif');
  text(ctx, 'Mara Venn has one winter to climb five skips, from Bram Kettle', 484, 292, 17, INK, 'center', 400);
  text(ctx, 'on the millpond to Odette Crane under the final-night lanterns.', 484, 318, 17, INK, 'center', 400);
  text(ctx, '8 ends · 16 stones an end · hammer + free-guard rules · sweeping physics', 484, 362, 15, DIM, 'center');
  text(ctx, '4 shot calls · ice that wears · a ledger for every stone you throw', 484, 388, 15, DIM, 'center');
  ctx.fillStyle = TEAMS.venn.colour;
  roundRect(ctx, 364, 430, 240, 54, 12);
  ctx.fill();
  text(ctx, 'CLICK TO PLAY', 484, 458, 20, '#ffffff', 'center');
  text(ctx, `"${state.skip.quote}" — ${state.skip.name}`, 484, 524, 14, DIM, 'center', 400, 'Georgia, serif');
}

function drawChoice(ctx, state) {
  ctx.fillStyle = 'rgba(4,12,24,0.58)';
  ctx.fillRect(24, 86, 920, 478);
  text(ctx, state.choiceTitle, 484, 150, 30, INK, 'center', 800, 'Georgia, serif');
  text(ctx, state.choiceBlurb, 484, 190, 16, DIM, 'center', 400);
  ICE_READS.forEach((read, i) => {
    const x = 84 + i * 292;
    ctx.fillStyle = 'rgba(25,184,166,0.16)';
    roundRect(ctx, x, 240, 268, 190, 14);
    ctx.fill();
    ctx.strokeStyle = TEAMS.venn.handle;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, `${i + 1}`, x + 134, 282, 30, '#ffd94d', 'center');
    text(ctx, read.name, x + 134, 330, 19, INK, 'center');
    const words = read.blurb.split(' ');
    let line1 = '';
    let line2 = '';
    for (const w of words) {
      if ((line1 + ' ' + w).length < 26) line1 = (line1 + ' ' + w).trim();
      else line2 = (line2 + ' ' + w).trim();
    }
    text(ctx, line1, x + 134, 366, 14, DIM, 'center', 400);
    text(ctx, line2, x + 134, 390, 14, DIM, 'center', 400);
  });
  text(ctx, 'Click a card, or press 1 / 2 / 3', 484, 486, 15, DIM, 'center', 400);
}

function drawDebrief(ctx, state) {
  // Ledger panel on the left; the house and its measure lines stay visible.
  ctx.fillStyle = 'rgba(4,12,24,0.86)';
  roundRect(ctx, 24, 86, 600, 478, 14);
  ctx.fill();
  const won = state.scores.venn > state.scores.foe;
  text(ctx, won ? 'MARA TAKES THE MATCH' : `${state.skip.name.toUpperCase()} HOLDS THE SHEET`, 324, 140, 27, won ? '#ffd94d' : INK, 'center', 800, 'Georgia, serif');
  text(ctx, `Final: VENN ${state.scores.venn} — ${state.scores.foe} ${state.skip.name.split(' ').pop().toUpperCase()} over ${MATCH.ends} ends`, 324, 182, 18, INK, 'center');
  // Measure lines from the button to the counting stones, drawn on the sheet behind.
  text(ctx, 'SHOT LEDGER', 324, 224, 15, '#ffd94d', 'center');
  const rows = state.ledger.slice(-7);
  rows.forEach((row, i) => {
    text(ctx, row, 324, 254 + i * 30, 15, i % 2 ? DIM : INK, 'center', 400);
  });
  const next = state.nextSkipName;
  text(ctx, won && next ? `Next on the ladder: ${next}. Click to play on.` : won ? 'Blackwater champion. Click to defend the sheet.' : 'Click to run it back. The ice remembers.', 324, 512, 16, DIM, 'center', 400);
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
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(house.x, house.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(7,24,40,0.85)';
    roundRect(ctx, (house.x + p.x) / 2 - 24, (house.y + p.y) / 2 - 24 - (measureIndex % 3) * 16, 48, 20, 10);
    ctx.fill();
    text(ctx, `${distanceToButton(stone).toFixed(1)}m`, (house.x + p.x) / 2, (house.y + p.y) / 2 - 14 - (measureIndex % 3) * 16, 12, INK, 'center');
  }
}

export function drawScene(ctx, state) {
  drawNight(ctx, state.time);
  drawSheet(ctx, state);
  drawBrushTrail(ctx, state);
  drawPreview(ctx, state);
  const rock = shotRock(state.stones);
  for (const stone of state.stones) {
    if (stone.live) drawStone(ctx, stone, rock && rock.stone === stone);
  }
  drawPeople(ctx, state);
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
