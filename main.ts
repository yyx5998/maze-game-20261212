// The Inkmaze Atlas entry program (Node 22, standard library only).
// It hands the game in: copies game/ and screenshots/ from beside this file
// into /output (MAKEFUN_OUTPUT_DIR outside the grader) and writes
// /output/dossier.json with buildDossier from the vendored make.fun library.
// The output directory itself is never deleted, renamed, rebuilt or chmodded:
// only the entries inside it are cleared, and everything written gets plain
// permissions (files 0644, directories 0755). Two runs write the same bytes.
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function clearInside(dir: string): void {
  mkdirSync(dir, { recursive: true });
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

function copyTree(from: string, to: string): string[] {
  const written: string[] = [];
  mkdirSync(to, { recursive: true });
  chmodSync(to, 0o755);
  for (const entry of readdirSync(from, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const src = join(from, entry.name);
    const dst = join(to, entry.name);
    if (entry.isDirectory()) written.push(...copyTree(src, dst));
    else if (entry.isFile()) {
      mkdirSync(dirname(dst), { recursive: true });
      writeFileSync(dst, readFileSync(src));
      chmodSync(dst, 0o644);
      written.push(relative(out, dst));
    }
  }
  return written;
}

function validateScreenshots(dir: string): void {
  const shots = readdirSync(dir).filter((name) => !name.startsWith('.')).sort();
  if (shots.length < 3 || shots.length > 4) throw new Error(`screenshots/: expected 3 or 4 images, found ${shots.length}`);
  for (const name of shots) {
    const bytes = readFileSync(join(dir, name));
    const isPng = bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
    const isJpeg = bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    if (!isPng && !isJpeg) throw new Error(`screenshots/${name}: not a PNG or JPEG (magic bytes do not match)`);
    if (bytes.length > 262144) throw new Error(`screenshots/${name}: ${bytes.length} bytes, over the 256 KiB cap`);
    const sha = createHash('sha256').update(bytes).digest('hex');
    console.log(`screenshot ${name}: ${bytes.length} bytes sha256 ${sha.slice(0, 16)}…`);
  }
}

function validateReferences(): void {
  // Every local src/href in index.html must name a file inside game/, and no
  // reference may reach the network: the game plays offline from its files.
  const html = readFileSync(join(here, 'game', 'index.html'), 'utf8');
  for (const match of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    const ref = match[1];
    if (/^(https?:)?\/\//.test(ref)) throw new Error(`game/index.html loads ${ref} over the network`);
    if (ref.startsWith('data:')) continue;
    const target = join(here, 'game', ref.replace(/^\.\//, ''));
    if (!existsSync(target)) throw new Error(`game/index.html references missing file ${ref}`);
  }
}

clearInside(out);
validateReferences();
const gameFiles = copyTree(join(here, 'game'), join(out, 'game'));
if (!existsSync(join(out, 'game', 'index.html'))) throw new Error('game/index.html is missing');
const shotFiles = copyTree(join(here, 'screenshots'), join(out, 'screenshots'));
validateScreenshots(join(out, 'screenshots'));
console.log(`copied ${gameFiles.length} game files and ${shotFiles.length} screenshots (${statSync(join(out, 'game', 'index.html')).size} byte index)`);

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  chmodSync(join(out, 'dossier.json'), 0o644);
  console.log(`dossier.json: ${Buffer.byteLength(dossier)} bytes`);
} catch (err) {
  if (err instanceof DossierError) console.error(`dossier refused: ${err.message}`);
  throw err;
}
