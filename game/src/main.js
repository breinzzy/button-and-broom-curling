// BUTTON & BROOM — match flow: campaign ladder, ends, hammer, free-guard rule,
// player delivery (aim, charge, release, sweep), AI skip turns, ice-read choices
// between ends, and the shot ledger. Rendering lives in render.js, physics in
// physics.js; this file owns state and input.
import { ICE_READS, MATCH, PHYSICS, SHEET, SHOT_CALLS, SKIPS } from './config.js';
import { aiCallLine, chooseAiShot } from './ai.js';
import { SoundBank } from './audio.js';
import { allStopped, inFreeGuardZone, makeStone, pruneStones, scoreEnd, simulateShot, speedOf, stepStones } from './physics.js';
import { drawScene, toScreen } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = 1280;
canvas.height = 720;
const sound = new SoundBank();
const params = new URLSearchParams(location.search);

const state = {
  screen: 'title',
  time: 0,
  paused: false,
  frozenShot: false,
  skipIndex: 0,
  skip: SKIPS[0],
  end: 1,
  scores: { venn: 0, foe: 0 },
  endScores: [],
  hammer: 'foe',
  stones: [],
  stonesLeft: { venn: MATCH.stonesPerTeam, foe: MATCH.stonesPerTeam },
  turnTeam: 'venn',
  thrownThisEnd: 0,
  movingStone: null,
  sweeping: false,
  brushTrail: [],
  ghostPath: [], // the last stone's line, left on the ice as a lantern ghost
  ghostStone: null,
  stonePath: [],
  aim: { angle: 0, power: 0, charging: false, call: 'draw', turn: 1 },
  previewPoints: null,
  previewEnd: null,
  previewShare: 1,
  bonuses: { sweep: 1, preview: 1, curlControl: 1 },
  iceWear: 0,
  message: 'Click to play. Mara has the first stone.',
  ledger: [],
  choiceTitle: '',
  choiceBlurb: '',
  nextSkipName: null,
  aiTimer: 0,
  protectedGuards: [],
  lastCall: 'draw',
  seed: 1234567,
};

function ice() {
  return {
    friction: state.skip.friction * (1 - state.iceWear * 0.15),
    curl: state.skip.curl * (1 + state.iceWear * 0.2),
    sweepBonus: state.bonuses.sweep,
  };
}

function callById(id) {
  return SHOT_CALLS.find((c) => c.id === id) || SHOT_CALLS[0];
}

function launchPower(charge, callId) {
  return PHYSICS.maxPower * (0.45 + 0.55 * charge) * callById(callId).power;
}

function refreshPreview() {
  const charge = state.aim.charging || state.aim.power > 0 ? state.aim.power : 0.68;
  const call = callById(state.aim.call);
  const result = simulateShot(state.stones, {
    team: 'venn',
    angle: state.aim.angle,
    power: launchPower(charge, state.aim.call),
    turn: state.aim.turn * call.curl,
  }, ice());
  state.previewPoints = result.points;
  state.previewEnd = result.stone.live ? result.stone : null;
  state.previewShare = Math.min(1, call.preview * state.bonuses.preview);
}

function startMatch(skipIndex) {
  state.skipIndex = skipIndex;
  state.skip = SKIPS[skipIndex];
  state.end = 1;
  state.scores = { venn: 0, foe: 0 };
  state.endScores = [];
  state.hammer = 'foe';
  state.bonuses = { sweep: 1, preview: 1, curlControl: 1 };
  state.iceWear = 0;
  state.ledger = [];
  state.message = `"${state.skip.quote}" — ${state.skip.name}`;
  startEnd();
}

function startEnd() {
  state.stones = [];
  state.stonesLeft = { venn: MATCH.stonesPerTeam, foe: MATCH.stonesPerTeam };
  state.thrownThisEnd = 0;
  state.movingStone = null;
  state.brushTrail = [];
  state.turnTeam = state.hammer === 'venn' ? 'foe' : 'venn';
  beginTurn();
}

function beginTurn() {
  state.aim.power = 0;
  state.aim.charging = false;
  if (state.turnTeam === 'venn') {
    state.screen = 'aim';
    const left = state.stonesLeft.venn;
    state.message = left === 1 && state.hammer === 'venn'
      ? 'Hammer stone, Mara. The whole end rides on this one.'
      : `Mara to throw — ${left} stone${left === 1 ? '' : 's'} left this end.`;
    refreshPreview();
  } else {
    state.screen = 'aiThink';
    state.aiTimer = 1.0;
    state.message = `${state.skip.name} is reading the house...`;
  }
}

function throwStone(team, angle, power, turn, call) {
  // Snapshot protected free guards so the rule can be enforced after the stone settles.
  state.protectedGuards = state.thrownThisEnd < MATCH.freeGuardUntil - 1
    ? state.stones.filter((s) => s.team !== team && inFreeGuardZone(s)).map((s) => ({ stone: s, x: s.x, y: s.y }))
    : [];
  const stone = makeStone(team, SHEET.hackX, 0);
  stone.vx = Math.cos(angle) * power;
  stone.vy = Math.sin(angle) * power;
  stone.turn = turn;
  stone.thrown = true;
  state.stones.push(stone);
  state.stonesLeft[team] -= 1;
  state.thrownThisEnd += 1;
  state.movingStone = stone;
  state.lastCall = call;
  state.brushTrail = [{ x: stone.x, y: stone.y }];
  state.stonePath = [{ x: stone.x, y: stone.y }];
  state.screen = 'rolling';
  state.sweeping = false;
}

function settleStone() {
  const thrown = state.movingStone;
  const removed = pruneStones(state.stones, thrown);
  // Free-guard rule: an opponent guard removed too early is replaced and the
  // thrown stone comes off. Both skips know it; the ledger records it.
  let foul = false;
  for (const guard of state.protectedGuards) {
    if (!guard.stone.live || !inFreeGuardZone(guard.stone)) {
      guard.stone.live = true;
      guard.stone.x = guard.x;
      guard.stone.y = guard.y;
      guard.stone.vx = 0;
      guard.stone.vy = 0;
      foul = true;
    }
  }
  if (foul && thrown) {
    thrown.live = false;
    state.message = 'Free-guard foul! The guard is replaced, the thrown stone comes off.';
    state.ledger.push(`End ${state.end}: free-guard foul — guard replaced.`);
  } else if (removed.includes(thrown)) {
    state.message = thrown.x < SHEET.hogX ? 'Hogged! It never crossed the hog line.' : 'Through the house and gone.';
  }
  state.iceWear = Math.min(1, state.iceWear + state.skip.wear);
  // The lantern ghost: the thrown stone's whole line stays glowing on the ice
  // for the next skip to read, with its resting place marked.
  if (thrown && state.stonePath.length > 4) {
    state.ghostPath = state.stonePath;
    state.ghostStone = { x: thrown.x, y: thrown.y, team: thrown.team };
    state.ledger.push(`Ghost line left: ${thrown.team === 'venn' ? 'Mara' : state.skip.name.split(' ')[0]}'s ${state.lastCall || 'stone'} to ${Math.max(0, thrown.x - SHEET.hogX).toFixed(0)}m past the hog.`);
  }
  state.movingStone = null;
  state.sweeping = false;
  sound.setRumble(0);

  if (state.stonesLeft.venn === 0 && state.stonesLeft.foe === 0) {
    finishEnd();
    return;
  }
  state.turnTeam = state.turnTeam === 'venn' ? 'foe' : 'venn';
  beginTurn();
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  state.endScores.push({ team: result.team, points: result.points });
  if (result.team) {
    state.scores[result.team] += result.points;
    state.hammer = result.team === 'venn' ? 'foe' : 'venn';
  }
  const who = result.team === 'venn' ? 'VENN' : result.team === 'foe' ? state.skip.name.split(' ').pop().toUpperCase() : 'Nobody';
  const line = result.team
    ? `End ${state.end}: ${who} scores ${result.points}. Hammer to ${state.hammer === 'venn' ? 'VENN' : state.skip.name.split(' ').pop().toUpperCase()}.`
    : `End ${state.end}: blank. Hammer stays with ${state.hammer === 'venn' ? 'VENN' : state.skip.name.split(' ').pop().toUpperCase()}.`;
  state.ledger.push(line);
  sound.chime(result.team === 'venn');
  if (state.end >= MATCH.ends) {
    state.screen = 'debrief';
    const won = state.scores.venn > state.scores.foe;
    state.nextSkipName = won && state.skipIndex < SKIPS.length - 1 ? SKIPS[state.skipIndex + 1].name : null;
    state.message = line;
    return;
  }
  state.choiceTitle = line;
  state.choiceBlurb = `Score VENN ${state.scores.venn} — ${state.scores.foe} ${state.skip.name.split(' ').pop().toUpperCase()}. Read the ice before end ${state.end + 1}:`;
  state.screen = 'choice';
  state.message = line;
}

function pickIceRead(index) {
  const read = ICE_READS[index];
  if (!read) return;
  read.apply(state.bonuses);
  state.ledger.push(`Ice read: ${read.name}.`);
  state.end += 1;
  startEnd();
}

function aiThrow() {
  state.seed = (state.seed * 1103515245 + 12345) >>> 0;
  const shot = chooseAiShot({
    stones: state.stones,
    ice: ice(),
    skip: state.skip,
    stoneNumber: state.thrownThisEnd + 1,
    seed: state.seed,
  });
  state.message = aiCallLine(state.skip, shot.call);
  throwStone('foe', shot.angle, shot.power, shot.turn, shot.call);
}

const keys = new Set();
let mouseDown = false;
let trailTimer = 0;
let swishTimer = 0;

function update(dt) {
  if (state.paused || state.frozenShot) return;
  state.time += dt;
  if (state.screen === 'aim') {
    if (keys.has('q')) state.aim.turn = 1;
    if (keys.has('e')) state.aim.turn = -1;
    if (keys.has('arrowup')) state.aim.angle -= 0.25 * dt;
    if (keys.has('arrowdown')) state.aim.angle += 0.25 * dt;
    state.aim.angle = Math.max(-0.14, Math.min(0.14, state.aim.angle));
    if (state.aim.charging) {
      state.aim.power = Math.min(1, state.aim.power + dt / 1.5);
    }
    refreshPreview();
  } else if (state.screen === 'aiThink') {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0) aiThrow();
  } else if (state.screen === 'rolling' && state.movingStone) {
    const stone = state.movingStone;
    const playerStone = stone.team === 'venn';
    // Sweepers work when called: the player holds SPACE/click; the AI sweeps
    // its own stone once it is past the hog line and slowing.
    state.sweeping = playerStone
      ? (keys.has(' ') || mouseDown)
      : stone.x > SHEET.hogX && speedOf(stone) < 7;
    const events = stepStones(state.stones, dt, ice(), state.sweeping, stone);
    for (const event of events) {
      sound.clack(event.force);
      if (event.force > 2.5) state.message = 'Granite on granite! The house rearranges.';
    }
    sound.setRumble(speedOf(stone) * 0.016);
    if (state.stonePath.length === 0 || Math.hypot(stone.x - state.stonePath[state.stonePath.length - 1].x, stone.y - state.stonePath[state.stonePath.length - 1].y) > 1.6) {
      state.stonePath.push({ x: stone.x, y: stone.y });
    }
    trailTimer -= dt;
    if (state.sweeping && trailTimer <= 0) {
      state.brushTrail.push({ x: stone.x, y: stone.y });
      if (state.brushTrail.length > 90) state.brushTrail.shift();
      trailTimer = 0.045;
    }
    swishTimer -= dt;
    if (state.sweeping && swishTimer <= 0) {
      sound.swish();
      swishTimer = 0.22;
    }
    if (allStopped(state.stones)) settleStone();
  }
}

function deliver() {
  const call = callById(state.aim.call);
  const charge = Math.max(0.08, state.aim.power);
  state.message = `Mara delivers the ${call.name.toLowerCase()}... sweep it home!`;
  throwStone('venn', state.aim.angle, launchPower(charge, state.aim.call), state.aim.turn * call.curl * state.bonuses.curlControl, state.aim.call);
}

function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (1280 / rect.width),
    y: (event.clientY - rect.top) * (720 / rect.height),
  };
}

canvas.addEventListener('mousemove', (event) => {
  if (state.screen !== 'aim') return;
  const pos = canvasPos(event);
  const hack = toScreen(SHEET.hackX, 0);
  const angle = Math.atan2(-(pos.y - hack.y), Math.max(40, pos.x - hack.x));
  state.aim.angle = Math.max(-0.14, Math.min(0.14, angle));
});

canvas.addEventListener('mousedown', (event) => {
  sound.unlock();
  mouseDown = true;
  const pos = canvasPos(event);
  if (state.screen === 'title') {
    startMatch(0);
    return;
  }
  if (state.screen === 'debrief') {
    const won = state.scores.venn > state.scores.foe;
    startMatch(won ? Math.min(SKIPS.length - 1, state.skipIndex + 1) : state.skipIndex);
    return;
  }
  if (state.screen === 'choice') {
    for (let i = 0; i < 3; i++) {
      const x = 84 + i * 292;
      if (pos.x >= x && pos.x <= x + 268 && pos.y >= 272 && pos.y <= 462) pickIceRead(i);
    }
    return;
  }
  // Shot-call cards on the side panel.
  if (state.screen === 'aim' && pos.x >= 982 && pos.x <= 1242) {
    const index = Math.floor((pos.y - 126) / 66);
    if (index >= 0 && index < SHOT_CALLS.length && pos.y - 126 - index * 66 <= 56) {
      state.aim.call = SHOT_CALLS[index].id;
      return;
    }
  }
  if (state.screen === 'aim') {
    state.aim.charging = true;
    state.aim.power = 0;
  }
});

window.addEventListener('mouseup', () => {
  mouseDown = false;
  if (state.screen === 'aim' && state.aim.charging) {
    state.aim.charging = false;
    deliver();
  }
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  sound.unlock();
  if (key === 'p') state.paused = !state.paused;
  if (key === 'm') sound.muted = !sound.muted;
  if (key === 'r' && state.screen !== 'title') startMatch(state.skipIndex);
  if (state.screen === 'choice' && ['1', '2', '3'].includes(key)) pickIceRead(Number(key) - 1);
  if (state.screen === 'aim') {
    const call = SHOT_CALLS.find((c) => c.key === key);
    if (call) state.aim.call = call.id;
    if (key === ' ' && !state.aim.charging) {
      state.aim.charging = true;
      state.aim.power = 0;
      event.preventDefault();
    }
  }
  keys.add(key);
});

window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  keys.delete(key);
  if (key === ' ' && state.screen === 'aim' && state.aim.charging) {
    state.aim.charging = false;
    deliver();
  }
});

// ---- Screenshot staging (?shot=cover|aim|choice|debrief): real match states, frozen. ----
function stageStone(team, x, y, spin = 0.6) {
  const stone = makeStone(team, x, y);
  stone.thrown = true;
  stone.spin = spin;
  state.stones.push(stone);
  return stone;
}

function stageBase(skipIndex, end, vennScore, foeScore, hammer) {
  state.skipIndex = skipIndex;
  state.skip = SKIPS[skipIndex];
  state.end = end;
  state.scores = { venn: vennScore, foe: foeScore };
  state.hammer = hammer;
  state.iceWear = 0.42;
  state.bonuses = { sweep: 1.4, preview: 1.35, curlControl: 1.3 };
  state.frozenShot = true;
  state.time = 12.5;
}

function stageShot(name) {
  if (name === 'cover') {
    stageBase(3, 7, 6, 5, 'venn');
    state.endScores = [
      { team: 'foe', points: 2 }, { team: 'venn', points: 3 }, { team: 'foe', points: 1 },
      { team: 'venn', points: 2 }, { team: null, points: 0 }, { team: 'foe', points: 2 },
    ];
    stageStone('foe', 81.2, 1.4, 0.4);
    stageStone('venn', 83.4, -1.8, 1.9);
    stageStone('foe', 79.6, -3.4, 2.6);
    stageStone('venn', 85.8, 2.9, 0.9);
    stageStone('foe', 74.5, 0.6, 1.2);
    stageStone('venn', 70.2, -1.1, 2.2);
    stageStone('foe', 88.6, -4.6, 0.2);
    const moving = stageStone('venn', 52, -2.2, 3.1);
    moving.vx = 6.5;
    moving.vy = 0.4;
    moving.turn = 1;
    state.movingStone = moving;
    state.turnTeam = 'venn';
    state.sweeping = true;
    state.screen = 'rolling';
    state.stonesLeft = { venn: 2, foe: 3 };
    state.brushTrail = [];
    for (let i = 0; i <= 26; i++) {
      const t = i / 26;
      state.brushTrail.push({ x: 29 + t * 23, y: -0.4 - Math.sin(t * 2.4) * 1.9 });
    }
    state.aim.call = 'draw';
    state.ghostPath = [];
    for (let i = 0; i <= 30; i++) {
      const t = i / 30;
      state.ghostPath.push({ x: 6 + t * 75, y: 2.6 - Math.sin(t * 2.1) * 3.4 - t * 1.2 });
    }
    state.ghostStone = { x: 81.2, y: 1.4, team: 'foe' };
    state.message = 'SWEEP! Juno and Ellis hold the draw on line.';
  } else if (name === 'aim') {
    stageBase(1, 3, 2, 2, 'venn');
    state.endScores = [{ team: 'venn', points: 2 }, { team: 'foe', points: 2 }];
    stageStone('foe', 82.6, 0.8, 0.7);
    stageStone('venn', 80.4, -2.6, 1.8);
    stageStone('foe', 73.8, 1.2, 2.4);
    stageStone('venn', 69.5, -0.8, 0.3);
    stageStone('foe', 86.9, 3.8, 1.1);
    state.turnTeam = 'venn';
    state.screen = 'aim';
    state.stonesLeft = { venn: 5, foe: 5 };
    state.aim = { angle: 0.022, power: 0.72, charging: true, call: 'draw', turn: 1 };
    state.ghostPath = [];
    for (let i = 0; i <= 30; i++) {
      const t = i / 30;
      state.ghostPath.push({ x: 6 + t * 76.6, y: -2.4 + Math.sin(t * 2.3) * 3.1 + t * 1.4 });
    }
    state.ghostStone = { x: 82.6, y: 0.8, team: 'foe' };
    state.message = 'Mara calls the draw around the guard.';
    refreshPreview();
  } else if (name === 'choice') {
    stageBase(2, 4, 5, 3, 'foe');
    state.endScores = [
      { team: 'venn', points: 2 }, { team: 'foe', points: 1 },
      { team: 'venn', points: 3 }, { team: 'foe', points: 2 },
    ];
    stageStone('venn', 81.5, 0.9, 0.5);
    stageStone('venn', 83.8, -1.6, 1.7);
    stageStone('foe', 79.8, 3.1, 2.9);
    stageStone('foe', 87.4, -3.9, 0.8);
    state.turnTeam = 'venn';
    state.screen = 'choice';
    state.stonesLeft = { venn: 0, foe: 0 };
    state.choiceTitle = 'END 4: VENN SCORES TWO';
    state.choiceBlurb = 'Score VENN 5 — 3 LARK. Read the ice before end 5:';
    state.message = 'End 4: VENN scores 2. Hammer to LARK.';
  } else if (name === 'debrief') {
    stageBase(3, 8, 8, 6, 'foe');
    state.endScores = [
      { team: 'foe', points: 2 }, { team: 'venn', points: 3 }, { team: 'foe', points: 1 },
      { team: 'venn', points: 2 }, { team: null, points: 0 }, { team: 'foe', points: 2 },
      { team: 'venn', points: 1 }, { team: 'venn', points: 2 },
    ];
    stageStone('venn', 81.7, 0.6, 0.4);
    stageStone('venn', 83.5, -1.9, 2.1);
    stageStone('foe', 79.9, -3.2, 1.3);
    stageStone('foe', 86.2, 3.4, 2.8);
    stageStone('venn', 74.8, 0.4, 0.9);
    state.turnTeam = 'venn';
    state.screen = 'debrief';
    state.stonesLeft = { venn: 0, foe: 0 };
    state.ledger = [
      'End 5: blank. Hammer stays with VENN.',
      'Ice read: Fresh broom heads.',
      'End 6: MARLOWE scores 2. Hammer to VENN.',
      'End 7: VENN scores 1. Hammer to MARLOWE.',
      'Ice read: Chalk the line.',
      'End 8: VENN scores 2 with the freeze.',
      'Match: VENN 8 — 6 MARLOWE. Ladder climbed.',
    ];
    state.nextSkipName = 'Odette Crane';
    state.message = 'End 8: VENN scores 2. Match to Mara.';
  } else {
    // Title backdrop: a house already full of stones.
    stageBase(0, 1, 0, 0, 'foe');
    state.frozenShot = false;
    stageStone('venn', 81.5, 1.0, 0.5);
    stageStone('foe', 83.6, -1.7, 1.9);
    stageStone('venn', 79.8, -3.3, 2.7);
    stageStone('foe', 74.6, 0.5, 1.1);
    state.screen = 'title';
    state.stonesLeft = { venn: 8, foe: 8 };
  }
}

stageShot(params.get('shot') || 'title');

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  drawScene(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Test hooks (develop-web-game): inspect and step the game without visuals.
window.render_game_to_text = () => JSON.stringify({
  screen: state.screen,
  skip: state.skip.name,
  end: state.end,
  scores: state.scores,
  hammer: state.hammer,
  turnTeam: state.turnTeam,
  stonesLeft: state.stonesLeft,
  stones: state.stones.filter((s) => s.live).map((s) => ({ team: s.team, x: +s.x.toFixed(1), y: +s.y.toFixed(1) })),
  message: state.message,
});
window.advanceTime = (ms) => {
  const steps = Math.max(1, Math.round(ms / (1000 / 60)));
  for (let i = 0; i < steps; i++) update(1 / 60);
  drawScene(ctx, state);
};
