// src/domain/betragPruefung.js — Beträge, die bis 0.1.36 falsch gelesen wurden, zur Durchsicht finden (HS-WPP 28.12.2026). Rein, kein DOM.
//
// Neu gelesen wird der gemerkte Belegtext; verglichen wird mit dem, was gespeichert ist. Diese Datei ändert nichts: sie nennt nur, was die
// Person ansehen soll. Buchungen werden nie angefasst. Benannte Grenze: ein Beleg ohne gemerkten Text lässt sich nicht nachprüfen, ebenso
// ein von Hand abgeänderter Betrag (der stimmt dann nicht mehr mit dem alten Lesefehler überein und gilt als gesehen).

import { extractFromText } from '../ai/extract.js';
import { belegPositionen, POSITIONEN_LESER } from './belegPositionen.js';
import { SUMMENWORT } from './betragLeser.js';

/** So las der Buchungsvorschlag den Betrag bis 0.1.36. Nur zum Vergleichen, nie zum Lesen benutzen. */
export function altBrutto(text) {
  const alle = [];
  for (const zeile of String(text || '').split(/\r?\n/)) for (const m of zeile.matchAll(/\d{1,3}(?:\.\d{3})*,\d{2}|\d+,\d{2}/g)) {
    const cent = Number(m[0].replace(/\D/g, '')); if (cent > 0) alle.push({ cent, zeile });
  }
  const summen = alle.filter((a) => SUMMENWORT.test(a.zeile)), wahl = summen.length ? summen : alle;
  return wahl.length ? Math.max(...wahl.map((a) => a.cent)) : null;
}

/** Summe der Soll-Seite einer Buchung in Cent. */
export const buchungsBetrag = (b) => (b.zeilen || []).filter((z) => z.seite === 'S').reduce((s, z) => s + (Number(z.betrag) || 0), 0);
const bruttoVon = (r) => r.bruttoCent != null ? Math.round(Number(r.bruttoCent)) : null;
const istEntwurf = (b) => b.status === 'entwurf';

/**
 * @param {{id:string, buchungId?:string}} beleg  @param {string} text  gemerkter Belegtext
 * @param {{positionen?:object|null, buchungen?:object[], verbindlichkeiten?:object[]}} dazu  positionen = gespeichertes Ergebnis
 * @returns {{alt:number|null, neu:number|null, hinweis:string, positionen:{alt:number,neu:number,anzahl:number}|null,
 *   buchungen:Array<{id:string,entwurf:boolean,datum:string,beschreibung:string,betrag:number}>, verbindlichkeiten:Array<{id:string,rechnungsnr:string,betrag:number}>}|null}
 *   null = nichts anzusehen
 */
export function betragBefund(beleg, text, { positionen = null, buchungen = [], verbindlichkeiten = [] } = {}) {
  if (!String(text || '').trim()) return null;
  const ex = extractFromText(text), alt = altBrutto(text), neu = ex.betragBrutto, falsch = alt != null && alt !== neu;
  let pos = null;
  if (positionen && positionen.leser !== POSITIONEN_LESER) {
    const jetzt = belegPositionen(text), zahlen = (e) => JSON.stringify([(e.positionen || []).map((p) => [p.betragCent, p.einzelpreisCent ?? null, p.menge]), e.erkannteSummeCent ?? null]);
    if (zahlen(positionen) !== zahlen(jetzt)) pos = { alt: positionen.summeCent || 0, neu: jetzt.summeCent, anzahl: jetzt.positionen.length };
  }
  const gebucht = !falsch ? [] : buchungen.filter((b) => (b.belegRef === beleg.id || b.id === beleg.buchungId) && !b.stornoVon && !b.storniertDurch && buchungsBetrag(b) === alt)
    .map((b) => ({ id: b.id, entwurf: istEntwurf(b), datum: b.datum || '', beschreibung: b.beschreibung || '', betrag: alt }));
  // Eine Verbindlichkeit trägt keinen Verweis auf den Beleg: gleiche Rechnungsnummer; haben beide keine, gleicher Lieferant am gleichen Tag. Ein Cent Spiel (Netto gerundet).
  const gleich = (r) => ex.rechnungsnummer || r.rechnungsnr ? r.rechnungsnr === ex.rechnungsnummer : !!ex.datum && r.datum === ex.datum && !!ex.vendor && r.kreditor === ex.vendor.trim();
  const offen = !falsch ? [] : verbindlichkeiten.filter((r) => !r.storniert && bruttoVon(r) != null && Math.abs(bruttoVon(r) - alt) <= 1 && gleich(r))
    .map((r) => ({ id: r.id, rechnungsnr: r.rechnungsnr || '', betrag: bruttoVon(r) }));
  if (!pos && !gebucht.length && !offen.length) return null;
  return { alt, neu, hinweis: ex.betragHinweis || '', positionen: pos, buchungen: gebucht, verbindlichkeiten: offen };
}
