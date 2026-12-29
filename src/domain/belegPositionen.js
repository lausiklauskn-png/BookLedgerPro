// domain/belegPositionen.js — Rechnungs-/Bon-Positionen aus dem erkannten Text (Klaus 2026-10-26, Steuer-Plan S1).
//
// „einzelne Werte auslesen … Komponenten werden ausgeschlossen oder eingeschlossen" — hier der erste Schritt: aus
// dem Belegtext (Textebene oder OCR) die Zeilen „Bezeichnung · Menge · Einzelpreis · Betrag · USt" lesen und gegen
// die Summenzeile prüfen. Ein-/Ausschließen und Zweck (S2) kommen später am selben Datensatz.
// Reine Rechnung, kein DOM; ohne KI. Beträge liest domain/betragLeser.js. Benannte Grenzen: mehrzeilige Positionen, Pfand/Rabatt-Zeilen und Zeilen ohne
// Betrag werden nicht als Position gelesen; Kassenbon-Kennzeichen A/B stehen als `kz`, ein USt-Satz nur bei „19 %".

import { betraegeInZeile, betraegeImText, lesartFestlegen, nettoUndSteuer, betragText, vorgeschlagen } from './betragLeser.js';

/** Fassung des Lesers; steht am gespeicherten Ergebnis. Ohne = vor 0.1.37 gelesen, dort konnten Beträge ab 1.000 zu klein sein (domain/betragPruefung.js). */
export const POSITIONEN_LESER = 3;
const NACH_BETRAG = /^\s*(?:€|EUR|Euro)?\s*(?:([AB12])\b|(\d{1,2})\s?%)?\s*-?\s*\*?\s*$/i;   // was hinter dem letzten Betrag stehen darf
const ab = (f) => (f.kurz && f.andere != null ? f.kleinAb : f.start);                               // wo der gezeigte Betrag anfängt
const MENGE_VORN = /^(\d+(?:[.,]\d+)?)\s*(?:x|×|St(?:ü|ue)ck|Stk\.?|Stck\.?)\s+/i;
const MENGE_MAL = /(\d+(?:[.,]\d+)?)\s*(?:x|×)\s*$/;                                              // „3 x “ vor dem Einzelpreis
const SUMME = /\b(zu zahlen|gesamtbetrag|gesamtsumme|gesamt|rechnungsbetrag|endbetrag|summe|total|brutto)\b/i;
const NETTO = /\b(netto|nettobetrag|nettosumme|zwischensumme)/i;
// Englische Rechnungen (Stripe & Co., Klaus' Anthropic-Beleg 2026-10-28): „Subtotal"/„Total excluding tax" sind netto und
// stehen VOR der Summenprüfung (sonst griffe „total"); „VAT"/„Tax"/„Amount paid/due" sind keine Positionen.
const NETTO_EN = /\b(subtotal|sub-total|total excl(?:uding|\.)?\s+(?:tax|vat)|net amount|amount excl(?:uding|\.)?\s+(?:tax|vat))\b/i;
const NICHT_POSITION_EN = /\b(vat|tax|sales tax|amount paid|amount due|balance due|amount remaining|paid|due)\b/i;
const NICHT_POSITION = /\b(zwischensumme|netto|mwst|ust|umsatzsteuer|steuer|rückgeld|rueckgeld|trinkgeld|skonto|iban|bic|kundennr|kunden-nr|rechnungsnr|rechnungs-nr|datum|seite|telefon|tel\.|fax)|\b(gegeben|bar|ec|karte|kartenzahlung)\b/i;
const POS_NUMMER = /^\d{1,3}[.)]?\s+(?=[A-Za-zÄÖÜäöüß])/;

/**
 * @param {string} text  erkannter Belegtext
 * @returns {{leser:number, positionen:Array<{zeile:number,beschreibung:string,menge:number,einzelpreisCent:number|null,betragCent:number,ustSatz:number|null,kz:string,hinweis?:string}>,
 *   summeCent:number, erkannteSummeCent:number|null, nettoCent:number|null, stimmt:boolean|null, hinweise:string[]}}
 *   hinweis/hinweise: was nicht sicher gelesen ist oder nicht aufgeht. Geändert wird deshalb nie etwas still.
 */
export function belegPositionen(text) {
  const t = String(text || '').replace(/\r/g, ''), zeilen = t.split('\n'), alle = betraegeImText(t);
  const positionen = [], zweideutig = [], hinweise = [];
  let summe = null, summeGewicht = 0, netto = null;
  zeilen.forEach((roh, i) => {
    if (roh.trim().length < 3) return;
    const funde = alle.filter((f) => f.zeile === i), f = funde[funde.length - 1];
    if (!f) return;
    const m = NACH_BETRAG.exec(roh.slice(f.ende));
    if (!m) return;
    const sauber = (s) => s.replace(/\s+/g, ' ').trim();
    let vorne = sauber(roh.slice(0, ab(f)));
    if (f.ganzeEuro && !SUMME.test(vorne)) return;
    // Summenzeile ohne Komma: kein Betrag, aber ein Hinweis
    if (f.cent == null) { if (SUMME.test(vorne)) hinweise.push(f.grund); return; }
    // Ein Minus klebt am Betrag („-49,00“, „49,00-“). Ein Strich mit Leerraum auf beiden Seiten ist meist nur ein Trennstrich: gelesen wird Plus, der Zweifel steht dabei.
    const davor = roh.slice(0, ab(f)), dahinter = roh.slice(f.ende), zeichenAb = (start) => (/(?:^|[\s(€])[-−–](?:€\s?)?$/.test(roh.slice(0, start)) || /^[-−–](?!\d)/.test(dahinter) ? -1 : 1), vorzeichen = zeichenAb(ab(f));
    const strich = vorzeichen > 0 && (/(?:^|\s)[-−–]\s+$/.test(davor) || /^\s+[-−–]\s*$/.test(dahinter));
    const betragCent = vorzeichen * vorgeschlagen(f);
    if (NETTO_EN.test(vorne)) { if (netto == null) netto = betragCent; return; }
    if (SUMME.test(vorne) && !MENGE_VORN.test(vorne)) {
      // Summenzeile: „zu zahlen"/„Gesamt"/„Brutto" schlagen „Summe"
      const g = /zu zahlen|gesamt|endbetrag|rechnungsbetrag|brutto|total/i.test(vorne) ? 2 : 1;
      if (g >= summeGewicht) { summe = f; summeGewicht = g; }
      return;
    }
    if (NETTO.test(vorne) && netto == null) { netto = betragCent; return; }
    if (NICHT_POSITION.test(vorne) || NICHT_POSITION_EN.test(vorne)) return;
    let menge = 1, einzelpreisCent = null, rechnung = false;
    // Einzelpreis davor: „3 x 1,50 … 4,50“ oder „2 409,46  818,92“ (der Leser hat die Menge schon getrennt)
    const e = funde[funde.length - 2];
    if (e && e.cent != null) {
      const davor = roh.slice(0, ab(e)), mal = MENGE_MAL.exec(davor);
      if (mal || e.menge) {
        menge = mal ? Number(mal[1].replace(',', '.')) || 1 : e.menge; einzelpreisCent = vorgeschlagen(e); rechnung = true;
        const bis = mal ? mal.index : e.start - String(roh.slice(0, ab(e))).match(/\d+[.\s]*$/)[0].length;
        vorne = sauber(roh.slice(0, bis) + ' ' + roh.slice(e.ende, f.start).replace(/^\s*(?:€|EUR)/i, ''));
      }
    }
    let beschreibung = vorne;
    const mv = MENGE_VORN.exec(beschreibung);
    if (mv) { if (!rechnung) menge = Number(mv[1].replace(',', '.')) || 1; beschreibung = beschreibung.slice(mv[0].length); }
    else beschreibung = beschreibung.replace(POS_NUMMER, '');   // „1  Tasse …" = Positionsnummer, aber „3 x Milch" = Menge
    beschreibung = beschreibung.replace(/[\s.:\-–€$£]+$/g, '').replace(/^[\s.:\-–#*]+/g, '').trim();
    if (!/[A-Za-zÄÖÜäöüß]{2,}/.test(beschreibung)) return;   // nur Zahlen/Zeichen: keine Position
    const p = { zeile: i + 1, beschreibung, menge, einzelpreisCent, betragCent, ustSatz: null, kz: m[1] ? m[1].toUpperCase() : '' };
    const satz = m[2] ? Number(m[2]) : null;
    if ([0, 7, 19].includes(satz)) p.ustSatz = satz;
    if (strich) p.hinweis = `vor oder hinter ${betragText(f.cent)} steht ein Strich, vielleicht ein Minus`;
    if (!f.sicher) { p.hinweis = f.grund; if (f.andere != null) zweideutig.push({ p, f, gross: zeichenAb(f.start) * f.cent, klein: zeichenAb(f.kleinAb) * f.andere }); }
    if (rechnung && Math.abs(menge * einzelpreisCent - Math.abs(betragCent)) > Math.max(1, menge / 2)) p.hinweis = `${String(menge).replace('.', ',')} × ${betragText(einzelpreisCent)} ergibt ${betragText(Math.round(menge * einzelpreisCent))}`;
    positionen.push(p);
  });

  const summeVon = () => positionen.reduce((s, p) => s + p.betragCent, 0);
  // Die Positionen können netto (Rechnung) oder brutto (Kassenbon) sein — beides zählt als „stimmt".
  const ziele = [summe && summe.cent, netto].filter((x) => x != null), trifft = (s) => ziele.some((z) => Math.abs(s - z) <= 2);
  // „1 409,46“ ohne Beleg in der Zeile: Geht genau eine Lesart mit der Summe auf, gilt sie
  if (zweideutig.length && zweideutig.length <= 4 && ziele.length) {
    const basis = summeVon() - zweideutig.reduce((s, x) => s + x.p.betragCent, 0), passt = [];
    for (let b = 0; b < 2 ** zweideutig.length; b++) if (ziele.includes(basis + zweideutig.reduce((s, x, k) => s + ((b >> k) & 1 ? x.klein : x.gross), 0))) passt.push(b);
    if (passt.length === 1) zweideutig.forEach(({ p, f, gross, klein }, k) => {
      const kl = !!((passt[0] >> k) & 1), zahl = f.zahlDavor; lesartFestlegen(f, kl); p.betragCent = kl ? klein : gross; delete p.hinweis;
      if (kl && !f.kurz && p.menge === 1 && p.einzelpreisCent == null) p.beschreibung = `${p.beschreibung} ${zahl}`;   // die Zahl davor bleibt sichtbar, eine Menge wird nicht erfunden
    });
  }
  for (const p of positionen) if (p.einzelpreisCent == null && p.menge > 1) p.einzelpreisCent = Math.round(p.betragCent / p.menge);
  if (summe && !summe.sicher) hinweise.push(summe.grund);
  const probe = nettoUndSteuer(alle);
  if (probe && summe && summe.sicher && summe.cent !== probe.brutto && summe.cent !== probe.netto && !alle.some((f) => f.sicher && (f.cent === probe.brutto || f.cent === Math.abs(summe.cent - probe.brutto))))
    hinweise.push(`Netto ${betragText(probe.netto)} und Steuer ${betragText(probe.steuer)} ergeben ${betragText(probe.brutto)}, nicht ${betragText(summe.cent)}`);
  const summeCent = summeVon(), stimmt = !ziele.length || !positionen.length ? null : trifft(summeCent);
  return { leser: POSITIONEN_LESER, positionen, summeCent, erkannteSummeCent: summe ? summe.cent : null, nettoCent: netto, stimmt, hinweise: [...new Set(hinweise)] };
}
