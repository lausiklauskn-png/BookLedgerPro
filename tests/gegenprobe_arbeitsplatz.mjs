// tests/gegenprobe_arbeitsplatz.mjs — baut je einen Fehler in eine Wegwerf-Kopie und verlangt, dass tests/smoke_arbeitsplatz.mjs
// dann an der erwarteten Zeile rot wird.   node tests/gegenprobe_arbeitsplatz.mjs   (NUR_FALL=… für einen Fall)
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync, symlinkSync, existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const WURZEL = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const J = 'android/app/src/main/java/de/familyprojekt/bookledgerpro/';
const FAELLE = [
  ['Ergänzen überschreibt wieder', 'src/core/backup.js', 'for (const r of plan.records) await recPut(r);', 'for (const r of records) await recPut(r);', 'stornierte Buchung bleibt storniert'],
  ['Fremder Tresor wird ergänzt', 'src/core/backup.js', 'await pruefeGleicherSchluessel(records);', '', 'anderen Tresor'],
  ['PWA überschreibt gleichnamige Sicherung', 'src/core/backup.js', 'const frei = freierName(await dateienIn(dir), name);', 'const frei = name;', 'nie überschrieben'],
  ['PWA ohne festen Ordner', 'src/core/backup.js', 'const unter = backupOrdnerPfad(handle.name);', "const unter = '';", 'festen Ordner „USB-SSD'],
  ['App sichert über das Speichern-Fenster', 'src/core/backup.js', 'if (ort && ort.gewaehlt) {', 'if (false) {', 'über die Hülle'],
  ['App ohne „Wohin sicherst du?“', 'src/ui/datensicherung.js', 'if (nativ) renderNativ(); else render();', 'render();', 'Wohin sicherst du'],
  ['Erklärung nicht hinter ⓘ', 'src/ui/datensicherung.js', "el('p', { class: 'muted small', 'data-backup-erklaerung': ''", "el('p', { class: 'small', 'data-backup-erklaerung': ''", 'hinter ⓘ'],
  ['Freigabe ungeprüft zurück', J + 'Freigaben.java', 'if (tree == null || inGebrauch(context, tree)) return false;', 'if (tree == null) return false;', 'prüft vor dem Zurückgeben'],
  ['Modellwahl ungeschützt', 'src/ui/spracherkennung.js', 'if (tb && tb.modellwahlVorher) await tb.modellwahlVorher().catch(() => {});', '', 'modellwahlVorher vor'],
  ['Tresor ohne festen Namen', J + 'BlpTresorPlugin.java', 'final String fest = Hauptordner.ANLEGEN_DARIN.equals(e.art) ? TresorEinrichtung.festerName(s) : null;', 'final String fest = null;', 'fester Name'],
  ['Java-Sicherung überschreibt', J + 'SicherungsOrt.java', 'if (!a.gibtEs(pfad(ordner, kandidat))) return kandidat;', 'return kandidat;', 'JUnit'],
];
let gefangen = 0, durch = 0;
for (const [titel, datei, alt, neu, zeile] of FAELLE) {
  if (process.env.NUR_FALL && !titel.includes(process.env.NUR_FALL)) continue;
  const tmp = mkdtempSync(join(tmpdir(), 'blp-gp-ap-'));
  try {
    for (const d of ['src', 'native', 'assets', 'tests']) cpSync(join(WURZEL, d), join(tmp, d), { recursive: true });
    mkdirSync(join(tmp, 'android/app'), { recursive: true });
    cpSync(join(WURZEL, 'android/app/src'), join(tmp, 'android/app/src'), { recursive: true });
    cpSync(join(WURZEL, 'sw.js'), join(tmp, 'sw.js'));
    if (existsSync(join(WURZEL, 'node_modules'))) symlinkSync(join(WURZEL, 'node_modules'), join(tmp, 'node_modules'));
    const text = readFileSync(join(tmp, datei), 'utf8');
    if (!text.includes(alt)) { console.log('TOTER ANKER  ' + titel); durch++; continue; }
    writeFileSync(join(tmp, datei), text.replace(alt, neu));
    let aus = '';
    try { aus = execFileSync('node', [join(tmp, 'tests/smoke_arbeitsplatz.mjs')], { encoding: 'utf8', timeout: 300000, stdio: ['ignore', 'pipe', 'pipe'] }); }
    catch (e) { aus = String(e.stdout || '') + String(e.stderr || ''); }
    const rot = aus.split('\n').filter((l) => /✗ ROT/.test(l));
    if (rot.some((l) => l.includes(zeile))) { console.log('gefangen     ' + titel); gefangen++; }
    else { console.log('DURCHGERUTSCHT ' + titel + (rot.length ? '  (rot an: ' + rot[0].trim().slice(0, 90) + ')' : '')); durch++; }
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht`);
process.exit(durch ? 1 : 0);
