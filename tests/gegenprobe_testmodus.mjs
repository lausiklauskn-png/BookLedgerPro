// tests/gegenprobe_testmodus.mjs — Gegenprobe zu smoke_testmodus.mjs: je Fall eine Wegwerf-Kopie mit einem gezielten Fehler;
// die Probe muss bei jedem Fall ROT werden. Rückgabe 0 = alle Fälle gefangen.
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const WURZEL = resolve(join(dirname(fileURLToPath(import.meta.url)), '..'));
const AUSLASSEN = new Set(['.git', 'android', 'windows', 'node_modules']);
const FAELLE = [
  ['☑ zurück: „🧪 Test-Modus“', 'src/ui/i18n.js', "'test.open': 'Test-Modus'", "'test.open': '🧪 Test-Modus'"],
  ['drei Sätze statt einem ⓘ (Regel für die Sperrkarte weg)', 'src/ui/schlank.js', "if (v.matches('h1') && v.closest('.lock-card')) return v;", ''],
  ['Fassung am Sperrbildschirm fest im Code', 'src/ui/lock.js', "fassungLesen().then((v) => { if (v) { p.textContent", "Promise.resolve('0.1.0').then((v) => { if (v) { p.textContent"],
  ['Fassung in der Kopfzeile nicht aus version.json', 'src/ui/fassung.js', "abruf('./version.json', { cache: 'no-store' })", "abruf('./gibt-es-nicht.json', { cache: 'no-store' })"],
  ['Tipp auf die Fassung prüft nicht', 'src/ui/shell.js', 'const a = await stillPruefen().catch(() => null);', 'const a = null;'],
];
let gefangen = 0;
for (const [name, datei, alt, neu] of FAELLE) {
  const ziel = mkdtempSync(join(tmpdir(), 'blp-gp-tm-'));
  cpSync(WURZEL, ziel, { recursive: true, filter: (q) => !AUSLASSEN.has(q.slice(WURZEL.length + 1).split('/')[0]) });
  const pfad = join(ziel, datei), text = readFileSync(pfad, 'utf8');
  if (!text.includes(alt)) { console.log(`  ? Fall „${name}“: Stelle nicht gefunden — Gegenprobe veraltet`); rmSync(ziel, { recursive: true, force: true }); process.exit(2); }
  writeFileSync(pfad, text.replace(alt, neu));
  const r = spawnSync(process.execPath, [join(WURZEL, 'tests/smoke_testmodus.mjs')], { env: { ...process.env, BLP_WURZEL: ziel }, encoding: 'utf8', timeout: 240000 });
  const rote = (r.stdout || '').split('\n').filter((z) => z.includes('ROT:'));
  if (r.status === 1 && rote.length) { gefangen++; console.log(`  ✓ gefangen: ${name} (${rote.length} ROT)`); }
  else console.log(`  ✗ NICHT gefangen: ${name} (Status ${r.status})\n${(r.stdout || '') + (r.stderr || '')}`);
  rmSync(ziel, { recursive: true, force: true });
}
console.log(`\n— ${gefangen}/${FAELLE.length} gefangen —`);
process.exit(gefangen === FAELLE.length ? 0 : 1);
