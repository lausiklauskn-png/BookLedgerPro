#!/usr/bin/env node
// Trennblatt zum Ausdrucken für „Stapel prüfen“ (09.12.2026): assets/trennblatt-bookledgerpro.pdf.
// Derselbe QR-Code wie in der Familienakte (Inhalt „FA-TRENNBLATT-1“, Muster TRENNBLATT_QR aus dem Stapel-Kern – NIE ändern):
// ein Blatt aus der Familienakte trennt auch hier und umgekehrt. Nur die Aufschrift trägt den App-Namen. Zusätzlich steht
// „FA-TRENNBLATT-1“ klein darunter, damit die Texterkennung das Blatt auch erkennt, wenn der QR-Code unlesbar ist.
// Aufruf: node tools/trennblatt-erzeugen.mjs [--pruefen]   (--pruefen: neu erzeugen und mit der Datei vergleichen)
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ZIEL = 'assets/trennblatt-bookledgerpro.pdf';
const laden = (datei, name) => { const ctx = { self: {}, window: {} }; vm.createContext(ctx); vm.runInContext(readFileSync(path.join(ROOT, datei), 'utf8') + `;this.__x = typeof ${name} !== "undefined" ? ${name} : (self.${name} || window.${name}); this.__datum = (t) => new Date(t); this.__liste = (...a) => a;`, ctx); return Object.assign(ctx.__x, { __datum: ctx.__datum, __liste: ctx.__liste }); };

export async function trennblattPdf() {
  const { TRENNBLATT_QR, TRENNBLATT_INHALT } = await import('../src/vendor/stapelkern/erkennung.js');
  const { PDFDocument, StandardFonts, rgb, __datum: datum, __liste: liste } = laden('assets/wfpdf/pdf-lib.min.js', 'PDFLib');
  const doc = await PDFDocument.create();
  doc.setTitle('Trennblatt – BookLedgerPro'); doc.setProducer('BookLedgerPro'); doc.setCreator('BookLedgerPro · Trennblatt');
  doc.setCreationDate(datum('2026-12-09T00:00:00Z')); doc.setModificationDate(datum('2026-12-09T00:00:00Z'));
  const seite = doc.addPage(liste(595.28, 841.89));
  const fett = await doc.embedFont(StandardFonts.HelveticaBold), normal = await doc.embedFont(StandardFonts.Helvetica);
  const mitte = (text, schrift, groesse, y, farbe = rgb(0, 0, 0)) => seite.drawText(text, { x: (595.28 - schrift.widthOfTextAtSize(text, groesse)) / 2, y, size: groesse, font: schrift, color: farbe });
  mitte('TRENNBLATT', fett, 72, 712);
  mitte('– BookLedgerPro –', fett, 30, 664);
  const m = TRENNBLATT_QR, n = m.length;
  const qr = (feld, x0, y0) => { for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (m[r][c] === '#') seite.drawRectangle({ x: x0 + c * feld, y: y0 + (n - 1 - r) * feld, width: feld + 0.05, height: feld + 0.05, color: rgb(0, 0, 0) }); };
  qr(10, (595.28 - n * 10) / 2, 330);
  ['Zwischen zwei Belege in den Scanner legen.', 'BookLedgerPro trennt den Stapel an dieser Stelle', 'und lässt dieses Blatt weg.', '', 'Nur einseitig drucken – immer wieder verwendbar.']
    .forEach((z, i) => z && mitte(z, normal, 16, 270 - i * 24, rgb(0.15, 0.15, 0.15)));
  mitte(TRENNBLATT_INHALT, normal, 11, 130, rgb(0.3, 0.3, 0.3));
  qr(4, (595.28 - n * 4) / 2, 30);
  return await doc.save({ useObjectStreams: false });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const neu = Buffer.from(await trennblattPdf());
  if (process.argv.includes('--pruefen')) {
    const alt = readFileSync(path.join(ROOT, ZIEL));
    if (!alt.equals(neu)) { console.error('✗ ' + ZIEL + ' weicht vom Erzeugten ab'); process.exit(1); }
    console.log('✓ ' + ZIEL + ' unverändert'); process.exit(0);
  }
  writeFileSync(path.join(ROOT, ZIEL), neu); console.log('✓ geschrieben: ' + ZIEL + ' (' + neu.length + ' B)');
}
