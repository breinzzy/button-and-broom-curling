// BUTTON & BROOM — Eight Ends at Blackwater (Node 22, standard library only).
// The game is the static site in game/ (index.html plus ES modules, no network, no library):
// a complete curling match in a floodlit arena seen in perspective down the sheet —
// 8 ends, 16 stones an end, hammer and free-guard rules,
// four shot calls, sweeping that really changes the stone, five named skips on a campaign
// ladder, ice that wears as the match goes on, and a shot ledger debrief.
// This program hands it in: it copies game/ and screenshots/ beside this file to /output and
// writes /output/dossier.json with the vendored make.fun library, byte for byte as the grader
// recomputes it. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it by serving game/ statically, e.g. `python3 -m http.server -d game 8080`.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty: 3-4 screenshots at most 256 KiB, game/ within 993 files
// and 48 MiB, dossier text capped so the judge outline stays readable.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntry(): void {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }
}

function writeDossier(): void {
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  }
}

// Copy first, then dossier: buildDossier reads the copied tree, so the dossier the
// judge sees always describes exactly the game/ and screenshots/ handed in with it.
copyEntry();
writeDossier();
