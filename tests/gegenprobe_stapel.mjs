// tests/gegenprobe_stapel.mjs — Gegenprobe zu tests/smoke_stapel.mjs: in einer Wegwerf-Kopie wird je Fall eine Stelle sabotiert und die
// Probe gegen die Kopie laufen gelassen (BLP_WURZEL). Jede Sabotage MUSS eine eigene rote Zeile erzeugen. Dauer: einige Minuten.
// Rückgabe 0 = alle gefangen, 1 sonst.
import { cpSync, readFileSync, writeFileSync, rmSync, mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const WURZEL = join(dirname(fileURLToPath(import.meta.url)), '..');
const FAELLE = [
  ['Ablegen ohne Bestätigung', 'src/ui/stapelPruefen.js', 'const bestaetigt = S.karten.filter((k) => k.stimmt); if (!bestaetigt.length) return;', 'const bestaetigt = S.karten; if (!bestaetigt.length) return;', /ROT: nur die 2 bestätigten Belege/],
  ['fremder QR zählt als Trennblatt', 'src/domain/stapel.js', 'trennblatt: qr.gefunden,', 'trennblatt: qr.treffer > 0.3,', /ROT: fremder QR-Code/],
  ['Korrektur geht nicht in den Text', 'src/ui/stapelLesen.js', 'x.zeilen = x.zeilen.map((alt, j) => j === zeile ? wortKorrigieren(alt, s, l, neu) : alt);', 'x.zeilen = x.zeilen.map((alt, j) => j === zeile ? { ...alt, unsicher: (alt.unsicher || []).filter((u) => u.s !== s) } : alt);', /ROT: Korrektur landet im gespeicherten Text/],
  ['gelesene Seiten nicht gemerkt (kein Fortsetzen)', 'src/ui/stapelLesen.js', 'seiteFertig: (i, s) => seiteMerken(k, i, s),', 'seiteFertig: () => undefined,', /ROT: Fortsetzen macht an der letzten Stelle weiter/],
  ['Schalter „lesbare Kopie“ wirkungslos', 'src/ui/stapelPruefen.js', '      if (S.kopie.an) {\n        stand.textContent', '      if (true) {\n        stand.textContent', /ROT: Schalter „lesbare Kopie“ aus/],
];
let rot = 0;
for (const [name, datei, alt, neu, erwartet] of FAELLE) {
  const t = mkdtempSync(join(tmpdir(), 'blp-stapel-gp-'));
  try {
    for (const n of readdirSync(WURZEL)) if (!['.git', 'node_modules', 'www', 'android', 'windows'].includes(n)) cpSync(join(WURZEL, n), join(t, n), { recursive: true });
    const p = join(t, datei), s = readFileSync(p, 'utf8');
    if (!s.includes(alt)) { console.log(`  ✗ Anker fehlt (${name})`); rot++; continue; }
    writeFileSync(p, s.replace(alt, neu));
    const r = spawnSync(process.execPath, [join(WURZEL, 'tests/smoke_stapel.mjs')], { env: { ...process.env, BLP_WURZEL: t }, encoding: 'utf8', timeout: 1200000 });
    const gefangen = r.status === 1 && erwartet.test(r.stdout);
    console.log((gefangen ? '  ✓ gefangen: ' : '  ✗ NICHT gefangen: ') + name + (gefangen ? '' : '\n' + r.stdout.split('\n').filter((z) => /ROT|grün/.test(z)).join('\n')));
    if (!gefangen) rot++;
  } finally { rmSync(t, { recursive: true, force: true }); }
}
console.log(rot ? `— ${rot} nicht gefangen —` : `— alle ${FAELLE.length} Sabotagen gefangen —`);
process.exit(rot ? 1 : 0);
