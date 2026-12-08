// tests/smoke_steuer.mjs — „Steuer <Jahr>“ und die Annahme der Steuermappe (Klaus 2026-12-08, ROADMAP 7.4).
// Echter Browser, echter Tresor, echte Ansicht, echte Dateiwahl, Tresorordner-Brücke gestellt. Alle Daten ERFUNDEN.
// Rückgabe: 0 grün · 1 ROT · 2 nicht lauffähig. Gegenprobe: BH_WURZEL=<Kopie> node tests/smoke_steuer.mjs

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, extname, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const WURZEL = resolve(process.env.BH_WURZEL || join(dirname(fileURLToPath(import.meta.url)), '..'));
const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright-core'); } catch { try { pw = require('playwright'); } catch { console.log('nicht lauffähig: playwright(-core) fehlt'); process.exit(2); } }
const CHROMIUM = ['/opt/pw-browsers/chromium-1194/chrome-linux/chrome', process.env.CHROMIUM].find((p) => p && existsSync(p));

let gruen = 0, rot = 0;
const ok = (name, cond, info) => { if (cond) { gruen++; console.log('  ✓ ' + name); } else { rot++; console.log('  ✗ ROT: ' + name + (info ? '  — ' + info : '')); } };


const PROBE = `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="./assets/tokens.css"><link rel="stylesheet" href="./assets/app.css"></head>
<body><div id="app"><main id="content"></main></div>
<script type="module">
import { setupVault } from './src/core/vault.js';
import { hydrateSettings, updateSettings, getSettings, subscribe, getRoute } from './src/state.js';
import * as store from './src/domain/store.js';
import { saveBeleg } from './src/domain/documents.js';
import { proHash } from './src/domain/proUebergabe.js';
import { mountSteuer } from './src/ui/views/steuer.js';
import { mountDocuments } from './src/ui/views/documents.js';
import { listSteuermappen } from './src/domain/steuermappe-store.js';
import { schlankBeobachten } from './src/ui/schlank.js';
schlankBeobachten(document.body);
await setupVault('probe-passwort-123');
await hydrateSettings();
await updateSettings({ nutzungsmodus: new URL(location.href).searchParams.get('modus') || 'privat' });
// Ein Beleg, der über die Familienakte kam (dokumentId dok-1): die Steuer-Ansicht soll ihn verknüpfen.
const bytes = new TextEncoder().encode('%PDF-1.4\\n% erfunden\\n');
const f = new File([bytes], 'fachbuch.pdf', { type: 'application/pdf' });
const sha = await proHash(bytes);
const beleg = await saveBeleg(f, { uebergabe: { vertrag: 'familienakte-uebergabe/1', id: 'ueb-1', quelle: 'familienakte', ziel: 'bookledgerpro', dokumentId: 'dok-1', name: 'fachbuch.pdf', mime: 'application/pdf', groesse: f.size, sha256: sha } });
window.__p = { getSettings, store, listSteuermappen, belegId: beleg.id, sha, mountDocuments, getRoute };
const host = document.getElementById('content');
await mountSteuer(host);
window.__bereit = true;
</script></body></html>`;

const TYP = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.wasm': 'application/wasm' };
const server = createServer(async (req, res) => {
  const pfad = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (pfad === '/__probe.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(PROBE); }
  if (pfad === '/__leer.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end('<!doctype html><meta charset="utf-8"><body></body>'); }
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

const MAPPE = (extra = []) => JSON.stringify({ art: 'steuermappe', fassung: 1, quelle: 'familienakte', jahr: 2025, erstellt: '2026-01-10T08:00:00Z',
  personen: [{ id: 'p1', rolle: 'steuerpflichtig' }, { id: 'p2', rolle: 'kind', name: 'Kind 1' }],
  posten: [
    { id: 'a1', datum: '2025-03-14', cent: 4290, richtung: 'aus', steuerart: 'werbungskosten', anlage: 'N', unterart: 'arbeitsmittel', person: 'p1', absender: 'Buchhandlung Beispiel', text: 'Fachbuch Projektmanagement mit einem sehr langen Titel, der nie über den Rand laufen darf', beleg: { dokumentId: 'dok-1', name: 'fachbuch.pdf' } },
    { id: 'a2', datum: '2025-09-02', cent: 26900, richtung: 'aus', steuerart: 'werbungskosten', unterart: 'homeoffice', person: 'p1', text: 'Bürostuhl Homeoffice' },
    { id: 'h1', datum: '2025-06-18', cent: 18000, richtung: 'aus', steuerart: 'haushaltsnah', text: 'Heizungswartung Lohnanteil' },
    { id: 'g1', datum: '2025-07-21', cent: 34900, richtung: 'aus', steuerart: 'gesundheit', person: 'p2', text: 'Brille' },
    { id: 'l1', datum: '2025-02-28', cent: 0, richtung: 'ein', steuerart: 'lohn', elster: true, text: 'Lohnsteuerbescheinigung 2025' },
    ...extra ] });

const fehler = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 900 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => fehler.push(String(e.message || e)));
  await page.goto(`${BASIS}/__probe.html`);
  await page.waitForFunction(() => window.__bereit === true);
  const datei = async (name, buffer) => {
    const wahl = page.waitForEvent('filechooser');
    await page.click('[data-steuer-einlesen]');
    await (await wahl).setFiles({ name, mimeType: 'application/json', buffer });
  };

  console.log('— A. Leer, dann einlesen —');
  ok('ohne Mappe: Hinweis „Noch keine Steuermappe“ und Knopf', !!(await page.$('[data-steuer-leer]')) && !!(await page.$('[data-steuer-einlesen]')));
  await datei('steuermappe-2025.json', Buffer.from(MAPPE()));
  await page.waitForSelector('[data-steuer="2025"]');
  ok('Titel „Steuer 2025“', (await page.textContent('[data-steuer] h1')).trim() === 'Steuer 2025');
  ok('Meldung: 5 neu', /5 neu, 0 geändert, 0 unverändert/.test(await page.textContent('[data-steuer-meldung]')));
  const kats = await page.$$eval('[data-steuer-kat]', (b) => b.map((x) => x.getAttribute('data-steuer-kat')));
  ok('Kategorien in Mappen-Reihenfolge, nur belegte', kats.join() === 'lohn,arbeit,haus,gesundheit', kats.join());
  ok('Alltagswort groß, Fachbegriff klein', /Arbeit & Pendeln/.test(await page.textContent('[data-steuer-kat="arbeit"] b')) && /Werbungskosten · Anlage N/.test(await page.textContent('[data-steuer-kat="arbeit"] small')));
  ok('Summe Arbeit & Pendeln 311,90 €', /311,90/.test(await page.textContent('[data-steuer-summe="arbeit"]')));
  ok('keine Soll/Haben-Sprache', !/\b(Soll|Haben|Konto|buchen|Buchung)\b/.test(await page.textContent('[data-steuer]')));
  ok('kein Hinweis „Steuerberatung“ auf der Seite', !/Steuerberatung/i.test(await page.textContent('[data-steuer]')));

  console.log('— B. Belege aufklappen, Beleg öffnen —');
  await page.click('[data-steuer-kat="arbeit"]');
  await page.waitForSelector('[data-steuer-liste="arbeit"]');
  ok('zwei Posten unter Arbeit & Pendeln', (await page.$$('[data-steuer-liste="arbeit"] [data-steuer-posten]')).length === 2);
  const verk = await page.getAttribute('[data-steuer-posten="a1"]', 'data-steuer-beleg');
  ok('Posten a1 mit Beleg verknüpft (dokumentId)', verk === await page.evaluate(() => window.__p.belegId), verk);
  ok('Person „Ich“ als Marke', /Ich/.test(await page.textContent('[data-steuer-posten="a1"] .steuer-p')));
  const rand = await page.$eval('[data-steuer-posten="a1"] .steuer-t', (s) => ({ sw: s.scrollWidth, cw: s.clientWidth, h: s.getBoundingClientRect().height, zeile: s.closest('.steuer-zeile').getBoundingClientRect().height }));
  const stil = await page.$eval('[data-steuer-posten="a1"] .steuer-t', (s) => getComputedStyle(s).textOverflow + '/' + getComputedStyle(s).whiteSpace);
  ok('Text einzeilig mit Auslassung (nichts über den Rand)', stil === 'ellipsis/nowrap' && rand.zeile < 40, stil + ' ' + JSON.stringify(rand));
  await page.click('[data-steuer-posten="a1"]');
  ok('Tipp öffnet die Beleg-Vorschau', !!(await page.waitForSelector('[data-beleg-vorschau]').catch(() => null)));
  await page.click('[data-vorschau-x]');
  await page.click('[data-steuer-kat="lohn"]');
  ok('„kommt über ELSTER“ statt 0,00 €', /über ELSTER/.test(await page.textContent('[data-steuer-posten="l1"]')));

  console.log('— C. Ausfüllhilfe Anlage N —');
  const felder = await page.$$eval('[data-steuer-hilfe="N"] [data-steuer-feld]', (z) => z.map((x) => x.getAttribute('data-steuer-feld') + '=' + x.querySelector('.steuer-b').textContent));
  ok('Felder Arbeitsmittel 42,90 · Homeoffice 269,00', felder.length === 2 && /arbeitsmittel=42,90/.test(felder.join()) && /homeoffice=269,00/.test(felder.join()), felder.join(' | '));
  ok('Zusammen 311,90 €, Pauschbetrag 2025 1.230,00 €', /311,90/.test(await page.textContent('[data-steuer-wk-summe]')) && /1\.230,00/.test(await page.textContent('[data-steuer-pausch]')));
  const erkl = await page.evaluate(() => { const p = [...document.querySelectorAll('[data-steuer] p')].filter((x) => /Zeilennummern|Tipp auf eine Kategorie/.test(x.textContent)); return { n: p.length, sichtbar: p.filter((x) => x.offsetParent !== null).length, knopf: document.querySelectorAll('[data-steuer] .card-title .erklaer-knopf').length }; });
  ok('Erklärsätze nur hinter ⓘ (zu), ein ⓘ je Kasten', erkl.n === 2 && erkl.sichtbar === 0 && erkl.knopf === 2, JSON.stringify(erkl));

  console.log('— D. Zweimal einlesen, Korrektur —');
  await datei('steuermappe-2025.json', Buffer.from(MAPPE()));
  await page.waitForFunction(() => /0 neu, 0 geändert, 5 unverändert/.test(document.querySelector('[data-steuer-meldung]')?.textContent || ''));
  ok('zweimal einlesen ändert nichts', true);
  await datei('steuermappe-2025.json', Buffer.from(MAPPE([{ id: 'h2', datum: '2025-06-18', cent: 17000, richtung: 'aus', steuerart: 'haushaltsnah', text: 'Heizungswartung korrigiert', ersetzt: 'h1' }])));
  await page.waitForFunction(() => /1 neu/.test(document.querySelector('[data-steuer-meldung]')?.textContent || ''));
  ok('Korrektur (ersetzt): Haus & Handwerker 170,00 €, ein Posten', /170,00/.test(await page.textContent('[data-steuer-summe="haus"]')) && /1 Belege/.test(await page.textContent('[data-steuer-kat="haus"]')));
  ok('ein Jahresdatensatz', await page.evaluate(async () => (await window.__p.listSteuermappen()).length === 1));
  ok('Jahr in den Einstellungen gemerkt', await page.evaluate(() => (window.__p.getSettings().steuerJahre || []).join() === '2025'));
  ok('nichts gebucht', await page.evaluate(async () => (await window.__p.store.listBuchungen()).length === 0));

  console.log('— E. Falsche Datei —');
  await datei('portemonnaie-2026-11.json', Buffer.from(JSON.stringify({ art: 'portemonnaie-monat', fassung: 1, monat: '2026-11', faecher: [] })));
  await page.waitForFunction(() => /keine Steuermappe/.test(document.querySelector('[data-steuer-meldung]')?.textContent || ''));
  ok('Portemonnaie-Datei hier abgewiesen', true);

  console.log('— F. Datei-Import der Belegseite erkennt die Mappe —');
  await page.evaluate(() => window.__p.mountDocuments(document.getElementById('content')));
  const wahl = page.waitForEvent('filechooser');
  if (!(await page.$('[data-werkzeug-fenster="bank"]'))) await page.click('[data-werkzeug="bank"]');
  else await page.click('[data-werkzeug-fenster="bank"] [data-werkzeug-datei]');
  await (await wahl).setFiles({ name: 'steuermappe-2024.json', mimeType: 'application/json', buffer: Buffer.from(MAPPE().replace(/2025/g, '2024')) });
  await page.waitForSelector('[data-steuermappe-erkannt="2024"]');
  ok('Belegseite: Steuermappe 2024 erkannt, kein Entwurf', /Steuermappe 2024 \(Familienakte\) eingelesen/.test(await page.textContent('[data-steuermappe-erkannt]')) && await page.evaluate(async () => (await window.__p.store.listBuchungen()).length === 0));
  ok('zwei Jahre gemerkt', await page.evaluate(() => (window.__p.getSettings().steuerJahre || []).join() === '2025,2024'));

  console.log('— H. Pro-Tresor: Eingang mit bezug steuermappe-2023 (Brücke gestellt) —');
  const h = await page.evaluate(async (mappe) => {
    const bytes = new TextEncoder().encode(mappe);
    const f = new File([bytes], 'steuermappe-2023.json', { type: 'application/json' });
    const sha = await (await import('./src/domain/proUebergabe.js')).proHash(bytes);
    const vertrag = { vertrag: 'familienakte-uebergabe/1', id: 'ueb-sm-2023', quelle: 'familienakte', ziel: 'bookledgerpro', dokumentId: 'mappe-2023', name: f.name, mime: f.type, groesse: f.size, sha256: sha, bezug: 'steuermappe-2023' };
    const log = [];
    const eintrag = { id: 'e1', name: f.name, art: f.type, datum: Date.now(), groesse: f.size, auszug: JSON.stringify(vertrag), verweis: 'e1.fpt', schreiber: 'familienakte', verschluesselung: 'fpt1', sha256: sha };
    window.BLPNative = { tresor: {
      zustand: async () => ({ offen: true, kennung: 'k-probe', uebergaben: true }),
      verzeichnis: async () => ({ eintraege: [eintrag], marken: [] }),
      lesen: async () => f,
      uebergabeBeschreibung: async () => vertrag,
      uebergabeQuittieren: async (k, id, s) => { log.push(['quittiert', id, s === sha]); return { stand: 'im-eingang' }; },
      markieren: async () => { log.push(['markiert']); },
    } };
    const T = await import('./src/ui/views/tresorordner.js');
    const n = await T.eingangUebernehmen();
    const m = await (await import('./src/domain/steuermappe-store.js')).getSteuermappe(2023);
    const belege = await (await import('./src/domain/documents.js')).listBelege();
    // Falscher Bezug: Jahr der Datei passt nicht → abgewiesen, nicht quittiert
    vertrag.bezug = 'steuermappe-2022'; eintrag.auszug = JSON.stringify(vertrag);
    let fehler2 = '';
    try { await T.eingangUebernehmen(); } catch (e) { fehler2 = String(e.message || e); }
    delete window.BLPNative;
    return { n, posten: m ? m.posten.length : 0, log, belegAusMappe: belege.some((b) => /steuermappe/.test(b.name || '')), fehler2 };
  }, MAPPE().replace(/2025/g, '2023'));
  ok('Eingang übernommen: Jahresdatensatz 2023 mit 5 Posten', h.n === 1 && h.posten === 5, JSON.stringify(h));
  ok('quittiert mit passender Prüfsumme', h.log.length === 1 && h.log[0][0] === 'quittiert' && h.log[0][2] === true, JSON.stringify(h.log));
  ok('die Mappe wird kein Beleg', !h.belegAusMappe);
  ok('Jahr passt nicht zum Bezug → abgewiesen, nicht quittiert', /Jahr in der Datei passt nicht/.test(h.fehler2) && h.log.length === 1, h.fehler2);

  console.log('— I. Automatisch abholen und Herkunft „Private Akte“ (Klaus 08.12.) —');
  const ia = await page.evaluate(async (mappe) => {
    const { proHash } = await import('./src/domain/proUebergabe.js');
    const bytes = new TextEncoder().encode(mappe);
    const f = new File([bytes], 'steuermappe-2021.json', { type: 'application/json' });
    const sha = await proHash(bytes);
    const vertrag = { vertrag: 'familienakte-uebergabe/1', id: 'ueb-sm-2021', quelle: 'familienakte', ziel: 'bookledgerpro', dokumentId: 'mappe-2021', name: f.name, mime: f.type, groesse: f.size, sha256: sha, bezug: 'steuermappe-2021' };
    const pdf = { id: 'p1', name: 'Rechnung.pdf', art: 'application/pdf', datum: Date.now() + 5, groesse: 10, auszug: '', verweis: 'p1.fpt', schreiber: 'workflow-pdf-pro', verschluesselung: 'fpt1', sha256: 'a'.repeat(64) };
    const ein = { id: 'e2', name: f.name, art: f.type, datum: Date.now(), groesse: f.size, auszug: JSON.stringify(vertrag), verweis: 'e2.fpt', schreiber: 'familienakte', verschluesselung: 'fpt1', sha256: sha };
    const gelesen = [];
    window.BLPNative = { tresor: {
      zustand: async () => ({ offen: true, kennung: 'k-probe', uebergaben: true }),
      verzeichnis: async () => ({ eintraege: [pdf, ein], marken: [] }),
      lesen: async (fach, id) => { gelesen.push(id); return f; },
      uebergabeBeschreibung: async () => vertrag,
      uebergabeQuittieren: async () => ({ stand: 'im-eingang' }),
      markieren: async () => {},
    } };
    const host = document.getElementById('content');
    await (await import('./src/ui/views/steuer.js')).mountSteuer(host);
    const m = await (await import('./src/domain/steuermappe-store.js')).getSteuermappe(2021);
    delete window.BLPNative;
    return { gelesen, posten: m ? m.posten.length : 0, jahre: (window.__p.getSettings().steuerJahre || []).join() };
  }, MAPPE().replace(/2025/g, '2021'));
  ok('beim Öffnen von „Steuer“: nur die Steuermappe abgeholt (kein PDF), Jahresdatensatz 2021', ia.gelesen.join() === 'e2' && ia.posten === 5 && /2021/.test(ia.jahre), JSON.stringify(ia));
  await datei('steuermappe-2020.json', Buffer.from(MAPPE().replace(/2025/g, '2020').replace('"quelle":"familienakte"', '"quelle":"private-akte"')));
  await page.waitForSelector('[data-steuer="2020"]');
  ok('Herkunft „Private Akte“ in der Meldung und im Kasten-Titel', /Steuermappe 2020 \(Private Akte\)/.test(await page.textContent('[data-steuer-meldung]'))
    && /Kategorien · Private Akte/.test(await page.textContent('[data-steuer-herkunft]')));

  await datei('steuermappe-2020.json', Buffer.from(JSON.stringify({ art: 'steuermappe', fassung: 1, quelle: 'familienakte', jahr: 2020, erstellt: '2026-01-01T00:00:00Z',
    personen: [{ id: 'p1', rolle: 'steuerpflichtig' }], posten: [{ id: 'fa-9', datum: '2020-05-05', cent: 7700, richtung: 'aus', steuerart: 'werbungskosten', unterart: 'fortbildung', text: 'Kurs' }] })));
  await page.waitForFunction(() => /1 neu/.test(document.querySelector('[data-steuer-meldung]')?.textContent || '') && /Familienakte/.test(document.querySelector('[data-steuer-herkunft]')?.textContent || ''));
  // Die Ansicht zeichnet nach dem Einlesen neu; die Kategorie erst danach öffnen (und nur, wenn sie noch zu ist).
  for (let i = 0; i < 3 && !(await page.$('[data-steuer-liste="arbeit"]')); i++) { await page.click('[data-steuer-kat="arbeit"]').catch(() => {}); await page.waitForTimeout(300); }
  await page.waitForSelector('[data-steuer-liste="arbeit"]');
  ok('beide Akten im selben Jahr: eine Ansicht, Titel nennt beide, Posten mit Herkunft', /Kategorien · Private Akte \+ Familienakte/.test(await page.textContent('[data-steuer-herkunft]'))
    && (await page.getAttribute('[data-steuer-posten="fa-9"] [data-steuer-posten-herkunft]', 'data-steuer-posten-herkunft')) === 'familienakte'
    && (await page.$$('[data-steuer-liste="arbeit"] [data-steuer-posten-herkunft="private-akte"]')).length === 2);

  console.log('— G. Schmal (360 px), 200 % Schrift —');
  await page.setViewportSize({ width: 360, height: 800 });
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  await page.evaluate(async () => { const { mountSteuer } = await import('./src/ui/views/steuer.js'); await mountSteuer(document.getElementById('content')); });
  await page.waitForSelector('[data-steuer-kat="arbeit"]');
  await page.click('[data-steuer-kat="arbeit"]');
  await page.waitForSelector('[data-steuer-liste="arbeit"]');
  const quer = await page.evaluate(() => {
    const aus = [];
    for (const n of document.querySelectorAll('[data-steuer] *')) { const r = n.getBoundingClientRect(); if (r.width && r.right > innerWidth + 1) aus.push(n.className || n.tagName); }
    return { aus: [...new Set(aus)].slice(0, 5), sw: document.documentElement.scrollWidth, iw: innerWidth };
  });
  ok('360 px / 200 %: nichts ragt über den Rand', !quer.aus.length && quer.sw <= quer.iw, JSON.stringify(quer));
  ok('Jahreswahl bei zwei Mappen', !!(await page.$('[data-steuer-jahr]')));
  ok('keine Fehler auf der Seite', !fehler.length, fehler.join(' | '));
} catch (e) { ok('Probe lief durch', false, String(e.message || e)); }
finally { await browser.close(); server.close(); }
console.log(`\n— ${gruen} grün, ${rot} ROT —`);
process.exit(rot ? 1 : 0);
