// main.ts — hand-in program for PASAR PAGI (Node 22, standard library only).
// The game is this directory's game/ folder: plain static files a desktop
// browser loads offline (game/index.html plus its ES modules, no library,
// no network request). This program copies game/ and screenshots/ beside it
// into the output directory and writes dossier.json there with the vendored
// make.fun library, so the dossier is byte for byte what the scorer writes.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function handIn(): void {
  const shots = readdirSync(join(here, 'screenshots')).filter((f) => /\.(jpe?g|png)$/i.test(f));
  if (shots.length < 3 || shots.length > 4) throw new Error(`need 3-4 screenshots, found ${shots.length}`);
  for (const name of ['game', 'screenshots']) {
    const from = join(here, name);
    if (!existsSync(from)) throw new Error(`missing ${name}/ beside main.ts`);
    const to = join(out, name);
    rmSync(to, { recursive: true, force: true });
    mkdirSync(out, { recursive: true });
    cpSync(from, to, { recursive: true });
  }
  const dossier = buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`PASAR PAGI handed in: game/, screenshots/ and dossier.json (${dossier.length} bytes) in ${out}`);
}

handIn();
