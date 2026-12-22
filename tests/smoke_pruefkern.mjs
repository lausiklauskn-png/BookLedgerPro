// tests/smoke_pruefkern.mjs — neuer Prüfkern (assets/pruefer-anhang.js) an BookLedgerPros Anschluss (assets/eingang.js). Echter Browser,
// pdf.js und Texterkennung aus vendor/, erfundene PDFs. Neu ist: eine sichtbare, senkrechte Randzeile gilt nicht mehr als unsichtbarer Text.
import { probe } from './hilfe_browser.mjs';
const SEITE = `
import { pruefKern } from './src/domain/belegPruefung.js';
const L = window.PDFLib;
window.__pruefe = async (art) => {
  const d = await L.PDFDocument.create(), f = await d.embedFont(L.StandardFonts.Helvetica), p = d.addPage([595, 842]);
  ['Rechnung Nummer 17', 'Musterbetrieb Beispielstadt', 'Papier und Toner fuer das Buero', 'Summe 119,00 EUR'].forEach((z, i) => p.drawText(z, { x: 80, y: 720 - i * 40, size: 18, font: f }));
  if (art === 'rand') p.drawText('Formular Musterstadt Fassung November Blatt eins von zwei', { x: 30, y: 300, size: 6, font: f, rotate: L.degrees(90) });
  if (art === 'randweiss') p.drawText('Zwoelf verborgene Woerter stehen hier weiss auf weiss und niemand kann sie sehen', { x: 30, y: 200, size: 10, font: f, color: L.rgb(1, 1, 1), rotate: L.degrees(90) });
  if (art === 'weiss') p.drawText('Zwoelf verborgene Woerter stehen hier weiss auf weiss und niemand kann sie sehen', { x: 80, y: 200, size: 10, font: f, color: L.rgb(1, 1, 1) });
  const E = await pruefKern(); return E.pruefen('probe.pdf', await d.save());
};`;
await probe('Prüfkern', '<script src="./assets/wfpdf/pdf-lib.min.js"></script>', SEITE, async ({ page, ok, start }) => {
  await start();
  const [sauber, rand, weiss, randweiss] = await page.evaluate(async () => [await window.__pruefe('sauber'), await window.__pruefe('rand'), await window.__pruefe('weiss'), await window.__pruefe('randweiss')]);
  ok('gewöhnliche Rechnung: sauber', sauber.stand === 'sauber', JSON.stringify(sauber));
  ok('sichtbare senkrechte Randzeile: kein „unsichtbarer Text“', !rand.funde.some((x) => x.kennung === 'PDF-VERSTECKTER-TEXT') && rand.stand === 'sauber', JSON.stringify(rand));
  ok('weißer Text auf Weiß wird weiter gefunden', weiss.stand === 'warnung' && weiss.funde.some((x) => x.kennung === 'PDF-VERSTECKTER-TEXT'), JSON.stringify(weiss));
  ok('… auch senkrecht am Rand', randweiss.stand === 'warnung' && randweiss.funde.some((x) => x.kennung === 'PDF-VERSTECKTER-TEXT'), JSON.stringify(randweiss));
});
