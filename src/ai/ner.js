// src/ai/ner.js
// Datenschutz-Modi, Erweiterung: PII-Erkennung ÜBER die bekannten Anker hinaus.
//
// `ai/anker.js` liefert EXAKTE Identifikatoren aus den eigenen Stammdaten (Kunden,
// Mitarbeiter, Firma). Was dort fehlt, sind personenbezogene Daten DRITTER, die nur
// im Belegtext stehen (z.B. die IBAN/E-Mail/USt-IdNr eines fremden Lieferanten auf
// einem Fremdbeleg). Dieses Modul erkennt solche Muster heuristisch und liefert sie
// als ZUSÄTZLICHE Anker für `pseudonym.tokenize()`, damit sie vor dem KI-Versand
// ebenfalls maskiert werden.
//
// ENTWURFS-PRINZIPIEN (verbindlich):
//  - Bewusst KONSERVATIV: nur Muster mit sehr geringer Falsch-Positiv-Rate (E-Mail,
//    IBAN, USt-IdNr, Steuernummer, Telefon mit Trenner). KEIN BIC (kollidiert mit
//    Großbuchstaben-Wörtern wie „RECHNUNG"), keine reinen Namens-Heuristiken.
//  - Reine, deterministische, build-freie Logik (nur Regex) → node-testbar.
//  - Datenschutz-Richtung „im Zweifel maskieren": die exakten Anker behalten Vorrang
//    (sie kommen in der kombinierten Liste zuerst → `normalizeAnchors` entdoppelt nach
//    Wert, der erste Typ gewinnt); überlappende Treffer werden Longest-Match aufgelöst.
//  - Es findet KEINE Netzkommunikation statt; die Übertragung bleibt opt-in.

import { ANKER_TYP } from './pseudonym.js';

// Zusätzliche Typen über das Anker-Vokabular hinaus (für sprechende Token/Transparenz).
export const NER_TYP = Object.freeze({
  TELEFON: 'TELEFON',
});

// Scope für PII DRITTER, wenn der dreistufige Briefkasten (ai/briefkasten.js) aktiv ist.
// Die exakten Stammdaten tragen dann Hierarchie-Scopes (MANDANT, FIRMA_1, FIRMA_2_IBAN …);
// die im Belegtext erkannte Fremd-PII wird mit DIESEM Scope versehen (EXTERN_IBAN,
// EXTERN_EMAIL …), sodass die KI sie als externe, gruppierte Dritt-Identifikatoren sieht —
// deutlich getrennt von den bekannten eigenen/Mandanten-Entitäten. Bewusst EIN gemeinsamer
// Scope: welche der Fremd-Treffer zu derselben Drittpartei gehören, ist aus flachem
// Belegtext nicht ohne Heuristik (FP-Risiko) ableitbar → konservativ alle als „extern".
export const EXTERN_SCOPE = 'EXTERN';

// Erkennungsmuster, geordnet nach Spezifität (spezifischste zuerst, damit z.B. eine
// USt-IdNr nicht als Teil eines anderen Treffers verloren geht). Jedes Muster ist
// bewusst eng gefasst, um Belegtext (Rechnungsnummern, Beträge, Datumsangaben) nicht
// fälschlich zu maskieren.
const MUSTER = [
  // E-Mail (RFC-nah, pragmatisch).
  { typ: ANKER_TYP.EMAIL, re: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g },
  // Deutsche USt-IdNr.: DE + 9 Ziffern. (EU-weit unterschiedlich → hier DE + AT konservativ.)
  { typ: ANKER_TYP.USTID, re: /\b(?:DE\d{9}|ATU\d{8})\b/g },
  // IBAN, gruppierte Schreibweise mit Leerzeichen (z.B. „DE89 3704 0044 0532 0130 00").
  { typ: ANKER_TYP.IBAN, re: /\b[A-Z]{2}\d{2}(?: [A-Z0-9]{4}){2,7}(?: [A-Z0-9]{1,4})?\b/g },
  // IBAN, kompakt (15–34 Zeichen gesamt → 11–30 nach Länder-/Prüfzeichen).
  { typ: ANKER_TYP.IBAN, re: /\b[A-Z]{2}\d{2}[A-Z0-9]{11,30}\b/g },
  // Deutsche Steuernummer im Standard-Schema FF/BBB/UUUU(P) — die zwei „/" machen sie
  // spezifisch (Auszug-Felder wie „00012/001" mit nur einem „/" treffen nicht).
  { typ: ANKER_TYP.STEUERNR, re: /\b\d{2,3}\/\d{3}\/\d{4,5}\b/g },
  // Telefon: international (+49/0049) ODER national mit Vorwahl-Trenner. Trenner sind
  // Leerzeichen/Schrägstrich/Bindestrich — bewusst KEIN Punkt, damit Datumsangaben
  // („01.06.2026") und Dezimalbeträge nicht als Telefonnummer maskiert werden.
  { typ: NER_TYP.TELEFON, re: /(?:\+49|0049)[ /-]?(?:\d[ /-]?){6,14}\d/g },
  { typ: NER_TYP.TELEFON, re: /\b0\d{1,4}[ /-]\d[\d /-]{4,}\d/g },
];

// Zahlen, die wie eine Telefonnummer aussehen, aber den Beleg beschreiben (22.12.2026): Zeitraum „01/2026“, „01/26“, Datum „01-12-2026“, Sachkonten
// „Kto 0480/0420“, „Sachkonto 04930“, Nummern hinter „Belegnummer“, „Artikel“, „Lieferschein“. Die Kontierung braucht sie, und „01/2026 500“ aus
// „Miete 01/2026 500,00“ sperrte die ganze Anfrage. Gruppe 1 = Beschriftung (bleibt draußen), Gruppe 2 = die Zahl.
const MONATSZAHL = '(?:(?:0?[1-9]|1[0-2])[/-](?:19|20)\\d{2}|(?:0?[1-9]|1[0-2])/[1-3]\\d(?!\\d))', TRENNER = '[ ]?[:#]?[ ]?', BLOCK = '[A-Z]{0,4}-?\\d{4,16}', TEILE = '[A-Z]{0,4}-?\\d[\\d/-]{3,16}\\d';
const ENDE = '(?![\\p{L}\\p{N}]|[ ]\\d{3}|[.,/-]\\d)';
const FREI = [
  new RegExp(`(?<![\\d./]|\\d-)()(${MONATSZAHL}(?:[ ]?[-–][ ]?${MONATSZAHL})?)(?![\\d/])`, 'gu'),
  /(?<![\d./]|\d-)()((?:0?[1-9]|[12]\d|3[01])([/-])(?:0?[1-9]|1[0-2])\3(?:20[1-9]\d))(?![\d/])/gu,
  new RegExp(`(?<!\\p{L})((?:Kto|Konto|Konten|Sachkonto|Sachkonten|Gegenkonto|Soll|Haben)\\.?${TRENNER})(\\d{4}[ ]?[/-][ ]?\\d{4}|0\\d{4})${ENDE}`, 'giu'),
  // Beschriftung mit „nummer“/„Nr.“ oder ein Wort, hinter dem keine Telefonnummer steht: jede Gliederung ohne Leerzeichen
  new RegExp(`(?<!\\p{L})((?:(?:Beleg|Artikel|Auftrags|Bestell|Lieferschein|Rechnungs|Gutschrifts?|Angebots|Material|Serien|Chargen|Inventar)-?[ ]?(?:nummern?|nr\\.?|no\\.?)|Beleg|Artikel|Lieferschein|Charge|EAN|GTIN|ISBN)${TRENNER})(${TEILE})${ENDE}`, 'giu'),
  new RegExp(`(?<!\\p{L})((?:Rechnung|Auftrag|Bestellung|Angebot|Gutschrift)${TRENNER})(${BLOCK})${ENDE}`, 'giu'),
  /()(\(0\d{3}\)[ ]\d{4,8})(?=[ ](?:Artikel|Stück|Stk)(?!\p{L}))/gu,
];
const GEBURT = /(?:geb|birth|born|dob|alter|jahrgang|kind|sohn|tochter)\p{L}*[^\n]{0,20}$/iu, MOBIL = /^(?:0|0049|49)1[5-7]\d/;
/** Prüfziffer der Steuer-Identifikationsnummer. */
const steuerId = (z) => { let p = 10; for (const c of z.slice(0, 10)) { let q = (Number(c) + p) % 10; if (!q) q = 10; p = (q * 2) % 11; } return (11 - p) % 10 === Number(z[10]); };
/** Keine Belegzahl: Geburtsdatum, Handynummer, Festnetz in einem Stück (außer hinter „…nummer“/„Nr.“), Versichertennummer, Steuer-ID, Steuernummer, USt-IdNr.,
 *  Kartennummer (mehr als 13 Ziffern), alles gleich hinter „Tel.“, „Rückruf“, „unter“. davor = Text vor der Beschriftung. */
const persoenlich = (davor, beschriftung, zahl) => {
  const z = zahl.replace(/\D/g, '');
  return GEBURT.test(davor) || MOBIL.test(z) || z.length > 13 || /(?<!\p{L})(?:tel|telefon|fon|mobil|handy|fax|rückruf|anruf|unter|an)\.?:?[ ]*$/iu.test(davor + beschriftung)
    || /^[A-Z]\d{9}$/i.test(zahl) || (/^[1-9]\d{10}$/.test(zahl) && steuerId(zahl))
    || (/^0[1-9]\d{7,10}$/.test(zahl) && !/(?:nummern?|nr\.?|no\.?|EAN|GTIN|ISBN)[ :#]*$/i.test(beschriftung))
    || /^(?:DE\d{9}|ATU\d{8}|\d{2,3}\/\d{3}\/\d{4,5})$/i.test(zahl);
};
/** Ersetzt jede solche Zahl durch ersetzen(zahl). */
export function belegZahlen(text, ersetzen) {
  let t = String(text ?? '');
  for (const re of FREI) t = t.replace(re, (ganz, vor, zahl, ...rest) => { const ab = rest.find((x) => typeof x === 'number'); return persoenlich(t.slice(Math.max(0, ab - 40), ab), vor, zahl) ? ganz : vor + ersetzen(zahl); });
  return t;
}
/** Dieselben Zahlen als Bereiche des unveränderten Textes. */
function belegBereiche(src) {
  const aus = [];
  for (const re of FREI) for (const m of src.matchAll(re)) if (!persoenlich(src.slice(Math.max(0, m.index - 40), m.index), m[1], m[2])) aus.push({ start: m.index + m[1].length, end: m.index + m[1].length + m[2].length });
  return aus;
}

/** Der Betrag hinter einer Nummer gehört nicht zu ihr: „01-12-26 45,00“ ist Datum und Betrag, „04321 987654 45,00“ Telefon und Betrag. Ohne den Schnitt suchte
 *  die Gegenkontrolle „01-12-26 45“ und sperrte die Anfrage. Bleibt davor zu wenig für eine Telefonnummer, entfällt der Treffer – aber nur vor einem Betrag, der
 *  selbst keine Rufnummer sein kann (bis vier Stellen oder mit Tausenderpunkt); sonst bleibt alles, wie es war. Mit „+“ oder „00“ vorn ist es eine
 *  Telefonnummer und entfällt nie („+49 431 5566,50“: im Zweifel geht nichts hinaus). */
const BETRAG_DANACH = /(?<![\p{L}\p{N}.,/-])(?:\d{1,3}(?:\.\d{3})+|\d{1,9}),\d{2}(?![\d]|,\d)/gu;
function ohneBetrag(treffer, src) {
  const alle = [...src.matchAll(BETRAG_DANACH)];
  // Beginnt der Treffer in den Cent eines Betrags („45,00 01-12-26“, „45,00 0171 2345678“), zählt nur, was dahinter für sich eine Telefonnummer ist.
  const vorn = alle.find((m) => m.index < treffer.start && m.index + m[0].length > treffer.start);
  if (vorn) {
    const ab = vorn.index + vorn[0].length, rest = src.slice(ab, treffer.end), m = MUSTER.filter((x) => x.typ === NER_TYP.TELEFON).map((x) => { x.re.lastIndex = 0; const y = x.re.exec(rest); x.re.lastIndex = 0; return y; }).find(Boolean);
    if (!m) return null;
    treffer = { ...treffer, wert: m[0], start: ab + m.index, end: ab + m.index + m[0].length };
  }
  const b = alle.find((m) => m.index > treffer.start && m.index < treffer.end && m.index + m[0].length > treffer.end);
  if (!b) return treffer;
  const wert = src.slice(treffer.start, b.index).replace(/[ /-]+$/, '');
  const mitLand = /^(?:\+|00)/.test(treffer.wert);
  if (wert.replace(/\D/g, '').length >= 7) return { ...treffer, wert, end: treffer.start + wert.length };
  return !mitLand && /^\d{1,4},|\./.test(b[0]) ? null : treffer;
}

// Überlappen sich zwei [start,end)-Bereiche?
function ueberlappt(a, b) {
  return a.start < b.end && b.start < a.end;
}

/**
 * Erkennt PII-Muster im Text. Liefert die Treffer mit Position; überlappende Treffer
 * werden zugunsten des längeren (bei Gleichstand: des früher gefundenen) verworfen.
 * @param {string} text
 * @returns {{wert:string, typ:string, start:number, end:number}[]} nach Position sortiert.
 */
export function erkennePII(text) {
  const src = String(text == null ? '' : text);
  const roh = [];
  for (const { typ, re } of MUSTER) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(src))) {
      const wert = m[0];
      if (wert) roh.push({ wert, typ, start: m.index, end: m.index + wert.length });
      if (m.index === re.lastIndex) re.lastIndex++; // Schutz gegen Leertreffer
    }
  }
  for (let i = roh.length - 1; i >= 0; i--) if (roh[i].typ === NER_TYP.TELEFON) { const k = ohneBetrag(roh[i], src); if (k) roh[i] = k; else roh.splice(i, 1); }
  const frei = belegBereiche(src);
  for (let i = roh.length - 1; i >= 0; i--) if (roh[i].typ === NER_TYP.TELEFON && frei.some((f) => ueberlappt(roh[i], f))) roh.splice(i, 1);
  // Längere Treffer zuerst → bei Überlappung gewinnt der spezifischere/längere.
  roh.sort((a, b) => (b.end - b.start) - (a.end - a.start) || a.start - b.start);
  const behalten = [];
  for (const kand of roh) {
    if (!behalten.some((b) => ueberlappt(kand, b))) behalten.push(kand);
  }
  behalten.sort((a, b) => a.start - b.start);
  return behalten;
}

// Versieht einen NER-Typ — falls ein nicht-leerer Scope übergeben ist — mit dem
// Scope-Präfix (EXTERN_IBAN, EXTERN_EMAIL …). Ohne Scope bleibt der flache Typ erhalten
// (Rückwärtskompatibilität für den nicht-hierarchischen Pseudonym-Modus).
function mitScope(typ, scope) {
  const s = String(scope == null ? '' : scope).trim();
  return s ? `${s}_${typ}` : typ;
}

/**
 * Liefert die erkannten PII als entdoppelte Anker-Liste ({wert, typ}) für tokenize().
 * Ist `scope` gesetzt (z.B. `EXTERN`), tragen die Typen den Scope-Präfix, damit die
 * Fremd-PII im dreistufigen Briefkasten als externe, gruppierte Dritt-Identifikatoren
 * erscheint (siehe `EXTERN_SCOPE`). Ohne `scope` bleiben die Typen flach.
 * @param {string} text
 * @param {{scope?:string}} [options]
 * @returns {{wert:string, typ:string}[]}
 */
export function piiAnker(text, { scope } = {}) {
  const gesehen = new Set();
  const out = [];
  for (const { wert, typ } of erkennePII(text)) {
    if (gesehen.has(wert)) continue;
    gesehen.add(wert);
    out.push({ wert, typ: mitScope(typ, scope) });
  }
  return out;
}

/**
 * Kombiniert die exakten Stammdaten-Anker mit den im Text erkannten PII-Ankern.
 * Die exakten Anker stehen ZUERST → bei gleichem Wert behält `pseudonym.normalizeAnchors`
 * deren Typ (Stammdaten sind verlässlicher als die Heuristik). Reine Funktion.
 * `options.scope` reicht den Fremd-PII-Scope an `piiAnker()` durch (NER-Scoping im
 * Briefkasten-Modus); die exakten Anker bleiben unangetastet (sie tragen ihre eigenen
 * Hierarchie-Scopes bereits).
 * @param {{wert:string,typ?:string}[]} exakteAnker
 * @param {string} text
 * @param {{scope?:string}} [options]
 * @returns {{wert:string,typ:string}[]}
 */
export function kombiniereAnker(exakteAnker, text, { scope } = {}) {
  const exakt = Array.isArray(exakteAnker) ? exakteAnker : [];
  return [...exakt, ...piiAnker(text, { scope })];
}
