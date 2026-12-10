// tests/gegenprobe_uebungstresor.mjs — Gegenprobe zu tests/smoke_uebungstresor.mjs: in einer Wegwerf-Kopie wird je Fall der alte Stand
// zurückgesetzt; die Probe MUSS die genannte rote Zeile zeigen. Rückgabe 0 = alle gefangen, 1 sonst.
import { cpSync, readFileSync, writeFileSync, rmSync, mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const WURZEL = join(dirname(fileURLToPath(import.meta.url)), '..');
const FAELLE = [
  ['alter Link „🧪 Test-Modus“ (als ☑ gezeichnet)', 'src/ui/i18n.js', "'test.open': 'Übungs-Tresor öffnen',", "'test.open': '🧪 Test-Modus',", /ROT: Sperrbildschirm: kein ☑/],
  ['alte Überschrift „🧪 Tests“', 'src/ui/i18n.js', "'test.title': 'Übungs-Tresore',", "'test.title': '🧪 Tests',", /ROT: Seite: Überschrift/],
  ['ⓘ wieder ohne Bezug (Regel für den Sperrbildschirm weg)', 'src/ui/schlank.js', "if (v.matches('h1') && v.closest('.lock-card')) return v;", '', /ROT: jedes ⓘ steht in der Überschrift/],
  ['Hinweis im Übungs-Tresor fehlt', 'src/ui/i18n.js', "'test.bannerText': '– nicht dein echtes Buch („{name}\"). Echte Daten sind unberührt.',", "'test.bannerText': 'Du arbeitest im Test „{name}\". Echte Daten sind unberührt.',", /ROT: im Übungs-Tresor: „Übungs-Tresor – nicht dein echtes Buch“/],
];
let rot = 0;
for (const [name, datei, alt, neu, erwartet] of FAELLE) {
  const t = mkdtempSync(join(tmpdir(), 'blp-uebung-gp-'));
  try {
    for (const n of readdirSync(WURZEL)) if (!['.git', 'node_modules', 'www', 'android', 'windows'].includes(n)) cpSync(join(WURZEL, n), join(t, n), { recursive: true });
    const p = join(t, datei), s = readFileSync(p, 'utf8');
    if (!s.includes(alt)) { console.log(`  ✗ Anker fehlt (${name})`); rot++; continue; }
    writeFileSync(p, s.replace(alt, neu));
    const r = spawnSync(process.execPath, [join(WURZEL, 'tests/smoke_uebungstresor.mjs')], { env: { ...process.env, BLP_WURZEL: t }, encoding: 'utf8', timeout: 600000 });
    const gefangen = r.status === 1 && erwartet.test(r.stdout);
    console.log((gefangen ? '  ✓ gefangen: ' : '  ✗ NICHT gefangen: ') + name + (gefangen ? '' : '\n' + r.stdout.split('\n').filter((z) => /ROT|grün/.test(z)).join('\n')));
    if (!gefangen) rot++;
  } finally { rmSync(t, { recursive: true, force: true }); }
}
console.log(rot ? `— ${rot} nicht gefangen —` : `— alle ${FAELLE.length} Rückfälle gefangen —`);
process.exit(rot ? 1 : 0);
