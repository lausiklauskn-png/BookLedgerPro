// tests/smoke_tresormails.mjs — Mails aus dem Fach „Private Brain“ im Tresorordner (Bausitzung J, Klaus' Gerätetest 09.12.2026:
// „wozu gibt es so eine Liste, wenn ich damit nichts weiter machen kann“). Echter Browser, echte Web-App-Module, echter Tresor der
// App (IndexedDB), native/blp-native.js. GESTELLT: die Android-Brücke (Capacitor.Plugins.BlpTresor) mit Fächern im Speicher.
// Ob Android Private Brain Pro wirklich an der richtigen Mail öffnet, misst diese Probe NICHT (nur, was BLP übergibt).
// Nur erfundene Daten.   node tests/smoke_tresormails.mjs   · Rückgabe: 0 grün · 1 ROT · 2 nicht lauffähig.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, extname, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const WURZEL = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright-core'); } catch { try { pw = require('playwright'); } catch { console.log('nicht lauffähig: playwright(-core) fehlt'); process.exit(2); } }
const CHROMIUM = ['/opt/pw-browsers/chromium-1194/chrome-linux/chrome', process.env.CHROMIUM].find((p) => p && existsSync(p));
if (!existsSync(join(WURZEL, 'native/blp-native.js'))) { console.log('nur in der Pro-App (native/blp-native.js fehlt) — übersprungen'); process.exit(0); }

let gruen = 0, rot = 0;
const ok = (name, cond, info) => { if (cond) { gruen++; console.log('  ✓ ' + name); } else { rot++; console.log('  ✗ ROT: ' + name + (info ? '  — ' + info : '')); } };

// Erfundene Mail mit PDF-Anhang (kein echter Mensch, keine echte Firma).
const PDF = '%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n';
const EML = [
  'From: "Muster Strom GmbH" <rechnung@muster-strom.invalid>', 'To: probe@beispiel.invalid', 'Subject: Ihre Rechnung Dezember',
  'Date: Tue, 08 Dec 2026 10:00:00 +0100', 'Message-ID: <probe-4711@muster-strom.invalid>', 'MIME-Version: 1.0',
  'Content-Type: multipart/mixed; boundary="GRENZE"', '', '--GRENZE', 'Content-Type: text/plain; charset=utf-8', '',
  'Guten Tag, anbei die Rechnung über 42,00 EUR. Zauberwortlos.', '--GRENZE', 'Content-Type: application/pdf; name="Rechnung-Dezember.pdf"',
  'Content-Disposition: attachment; filename="Rechnung-Dezember.pdf"', 'Content-Transfer-Encoding: base64', '', Buffer.from(PDF).toString('base64'), '--GRENZE--', ''].join('\r\n');

const BRUECKE = `
window.__log = [];
(function () {
  const z = { gewaehlt: true, vorhanden: true, offen: true, ordner: 'SD-Karte', gemerkt: false, erreichbar: true };
  const faecher = { 'bookledgerpro': [], 'eingang-bookledgerpro': [], 'private-brain': [], 'workflow-pdf-pro': [], 'eingang-workflowpdf': [] };
  const inhalte = new Map(), marken = new Map(), tickets = new Map();
  const log = (m, a) => window.__log.push([m, JSON.parse(JSON.stringify(a || {}))]);
  const b64 = (s) => btoa(String.fromCharCode(...s));
  const sha = async (bytes) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (x) => x.toString(16).padStart(2, '0')).join('');
  const eintrag = (fach, e, bytes) => { faecher[fach].push(e); if (bytes) inhalte.set(fach + '|' + e.id, bytes); };
  const weg = (fach, id) => { faecher[fach] = faecher[fach].filter((e) => e.id !== id); inhalte.delete(fach + '|' + id); };
  window.__fach = { eintrag, weg, faecher, inhalte, marken, z, sha };
  const zustand = () => ({ ...z, kennung: 'erfundener-pro-tresor', faecher: Object.keys(faecher).map((f) => ({ fach: f })), ersatz: { vorhanden: true, angelegt: 1 } });
  const T = {
    zustand: async () => (log('zustand'), zustand()),
    sperren: async (a) => { z.offen = false; return zustand(); },
    verzeichnis: async (a) => { log('verzeichnis', a); if (!z.offen) throw new Error('TRESOR_GESPERRT'); return { eintraege: faecher[a.fach] || [], marken: [...(marken.get(a.fach) || [])] }; },
    lesenOeffnen: async (a) => { log('lesenOeffnen', a); const e = (faecher[a.fach] || []).find((x) => x.id === a.id); if (!e) throw new Error('TRESOR_EINTRAG_FEHLT'); if (e.verschluesselung !== 'fpt1') throw new Error('TRESOR_NUR_IN_DER_APP');
      tickets.set('l' + a.id, { bytes: inhalte.get(a.fach + '|' + a.id), pos: 0 }); return { ticket: 'l' + a.id, name: e.name, art: e.art, groesse: e.groesse }; },
    lesenTeil: async (a) => { const t = tickets.get(a.ticket); const stueck = t.bytes.subarray(t.pos, t.pos + 262144); t.pos += stueck.length; return { data: b64(stueck), fertig: t.pos >= t.bytes.length }; },
    markieren: async (a) => { const { listBelege } = await import('./src/domain/documents.js'); log('markieren', { ...a, belegeVorher: (await listBelege()).length }); if (!marken.has(a.fach)) marken.set(a.fach, new Set()); marken.get(a.fach).add(a.id); },
    appOeffnen: async (a) => { log('appOeffnen', a); if (window.__appFehlt) throw new Error('APP_FEHLT'); },
  };
  window.Capacitor = { isNativePlatform: () => true, Plugins: { BlpTresor: T } };
})();`;

const PROBE = `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="./assets/tokens.css"><link rel="stylesheet" href="./assets/app.css"></head>
<body><div id="app"></div>
<script>${BRUECKE}</script><script src="./native/blp-native.js"></script>
<script type="module">
import { setupVault } from './src/core/vault.js';
import { hydrateSettings, getRoute } from './src/state.js';
import { mountTresorordner } from './src/ui/views/tresorordner.js';
import { listBelege } from './src/domain/documents.js';
import { schlankBeobachten } from './src/ui/schlank.js';
schlankBeobachten(document.body);
await setupVault('probe-passwort-123');
await hydrateSettings();
window.__probe = { getRoute, listBelege, neu: () => mountTresorordner(document.getElementById('app')) };
window.__probeBereit = true;
</script></body></html>`;

const TYP = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const server = createServer(async (req, res) => {
  const pfad = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (pfad === '/__probe.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(PROBE); }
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
const schluss = async () => { try { await browser.close(); } catch { /* egal */ } server.close(); console.log(`\n${gruen} grün · ${rot} ROT`); process.exitCode = rot ? 1 : 0; };
process.on('unhandledRejection', async (e) => { rot++; console.log('  ✗ ROT: Probe stürzte ab — ' + ((e && e.message) || e)); await schluss(); process.exit(1); });

const ctx = await browser.newContext({ viewport: { width: 360, height: 800 } });
const page = await ctx.newPage();
page.setDefaultTimeout(15000);
const fehler = [];
page.on('pageerror', (e) => fehler.push(String(e.message || e)));
page.on('dialog', (d) => d.accept());
await page.goto(BASIS + '/__probe.html'); await page.waitForFunction(() => window.__probeBereit === true);

// Fach „Private Brain“ wie heute (Zeilen „app“, nur Kurzfassung), dazu eine Mail im gemeinsamen Format (fpt1) und eine im Papierkorb.
await page.evaluate(async (eml) => {
  const F = window.__fach, bytes = new TextEncoder().encode(eml);
  const zeile = (id, name, verweis, auszug, extra = {}) => ({ id, name, art: 'message/rfc822', datum: 1765184400000, groesse: 2048, auszug, verweis, schreiber: 'private-brain', verschluesselung: 'app', sha256: '', ...extra });
  F.eintrag('private-brain', zeile('a1b2c3', 'Muster Versand – Lieferung unterwegs.eml', 'Mail/Posteingang/a1b2c3', 'Ihre Bestellung ist unterwegs. Sendungsnummer 0000.'));
  F.eintrag('private-brain', zeile('d4e5f6', 'Probe Verein – Einladung.eml', 'Mail/Posteingang/d4e5f6', 'Einladung zur Versammlung am Freitag.'));
  F.eintrag('private-brain', { ...zeile('notiz1', 'Notiz Einkauf.pdf', 'Dokumente/notiz1', 'Einkaufsliste'), art: 'application/pdf' });
  F.eintrag('private-brain', zeile('papier1', 'Alte Werbung.eml', 'Mail/Papierkorb/papier1', 'Zauberwort Rabatt nur heute.'));
  F.eintrag('private-brain', { ...zeile('8c1d2e3f-0000-4000-8000-000000000001', 'Muster Strom – Ihre Rechnung Dezember.eml', 'Mail/8c1d2e3f-0000-4000-8000-000000000001.fpt', 'Guten Tag, anbei die Rechnung über 42,00 EUR.'),
    verschluesselung: 'fpt1', groesse: bytes.length, sha256: await F.sha(bytes) }, bytes);
}, EML);
const neu = async () => { await page.evaluate(() => window.__probe.neu()); await page.waitForSelector('[data-tresor-fach="private-brain"]'); };
const fachAuf = async () => page.evaluate(() => { const d = document.querySelector('[data-tresor-fach="private-brain"]'); d.open = true; });
await neu(); await fachAuf();

console.log('— 4. Papierkorb und verschwundene Dateien —');
{
  const s = await page.evaluate(() => ({ summary: document.querySelector('[data-tresor-fach="private-brain"] > summary').textContent,
    pk: document.querySelector('[data-tresor-fach="private-brain"] [data-tresor-papierkorb]'),
    pkText: document.querySelector('[data-tresor-fach="private-brain"] [data-tresor-papierkorb] > summary')?.textContent || '',
    pkOffen: !!document.querySelector('[data-tresor-fach="private-brain"] [data-tresor-papierkorb]')?.open,
    normal: [...document.querySelectorAll('[data-tresor-fach="private-brain"] [data-tresor-eintrag]')].map((li) => li.dataset.tresorEintrag) }));
  ok('Fach zählt ohne Papierkorb (4 Einträge)', /Private Brain · 4/.test(s.summary), s.summary);
  ok('Papierkorb nur eingeklappt: „Papierkorb · 1“', !!s.pk && /Papierkorb · 1/.test(s.pkText) && !s.pkOffen, s.pkText);
  ok('Mail im Papierkorb steht nicht in der normalen Liste', !s.normal.includes('papier1'), s.normal.join());
  await page.fill('[data-tresor-suche]', 'Zauberwort'); await page.keyboard.press('Enter');
  await page.waitForSelector('[data-tresor-treffer] p');
  ok('Suche findet nichts aus dem Papierkorb', await page.evaluate(() => /^0 /.test(document.querySelector('[data-tresor-treffer] p').textContent.trim())),
    await page.evaluate(() => document.querySelector('[data-tresor-treffer]').textContent));
  const r = await page.evaluate(() => window.BLPNative.tresor.verzeichnis('private-brain'));
  ok('Brücke (Weg für „Überall suchen“): Papierkorb getrennt', r.eintraege.every((e) => e.id !== 'papier1') && r.papierkorb.length === 1);
  await page.fill('[data-tresor-suche]', ''); await page.keyboard.press('Enter');
  // Datei verschwindet, während die Liste offen ist (in Private Brain endgültig gelöscht).
  await page.evaluate(() => window.__fach.weg('private-brain', 'd4e5f6'));
  await neu(); await fachAuf();
  ok('nach dem Neuladen ist die gelöschte Mail weg, kein Fehler', await page.evaluate(() => !document.querySelector('[data-tresor-eintrag="d4e5f6"]') && !document.querySelector('[data-tresor-problem]')));
}

console.log('— 1. Mail ansehen —');
const PB_FPT = '8c1d2e3f-0000-4000-8000-000000000001';
const mailAuf = async (id) => {
  try { await page.click(`[data-tresor-fach="private-brain"] [data-tresor-mail-oeffnen="${id}"]`, { timeout: 4000 }); await page.waitForSelector(`[data-tresor-fach="private-brain"] [data-tresor-mail="${id}"]`, { timeout: 6000 }); return true; }
  catch { ok('Mail ' + id + ' lässt sich per Tipp öffnen', false); return false; }
};
if (await mailAuf(PB_FPT)) {
  await page.waitForFunction((id) => document.querySelector(`[data-tresor-mail="${id}"]`)?.dataset.mailGanz === '1' && /42,00/.test(document.querySelector(`[data-tresor-mail="${id}"] [data-tresor-mail-text]`)?.textContent || ''), PB_FPT, { timeout: 6000 }).catch(() => {});
  const m = await page.evaluate((id) => { const k = document.querySelector(`[data-tresor-mail="${id}"]`); return { text: k.textContent, anh: k.querySelector('[data-tresor-mail-anhaenge]')?.dataset.tresorMailAnhaenge,
    anhText: k.querySelector('[data-tresor-mail-anhaenge]')?.textContent || '', titel: k.querySelector('h3')?.textContent }; }, PB_FPT);
  ok('Tipp auf die Mail (gemeinsames Format) zeigt Kopf: Betreff, Absender, Empfänger', m.titel === 'Ihre Rechnung Dezember' && /Muster Strom GmbH/.test(m.text) && /probe@beispiel\.invalid/.test(m.text), m.text.slice(0, 200));
  ok('… den Text der Mail', /anbei die Rechnung über 42,00 EUR/.test(m.text));
  ok('… und die Anhänge mit Namen', m.anh === '1' && /Rechnung-Dezember\.pdf/.test(m.anhText), m.anhText);
  ok('gelesen wurde über die Brücke (lesenOeffnen), nichts übernommen', await page.evaluate((id) => window.__log.some((x) => x[0] === 'lesenOeffnen' && x[1].id === id) && !window.__log.some((x) => x[0] === 'markieren'), PB_FPT));
  await page.click(`[data-tresor-mail="${PB_FPT}"] [data-tresor-mail-zu]`);
  ok('„Schließen“ klappt die Mail wieder zu', await page.evaluate((id) => !document.querySelector(`[data-tresor-mail="${id}"]`), PB_FPT));
}
if (await mailAuf('a1b2c3')) {
  const a = await page.evaluate(() => { const k = document.querySelector('[data-tresor-mail="a1b2c3"]'); const hin = k.querySelector('[data-tresor-mail-nur-auszug]');
    return { ganz: k.dataset.mailGanz, text: k.querySelector('[data-tresor-mail-text]').textContent, hinSichtbar: !!hin && hin.checkVisibility(), hinDa: !!hin, info: !!k.querySelector('.erklaer-knopf, [data-erklaer], button[aria-label*="Info"], .info-knopf') }; });
  ok('Mail nur als Zeile (Private Brain heute): Tipp zeigt Betreff, Datum und die Kurzfassung', a.ganz === '0' && /Sendungsnummer 0000/.test(a.text), JSON.stringify(a));
  ok('… der Satz „nur Kurzfassung, ganze Mail in Private Brain Pro“ steht hinter ⓘ, nicht offen', a.hinDa && !a.hinSichtbar, JSON.stringify(a));
  await page.click('[data-tresor-mail="a1b2c3"] [data-tresor-mail-info]');
  ok('… ein Tipp auf ⓘ zeigt ihn', await page.evaluate(() => document.querySelector('[data-tresor-mail="a1b2c3"] [data-tresor-mail-nur-auszug]').checkVisibility()));
  ok('bei 360 px läuft der geöffnete Kasten nicht über den Rand', await page.evaluate(() => document.documentElement.scrollWidth <= 361 && [...document.querySelectorAll('[data-tresor-mail] *')].every((n) => n.getBoundingClientRect().right <= 361)));
  await page.click('[data-tresor-mail="a1b2c3"] [data-tresor-mail-zu]');
}

console.log('— 2. Als Beleg übernehmen, Vermerk „abgelegt“ —');
const belege = () => page.evaluate(async () => (await window.__probe.listBelege()).map((b) => ({ id: b.id, name: b.name, typ: b.typ || b.type, mailId: b.mail && b.mail.mailId })));
if (await mailAuf(PB_FPT)) {
  await page.waitForFunction((id) => document.querySelector(`[data-tresor-mail="${id}"]`)?.dataset.mailGanz === '1', PB_FPT, { timeout: 6000 }).catch(() => {});
  const knopf = await page.$(`[data-tresor-mail="${PB_FPT}"] [data-tresor-uebernehmen="${PB_FPT}"]`);
  ok('in der geöffneten Mail steht „Als Beleg übernehmen“', !!knopf && /Als Beleg übernehmen/.test(await knopf.textContent()));
  if (knopf) {
    await knopf.click();
    await page.waitForFunction(() => window.__log.some((x) => x[0] === 'markieren'), null, { timeout: 15000 }).catch(() => {});
    const b1 = await belege();
    const mailB = b1.find((b) => /\.eml$/.test(b.name || ''));
    ok('Mail wird Beleg, der PDF-Anhang ein eigener Beleg mit Verweis auf die Mail', b1.length === 2 && !!mailB && b1.some((b) => b.name === 'Rechnung-Dezember.pdf' && b.mailId === mailB.id), JSON.stringify(b1));
    const mk = await page.evaluate(() => window.__log.filter((x) => x[0] === 'markieren').map((x) => x[1]));
    ok('Vermerk „abgelegt“ geht an die Brücke (Fach private-brain, diese Mail), erst nach dem Speichern', mk.length === 1 && mk[0].fach === 'private-brain' && mk[0].id === PB_FPT && mk[0].belegeVorher === 2, JSON.stringify(mk));
    await neu(); await fachAuf();
    ok('Zeile zeigt „✓ abgelegt“', await page.evaluate((id) => /abgelegt/.test(document.querySelector(`[data-tresor-fach="private-brain"] [data-tresor-eintrag="${id}"] [data-tresor-uebernommen]`)?.textContent || ''), PB_FPT));
    if (await mailAuf(PB_FPT)) {
      await page.waitForFunction((id) => document.querySelector(`[data-tresor-mail="${id}"]`)?.dataset.mailGanz === '1', PB_FPT, { timeout: 6000 }).catch(() => {});
      await page.click(`[data-tresor-mail="${PB_FPT}"] [data-tresor-uebernehmen="${PB_FPT}"]`);
      await page.waitForFunction(() => window.__log.filter((x) => x[0] === 'markieren').length === 2, null, { timeout: 15000 }).catch(() => {});
      ok('zweimal übernehmen legt nichts doppelt an', (await belege()).length === 2, JSON.stringify(await belege()));
    }
    await neu(); await fachAuf();
  }
}
ok('Zeile nur mit Kurzfassung (Private Brain heute) bietet kein „Als Beleg übernehmen“', await page.evaluate(() => !document.querySelector('[data-tresor-uebernehmen="a1b2c3"]')));

console.log('— 3. In Private Brain Pro an der richtigen Mail öffnen —');
{
  const aufrufe = () => page.evaluate(() => window.__log.filter((x) => x[0] === 'appOeffnen').map((x) => x[1]));
  await page.click('[data-tresor-fach="private-brain"] [data-tresor-eintrag="a1b2c3"] [data-tresor-app="private-brain"]');
  await page.waitForFunction(() => window.__log.some((x) => x[0] === 'appOeffnen'), null, { timeout: 6000 }).catch(() => {});
  let a = (await aufrufe()).pop() || {};
  let o = {}; try { o = JSON.parse(a.oeffnen || ''); } catch { /* unten rot */ }
  ok('Zeile (nur Kurzfassung): Start mit Auftrag fp_oeffnen {art: mail, datei: Name .eml}', a.app === 'private-brain' && o.art === 'mail' && o.datei === 'Muster Versand – Lieferung unterwegs.eml', JSON.stringify(a));
  ok('… Message-ID leer (unbekannt), dafür id und verweis', o.messageId === '' && o.id === 'a1b2c3' && o.verweis === 'Mail/Posteingang/a1b2c3', JSON.stringify(o));
  if (await mailAuf(PB_FPT)) {
    await page.waitForFunction((id) => document.querySelector(`[data-tresor-mail="${id}"]`)?.dataset.mailGanz === '1', PB_FPT, { timeout: 6000 }).catch(() => {});
    const vorher = (await aufrufe()).length;
    const k = await page.$(`[data-tresor-mail="${PB_FPT}"] [data-tresor-app="private-brain"]`);
    ok('geöffnete Mail (gemeinsames Format) hat „In Private Brain Pro öffnen“', !!k);
    if (k) {
      await k.click();
      await page.waitForFunction((n) => window.__log.filter((x) => x[0] === 'appOeffnen').length > n, vorher, { timeout: 6000 }).catch(() => {});
      a = (await aufrufe()).pop() || {}; o = {}; try { o = JSON.parse(a.oeffnen || ''); } catch { /* unten rot */ }
      ok('… Auftrag mit der Message-ID aus der Mail', o.art === 'mail' && o.messageId === '<probe-4711@muster-strom.invalid>' && o.datei === 'Muster Strom – Ihre Rechnung Dezember.eml', JSON.stringify(o));
    }
    await page.click(`[data-tresor-mail="${PB_FPT}"] [data-tresor-mail-zu]`);
  }
  await page.click('[data-tresor-fach="private-brain"] [data-tresor-eintrag="notiz1"] [data-tresor-app="private-brain"]');
  await page.waitForTimeout(300);
  a = (await aufrufe()).pop() || {};
  ok('keine Mail (Notiz): nur Start, kein Auftrag', a.app === 'private-brain' && !('oeffnen' in a), JSON.stringify(a));
  await page.evaluate(() => { window.__appFehlt = true; });
  await page.click('[data-tresor-fach="private-brain"] [data-tresor-eintrag="a1b2c3"] [data-tresor-app="private-brain"]');
  await page.waitForTimeout(300);
  ok('Private Brain Pro fehlt: klarer Satz statt Fehler', await page.evaluate(() => /nicht installiert/.test(document.body.textContent)));
  await page.evaluate(() => { window.__appFehlt = false; });
  await neu(); await fachAuf();
}

console.log('— 3. JVM: AppAufrufTest (Extra fp_oeffnen geprüft) —');
{
  const { execFileSync } = await import('node:child_process');
  const { readdirSync, mkdtempSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const kandidaten = (d) => { try { return readdirSync(d).map((f) => join(d, f)); } catch { return []; } };
  const jars = [...kandidaten('/opt/gradle-8.14.3/lib'), ...kandidaten('/opt/gradle/lib'), ...(process.env.JUNIT_JARS || '').split(':').filter(Boolean)];
  const junit = jars.find((p) => /junit-4[\d.]*\.jar$/.test(p)), ham = jars.find((p) => /hamcrest-core[\d.-]*\.jar$/.test(p));
  let javac = true; try { execFileSync('javac', ['-version'], { stdio: 'pipe' }); } catch { javac = false; }
  if (!junit || !ham || !javac) console.log('  (übersprungen: javac oder junit fehlt – in der CI über Gradle)');
  else {
    const aus = mkdtempSync(join(tmpdir(), 'blp-appaufruf-')), cp = junit + ':' + ham;
    const M = join(WURZEL, 'android/app/src/main/java/de/familyprojekt'), T = join(WURZEL, 'android/app/src/test/java/de/familyprojekt');
    const quellen = [...readdirSync(join(M, 'tresor')).filter((f) => f.endsWith('.java') && f !== 'SafAblage.java').map((f) => join(M, 'tresor', f)),
      join(M, 'bookledgerpro/AppAufruf.java'), join(T, 'bookledgerpro/AppAufrufTest.java')];
    let ausgabe = '', gut = true;
    try {
      execFileSync('javac', ['-nowarn', '-d', aus, '-cp', cp, ...quellen], { stdio: 'pipe' });
      ausgabe = execFileSync('java', ['-cp', aus + ':' + cp, 'org.junit.runner.JUnitCore', 'de.familyprojekt.bookledgerpro.AppAufrufTest'], { stdio: 'pipe' }).toString();
    } catch (e) { gut = false; ausgabe = String((e.stdout || '') + (e.stderr || '') || e.message); }
    const m = ausgabe.match(/OK \((\d+) tests?\)/);
    ok('JUnit grün (leer = nur Start, Mail-Auftrag unverändert, kaputt/zu groß abgewiesen)', gut && m && Number(m[1]) >= 4, gut ? (m ? m[1] + ' Tests' : ausgabe.slice(-300)) : ausgabe.slice(-400));
  }
  const { readFileSync } = await import('node:fs');
  const P = readFileSync(join(WURZEL, 'android/app/src/main/java/de/familyprojekt/bookledgerpro/BlpTresorPlugin.java'), 'utf8');
  ok('Hülle prüft den Auftrag und setzt ihn als String-Extra', /AppAufruf\.pruefen\(call\.getString\("oeffnen", ""\)\)/.test(P) && /start\.putExtra\(AppAufruf\.EXTRA, auftrag\)/.test(P));
}

console.log('— 4. Mail verschwindet, während die Liste offen ist —');
{
  await page.evaluate((id) => window.__fach.weg('private-brain', id), PB_FPT);
  await page.click(`[data-tresor-fach="private-brain"] [data-tresor-mail-oeffnen="${PB_FPT}"]`);
  await page.waitForFunction((id) => !document.querySelector(`[data-tresor-eintrag="${id}"]`), PB_FPT, { timeout: 6000 }).catch(() => {});
  ok('Tipp auf eine inzwischen gelöschte Mail: ruhiger Satz, Zeile verschwindet, kein Rest', await page.evaluate((id) => /nicht mehr im Tresorordner/.test(document.body.textContent)
    && !document.querySelector(`[data-tresor-eintrag="${id}"]`) && !document.querySelector('[data-tresor-mail]'), PB_FPT));
}

console.log('— Allgemein —');
await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
if (await mailAuf('a1b2c3')) {
ok('bei 360 px und 200 % Schrift: offene Mail und Knöpfe bleiben im Fenster', await page.evaluate(() => document.documentElement.scrollWidth <= 361
  && [...document.querySelectorAll('[data-tresor-mail] *')].every((n) => n.getBoundingClientRect().right <= 361)), String(await page.evaluate(() => document.documentElement.scrollWidth)));
await page.click('[data-tresor-mail="a1b2c3"] [data-tresor-mail-zu]');
}
await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
ok('keine Skriptfehler', fehler.length === 0, fehler.join(' | '));
ok('nichts läuft bei 360 px über den Rand', await page.evaluate(() => document.documentElement.scrollWidth <= 361), String(await page.evaluate(() => document.documentElement.scrollWidth)));
await schluss();
