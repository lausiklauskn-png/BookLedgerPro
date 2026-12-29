// tests/gegenprobe_handyraender.mjs — Gegenprobe zu smoke_handyraender: je Fall eine Wegwerf-Kopie mit einem gezielten Fehler, gemessen in der
// Lage, in der er auffallen muss (TEIL=Nr/8). Die Probe muss ROT werden. Vier Fälle laufen gleichzeitig.
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { nurInDerApp, auslassen } from './hilfe_app.mjs';

const WURZEL = resolve(join(dirname(fileURLToPath(import.meta.url)), '..'));
const NIMM = new Set(['assets', 'native', 'sbkim', 'src', 'apps', 'vendor', 'version.json', 'index.html']);
const T = 'assets/tokens.css', A = 'assets/app.css', S = 'assets/sbkim-blp.css';
const ALLE = [
  [1, 'unten wird nicht gelesen', T, '--sicher-unten: max(env(safe-area-inset-bottom, 0px), var(--safe-area-inset-bottom, 0px))', '--sicher-unten: 0px'],
  [1, 'oben wird nicht gelesen', T, '--sicher-oben: max(env(safe-area-inset-top, 0px), var(--safe-area-inset-top, 0px))', '--sicher-oben: 0px'],
  [2, 'rechts wird nicht gelesen', T, '--sicher-rechts: max(env(safe-area-inset-right, 0px), var(--safe-area-inset-right, 0px))', '--sicher-rechts: 0px'],
  [3, 'links wird nicht gelesen', T, '--sicher-links: max(env(safe-area-inset-left, 0px), var(--safe-area-inset-left, 0px))', '--sicher-links: 0px'],
  [8, 'Rückfall für ältere WebViews weg', T, 'max(env(safe-area-inset-bottom, 0px), var(--safe-area-inset-bottom, 0px))', 'env(safe-area-inset-bottom, 0px)'],
  [3, 'Dialoge ohne Rand', A, '.modal-overlay { padding: max(1rem, var(--sicher-oben)) max(1rem, var(--sicher-rechts)) max(1rem, var(--sicher-unten)) max(1rem, var(--sicher-links)); }', ''],
  [7, 'Dialog höher als der freie Platz bei offener Tastatur', A, '.modal { max-height: 100%; overflow: auto; }', ''],
  [2, 'Kopfleiste ohne seitlichen Rand', A, 'padding-right: calc(.9rem + var(--sicher-rechts)); }', '}'],
  [1, 'Karten-Vollbild ohne Rand', A, '.verbund-overlay { padding: var(--sicher-oben) var(--sicher-rechts) var(--sicher-unten) var(--sicher-links); }', ''],
  [1, 'Angebotsplaner im Vollbild ohne Rand', A, 'max(.5rem, var(--sicher-rechts)) max(.5rem, var(--sicher-unten))', 'max(.5rem, var(--sicher-rechts)) .5rem'],
  [2, 'Scanner-Auswahl der Hülle ohne Rand', A, 'body .pros {', 'body .prosX {'],
  [1, 'Scanner ohne Rahmen', 'assets/wfpdf/scanner.css', 'border-width:var(--sicher-oben)', 'border-width:0px'],
  [1, 'Hinweis der Hülle unter den Tasten', 'native/blp-native.js', 'bottom:calc(24px + var(--sicher-unten, 0px));', 'bottom:24px;'],
  [1, 'Lampenleiste und Mycel-Knopf ohne Rand', S, 'margin: 0 var(--sicher-rechts) var(--sicher-unten) var(--sicher-links) !important;', ''],
];
const DATEI = 2, FAELLE = ALLE.filter((f) => !nurInDerApp(WURZEL, / der Hülle /.test(f[1]) ? 'native/blp-native.js' : f[DATEI]) || auslassen(f[1]));
if (process.env.NUR_ANKER) {   // nur nachsehen, ob jede Stelle noch genau einmal dasteht
  const tot = FAELLE.filter(([, , datei, alt]) => readFileSync(join(WURZEL, datei), 'utf8').split(alt).length !== 2);
  for (const f of tot) console.log(`  ✗ Stelle nicht genau einmal gefunden: ${f[1]} (${f[2]})`);
  console.log(`${FAELLE.length} Fälle · ${tot.length} veraltet`); process.exit(tot.length ? 1 : 0);
}
const lauf = (teil, wurzel) => new Promise((ok) => {
  let aus = ''; const k = spawn(process.execPath, [join(WURZEL, 'tests/smoke_handyraender.mjs')], { env: { ...process.env, BLP_WURZEL: wurzel, TEIL: `${teil}/8`, FOTOS: '' } });
  const u = setTimeout(() => k.kill('SIGKILL'), 150000);
  k.stdout.on('data', (d) => { aus += d; }); k.stderr.on('data', (d) => { aus += d; }); k.on('close', (status) => { clearTimeout(u); ok({ status, rote: aus.split('\n').filter((z) => /✗ ROT/.test(z)), aus }); });
});
let gefangen = 0; const offen = FAELLE.slice();
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let f; (f = offen.shift());) {
    const [teil, name, datei, alt, neu] = f, ziel = mkdtempSync(join(tmpdir(), 'blp-gp-hr-'));
    try {
      cpSync(WURZEL, ziel, { recursive: true, filter: (q) => { const r = q.slice(WURZEL.length + 1); return !r || (NIMM.has(r.split('/')[0]) && !(r.startsWith('assets/discovery/') && !r.endsWith('.html'))); } });
      const pfad = join(ziel, datei), text = readFileSync(pfad, 'utf8');
      if (text.split(alt).length !== 2) { console.log(`  ? „${name}“: Stelle nicht genau einmal gefunden — Gegenprobe veraltet`); continue; }
      writeFileSync(pfad, text.replace(alt, () => neu));
      const r = await lauf(teil, ziel), gut = r.status === 1 && r.rote.length && !r.aus.includes('Probe gestolpert');
      if (gut) gefangen++;
      console.log(gut ? `  ✓ gefangen: ${name} (${r.rote.length} ROT; ${r.rote[0].trim().slice(7, 110)})` : `  ✗ NICHT gefangen: ${name} (Status ${r.status})\n${r.aus.slice(-500)}`);
    } finally { rmSync(ziel, { recursive: true, force: true }); }
  }
}));
console.log(`\n— ${gefangen}/${FAELLE.length} gefangen —`);
process.exit(gefangen === FAELLE.length ? 0 : 1);
