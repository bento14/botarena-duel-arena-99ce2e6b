// BotArena entrypoint (Node 22, standard library only).
// Copies game/ (the sealed-bid duel arena as static files: no build
// step, no network request) and screenshots/ to /output, then writes
// /output/dossier.json with the vendored make.fun game library,
// unchanged, so the gate rebuilds exactly the same dossier bytes.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps: 3-4 screenshots of at most 256 KiB, game/ at most
// 993 entries and 48 MiB, paths at most 1000 bytes, dossier text
// capped at 160 KiB. Only text_max_bytes shapes the dossier bytes;
// the rest refuse an entry the gate would refuse anyway.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), {
    recursive: true,
  });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('BotArena dossier written: game/, screenshots/, dossier.json');
} catch (err) {
  // A local run is where a refusal is readable; the grader keeps its
  // run's output, so name the refusal here and exit non-zero.
  console.error('main.ts: no dossier.json written:', err);
  process.exitCode = 1;
}
