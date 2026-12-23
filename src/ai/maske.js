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
import { ebnen, suchform, strassenVorab, dateiNamen, geklebteNamen, nummernFinden, kontaktFinden, namenAmAnschriftfeld, werteVerdecken, wertRe, istAllgemein, istFirma } from '../vendor/maskenkern/pro-copilot-vorbereiten.mjs';
import { tokenize, createRegistry, tokenFuerWert } from './pseudonym.js';
import { belegZahlen } from './ner.js';
import { istWarenwort } from './waren.js';
import { istStopp, istFachwort, istSachwort, istBelegwort, istStelle, istSatzwort, istNieName } from './namensmuster.js';
import * as Fassung32 from '../netz/maske.js';

/** Es wird nichts gesendet. Die Meldung nennt nie den Wert. */
export class KiSperre extends Error {
  constructor(grund) { super(grund); this.name = 'KiSperre'; }
}

const R = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Schicht 1. Vollbreite und arabische Ziffern werden 0–9, besondere Zeilenwechsel „\n“ (suchform). Bindestriche in allen Schreibweisen werden „-“; der Gedankenstrich nur ohne Leerzeichen („0171–234“, „Kunden–Nr.“). */
export const glaetten = (t) => suchform(ebnen(t)).replace(/\r\n?/g, '\n').replace(/[\u2010\u2011\u2012\u2212\ufe63\uff0d]/g, '-').replace(/(?<=[\p{L}\p{N}])[\u2013\u2014](?=[\p{L}\p{N}])/gu, '-');
/** Klammern aus fremdem Text sehen aus wie unsere Platzhalter: dann hielte der Kern den Text für schon verdeckt, und der Rückweg setzte Falsches ein. */
export const entschaerfen = (t) => String(t).replace(/⟦/g, '‹').replace(/⟧/g, '›').replace(/\[\[([A-Z][A-Z0-9_]*_\d+)\]\]/g, '‹$1›');

// ── Schicht 2: eigene Regeln. [Typ, Muster, Prüfung]; verdeckt wird Gruppe 1. ─────────────────────────────────────────────────
const ZIFF = (v) => v.replace(/\D/g, '').length;
const L = '(?<![\\p{L}\\p{N}])', TRENN = '[ \\t]*[:.#]?[ \\t]*(?:\\n[ \\t]*)?';
const MONAT = '(?:Jan(?:uar)?|Feb(?:ruar)?|März|Apr(?:il)?|Mai|Juni?|Juli?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Okt(?:ober)?|Nov(?:ember)?|Dez(?:ember)?)';
const DATUM = `(?:\\d{1,2}[ ]?[./-][ ]?\\d{1,2}[ ]?[./-][ ]?(?:\\d{4}|\\d{2})|\\d{4}-\\d{2}-\\d{2}|\\d{1,2}\\.?[ ]*${MONAT}\\.?[ ]*\\d{4})`;
const ENDEN = ['straße', 'strasse', 'str\\.', 'weg', 'allee', 'platz', 'gasse', 'ring', 'damm', 'ufer', 'chaussee', 'stieg', 'pfad', 'twiete', 'kamp', 'redder'];
const STRASSENENDE = ENDEN.flatMap((e) => [e, e[0].toUpperCase() + e.slice(1), e.toUpperCase()]).join('|');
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
  // ohne Beschriftung: mit Ländervorwahl („+49 (0) 4321 987654“), Vorwahl in Klammern, mit Strich oder in Zweiergruppen, in einem Stück
  ['TELEFON', /(?<![\p{L}\p{N}.,/-])((?:\+[1-9]\d{0,2}|00(?:4[013-9]|3[0-469]|42[01]|35[0-9]|33|1))(?:[ ./()-]{0,3}\d){6,12}(?:[ ]?-[ ]?\d{1,4})?)(?![\p{L}\p{N}]|[.,]\d)/gu],
  ['TELEFON', /(?<![\p{L}\p{N}])(\(0\d{1,5}\)[ ./-]{0,3}\d(?:[ ./-]{0,2}\d){3,9}(?:[ ]?-[ ]?\d{1,4})?)(?![\p{L}\p{N}]|[.,]\d)/gu],
  ['TELEFON', /(?<![\p{L}\p{N}.,/-])(0[1-9]\d{1,4}[ ]?[-/][ ]?\d{5,9}(?:[ ]?-[ ]?\d{1,4})?|0(?:[ ]\d{2}){1,2}[ ]?[-/][ ]?\d{2}(?:[ ]\d{2}){1,3})(?![\p{L}\p{N}]|[.,]\d)/gu],
  ['TELEFON', /(?<![\p{L}\p{N}.,/-]|(?:nummer|nr\.?|code|EAN)[ ]?:?[ ]?)(0[1-9]\d{8,10})(?![\p{L}\p{N}]|[.,]\d)/giu],
  // Anschrift: Straße mit Hausnummer (auch ohne Lücke), auch ohne übliche Endung vor PLZ und Ort
  // (ohne i-Schalter: mit ihm träfe \p{Lu} auch Kleinbuchstaben und die Regel nähme den Satz davor mit)
  ['ADRESSE', new RegExp(`(?<![\\p{L}\\p{N}])((?:\\p{Lu}[\\p{L}.]*[ -]){0,3}(?:\\p{Lu}[\\p{L}.-]*?)?(?:${STRASSENENDE})[ ]?\\d{1,4}(?:[ ]?[a-zA-Z](?!\\p{L}))?(?:[ ]?[-/][ ]?\\d{1,4}[a-zA-Z]?)?)(?![\\p{L}\\p{N}])`, 'gu'), (v) => /^\p{Lu}/u.test(v), ohneBelegwort],
  // „Straße des 17. Juni 5“, „Ufer der Einheit 9“: das Straßenwort steht vorn (auch vor einem Monat: „Straße des Friedens 66 Oktober“)
  ['ADRESSE', /(?<![\p{L}\p{N}])((?:Straße|Strasse|STRASSE|Platz|Allee|Weg|Ufer|Ring)[ ](?:des|der|vom|von|zum|zur)[ ](?:\d{1,2}\.[ ]?)?\p{Lu}[\p{L}-]+(?:[ ]\p{Lu}[\p{L}-]+){0,2}[ ]?\d{1,3}(?:[ ]?[a-zA-Z](?!\p{L}))?(?:[ ]?[-/][ ]?\d{1,3}[a-zA-Z]?)?)(?![\p{L}\p{N}]|[.,:]\d)/gu],
  // „Alter Markt 5“, „Am Alten Markt 3“ auch mitten im Satz – nicht „Alte Schule 3 Stück“
  ['ADRESSE', /(?<![\p{L}\p{N}])((?:(?:Am|An der|An dem|Im|In der|Auf dem|Auf der|Zum|Zur)[ ])?(?:Alt|Neu|Groß|Klein|Ober|Unter|Hoh|Lang|Breit|Kurz)e[rnsm]?[ ](?:Markt|Hof|Graben|Wall|Steig|Kirchplatz|Kirche|Mühle|Rathaus|Bahnhof|Hafen|Berg|Park|Tor|Brücke|Schule|Post|Feld|Gasse|Weide|Dorfstraße)[ ](?:Nr\.?[ ])?\d{1,3}[a-z]?)(?![\p{L}\p{N}]|[.,:]\d|[ ]?(?:€|%|EUR|Euro|Uhr|km|m²|qm|Stück|Stk|Pakete?|Briefe?|Kartons?|Artikel|Seiten?|Blatt|Karten?|Tage?n?|Wochen?|Monate?n?|Jahre?n?|Stunden?|Personen|x)(?!\p{L}))/gu],
  ['ADRESSE', /(?<![\p{L}\p{N}])((?:Am|An der|An den|An dem|Im|In der|In den|Auf dem|Auf der|Auf den|Zum|Zur|Hinter der|Hinter dem|Unter den|Vor dem|Bei der|Beim)[ ](?:\p{Lu}[\p{Ll}-]*[ ]){0,2}\p{Lu}[\p{Ll}-]+[ ]\d{1,4}[ ]?[a-z]?)(?=[ ]*(?:[,;|·•\n]|$|\d{5}[ ]\p{Lu}))/gu, (v) => !KEINE_STRASSE.test(v)],
  ['ORT', /(?<![\p{L}\p{N}.,/-])((?:D-)?\d{5}[ ]\p{Lu}[\p{L}.-]+(?:[ ](?:(?:am|an der|bei|im|ob der)[ ])?\p{Lu}[\p{Ll}-]+){0,2})(?![\p{L}\p{N}])/gu, (v) => !KEIN_ORT.test(v) && !istWarenwort(v.split(' ')[1] ?? '')],
  // Wert auf der Zeile (oder den Zeilen) unter einer Namens-Beschriftung, höchstens bis zum nächsten Feld („Nachname: … Vorname: …“)
  ['NAME', /(?<![\p{L}])(?:(?:Vor|Nach|Familien|Geburts)name|Name|NAME|Kontoinhaber(?:in)?|Inhaber(?:in)?|Antragsteller(?:in)?|Rechnungsempfänger(?:in)?|Zahlungspflichtige[r]?|Karteninhaber(?:in)?)[ \t]*(?::[ \t]*(?:\n[ \t]*)?|\n[ \t]*)((?![\p{L}'-]+[ ]?:)\p{Lu}[\p{L}'-]+(?:[ ,]{1,2}(?![\p{L}'-]+[ ]?:)\p{Lu}[\p{L}'-]+){0,3}(?:\n[ \t]*\p{Lu}[\p{L}'-]+(?=[ \t]*(?:\n|$)))?)/gu, (v) => !v.split(/[\s,]+/).every(istStopp),
    // „Name: Mara Testfeld⏎Rechnung“: das Belegwort in der nächsten Zeile gehört nicht zum Namen
    (v) => { const [a, b] = v.split(/\n\s*/); return b && /[ ,]/.test(a) && (istStopp(b) || istBelegwort(b)) ? a : v; }],
];
// Nur in der neuen Fassung (0.1.33): Vorwahl in Zweiergruppen und Klammer, sieben bis elf Ziffern am Stück hinter „Rückruf“ oder „erreichbar unter“
const REGELN_NEU = [
  // „Geburts Datum: …“, „Geboren Datum …“, auch mit Strich oder Umbruch dazwischen
  ['GEBURTSDATUM', new RegExp(`${L}geb(?:urts?|oren)(?:[ ]am)?[ \\n.:-]{1,3}datum${TRENN}(${DATUM})`, 'giu')],
  ['TELEFON', /(?<![\p{L}\p{N}])(\(0(?:[ ]\d{1,2}){1,3}\)[ ./-]{0,3}\d(?:[ ./-]{0,2}\d){3,9}(?:[ ]?-[ ]?\d{1,4})?)(?![\p{L}\p{N}]|[.,]\d)/gu],
  ['TELEFON', new RegExp(`${L}(?:rückruf|rueckruf|anruf|(?:telefonisch|tel\\.?)?[ ]?erreichbar unter|durchwahl)${TRENN}(0[1-9]\\d{5,10})(?![\\p{L}\\p{N}]|[.,]\\d)`, 'giu')],
  ...REGELN,
];
/** Bestellmengen sind keine Postleitzahl und keine Hausnummer: „10000 Aufkleber“, „Schild Mooskamp 2 Stück“ → [[ab, bis]], was lesbar bleibt. Freigegeben werden nur Gegenstände, die
 *  kein Nachname sind – keine Farben, keine Eigenschaften, nichts auf „-schild“ (unabhängige Prüfung 23.12.2026: „1 Schwarz Peter 45,00“ wurde lesbar) –, und nur, wenn dahinter kein weiteres
 *  großes Wort steht, das ein Name sein könnte. Bei „… 2 Stück“ bleibt nur die Zahl lesbar. */
const GEGENSTAND = /^(?:Aufkleber|Sticker|Etiketten?|Flyer|Plakate?|Poster|Visitenkarten?|Postkarten?|Broschüren?|Prospekte?|Tassen|T-Shirts|Shirts|Hoodies|Poloshirts|Rollups?|Schilder|Folien|Stofftaschen|Kugelschreiber|Briefumschläge|Briefbögen)$|^\p{Lu}\p{Ll}{2,}(?:aufkleber|etiketten|flyer|plakate|poster|visitenkarten|postkarten|broschüren|prospekte|tassen|shirts|schilder|folien)$/u;
const MENGE_WARE = /(?<![\p{L}\p{N}.,/-])(\d{1,6})([ ])(\p{Lu}\p{L}+)(?![\p{L}\p{N}-])(?=([ \t]+\p{Lu}[\p{L}'’-]+)?)/gu, WARE_NAME_MENGE = /(?<![\p{L}\p{N}-])(\p{Lu}\p{L}+)([ ]\p{Lu}[\p{L}'’-]+[ ])(\d{1,6})(?=[ ]?(?:Stück|Stk|St\.))/gu;
// istNachname: „Frau Levke Schilder … Wohnung 4 Schilder“ – heißt im selben Text jemand so, ist es keine Ware
function mengenStellen(t, istNachname) {
  const aus = [];
  for (const m of t.matchAll(MENGE_WARE)) if (GEGENSTAND.test(m[3]) && !istNachname(m[3]) && !(m[4] && !istNieName(m[4].trim()) && !GEGENSTAND.test(m[4].trim())) && !NUMMER_DAVOR.test(t.slice(Math.max(0, m.index - 60), m.index))) aus.push([m.index, m.index + m[1].length], [m.index + m[1].length + 1, m.index + m[0].length]);
  for (const m of t.matchAll(WARE_NAME_MENGE)) if (istWarenwort(m[1])) aus.push([m.index + m[0].length - m[3].length, m.index + m[0].length]);
  return aus.sort((a, b) => a[0] - b[0]);
}
/** Zwei Namen nebeneinander, beide ganz groß, allein auf der Zeile: „JORIN MOOSKAMP        SWANTJE QUITTJER“. Nur, wenn in den drei Zeilen davor oder danach etwas auf Personen
 *  hinweist – sonst wären es auch zwei Warenspalten („BIO MILCH    ROGGEN BROT“). */
const PERSONEN_NAH = /(?<!\p{L})(?:unterschrift(?:en)?|unterzeichne\p{L}*|gez\.|gezeichnet|(?:ver)?mieter(?:in|innen)?|(?:konto)?inhaber(?:in|innen)?|eheleute|ehepaar|ehepartner|bevollmächtigte[rn]?|vertragspartner|auftraggeber(?:in)?|auftragnehmer(?:in)?|(?:ver)?käufer(?:in)?|teilnehmer|anwesend|ort,[ ]?datum|datum,[ ]?ort)(?!\p{L})/iu;
// „Name“ allein kann auch über einer Artikelliste stehen: dann zählt es nur ohne Artikel, Menge oder Preis in der Nähe
const NAME_NAH = /(?<!\p{L})namen?(?!\p{L})/iu, POSTEN_NAH = /(?<!\p{L})(?:artikel\p{L}*|menge|anzahl|(?:einzel|gesamt|stück)?preis|ware|bezeichnung|pos(?:ition)?|stück|stk)(?!\p{L})/iu;
const personenNah = (x) => PERSONEN_NAH.test(x) || (NAME_NAH.test(x) && !POSTEN_NAH.test(x));
const GROSSNAME = "\\p{Lu}[\\p{Lu}'’-]+(?:[ ]\\p{Lu}[\\p{Lu}'’-]+){1,2}", ZWEI_GROSSE = new RegExp(`^([ \\t]*)(${GROSSNAME})([ ]{3,}|[ ]*\\t[ \\t]*)(${GROSSNAME})(?=[ \\t]*$)`, 'gmu');
const HAUS_UEBER_ORT = /(?<=^[ \t]*)(\p{Lu}[\p{L}-]{2,}(?:[ ]\p{L}[\p{L}-]*){0,2})[ ]\d{1,3}[ ]?[a-z]?(?=[ \t]*\n[ \t]*(?:D-)?\d{5}[ ](\p{Lu}[\p{L}-]+))/gmu;
const KEIN_HAUS = /^(?:menge|anzahl|stück|filiale|tisch|halle|pumpe|säule|schalter|terminal|kundencenter|team|abteilung|artikel|pos(?:ition)?|\p{L}*zeitraum)$/iu;
/** Dateiname mitten im Text („Anhang: Brief_Mara_Testfeld_2026.pdf“): lesbar bleiben nur Belegwörter und Daten, wie beim Dateinamen selbst */
const DATEI_IM_TEXT = /(?<![\p{L}\p{N}_.@/\\⟧-])(?=[\p{L}\p{N}⟦])(?:⟦[mf]\d+⟧|[\p{L}\p{M}\p{N}_()+.-]){1,160}\.(?:pdf|jpe?g|png|webp|heic|tiff?|docx?|xlsx?|odt|csv|txt|eml|msg|zip)(?![\p{L}\p{N}_])/giu;
/** Beträge („20,00“, „1.234,56 EUR“, „20 EUR“) und ein Datum gleich hinter einem Wort, das wie eine Straße endet („Stellplatz 20,00 EUR“,
 *  „Catering 12.10.2026“): keine Hausnummer, keine Telefonnummer. */
const BETRAG = /(?<![\p{L}\p{N}.,/-])(?:(?:\d{1,3}(?:\.\d{3})+|\d{1,9}),\d{2}(?!\d)|(?:\d{1,3}(?:\.\d{3})+|\d{1,6})(?=[ ]?(?:EUR|Euro|€|CHF|USD)(?!\p{L})))/gu;
/** Beschriftung gleich davor („Tel.“, „Kunden-Nr.“, „Konto“): dann ist es keine Summe, auch wenn es so aussieht („Kundennummer 4.711,99“). */
const NUMMER_DAVOR = new RegExp(`(?<!\\p{L})(?:\\p{L}*-?[ ]?(?:nummern?|nr|no|kennung)|tel(?:efon)?|mobil|handy|(?:tele)?fax|fon|phone|(?:rück|an)?ruf|durchwahl|unter|(?:gegen|personen|debitor(?:en)?|kreditor(?:en)?|bank|spar|giro|vertrags)?konto|kto|kunden?|kundin|kd|debitor|kreditor|mitglied|versicherte[rn]?|iban|id|aktenzeichen|az|(?:personal|dienst|mitglieds)?ausweis)\\.?(?:${TRENN}|[ \\t]*[=–-][ \\t]*)$`, 'iu');
/** Steht ein bekannter Wert an der Stelle [ab, bis) nur zufällig in einem Betrag? „1.234,56“ ist nicht die gespeicherte Nummer 123456. Sicher ist das nur mit Cent, und nur wenn
 *  der Betrag einen Tausenderpunkt hat oder der Wert ihn ganz ausfüllt. „471199,20“ kann eine Kundennummer mit Komma dahinter sein. */
const nurBetrag = (b, ab, bis, davor = '') => /,\d{2}$/.test(b[0]) && ab >= b.index && bis <= b.index + b[0].length && (b[0].includes('.') || (ab === b.index && bis === b.index + b[0].length)) && !NUMMER_DAVOR.test(davor.slice(-60));   // zuletzt: die teuerste Frage nur, wenn alles andere passt
const DATUM_NACH_WORT = new RegExp(`(?<=(?:straße|weg|allee|platz|gasse|ring|damm|ufer|stieg|pfad|kamp)[ ])${DATUM}(?!\\d)`, 'giu');
/** Rechnungs- und Belegnummern in der üblichen Form mit Jahreszahl („RE-2026-0815“; andere Kürzel nur hinter der Beschriftung „Auftragsnummer A-2026-44“):
 *  sie benennen den Beleg, nicht die Person. Steht eine solche Nummer in den Stammdaten oder Hand-Listen, wird sie trotzdem verdeckt. */
const BELEGNR = /(?<![\p{L}\p{N}./-])(?:(?:RE|RG|RNR|GS|INV|LS|AB|AN)|(?<=(?:Rechnungs?|Beleg|Auftrags|Angebots?|Bestell|Lieferschein|Gutschrifts?)-?[ ]?(?:nummer|nr\.?|Nummer|Nr\.?)[ ]?:?[ ]?)[A-Z]{1,4})[-\/ ]?(?:19|20)\d{2}[-\/]?\d{1,6}(?![\p{L}\p{N}]|[./-]\d)/gu;
const KEINE_STRASSE = /[ ](?:Anlage|Anlagen|Tabelle|Seite|Zeile|Spalte|Jahr|Jahre|Monat|Quartal|Punkt|Abschnitt|Absatz|Kapitel|Version|Etage|Stock|Position|Pos|Teil|Schritt|Fall|Woche|Kalenderwoche|Höhe|Wert|Betrag|Raum|Zimmer|Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)[ ]\d/u;
const KEIN_ORT = /^(?:D-)?\d{5}[ ](?:EUR|Euro|Stück|Stk|Liter|Kilometer|Kilowatt|Seiten|Kopien|Punkte|Artikel|Blatt|Tonnen|Meter|Einheiten|Minuten|Stunden)(?!\p{L})/u;
/** Sehr lange Bindestrich-Ketten („Ab-Ab-Ab-…“, etwa eine Trennlinie aus der Texterkennung): an ihnen rechnet die Straßen-Regel des gepinnten Kerns mit
 *  jedem Strich doppelt so lange. Ab zwölf Strichen geht die Kette als Ganzes verdeckt hinaus, der Kern sieht sie nicht. */
const GROSSE_FOLGE = /(?<![\p{L}\p{N}])\p{Lu}[\p{L}.-]*(?: \p{Lu}[\p{L}.-]*)*/gu, KETTE_AB = 12;
const kettenVerdecken = (t, merke) => t.replace(GROSSE_FOLGE, (m) => (m.split('-').length > KETTE_AB ? merke(m, 'WORT') : m));
/** „Miete Lange Str. 4“: Sachwörter vor der Straße bleiben lesbar. Vor „Straße 4“ oder „Platz 4“ allein wird nichts abgetrennt. */
function ohneBelegwort(v) {
  let w = v;
  for (;;) { const m = /^(\p{L}+)[ ](?=\p{Lu})/u.exec(w); if (!m || !istSachwort(m[1])) return w; const rest = w.slice(m[0].length); if (new RegExp(`^(?:${STRASSENENDE})[ ]?\\d`, 'iu').test(rest)) return w; w = rest; }
}
function ibanForm(v) { const k = v.replace(/[\s-]/g, ''); return k.length >= 15 && k.length <= 34 && /^[a-z]{2}\d{2}/i.test(k); }

// ── Tabellen: die Kopfzeile sagt, was in den Spalten steht. Der Wert allein („03.04.1980“, „Lena“, „Li“) verrät es nicht. ───────────
const SPALTE = [
  ['NAME', /^(?:(?:vor|nach|familien|geburts|ruf|zu)?name(?:n)?(?: de[rs] \p{L}+)?|(?:kunden|mieter|mitarbeiter|patienten|mitglieder|teilnehmer)name|name,? vorname|vor- und nachname|kunde|kundin|kundenname|mieter(?:in)?|vermieter(?:in)?|mitarbeiter(?:in)?|arbeitnehmer(?:in)?|(?:konto)?inhaber(?:in)?|empfänger(?:in)?|auftraggeber(?:in)?|ansprechpartner(?:in)?|person|patient(?:in)?|mandant(?:in)?|teilnehmer(?:in)?|mitglied)$/iu],
  ['GEBURTSDATUM', /^(?:geb(?:urts)?[-. ]*(?:datum|dat\.?|tag)?\.?|geboren(?: am)?)$/i],
  ['ADRESSE', /^(?:straße|strasse|str\.|anschrift|adresse|wohnanschrift|hausnr\.?|hausnummer)$/i],
  ['ORT', /^(?:plz|postleitzahl|ort|wohnort|plz[ /]*ort)$/i],
  ['NUMMER', /^(?:(?:kunden|kd|personal|pers|mitglieds|versicherungs|sv|rv|vertrags|steuer)[-. ]*(?:nr\.?|nummer|id)|steuer-?id|idnr\.?|iban|kontonummer|konto-?nr\.?)$/i],
  ['TELEFON', /^(?:tel(?:efon)?\.?(?:nummer)?|mobil|handy|fax)$/i], ['EMAIL', /^e?-?mail(?:adresse)?$/i],
];
const WARE = /^(?:pos(?:ition)?\.?|artikel(?:-?nr\.?|nummer)?|menge|anzahl|stück(?:zahl)?|einheit|einzelpreis|e-?preis|gesamtpreis|preis|bezeichnung|ware|produkt)$/i;
const SONST = /^(?:nr\.?|lfd\.?(?: nr\.?)?|datum|betrag|summe|lohn|gehalt|brutto|netto|stunden|miete|steuer|konto|soll|haben|text|zweck|verwendungszweck|status|bemerkung|von|bis|monat|jahr|abteilung|beruf|eintritt|austritt)$/i;
const SUMMENZEILE = /^(?:Zwischen|Gesamt|End)?summe:?$/i;
const ALLE_DATEN = new RegExp(DATUM, 'giu');
export function tabellenVerdecken(text, merke) {
  const zeilen = text.split('\n');
  // Überschrift ohne Anführungszeichen, Stern, Klammerzusatz („"Name"“, „Name*“, „Geburtsdatum (TT.MM.JJJJ)“)
  const rein = (z) => z.trim().replace(/^["'„]+|["'“*:]+$/g, '').replace(/[ ]*\([^)]*\)$/, '').trim();
  const typVon = (z) => (SPALTE.find(([, re]) => re.test(rein(z))) || [''])[0];
  const bekannteSpalte = (z) => Boolean(typVon(z)) || WARE.test(rein(z)) || SONST.test(rein(z));
  for (let i = 0; i + 1 < zeilen.length; i++) {
    const kopf = zeilen[i]; if (!kopf.trim() || /\d/.test(kopf)) continue;
    // Bei deutlichem Trenner reicht eine persönliche Überschrift, wenn die nächste Zeile ebenso viele Zellen hat (fremde Überschriften sind erlaubt);
    // bei Komma und einfachem Leerzeichen, die auch in Sätzen stehen, müssen alle Überschriften bekannt sein.
    // Leere Randzellen zählen mit: bei Tabulator und Strich werden nur Leerzeichen am Rand abgenommen
    const rand = (z, t) => (/\t|\|/.test(t.source.replace('\\t', '\t')) ? z.replace(/^[ ]+|[ \r]+$/g, '') : z.trim());
    const zellen = (z, t) => rand(z, t).split(t);
    const gleichViele = (a, b, t) => Math.abs(zellen(a, t).length - zellen(b, t).length) <= (t.source === '[ ]{2,}' ? 0 : 1);   // eine Randzelle darf fehlen
    const naechste = zeilen.slice(i + 1).find((z) => z.trim() && !/^[\s|+=-]*$/.test(z)) || '';
    const trenner = [/\t/, /;/, /\|/, /[ ]{2,}/, /,/, /[ ]/].find((t, n) => { const z = zellen(kopf, t).filter((x) => x.trim());
      return z.length >= 2 && z.some(typVon) && (z.every(bekannteSpalte) || (n < 4 && t.test(naechste) && gleichViele(naechste, kopf, t))); });
    if (!trenner) continue;
    const g = new RegExp('(' + trenner.source + ')', 'u'), ware = zellen(kopf, trenner).some((x) => WARE.test(rein(x)));
    const einzugVon = (z) => (/^[ ]*/.exec(z))[0];
    const teile = (z) => z.slice(einzugVon(z).length).split(g);     // Zellen auf den geraden, Trenner auf den ungeraden Plätzen
    // „Name“ in einer Warenliste meint den Artikel
    const spalten = teile(kopf).filter((_, k) => k % 2 === 0).map((x) => (ware && /^name$/i.test(rein(x)) ? '' : typVon(x)));
    if (!spalten.some(Boolean)) continue;
    const zahlKopf = spalten.length, geb = spalten.filter((x) => x === 'GEBURTSDATUM').length;
    // Eine oder zwei Leerzeilen (Texterkennung) beenden die Tabelle nicht, wenn danach bei deutlichem Trenner wieder ebenso viele Zellen stehen
    const deutlich = !['[ ]', ','].includes(trenner.source);
    const weiter = (j) => { let k = j; while (k < zeilen.length && k < j + 3 && !zeilen[k].trim()) k++; return k < zeilen.length && zeilen[k].trim() && (k === j || (deutlich && trenner.test(zeilen[k]) && gleichViele(zeilen[k], kopf, trenner))) ? k : -1; };
    for (let j = weiter(i + 1); j >= 0; j = weiter(j + 1)) {
      const t = teile(zeilen[j]), n = Math.ceil(t.length / 2), einzug = einzugVon(zeilen[j]);
      if (n < 2) break;
      const leer = trenner.source === '[ ]' || trenner.source === '[ ]{2,}';
      if (!leer || n === zahlKopf) {
        zeilen[j] = einzug + t.map((x, k) => { const typ = k % 2 ? '' : spalten[k / 2], w = x.trim().replace(/^["']|["']$/g, ''); return typ && /[\p{L}\p{N}]/u.test(w) && !/⟦/.test(w) && !SUMMENZEILE.test(w) ? x.replace(w, () => merke(w, typ)) : x; }).join('');
      } else {
        // Leerzeichen trennen nicht sicher („Lena Maria Kowalzik 03.04.1980“): Geburtsdatum an der Form, Namen als alles vor der ersten Zahl
        let z = zeilen[j]; if (geb) { let k = 0; z = z.replace(ALLE_DATEN, (m) => (k++ < geb ? merke(m, 'GEBURTSDATUM') : m)); }
        if (spalten[0] === 'NAME') z = z.replace(/^(\s*)([\p{L}'.-]+(?:[ ]+[\p{L}'.-]+)*)(?=[ ]|$)/u, (m, a, w) => a + merke(w, 'NAME'));
        zeilen[j] = z;
      }
      i = j;
    }
  }
  return zeilen.join('\n');
}

// ── Beschriftung und Name (22.12.2026, Fund aus dem Familienbüro). ─────────────────────────────────────────────────────────────────────────────
// Zuerst läuft die Regel in REGELN (groß geschrieben, bis vier Wörter, auch auf der Zeile darunter), dann beschriftungVerdecken für alles, was sie nicht
// kennt: klein, „Nachname, Vorname“ hinter „Kunde:“, GROSSES hinter „Patient:“, englische Beschriftungen, Klammern, zweite Zeile.
const ROLLE = 'customer|client|patient|tenant|landlord|employee|contact|guest|member|cardholder|beneficiary|insured|applicant';
// Sicher eine Person: auch klein geschrieben, auch hinter Tabulator oder breiter Lücke statt Doppelpunkt
const KEIN_PERSONENNAME = '(?!(?:artikel|produkt|datei|ordner|programm|projekt|gerät|material|kontos?|firma|unternehmen|betrieb|bank|kreditinstitut|verein|company|bank|business|product|item|file|project|shop|store)(?:e?s|e|en)?(?!\\p{L}))';
const NAME_SICHER = `(?:vor|nach|familien|geburts|mädchen|ruf|zu)name|vor-?[ ]?(?:und|u\\.|/)[ ]?(?:nach|zu)name|name[ ]?/[ ]?vorname|name,[ ]?vorname|name[ ]de[rs][ ]${KEIN_PERSONENNAME}\\p{L}+|(?:konto|karten)inhaber(?:in)?|(?:versicherte|steuerpflichtige|betroffene|begünstigte|bevollmächtigte|berechtigte)[rn]?[ ]person|(?:first|last|given|family|middle|full|maiden|birth)[ -]?name|surname|name[ ]of[ ](?:the[ ])?${KEIN_PERSONENNAME}\\p{L}+|(?:account|card)[ -]?holder(?:'?s)?(?:[ ]name)?|(?:${ROLLE})(?:'?s)?[ ]name`;
// Kann auch eine Firma oder ein Satz sein: nur groß geschrieben, ohne Doppelpunkt erst ab zwei Wörtern
const NAME_ROLLE = `kund(?:e|in)|patient(?:in)?|(?:unter|haupt|ver)?mieter(?:in)?|(?:rechnungs|zahlungs)?empfänger(?:in)?|absender(?:in)?|versicherte[r]?|arbeitnehmer(?:in)?|mitarbeiter(?:in)?|ehe(?:partner(?:in)?|gatte|gattin|frau|mann)|kind|vater|mutter|sohn|tochter|bruder|schwester|elternteil|vormund|betreuer(?:in)?|erblasser(?:in)?|erb(?:e|in)|halter(?:in)?|fahrer(?:in)?|eigentümer(?:in)?|besitzer(?:in)?|(?:ver)?käufer(?:in)?|auftraggeber(?:in)?|(?:sach)?bearbeiter(?:in)?|vertreter(?:in)?|zahler(?:in)?|zahlungspflichtige[r]?|begünstigte[r]?|zeug(?:e|in)|schüler(?:in)?|unterschrift|unterzeichner(?:in)?|ansprechpartner(?:in)?|(?:rechnung|lieferung|zahlung|überweisung|gutschrift)[ ]an|${ROLLE}|recipient|sender|spouse|child|father|mother|owner|driver|signature|signed[ ]by|bill[ ]to|ship[ ]to`;
// „name“ allein nur am Anfang eines Eintrags – „Produktname:“ und „File name:“ meinen keine Person
const BESCHRIFTUNG = new RegExp(`(?<![\\p{L}\\p{N}-])(?:(${NAME_SICHER}|(?<=(?:^|[\\n\\t;|,•(]|[ ]{2}|[-–.][ ])[ ]?)name)|(${NAME_ROLLE}))(?:[ \\t]*[:=][ \\t]*(?:\\n[ \\t]*)?|(\\t[ \\t]*|[ ]{2,}|(?<=[ ]person)[ ]))`, 'giu');
// Ein Wort gehört nicht mehr zum Namen, wenn damit das nächste Feld („Ort:“, „First name:“) oder die Straße („Lindenweg 5“) beginnt; „M8“ ist kein Wort
const NAMENSWORT = `(?![\\p{L}'’.-]*[ ]?:)(?!(?:[Ff]irst|[Ll]ast|[Gg]iven|[Ff]amily|[Mm]iddle|[Ff]ull|[Mm]aiden|[Dd]ate|[Pp]lace|[Zz]ip|[Pp]hone)[ ](?:name|of|code|no|number)(?!\\p{L}))(?![\\p{L}-]*(?:${STRASSENENDE})[ ]?\\d)(?!\\p{L}\\p{N})(?:⟦m\\d+⟧|LU[\\p{L}'’.-]*)`;
const ADEL = '(?:von und zu|van|von|de|der|den|dem|zu|zur|da|di|du|le|la|del|della|dos|al|el|bin|ibn|VAN|VON|DE|DER|DEN|ZU|ZUR|DI|DU|LA|DEL)';
// „Jorin van der Mooskamp“, „Jorin und Mara Mooskamp“, „Jorin (Tjark) Mooskamp“ oder „Mooskamp, Jorin“ – hinter dem Komma nach zwei Wörtern steht die
// Anschrift. Zwei Leerzeichen gehören dazu (Texterkennung), drei trennen Spalten.
const wertRegel = (lu) => { const w = NAMENSWORT.replace('LU', lu), f = `(?:[ ]{1,2}(?:(?:und|u\\.|and|&|\\+)[ ])?(?:${ADEL}[ ]){0,2}${w}|[ ]{1,2}[(„“\"]${w}(?:[ ]${w})?[)“”\"])`;
  return new RegExp(`(?:${ADEL}[ ]){0,2}${w}(?:[ ]{0,2},[ ]{0,2}${w}(?:${f}){0,2}|(?:${f}){1,5}|)`, 'uy'); };
const WERT_GROSS = wertRegel('\\p{Lu}'), WERT_KLEIN = wertRegel('\\p{L}');
// Der Name geht auf der nächsten Zeile weiter: allein auf der Zeile (ein bis zwei Wörter) oder als erstes Wort vor etwas anderem
const WEITERE = /[ ]{0,2}[\/&+;|][ ]{0,2}/y;
const POSTEN_WORT = /^(?:bio|usb|usb-c|hdmi|led|wlan|tv|milch|vollmilch|joghurt|brötchen|haribo|nivea|lkw|pkw|(?:abrechnungs|leistungs|liefer|miet)?zeitraum)$/iu;   // keine Nachnamen eintragen
// Zwei Lebensmittelwörter nebeneinander sind ein Posten („ROGGEN BROT“). Einzeln können sie Nachnamen sein, darum zählen sie nur, wenn ALLE Wörter hier stehen; keine Vornamen eintragen.
const LEBENSMITTEL = /^(?:brot|roggen|weizen|dinkel|hafer|vollkorn|toast|käse|butter|sahne|quark|eier|mehl|zucker|salz|nudeln|reis|kaffee|tee|saft|wasser|wurst|schinken|fleisch|fisch|gemüse|obst|äpfel|birnen|bananen|kartoffeln|zwiebeln|tomaten|gurken|salat|wein|bier|schokolade|kekse|honig|marmelade)$/iu;
// Nur das erste Wort zählt: „OKE BIO“ kann jemand heißen (unabhängige Prüfung 23.12.2026)
const istPosten = (worte) => POSTEN_WORT.test(worte[0] ?? '') || (worte.length > 1 && worte.every((w) => LEBENSMITTEL.test(w)));
const ZWEITE_ZEILE = /[ \t]*\n[ \t]*((?![\p{L}'’.-]+[ ]?:)\p{L}[\p{L}'’-]+(?:[ ]{1,2}\p{L}[\p{L}'’-]+)?)(?=[ \t]*(?:\n|$))/uy, ERSTES_WORT = /[ \t]*\n[ \t]*((?![\p{L}'’.-]+[ ]?:)\p{L}[\p{L}'’-]+)(?![\p{L}\p{N}])/uy;
const EIN_TEIL = /^(?:vor|nach|familien|geburts|mädchen|ruf|zu)name|^(?:first|last|given|family|middle|maiden|birth)[ -]?name|^surname/i;
const KEIN_NAME = new Set('siehe see s wie oben unten above below unbekannt unknown keine keiner kein none nicht not noch offen entfällt anonym privat gleich same dito ditto idem folgt fehlt leer bitte please der die das the ist is war was wird wurde hat has per via divers diverse alle'.split(' '));
const keinName = (w) => { const [a, b] = w.map((x) => x.toLowerCase().replace(/\.$/, '')); return /^\p{L}\.$/u.test(w[0]) && b ? KEIN_NAME.has(a) && (KEIN_NAME.has(b) || /^(?:u|o|seite|anlage|anhang|rückseite|beleg|rechnung)$/.test(b)) : KEIN_NAME.has(a); };   // „s. oben“, aber „S. Mooskamp“
const OHNE_ANGABE = /^(?:k\.?[ ]?A\.?|n\.?[ ]?[NVA]\.?|N\.[ ]?N\.)$/u;
/** Behörden, Kassen, Marken: hinter „Empfänger:“ stehen sie öfter als Personen, und die Kontierung lebt von ihnen. */
const beginntMitStelle = (worte) => istStelle(worte[0]) || worte.some((w) => /^(?:eG|eV|e\.V\.|AG|KG|SE|GmbH|UG|OHG|GbR|mbH|Ltd\.?|Inc\.?)$/.test(w));
const STADT = new Set('kiel hamburg berlin lübeck flensburg neumünster rendsburg schleswig husum itzehoe bremen bremerhaven hannover rostock schwerin köln bonn münchen frankfurt stuttgart düsseldorf dortmund duisburg bochum leipzig dresden nürnberg münster augsburg karlsruhe mannheim'.split(' '));
/** „Penny“ ist Markt und Vorname. Hinter einer Rolle, die eine Person meint, zählt „PENNY QUARNBEK“ als Name; hinter „Empfänger:“ und „Absender:“ bleibt es der Markt. */
const vornameWieMarke = (rolle, worte, bekanntesWort) => /^(?:kund|patient|mieter|untermieter|kind|vater|mutter|sohn|tochter|schüler|mitarbeiter|arbeitnehmer|versicherte|customer|tenant|child)/i.test(rolle) && (worte.length === 2 || worte.length === 3) && /^penny$/i.test(worte[0]) && !worte.slice(1).some((w) => bekanntesWort(w) || istStelle(w) || STADT.has(w.toLowerCase()));
/** Beginnt im gefundenen Wert schon das nächste Feld („Enno Koch  Versicherte Person: …“, „ING  Kunde⇥…“), endet er davor. Sonst wäre dessen Beschriftung verbraucht und sein Name lesbar. */
const FELD_IM_WERT = new RegExp(`(?<=[ ,\\t\\n])(?:${NAME_SICHER}|${NAME_ROLLE})(?=[ \\t]*[:=]|[ ]?\\t|[ ]{2,})`, 'giu');
function vorDemFeld(t, start, w) {
  FELD_IM_WERT.lastIndex = 1; const m = w && FELD_IM_WERT.exec(t.slice(start, start + w.length + 60));
  if (!m || !(m.index > 0 && m.index < w.length)) return w;
  // „OKE SCHÜLER  650,00“, „GESCHE KIND⇥REWE“: das Feldwort kann auch der Nachname sein. Gekürzt wird nur, wenn davor schon zwei Wörter oder eine Lücke stehen oder „:“ folgt.
  const vor = w.slice(0, m.index), rest = vor.replace(/[ ,\t\n]+$/, '');
  return /[ ]{2,}$|[\t\n]$/.test(vor) || /[ ]/.test(rest) || /^[ \t]*[:=]/.test(t.slice(start + m.index + m[0].length)) ? rest : w;
}
/** Läuft zweimal: vor allen anderen Namensregeln (sonst nähme „Nachname: Mooskamp Vorname: Jorin“ das nächste Feld mit; dann nur, wenn kein gespeicherter
 *  Name darin steht: `bekannt`, der behält seinen Platzhalter) – und nach den Stammdaten für den Rest daneben. */
export function beschriftungVerdecken(t, merke, bekannt = null, artVon = () => 'NAME') {
  let aus = '', ab = 0, rolle = false; BESCHRIFTUNG.lastIndex = 0;
  const verdeckt = (w) => w.replace(/[^⟦⟧]+(?=⟦|$)/g, (x) => { const kern = x.replace(/^[ ,\t\n]+|[ ,\t\n]+$/g, ''); return /\p{L}/u.test(kern) && !/^(?:(?:Herrn?|Frau|Dr\.|Prof\.)[ ]*)+$/u.test(kern) ? x.replace(kern, () => merke(kern, rolle ? artVon(kern) : 'NAME')) : x; });
  for (let m; (m = BESCHRIFTUNG.exec(t));) {
    const start = m.index + m[0].length, gross = /^(?:(?:van|von|de|der|den|zu|zur|da|di|du|le|la|del|della)[ ]){0,2}[\p{Lu}⟦]/u.test(t.slice(start, start + 30)); if (!gross && (!m[1] || m[3] === ' ')) continue;
    const re = gross ? WERT_GROSS : WERT_KLEIN; re.lastIndex = start; let w = re.exec(t)?.[0]; if (!w) continue;
    w = vorDemFeld(t, start, w);
    // „name: jorin mooskamp hat bezahlt“: klein geschrieben endet der Name vor dem ersten Satzwort
    if (!gross) for (const x of w.matchAll(/[ ]+(\p{L}+)(?!\p{L})/gu)) if (istSatzwort(x[1]) && x[1] !== 'und' && !new RegExp(`^${ADEL}$`).test(x[1])) { w = w.slice(0, x.index); break; }
    const worteVon = (x) => x.replace(/⟦m\d+⟧/g, ' ').replace(/[()„“”"]/g, ' ').split(/[ ,\t\n]+/).filter((y) => y && !/^(?:und|u\.|and|&|\+)$/.test(y));
    const bekanntesWort = (x) => !(x === 'ING' ? EIN_TEIL.test(m[1] ?? '') : /^ing$/i.test(x)) && (istStopp(x) || istBelegwort(x));   // „Ing“ ohne Punkt ist hinter einer Beschriftung ein Name, „Ing.“ ein Titel, „ING“ die Bank (außer hinter „Vorname:“)
    if (/^Ing[ ]/.test(w)) { const r = worteVon(w.slice(4)); if (r.length && r.every(bekanntesWort)) w = 'Ing'; }   // „Name: Ing Menge 12 Stück“
    let worte = worteVon(w); const marken = (w.match(/⟦m\d+⟧/g) || []).length;
    if (!worte.length && !marken) continue;
    if (worte.length && !marken && (keinName(worte) || OHNE_ANGABE.test(worte.join(' ')) || worte.every(bekanntesWort))) continue;
    // Schon Verdecktes, Komma, gewöhnliches Wort („⟦Name⟧, Berliner Sparkasse“): der Name ist vollständig
    if (/^⟦m\d+⟧[ ]{0,2},/.test(w) && worte.some(bekanntesWort)) continue;
    // Hinter einer Rolle bleibt eine Bezeichnung mit Sachwort oder eine Stelle den übrigen Regeln überlassen („Empfänger: Stadtwerke Kiel“, „Absender: GEMA“)
    if (m[2] && worte.length && (worte.some((x) => istSachwort(x) || istFachwort(x)) || (beginntMitStelle(worte) && !vornameWieMarke(m[2], worte, bekanntesWort)))) continue;
    if (m[2] && m[3] && (worte.length + marken < 2 || worte.some(bekanntesWort))) continue;   // ohne Doppelpunkt kann es ein Tabellenkopf sein
    // Der Rest des Namens auf der nächsten Zeile. Nach zwei Wörtern oder einer Rolle nur, wenn dort kein gewöhnliches Belegwort steht.
    if (!m[3]) {
      const ende = start + w.length, allein = worte.length + marken < 2, passt = (z) => z && (gross ? /^\p{Lu}/u.test(z[1]) : m[1]);
      ZWEITE_ZEILE.lastIndex = ERSTES_WORT.lastIndex = ende; let z = ZWEITE_ZEILE.exec(t);
      if (passt(z)) { const zw = worteVon(z[1]); if (allein && m[1] && !marken ? zw.length > 1 && zw.every(bekanntesWort) : zw.some(bekanntesWort)) z = null; }
      else if (m[1] && !EIN_TEIL.test(m[1])) { z = ERSTES_WORT.exec(t); if (!passt(z) || bekanntesWort(z[1]) || !(allein || /^[ ]*(?:[\t;,|]|$)/.test(t.slice(ende + z[0].length, ende + z[0].length + 9)))) z = null; } else z = null;
      if (z) { w += z[0]; worte = worteVon(w); }
    }
    if (worte.length && bekannt?.(worte)) continue;
    // Die nächste Person dahinter: „Kontoinhaber: LEVKE QUARNBEK / YORICK STRULIK“ (hinter „;“ und „|“ beginnt oft ein neues Feld: nur mit Vor- und Nachnamen)
    let bis = start + w.length, mehr = '';
    for (let k = 0; gross && k < 5; k++) {
      WEITERE.lastIndex = bis; const s = WEITERE.exec(t); if (!s) break;
      const von = bis + s[0].length; WERT_GROSS.lastIndex = von; let x = vorDemFeld(t, von, WERT_GROSS.exec(t)?.[0] ?? '');
      // „… / SILKE THOMSEN Zeitraum 01.10.2026“: vor dem Posten endet der Name; ihn ganz auszulassen ließe ihn lesbar
      for (const y of x.matchAll(/[ ]+([\p{L}-]+)/gu)) if (POSTEN_WORT.test(y[1])) { x = x.slice(0, y.index); break; }
      if (!x) break; const wo = worteVon(x);
      // hinter „;“ und „|“ nur, wenn danach nichts mehr kommt: „| BIO MILCH 1,19“ ist ein Posten
      if (/[;|]/.test(s[0]) && !/^[ \t]*(?:[;|\n]|$)/.test(t.slice(von + x.length, von + x.length + 40))) break;
      if (wo.length && (keinName(wo) || OHNE_ANGABE.test(wo.join(' ')) || wo.some((y) => bekanntesWort(y) || istSachwort(y) || istFachwort(y)) || beginntMitStelle(wo) || bekannt?.(wo) || (wo.length < 2 && (/[;|]/.test(s[0]) || worte.length > 1)))) break;
      // „Mieter: T. Kruppke / BIO MILCH 1,19“ ist ein Posten. Ein Betrag allein reicht nicht („Oke Kruppke / LEVKE QUARNBEK 45,00“ sind zwei Mieter), darum nur Wörter, die kein Name sind.
      if (istPosten(wo)) break;
      mehr += s[0] + (wo.length ? verdeckt(x) : x); bis += s[0].length + x.length;
    }
    if (!worte.length && !mehr) continue;
    rolle = Boolean(m[2]); aus += t.slice(ab, start) + (worte.length ? verdeckt(w) : w) + mehr;
    ab = bis; BESCHRIFTUNG.lastIndex = ab;
  }
  return aus + t.slice(ab);
}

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

/** Straße mit Hausnummer in einem Dateinamen („Lindenweg_5_Rechnung.pdf“); „Parkplatz_2026“ ist keine. */
const DATEI_STRASSE = new RegExp(`(?<!\\p{L})(\\p{Lu}[\\p{L}-]*(?:${STRASSENENDE}))[_ .-]{1,2}(?!(?:19|20)\\d\\d(?!\\d))\\d{1,4}[a-z]?(?![\\p{L}\\p{N}])`, 'gu');
const dateiMitStrasse = (name, merke) => ((name.match(/[\p{L}\p{M}]+/gu) || []).every((w) => DATEI_WORT.test(w) || istStopp(w) || istBelegwort(w) || istSachwort(w)) && name.search(DATEI_STRASSE) < 0 && !/\d{5}/.test(name.replace(/20\d{6}/g, '')) ? name : name.replace(DATEI_STRASSE, (m, w) => (istBelegwort(w) || istSachwort(w) || istWarenwort(w) ? m : merke(m, 'ADRESSE'))).split(/(⟦m\d+⟧)/).map((x, i) => (i % 2 ? x : dateinameVerdecken(x, merke))).join(''));   // „Rechnung-Aral-Tankstelle.pdf“ nennt niemanden

/** Nachnamen, die klein geschrieben gewöhnliche Wörter sind. */
const ALLTAG = new Set('sommer winter frühling herbst lang lange kurz klein kleine groß grosse große alt alte neu neue neumann jung junge stark schön sauer fröhlich still richter koch bauer schäfer fischer weber wagner schneider müller schmied becker maurer zimmermann fuchs wolf hahn vogel fink engel kaiser könig herzog graf ritter berg stein wald busch feld bach brunnen kraft sonne stern freund freude rose blume linde birke eiche kohl kraus roth braun schwarz weiß grün gelb ernst frank heiß kalt sack beutel nagel hammer pfeffer salz zucker böhm bär rabe krebs haupt kopf fuß hand haus hof markt post reich arm frei fest lohn preis geld voll leer eis brot sand land garten burg krug kessel'.split(' '));

/** „Tankstelle Muster“ über der Anschrift: die Sachwörter vorn („Tankstelle “) bleiben lesbar. */
const sachwortVorn = (n) => { let v = ''; for (let m; (m = /^(\p{L}+)[ \t]+(?=\S)/u.exec(n.slice(v.length))) && istSachwort(m[1]);) v += m[0]; return v; };

// ── Zustand einer Anfrage ────────────────────────────────────────────────────────────────────────────────────────────────────────
/** Telefonnummer ohne Ländervorwahl und führende 0, andere Zahlen unverändert. */
const telKern = (w) => (/^(?:0049|49|0)\d{7,}$/.test(w) ? w.replace(/^(?:0049|49|0)0?/, '') : w);
const LANG = 400;   // Zeichen, bis zu denen aus einem Wert ein Suchausdruck wird
const PERSON_TYP = /(?:^|_)(?:PERSON|NAME)$/, FIRMA_TYP = /(?:^|_)FIRMA(?:_\d+)?$/;
/**
 * @param {{P:object, anker?:{wert:string,typ?:string,schutz?:boolean}[]}} o  P = SBKIM-Modul 25 (globalThis.SbkimPseudonym)
 * @returns {{verdecke:(text:string, art?:'datei')=>string, map:()=>{token:string,wert:string,typ:string}[]}}
 */
// ── Sicherheitsnetz gegen Rückschritte (22.12.2026, seit 23.12.2026 mit der Fassung 0.1.32) ──────────────────────────────────────────────────────
// Die ganze Maske der veröffentlichten Fassung 0.1.32 (src/netz/, byte-gleich) läuft auf demselben Text mit. Was sie verdeckt und jetzt noch lesbar ist, wird zusätzlich
// verdeckt; hält sie die Anfrage an, bleibt sie angehalten. So kann keine neue Regel etwas lesbar machen, was vorher verdeckt war. Die 0.1.32 trägt die Regeln von
// 0.1.31 schon in sich. Freigegeben ist nur, was hier ausdrücklich steht: Bestellmengen eindeutiger Waren
// (mengenStellen) und das Belegdatum, das gleich hinter „Datum:“ steht.
const BINDEWORT = /^(?:von|van|und|u|and|der|den|dem|de|zu|zur|zum|di|da|du|la|le|del|della|ten|ter|al|el|dr|prof|bis|im|in|am|an|für|mit|geb)\.?$/i;
/** Welche Stellen von t sind in aus (demselben Text mit Platzhaltern) verdeckt? → [[ab, bis, Platzhalter]] oder null, wenn sich die Texte nicht zuordnen lassen. */
export function verdeckteStellen(t, aus, wertVon) {
  const genau = zuordnen(t, aus, wertVon); if (genau) return genau;
  // Der Kern rückt gesperrte oder am Zeilenende getrennte Wörter zusammen: dann ohne Leerzeichen und Striche vergleichen
  const platz = []; let eng = ''; for (const [i, z] of [...t.matchAll(/[^\s-]/g)].map((x) => [x.index, x[0]])) { platz.push(i); eng += z; }
  const kurz = (x) => x.replace(/[\s-]+/g, ''), grob = zuordnen(eng, aus.split(/(\[\[[A-Z][A-Z0-9_]*_\d+\]\])/).map((x, i) => (i % 2 ? x : kurz(x))).join(''), (tok) => kurz(wertVon(tok) ?? ''));
  return grob && grob.map(([ab, bis, tok]) => [platz[ab], platz[bis - 1] + 1, tok]);
}
function zuordnen(t, aus, wertVon) {
  const teile = aus.split(/(\[\[[A-Z][A-Z0-9_]*_\d+\]\])/), n = (teile.length - 1) / 2;   // gerade: Text, ungerade: Platzhalter
  if (!t.startsWith(teile[0])) return null;
  const stapel = [], ende = []; let i = 0, ab = teile[0].length, schritte = 0;
  // Wo endet der i-te verdeckte Wert? Zuerst dort, wo er seiner Länge nach endet, sonst in der Nähe; führt es später in eine Sackgasse, der nächste Kandidat.
  const kandidaten = (k, von) => {
    const danach = teile[2 * k + 2], letzte = k === n - 1, wert = wertVon(teile[2 * k + 1]) ?? '', soll = von + wert.length;
    if (letzte) { const p = t.length - danach.length; return p > von && t.endsWith(danach) ? [p] : []; }
    if (!danach) return [soll];
    const liste = []; for (let p = t.indexOf(danach, von + 1); p >= 0 && p <= von + 2 * wert.length + 80 && liste.length < 40; p = t.indexOf(danach, p + 1)) liste.push(p);
    return liste.sort((a, b) => Math.abs(a - soll) - Math.abs(b - soll));
  };
  while (i < n) {
    if (++schritte > 20 * n + 5000) return null;
    if (!stapel[i]) stapel[i] = { von: ab, liste: kandidaten(i, ab) };
    const p = stapel[i].liste.shift();
    if (p === undefined || p > t.length) { if (p === undefined) { stapel.length = i; if (--i < 0) return null; } continue; }
    ende[i] = [stapel[i].von, p, teile[2 * i + 1]]; ab = p + teile[2 * i + 2].length; i++;
  }
  return n || t === aus ? ende.slice(0, n) : null;
}
// Nicht hinter „Geburts Datum“, „Geb.-Datum“, „Geboren Datum“ (auch über den Zeilenwechsel), und nur aus diesem, dem vorigen oder dem nächsten Jahr (kein Geburtstag liegt in der Zukunft): ein älterer Tag kann ein Geburtstag sein,
// der zufällig noch einmal hinter „Datum:“ steht (unabhängige Prüfung 23.12.2026).
const BELEGTAG = /(?<=(?<!\p{L})(?<!(?<!\p{L})geb(?:urts?|oren)?(?:[ ]am)?[\s.:-]{0,4})Datum[ ]?:?[ ]{0,2})\d{1,2}\.\d{1,2}\.(20\d\d)(?!\d)/giu;
// Belegjahr: das Jahr der Geräteuhr, nie früher als das dieser Fassung. Geht die Uhr nach (2016), gälte sonst ein Geburtsjahr als Belegjahr; geht sie vor, wird nur mehr verdeckt.
const FASSUNG_JAHR = 2026, belegJahr = () => Math.max(FASSUNG_JAHR, new Date().getFullYear() || 0);
const belegtageIn = (t) => { const j = belegJahr(); return [...t.matchAll(BELEGTAG)].filter((m) => Math.abs(Number(m[1]) - j) <= 1).map((m) => m[0]); };
/** t = Ausgangstext, neu/alt = verdeckte Fassungen. Liefert neu, ergänzt um das, was nur alt verdeckt. */
function mitNetz(t, neu, alt, m, wertAlt, tage) {
  const werteVon = (x) => { const k = new Map(x.map().map((e) => [e.token, e.wert])); return (tok) => k.get(tok); };
  const typVon = (tok) => /^\[\[(.*)_\d+\]\]$/.exec(tok)[1], A = verdeckteStellen(t, alt, wertAlt), N = A && verdeckteStellen(t, neu, werteVon(m));
  if (!A || !N) throw new KiSperre('Der verdeckte Text ließ sich nicht nachprüfen.');
  const mengen = mengenStellen(t, m.istNachname);
  const lesbar = [];   // Stücke, die alt verdeckt und neu nicht
  let k = 0;
  for (const [von, bis, tok] of A) {
    while (k < N.length && N[k][1] <= von) k++;
    let p = von; for (let j = k; j < N.length && N[j][0] < bis; j++) { if (N[j][0] > p) lesbar.push([p, N[j][0], tok]); p = Math.max(p, N[j][1]); }
    if (p < bis) lesbar.push([p, bis, tok]);
  }
  const dazu = [];
  for (const [von, bis, tok] of lesbar) {
    let lauf = null; const fertig = () => { if (lauf && lauf.name) dazu.push([lauf.ab, lauf.bis, tok]); lauf = null; };
    for (const w of t.slice(von, bis).matchAll(/[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N}'’.@/+-]*/gu)) {
      const wort = w[0].replace(/[.'’/+-]+$/, ''), ab = von + w.index;
      // „… Berater Datum: 03.12.2026“: das Belegdatum gehört nicht zum Namen, auch nicht an anderer Stelle; „10000 Aufkleber“ ist eine Menge
      if ((tage.has(wort) && !/GEBURT/.test(tok)) || mengen.some(([x, y]) => ab >= x && ab + wort.length <= y)) { fertig(); continue; }
      if (BINDEWORT.test(wort)) continue;   // allein kein Name; zwischen zwei Namensteilen geht es mit
      if (lauf && /[\n\t]/.test(t.slice(lauf.bis, ab))) fertig();
      if (lauf) lauf.bis = ab + wort.length; else lauf = { ab, bis: ab + wort.length }; lauf.name = true;
    }
    fertig();
  }
  if (!dazu.length) return neu;
  let aus = '', p = 0; const alle = [...N.map((x) => ({ ab: x[0], bis: x[1], tok: x[2] })), ...dazu.map((x) => ({ ab: x[0], bis: x[1], tok: m.zeichen(t.slice(x[0], x[1]), typVon(x[2])) }))].sort((x, y) => x.ab - y.ab);
  for (const x of alle) { aus += t.slice(p, x.ab) + x.tok; p = x.bis; }
  return aus + t.slice(p);
}

export function maskeBauen({ P, anker = [] }) {
  if (!P || typeof P.pseudonymize !== 'function') throw new KiSperre('Der Baustein zum Verdecken fehlt.');
  if (!Array.isArray(anker)) throw new KiSperre('Die Stammdaten zum Verdecken fehlen.');
  const reg = createRegistry();
  const bekannt = anker.filter((a) => a.netz !== 'nur').map((a) => ({ ...a, wert: glaetten(a.wert).trim() })).filter((a) => a.wert.length >= 2);
  const schutz = bekannt.filter((a) => a.schutz).map((a) => a.wert).sort((a, b) => b.length - a.length);
  const klein = (s) => s.toLocaleLowerCase('de');
  const istGeschuetzt = (w) => schutz.some((s) => klein(s) === klein(w));
  const namen = bekannt.filter((a) => !a.schutz && !istGeschuetzt(a.wert));
  // Personen (für Teile, Großschreibung, Umstellung) – Firmen nur als Ganzes, sonst wäre „GmbH“ ein Nachname. Eine Anrede gehört nicht zum Namen.
  const personen = [...new Set(namen.filter((a) => a.wert.length <= LANG && PERSON_TYP.test(a.typ || '') && !istFirma(a.wert)).map((a) => a.wert.replace(/^(?:Herrn?|Frau|Familie|Dr\.|Prof\.)[ ]+/u, '').trim()).filter((w) => w.length >= 2))];
  const suchbar = (a) => a.wert.length <= LANG;   // Längeres findet tokenize wörtlich; ein Suchausdruck daraus bräche ab
  const werte = namen.filter(suchbar).flatMap((a) => {
    const typ = a.typ || 'ID', aus = [{ wert: a.wert, art: typ, anrede: a.grund === 'anrede' }];
    // Eine Anschrift steht auf dem Beleg oft über mehrere Zeilen: ihre Teile gelten auch einzeln.
    if (/ADRESSE$/.test(typ)) for (const teil of a.wert.split(/[,;\n]+/).map((x) => x.trim())) if (teil.length >= 5 && teil !== a.wert) aus.push({ wert: teil, art: typ });
    // Eine Telefonnummer gilt mit und ohne Ländervorwahl („+49 4321 …“, „0049 4321 …“, „04321 …“, „4321 …“)
    if (/TELEFON$/.test(typ)) { const k = telKern(a.wert.replace(/\D/g, '')); if (k.length >= 7) for (const v of ['0', '+49', '0049', '']) aus.push({ wert: v + k, art: typ }); }
    // „Nachname Vorname“, auch mit Komma
    if (personen.includes(a.wert)) { const w = a.wert.split(/\s+/); if (w.length > 1) aus.push({ wert: [w[w.length - 1], ...w.slice(0, -1)].join(' '), art: typ }); }
    return aus;
  });
  // Teile bekannter Namen, die der Kern nicht sucht: zwei Buchstaben („Bo“, „Li“) und der fremde Vorname hinter „Nachname, …“
  const teile = [...new Set(personen.flatMap((p) => p.split(/[\s-]+/)))].filter((w) => /^\p{Lu}/u.test(w) && !istStopp(w));
  const kurz = teile.filter((w) => w.length === 2), nachnamen = teile.filter((w) => w.length >= 3);
  const reKurz = kurz.length ? new RegExp(`(?<![\\p{L}\\p{N}.-])(?:${kurz.flatMap((w) => [w, w.toLocaleUpperCase('de')]).map(R).join('|')})(?![\\p{L}\\p{N}])`, 'gu') : null;
  // Klein getippt („was zahlt mustermann“) – nicht bei Namen, die auch gewöhnliche Wörter sind
  const kleinTeile = nachnamen.filter((w) => w.length >= 4 && !ALLTAG.has(klein(w)) && !istFachwort(w)).map(klein);
  const reKlein = kleinTeile.length ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${kleinTeile.map(R).join('|')})s?(?![\\p{L}\\p{N}])`, 'gu') : null;
  const reKomma = nachnamen.length ? new RegExp(`(?<![\\p{L}])(?:${nachnamen.map(R).join('|')}),[ ]?(\\p{Lu}\\p{Ll}+(?:-\\p{Lu}\\p{Ll}+)?)(?![\\p{L}])`, 'giu') : null;
  // nur Gespeichertes, nicht die Funde des Namensmusters (grund): „Mooskamp Vorname“ ist kein Kunde
  const ganzeWerte = new Set(namen.filter((a) => !a.grund && suchbar(a)).flatMap((a) => { const w = klein(a.wert).split(/[\s,]+/); return [w.join(' '), [w[w.length - 1], ...w.slice(0, -1)].join(' ')]; }));
  const istBekannterName = (worte) => worte.some((_, i) => worte.some((__, j) => j >= i && ganzeWerte.has(klein(worte.slice(i, j + 1).join(' ')))));
  // Ein Nachname steht im erkannten Namen nie vorn, außer allein oder vor einem Komma („Levke Schilder“, „Schilder, Levke“); „Aufkleber Mooskamp“ macht „Aufkleber“ nicht dazu
  const nachnamenVon = (n) => { const w = n.split(/\s+/).filter(Boolean); return (w.length > 1 && !/,$/.test(w[0]) ? w.slice(1) : w).map((x) => klein(x.replace(/,$/, ''))); };
  const istNachname = (w) => { const k = klein(w); return personen.some((p) => nachnamenVon(p).includes(k)) || reg.entries.some((e) => PERSON_TYP.test(e.typ) && nachnamenVon(e.wert).includes(k)); };
  const nurZeichen = (w) => w.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
  let kmap = {};           // Zuordnung des Kerns (⟦TYP-n⟧ → Klartext), damit Namen aus einem Text im nächsten gelten
  const reSchutz = schutz.length ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${schutz.map((s) => R(s).replace(/\s+/g, '\\s+')).join('|')})(?![\\p{L}\\p{N}])`, 'gu') : null;

  /** Werte, die nach dem Verdecken nirgends mehr stehen dürfen. Einzelne Wörter ohne Ziffer nicht: „Winter“ kann Name und Jahreszeit sein. */
  const gegenkontrolle = (w) => w.length >= 4 && !istAllgemein(w) && !istGeschuetzt(w) && /[\s\d@]/.test(w);

  // Bei Tausenden Namen zählt nur, was im Text noch stehen kann (dieselbe grobe Fassung wie bei moeglicheAnker): sonst sucht jede Regel jeden Namen
  // in jeder Zeile, und 1200 Zeilen „Kunde: …“ dauerten 20 Sekunden
  const personenIm = (roh) => {
    if (personen.length < 20) return personen;
    const t = roh.replace(/⟦[mf]\d+⟧/g, ' '), g = grob(t), k = klein(t), worte = [...new Set((t.normalize('NFC').match(/[\p{L}\p{M}\p{N}|]+/gu) || []).map(grob))];
    const zerlegt = /(?<!\p{L})\p{L}(?:[ ]\p{L}){2,}(?!\p{L})|\p{L}-[ \t]*\n/u.test(t);   // „O c k e“ oder am Zeilenende getrennt
    // Von „Ocke“ bleibt grob nur „k“, das steht überall: kurze Reste zählen nur als ganzes Wort (auch gebeugt), wörtlich oder in zerlegter Schrift
    const da = (w) => { const x = grob(w); return g.includes(x) && (x.length > 2 || zerlegt || k.includes(klein(w)) || worte.some((y) => y.startsWith(x) && y.length <= x.length + 2)); };
    return personen.filter((p) => { const w = wortTeile(p); return !w.length || w.some(da); });
  };

  /** Alle Stellen, auch überlappende */
  const stellen = (re, t) => { const aus = []; if (!re) return aus; re.lastIndex = 0; for (let m; (m = re.exec(t)); re.lastIndex = m.index + 1) aus.push([m.index, m.index + m[0].length]); re.lastIndex = 0; return aus; };

  // Mehr als 200 Leerzeichen am Stück sagen nichts und bremsen die Suchausdrücke (100 000: vier Sekunden)
  const basis = (roh) => entschaerfen(glaetten(roh)).replace(/([ \t])\1{199,}/g, (m) => m.slice(0, 200));
  function verdecke(roh, art) {
    if (roh == null || !String(roh).trim()) return String(roh ?? '');
    const marken = [];     // ⟦m1⟧ … = schon verdeckt, ⟦f1⟧ … = darf bleiben; so sieht keine spätere Regel hinein
    const frei = [];
    const merke = (wert, typ) => { marken.push(tokenFuerWert(reg, aufloesen(wert), typ)); return `⟦m${marken.length}⟧`; };
    const klar = new Map();   // Platzhalter → Klartext (für verschachtelte Treffer)
    const aufloesen = (w) => String(w).replace(/⟦([mf])(\d+)⟧/g, (x, a, n) => (a === 'f' ? frei[n - 1] : (klar.get(marken[n - 1]) ?? reg.entries.find((e) => e.token === marken[n - 1])?.wert)) ?? x);
    let t = basis(roh);
    if (reSchutz) t = t.replace(reSchutz, (m) => { frei.push(m); return `⟦f${frei.length}⟧`; });
    t = tabellenVerdecken(t, merke);
    t = kettenVerdecken(t, merke);
    // Belegnummern, Zeiträume, Sachkonten bleiben lesbar – außer ein bekannter Wert steckt darin (Stammdaten, Hand-Listen, schon Verdecktes)
    const bekannteNummern = [...werte, ...reg.entries].map((x) => nurZeichen(x.wert)).filter((w) => w.length >= 4 && /\d/.test(w));
    // Ein Betrag bleibt lesbar. Steckt ein bekannter Wert darin und ist es nicht sicher ein Betrag („987.654 EUR“, „471199,20“), wird der Wert verdeckt statt alles gesperrt.
    const nummern = [...werte, ...reg.entries].map((x) => x.wert).filter((w) => w.length <= LANG && !/\p{L}/u.test(w) && gegenkontrolle(w)).map((w) => [w.replace(/\D/g, ''), w]);
    t = t.replace(BETRAG, (m, ab0, alles) => {
      const z = m.replace(/\D/g, '');
      if (nummern.some(([k, w]) => z.includes(k) && stellen(wertRe(w), m).some(([ab, bis]) => !nurBetrag({ 0: m, index: 0 }, ab, bis, alles.slice(0, ab0))))) return m;
      frei.push(m); return `⟦f${frei.length}⟧`;
    });
    t = t.replace(DATUM_NACH_WORT, (m) => { frei.push(m); return `⟦f${frei.length}⟧`; });
    const freigeben = (m) => { const k = nurZeichen(m); if (bekannteNummern.some((w) => k.includes(w) || w.includes(k) || telKern(k).includes(telKern(w)) || telKern(w).includes(telKern(k)))) return m; frei.push(m); return `⟦f${frei.length}⟧`; };
    t = belegZahlen(t.replace(BELEGNR, freigeben), freigeben);
    // „Name: Schrauben M8“ ist Ware mit Größe, keine Person
    t = t.replace(/(?<=(?<!\p{L})Name:[ \t]*)(\p{Lu}\p{L}+)[ ]\p{Lu}\d{1,3}(?![\p{L}\p{N}])/gu, (m, w) => { if (!istSachwort(w)) return m; frei.push(m); return `⟦f${frei.length}⟧`; });
    if (art !== 'datei') {
      const st = mengenStellen(t, istNachname); let s = '', p = 0;
      for (const [ab, bis] of st) { if (ab < p) continue; const w = t.slice(ab, bis); s += t.slice(p, ab) + (werte.some((x) => klein(x.wert) === klein(w)) ? w : freigeben(w)); p = bis; }
      t = s + t.slice(p);
      const fremd = (n) => n.split(/[ -]/).every((w) => w.length > 1 && !istStopp(w) && !istBelegwort(w) && !istSachwort(w) && !istFachwort(w) && !istStelle(w) && !istWarenwort(w) && !istNieName(w));
      t = t.replace(ZWEI_GROSSE, (m, a, x, l, y, ab, ganz) => (personenNah(ganz.slice(0, ab).split('\n').slice(-4).join('\n').slice(-400) + '\n' + ganz.slice(ab + m.length).split('\n').slice(0, 4).join('\n').slice(0, 400)) && !istPosten(x.split(' ')) && !istPosten(y.split(' ')) && fremd(x) && fremd(y) && !istBekannterName(x.split(' ')) && !istBekannterName(y.split(' ')) ? a + merke(x, 'NAME') + l + merke(y, 'NAME') : m));
    }
    // Schicht 2
    t = strassenVorab(t, merke);   // „Straße des 17. Juni 5“, „Karl-Marx-Straße Nr. 5“ – ohne PLZ
    // „Dorf 7“ allein auf der Zeile über „25813 Husum“ ist eine Anschrift ohne Straßenwort
    if (art !== 'datei') t = t.replace(HAUS_UEBER_ORT, (m, w, ort) => (istWarenwort(ort) || GEGENSTAND.test(ort) || w.split(/[ -]/).some((x) => istStopp(x) || istBelegwort(x) || istSachwort(x) || istFachwort(x) || istStelle(x) || istWarenwort(x) || istNieName(x) || KEIN_HAUS.test(x)) ? m : merke(m, 'ADRESSE')));
    for (const [typ, re, pruef, kuerze] of REGELN_NEU) {
      t = t.replace(re, (ganz, w, ab, alles) => {
        if (typ === 'NAME' && w) w = vorDemFeld(alles, ab + ganz.lastIndexOf(w), w);
        if (w === undefined || /⟦/.test(w) || (pruef && !pruef(w)) || (typ === 'NAME' && istBekannterName(w.split(/[\s,]+/)))) return ganz;
        if (kuerze) w = kuerze(w);
        const i = ganz.lastIndexOf(w); return ganz.slice(0, i) + merke(w.trim(), typ) + ganz.slice(i + w.trimEnd().length);
      });
    }
    if (art !== 'datei') t = beschriftungVerdecken(t, merke, istBekannterName, (w) => werte.find((x) => x.wert === w)?.art ?? 'NAME');   // vor den übrigen Namensregeln, nach den Anschriften
    t = kontaktFinden(t, merke);
    // Name über Straße und PLZ/Ort oder davor in derselben Zeile, auch in Großbuchstaben, allein stehend und hinter „c/o“; „REWE“ und „Aral Tankstelle“ bleiben lesbar.
    // Vor den bekannten Namen: sonst bliebe von „BO REISTEDT“ der unbekannte Teil neben dem bekannten stehen.
    // Dasselbe Wort in derselben Schreibung gilt dann auch weiter unten im Text („BÄCKEREI SILNER … Bon 12 BÄCKEREI SILNER“).
    if (art !== 'datei') {
      // Was hinter einer Anrede steht, ist als Ganzes erkannt („Dr. Jorin-Ole O’Darrel, Lindenweg 5“): vor der Anschrift-Regel, die nähme nur einen Teil
      t = werteVerdecken(t, imText(t, werte.filter((x) => x.anrede)), merke);
      const oben = new Set(), istAnschrift = (m) => /^\[\[(?:\w+_)?(?:ADRESSE|ORT)_\d+\]\]$/.test(marken[/^⟦m(\d+)⟧$/.exec(m)?.[1] - 1] ?? '');
      t = namenAmAnschriftfeld(t, (n, typ) => {
        if (n.split(/[\s-]+/).every((w) => istStopp(w) || istBelegwort(w))) return n;
        const v = sachwortVorn(n), name = n.slice(v.length); if (/^\p{Lu}[\p{L}'-]{3,}$/u.test(name)) oben.add(name); return v + merke(name, typ);
      }, schutz.map(klein), istAnschrift);
      for (const n of oben) t = t.replace(new RegExp(`(?<![\\p{L}\\p{N}-])${R(n)}(?![\\p{L}\\p{N}-])`, 'gu'), (m) => merke(m, 'NAME'));
    }
    t = werteVerdecken(t, imText(t, werte), merke);
    if (art !== 'datei') t = beschriftungVerdecken(t, merke);
    // Was an einer Stelle erkannt ist, gilt überall („CAFE AM MARKT“ über der Anschrift und noch einmal unten auf dem Bon) – sonst sperrte die Gegenkontrolle
    t = werteVerdecken(t, imText(t, reg.entries).filter((e) => e.wert.length <= LANG && gegenkontrolle(e.wert)).map((e) => ({ wert: e.wert, art: e.typ })), merke);
    if (reKomma) t = t.replace(reKomma, (m, v) => (istStopp(v) || istFachwort(v) ? m : m.slice(0, -v.length) + merke(v, 'NAME')));
    if (reKlein) t = t.replace(reKlein, (m) => merke(m, 'NAME'));
    if (reKurz) t = t.replace(reKurz, (m) => merke(m, 'NAME'));
    // Stammdaten, Hand-Listen und Muster wie bisher (pseudonym.js: längster Treffer zuerst, nur ganze Wörter)
    t = tokenize(t, namen, { registry: reg, wortgrenze: true }).text.replace(/\[\[[A-Z][A-Z0-9_]*_\d+\]\]/g, (tok) => { marken.push(tok); return `⟦m${marken.length}⟧`; });
    // „Jorin Mooskamp 11.07.1974“: der Nachname sah wie eine Straße aus, darum war das Datum schon freigegeben. Hinter einem Namen entscheiden die beiden Regeln darunter.
    t = t.replace(/(⟦m\d+⟧[ \t,;|(*]{1,4})⟦f(\d+)⟧/g, (ganz, vor, n) => (/^\d{1,2}([./-])\d{1,2}\1\d{4}$/.test(frei[n - 1]) ? vor + frei[n - 1] : ganz));
    // Ein Tag aus dem vorigen Jahrhundert gleich hinter einem Namen ist ein Geburtsdatum, kein Belegdatum („Kunde: Mara Testfeld, 03.04.1980“)
    t = t.replace(/⟦m(\d+)⟧([ \t,;|(*]{1,4})(\d{1,2}([./-])\d{1,2}\4(?:19)\d{2})(?!\d)(?![ \t]*(?:Eintritt|Austritt|Beginn|Einzug|Auszug|Vertrag|Kauf|Baujahr|Gründung|Miete)(?:s|es)?(?!\p{L}))/gu, (ganz, n, zwischen, d) => (/^\[\[(?:\w+_)?(?:NAME|PERSON|KUNDE|MITARBEITER)_\d+\]\]$/.test(marken[n - 1]) ? `⟦m${n}⟧${zwischen}${merke(d, 'GEBURTSDATUM')}` : ganz));
    // Beim Kind ist jeder Tag aus einem früheren Jahr gleich hinter dem Namen ein Geburtsdatum (steht noch Text dahinter, erst ab dem vorletzten: „…, 07.09.2025 Kita Beitrag“)
    t = t.replace(/(?<!\p{L})((?:Kind(?:es|er)?|Sohn(?:es)?|Tochter|Schüler(?:in)?|Child(?:ren)?)[ \t]*:?[ \t]*(?:⟦m\d+⟧[ ]{0,2}(?:[\/&+,;]|und)[ ]{0,2}){0,5})⟦m(\d+)⟧([ \t,;|(*]{1,4})(\d{1,2}([./-])\d{1,2}\5(20\d{2}))(?!\d)(?=([ \t]+\p{L})?)/gu, (ganz, vor, n, zwischen, d, _t, jahr, wort) => (Number(jahr) < belegJahr() - (wort ? 1 : 0) && /^\[\[(?:\w+_)?(?:NAME|PERSON|KUNDE|MITARBEITER)_\d+\]\]$/.test(marken[n - 1]) ? `${vor}⟦m${n}⟧${zwischen}${merke(d, 'GEBURTSDATUM')}` : ganz));
    if (art !== 'datei') t = t.replace(DATEI_IM_TEXT, (m) => { const e = m.lastIndexOf('.'); return m.slice(0, e).split(/(⟦[mf]\d+⟧)/).map((x, i) => (i % 2 ? x : dateiMitStrasse(x, merke))).join('') + m.slice(e); });
    t = geklebteNamen(dateiNamen(nummernFinden(t, merke), merke), personenIm(t), (m) => merke(m, 'NAME'));
    if (art === 'datei') t = t.split(/(⟦[mf]\d+⟧)/).map((x, i) => (i % 2 ? x : dateiMitStrasse(x, merke))).join('');
    else {
      // Schicht 3: der gemeinsame Kern
      let r = maskieren(P, t, { personen: personenIm(t), stellen: [], nieVerdecken: schutz }, kmap);
      // „HERR Jorin-Ole „Jorin“ …“: der Rufname allein sperrte. Hier wird er verdeckt; war der Text in 0.1.32 gesperrt, bleibt er es (fassung32).
      for (let i = 0; i < 5 && r.leck; i++) { const vor = t; t = t.replace(new RegExp(`(?<![\\p{L}\\p{N}])${R(r.leck)}(?![\\p{L}\\p{N}])`, 'giu'), (m) => merke(m, 'NAME')); if (t === vor) break; r = maskieren(P, t, { personen: personenIm(t), stellen: [], nieVerdecken: schutz }, kmap); }
      if (r.schonPseudonymisiert) throw new KiSperre('Der Text sieht aus, als wäre er schon verdeckt.');
      if (r.leck) throw new KiSperre('Eine Angabe ließ sich nicht sicher verdecken.');
      kmap = Object.fromEntries(Object.entries(r.map).map(([k, w]) => [k, aufloesen(w)]));
      // Der Kern schreibt zu einem Diagnose-Schlüssel die Gruppe dazu („[Psyche]“); für die Buchhaltung wäre das eine Angabe zu viel.
      t = r.text.replace(/^⟦PSEUDONYMISIERT[^⟧]*⟧\n?/, '').replace(/(⟦ICD-\d+⟧) \[[^\]\n]*\]/g, '$1').replace(/⟦([A-Z][A-Z0-9_]*)-\d+⟧/g, (tok, typ) => {
        if (!(tok in kmap)) throw new KiSperre('Ein Platzhalter ist unbekannt.');
        return tokenFuerWert(reg, kmap[tok], typ);
      });
    }
    const aus = t.replace(/⟦m(\d+)⟧/g, (x, n) => marken[n - 1] ?? x).replace(/⟦f(\d+)⟧/g, (x, n) => frei[n - 1] ?? x);
    if (/[⟦⟧]/.test(aus)) throw new KiSperre('Ein Platzhalter blieb offen.');
    return aus;
  }

  /** Gegenkontrolle über alles, was hinausginge: bekannte Werte und alles schon Verdeckte darf nirgends mehr stehen. Einzelne Wörter ohne Ziffer
   *  ausgenommen: „Winter“ kann Name und Jahreszeit sein, das entscheidet der Kern an der Stelle (und prüft es selbst nach). */
  function pruefe(text) {
    let t = String(text).replace(/\[\[[A-Z][A-Z0-9_]*_\d+\]\]/g, ' ■ '); if (reSchutz) t = t.replace(reSchutz, ' ■ ');
    const betraege = [...t.matchAll(BETRAG)];
    for (const { wert: w } of imText(t, [...werte, ...reg.entries])) {
      if (!gegenkontrolle(w)) continue;
      if (w.length > LANG) { if (t.includes(w)) throw new KiSperre('Eine bekannte Angabe wäre lesbar geblieben.'); continue; }   // zu lang für einen Suchausdruck
      const re = wertRe(w); if (re && re.test(t) && stellen(re, t).some(([ab, bis]) => !betraege.some((b) => nurBetrag(b, ab, bis, t.slice(0, b.index))))) throw new KiSperre('Eine bekannte Angabe wäre lesbar geblieben.');
    }
  }
  return { verdecke, pruefe, basis, istNachname, zeichen: (wert, typ) => tokenFuerWert(reg, wert, typ), schutzStellen: (t) => stellen(reSchutz, t), map: () => reg.entries.slice(), stand: () => reg.entries.length };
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

/** Vorauswahl für viele Kunden: Werte, von denen im Text kein Teil steht, braucht die Maske nicht zu suchen. Verglichen wird so grob, dass jede Schreibweise,
 *  die der Kern noch als denselben Namen liest (Umlaut als ae oder a, 0/o, 1/l/i, rn/m, vv/w, c/e/o, gesperrt, getrennt, zusammengeschrieben), erhalten bleibt:
 *  jedes Zeichen wird für sich übersetzt, darum steht ein Teil des Textes auch in dessen grober Form. Im Zweifel bleibt der Wert drin. */
const GROB = { m: 'rn', w: 'vv', i: 'l', 1: 'l', '|': 'l', ß: 'ss', e: '', c: '', o: '', 0: '' };
const grob = (t) => String(t ?? '').normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}|]/gu, '').replace(/[mwi1|ßeco0]/g, (z) => GROB[z]);
const wortTeile = (w) => (String(w).normalize('NFC').match(/[\p{L}\p{M}\p{N}|]+/gu) || []).filter((x) => x.length >= 2);
const TAG = /^\d{4}-\d{2}-\d{2}$|^\d{1,2}\.\d{1,2}\.\d{2,4}$/;   // ein Datum gilt in jeder Schreibweise
/** Werte, die als Ganzes im Text stehen können */
const imText = (t, werte) => { if (werte.length < 20) return werte; const g = grob(t.replace(/⟦[mf]\d+⟧/g, ' ')); return werte.filter(({ wert }) => TAG.test(String(wert).trim()) || wortTeile(wert).every((x) => g.includes(grob(x)))); };
export function moeglicheAnker(anker, text) {
  const g = grob(text), da = (w) => g.includes(grob(w));
  return anker.filter((a) => {
    if (!a || a.schutz) return true;
    const wert = String(a.wert), w = wortTeile(wert);
    if (!w.length || TAG.test(wert.trim())) return true;
    if (PERSON_TYP.test(a.typ || '')) return w.some(da);
    if (/TELEFON$/.test(a.typ || '')) return da(wert.replace(/\D/g, '').slice(-6));   // die Vorwahl kann anders geschrieben sein
    // Alles andere wird nur als Ganzes gesucht, eine Anschrift auch in ihren Teilen
    return (/ADRESSE$/.test(a.typ || '') ? wert.split(/[,;\n]+/) : [wert]).some((x) => wortTeile(x).length && wortTeile(x).every(da));
  });
}

/** Leerzeichen und Tabulatoren in langem Wechsel: an ihnen rechnen die Suchausdrücke quadratisch (50 000 Zeichen: Sekunden, nach einem Text mit Tausenden Namen noch länger).
 *  Dann bleiben nur die Tabulatoren. Bis 2000 leere Spalten bleiben abzählbar (sonst rutschte eine Tabelle, und der Wert stünde nicht mehr unter „Geburtsdatum“): nach je 150
 *  steht ein Leerzeichen, weil `basis` gleiche Zeichen ab 200 kürzt. */
const leerKuerzen = (t) => String(t ?? '').replace(/[^\S\r\n]{200,}/g, (m) => { const n = m.split('\t').length - 1; return n <= 50 ? m : n <= 2000 ? '\t'.repeat(n).replace(/\t{150}/g, '$& ') : '\t'.repeat(n); });

/** Dieselben Angaben durch die Maske von 0.1.32, ungekürzt. Hätte sie nichts hinausgelassen, geht auch jetzt nichts hinaus. */
function fassung32(angaben, o) {
  try {
    const r = Fassung32.nachrichtenVerdecken([{ role: 'user', teile: angaben.map((x) => Fassung32.daten(x.text, { art: x.art })) }], o), k = new Map(r.map.map((e) => [e.token, e.wert]));
    return { texte: r.daten, wertVon: (tok) => k.get(tok) };
  } catch (e) { throw e?.name === 'KiSperre' ? new KiSperre(e.message) : e; }
}

/** Jeder Text für sich, ohne die einzelnen Namenswörter: „Schüler“ aus „Frau Schüler“ nähme sonst der Beschriftung „Schüler: …“ den Halt, und der Geburtstag daneben bliebe
 *  lesbar (unabhängige Prüfung 23.12.2026). Was so zusätzlich verdeckt wird, kommt dazu; lesbar wird dadurch nichts.
 *  ('zweiWoerter' mit einem Wort gibt es nur im Angebotsplaner: „Schild Mooskamp“ ohne die Ware.) */
const EIN_WORT = /^[\p{L}\p{M}'’.-]+$/u;
function einzeln(angaben, o) {
  const anker = Array.isArray(o.anker) ? o.anker.filter((a) => a.schutz || a.grund === 'zweiWoerter' || !EIN_WORT.test(String(a.wert).trim())) : o.anker;
  return angaben.map((x) => { const m = maskeBauen({ ...o, anker }), text = m.verdecke(x.text, x.art), k = new Map(m.map().map((e) => [e.token, e.wert])); return { text, wertVon: (tok) => k.get(tok) }; });
}

/**
 * Nachrichten verdecken. Zwei Durchgänge: im ersten lernt die Maske alle Namen, im zweiten wird mit diesem Wissen neu verdeckt – sonst stünde
 * ein Name lesbar im ersten Text, den erst der letzte als Namen verrät. Wirft KiSperre, wenn etwas unsicher ist.
 * @returns {{nachrichten:{role:string,content:string}[], daten:string[], map:{token:string,wert:string,typ:string}[]}}
 */
export function nachrichtenVerdecken(roh, o) {
  const nachrichten = roh.map((n) => ({ role: n.role, teile: teileVon(n).map((x) => (istFest(x) ? x : { ...x, text: leerKuerzen(x.text) })) }));
  const anker = Array.isArray(o.anker) ? moeglicheAnker(o.anker, nachrichten.flatMap((n) => teileVon(n).filter((x) => !istFest(x)).map((x) => x.text)).join('\n')) : o.anker;
  const m = maskeBauen({ ...o, anker });
  const angabenRoh = nachrichten.flatMap(teileVon).filter((x) => !istFest(x)), alt = fassung32(angabenRoh, o), allein = einzeln(angabenRoh, { ...o, anker });
  const tage = new Set(angabenRoh.flatMap((x) => belegtageIn(m.basis(x.text))));   // Belegdaten hinter „Datum:“, in allen Texten der Anfrage
  const netz = (x, i) => { const neu = m.verdecke(x.text, x.art); if (!String(x.text ?? '').trim()) return neu;
    const t = m.basis(x.text); return mitNetz(t, mitNetz(t, neu, alt.texte[i], m, alt.wertVon, tage), allein[i].text, m, allein[i].wertVon, tage); };
  const lauf = () => { let nr = 0; return nachrichten.map((n) => ({ role: n.role, teile: teileVon(n).map((x) => (istFest(x) ? { fest: true, text: x.text } : { text: netz(x, nr++), max: x.max })) })); };
  let aus = lauf();
  for (let i = 0, vor = 0; i < 3 && m.stand() !== vor; i++) { vor = m.stand(); aus = lauf(); }
  const angaben = [];
  const fertig = aus.map((n) => ({ role: n.role, content: n.teile.map((x) => {
    if (x.fest) return x.text;
    m.pruefe(x.text); const t = kuerzen(x.text, x.max); angaben.push(t); return t;
  }).join('') }));
  return { nachrichten: fertig, daten: angaben, map: m.map() };
}
