// src/domain/stapel.js — „Stapel prüfen“ in BookLedgerPro (Auftrag 09.12.2026 über die Hauptsitzung; Vorlage: Familienakte
// lib/stapel-kern/index.ts, Bausitzung L). Ein gescannter Stapel (ein PDF, viele Belege) wird Seite für Seite gelesen, getrennt
// und je Teil ein BELEG vorgeschlagen (Datum, Betrag, Lieferant, Art, Fälligkeit). Rein bis auf das, was hineingegeben wird
// (pdf.js, pdf-lib, Texterkennung, Leinwand) – in Node prüfbar. Erkennung (Trennblatt-QR, leer, Briefanfang, Weglassen,
// Wort-Korrektur) und lesbare Kopie kommen unverändert aus dem Stapel-Kern der Familienakte (src/vendor/stapelkern/, nur Typen
// entfernt, Pin stapel-herkunft.json). Übertragbar: BookLedger-Basic nimmt dieselbe Datei.
//
//   stapelAnalysieren(pdfBytes, werkzeuge) → { seiten, schnitte, weg, wegGrund, beilage, teile, vorschlag, gelesen }
//   stapelZerlegen(pdfBytes, teile, pdfLib, drehung?, rein?) → { bytes, grund }[]  (je Beleg ein PDF; Original unverändert; grund: '' = ohne Reste)
//   belegVorschlag(text, { heute }) → { datum, betragCent, lieferant, art, rechnungsnr, ustSatz, konto, termine[] }
//   faelligkeiten(text, belegDatum) → [{ datum, titel, zitat, stand: 'erkannt' }]
import { dunkelAnteil, istTrennblattText, leerSeite, schnitteVorschlagen, seitenAbdruck, teileAusSchnitten, trennblattImBild, wegVorschlagen } from '../vendor/stapelkern/erkennung.js';
import { extractFromText } from '../ai/extract.js';
import { parseEuroToCents } from './money.js';
import { categorize } from '../ai/categorize.js';

export * from '../vendor/stapelkern/erkennung.js';
export * from '../vendor/stapelkern/lesbar.js';

const QR_BREITE = 1000, OCR_BREITE = 1800, BILD_BREITE = 150;

async function zeichnen(seite, breite, neu) {
  const v1 = seite.getViewport({ scale: 1 }); const vp = seite.getViewport({ scale: breite / v1.width });
  const c = neu(); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
  const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  await seite.render({ canvasContext: x, viewport: vp }).promise;
  return c;
}
function grau(c) {
  const d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data;
  const g = new Uint8Array(c.width * c.height);
  for (let i = 0, j = 0; j < g.length; i += 4, j++) g[j] = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
  return g;
}
function bildchen(c, neu) {
  const k = neu(); k.width = BILD_BREITE; k.height = Math.round(c.height * BILD_BREITE / c.width);
  k.getContext('2d').drawImage(c, 0, 0, k.width, k.height);
  const url = k.toDataURL('image/jpeg', 0.7); k.width = k.height = 0; return url;
}
/** Zeilen der Textebene (digitale PDFs), Lage oben = 0 %. */
async function textZeilen(seite) {
  const t = await seite.getTextContent(); const v = seite.getViewport({ scale: 1 }); const h = v.height, b = v.width;
  const reihen = new Map();
  for (const it of t.items) {
    const s = String(it.str || '').trim(); if (!s || !it.transform) continue;
    const gr = Math.abs(it.transform[3]) || 10;
    const y = Math.round((1 - (it.transform[5] + gr * 0.8) / h) * 200) / 2;
    const x0 = it.transform[4], x1 = x0 + (it.width ?? s.length * gr * 0.5);
    const r = reihen.get(y); if (r) { r.teile.push(s); r.x0 = Math.min(r.x0, x0); r.x1 = Math.max(r.x1, x1); r.gr = Math.max(r.gr, gr); } else reihen.set(y, { teile: [s], x0, x1, gr });
  }
  const pz = (z) => Math.round(z * 100) / 100;
  return [...reihen.entries()].sort((a, c) => a[0] - c[0]).map(([y, r]) => ({ text: r.teile.join(' '), y, x: pz(r.x0 / b * 100), w: pz((r.x1 - r.x0) / b * 100), h: pz(r.gr * 1.15 / h * 100) }));
}

/** Schnitte als Liste mit Grund. */
export function schnittListe(v) {
  return [...v.schnitte.entries()].sort((a, b) => a[0] - b[0]).map(([i, art]) => ({ vorSeite: i, nachSeite: i - 1, sicher: art === 'sicher', grund: v.gruende.get(i) || [] }));
}

/** Abbruch durch den Nutzer: schon gelesene Seiten sind über `seiteFertig` gemerkt. */
export class StapelAbgebrochen extends Error { constructor(seite) { super('Lesen angehalten'); this.name = 'StapelAbgebrochen'; this.seite = seite; } }

/** Liest einen Stapel EINMAL Seite für Seite (keine Seitengrenze): je Seite Bildchen, Trennblatt (QR), leer, Zeilen – aus der
 *  Textebene, sonst Texterkennung. Leinwände werden nach jeder Seite freigegeben. `vorher[i]` = schon gemerkte Seite (Fortsetzen),
 *  `seiteFertig(i, seite)` merkt jede fertige Seite, `abbrechen()`/`signal` halten vor der nächsten Seite an. */
export async function stapelAnalysieren(pdfBytes, w) {
  const neu = w.leinwand || (() => document.createElement('canvas'));
  const melden = w.fortschritt || (() => undefined);
  const bis = w.lesenBis ?? Infinity;
  const pdf = await w.pdfjs.getDocument({ data: pdfBytes.slice() }).promise;
  try {
    const n = pdf.numPages, seiten = [];
    let ocr = false, fortgesetzt = 0;
    for (let i = 1; i <= n; i++) {
      if (w.abbrechen?.() || w.signal?.aborted) throw new StapelAbgebrochen(i);
      const bisher = i > 1 ? schnitteVorschlagen(seiten) : null;
      const belege = bisher ? teileAusSchnitten(seiten.length, bisher.schnitte.keys(), bisher.weg).length : 0;
      const alt = w.vorher?.[i - 1];
      if (alt) { seiten.push(alt); fortgesetzt++; if (alt.zeilen && alt.zeilen.length && !alt.trennblatt) ocr = ocr || alt.ocr === true; continue; }
      melden(`Seite ${i} von ${n}${belege ? ` · Beleg ${belege}` : ''}${fortgesetzt ? ' (fortgesetzt)' : ''}`, { seite: i, n, belege });
      const s = await pdf.getPage(i); const c = await zeichnen(s, QR_BREITE, neu); const g = grau(c);
      const qr = trennblattImBild(g, c.width, c.height);
      const seite = { bild: bildchen(c, neu), trennblatt: qr.gefunden, leer: leerSeite(g, c.width, c.height), zeilen: null, qr: qr.treffer, dunkel: dunkelAnteil(g, c.width, c.height), abdruck: seitenAbdruck(g, c.width, c.height),
        verhaeltnis: c.height / c.width };
      c.width = c.height = 0;
      const text = await textZeilen(s).catch(() => []);
      if (text.map((z) => z.text).join(' ').length > 40) seite.zeilen = text;
      else if (w.ocr && !seite.leer && !seite.trennblatt && i <= bis) {
        if (w.abbrechen?.() || w.signal?.aborted) throw new StapelAbgebrochen(i);
        const gross = await zeichnen(s, OCR_BREITE, neu);
        try { seite.zeilen = await w.ocr(gross); seite.ocr = true; ocr = true; } catch { seite.zeilen = text.length ? text : null; }
        gross.width = gross.height = 0;
        if (seite.zeilen && istTrennblattText(seite.zeilen.map((z) => z.text).join(' '))) seite.trennblatt = true;
      } else if (text.length) seite.zeilen = text;
      s.cleanup?.();
      seiten.push(seite);
      await w.seiteFertig?.(i - 1, seite);
    }
    const vorschlag = schnitteVorschlagen(seiten);
    const gelesen = ocr ? 'ocr' : seiten.some((x) => x.trennblatt) && !seiten.some((x) => x.zeilen?.length) ? 'nur-trennblatt' : 'text';
    const wv = wegVorschlagen(seiten, vorschlag); const weg = [...wv.weg.keys()].sort((a, b) => a - b);
    return { seiten, schnitte: schnittListe(vorschlag), weg, wegGrund: Object.fromEntries(wv.weg), beilage: wv.beilage, teile: teileAusSchnitten(n, vorschlag.schnitte.keys(), weg), vorschlag, gelesen };
  } finally { await pdf.destroy?.().catch(() => undefined); }
}

/** Text der Seiten eines Teils (für Vorschlag und Suche, ohne zweite Texterkennung). */
export const teilText = (a, seiten) => seiten.map((i) => (a.seiten[i]?.zeilen || []).map((z) => z.text).join('\n')).filter(Boolean).join('\n\n');

/**
 * Je Teil ein PDF aus den Seiten des Originals (0-basiert). Das Original bleibt unverändert.
 * copyPages zieht über Links, Formularfelder und Notizen unsichtbar Teile der weggelassenen Seiten mit. `rein` (assets/pro-pdf-rein.js, aus Workflow PDF Pro)
 * hängt sich an pdf-libs save() und räumt sie weg; was es nicht sicher schafft, steht als `grund` am Teil ('' = nichts zurückgeblieben).
 */
export async function stapelZerlegen(pdfBytes, teile, pdfLib, drehung = {}, rein = null) {
  const P = pdfLib.PDFDocument; const quelle = await P.load(pdfBytes, { ignoreEncryption: true });
  const out = [];
  for (const seiten of teile) {
    const ziel = await P.create(); ziel.setProducer('BookLedgerPro'); ziel.setCreator('BookLedgerPro · Stapel getrennt');
    const kopien = await ziel.copyPages(quelle, seiten);
    kopien.forEach((s, j) => {
      const d = ((drehung[seiten[j]] || 0) % 360 + 360) % 360;
      if (d && pdfLib.degrees) s.setRotation(pdfLib.degrees((s.getRotation().angle + d) % 360));
      ziel.addPage(s);
    });
    const bytes = await ziel.save(), grund = rein ? rein.grundVon(bytes) : undefined;
    out.push({ bytes, grund: grund === undefined ? 'rest' : grund });
  }
  return out;
}

// ---------- Vorschlag je Beleg ----------

/** Belegart aus dem Text (nur Vorschlag, änderbar). Reihenfolge: das Spezielle zuerst. */
export const BELEGARTEN = ['Rechnung', 'Gutschrift', 'Mahnung', 'Quittung', 'Kassenbon', 'Kontoauszug', 'Lieferschein', 'Angebot', 'Vertrag', 'Bescheid', 'Brief', 'Sonstiges'];
const ART_REGELN = [
  ['Mahnung', /\b(mahnung|zahlungserinnerung|letzte erinnerung)\b/i],
  ['Gutschrift', /\b(gutschrift|rechnungskorrektur|storno-?rechnung)\b/i],
  ['Kontoauszug', /\b(kontoauszug|alter kontostand|neuer kontostand|saldo alt)\b/i],
  ['Lieferschein', /\blieferschein\b/i],
  ['Angebot', /\b(angebot nr|kostenvoranschlag|angebotsnummer)\b/i],
  ['Bescheid', /\b(bescheid|festsetzung|finanzamt)\b/i],
  ['Kassenbon', /\b(kassenbon|bon-?nr|kasse \d|tse[- ]signatur|bar gegeben|rückgeld)\b/i],
  ['Quittung', /\b(quittung|betrag dankend erhalten|bar erhalten)\b/i],
  ['Rechnung', /\b(rechnung|invoice|rechnungsnummer|rechnungsdatum)\b/i],
  ['Vertrag', /\b(vertrag|vertragsnummer|laufzeit)\b/i],
  ['Brief', /\b(sehr geehrte|mit freundlichen gr)/i],
];
export function belegArt(text) {
  const t = String(text || '');
  for (const [art, re] of ART_REGELN) if (re.test(t)) return art;
  return 'Sonstiges';
}

const MONATE = { januar: 1, februar: 2, märz: 3, maerz: 3, april: 4, mai: 5, juni: 6, juli: 7, august: 8, september: 9, oktober: 10, november: 11, dezember: 12 };
const DATUM_TEIL = String.raw`(\d{1,2})\.\s?(\d{1,2})\.\s?((?:19|20)?\d{2})|(\d{1,2})\.\s?(Januar|Februar|März|Maerz|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)\s+((?:19|20)\d{2})|((?:19|20)\d{2})-(\d{2})-(\d{2})`;
function isoAus(m, o) {
  let j, mo, t;
  if (m[o + 1]) { t = +m[o + 1]; mo = +m[o + 2]; j = +m[o + 3]; if (j < 100) j += 2000; }
  else if (m[o + 4]) { t = +m[o + 4]; mo = MONATE[m[o + 5].toLowerCase()]; j = +m[o + 6]; }
  else if (m[o + 7]) { j = +m[o + 7]; mo = +m[o + 8]; t = +m[o + 9]; }
  if (!(mo >= 1 && mo <= 12 && t >= 1 && t <= 31 && j >= 1990 && j <= 2100)) return null;
  const d = new Date(Date.UTC(j, mo - 1, t)); if (d.getUTCDate() !== t) return null;
  return d.toISOString().slice(0, 10);
}
const plusTage = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

/** Fälligkeiten/Zahlungsziele im Text (nur Vorschlag, Stand „erkannt“): festes Datum („zahlbar bis 26.11.2026“, „fällig am …“,
 *  „spätestens …“), Frist in Tagen ab Belegdatum („innerhalb von 14 Tagen“, „30 Tage netto“), „sofort fällig“ und Skonto-Fristen.
 *  Ohne Belegdatum keine Tage-Frist (nichts erfinden). Je Datum ein Termin, mit der Textstelle als Zitat. */
export function faelligkeiten(text, belegDatum = null) {
  const out = [], gesehen = new Set();
  const dazu = (datum, titel, zitat) => { if (!datum || gesehen.has(titel + datum)) return; gesehen.add(titel + datum); out.push({ datum, titel, zitat: zitat.trim().slice(0, 160), stand: 'erkannt' }); };
  const zeilen = String(text || '').split(/\n+/);
  const FEST = new RegExp(String.raw`(zahlbar\s+(?:bis|spätestens|zum|am)(?:\s+(?:zum|am|spätestens))?|fällig(?:keit|keitsdatum)?\s*(?:am|bis|zum|:)?|zahlungsziel\s*:?|spätestens\s+(?:am|bis|zum)?|bitte\s+(?:überweisen|zahlen)\s+sie[^.]{0,40}?bis(?:\s+zum)?|(?:betrag|abbuchung|lastschrift)\s+(?:wird\s+)?(?:am|zum))\s*` + '(?:' + DATUM_TEIL + ')', 'i');
  const SKONTO = new RegExp(String.raw`skonto[^\n]{0,60}?bis(?:\s+zum)?\s*(?:` + DATUM_TEIL + String.raw`)|bis(?:\s+zum)?\s*(?:` + DATUM_TEIL + String.raw`)[^\n]{0,40}?skonto`, 'i');
  const TAGE = /(?:innerhalb\s+(?:von\s+)?(\d{1,3})\s+tagen|zahlungsziel\s*:?\s*(\d{1,3})\s+tage|(\d{1,3})\s+tage\s+netto|netto\s+(\d{1,3})\s+tage|zahlbar\s+in\s+(\d{1,3})\s+tagen)/i;
  const SOFORT = /\b(sofort\s+fällig|zahlbar\s+sofort|sofort\s+zahlbar|ohne\s+abzug\s+sofort)\b/i;
  for (const z of zeilen) {
    const sk = z.match(SKONTO);
    if (sk) { const d = isoAus(sk, 0) || isoAus(sk, 9); dazu(d, 'Skonto bis', z); }
    if (!(sk && !/ohne abzug|netto/i.test(z))) for (const f of z.matchAll(new RegExp(FEST.source, 'gi'))) dazu(isoAus(f, 1), 'Zahlung fällig', z);
    const t = z.match(TAGE);
    if (t && belegDatum && !/skonto/i.test(z)) { const n = +(t[1] || t[2] || t[3] || t[4] || t[5]); if (n > 0 && n <= 365) dazu(plusTage(belegDatum, n), 'Zahlung fällig', z); }
    if (SOFORT.test(z) && belegDatum) dazu(belegDatum, 'Zahlung fällig', z);
  }
  return out.sort((a, b) => a.datum.localeCompare(b.datum));
}

/** Vorschlag für einen Beleg aus seinem Text – dieselben Leser wie beim einzelnen Beleg (ai/extract: Datum, Betrag, Lieferant
 *  über den Sortier-Kern, Rechnungsnummer, USt; ai/categorize: Konto), dazu Belegart und Fälligkeiten. Nichts wird gebucht. */
export function belegVorschlag(text, o = {}) {
  const ex = extractFromText(text);
  let kat = null; try { kat = categorize(text, o.categorize || {}); } catch { kat = null; }
  const datum = ex.datum || null;
  const art = belegArt(text);
  return {
    datum, betragCent: ex.betragBrutto ?? null, betragHinweis: ex.betragHinweis || '', lieferant: ex.vendor || '', art, rechnungsnr: ex.rechnungsnummer || '', ustSatz: ex.ustSatz ?? null,
    konto: kat && kat.konto ? { nr: kat.konto, name: kat.label || '', sicher: kat.confidence || 0 } : null,
    termine: art === 'Gutschrift' || art === 'Kontoauszug' ? [] : faelligkeiten(text, datum),
  };
}

/** Unsicher = genauer ansehen: ohne Trennblatt getrennt, Datum/Betrag/Lieferant fehlt oder ein erkannter Termin liegt vor dem Belegdatum. */
export function belegUnsicher(k, sicherGetrennt) {
  if (!k) return true;
  return !sicherGetrennt || !k.datum || k.betragCent == null || !!k.betragHinweis || !String(k.lieferant || '').trim()
    || (k.termine || []).some((t) => k.datum && t.datum < k.datum);
}

/** Name eines Teils: „<Name ohne .pdf> – Beleg 2 von 3.pdf“. */
export function belegTeilName(name, nr, anzahl) {
  const basis = String(name || '').replace(/\.pdf$/i, '').trim() || 'Stapel';
  return anzahl > 1 ? `${basis} – Beleg ${nr} von ${anzahl}.pdf` : `${basis}.pdf`;
}

/** Betrag „119,00“ ↔ Cent. */
export const centText = (c) => c == null ? '' : (c / 100).toFixed(2).replace('.', ',');
export function textCent(s) {
  if (!String(s || '').replace(/[€\s]/g, '')) return null;
  const c = parseEuroToCents(s);
  return Number.isFinite(c) ? c : null;
}

/** Fälligkeit → offene Verbindlichkeit (vorhandene Fristen: Verbindlichkeiten mit faelligAm). null, wenn etwas fehlt
 *  (Lieferant, Datum, Betrag) – dann bleibt der Termin unberührt und die Karte sagt, was fehlt. */
export function verbindlichkeitAusKarte(k, termin, belegName) {
  if (!termin || !k || !String(k.lieferant || '').trim() || !/^\d{4}-\d{2}-\d{2}$/.test(String(k.datum || '')) || k.betragCent == null || k.betragCent < 0) return null;
  return {
    kreditor: String(k.lieferant).trim(), rechnungsnr: k.rechnungsnr || '', datum: k.datum, faelligAm: termin.datum,
    bruttoCent: Math.round(k.betragCent), positionen: [], notiz: `Aus „Stapel prüfen“: ${belegName}${termin.titel && termin.titel !== 'Zahlung fällig' ? ' · ' + termin.titel : ''}`,
  };
}
