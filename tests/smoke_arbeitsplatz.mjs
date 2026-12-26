// tests/smoke_arbeitsplatz.mjs — „Ein Arbeitsplatz, zwei Fragen“ (Klaus 2026-12-03) in BookLedgerPro.
//
//   node tests/smoke_arbeitsplatz.mjs      (Node; Teil C braucht javac + junit, Teil D Chromium + playwright)
//
// A rein (src/domain/arbeitsplatz.js) · B Quelltext (Java/JS: wer gibt Freigaben zurück, fester Tresor-Name, Modellwahl geschützt)
// C JVM (SicherungsOrtTest, TresorEinrichtungTest – ohne javac/junit übersprungen, in der CI über Gradle)
// D echter Browser: Einlesen ergänzt nur (echte IndexedDB, echter Tresor), fremder Tresor abgewiesen, PWA-Backup in festen Ordner
//   (OPFS als Speicher), App mit GESTELLTER Brücke: „Wohin sicherst du?“, Sicherung landet über die Hülle im festen Ordner.
// Nicht geprüft: ob Android die Speicher-Wahl zeigt, echte USB-SSD, Windows (dort kein Sicherungsort, benannt). Nur erfundene Daten.
// Rückgabe: 0 grün · 1 ROT · 2 nicht lauffähig.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync, readFileSync, mkdtempSync, readdirSync } from 'node:fs';
import { join, extname, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';

const WURZEL = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let gruen = 0, rot = 0;
const ok = (name, cond, info) => { if (cond) { gruen++; console.log('  ✓ ' + name); } else { rot++; console.log('  ✗ ROT: ' + name + (info ? '  — ' + info : '')); } };
const lies = (f) => readFileSync(join(WURZEL, f), 'utf8');

// ---------------------------------------------------------------------------------------------------------------------------
console.log('— A. Rein: Namen, freier Dateiname, Ergänzungsplan —');
const A = await import('../src/domain/arbeitsplatz.js');
ok('fester Tresor-Name Family_Projekt_de, eigener Unterordner BookLedgerPro, Backup-Ordner „BookLedgerPro Backup“',
  A.HAUPTORDNER === 'Family_Projekt_de' && A.APP_ORDNER === 'BookLedgerPro' && A.BACKUP_ORDNER === 'BookLedgerPro Backup');
ok('Backup-Ordner im gewählten Speicher; ist er schon gewählt, kein zweiter darin', A.backupOrdnerPfad('USB-SSD') === 'BookLedgerPro Backup' && A.backupOrdnerPfad('BookLedgerPro Backup') === '');
ok('freier Name: nie überschreiben („… (2).blpr.json“)', A.freierName(new Set(['a.blpr.json']), 'a.blpr.json') === 'a (2).blpr.json'
  && A.freierName(['a.blpr.json', 'a (2).blpr.json'], 'a.blpr.json') === 'a (3).blpr.json' && A.freierName([], 'a.blpr.json') === 'a.blpr.json');
ok('Datenträger: gleich nur bei gleicher Kennung, unbekannt nie gleich', A.gleicherDatentraeger('1A2B-3C4D:x', '1A2B-3C4D:y') && !A.gleicherDatentraeger('primary:x', '1A2B-3C4D:y') && !A.gleicherDatentraeger('', ''));
{
  const snap = { data: { records: [{ id: 'r1', v: 'alt' }, { id: 'r2', v: 'neu' }, { id: 'r2', v: 'doppelt im Backup' }, { v: 'ohne id' }], files: [{ id: 'f1' }, { id: 'f2' }] } };
  const p = A.ergaenzungsPlan({ vorhandeneRecords: ['r1'], vorhandeneFiles: ['f1'], snapshot: snap });
  ok('Ergänzen: nur fehlende Kennungen, die vorhandene bleibt, jede Kennung einmal', p.records.length === 1 && p.records[0].id === 'r2' && p.records[0].v === 'neu'
    && p.files.length === 1 && p.files[0].id === 'f2' && p.uebersprungen.records === 3 && p.uebersprungen.files === 1);
  const zwei = A.ergaenzungsPlan({ vorhandeneRecords: ['r1', 'r2'], vorhandeneFiles: ['f1', 'f2'], snapshot: snap });
  ok('Zweimal einlesen: nichts Neues', zwei.records.length === 0 && zwei.files.length === 0);
}

// ---------------------------------------------------------------------------------------------------------------------------
console.log('— B. Quelltext —');
const JAVA = 'android/app/src/main/java/de/familyprojekt/bookledgerpro/';
const tp = lies(JAVA + 'BlpTresorPlugin.java'), fg = lies(JAVA + 'Freigaben.java'), so = lies(JAVA + 'SicherungsOrt.java'), te = lies(JAVA + 'TresorEinrichtung.java');
const code = (s) => s.split('\n').filter((z) => !/^\s*(\/\/|\*|\/\*)/.test(z)).join('\n');
{
  const alle = [];
  const wo = (d) => { for (const n of readdirSync(join(WURZEL, d), { withFileTypes: true })) { const p = d + '/' + n.name; if (n.isDirectory()) wo(p); else if (p.endsWith('.java')) alle.push(p); } };
  wo('android/app/src/main/java');
  const geben = alle.filter((p) => code(lies(p)).includes('releasePersistableUriPermission')).map((p) => p.split('/').pop()).sort();
  ok('Freigaben gibt nur Freigaben.zurueckgeben zurück (plus das gepinnte ModellAblagePlugin, umgangen)', geben.join() === 'Freigaben.java,ModellAblagePlugin.java', geben.join());
  ok('Freigaben kennt Tresor, Sicherungsort und Modellablage; prüft vor dem Zurückgeben', /\{BlpTresorPlugin\.PREFS, "baum"\}, \{SicherungsOrt\.PREFS, "baum"\}, \{"modellablage", "baum"\}/.test(fg)
    && /if \(tree == null \|\| inGebrauch\(context, tree\)\) return false;/.test(fg));
  ok('Modellwahl geschützt: vorher beiseite, nachher zurück (auch beim Start)', /modellwahlVorher\(Context/.test(fg) && /modellwahlNachher\(Context/.test(fg)
    && /public void load\(\) \{ Freigaben\.modellwahlNachher\(getContext\(\)\); \}/.test(tp));
  const sp = lies('src/ui/spracherkennung.js');
  ok('Spracherkennung ruft modellwahlVorher vor und modellwahlNachher nach ModellAblage.wahl', /modellwahlVorher\(\)[\s\S]{0,200}nativ\.wahl\(\)[\s\S]{0,200}finally \{[^}]*modellwahlNachher\(\)/.test(sp));
  ok('Abgewiesene Tresor-Wahl und alter Sicherungsort: Rückgabe nur über Freigaben', /catch \(IOException abgewiesen\) \{ Freigaben\.zurueckgeben\(getContext\(\), baum\);/.test(tp)
    && /if \(alt != null && !alt\.equals\(baum\.toString\(\)\)\) Freigaben\.zurueckgeben/.test(tp));
  ok('Tresor einrichten: fester Name, Namensfrage nur wenn belegt', /HAUPTORDNER = "Family_Projekt_de"/.test(te) && /TresorEinrichtung\.festerName\(s\)/.test(tp)
    && /fest == null\) getActivity\(\)\.runOnUiThread\(\(\) -> einrichtenName/.test(tp));
  ok('Sicherungsort: ORDNER gleich in Java und JS, Tresor abgewiesen, nachgelesen', so.includes('ORDNER = "' + A.BACKUP_ORDNER + '"') && /SICHERUNG_IM_TRESOR/.test(tp)
    && /SICHERUNG_UNBESTAETIGT/.test(so) && te.includes('"' + A.HAUPTORDNER + '"'));
  const nat = lies('native/blp-native.js');
  ok('Brücke: Sicherungsort nur mit neuer Hülle (sonst null → Speichern-Fenster wie bisher)', /sicherungSpeichern: typeof T\.sicherungBeginnen === 'function'/.test(nat) && /speicher: typeof T\.speicherListe === 'function'/.test(nat));
  const bk = lies('src/core/backup.js');
  ok('importSnapshot: „merge“ ergänzt nur (ergaenzungsPlan), „replace“ unverändert', /const plan = ergaenzungsPlan\(/.test(bk) && /if \(mode === 'replace'\) \{\s*for \(const \[k, v\] of Object\.entries\(kv\)\) await kvSet/.test(bk));
  const i18 = lies('src/ui/i18n.js');
  ok('i18n DE/EN: backup.wohin, backup.wohinErklaerung, backup.gleicherDatentraeger je zweimal', ['backup.wohin', 'backup.wohinErklaerung', 'backup.gleicherDatentraeger', 'backup.restoreSchonDa'].every((k) => (i18.match(new RegExp(`'${k.replace('.', '\\.')}'`, 'g')) || []).length === 2));
  const sw = lies('sw.js');
  ok('sw.js hält src/domain/arbeitsplatz.js vor', sw.includes("'./src/domain/arbeitsplatz.js'"));
}

// ---------------------------------------------------------------------------------------------------------------------------
console.log('— C. JVM: SicherungsOrtTest, TresorEinrichtungTest —');
{
  const kandidaten = (d) => { try { return readdirSync(d).map((f) => join(d, f)); } catch { return []; } };
  const jars = [...kandidaten('/opt/gradle-8.14.3/lib'), ...kandidaten('/opt/gradle/lib'), ...(process.env.JUNIT_JARS || '').split(':').filter(Boolean)];
  const junit = jars.find((p) => /junit-4[\d.]*\.jar$/.test(p)), ham = jars.find((p) => /hamcrest-core[\d.-]*\.jar$/.test(p));
  let javac = true; try { execFileSync('javac', ['-version'], { stdio: 'pipe' }); } catch { javac = false; }
  if (!junit || !ham || !javac) console.log('  (übersprungen: javac oder junit fehlt – in der CI über Gradle)');
  else {
    const aus = mkdtempSync(join(tmpdir(), 'blp-arbeitsplatz-')), cp = junit + ':' + ham;
    const M = join(WURZEL, 'android/app/src/main/java/de/familyprojekt'), T = join(WURZEL, 'android/app/src/test/java/de/familyprojekt');
    const quellen = [...readdirSync(join(M, 'tresor')).filter((f) => f.endsWith('.java') && f !== 'SafAblage.java').map((f) => join(M, 'tresor', f)),
      join(M, 'bookledgerpro/TresorEinrichtung.java'), join(M, 'bookledgerpro/SicherungsOrt.java'),
      join(T, 'bookledgerpro/TresorEinrichtungTest.java'), join(T, 'bookledgerpro/SicherungsOrtTest.java')];
    let ausgabe = '', gut = true;
    try {
      execFileSync('javac', ['-nowarn', '-d', aus, '-cp', cp, ...quellen], { stdio: 'pipe' });
      ausgabe = execFileSync('java', ['-Dbestand=' + join(WURZEL, 'tests/bestand-0.1.35'), '-cp', aus + ':' + cp, 'org.junit.runner.JUnitCore', 'de.familyprojekt.bookledgerpro.SicherungsOrtTest', 'de.familyprojekt.bookledgerpro.TresorEinrichtungTest'], { stdio: 'pipe' }).toString();
    } catch (e) { gut = false; ausgabe = String((e.stdout || '') + (e.stderr || '') || e.message); }
    const m = ausgabe.match(/OK \((\d+) tests?\)/);
    ok('JUnit grün (fester Ordner, nie überschrieben, Tresor abgewiesen, fester Tresor-Name)', gut && m && Number(m[1]) >= 10, gut ? (m ? m[1] + ' Tests' : ausgabe.slice(-300)) : ausgabe.slice(-400));
  }
}

// ---------------------------------------------------------------------------------------------------------------------------
console.log('— D. Echter Browser —');
let pw;
try { pw = require('playwright-core'); } catch { try { pw = require('playwright'); } catch { console.log('nicht lauffähig: playwright fehlt'); console.log(`\n${gruen} grün · ${rot} ROT`); process.exit(rot ? 1 : 2); } }
const CHROMIUM = ['/opt/pw-browsers/chromium-1194/chrome-linux/chrome', process.env.CHROMIUM].find((p) => p && existsSync(p));

// Gestellte Brücke: nur die Teile, die diese Probe braucht (Speicher, Sicherungsort, Stücke), wie BlpTresorPlugin.java.
const BRUECKE = `
window.__log = [];
(function () {
  const log = (m, a) => window.__log.push([m, JSON.parse(JSON.stringify(a || {}))]);
  const ort = { baum: null, gleich: false };
  const dateien = new Map(), tickets = new Map(); let nr = 0;
  window.__ablage = dateien; window.__ort = ort;
  const zustand = () => ort.baum ? { gewaehlt: true, ordnerName: 'BookLedgerPro Backup', speicher: ort.baum === 'primary' ? 'geraet' : 'extern',
    pfad: (ort.baum === 'primary' ? 'Gerät' : 'Speicher ' + ort.baum) + '/BookLedgerPro Backup', gleicherDatentraeger: ort.gleich, erreichbar: true } : { gewaehlt: false, ordnerName: 'BookLedgerPro Backup' };
  const T = {
    zustand: async () => ({ gewaehlt: false }),
    speicherListe: async () => (log('speicherListe'), { speicher: [{ id: 'primary', name: 'Interner Speicher', extern: false }, { id: '5E6F-7A8B', name: 'USB-SSD', extern: true }] }),
    sicherungsOrt: async () => zustand(),
    sicherungsOrtWaehlen: async (a) => { log('sicherungsOrtWaehlen', a); ort.baum = a.volume || 'primary'; ort.gleich = ort.baum === 'primary'; return zustand(); },
    sicherungBeginnen: async (a) => { log('sicherungBeginnen', a); const t = 's' + (++nr); tickets.set(t, { name: a.name, teile: [] }); return { ticket: t }; },
    sicherungTeil: async (a) => { tickets.get(a.ticket).teile.push(atob(a.data)); return {}; },
    sicherungFertig: async (a) => {
      const t = tickets.get(a.ticket); tickets.delete(a.ticket);
      let name = t.name, i = 2; while (dateien.has(name)) name = t.name.replace(/\\.blpr\\.json$/, ' (' + (i++) + ').blpr.json');
      dateien.set(name, t.teile.join('')); log('sicherungFertig', { name });
      return { ...zustand(), gespeichert: true, name };
    },
    sicherungAbbrechen: async () => ({}),
    modellwahlVorher: async () => (log('modellwahlVorher'), { geschuetzt: false }),
    modellwahlNachher: async () => (log('modellwahlNachher'), { fertig: true }),
  };
  window.Capacitor = { isNativePlatform: () => true, Plugins: { BlpTresor: T, BlpFiles: { save: async () => { log('save'); return { saved: true }; } } } };
})();`;

const PROBE = (mitBruecke, pw) => `<!doctype html><html lang="de"><head><meta charset="utf-8"><link rel="stylesheet" href="./assets/tokens.css"><link rel="stylesheet" href="./assets/app.css"></head>
<body><div id="app"></div>
${mitBruecke ? `<script>${BRUECKE}</script><script src="./native/blp-native.js"></script>` : ''}
<script type="module">
import { setupVault } from './src/core/vault.js';
import { hydrateSettings, updateSettings } from './src/state.js';
import { recGet, recDel, fileGet, filePut, recKeys, fileKeys } from './src/core/db.js';
import { encPut, encGet } from './src/domain/encstore.js';
import { buildBackup, readBackup, importSnapshot, exportBackupSmart, BACKUP_FREMDER_TRESOR } from './src/core/backup.js';
import { merkeBackupOrdner } from './src/core/backupOrdner.js';
import { backupEinstellungen } from './src/ui/datensicherung.js';
import { schlankMachen } from './src/ui/schlank.js';
await setupVault('${pw}');
await hydrateSettings();
window.__probe = { encPut, encGet, recGet, recDel, fileGet, filePut, recKeys, fileKeys, buildBackup, readBackup, importSnapshot, exportBackupSmart, BACKUP_FREMDER_TRESOR,
  merkeBackupOrdner, updateSettings, schlankMachen, einstellungen: () => { const h = backupEinstellungen(); document.getElementById('app').replaceChildren(h); return true; } };
window.__probeBereit = true;
</script></body></html>`;

const TYP = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const server = createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'), pfad = decodeURIComponent(u.pathname);
  if (pfad === '/__probe.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(PROBE(u.searchParams.get('app') === '1', u.searchParams.get('pw') || 'probe-passwort-123')); }
  const datei = join(WURZEL, pfad);
  if (!datei.startsWith(WURZEL)) { res.writeHead(403); return res.end(); }
  try { const b = await readFile(datei); res.writeHead(200, { 'content-type': TYP[extname(datei)] || 'application/octet-stream' }); res.end(b); }
  catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASIS = `http://127.0.0.1:${server.address().port}`;
let browser;
try { browser = await pw.chromium.launch(CHROMIUM ? { executablePath: CHROMIUM, args: ['--no-sandbox'] } : { args: ['--no-sandbox'] }); }
catch (e) { console.log('nicht lauffähig: Chromium startet nicht — ' + e.message); server.close(); process.exit(2); }
const schluss = () => { console.log(`\n${gruen} grün · ${rot} ROT`); };
const seite = async (app, passwort = 'probe-passwort-123') => {
  const ctx = await browser.newContext(); const page = await ctx.newPage(); page.setDefaultTimeout(15000);
  const fehler = []; page.on('pageerror', (e) => fehler.push(String(e.message || e)));
  page.on('dialog', (d) => (d.type() === 'prompt' ? d.accept(passwort) : d.accept()));
  await page.goto(`${BASIS}/__probe.html?app=${app ? 1 : 0}&pw=${encodeURIComponent(passwort)}`); await page.waitForFunction(() => window.__probeBereit === true);
  return { ctx, page, fehler };
};

try {
  // D1 · Einlesen ergänzt nur (gleiches Gerät, gleicher Tresor)
  {
    const { ctx, page, fehler } = await seite(false);
    const r = await page.evaluate(async () => {
      const P = window.__probe;
      await P.encPut({ id: 'buchung:1', type: 'buchung', text: 'Miete Dezember', status: 'entwurf' });
      await P.encPut({ id: 'kunde:1', type: 'kunde', name: 'Muster GmbH (erfunden)' });
      await P.filePut({ id: 'beleg:1', name: 'Quittung.pdf', groesse: 3 });
      const text = await P.buildBackup('probe-passwort-123');
      const snap = await P.readBackup('probe-passwort-123', text);
      // Danach auf dem Gerät: Buchung storniert (jüngere Fassung), Kunde versehentlich gelöscht.
      await P.encPut({ id: 'buchung:1', type: 'buchung', text: 'Miete Dezember', status: 'storniert' });
      await P.recDel('kunde:1');
      const eins = await P.importSnapshot(snap, 'merge');
      const nachher = { buchung: (await P.encGet('buchung:1')).status, kunde: !!(await P.encGet('kunde:1')), records: (await P.recKeys()).length, files: (await P.fileKeys()).length };
      const zwei = await P.importSnapshot(snap, 'merge');
      return { eins, zwei, nachher, records2: (await P.recKeys()).length };
    });
    ok('Einlesen: gelöschter Eintrag kommt zurück, die stornierte Buchung bleibt storniert (nichts überschrieben)', r.nachher.kunde && r.nachher.buchung === 'storniert', JSON.stringify(r.nachher));
    ok('… gemeldet: 1 ergänzt, 2 schon da', r.eins.records === 1 && r.eins.files === 0 && r.eins.uebersprungen.records + r.eins.uebersprungen.files === 2, JSON.stringify(r.eins));
    ok('Zweimal einlesen: nichts doppelt, nichts Neues', r.zwei.records === 0 && r.zwei.files === 0 && r.records2 === r.nachher.records, JSON.stringify(r.zwei));
    ok('keine Seitenfehler (D1)', fehler.length === 0, fehler.join(' | '));
    await ctx.close();
  }
  // D2 · Sicherung eines anderen Tresors (anderer Datenschlüssel) wird beim Ergänzen abgewiesen, nichts geschrieben
  {
    const a = await seite(false, 'tresor-a-passwort-1');
    const text = await a.page.evaluate(async () => { await window.__probe.encPut({ id: 'buchung:fremd', type: 'buchung', text: 'fremd' }); return window.__probe.buildBackup('tresor-a-passwort-1'); });
    await a.ctx.close();
    const b = await seite(false, 'tresor-b-passwort-2');
    const r = await b.page.evaluate(async (text) => {
      const P = window.__probe; const snap = await P.readBackup('tresor-a-passwort-1', text);
      let meldung = ''; try { await P.importSnapshot(snap, 'merge'); } catch (e) { meldung = e.message; }
      return { meldung, soll: P.BACKUP_FREMDER_TRESOR, da: !!(await P.recGet('buchung:fremd')) };
    }, text);
    ok('Sicherung aus einem anderen Tresor: Ergänzen abgewiesen, beim Namen genannt, nichts geschrieben', r.meldung === r.soll && !r.da, JSON.stringify(r));
    await b.ctx.close();
  }
  // D3 · PWA: Speicher (Ordner) gewählt → fester Unterordner „BookLedgerPro Backup“, zweite Sicherung überschreibt nicht
  {
    const { ctx, page, fehler } = await seite(false);
    const r = await page.evaluate(async () => {
      const P = window.__probe;
      const wurzel = await navigator.storage.getDirectory();
      const speicher = await wurzel.getDirectoryHandle('USB-SSD', { create: true });
      window.showDirectoryPicker = async () => speicher;
      await P.merkeBackupOrdner(speicher);
      await P.updateSettings({ backupStrategie: 'ordner' });
      // Uhr fest: jede Sicherung bekäme denselben Namen; eine ältere Sicherung dieses Namens liegt schon da.
      const iso = Date.prototype.toISOString; Date.prototype.toISOString = function () { return '2026-12-04T10:00:00.000Z'; };
      const name = 'bookledgerpro-backup-2026-12-04-10-00-00.blpr.json';
      const ordner = await speicher.getDirectoryHandle('BookLedgerPro Backup', { create: true });
      const w = await (await ordner.getFileHandle(name, { create: true })).createWritable(); await w.write('ALT'); await w.close();
      let r1, r2;
      try { r1 = await P.exportBackupSmart('probe-passwort-123', 'ordner'); r2 = await P.exportBackupSmart('probe-passwort-123', 'ordner'); }
      finally { Date.prototype.toISOString = iso; }
      const namen = []; for await (const n of ordner.keys()) namen.push(n);
      const oben = []; for await (const n of speicher.keys()) oben.push(n);
      const alt = await (await (await ordner.getFileHandle(name)).getFile()).text();
      return { r1, r2, namen: namen.sort(), oben, alt };
    });
    ok('PWA: Sicherung im festen Ordner „USB-SSD/BookLedgerPro Backup“', r.r1.ziel === 'ordner' && r.r1.ordner === 'USB-SSD/BookLedgerPro Backup' && r.oben.join() === 'BookLedgerPro Backup', JSON.stringify(r));
    ok('PWA: nie überschrieben (gleicher Name → „(2)“, „(3)“; die ältere Datei unverändert)', r.namen.length === 3 && r.alt === 'ALT'
      && r.r1.name === 'bookledgerpro-backup-2026-12-04-10-00-00 (2).blpr.json' && r.r2.name === 'bookledgerpro-backup-2026-12-04-10-00-00 (3).blpr.json', JSON.stringify(r.namen) + ' ' + r.alt);
    await page.evaluate(() => window.__probe.einstellungen());
    await page.waitForSelector('[data-backup-erklaerung]');
    ok('PWA-Einstellungen nennen den festen Ordner', await page.evaluate(() => /USB-SSD\/BookLedgerPro Backup/.test(document.querySelector('[data-backup-ort]').textContent)));
    ok('keine Seitenfehler (D3)', fehler.length === 0, fehler.join(' | '));
    await ctx.close();
  }
  // D4 · App mit gestellter Brücke: „Wohin sicherst du?“
  {
    const { ctx, page, fehler } = await seite(true);
    await page.setViewportSize({ width: 390, height: 800 });
    await page.evaluate(() => window.__probe.einstellungen());
    const da = await page.waitForSelector('[data-backup-speicher-knopf]', { timeout: 8000 }).then(() => true, () => false);
    ok('App: „Wohin sicherst du?“ mit Knöpfen je Speicher erscheint', da);
    if (!da) throw new Error('ohne Speicher-Knöpfe kein Weiter (D4)');
    const k = await page.evaluate(() => ({ frage: document.querySelector('[data-backup-frage]')?.textContent, knoepfe: [...document.querySelectorAll('[data-backup-speicher-knopf]')].map((b) => b.textContent),
      ort: document.querySelector('[data-backup-ort]')?.textContent, kastenImKasten: !!document.querySelector('[data-backup-einstellungen] .card, [data-backup-einstellungen] .setting'),
      strategie: !!document.querySelector('[data-backup-einstellungen] .segmented') }));
    ok('App: „Wohin sicherst du?“, ein Knopf je Speicher, keine Ordnerwahl-Strategie', k.frage === 'Wohin sicherst du?' && k.knoepfe.join() === 'Auf Interner Speicher sichern,Auf USB-SSD sichern' && !k.strategie, JSON.stringify(k));
    ok('App: noch kein Speicher → ehrlich gesagt; kein Kasten im Kasten', /Noch kein Speicher gewählt/.test(k.ort) && !k.kastenImKasten, JSON.stringify(k));
    const i = await page.evaluate(() => { window.__probe.schlankMachen(document.getElementById('app')); const p = document.querySelector('[data-backup-erklaerung]'); const b = document.querySelector('.erklaer-knopf');
      return { knopf: !!b, versteckt: p.hidden, nachTipp: (b && b.click(), !p.hidden) }; });
    ok('Erklärung hinter ⓘ (zu, ein Tipp öffnet)', i.knopf && i.versteckt && i.nachTipp, JSON.stringify(i));
    await page.click('[data-backup-speicher-knopf="primary"]');
    await page.waitForSelector('[data-backup-gleich]');
    ok('Interner Speicher = derselbe Datenträger → ruhiger Hinweis', await page.evaluate(() => /demselben Datenträger/.test(document.querySelector('[data-backup-gleich]').textContent)));
    await page.click('[data-backup-speicher-knopf="5E6F-7A8B"]');
    await page.waitForFunction(() => /USB-SSD\/BookLedgerPro Backup/.test(document.querySelector('[data-backup-ort]').textContent));
    ok('USB-SSD gewählt: Pfad mit festem Ordner, kein Hinweis mehr', await page.evaluate(() => !document.querySelector('[data-backup-gleich]')));
    // Jetzt sichern: Passwort-Abfrage (prompt), dann über die Hülle in den festen Ordner – kein Speichern-Fenster.
    const fertig = (n) => page.waitForFunction((n) => window.__log.filter((x) => x[0] === 'sicherungFertig').length >= n || window.__log.some((x) => x[0] === 'save'), n, { timeout: 10000 }).then(() => true, () => false);
    await page.click('[data-backup-einstellungen] .btn-row:last-of-type .btn-primary'); await fertig(1);
    await page.click('[data-backup-einstellungen] .btn-row:last-of-type .btn-primary'); await fertig(2);
    const s = await page.evaluate(async () => {
      const namen = [...window.__ablage.keys()], text = window.__ablage.get(namen[0]) || '';
      let lesbar = false; try { lesbar = (await window.__probe.readBackup('probe-passwort-123', text)).magic === 'BLPR-BACKUP'; } catch { lesbar = false; }
      return { namen, lesbar, save: window.__log.some((x) => x[0] === 'save') };
    });
    ok('App: Sicherung über die Hülle, lesbar mit dem Passwort, kein Speichern-Fenster', s.lesbar && !s.save, JSON.stringify(s));
    ok('App: zweite Sicherung überschreibt nicht', s.namen.length === 2 && s.namen[0] !== s.namen[1], s.namen.join(' · '));
    ok('keine Seitenfehler (D4)', fehler.length === 0, fehler.join(' | '));
    await ctx.close();
  }
} catch (e) { rot++; console.log('  ✗ ROT: Probe stürzte ab — ' + ((e && e.stack) || e)); }
await browser.close(); server.close();
schluss();
process.exit(rot ? 1 : 0);
