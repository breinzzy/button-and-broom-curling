// The opposing skip: reads the house the way a curler does, then searches deliveries
// with the same physics the player gets. Braver skips (nerve) hunt the takeout;
// careful ones draw and guard. Aim error shrinks up the campaign ladder.
import { PHYSICS, SHEET } from './config.js';
import { distanceToButton, inFreeGuardZone, inHouse, shotRock, simulateShot } from './physics.js';

function seededRandom(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Grade a simulated outcome from the AI team's point of view. */
function gradeOutcome(ghosts, thrown, team) {
  let grade = 0;
  const rock = shotRock(ghosts);
  if (rock) grade += rock.team === team ? 60 + Math.min(30, rock.margin * 8) : -60;
  for (const stone of ghosts) {
    if (!stone.live) continue;
    if (inHouse(stone)) grade += stone.team === team ? 14 - distanceToButton(stone) : -14 + distanceToButton(stone);
    else if (inFreeGuardZone(stone) && stone.team === team) grade += 4;
  }
  if (!thrown.live) grade -= 25; // hogged or through the house: a wasted stone
  return grade;
}

/**
 * Pick the AI's delivery. Tries draw, guard and takeout lines around the sensible
 * targets, keeps the best simulated outcome, then adds the skip's aim error.
 * `context`: {stones, ice, skip, stoneNumber, hammerTeam, scoreDiff, seed}
 */
export function chooseAiShot(context) {
  const { stones, ice, skip, stoneNumber, seed } = context;
  const rand = seededRandom(seed);
  const team = 'foe';
  const rock = shotRock(stones);
  const candidates = [];
  const baseAngle = Math.atan2(0 - 0, SHEET.houseX - SHEET.hackX);

  const addCandidate = (call, angleOffset, powerScale, turn) => {
    candidates.push({ call, angle: baseAngle + angleOffset, power: PHYSICS.maxPower * powerScale, turn });
  };

  // Draws to the button, both turns, a spread of weights.
  for (const turn of [1, -1]) {
    for (const w of [0.76, 0.80, 0.84]) addCandidate('draw', turn * -0.018, w, turn);
  }
  // Guards in front of the house while the free-guard rule still protects them.
  if (stoneNumber < 6) {
    for (const off of [-0.03, 0, 0.03]) addCandidate('guard', off, 0.71, off < 0 ? 1 : -1);
  }
  // Takeouts at the shot rock and at any counting stone, if the skip has the nerve
  // or the house is being stolen from under them.
  const targets = stones.filter((s) => s.live && s.team !== team && inHouse(s));
  const brave = rand() < skip.nerve || (rock && rock.team !== team);
  if (brave) {
    for (const target of targets.slice(0, 3)) {
      const angle = Math.atan2(target.y, target.x - SHEET.hackX);
      for (const w of [0.94, 1.04]) {
        candidates.push({ call: 'takeout', angle, power: PHYSICS.maxPower * w, turn: target.y > 0 ? -1 : 1 });
      }
    }
  }

  let best = null;
  for (const candidate of candidates) {
    const result = simulateShot(stones, { ...candidate, team }, ice);
    const grade = gradeOutcome(result.ghosts, result.stone, team) + rand() * 4;
    if (!best || grade > best.grade) best = { ...candidate, grade };
  }

  // The skip is human: execution error, smaller for better skips.
  const error = (rand() * 2 - 1) * skip.skill;
  const weightError = 1 + (rand() * 2 - 1) * skip.skill * 1.6;
  return {
    call: best.call,
    angle: best.angle + error,
    power: best.power * weightError,
    turn: best.turn,
    grade: best.grade,
  };
}

/** A one-line call from the skip, for the message bar. */
export function aiCallLine(skip, call) {
  const lines = {
    draw: `${skip.name} calls the draw. "Weight is everything."`,
    guard: `${skip.name} puts a guard up. "Make her come to us."`,
    takeout: `${skip.name} calls the takeout. "Hit it and roll."`,
    freeze: `${skip.name} calls the freeze. "Sit right on it."`,
  };
  return lines[call] || lines.draw;
}
