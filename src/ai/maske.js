// src/ai/maske.js — Text vor einer KI verdecken (22.12.2026). Reine Rechnung: kein Netz, kein DOM, kein Speicher.
//
// Drei Schichten, in dieser Reihenfolge:
//   1. Ebnen: gleiche Zeichen gleich schreiben (besondere Leerzeichen, unsichtbare Trenner, Bindestriche), fremde Klammern entschärfen.
//   2. BookLedgerPro: eigene Regeln (beschriftete Nummern, Personenkonten, Dateinamen), Stammdaten und Hand-Listen (anker.js, pseudonym.js).
//   3. Der gemeinsame Maskenkern aus Workflow PDF Pro (src/vendor/maskenkern/, byte-gleich mit Pin) über den Rest.
// Danach eine Gegenkontrolle: steht noch ein bekannter Wert im Ergebnis, wird geworfen – der Aufrufer sendet dann nichts.
// Beträge, Daten, Steuersätze und die Konten des Kontenrahmens bleiben lesbar, die Kontierung braucht sie.
//
// Nach außen gibt es nur eine Platzhalter-Form [[TYP_n]] und eine Zuordnung für alle Texte einer Anfrage: gleicher Wert = gleicher
// Platzhalter, verschiedene Werte = verschiedene. Zurück geht es mit reidentify (pseudonym.js), nur auf dem Gerät.

import { maskieren } from '../vendor/maskenkern/ki-kern/maske.mjs';
import { ebnen, dateiNamen, geklebteNamen, nummernFinden, werteVerdecken, wertRe, istAllgemein, istFirma } from '../vendor/maskenkern/pro-copilot-vorbereiten.mjs';
import { tokenize, createRegistry, tokenFuerWert } from './pseudonym.js';
import { istStopp } from './namensmuster.js';

/** Es wird nichts gesendet. Die Meldung nennt nie den Wert. */
export class KiSperre extends Error {
  constructor(grund) { super(grund); this.name = 'KiSperre'; }
}

const R = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Schicht 1. Bindestriche in allen Schreibweisen werden „-“; der Gedankenstrich nur zwischen Ziffern („0171–234“). */
export const glaetten = (t) => ebnen(t).replace(/\r\n?/g, '\n').replace(/[\u2010\u2011\u2012\u2212\ufe63\uff0d]/g, '-').replace(/(?<=\d)[\u2013\u2014](?=\d)/g, '-');
/** Klammern aus fremdem Text sehen aus wie unsere Platzhalter: dann hielte der Kern den Text für schon verdeckt, und der Rückweg setzte Falsches ein. */
export const entschaerfen = (t) => String(t).replace(/⟦/g, '‹').replace(/⟧/g, '›').replace(/\[\[([A-Z][A-Z0-9_]*_\d+)\]\]/g, '‹$1›');

// ── Schicht 2: eigene Regeln. [Typ, Muster, Prüfung]; verdeckt wird Gruppe 1. ─────────────────────────────────────────────────
const ZIFF = (v) => v.replace(/\D/g, '').length;
const L = '(?<![\\p{L}\\p{N}])', TRENN = '[ \\t]*[:.#]?[ \\t]*(?:\\n[ \\t]*)?';
const MONAT = '(?:Jan(?:uar)?|Feb(?:ruar)?|März|Apr(?:il)?|Mai|Juni?|Juli?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Okt(?:ober)?|Nov(?:ember)?|Dez(?:ember)?)';
const DATUM = `(?:\\d{1,2}[ ]?[./-][ ]?\\d{1,2}[ ]?[./-][ ]?(?:\\d{4}|\\d{2})|\\d{4}-\\d{2}-\\d{2}|\\d{1,2}\\.?[ ]*${MONAT}\\.?[ ]*\\d{4})`;
const NUMMER_WERT = '([\\p{L}]{0,4}[ ./-]?\\d[\\p{L}\\p{N}./-]*(?:[ ]\\d[\\p{L}\\p{N}./-]*)*)';
const REGELN = [
  // IBAN in jeder Schreibweise und Gliederung (auch klein, auch über den Zeilenumbruch)
  ['IBAN', new RegExp(`(?<![\\p{L}\\p{N}])([a-z]{2}[ -]?\\d{2}(?:[ \\n-]{0,2}[\\da-z]{4}){3,7}(?:[ \\n-]?[\\da-z]{1,3})?)(?![\\p{L}\\p{N}])`, 'giu'), (v) => ZIFF(v) >= 12 && ibanForm(v)],
  ['GEBURTSDATUM', new RegExp(`${L}(?:geb(?:oren|urtsdatum|urtstag|\\.[- ]?dat(?:um|\\.)?|\\.)?(?:[ ]am)?|date of birth|birthday|dob)${TRENN}(${DATUM})`, 'giu')],
  ['STEUERID', new RegExp(`${L}(?:steuer-?[ ]?id(?:entifikations(?:nummer|nr\\.?)|-?nr\\.?|entnr\\.?)?|identifikationsnummer|id-?nr\\.?|tin)${TRENN}(\\d(?:[ ./-]?\\d){7,12})(?!\\d)`, 'giu')],
  ['STEUERNR', new RegExp(`${L}(?:steuer-?[ ]?(?:nummer|nr\\.?)|st\\.?-?[ ]?nr\\.?)${TRENN}(\\d(?:[ ./-]?\\d){7,13})(?!\\d)`, 'giu')],
  ['USTID', /(?<![\p{L}\p{N}])((?:DE[ .-]?\d{3}[ .-]?\d{3}[ .-]?\d{3}|ATU[ ]?\d{8}))(?![\p{L}\p{N}])/giu],
  // Kunden-, Vertrags-, Mitglieds-, Versicherungs-, Debitorennummern: der ganze Wert hinter der Beschriftung
  ['NUMMER', new RegExp(`${L}(?:kunden|kd|vertrags|vertr|mitglieds|mitgl|versicherungs|versicherten|vers|policen|zähler|personal|pers|patienten|mandats|mandanten|debitor(?:en)?|kreditor(?:en)?|lieferanten|teilnehmer|gläubiger)\\.?-?[ ]?(?:nummer|nr\\.?|no\\.?|kennung|id)${TRENN}${NUMMER_WERT}`, 'giu')],
  // Personenkonten (Debitoren/Kreditoren, 5 bis 9 Stellen). Die vierstelligen Sachkonten des Kontenrahmens bleiben stehen.
  ['PERSONENKONTO', new RegExp(`${L}(?:soll|haben|konto|gegenkonto|kontonummer|kto\\.?|debitor(?:en)?(?:konto)?|kreditor(?:en)?(?:konto)?|personenkonto)${TRENN}(\\d{5,10})(?![\\d.,]*\\d)`, 'giu')],
  // Telefon mit beliebigen Trennern, auch Punkt
  ['TELEFON', new RegExp(`${L}(?:tel(?:efon(?:nummer)?)?|mobil(?:nummer|telefon)?|handy(?:nummer)?|fax|telefax|rufnummer|phone|fon)\\.?${TRENN}(\\(?\\+?\\d[\\d ()./-]{4,20}\\d)`, 'giu'), (v) => ZIFF(v) >= 6],
  ['TELEFON', /(?<![\p{L}\p{N}.,/-])((?:\+\d{2}|0049|0)[ ]?(?:\(0\))?[ ]?1[5-7]\d[ ./-]?\d(?:[ ./-]?\d){5,8})(?![\p{L}\p{N}])/gu],
  // Anschrift: Straße mit Hausnummer (auch ohne Lücke), auch ohne übliche Endung vor PLZ und Ort
  ['ADRESSE', /(?<![\p{L}\p{N}])((?:\p{Lu}[\p{L}.]*[ -]){0,3}\p{Lu}?[\p{L}.-]*(?:straße|strasse|str\.|weg|allee|platz|gasse|ring|damm|ufer|chaussee|stieg|pfad|twiete|kamp|redder)[ ]?\d{1,4}(?:[ ]?[a-z](?!\p{L}))?(?:[ ]?[-/][ ]?\d{1,4}[a-z]?)?)(?![\p{L}\p{N}])/giu, (v) => /^\p{Lu}/u.test(v)],
  ['ADRESSE', /(?<![\p{L}\p{N}])((?:Am|An der|An den|An dem|Im|In der|In den|Auf dem|Auf der|Auf den|Zum|Zur|Hinter der|Hinter dem|Unter den|Vor dem|Bei der|Beim)[ ](?:\p{Lu}[\p{Ll}-]*[ ]){0,2}\p{Lu}[\p{Ll}-]+[ ]\d{1,4}[ ]?[a-z]?)(?=[ ]*(?:[,;|·•\n]|$|\d{5}[ ]\p{Lu}))/gu, (v) => !KEINE_STRASSE.test(v)],
  ['ORT', /(?<![\p{L}\p{N}.,/-])((?:D-)?\d{5}[ ]\p{Lu}[\p{L}.-]+(?:[ ](?:(?:am|an der|bei|im|ob der)[ ])?\p{Lu}[\p{Ll}-]+){0,2})(?![\p{L}\p{N}])/gu, (v) => !KEIN_ORT.test(v)],
  // Wert auf der Zeile (oder den Zeilen) unter einer Namens-Beschriftung
  ['NAME', /(?<![\p{L}])(?:(?:Vor|Nach|Familien|Geburts)name|Name|NAME|Kontoinhaber(?:in)?|Inhaber(?:in)?|Antragsteller(?:in)?|Rechnungsempfänger(?:in)?|Zahlungspflichtige[r]?|Karteninhaber(?:in)?)[ \t]*(?::[ \t]*(?:\n[ \t]*)?|\n[ \t]*)(\p{Lu}[\p{L}'-]+(?:[ ,]{1,2}\p{Lu}[\p{L}'-]+){0,3}(?:\n[ \t]*\p{Lu}[\p{L}'-]+(?=[ \t]*(?:\n|$)))?)/gu, (v) => !v.split(/[\s,]+/).every(istStopp)],
];
/** Beträge („20,00“, „1.234,56 EUR“, „20 EUR“) und ein Datum gleich hinter einem Wort, das wie eine Straße endet („Stellplatz 20,00 EUR“,
 *  „Catering 12.10.2026“): keine Hausnummer, keine Telefonnummer. */
const BETRAG = /(?<![\p{L}\p{N}.,/-])(?:(?:\d{1,3}(?:\.\d{3})+|\d{1,9}),\d{2}(?!\d)|(?:\d{1,3}(?:\.\d{3})+|\d{1,6})(?=[ ]?(?:EUR|Euro|€|CHF|USD)(?!\p{L})))/gu;
const DATUM_NACH_WORT = new RegExp(`(?<=(?:straße|weg|allee|platz|gasse|ring|damm|ufer|stieg|pfad|kamp)[ ])${DATUM}(?!\\d)`, 'giu');
const KEINE_STRASSE = /[ ](?:Anlage|Anlagen|Tabelle|Seite|Zeile|Spalte|Jahr|Jahre|Monat|Quartal|Punkt|Abschnitt|Absatz|Kapitel|Version|Etage|Stock|Position|Pos|Teil|Schritt|Fall|Woche|Kalenderwoche|Höhe|Wert|Betrag|Raum|Zimmer|Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)[ ]\d/u;
const KEIN_ORT = /^(?:D-)?\d{5}[ ](?:EUR|Euro|Stück|Stk|Liter|Kilometer|Kilowatt|Seiten|Kopien|Punkte|Artikel|Blatt|Tonnen|Meter|Einheiten|Minuten|Stunden)(?!\p{L})/u;
function ibanForm(v) { const k = v.replace(/[\s-]/g, ''); return k.length >= 15 && k.length <= 34 && /^[a-z]{2}\d{2}/i.test(k); }

/** Wörter, die in einem Dateinamen lesbar bleiben: Belegarten und gewöhnliche Beleg-Wörter, auch zusammengesetzt („Tankquittung“). */
const DATEI_WORT = /^(?:pdf|png|jpe?g|webp|heic|xml|eml|csv|xlsx|txt|scan|bild|foto|img|image|dokument|datei|seite|teil|kopie|neu|alt|original|unbenannt|belege?|bon|und|von|vom|für|der|die|das|an|zu|zur|zum|mit|nr|no|v|ist)$|(?:rechnung|rechnungen|quittung|beleg|bon|vertrag|bescheid|auszug|schein|gutschrift|mahnung|angebot|miete|strom|gas|wasser|versicherung|gebühr|gebuehr|beitrag|steuer|kosten|lohn|gehalt|material|reparatur|wartung|porto|abrechnung|bestellung|auftrag|erinnerung|kasse|brief)$/i;
/** Ein Dateiname nennt oft Personen ohne jede Anrede. Darum umgekehrt: lesbar bleibt nur, was als Beleg-Wort oder Datum bekannt ist. */
export function dateinameVerdecken(name, merke) {
  return String(name).replace(/[\p{L}\p{M}]+|\d+/gu, (w) => {
    if (/^\d+$/.test(w)) return w.length <= 4 || /^20\d\d(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])$/.test(w) ? w : merke(w, 'NUMMER');
    if (DATEI_WORT.test(w) || istStopp(w) || w.length < 2) return w;
    return merke(w, 'NAME');
  });
}

// ── Zustand einer Anfrage ────────────────────────────────────────────────────────────────────────────────────────────────────────
const PERSON_TYP = /(?:^|_)(?:PERSON|NAME)$/, FIRMA_TYP = /(?:^|_)FIRMA(?:_\d+)?$/;
/**
 * @param {{P:object, anker?:{wert:string,typ?:string,schutz?:boolean}[]}} o  P = SBKIM-Modul 25 (globalThis.SbkimPseudonym)
 * @returns {{verdecke:(text:string, art?:'datei')=>string, map:()=>{token:string,wert:string,typ:string}[]}}
 */
export function maskeBauen({ P, anker = [] }) {
  if (!P || typeof P.pseudonymize !== 'function') throw new KiSperre('Der Baustein zum Verdecken fehlt.');
  if (!Array.isArray(anker)) throw new KiSperre('Die Stammdaten zum Verdecken fehlen.');
  const reg = createRegistry();
  const bekannt = anker.map((a) => ({ ...a, wert: glaetten(a.wert).trim() })).filter((a) => a.wert.length >= 2);
  const schutz = bekannt.filter((a) => a.schutz).map((a) => a.wert).sort((a, b) => b.length - a.length);
  const klein = (s) => s.toLocaleLowerCase('de');
  const istGeschuetzt = (w) => schutz.some((s) => klein(s) === klein(w));
  const namen = bekannt.filter((a) => !a.schutz && !istGeschuetzt(a.wert));
  // Personen (für Teile, Großschreibung, Umstellung) – Firmen nur als Ganzes, sonst wäre „GmbH“ ein Nachname. Eine Anrede gehört nicht zum Namen.
  const personen = [...new Set(namen.filter((a) => PERSON_TYP.test(a.typ || '') && !istFirma(a.wert)).map((a) => a.wert.replace(/^(?:Herrn?|Frau|Familie|Dr\.|Prof\.)[ ]+/u, '').trim()).filter((w) => w.length >= 2))];
  const werte = namen.flatMap((a) => {
    const typ = a.typ || 'ID', aus = [{ wert: a.wert, art: typ }];
    // Eine Anschrift steht auf dem Beleg oft über mehrere Zeilen: ihre Teile gelten auch einzeln.
    if (/ADRESSE$/.test(typ)) for (const teil of a.wert.split(/[,;\n]+/).map((x) => x.trim())) if (teil.length >= 5 && teil !== a.wert) aus.push({ wert: teil, art: typ });
    return aus;
  });
  let kmap = {};           // Zuordnung des Kerns (⟦TYP-n⟧ → Klartext), damit Namen aus einem Text im nächsten gelten
  const reSchutz = schutz.length ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${schutz.map((s) => R(s).replace(/\s+/g, '\\s+')).join('|')})(?![\\p{L}\\p{N}])`, 'gu') : null;

  function verdecke(roh, art) {
    if (roh == null || !String(roh).trim()) return String(roh ?? '');
    const marken = [];     // ⟦m1⟧ … = schon verdeckt, ⟦f1⟧ … = darf bleiben; so sieht keine spätere Regel hinein
    const frei = [];
    const merke = (wert, typ) => { marken.push(tokenFuerWert(reg, aufloesen(wert), typ)); return `⟦m${marken.length}⟧`; };
    const klar = new Map();   // Platzhalter → Klartext (für verschachtelte Treffer)
    const aufloesen = (w) => String(w).replace(/⟦([mf])(\d+)⟧/g, (x, a, n) => (a === 'f' ? frei[n - 1] : (klar.get(marken[n - 1]) ?? reg.entries.find((e) => e.token === marken[n - 1])?.wert)) ?? x);
    let t = entschaerfen(glaetten(roh));
    if (reSchutz) t = t.replace(reSchutz, (m) => { frei.push(m); return `⟦f${frei.length}⟧`; });
    for (const re of [BETRAG, DATUM_NACH_WORT]) t = t.replace(re, (m) => { frei.push(m); return `⟦f${frei.length}⟧`; });
    // Schicht 2
    for (const [typ, re, pruef] of REGELN) {
      t = t.replace(re, (ganz, w) => {
        if (w === undefined || /⟦/.test(w) || (pruef && !pruef(w))) return ganz;
        const i = ganz.lastIndexOf(w); return ganz.slice(0, i) + merke(w.trim(), typ) + ganz.slice(i + w.trimEnd().length);
      });
    }
    t = werteVerdecken(t, werte, merke);
    // Stammdaten, Hand-Listen und Muster wie bisher (pseudonym.js: längster Treffer zuerst, nur ganze Wörter)
    t = tokenize(t, namen, { registry: reg, wortgrenze: true }).text.replace(/\[\[[A-Z][A-Z0-9_]*_\d+\]\]/g, (tok) => { marken.push(tok); return `⟦m${marken.length}⟧`; });
    t = geklebteNamen(dateiNamen(nummernFinden(t, merke), merke), personen, (m) => merke(m, 'NAME'));
    if (art === 'datei') t = t.split(/(⟦[mf]\d+⟧)/).map((x, i) => (i % 2 ? x : dateinameVerdecken(x, merke))).join('');
    else {
      // Schicht 3: der gemeinsame Kern
      const r = maskieren(P, t, { personen, stellen: [], nieVerdecken: schutz }, kmap);
      if (r.schonPseudonymisiert) throw new KiSperre('Der Text sieht aus, als wäre er schon verdeckt.');
      if (r.leck) throw new KiSperre('Eine Angabe ließ sich nicht sicher verdecken.');
      kmap = Object.fromEntries(Object.entries(r.map).map(([k, w]) => [k, aufloesen(w)]));
      t = r.text.replace(/^⟦PSEUDONYMISIERT[^⟧]*⟧\n?/, '').replace(/⟦([A-Z][A-Z0-9_]*)-\d+⟧/g, (tok, typ) => {
        if (!(tok in kmap)) throw new KiSperre('Ein Platzhalter ist unbekannt.');
        return tokenFuerWert(reg, kmap[tok], typ);
      });
    }
    const aus = t.replace(/⟦m(\d+)⟧/g, (x, n) => marken[n - 1] ?? x).replace(/⟦f(\d+)⟧/g, (x, n) => frei[n - 1] ?? x);
    if (/[⟦⟧]/.test(aus)) throw new KiSperre('Ein Platzhalter blieb offen.');
    return aus;
  }

  /** Gegenkontrolle über alles, was hinausginge: bekannte Werte und alles schon Verdeckte darf nirgends mehr stehen. */
  function pruefe(text) {
    let t = String(text).replace(/\[\[[A-Z][A-Z0-9_]*_\d+\]\]/g, ' ■ '); if (reSchutz) t = t.replace(reSchutz, ' ■ ');
    for (const w of [...werte.map((x) => x.wert), ...reg.entries.map((e) => e.wert)]) {
      if (w.length < 4 || istAllgemein(w) || istGeschuetzt(w)) continue;
      const re = wertRe(w); if (re && re.test(t)) throw new KiSperre('Eine bekannte Angabe wäre lesbar geblieben.');
    }
  }
  return { verdecke, pruefe, map: () => reg.entries.slice(), stand: () => reg.entries.length };
}

/** Nach dem Verdecken kürzen, nie mitten in einem Platzhalter. */
export function kuerzen(text, max) {
  if (!max || text.length <= max) return text;
  let t = text.slice(0, max); const auf = t.lastIndexOf('[['), zu = t.lastIndexOf(']]');
  if (auf > zu) t = t.slice(0, auf); else if (t.endsWith('[')) t = t.slice(0, -1);
  return t;
}

// ── Bausteine einer Nachricht: was im Quelltext fest steht, bleibt; alles Eingesetzte gilt als Angabe und wird verdeckt. ──────────
const FEST = Symbol('fest'), DATEN = Symbol('daten');
/** Nur für Texte aus dem Programm selbst (Kontenrahmen, Rechtsregeln, Summen) – nie für etwas, das jemand eingegeben hat. */
export const fest = (text) => ({ [FEST]: true, text: String(text ?? '') });
/** Angabe mit Zusatz: max = Zeichen nach dem Verdecken, art 'datei' = Dateiname. */
export const daten = (text, { max = 0, art = '' } = {}) => ({ [DATEN]: true, text: String(text ?? ''), max, art });
/** ki`Frage: ${frage}` → { content, teile }. content ist der unverdeckte Text (nur für Anzeige und Proben), gesendet werden die teile. */
export function ki(fester, ...werte) {
  const teile = [];
  const rein = (w) => {
    if (Array.isArray(w)) { w.forEach(rein); return; }
    if (w && w.teile) { teile.push(...w.teile); return; }
    teile.push(w && (w[FEST] || w[DATEN]) ? w : daten(w));
  };
  fester.forEach((f, i) => { if (f) teile.push(fest(f)); if (i < werte.length) rein(werte[i]); });
  return { content: teile.map((x) => (x.max ? x.text.slice(0, x.max) : x.text)).join(''), teile };
}
export const istFest = (x) => Boolean(x && x[FEST]);
/** Alle Angaben einer Nachricht. Eine Nutzer-Nachricht ohne teile gilt ganz als Angabe. */
export const teileVon = (m) => (Array.isArray(m.teile) ? m.teile.map((x) => (x && (x[FEST] || x[DATEN]) ? x : daten(x))) : [m.role === 'system' ? fest(m.content) : daten(m.content)]);

/**
 * Nachrichten verdecken. Zwei Durchgänge: im ersten lernt die Maske alle Namen, im zweiten wird mit diesem Wissen neu verdeckt – sonst stünde
 * ein Name lesbar im ersten Text, den erst der letzte als Namen verrät. Wirft KiSperre, wenn etwas unsicher ist.
 * @returns {{nachrichten:{role:string,content:string}[], daten:string[], map:{token:string,wert:string,typ:string}[]}}
 */
export function nachrichtenVerdecken(nachrichten, o) {
  const m = maskeBauen(o);
  const lauf = () => nachrichten.map((n) => ({ role: n.role, teile: teileVon(n).map((x) => (istFest(x) ? { fest: true, text: x.text } : { text: m.verdecke(x.text, x.art), max: x.max })) }));
  let aus = lauf();
  for (let i = 0, vor = 0; i < 3 && m.stand() !== vor; i++) { vor = m.stand(); aus = lauf(); }
  const angaben = [];
  const fertig = aus.map((n) => ({ role: n.role, content: n.teile.map((x) => {
    if (x.fest) return x.text;
    m.pruefe(x.text); const t = kuerzen(x.text, x.max); angaben.push(t); return t;
  }).join('') }));
  return { nachrichten: fertig, daten: angaben, map: m.map() };
}
