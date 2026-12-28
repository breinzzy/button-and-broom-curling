// Stone physics: ice drag, the late curl, granite collisions, and end scoring.
// Pure functions over plain stone objects {x, y, vx, vy, team, turn, live} so the aim
// preview, the AI and the real delivery all run the exact same simulation.
import { PHYSICS, SHEET } from './config.js';

export function makeStone(team, x, y) {
  return { team, x, y, vx: 0, vy: 0, turn: 1, live: true, thrown: false, guard: false, spin: 0 };
}

export function speedOf(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function distanceToButton(stone) {
  return Math.hypot(stone.x - SHEET.houseX, stone.y);
}

export function inHouse(stone) {
  return stone.live && distanceToButton(stone) <= SHEET.houseR + SHEET.stoneR;
}

export function inFreeGuardZone(stone) {
  // Between the hog line and the tee, outside the house: the protected guard area.
  return stone.live && stone.x > SHEET.hogX && stone.x < SHEET.houseX && !inHouse(stone);
}

/**
 * Advance every live stone one step. `ice` carries the sheet's friction/curl multipliers
 * and pebble wear; `sweeping` is true while the player's brooms are down on `sweptStone`.
 * Returns collision events [{a, b, force}] for sound and the ledger.
 */
export function stepStones(stones, dt, ice, sweeping, sweptStone) {
  const events = [];
  for (const stone of stones) {
    if (!stone.live) continue;
    const speed = speedOf(stone);
    if (speed <= 0) continue;
    const swept = sweeping && stone === sweptStone;
    // Curl grows as the stone slows: that late break is the whole game.
    const slowFactor = Math.max(0, 1 - speed / 9);
    const curl = PHYSICS.curlAccel * ice.curl * stone.turn * slowFactor * (swept ? PHYSICS.sweepCurl : 1);
    const px = -stone.vy / speed;
    const py = stone.vx / speed;
    stone.vx += px * curl * dt;
    stone.vy += py * curl * dt;
    // Ice drag, cut hard while sweeping.
    const sweepCut = swept ? PHYSICS.sweepFriction / (ice.sweepBonus || 1) : 1;
    const drag = PHYSICS.friction * ice.friction * sweepCut;
    const next = Math.max(0, speed - drag * dt);
    if (next <= PHYSICS.stopSpeed && speed < 1.2) {
      stone.vx = 0;
      stone.vy = 0;
    } else {
      stone.vx *= next / speed;
      stone.vy *= next / speed;
    }
    stone.x += stone.vx * dt;
    stone.y += stone.vy * dt;
    stone.spin += stone.turn * dt * (2 + speed * 0.4);
  }
  // Granite on granite: equal masses, exchange the normal component with restitution.
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i];
      const b = stones[j];
      if (!a.live || !b.live) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = SHEET.stoneR * 2;
      if (dist === 0 || dist >= min) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = (min - dist) / 2;
      a.x -= nx * overlap;
      a.y -= ny * overlap;
      b.x += nx * overlap;
      b.y += ny * overlap;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel >= 0) continue;
      const impulse = (-(1 + PHYSICS.restitution) * rel) / 2;
      a.vx -= impulse * nx;
      a.vy -= impulse * ny;
      b.vx += impulse * nx;
      b.vy += impulse * ny;
      events.push({ a, b, force: Math.abs(rel) });
    }
  }
  return events;
}

/** Remove stones that left the sheet or never crossed the far hog line. */
export function pruneStones(stones, thrownStone) {
  const removed = [];
  for (const stone of stones) {
    if (!stone.live) continue;
    const outSide = Math.abs(stone.y) > SHEET.halfWidth + SHEET.stoneR;
    const outBack = stone.x - SHEET.stoneR > SHEET.backX;
    const shortOfHog = stone === thrownStone && speedOf(stone) === 0 && stone.x + SHEET.stoneR < SHEET.hogX;
    if (outSide || outBack || shortOfHog) {
      stone.live = false;
      removed.push(stone);
    }
  }
  return removed;
}

export function allStopped(stones) {
  return stones.every((s) => !s.live || speedOf(s) === 0);
}

/**
 * Score a finished end: only one team scores, one point per stone closer to the button
 * than the opponent's best. Returns {team, points, counting:[stones]} — a blank end
 * (nobody in the house) scores 0 and the hammer stays where it was.
 */
export function scoreEnd(stones) {
  const inPlay = stones.filter(inHouse).sort((a, b) => distanceToButton(a) - distanceToButton(b));
  if (inPlay.length === 0) return { team: null, points: 0, counting: [] };
  const winner = inPlay[0].team;
  const counting = [];
  for (const stone of inPlay) {
    if (stone.team !== winner) break;
    counting.push(stone);
  }
  return { team: winner, points: counting.length, counting };
}

/** Who holds shot rock right now, and by how much. For the HUD and the AI. */
export function shotRock(stones) {
  const inPlay = stones.filter(inHouse).sort((a, b) => distanceToButton(a) - distanceToButton(b));
  if (inPlay.length === 0) return null;
  const best = inPlay[0];
  const rival = inPlay.find((s) => s.team !== best.team);
  return { stone: best, team: best.team, margin: rival ? distanceToButton(rival) - distanceToButton(best) : Infinity };
}

/**
 * Simulate a delivery without touching the real stones: the dotted aim preview and the
 * AI's shot search both use this. Returns sampled points and where the stone settles.
 */
export function simulateShot(stones, launch, ice, seconds = 9) {
  const ghosts = stones.filter((s) => s.live).map((s) => ({ ...s }));
  const stone = makeStone(launch.team, SHEET.hackX, 0);
  stone.vx = Math.cos(launch.angle) * launch.power;
  stone.vy = Math.sin(launch.angle) * launch.power;
  stone.turn = launch.turn;
  stone.thrown = true;
  ghosts.push(stone);
  const points = [{ x: stone.x, y: stone.y }];
  const dt = 1 / 60;
  for (let t = 0; t < seconds; t += dt) {
    stepStones(ghosts, dt, ice, false, null);
    if (Math.round(t / dt) % 6 === 0) points.push({ x: stone.x, y: stone.y });
    if (allStopped(ghosts)) break;
  }
  pruneStones(ghosts, stone);
  return { points, stone, ghosts };
}
