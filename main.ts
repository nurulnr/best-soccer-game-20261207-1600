// Sunset Street Cup — the hand-in program (Node 22, standard library only).
//
// The game is this directory's game/ folder: plain static files a desktop
// browser loads offline (game/index.html and its ES modules, no library, no
// network request). This program hands it in: it copies game/ and
// screenshots/ from beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, using the vendored
// make.fun library.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: only text_max_bytes shapes the dossier bytes; the
// rest refuse an entry the scorer would refuse (too many screenshots or one
// over 256 KiB; game/ over 993 entries or 48 MiB, or a path under game/
// over 1000 bytes).
const dossierCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntry() {
  mkdirSync(outDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  if (existsSync(join(repoRoot, 'screenshots'))) {
    cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
  }
}

// Walk game/ the way buildDossier does and list every cap or shape it breaks.
function checkGameTree(gameDir, caps) {
  const found = [];
  const fmt = (n) => n.toLocaleString('en-US');
  const entriesOf = (path, label) => {
    try {
      return readdirSync(path, { withFileTypes: true });
    } catch {
      found.push(`dossier: ${label} cannot be read`);
      return [];
    }
  };
  let entries = 0;
  let bytes = 0;
  let indexBytes = -1;
  const stack = [''];
  while (stack.length > 0) {
    const rel = stack.pop();
    for (const entry of entriesOf(rel === '' ? gameDir : join(gameDir, rel), `game/${rel}`)) {
      const relPath = rel === '' ? entry.name : `${rel}/${entry.name}`;
      if (Buffer.byteLength(relPath) > caps.game_path_max_bytes) {
        found.push(`dossier cap: game/${relPath} is a path of ${fmt(Buffer.byteLength(relPath))} bytes (max ${fmt(caps.game_path_max_bytes)})`);
      }
      entries += 1;
      const full = join(gameDir, relPath);
      const st = lstatSync(full);
      if (st.isDirectory()) stack.push(relPath);
      else if (st.isFile()) {
        bytes += st.size;
        if (relPath === 'index.html') indexBytes = st.size;
      } else {
        found.push(`dossier: game/${relPath} is a symbolic link or special file (game/ holds plain files and directories only)`);
      }
    }
  }
  if (entries > caps.game_max_files) {
    found.push(`dossier cap: game/ has ${fmt(entries)} files and directories (max ${fmt(caps.game_max_files)})`);
  }
  if (bytes > caps.game_max_bytes) {
    found.push(`dossier cap: game/'s files come to ${fmt(bytes)} bytes (max ${fmt(caps.game_max_bytes)})`);
  }
  if (indexBytes === -1) found.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
  else if (indexBytes > 1048576) found.push(`dossier cap: game/index.html is ${fmt(indexBytes)} bytes (max 1,048,576)`);
  return found;
}

// Check screenshots/ the way buildDossier does: count, names, sizes, PNG/JPEG magic.
function checkScreenshots(shotsDir, caps) {
  const found = [];
  const fmt = (n) => n.toLocaleString('en-US');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  let listing;
  try {
    listing = readdirSync(shotsDir, { withFileTypes: true });
  } catch {
    found.push('dossier: screenshots/ cannot be read');
    return found;
  }
  const shots = listing
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
  if (shots.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  if (shots.length > maxShots) {
    found.push(`dossier cap: screenshots/ has ${fmt(shots.length)} files (max ${fmt(maxShots)}): ${shots.join(', ')}`);
  }
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of shots) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const full = join(shotsDir, name);
    if (lstatSync(full).size > maxShotBytes) {
      found.push(`dossier cap: screenshots/${name} is ${fmt(lstatSync(full).size)} bytes (max ${fmt(maxShotBytes)})`);
    }
    const head = readFileSync(full).subarray(0, 8);
    if (!head.equals(pngMagic) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
      found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
    }
  }
  return found;
}

copyEntry();

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, dossierCaps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // Every refusal buildDossier would make of the copied tree, one line each.
  // The library stops at its first refusal; these walks list them all so a
  // local run shows the whole picture at once.
  const gameDir = join(outDir, 'game');
  const shotsDir = join(outDir, 'screenshots');
  const refusals = [];
  if (!existsSync(gameDir) || !lstatSync(gameDir).isDirectory()) {
    refusals.push('dossier: game/ is missing or not a directory (it holds the static game files, index.html at its root)');
  } else {
    refusals.push(...checkGameTree(gameDir, dossierCaps));
  }
  if (!existsSync(shotsDir) || !lstatSync(shotsDir).isDirectory()) {
    refusals.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  } else {
    refusals.push(...checkScreenshots(shotsDir, dossierCaps));
  }
  if (refusals.length === 0) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
  } else {
    console.error(
      [
        `main.ts: no dossier.json written: buildDossier refuses this entry (${refusals.length === 1 ? '1 reason' : `${refusals.length} reasons`}):`,
        ...refusals.map((line) => `  ${line}`),
        `(buildDossier stopped at the first it met: ${err.message})`,
      ].join('\n'),
    );
  }
  process.exitCode = 1;
}
