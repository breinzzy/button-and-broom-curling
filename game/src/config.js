// BUTTON & BROOM — Eight Ends at Blackwater: every tuning number in one place.
// The sheet is measured in metres like a real one (46 m hack to back line is compressed to
// the playing length below so a stone crosses in about four seconds, not forty).

export const VIEW = { width: 1280, height: 720 };

// Sheet geometry in world units. x runs hack -> house, y is across the sheet.
export const SHEET = {
  hackX: 4,
  hogX: 26, // far hog line: a stone must fully cross it to stay in play
  houseX: 82, // the tee / button
  backX: 94, // back line
  halfWidth: 16,
  houseR: 7.2, // 12-foot ring, scaled
  stoneR: 1.05,
};

export const MATCH = {
  ends: 8,
  stonesPerTeam: 8,
  freeGuardUntil: 5, // opponent guards in the free-guard zone are protected before stone 5
};

export const TEAMS = {
  venn: { id: 'venn', name: 'VENN', skip: 'Mara Venn', colour: '#19b8a6', dark: '#0b6e63', handle: '#22e0c8' },
  foe: { id: 'foe', name: 'FOE', skip: 'Bram Kettle', colour: '#f2a33c', dark: '#9a5a12', handle: '#ffc15e' },
};

// Five skips on the Blackwater ladder. skill = aim error in radians (smaller is deadlier),
// nerve = how often they choose the brave takeout over the safe draw, ice = the sheet they
// bring with them: friction and curl multipliers, plus how fast the pebble wears.
export const SKIPS = [
  { name: 'Bram Kettle', rink: 'Millpond Social', skill: 0.020, nerve: 0.35, iceName: 'Heavy morning ice', friction: 1.12, curl: 0.85, wear: 0.010, quote: 'Heavy ice, Mara. Your draw weight is a guess today.' },
  { name: 'Sanna Voss', rink: 'Harbour Lights', skill: 0.015, nerve: 0.50, iceName: 'Swingy harbour sheet', friction: 1.00, curl: 1.30, wear: 0.014, quote: 'Watch the swing on the out-turn. It bites late.' },
  { name: 'Theo Lark', rink: 'Railway Curling Club', skill: 0.011, nerve: 0.62, iceName: 'Keen railway ice', friction: 0.88, curl: 1.05, wear: 0.012, quote: 'Fast ice. Touch it and it is through the house.' },
  { name: 'Ines Marlowe', rink: 'Cathedral Rink', skill: 0.008, nerve: 0.72, iceName: 'Championship pebble', friction: 0.95, curl: 1.18, wear: 0.008, quote: 'I have buried better skips than you under this house.' },
  { name: 'Odette Crane', rink: 'Blackwater Final', skill: 0.005, nerve: 0.85, iceName: 'Final-night glass', friction: 0.90, curl: 1.25, wear: 0.006, quote: 'Eight ends, Mara. The hammer is mine until you take it.' },
];

// The four shot calls. Each is a real trade: preview length against power against curl.
export const SHOT_CALLS = [
  { id: 'draw', name: 'DRAW', key: '1', blurb: 'Long line preview, soft hands', preview: 1.0, power: 0.92, curl: 1.0 },
  { id: 'guard', name: 'GUARD', key: '2', blurb: 'Dies in front of the house', preview: 0.7, power: 0.80, curl: 1.0 },
  { id: 'takeout', name: 'TAKEOUT', key: '3', blurb: 'Heavy weight, runs straighter', preview: 0.45, power: 1.18, curl: 0.55 },
  { id: 'freeze', name: 'FREEZE', key: '4', blurb: 'Kiss a stone and sit on it', preview: 0.85, power: 0.98, curl: 0.85 },
];

// Between ends you read the ice and pick one. Small, permanent-for-the-match edges.
export const ICE_READS = [
  { id: 'brooms', name: 'Fresh broom heads', blurb: 'Sweeping holds the line 40% longer', apply: (b) => { b.sweep += 0.4; } },
  { id: 'line', name: 'Chalk the line', blurb: 'Aim preview reaches 35% further', apply: (b) => { b.preview += 0.35; } },
  { id: 'hands', name: 'Soft hands', blurb: 'Curl answers 30% finer to Q / E', apply: (b) => { b.curlControl += 0.3; } },
];

export const PHYSICS = {
  friction: 1.55, // m/s^2 of ice drag at friction multiplier 1: a draw-weight stone
  // launched near 16 m/s settles on the button 78 m away, a guard near 12 m/s dies short
  curlAccel: 0.42, // lateral m/s^2 at full turn once the stone slows
  restitution: 0.92, // granite on granite
  stopSpeed: 0.12,
  maxPower: 20, // launch speed at a full charge, before shot-call scaling
  sweepFriction: 0.55, // sweeping cuts drag to this share
  sweepCurl: 0.35, // and mostly straightens the stone
};
