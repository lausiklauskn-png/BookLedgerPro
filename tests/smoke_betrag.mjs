// tests/smoke_betrag.mjs — falsch gelesene Beträge (28.12.2026): die Karte „Beträge bitte prüfen“, Hinweise an Positionen, Vorschlag und Verbindlichkeit.
// Echter Tresor, echte Belegseite, erfundene Belege; gespeichert wird so, wie es 0.1.36 getan hat (Positionen ohne Leser-Fassung, falscher Betrag gebucht).
// Aufruf: node tests/smoke_betrag.mjs   (Chromium + playwright-core; fehlt eines → „nicht lauffähig“, Rückgabe 2) · BLP_WURZEL=<Ordner> · FOTOS=<Ordner>
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, extname, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HIER = dirname(fileURLToPath(import.meta.url)), WURZEL = resolve(process.env.BLP_WURZEL || resolve(HIER, '..')), require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright-core'); } catch { try { pw = require('playwright'); } catch { console.log('nicht lauffähig: playwright(-core) fehlt'); process.exit(2); } }
const PDFLib = require('./vendor/pdf-lib.min.js');
const CHROMIUM = [process.env.CHROMIUM, '/opt/pw-browsers/chromium'].find((p) => p && existsSync(p));
let gruen = 0, rot = 0;
const ok = (name, cond, info) => { if (cond) { gruen++; console.log('  ✓ ' + name); } else { rot++; console.log('  ✗ ROT: ' + name + (info !== undefined ? '  — ' + String(info).slice(0, 400) : '')); } };
async function pdf(zeilen) {
  const d = await PDFLib.PDFDocument.create(), p = d.addPage([595, 842]), f = await d.embedFont(PDFLib.StandardFonts.Helvetica);
  zeilen.forEach((z, i) => p.drawText(z, { x: 60, y: 760 - i * 22, size: 13, font: f }));
  return Buffer.from(await d.save()).toString('base64');
}
const PROBE = `<!doctype html><html lang="de" data-theme="light" data-farbe="blau"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="./assets/tokens.css"><link rel="stylesheet" href="./assets/app.css"></head>
<body><div id="app"></div><script type="module">
import { setupVault } from './src/core/vault.js';
import { hydrateSettings, updateSettings } from './src/state.js';
import { mountDocuments } from './src/ui/views/documents.js';
import * as D from './src/domain/documents.js';
import * as S from './src/domain/store.js';
import * as P from './src/domain/payables-store.js';
import * as B from './src/core/db.js';
await setupVault('probe-passwort-123');
await hydrateSettings();
await updateSettings({ nutzungsmodus: 'selbststaendig', einrichtungFertig: true });
await S.ensureAccountsSeeded();
window.__probe = { D, S, P, B, updateSettings, neu: () => mountDocuments(document.getElementById('app')) };
window.__probeBereit = true;
</script></body></html>`;
const TYP = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.wasm': 'application/wasm' };
const server = createServer(async (req, res) => {
  const pfad = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (pfad === '/__probe.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(PROBE); }
  const datei = join(WURZEL, pfad);
  if (!datei.startsWith(WURZEL)) { res.writeHead(403); return res.end(); }
  try { const b = await readFile(datei); res.writeHead(200, { 'content-type': TYP[extname(datei)] || 'application/octet-stream' }); res.end(b); } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
let browser;
try { browser = await pw.chromium.launch({ ...(CHROMIUM ? { executablePath: CHROMIUM } : {}), args: ['--no-sandbox'] }); }
catch (e) { console.log('nicht lauffähig: Chromium startet nicht — ' + e.message); server.close(); process.exit(2); }
const fehler = [];
// Wartet, bis die Prüfung stimmt (waitForFunction wartet nicht auf ein Versprechen)
const bis = async (pruefe, ms = 5000) => { for (const ende = Date.now() + ms; Date.now() < ende; await new Promise((r) => setTimeout(r, 50))) if (await pruefe()) return true; return false; };
try {
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 900 } }), page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => fehler.push(e.message)); page.on('dialog', (d) => d.accept());
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  await page.goto(`http://127.0.0.1:${server.address().port}/__probe.html`);
  await page.waitForFunction(() => window.__probeBereit === true, null, { timeout: 30000 });

  // ---- Bestand wie nach 0.1.36 ----
  const ids = await page.evaluate(async () => {
    const { D, S, P } = window.__probe, aus = {};
    const beleg = async (name, text, positionen, brutto, fest) => {
      const b = await D.saveBeleg(new File([name], name, { type: 'image/png' }), { typ: 'image/png' });
      await D.setBelegText(b.id, text);
      if (positionen) await D.setBelegPositionen(b.id, positionen);
      let bu = null;
      if (brutto) {
        bu = await S.saveEntwurf({ datum: '2026-03-02', beschreibung: name, belegRef: b.id, zeilen: [{ konto: '4980', seite: 'S', betrag: brutto }, { konto: '1200', seite: 'H', betrag: brutto }] });
        await D.linkBeleg(b.id, bu.id);
        if (fest) await S.festschreiben(bu.id);
      }
      return { b: b.id, bu: bu && bu.id };
    };
    const alt = (betrag, summe) => ({ positionen: [{ zeile: 1, beschreibung: 'Laptop 1', menge: 1, einzelpreisCent: null, betragCent: betrag, ustSatz: null, kz: '' }], summeCent: betrag, erkannteSummeCent: summe, nettoCent: null, stimmt: true });
    aus.liste = await beleg('Liste.png', 'Muster GmbH\nLaptop 1409,46\nGesamt 1409,46', alt(40946, 40946));
    aus.entwurf = await beleg('Entwurf.png', 'Muster GmbH\nDatum 02.03.2026\nGesamtbetrag 1 409,46 EUR', null, 40946);
    aus.fest = await beleg('Fest.png', 'Muster GmbH\nDatum 02.03.2026\nGesamtbetrag 1. 409,46 EUR', null, 40946, true);
    aus.gut = await beleg('Gut.png', 'Muster GmbH\nMaus 20,00\nGesamt 20,00', alt(2000, 2000), 2000);
    aus.richtig = await beleg('Richtig.png', 'Muster GmbH\nGesamt 1.409,46', null, 140946);
    aus.schuld = await beleg('Schuld.png', 'Muster GmbH\nRechnungsnummer: RE-2026-77\nDatum 02.03.2026\nGesamtbetrag 1 409,46 EUR');
    await P.saveEingangsrechnung({ kreditor: 'Muster GmbH', rechnungsnr: 'RE-2026-77', datum: '2026-03-02', bruttoCent: 40946, positionen: [{ nettoCent: 40946, ustSatz: 0, aufwandKonto: '4980' }] });
    window.__vorher = JSON.stringify([await S.listBuchungen(), await P.listEingangsrechnungen()]);
    return aus;
  });
  const oeffnen = async () => { await page.evaluate(() => window.__probe.neu()); await page.waitForSelector('[data-betrag-durchsicht][data-fertig]', { state: 'attached' }); };
  const gleich = () => page.evaluate(async () => { const { S, P } = window.__probe; return JSON.stringify([await S.listBuchungen(), await P.listEingangsrechnungen()]) === window.__vorher; });
  const lage = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-betrag-befund]')].map((e) => [e.querySelector('strong').textContent, { arten: [...e.querySelectorAll('[data-betrag-art]')].map((x) => x.dataset.betragArt), text: e.textContent }])));
  await oeffnen();
  const a = await lage(), namen = Object.keys(a).sort().join(',');
  ok('genau die vier falsch gelesenen Belege stehen in der Karte', namen === 'Entwurf.png,Fest.png,Liste.png,Schuld.png', namen);
  ok('Entwurf, festgeschriebene Buchung, Verbindlichkeit und Positionen sind benannt', a['Entwurf.png']?.arten[0] === 'entwurf' && a['Fest.png']?.arten[0] === 'fest' && a['Schuld.png']?.arten[0] === 'verbindlichkeit' && a['Liste.png']?.arten[0] === 'positionen', JSON.stringify(a));
  ok('die Verbindlichkeit steht nur bei ihrem eigenen Beleg', ['Entwurf.png', 'Fest.png', 'Liste.png'].every((n) => !a[n]?.arten.includes('verbindlichkeit')), JSON.stringify(a));
  ok('alter und neuer Betrag stehen dabei', Object.values(a).every((x) => /409,46/.test(x.text) && /1\.409,46/.test(x.text)));
  const karte = await page.evaluate(() => document.querySelector('[data-betrag-karte]').textContent);
  ok('die Karte rät zum Vergleich mit dem Original; Storno steht nur als Weg da, falls die Buchung falsch ist', /mit dem Original vergleichen/.test(karte) && !/Storno/.test(a['Fest.png']?.text || '') && /Stimmt die Buchung, ist nichts zu tun/.test(karte) && /Storno/.test(karte));
  ok('Buchungen und Verbindlichkeiten sind unverändert', await gleich());
  const posVon = (id) => page.evaluate((i) => window.__probe.D.getBelegPositionen(i), id);
  ok('die gespeicherten Positionen sind unverändert, bis jemand tippt', (await posVon(ids.liste.b)).positionen[0].betragCent === 40946);
  if (process.env.FOTOS) await page.screenshot({ path: join(process.env.FOTOS, 'betrag-1000.png') });
  // 360 px, große Schrift
  await page.setViewportSize({ width: 360, height: 800 }); await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  const schmal = await page.evaluate(() => { const k = document.querySelector('[data-betrag-karte]'); return { karte: k.scrollWidth <= k.clientWidth + 1, knoepfe: [...k.querySelectorAll('button')].every((b) => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1 && b.scrollWidth <= b.clientWidth + 1; }) }; });
  ok('360 px und doppelte Schrift: nichts läuft aus der Karte', schmal.karte && schmal.knoepfe, JSON.stringify(schmal));
  if (process.env.FOTOS) await page.screenshot({ path: join(process.env.FOTOS, 'betrag-360.png') });
  await page.evaluate(() => { document.documentElement.style.fontSize = ''; }); await page.setViewportSize({ width: 1000, height: 900 });
  // Tipp
  await page.click(`[data-betrag-befund="${ids.liste.b}"] [data-betrag-uebernehmen]`);
  await bis(async () => (await posVon(ids.liste.b)).leser === 2);
  ok('„Neue Positionen übernehmen“ liest die Liste am Beleg neu', (await posVon(ids.liste.b)).positionen[0].betragCent === 140946);
  await oeffnen();
  await page.click(`[data-betrag-befund="${ids.fest.b}"] [data-betrag-gesehen]`);
  await page.waitForFunction((id) => !document.querySelector(`[data-betrag-befund="${id}"]`), ids.fest.b, { timeout: 5000 }).catch(() => {});
  await oeffnen();
  const b2 = Object.keys(await lage()).sort().join(',');
  ok('Übernommenes und Gesehenes kommt nicht wieder, der Rest bleibt', b2 === 'Entwurf.png,Schuld.png', b2);
  ok('auch danach: Buchungen und Verbindlichkeiten unverändert', await gleich());
  const merker = await page.evaluate(() => window.__probe.B.kvGet('betragDurchsicht-0.1.39'));
  ok('Durchgesehenes ist gemerkt und wird nicht noch einmal gelesen', [ids.gut.b, ids.richtig.b, ids.liste.b, ids.fest.b].every((x) => merker.includes(x)) && !merker.includes(ids.entwurf.b), JSON.stringify(merker));
  await page.evaluate(async (l) => { for (const i of l) await window.__probe.B.kvSet('betragDurchsicht-0.1.39', [...(await window.__probe.B.kvGet('betragDurchsicht-0.1.39')), i]); }, [ids.entwurf.b, ids.schuld.b]);
  await oeffnen();
  ok('alles durchgesehen: keine Karte', !(await page.$('[data-betrag-karte]')));

  // ---- Vorschlag: ein unsicherer Betrag legt nie von selbst einen Entwurf an ----
  await page.evaluate(() => window.__probe.updateSettings({ aiAutonomy: 'draft' }));
  const zahl = () => page.evaluate(async () => (await window.__probe.S.listBuchungen()).length), vorher = await zahl();
  const erfassen = async (text) => { await oeffnen(); if (!(await page.$('[data-werkzeug-fenster="text"]'))) await page.click('[data-werkzeug="text"]'); await page.fill('[data-werkzeug-fenster="text"] textarea', text); await page.click('[data-werkzeug-fenster="text"] .btn-primary'); await page.waitForSelector('[data-werkzeug-fenster="text"] .vorschlag, [data-werkzeug-fenster="text"] .form-error'); };
  await erfassen('Muster GmbH\nDatum 02.03.2026\nBüromaterial 2 409,46');
  const v = await page.evaluate(() => document.querySelector('.vorschlag')?.textContent || '');
  ok('zweideutiger Betrag: Hinweis mit beiden Lesarten', /Betrag bitte prüfen/.test(v) && /2\.409,46 oder 2 × 409,46/.test(v), v.slice(0, 300));
  ok('… und trotz „Entwurf von selbst“ noch keine Buchung', await zahl() === vorher && !!(await page.$('.vorschlag .btn-primary')));
  await page.click('.vorschlag .btn-primary');
  ok('… erst der Tipp legt ihn an', await bis(async () => await zahl() === vorher + 1));
  await erfassen('Muster GmbH\nDatum 02.03.2026\nGesamtbetrag 1409,46 EUR');
  await bis(async () => await zahl() === vorher + 2);
  ok('sicherer Betrag: Entwurf von selbst wie bisher, 1.409,46', await page.evaluate(async () => { const l = await window.__probe.S.listBuchungen(); return l.some((b) => b.zeilen.some((z) => z.konto === '1200' && z.betrag === 140946) && !b.belegRef); }) && await zahl() === vorher + 2, await zahl());
  await erfassen('Muster GmbH\nGesamtbetrag 140946 €');
  ok('Komma fehlt: kein Vorschlag, der Satz nennt den Grund', /ohne Komma, vielleicht 1\.409,46/.test(await page.evaluate(() => document.querySelector('[data-werkzeug-fenster="text"] .form-error')?.textContent || '')));

  // ---- PDF mit Textebene: Positionen mit Hinweis, Verbindlichkeit erst beim zweiten Tipp ----
  await page.evaluate(() => window.__probe.updateSettings({ aiAutonomy: 'suggest' }));
  const pid = await page.evaluate(async (b64) => {
    const { D } = window.__probe, { belegPositionen } = await import('./src/domain/belegPositionen.js');
    const b = await D.saveBeleg(new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], 'Zweifel.pdf', { type: 'application/pdf' }), { typ: 'application/pdf' });
    await D.setBelegPositionen(b.id, belegPositionen('Kabel 3 x 10,00 35,00\nRegal 2 409,46\nNetto 1.184,42\nMwSt 19 % 225,04\nGesamt 409,40'));
    return b.id;
  }, await pdf(['Muster GmbH', 'Rechnungsnummer: RE-2026-90', 'Datum 02.03.2026', 'Regal 2 409,46', 'Danke']));
  await oeffnen();
  await page.click('[data-positionen-zeigen]:near(:text("Zweifel.pdf"))').catch(async () => { await page.evaluate(() => [...document.querySelectorAll('tr')].find((x) => /Zweifel\.pdf/.test(x.textContent)).querySelector('[data-positionen-zeigen]').click()); });
  await page.waitForSelector('[data-positionen-tabelle]');
  const tab = await page.evaluate(() => ({ p: [...document.querySelectorAll('[data-position-hinweis]')].map((e) => e.textContent), g: [...document.querySelectorAll('[data-positionen-hinweis]')].map((e) => e.textContent) }));
  ok('Positionsliste zeigt, was nicht aufgeht', tab.p.some((x) => /3 × 10,00 ergibt 30,00/.test(x)) && tab.p.some((x) => /oder 2 × 409,46/.test(x)) && tab.g.some((x) => /ergeben 1\.409,46/.test(x)), JSON.stringify(tab));
  await page.evaluate(() => [...document.querySelectorAll('tr')].find((x) => /Zweifel\.pdf/.test(x.textContent) && x.querySelector('[data-texterkennung]')).querySelector('[data-texterkennung]').click());
  await page.waitForSelector('[data-ungeprueft-halt]'); await page.click('[data-ungeprueft-weiter]'); await page.waitForSelector('.vorschlag', { timeout: 30000 });
  const schulden = () => page.evaluate(async () => (await window.__probe.P.listEingangsrechnungen()).length), s0 = await schulden();
  const tippen = () => page.evaluate(() => [...document.querySelectorAll('.bank-row button')].find((b) => /Verbindlichkeit|erfassen/.test(b.textContent)).click());
  await tippen(); await page.waitForSelector('[data-betrag-unsicher]', { timeout: 5000 }).catch(() => {});
  ok('Verbindlichkeit: der erste Tipp zeigt den Zweifel und legt nichts an', await schulden() === s0 && /Mit 2\.409,46/.test(await page.evaluate(() => document.querySelector('[data-betrag-unsicher]')?.closest('.bank-row').textContent || '')));
  await tippen();
  ok('… der zweite legt sie an', await bis(async () => await schulden() === s0 + 1));
  ok('der Beleg selbst ist unverändert', await page.evaluate(async (id) => (await window.__probe.D.getBelegBytes(id)).length > 500, pid));
  await ctx.close();
  ok('keine Skriptfehler', fehler.length === 0, fehler.join(' | '));
} catch (e) { rot++; console.log('  ✗ ROT: Probe stolperte — ' + (e && e.message)); }
finally { await browser.close(); server.close(); }
console.log(`\n${gruen} grün · ${rot} ROT`);
process.exit(rot ? 1 : 0);
