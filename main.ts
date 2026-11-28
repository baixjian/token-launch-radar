// Token radar: score the sealed snapshot, write board + dashboard + dossier. Stdlib only.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';
const here = fileURLToPath(new URL('.', import.meta.url));
const arg = (n: string, fb: string) => {
  const i = process.argv.indexOf(`--${n}`);
  if (i >= 0 && i + 1 < process.argv.length) return process.argv[i + 1]!;
  const e = process.argv.find((a) => a.startsWith(`--${n}=`));
  return e ? e.slice(n.length + 3) : fb;
};
const input = arg('input', '/input');
const file = input.endsWith('.json') ? input : join(input, 'snapshot.json');
if (!existsSync(file)) { process.stderr.write(`token radar: no snapshot at ${file}: pass --input <snapshot.json|directory>\n`); process.exit(2); }
const out = arg('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
const snap = parseSnapshot(readFileSync(file, 'utf8'));
const { board, radar } = buildRadar(snap);
const issue = boardIssue(board, snap);
if (issue) { process.stderr.write(`token radar: the model wrote a board the gate refuses: ${issue}\n`); process.exit(1); }
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'board.json'), `${JSON.stringify({ rows: board })}\n`);
writeFileSync(join(out, 'data.js'), dataScript(radar));
const copy = (from: string, to: string) => {
  if (!existsSync(from)) return [];
  mkdirSync(to, { recursive: true });
  const names: string[] = [];
  for (const n of readdirSync(from)) {
    if (n.startsWith('.')) continue;
    const p = join(from, n);
    if (!statSync(p).isFile()) continue;
    copyFileSync(p, join(to, n));
    names.push(n);
  }
  return names;
};
copy(join(here, 'dashboard'), join(out, 'dashboard'));
const shots = copy(join(here, 'screenshots'), join(out, 'screenshots'));
if (shots.length < 3) { process.stderr.write(`token radar: screenshots/ holds ${shots.length} images: hand in 3, the board, a detail view and a filtered view\n`); process.exit(1); }
if (shots.some((n) => !/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(n))) { process.stderr.write('token radar: a screenshot name is letters, digits and . _ -, 1 to 128 characters\n'); process.exit(1); }
writeFileSync(join(out, 'dossier.json'), buildDossier(out, { text_max_bytes: 65536, screenshots: { max: 4, max_bytes: 524288 }, dashboard: { max_files: 400, max_bytes: 4194304 } }));
process.stdout.write(`token radar: ${snap.protocols.length} protocols, ${snap.watchlist.length} on the watchlist, ${board.length} rows scored (${radar.early_size} early, ${radar.live_size} live set aside)\n` + `token radar: wrote ${join(out, 'board.json')}, ${join(out, 'data.js')}, ${join(out, 'dashboard')} (3 files), ${join(out, 'screenshots')} (${shots.length} images) and ${join(out, 'dossier.json')}\n`);
