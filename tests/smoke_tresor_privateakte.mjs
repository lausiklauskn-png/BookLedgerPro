// tests/smoke_tresor_privateakte.mjs — übersetzt das gemeinsame Tresor-Paket (ohne die Android-Klasse SafAblage) mit
// tests/java/PrivateAkteSteuermappe.java und startet die Probe: die Private Akte gibt eine Steuermappe an eingang-bookledgerpro.
// Rückgabe: 0 grün · 1 ROT · 2 nicht lauffähig (kein javac). Gegenprobe: BH_WURZEL=<Kopie mit altem Paket> node tests/smoke_tresor_privateakte.mjs
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const WURZEL = resolve(process.env.BH_WURZEL || join(dirname(fileURLToPath(import.meta.url)), '..'));
try { execFileSync('javac', ['-version'], { stdio: 'ignore' }); } catch { console.log('nicht lauffähig: javac fehlt'); process.exit(2); }
const paket = join(WURZEL, 'android/app/src/main/java/de/familyprojekt/tresor');
const quellen = readdirSync(paket).filter((f) => f.endsWith('.java') && f !== 'SafAblage.java').map((f) => join(paket, f));
const aus = mkdtempSync(join(tmpdir(), 'tresor-pa-'));
const c = spawnSync('javac', ['-encoding', 'UTF-8', '-d', aus, ...quellen, join(WURZEL, 'tests/java/PrivateAkteSteuermappe.java')], { encoding: 'utf8' });
if (c.status !== 0) { console.log('  ✗ ROT: Übersetzen scheiterte\n' + (c.stderr || '').split('\n').filter((z) => /error/.test(z)).slice(0, 5).join('\n')); console.log('\n— 0 grün, 1 ROT —'); process.exit(1); }
const r = spawnSync('java', ['-Dstdout.encoding=UTF-8', '-Dfile.encoding=UTF-8', '-cp', aus, 'PrivateAkteSteuermappe'], { encoding: 'utf8' });
const zeilen = (r.stdout || '').split('\n').filter((z) => /^(OK|ROT) /.test(z));
let gruen = 0, rot = 0;
for (const z of zeilen) { if (z.startsWith('OK')) { gruen++; console.log('  ✓ ' + z.slice(4)); } else { rot++; console.log('  ✗ ROT: ' + z.slice(4)); } }
if (r.status !== 0 && !rot) { rot++; console.log('  ✗ ROT: Probe brach ab — ' + ((r.stderr || '').split('\n').find((z) => /Exception|Error/.test(z)) || r.status)); }
console.log(`\n— ${gruen} grün, ${rot} ROT —`);
process.exit(rot ? 1 : 0);
