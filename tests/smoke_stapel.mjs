// tests/smoke_stapel.mjs — „Stapel prüfen“ (09.12.2026) im echten Browser: echter Tresor, echter Stapel-Kern, echtes pdf.js/pdf-lib,
// echte Texterkennung über den gemeinsamen Lesekern (Seiten putzen, Tesseract). Erfundene Belege, nichts im Netz.
// Prüft: Trennblatt (sicher, weggelassen) · fremder QR (GiroCode, anderer Inhalt gleicher Größe) kein Trennblatt · 3 Belege ohne
// Trennblatt → Vorschlag · abgewählter Schnitt → weniger Teile · NICHTS ohne Bestätigung abgelegt · Ablegen + Fälligkeit →
// Verbindlichkeit · Korrektur eines unsicheren Worts landet im gespeicherten Text · lesbare Kopie (Name, Metadaten, durchsuchbar;
// Schalter aus = keine Datei) · Masse: 31 PDFs mit einem 120-Seiten-Stapel, Abbrechen bei Seite ≥ 37 und Fortsetzen an der Stelle ·
// Zurückholen. Rückgabe 0 grün · 1 ROT · 2 nicht lauffähig. Gegenprobe: tests/gegenprobe_stapel.mjs.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, extname, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const WURZEL = resolve(process.env.BLP_WURZEL || join(dirname(fileURLToPath(import.meta.url)), '..'));
const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright-core'); } catch { try { pw = require('playwright'); } catch { console.log('nicht lauffähig: playwright(-core) fehlt'); process.exit(2); } }
const CHROMIUM = [process.env.CHROMIUM, '/opt/pw-browsers/chromium', '/opt/pw-browsers/chromium-1194/chrome-linux/chrome'].find((p) => p && existsSync(p));
if (!CHROMIUM) { console.log('nicht lauffähig: Chromium fehlt'); process.exit(2); }
let gruen = 0, rot = 0;
const ok = (name, cond, info) => { if (cond) { gruen++; console.log('  ✓ ' + name); } else { rot++; console.log('  ✗ ROT: ' + name + (info ? '  — ' + String(info).slice(0, 300) : '')); } };

const PROBE = `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<link rel="stylesheet" href="./assets/tokens.css"><link rel="stylesheet" href="./assets/app.css">
<script src="./assets/lesekern/seite-putzen.js" defer></script><script src="./assets/lesekern/paddle-leser.js" defer></script><script src="./assets/lesekern-anschluss.js" defer></script>
</head><body><div id="app"></div><script type="module">
import { setupVault } from './src/core/vault.js';
import { hydrateSettings, updateSettings, navigate } from './src/state.js';
import { renderShell } from './src/ui/shell.js';
import { listBelege, getBelegText } from './src/domain/documents.js';
import { listEingangsrechnungen } from './src/domain/payables-store.js';
import { qrMatrix } from './src/core/qr.js';
await setupVault('probe-passwort-123');
await hydrateSettings();
await updateSettings({ nutzungsmodus: 'selbststaendig', einrichtungFertig: true });
renderShell(document.getElementById('app'), {});
window.__p = { navigate, listBelege, getBelegText, listEingangsrechnungen, qrMatrix, S: await import('./src/ui/stapelPruefen.js'), L: await import('./src/ui/stapelLesen.js'), K: await import('./src/domain/stapel.js') };
window.__bereit = true;
</script></body></html>`;
const TYP = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.pdf': 'application/pdf' };
const server = createServer(async (req, res) => {
  const pfad = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (pfad === '/__probe.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(PROBE); }
  const datei = join(WURZEL, pfad);
  if (!datei.startsWith(WURZEL)) { res.writeHead(403); return res.end(); }
  try { const b = await readFile(datei); res.writeHead(200, { 'content-type': TYP[extname(datei)] || 'application/octet-stream' }); res.end(b); } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
let browser;
try { browser = await pw.chromium.launch({ executablePath: CHROMIUM, args: ['--no-sandbox'] }); }
catch (e) { console.log('nicht lauffähig: Chromium startet nicht — ' + e.message); server.close(); process.exit(2); }
const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
const fehler = []; page.on('pageerror', (e) => fehler.push(e.message));
const fremd = []; page.on('request', (r) => { const u = r.url(); if (!u.startsWith('http://127.0.0.1') && !u.startsWith('blob:') && !u.startsWith('data:')) fremd.push(u); });
page.on('dialog', (d) => d.accept());
const warte = (fn, arg, ms = 30000) => page.waitForFunction(fn, arg, { timeout: ms }).catch(() => null);

// Hilfen im Browser: PDFs bauen (Textebene oder nur Bild), Trennblatt aus der echten Datei, fremder QR-Code
const HILFEN = async () => {
  if (!window.PDFLib) await new Promise((ok, nein) => { const s = document.createElement('script'); s.src = './assets/wfpdf/pdf-lib.min.js'; s.onload = ok; s.onerror = nein; document.head.appendChild(s); });
  const { PDFDocument, StandardFonts, rgb } = window.PDFLib;
  const BRIEFE = {
    a: ['Muster GmbH · Musterstr. 1 · 12345 Musterstadt', '', 'Herrn Max Probe', 'Probeweg 2', '54321 Beispielstadt', '', 'Rechnung Nr. RE-2026-17', 'Rechnungsdatum: 12.11.2026', '', 'Sehr geehrte Damen und Herren,', 'wir berechnen Ihnen unsere Leistung.', 'Gesamtbetrag 119,00 EUR', 'Zahlbar bis 26.11.2026 ohne Abzug.', '', 'Mit freundlichen Grüßen', 'Muster GmbH', 'Seite 1 von 1'],
    b1: ['Stadtwerke Beispiel · Werkstr. 9 · 22222 Werkstadt', '', 'Frau Erika Probe', 'Probeweg 2', '54321 Beispielstadt', '', 'Jahresabrechnung Strom', 'Datum: 03.11.2026', '', 'Guten Tag Frau Probe,', 'anbei Ihre Abrechnung.', 'Seite 1 von 2'],
    b2: ['Verbrauch 2.345 kWh', 'Nachzahlung 84,20 EUR', 'Der Betrag wird am 15.12.2026 abgebucht.', 'Freundliche Grüße', 'Ihre Stadtwerke', 'Seite 2 von 2'],
    c: ['Papierhaus Klein · Blattweg 3 · 33333 Papierstadt', '', 'Firma Probe', 'Probeweg 2', '54321 Beispielstadt', '', 'Rechnung Nr. PK-555', 'Datum: 20.11.2026', '', 'Sehr geehrte Damen und Herren,', 'Druckerpapier 5 Pakete', 'Summe 42,50 EUR', 'Zahlbar innerhalb von 14 Tagen netto.', 'Mit freundlichen Grüßen', 'Seite 1 von 1'],
  };
  async function seiteText(doc, zeilen, qr) {
    const s = doc.addPage([595.28, 841.89]), f = await doc.embedFont(StandardFonts.Helvetica);
    zeilen.forEach((z, i) => z && s.drawText(z, { x: 60, y: 780 - i * 26, size: 13, font: f, color: rgb(0, 0, 0) }));
    if (qr) { const n = qr.length; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr[r][c]) s.drawRectangle({ x: 420 + c * 4, y: 120 + (n - 1 - r) * 4, width: 4.05, height: 4.05, color: rgb(0, 0, 0) }); }
  }
  async function pdf(seiten) { const d = await PDFDocument.create(); for (const s of seiten) await seiteText(d, s.zeilen || [], s.qr); return d; }
  async function trennblattDazu(d) { const t = await PDFDocument.load(await (await fetch('./assets/trennblatt-bookledgerpro.pdf')).arrayBuffer()); const [p] = await d.copyPages(t, [0]); d.addPage(p); }
  async function bildSeite(d, zeilen) { // nur Bild (gescannt): Leinwand → PNG → Seite
    const c = document.createElement('canvas'); c.width = 1240; c.height = 1754; const x = c.getContext('2d');
    x.fillStyle = '#fbf8ef'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#111'; x.font = '34px sans-serif';
    zeilen.forEach((z, i) => z && x.fillText(z, 120, 160 + i * 56));
    const png = await d.embedPng(await new Promise((r) => c.toBlob(async (b) => r(new Uint8Array(await b.arrayBuffer())), 'image/png')));
    const s = d.addPage([595.28, 841.89]); s.drawImage(png, { x: 0, y: 0, width: 595.28, height: 841.89 });
  }
  const datei = async (d, name) => new File([await d.save()], name, { type: 'application/pdf', lastModified: Date.UTC(2026, 11, 9, 10, 30) });
  window.__h = { BRIEFE, pdf, trennblattDazu, bildSeite, datei, seiteText };
};

try {
  await page.goto(`http://127.0.0.1:${server.address().port}/__probe.html`);
  await page.waitForFunction(() => window.__bereit === true, null, { timeout: 30000 });
  await page.evaluate(HILFEN);
  ok('Lesekern angebunden (Seiten putzen vor Tesseract), Prüfkern ausgenommen', await page.evaluate(() => !!window.WFPSeitePutzen && !!window.WFPLesekern && window.WFPLesekern.vorgabe === 'schnell'));

  // Knopf in den Belegen
  await page.evaluate(() => window.__p.navigate('documents'));
  await warte(() => document.querySelector('[data-stapel-start]'));
  ok('Belege: Knopf „Stapel prüfen“ neben „Ordner“', await page.evaluate(() => { const b = document.querySelector('[data-stapel-start]'); return !!b && b.previousElementSibling?.hasAttribute('data-import-ordner'); }));

  // ---------- A: Trennblatt sicher, fremder QR nicht ----------
  const a = await page.evaluate(async () => {
    const { pdf, trennblattDazu, datei, BRIEFE, seiteText } = window.__h;
    const giro = window.__p.qrMatrix('BCD\n002\n1\nSCT\n\nMuster GmbH\nDE02120300000000202051\nEUR119.00\n\n\nRE-2026-17', { ecl: 'M' }).modules;
    const gleichGross = window.__p.qrMatrix('FA-TRENNBLATT-2', { ecl: 'Q' }).modules;
    const d = await pdf([{ zeilen: BRIEFE.a, qr: giro }]); await trennblattDazu(d);
    await seiteText(d, BRIEFE.b1, gleichGross); await seiteText(d, BRIEFE.b2);
    const f = await datei(d, 'mit-trennblatt.pdf');
    const an = await window.__p.L.stapelLesen(f);
    return { schnitte: an.schnitte, weg: an.weg, wegGrund: an.wegGrund, teile: an.teile, qr: an.seiten.map((s) => [s.trennblatt, s.qr]), mit: an.vorschlag.mitTrennblatt, giroGroesse: giro.length, gleich: gleichGross.length };
  });
  ok('Trennblatt am QR-Code erkannt (sicherer Schnitt, Blatt weggelassen)', a.mit && a.schnitte.length === 1 && a.schnitte[0].sicher && a.schnitte[0].vorSeite === 2 && a.weg.includes(1) && a.wegGrund[1] === 'Trennblatt', JSON.stringify(a));
  ok('fremder QR-Code (GiroCode auf der Rechnung) gefunden, aber KEIN Trennblatt', a.qr[0][0] === false && a.qr[0][1] > 0.3 && a.qr[0][1] < 0.85, JSON.stringify(a.qr));
  ok('QR gleicher Größe mit anderem Inhalt („FA-TRENNBLATT-2“) ist KEIN Trennblatt', a.gleich === 25 && a.qr[2][0] === false && a.qr[2][1] > 0.3 && a.qr[2][1] < 0.85, JSON.stringify(a.qr));
  ok('zwei Teile: Seite 1 · Seiten 3+4', JSON.stringify(a.teile) === '[[0],[2,3]]', JSON.stringify(a.teile));

  // ---------- B: 3 Belege ohne Trennblatt, ein Teil gescannt (nur Bild) ----------
  await page.evaluate(async () => {
    const { pdf, bildSeite, datei, BRIEFE } = window.__h;
    const d = await pdf([{ zeilen: BRIEFE.a }, { zeilen: BRIEFE.b1 }, { zeilen: BRIEFE.b2 }]); await bildSeite(d, BRIEFE.c);
    window.__unsicherUnter = 101; // Probe: jedes erkannte Wort gilt als unsicher (Korrektur prüfbar)
    window.__f3 = await datei(d, 'drei-belege.pdf');
    window.__vorher = (await window.__p.listBelege()).length;
    window.__p.S.stapelOeffnen();
    window.__p.S.stapelStarten([{ key: 'd|drei', name: 'drei-belege.pdf', file: window.__f3 }]);
  });
  await warte(() => document.querySelector('[data-stapel-pruefen="Trennen"]'), null, 120000);
  const b = await page.evaluate(() => ({ art: document.querySelector('[data-stapel-art]')?.dataset.stapelArt, belege: document.querySelector('[data-stapel-art]')?.dataset.stapelBelege, probe: window.__stapelProbe,
    gestrichelt: [...document.querySelectorAll('[data-schnitt-art="vorschlag"]')].map((x) => x.dataset.schnitt), ocrSeite: window.__stapelProbe?.seiten?.[3]?.ocr }));
  ok('ohne Trennblatt: 3 Belege als VORSCHLAG (gestrichelt vor Seite 2 und 4)', b.art === 'vorschlag' && b.belege === '3' && JSON.stringify(b.gestrichelt) === '["1","3"]', JSON.stringify(b).slice(0, 300));
  ok('gescannte Seite (nur Bild) über die Texterkennung gelesen, Seite geputzt', b.ocrSeite === true && await page.evaluate(() => window.WFPLesekern.stand.geputzt >= 1));
  ok('Hintergrund fertig ohne Extra-Tipp → Fenster springt zu „Trennen“', !!b.probe);
  ok('NICHTS abgelegt vor der Bestätigung', await page.evaluate(async () => (await window.__p.listBelege()).length === window.__vorher));

  // abgewählter Schnitt → weniger Teile
  await page.click('[data-schnitt="3"]');
  ok('Schnitt abgewählt → 2 Belege', await page.evaluate(() => document.querySelector('[data-stapel-art]').dataset.stapelBelege === '2'));
  await page.click('[data-schnitt="3"]');
  ok('Schnitt wieder gesetzt (Tipp in den Spalt) → 3 Belege', await page.evaluate(() => document.querySelector('[data-stapel-art]').dataset.stapelBelege === '3'));
  // unsicheres Wort korrigieren (Seite 4 ist gescannt; Grenze in der Probe angehoben → alle Wörter unsicher)
  const korr = await page.evaluate(async () => {
    const z = document.querySelector('[data-leser-unsicher-zahl]')?.dataset.leserUnsicherZahl;
    const knopf = [...document.querySelectorAll('[data-leser-unsicher^="3-"]')].find((x) => /Druckerpapier/.test(x.getAttribute('aria-label')));
    if (!knopf) return { z, fehlt: true, labels: [...document.querySelectorAll('[data-leser-unsicher^="3-"]')].slice(0, 12).map((x) => x.getAttribute('aria-label')) };
    knopf.click(); await new Promise((r) => setTimeout(r, 50));
    const feld = document.querySelector('[data-leser-wort]'); feld.value = 'Kopierpapier'; document.querySelector('[data-leser-wortfeld]').requestSubmit();
    await new Promise((r) => setTimeout(r, 50));
    return { z, nach: document.querySelector('[data-leser-unsicher-zahl]')?.dataset.leserUnsicherZahl };
  });
  ok('unsichere Wörter gelb markiert, Zähler sichtbar; Korrektur nimmt die Markierung weg', korr.z > 0 && !korr.fehlt && Number(korr.nach) === Number(korr.z) - 1, JSON.stringify(korr));
  // Suche im erkannten Text
  await page.fill('[data-leser-suche]', 'Stadtwerke');
  ok('Suche im erkannten Text: Treffer gelb, „1 von n“', await page.evaluate(() => Number(document.querySelector('[data-leser-treffer]').dataset.leserTreffer) >= 2 && /^1 von \d/.test(document.querySelector('[data-leser-treffer]').textContent) && !!document.querySelector('[data-leser-markierung="aktiv"]')));
  // weiter zum Einordnen
  await page.click('[data-stapel-schritt="trennen"] [data-stapel-weiter]');
  await warte(() => document.querySelector('[data-stapel-pruefen="Einordnen"]'));
  const e = await page.evaluate(() => [...document.querySelectorAll('[data-stapel-karte]')].map((k) => ({ name: k.querySelector('[data-feld="name"]').value, datum: k.querySelector('[data-feld="datum"]').value, betrag: k.querySelector('[data-feld="betrag"]').value, lief: k.querySelector('[data-feld="lieferant"]').value, art: k.querySelector('[data-feld="art"]').value, termine: [...k.querySelectorAll('[data-stapel-termin]')].map((t) => t.dataset.stapelTermin) })));
  ok('Vorschlag Beleg 1: Datum, Betrag, Lieferant, Art, Fälligkeit', e[0] && e[0].datum === '2026-11-12' && e[0].betrag === '119,00' && /Muster/.test(e[0].lief) && e[0].art === 'Rechnung' && e[0].termine.includes('2026-11-26'), JSON.stringify(e[0]));
  ok('Vorschlag Beleg 2 (2 Seiten): Abbuchung 15.12.2026 als Fälligkeit', e[1] && e[1].termine.includes('2026-12-15'), JSON.stringify(e[1]));
  ok('Vorschlag Beleg 3 (gescannt): 14 Tage ab 20.11.2026 → 04.12.2026', e[2] && e[2].termine.includes('2026-12-04') && e[2].datum === '2026-11-20', JSON.stringify(e[2]));
  ok('Ablegen gesperrt, solange nichts bestätigt ist', await page.evaluate(() => document.querySelector('[data-stapel-ablegen]').disabled));
  // lesbare Kopie: Ordner gestellt (Speicher im Browser), Schalter an
  await page.evaluate(() => {
    const dateien = window.__ordnerDateien = new Map();
    const h = { name: 'Archiv-Probe', kind: 'directory', queryPermission: async () => 'granted', requestPermission: async () => 'granted',
      entries: async function* () { for (const k of dateien.keys()) yield [k, {}]; },
      getFileHandle: async (n) => ({ createWritable: async () => { const teile = []; return { write: async (b) => teile.push(b), close: async () => dateien.set(n, new Blob(teile)) }; } }) };
    window.showDirectoryPicker = async () => h;
  });
  await page.click('[data-stapel-kopie]');
  await page.click('[data-stapel-kopie-ordner]');
  await warte(() => document.querySelector('[data-stapel-kopie-ordnername]')?.textContent.includes('Archiv-Probe'));
  await page.click('[data-beleg-stimmt="1"]'); await page.click('[data-beleg-stimmt="3"]');
  await page.click('[data-stapel-ablegen]');
  await warte(() => document.querySelector('[data-stapel-ergebnis]'), null, 60000);
  const r = await page.evaluate(async () => {
    const belege = await window.__p.listBelege(); const neu = belege.filter((x) => x.quelle === 'stapel');
    const texte = []; for (const x of neu) texte.push(await window.__p.getBelegText(x.id));
    const er = await window.__p.listEingangsrechnungen();
    return { n: neu.length, stapel: neu.map((x) => x.stapel), namen: neu.map((x) => x.name), texte, er: er.map((x) => ({ k: x.kreditor, f: x.faelligAm, b: x.bruttoCent })), erg: window.__stapelErgebnis, kopien: [...window.__ordnerDateien.keys()] };
  });
  ok('nur die 2 bestätigten Belege abgelegt (Beleg 2 nicht)', r.n === 2 && r.stapel.every((s) => s.name === 'drei-belege.pdf' && s.von === 3), JSON.stringify(r).slice(0, 400));
  ok('Korrektur landet im gespeicherten Text („Kopierpapier“ statt „Druckerpapier“)', r.texte.some((t) => /Kopierpapier/.test(t)) && !r.texte.some((t) => /Druckerpapier/.test(t)), JSON.stringify(r.texte).slice(0, 300));
  ok('Fälligkeiten als offene Verbindlichkeit (26.11. für Muster, 04.12. für Papierhaus)', r.er.some((x) => x.f === '2026-11-26' && x.b === 11900) && r.er.some((x) => x.f === '2026-12-04' && x.b === 4250), JSON.stringify(r.er));
  ok('lesbare Kopie: Name JJJJ-MM-TT_Absender_Titel.pdf im gewählten Ordner', r.kopien.length === 2 && r.kopien.includes('2026-11-12_Muster_Rechnung.pdf'), JSON.stringify(r.kopien));
  const kopie = await page.evaluate(async () => {
    const blob = window.__ordnerDateien.get('2026-11-20_Papierhaus-Klein_Rechnung.pdf') || [...window.__ordnerDateien.values()][1];
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const d = await window.PDFLib.PDFDocument.load(bytes, { updateMetadata: false });
    const lib = await window.__p.L.pdfjs(); const doc = await lib.getDocument({ data: bytes }).promise; const tc = await (await doc.getPage(1)).getTextContent();
    return { titel: d.getTitle(), autor: d.getAuthor(), producer: d.getProducer(), text: tc.items.map((i) => i.str).join(' ') };
  });
  ok('lesbare Kopie: Metadaten (Titel, Verfasser) und Textschicht durchsuchbar (gescannte Seite)', /Rechnung/.test(kopie.titel || '') && /Papierhaus/.test(kopie.autor || '') && /Kopierpapier/.test(kopie.text) && kopie.producer === 'BookLedgerPro', JSON.stringify(kopie).slice(0, 300));
  // Zurückholen → Belege wieder weg
  await page.click('[data-stapel-ergebnis-zurueck]');
  await warte(() => document.querySelector('[data-stapel-pruefen="Einordnen"]'));
  ok('Zurückholen: abgelegte Belege und Fälligkeiten wieder entfernt, Stapel neu prüfbar', await page.evaluate(async () => (await window.__p.listBelege()).filter((x) => x.quelle === 'stapel').length === 0 && (await window.__p.listEingangsrechnungen()).length === 0));
  // Schalter aus → keine Datei
  await page.evaluate(() => window.__ordnerDateien.clear());
  await page.click('[data-stapel-kopie]');
  await page.click('[data-beleg-stimmt="1"]');
  await page.click('[data-stapel-ablegen]');
  await warte(() => document.querySelector('[data-stapel-ergebnis]'), null, 60000);
  ok('Schalter „lesbare Kopie“ aus → keine Datei geschrieben, Beleg trotzdem abgelegt', await page.evaluate(async () => window.__ordnerDateien.size === 0 && (await window.__p.listBelege()).filter((x) => x.quelle === 'stapel').length === 1));
  await page.click('[data-stapel-fertig]');

  // ---------- C: Masse – 31 PDFs, darin ein Stapel mit 120 Seiten; Abbrechen ab Seite 37, Fortsetzen ----------
  const t0 = Date.now();
  await page.evaluate(async () => {
    const { pdf, datei, BRIEFE } = window.__h; const files = [];
    for (let i = 1; i <= 31; i++) {
      if (i === 4) { const seiten = []; for (let s = 0; s < 120; s++) seiten.push({ zeilen: [...(s % 3 === 0 ? BRIEFE.a : BRIEFE.b2), `Laufende Seite ${s + 1}`] }); files.push(await datei(await pdf(seiten), 'stapel-004-gross.pdf')); }
      else files.push(await datei(await pdf([{ zeilen: BRIEFE.a }, { zeilen: BRIEFE.c }]), `stapel-${String(i).padStart(3, '0')}.pdf`));
    }
    window.__masse = files.map((file) => ({ key: 'm|' + file.name, name: file.name, file }));
    window.__masseStand = []; window.__p.S.stapelHoeren((j) => { if (j && j.text) window.__masseStand.push(j.text); });
    window.__p.S.stapelStarten(window.__masse);
  });
  await warte(() => { const j = window.__p.S.stapelJob(); return j && j.stand && j.stand.datei === 4 && j.stand.seite >= 37; }, null, 300000);
  const halt = await page.evaluate(() => { const j = window.__p.S.stapelJob(); const t = j.text; window.__p.S.stapelLaufAbbrechen(); return t; });
  await warte(() => window.__p.S.stapelJob() && !window.__p.S.stapelJob().laeuft, null, 60000);
  const h = await page.evaluate(() => { const j = window.__p.S.stapelJob(); return { angehalten: j.angehalten, fertig: j.fertig, fehler: j.fehler, banner: document.querySelector('[data-stapel-fortsetzen]') ? true : false }; });
  ok('Fortschritt „Seite 37 von 120, Datei 4 von 31“', /Seite (3[7-9]|4\d) von 120, Datei 4 von 31/.test(halt), halt);
  ok('Abbrechen hält an (3 Dateien fertig, Hinweis, „Fortsetzen“ angeboten)', h.angehalten && h.fertig === 3 && /Angehalten bei Datei 4 von 31/.test(h.fehler) && h.banner, JSON.stringify(h));
  await page.evaluate(() => { window.__masseStand = []; window.__p.S.stapelFortsetzen(); });
  await warte(() => window.__p.S.stapelJob() && !window.__p.S.stapelJob().laeuft && window.__p.S.stapelJob().fertig === 31, null, 600000);
  const f = await page.evaluate(() => { const j = window.__p.S.stapelJob(); const erster = window.__masseStand.find((t) => /Datei 4 von 31/.test(t)); return { fertig: j.fertig, belege: j.belege, erster, fortgesetzt: window.__masseStand.some((t) => /fortgesetzt/.test(t) || /Seite (3[89]|4\d) von 120/.test(t)), bereit: document.querySelector('[data-stapel-bereit]')?.dataset.stapelBereit }; });
  ok('Fortsetzen macht an der letzten Stelle weiter (nicht wieder bei Seite 1)', f.erster && !/Seite 1 von 120/.test(f.erster) && f.fortgesetzt, JSON.stringify(f));
  ok('alle 31 PDFs gelesen, Meldung „n Belege bereit zum Prüfen“', f.fertig === 31 && Number(f.bereit) === f.belege && f.belege > 60, JSON.stringify(f));
  console.log(`  (Masse: 31 PDFs, 180 Seiten, ${Math.round((Date.now() - t0) / 1000)} s)`);
  // Bildschirm aus: Android-Dienst über ProHintergrund – hier nur gestellt: Aufgabe begonnen, Stand gemeldet, beendet
  const hg = await page.evaluate(async () => {
    const log = []; window.ProHintergrund = { beginnen: async (a) => { log.push('beginnen:' + a.art); const ctl = new AbortController(); return { signal: ctl.signal, stand: (t) => log.push('stand'), ende: () => log.push('ende'), abbrechen: () => ctl.abort() }; } };
    const { pdf, datei, BRIEFE } = window.__h;
    window.__p.S.stapelStarten([{ key: 'hg|1', name: 'hg.pdf', file: await datei(await pdf([{ zeilen: BRIEFE.a }, { zeilen: BRIEFE.c }]), 'hg.pdf') }]);
    await new Promise((r) => { const t = setInterval(() => { if (!window.__p.S.stapelJob().laeuft) { clearInterval(t); r(); } }, 50); });
    delete window.ProHintergrund; return log;
  });
  ok('Android: Lesen als Hintergrundaufgabe (Vordergrund-Dienst mit Mitteilung, Stand, Ende)', hg[0] === 'beginnen:stapel' && hg.includes('stand') && hg[hg.length - 1] === 'ende', JSON.stringify(hg));

  ok('keine Seitenfehler', fehler.length === 0, fehler.join(' | '));
  ok('nichts ins Netz', fremd.length === 0, fremd.slice(0, 3).join(' '));
} catch (e) { ok('Probe lief durch', false, e.stack || e.message); }
await browser.close(); server.close();
console.log(`\n— ${gruen} grün, ${rot} ROT —`);
process.exit(rot ? 1 : 0);
