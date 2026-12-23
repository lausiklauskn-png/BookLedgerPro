// src/ai/namensmuster.js — Namen, die BLP NICHT kennt, nach Muster erkennen (Klaus 2026-10-26:
// „bei der Anonymisierung noch Namen mit einfügen, die nicht klar definiert sind … auch nach Muster").
//
// Bis hierher wurden vor der KI nur Namen verdeckt, die in Stammdaten oder „Weitere Namen" stehen;
// Modul 25 machte aus Anrede/Begrüßung/Grußformel VORSCHLÄGE, die erst ein Tipp verdeckt. Ein Name
// mitten im Belegtext („Rechnung an Thomas Berger", „z. Hd. Petra Klein") ging hinaus.
//
// Jetzt: diese Muster werden AUTOMATISCH verdeckt (Richtung „im Zweifel verdecken", wie ner.js) —
// und sichtbar: namenVorschlagBox zeigt jeden verdeckten Treffer gelb; ein Tipp „kein Name" nimmt
// ihn zurück und legt ihn unter „Nie verdecken" (kiNieVerdecken). Deshalb dürfen die Muster lieber
// einmal zu viel treffen („Hans Riegel" ist Haribo, wird als Person verdeckt — schadet der
// Kontierung nicht) als einmal zu wenig.
//
// Reine, deterministische Logik (Regex + Stoppliste), node-getestet in tests/run.mjs. Kein Modell,
// kein Netz. Grenzen: Namen in GROSSBUCHSTABEN, Namen ohne Vornamen und ohne Anrede/Kontext,
// fremdsprachige Anreden außer Mr/Mrs/Ms werden nicht erkannt.

import { ANKER_TYP } from './pseudonym.js';
import { KONTO_SYNONYME } from '../sbkim/kontoSynonyme.js';
import { SKR03_SEED } from '../domain/accounts.js';

export const MUSTER_GRUND = Object.freeze({
  ANREDE: 'anrede',        // Herr/Frau/Dr. … Name
  KONTEXT: 'kontext',      // z. Hd. / Ansprechpartner / Inhaber … Name
  ZWEI_WOERTER: 'zweiWoerter', // Vorname Nachname
  FIRMA: 'firma',          // Name + Rechtsform (GmbH, AG, e.K. …)
});

// Ein Namenswort: Großbuchstabe, dann Kleinbuchstaben (auch ä/ö/ü/ß, Akzente), optional mit Bindestrich-Teil
// oder Apostroph („O'Brien"), Länge ab 2. Kein ALLES-GROSS (Überschriften), keine Ziffern.
const WORT = "\\p{Lu}\\p{Ll}+(?:[-']\\p{Lu}?\\p{Ll}+)*";
// Adelspartikel / Namenszusätze zwischen Vor- und Nachname.
const PARTIKEL = '(?:(?:van der|van den|von der|von dem|von|van|de|der|den|zu|zur|da|di|du|le|la|del|della)[ \\t]+)?';
const TITEL = '(?:(?:Dr|Prof|Dipl|Ing|Mag|Med|Jur|Rer|Nat|Phil|Habil|Dent)\\.(?:-Ing\\.)?\\s*)*';

const ANREDE_RE = new RegExp('\\b(?:Herrn?|Frau|Hr\\.|Fr\\.|Mr\\.?|Mrs\\.?|Ms\\.?|Fräulein)\\s+' + TITEL + '(' + WORT + '(?:[ \\t]+' + PARTIKEL + WORT + '){0,2})', 'gu');
// Hinter einer Anrede oder „Dr.“ steht ein Name, auch „Herr von Heydekamp“, „FRAU ANNA MÜLLER“ und klein getippt „herr mooskamp“ (22.12.2026, Fund aus Workflow PDF Pro).
// Der Zusatz davor („von“, „de“) bleibt stehen, verdeckt wird der Name dahinter.
const ZUSATZ_LISTE = 'von und zu|van der|van den|van de|von der|von dem|von den|de la|vom|von|van|de|der|den|zum|zur|zu|da|di|du|le|la|del|della|ten|ter|al|el';
const ZUSATZ = `(?:(?:${ZUSATZ_LISTE}|${ZUSATZ_LISTE.toUpperCase()})[ \\t]+)`;
const VORSATZ = '(?:Herrn?|HERRN?|herrn?|Frau|FRAU|frau|Fräulein|FRÄULEIN|fräulein|Hr\\.|HR\\.|Fr\\.|FR\\.|Mrs?\\.?|MRS?\\.?|Ms\\.?|MS\\.)', GRAD = '(?:(?:Dr|DR|dr|Prof|PROF|prof|Dipl|DIPL|Ing|ING|Mag|MAG|med|MED|jur|JUR|rer|nat|phil|habil|dent|h\\. ?c)\\.(?:-Ing\\.)?[ \\t]*)';
const NW_GROSS = "\\p{Lu}(?:\\.(?=[ \\t]?\\p{Lu})|[\\p{L}'’-]+)", NW_KLEIN = "\\p{Ll}[\\p{Ll}'’-]{2,}";
const VOR_NAMEN = `(?<![\\p{L}\\p{N}-])(?:${VORSATZ}[ \\t]+${GRAD}{0,5}|(?:Dr|DR|Prof|PROF)\\.[ \\t]*${GRAD}{0,5})${ZUSATZ}?`;
const ANREDE_GROSS_RE = new RegExp(`(${VOR_NAMEN})(${NW_GROSS}(?:[ \\t]+(?:und[ \\t]+|u\\.[ \\t]*|&[ \\t]*)?${ZUSATZ}?${NW_GROSS}|[ \\t]+[(„“\"]${NW_GROSS}[)“”\"]){0,4})`, 'gu'), ANREDE_KLEIN_RE = new RegExp(`(${VOR_NAMEN})(${NW_KLEIN}(?:[ \\t]+${NW_KLEIN})?)(?![\\p{L}\\p{N}-])`, 'gu');
const NUR_ZUSATZ = new RegExp(`^(?:${ZUSATZ_LISTE.replace('von und zu|', '')}|und)$`, 'i');
// Gewöhnliche Wörter hinter „Herr“/„Frau“ („meine Frau hat bezahlt“)
export const istSatzwort = (wort) => SATZWORT.has(wort);
const SATZWORT = new Set('und oder hat habe haben hatte hatten ist sind war waren wird wurde werden wurden kann können konnte will wollte soll sollte muss musste möchte darf zahlt zahlte zahlen bezahlt bezahlte überweist überwies überwiesen kauft kaufte gekauft bekommt bekam erhält erhielt bringt brachte gibt gab sagt sagte arbeitet arbeitete wohnt schreibt schrieb schickt schickte braucht macht machte geht ging kommt kam holt holte nimmt nahm fährt fuhr mit ohne nach nicht noch nur auch schon sehr sowie als wie wenn weil dass aber doch dann dort hier heute gestern jetzt immer wieder den dem des ein eine einen einem einer eines mein meine meinem meiner meinen sein seine seinem seiner ihr ihre ihrem ihrer uns unser unsere ich wir sie ihn ihm mich mir sich'.split(' '));
const KONTEXT = '(?:z\\.\\s?Hd\\.|z\\.\\s?H\\.|zu Händen(?: von)?|Ansprechpartner(?:in)?|Kontakt(?:person)?|Inhaber(?:in)?|Kund(?:e|in)|Sachbearbeiter(?:in)?|Bearbeiter(?:in)?|Berater(?:in)?|Geschäftsführer(?:in)?|Vertreten durch|Mieter(?:in)?|Vermieter(?:in)?|Patient(?:in)?|Mandant(?:in)?|Empfänger(?:in)?|Auftraggeber(?:in)?|Attn\\.?|Attention)', KONTEXT_WERT = TITEL + '(' + WORT + '(?:[ \\t]+' + PARTIKEL + WORT + '){0,3})';
const KONTEXT_RE = new RegExp(KONTEXT + '(?:\\s*:)?\\s+' + KONTEXT_WERT, 'gu');
// „L. Kowalzik“, „gez. Kowalzik“, „i. A. Kowalzik“ – nicht „z. B. Papier“
const KURZ_RE = new RegExp('(?<![\\p{L}\\p{N}.])(?:(?:[Gg]ez|i\\. ?A|i\\. ?V)\\.[ \\t]*)((?:\\p{Lu}\\.[ \\t]?){0,2}' + WORT + ')|(?<![\\p{L}\\p{N}.]|[zuo]\\.[ \\t]?)((?:\\p{Lu}\\.[ \\t]?){1,2}' + WORT + ')', 'gu');
// „Tankbeleg-Kowalzik“: ein Name an einem Belegwort
const BELEG_STRICH_RE = /(?<![\p{L}\p{N}-])\p{L}*(?:beleg|rechnung|quittung|vertrag|mahnung|gutschrift|angebot|bon)-(\p{Lu}\p{Ll}{2,})(?![\p{L}\p{N}-])/giu;
const KEIN_ANHANG = /^(?:kopie|scan|original|entwurf|storno|duplikat|vorlage|muster|text|datei|liste|ordner|eingang|ausgang|prüfung|korrektur|service|abo)$/i;
const FIRMA_RE = new RegExp('\\b((?:' + WORT + '|\\p{Lu}{2,}|&|\\+)(?:[ \\t]+(?:' + WORT + '|\\p{Lu}{2,}|&|\\+)){0,4}\\s+(?:GmbH(?:\\s*&\\s*Co\\.?\\s*KGaA|\\s*&\\s*Co\\.?\\s*KG)?|AG|UG(?:\\s*\\(haftungsbeschränkt\\))?|KG|KGaA|OHG|GbR|e\\.\\s?K\\.|e\\.\\s?V\\.|SE|mbH|Ltd\\.?|Inc\\.?|LLC|S\\.A\\.|B\\.V\\.|N\\.V\\.|Sàrl|S\\.r\\.l\\.))(?=[\\s,.;:)]|$)', 'gu');
const ZWEI_RE = new RegExp('(?<![\\p{L}\\p{N}-])(' + WORT + ')[ \\t]+(?:(' + WORT + ')[ \\t]+)?' + PARTIKEL + '(' + WORT + ')(?![\\p{L}\\p{N}-])', 'gu');

// Wörter, die groß geschrieben in Belegen vorkommen, aber keine Namen sind. Trifft eines der beiden
// Wörter eines Zwei-Wort-Treffers hier (kleingeschrieben), ist es kein Name. Monate, Wochentage,
// Rechnungs- und Zahlungswörter, Banken, Satzanfänge, Grußformeln, Adresswörter.
const STOPP = new Set(`
januar februar märz april mai juni juli august september oktober november dezember
montag dienstag mittwoch donnerstag freitag samstag sonntag
rechnung rechnungsnummer rechnungsdatum nummer nr datum betrag gesamt gesamtbetrag summe netto brutto mwst ust umsatzsteuer steuer
zwischensumme endbetrag rabatt skonto zahlbar zahlung zahlungsziel fällig innerhalb tage tagen bis sofort bar überweisung lastschrift
lieferung lieferdatum lieferschein leistung leistungsdatum leistungszeitraum frei haus versand versandkosten porto verpackung
menge anzahl stück flasche flaschen packung packungen karton kartons paket pakete liter kilo kg einzelpreis preis gesamtpreis position pos artikel artikelnummer beschreibung bezeichnung einheit
kunde kundin kunden kundennummer kundennr lieferant lieferanten lieferantin ansprechpartner ansprechpartnerin kontakt kontaktperson sachbearbeiter sachbearbeiterin bearbeiter bearbeiterin berater beraterin mieter mieterin vermieter vermieterin patient patientin mandant mandantin empfänger empfängerin auftraggeber auftraggeberin absender absenderin zahlungsempfänger rechnungssteller attn attention auftrag auftragsnummer bestellung bestellnummer angebot angebotsnummer vertrag vertragsnummer
konto kontonummer bank bankverbindung sparkasse volksbank raiffeisenbank postbank commerzbank bic iban swift
name vorname nachname familienname geburtsname geburtsdatum wohnung fläche etage stockwerk links rechts
person personen
sehr geehrte geehrter geehrten damen herren herr herrn frau fräulein dr prof dipl ing mag liebe lieber hallo guten tag morgen abend
mit freundlichen freundlichem besten herzlichen herzliche viele vielen dank grüßen gruß grüße hochachtungsvoll
anbei beiliegend bitte danke zahlen prüfen bestätigen senden
seite blatt anlage anhang hinweis hinweise bemerkung bemerkungen notiz bedingungen agb impressum
firma gmbh ag kg ug ohg gbr inhaber geschäftsführer handelsregister amtsgericht sitz
straße strasse str weg platz gasse allee ring damm ufer markt chaussee postfach plz ort stadt
deutschland österreich schweiz berlin hamburg münchen köln frankfurt stuttgart düsseldorf leipzig dresden hannover nürnberg bremen wien zürich
telefon tel fax mobil mail email internet web www
kasse kassenbon bon beleg quittung gutschrift storno mahnung erinnerung
büro bürobedarf material miete strom gas wasser heizung versicherung beitrag gebühr gebühren honorar
euro eur cent ust-idnr steuernummer finanzamt
der die das ein eine einer eines und oder für von zu zum zur im in am an auf aus bei nach über unter vor ohne gegen durch
ihr ihre ihrer ihren ihrem unser unsere wir sie ich es dies diese dieser dieses
total invoice amount date due payment thank you dear regards sincerely best kind yours
`.split(/\s+/).filter(Boolean));

// Waren- und Kostenwörter aus Kontenrahmen und Konto-Stichworten („Büromaterial Druckerpapier“, „Diesel Kraftstoff“): zwei davon nebeneinander sind
// kein Name, und die Kontierung lebt von ihnen (22.12.2026). Ein einzelnes neben einem fremden Wort zählt weiter als möglicher Name.
// Dazu gewöhnliche Belegwörter, die der Kontenrahmen nicht nennt („Reparatur Tür“, „Aral Tankstelle“). Keine Vornamen und keine gängigen Nachnamen
// eintragen: ein Treffer bleibt nur lesbar, wenn ALLE seine Wörter bekannt sind – „Reparatur Berger“ wird weiter verdeckt.
const BELEGWORT = new Set(`reparatur reparaturen wartung instandhaltung instandsetzung montage einbau austausch inspektion renovierung sanierung malerarbeiten elektroarbeiten
tür türen fenster fassade lagerhalle garage stellplatz gebäude nebenkosten hausmeister müllabfuhr abfall entsorgung
tankstelle tankfüllung tanken benzin diesel kraftstoff fahrkarte fahrkarten fahrschein ticket parkschein parkhaus parkgebühr taxi mietwagen reifen
ölwechsel werkstatt autowäsche hotel übernachtung flug bahnfahrt kopierpapier druckerpapier toner druckerpatrone tinte ordner briefmarken umschläge kugelschreiber einschreiben
laptop drucker monitor computer tastatur bildschirm handy smartphone software lizenz hosting domain internet festnetz mobilfunk
reinigung reinigungsmittel putzmittel werkzeug schrauben lampen leuchtmittel möbel büromöbel schreibtisch bürostuhl regal kaffee getränke verpflegung bewirtung geschäftsessen
werbung anzeige flyer visitenkarten schulung seminar fortbildung fachbuch zeitschrift steuerberatung buchhaltung rechtsberatung spende`.split(/\s+/));
// Marken und Wörter, die auch ein Name sein können: neben einem anderen Belegwort lesbar, neben einem fremden Wort nicht.
const MARKEN = new Set('lager dach super abo aral shell esso telekom vodafone amazon ebay paypal rewe edeka aldi lidl ikea dhl lufthansa microsoft deutsche bahn post google adobe hetzner ionos strato online cloud'.split(' '));
// Behörden, Kassen, Verbände, Anbieter: als erstes Wort hinter „Empfänger:“ oder „Absender:“ meinen sie eine Stelle, keine Person (keine Nachnamen eintragen)
const STELLE = new Set(`stadt gemeinde landkreis kreisverwaltung amt agentur bundesagentur behörde finanzamt hauptzollamt zoll amtsgericht landgericht arbeitsgericht stadtwerke stadtkasse kreiskasse landeskasse bundeskasse ministerium
hdi arag debeka devk vhv hansemerkur ergo kfz ust zulassungsstelle
universität hochschule schule grundschule gymnasium volkshochschule kita kindergarten klinik klinikum krankenhaus zahnarztpraxis arztpraxis verein verband kammer handwerkskammer genossenschaft berufsgenossenschaft stiftung krankenkasse
kirchengemeinde kirchenkreis jobcenter rentenversicherung gema ihk hwk aok bkk ikk dak tkk barmer knappschaft tüv dekra bg vbg adac datev gez dhl dpd ups gls ard zdf netflix spotify paypal amazon ebay aldi lidl rewe edeka penny netto
ikea shell aral esso telekom vodafone telefonica lufthansa microsoft google adobe hetzner ionos allianz axa ergo huk`.split(/\s+/));
export const istStelle = (wort) => STELLE.has(String(wort).toLowerCase());
// Belegwörter, die kein Nachname sind. Nichts eintragen, was auch ein Name sein kann (Post, Bank, Ring, Mai, Freitag, Holz, Menge, Ort, Stück, Herr, Person, Gebühr).
const NIE_NAME = new Set(`rechnung rechnungen rechnungsnummer rechnungsdatum nummer datum betrag gesamtbetrag gesamt summe netto brutto mwst umsatzsteuer miete nebenkosten kaution quittung beleg belegnummer lieferschein lieferung
gutschrift überweisung lastschrift zahlung zahlungsziel anzahl artikel artikelnummer einzelpreis gesamtpreis bestellung angebot auftrag vertrag vertragsnummer kundennummer konto kontonummer iban bic
geburtsdatum geburtsname vorname nachname name familienname straße strasse hausnummer plz telefon telefax mobil email anschrift adresse personen herrn frau firma schrauben
dübel versicherung beitrag honorar reparatur wartung büromaterial porto`.split(/\s+/));
export const istNieName = (wort) => NIE_NAME.has(String(wort).toLowerCase());
const FACHWORT = new Set([...Object.values(KONTO_SYNONYME), ...SKR03_SEED.map((k) => k.name)].join(' ').toLowerCase().split(/[^\p{L}-]+/u).filter((w) => w.length >= 4));
const FACH_ENDE = [...FACHWORT].filter((w) => w.length >= 6);
/** Fachwort oder ein damit zusammengesetztes Wort („Büromaterial“). */
export const istFachwort = (wort) => { const w = wort.toLowerCase(); return FACHWORT.has(w) || FACH_ENDE.some((f) => w.length > f.length + 2 && w.endsWith(f)); };

/** Nur für das Zwei-Wort-Muster. Bei bekannten Namen gilt weiter istFachwort allein: ein Kunde „Lager“ bleibt verdeckt. */
export const istBelegwort = (wort) => BELEGWORT.has(wort.toLowerCase()) || MARKEN.has(wort.toLowerCase()) || istFachwort(wort);

/** Sachwort ohne zweite Bedeutung als Name: steht es neben einem fremden Namen, bleibt es lesbar („Reparatur [Name]“). */
export const istSachwort = (wort) => BELEGWORT.has(String(wort).toLowerCase()) || SACHWORT.has(String(wort).toLowerCase());
const SACHWORT = new Set('rechnung miete büromiete büro büromaterial lieferung zahlung überweisung heizung strom wasser versicherung honorar gutschrift quittung porto wohnung bäckerei konditorei metzgerei fleischerei apotheke tischlerei schreinerei malerbetrieb restaurant gaststätte gasthaus café pizzeria friseur buchhandlung druckerei spedition autohaus baumarkt supermarkt getränkemarkt'.split(' '));

const ADRESSE_RE = /(?:straße|strasse|str\.|weg|platz|gasse|allee|ring|damm|ufer|chaussee)$/iu;

export function istStopp(wort) {
  const w = String(wort || '').toLowerCase().replace(/\.$/, '');
  return STOPP.has(w) || ADRESSE_RE.test(w);
}

// Fassung 0.1.31 für das Sicherheitsnetz (maske.js): dort waren „Person“ und „Personen“ keine Stoppwörter
export const stoppAlt = (w) => istStopp(w) && !/^person(?:en)?\.?$/i.test(w);
const istStoppwort = istStopp;

/** Sechs und mehr Striche in einem Wort: Trennlinie oder Kunstwort, kein Name (sehr lange Ketten verdeckt maske.js als Ganzes). */
const istKette = (w) => w.split('-').length > 6;
/** Fundstelle ohne Sachwörter am Rand („Reparatur Hans Beispiel“ → „Hans Beispiel“), ebenso ohne zwei Belegwörter davor („Aral Tankstelle …“). */
function ohneSachwort(src, z) {
  const roher = src.slice(z.start, z.end); let wert = roher.trim(), start = z.start + roher.indexOf(wert);
  for (let v; (v = /^(\S+)[ \t]+(?=(\S+))/.exec(wert)) && (istSachwort(v[1]) || (MARKEN.has(v[1].toLowerCase()) && istSachwort(v[2]) && /^\S+[ \t]+\S+[ \t]+\S/.test(wert)));) { start += v[0].length; wert = wert.slice(v[0].length); }
  for (let h; (h = /[ \t]+(\S+)$/.exec(wert)) && istSachwort(h[1]);) wert = wert.slice(0, h.index);
  return { wert, start, end: start + wert.length };
}
const STUECK = 200;
/** Eine Folge in Stücke von höchstens rund 200 Zeichen, geteilt nur zwischen Wörtern. */
function stuecke(src, z) {
  if (z.end - z.start <= STUECK) return [z];
  const aus = []; let start = z.start, ende = z.start;
  for (const w of src.slice(z.start, z.end).matchAll(/\S+/g)) { const e = z.start + w.index + w[0].length; if (e - start > STUECK && ende > start) { aus.push({ start, end: ende }); start = z.start + w.index; } ende = e; }
  aus.push({ start, end: ende }); return aus;
}

function ueberlappt(a, b) { return a.start < b.end && b.start < a.end; }

// Ein Treffer ist geschützt, wenn er einen „Nie verdecken"-Begriff (ganz oder als Wort) enthält.
function geschuetzt(wert, schutz) {
  const w = String(wert).toLowerCase();
  return schutz.some((s) => s && w.includes(String(s).toLowerCase()));
}

/**
 * Erkennt Namen nach Muster. Rein, deterministisch.
 * @param {string} text
 * @param {{schutz?: string[]}} [options] Begriffe aus „Nie verdecken": ein Treffer, der einen davon enthält, entfällt.
 * @returns {{wert:string, typ:string, grund:string, start:number, end:number}[]} nach Position, überlappungsfrei
 */
export function namenImText(text, { schutz = [], alt = false } = {}) {
  const istStopp = alt ? stoppAlt : istStoppwort;
  const src = String(text == null ? '' : text);
  const roh = [];
  const sammle = (re, grund, typ, gruppe = 1) => {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(src))) {
      let wert = (m[gruppe] || '').trim();
      // „Kunde: Jorin Mooskamp Datum: …“ – das nächste Feld gehört nicht zum Namen (sonst gälte „Datum“ überall als Teil davon)
      if (!alt && /^[ \t]*:/.test(src.slice(re.lastIndex, re.lastIndex + 9))) for (let h; (h = /[ \t]+(\S+)$/.exec(wert)) && istStopp(h[1]);) wert = wert.slice(0, h.index);
      if (wert) roh.push({ wert, typ, grund, start: m.index + m[0].indexOf(wert), end: m.index + m[0].indexOf(wert) + wert.length });
      if (m.index === re.lastIndex) re.lastIndex++;
    }
  };
  // Firma: führende Rollenwörter („Lieferant Muster GmbH") gehören nicht zum Namen.
  FIRMA_RE.lastIndex = 0;
  let f;
  while ((f = FIRMA_RE.exec(src))) {
    let wert = f[1], start = f.index + f[0].indexOf(f[1]);
    let worte = wert.split(/[ \t]+/);
    while (worte.length > 1 && istStopp(worte[0])) { start += worte[0].length + 1; worte = worte.slice(1); }
    wert = src.slice(start, f.index + f[0].indexOf(f[1]) + f[1].length).trim();
    if (wert) roh.push({ wert, typ: ANKER_TYP.FIRMA, grund: MUSTER_GRUND.FIRMA, start, end: start + wert.length });
    if (f.index === FIRMA_RE.lastIndex) FIRMA_RE.lastIndex++;
  }
  sammle(ANREDE_RE, MUSTER_GRUND.ANREDE, ANKER_TYP.PERSON);
  sammle(KONTEXT_RE, MUSTER_GRUND.KONTEXT, ANKER_TYP.PERSON);
  const ohneKlammer = (w) => w.replace(/^[(„“"]|[)“”"]$/g, ''), kein = (x) => { const w = ohneKlammer(x); return istStopp(w) || istBelegwort(w) || istSachwort(w); };
  for (const [re, klein] of alt ? [] : [[ANREDE_GROSS_RE, false], [ANREDE_KLEIN_RE, true]]) for (const f of src.matchAll(re)) {
    // Wort für Wort: das erste zählt immer als Name (außer „Herr und Frau“, „Frau Dr.“), danach ist beim ersten Sachwort Schluss
    const ab = f.index + f[1].length, worte = [...f[2].matchAll(/\S+/g)].map((w) => ({ w: w[0], start: ab + w.index, end: ab + w.index + w[0].length }));
    if (/^(?:herrn?|frau|firma|familie|dr|prof|damen|herren|und)\.?$/i.test(worte[0].w) || (klein && (SATZWORT.has(worte[0].w) || kein(worte[0].w)))) continue;
    // … aber erst, wenn Vor- und Nachname schon dastehen: „Herr Peter Post“, „Frau Dörthe Freitag“ (Rufname in Klammern oder Anführungszeichen zählt nicht)
    let n = 1, zahl = 1;
    for (; n < worte.length && !(klein && SATZWORT.has(worte[n].w)); n++) {
      const w = worte[n].w; if (NUR_ZUSATZ.test(w)) continue;
      if (kein(w) && (klein || zahl > 1 || istNieName(w))) break;
      if (!/^[(„“"]/.test(w)) zahl++;
    }
    while (n > 1 && NUR_ZUSATZ.test(worte[n - 1].w)) n--;
    // In Großbuchstaben jedes Stück für sich: sonst gälte „VON“ überall im Text als Teil des Namens
    const teile = []; let auf = null;
    for (const x of worte.slice(0, n)) { if (x.w === x.w.toUpperCase() && NUR_ZUSATZ.test(x.w)) { auf = null; continue; } if (auf) auf.end = x.end; else teile.push(auf = { start: x.start, end: x.end }); }
    for (const x of teile) roh.push({ wert: src.slice(x.start, x.end), typ: ANKER_TYP.PERSON, grund: MUSTER_GRUND.ANREDE, ...x });
  }
  KURZ_RE.lastIndex = 0;
  for (const k of src.matchAll(KURZ_RE)) {
    const wert = k[1] || k[2], wort = wert.replace(/^(?:\p{Lu}\.[ \t]?)+/u, ''), start = k.index + k[0].lastIndexOf(wert);
    // „Typ B. Lampe“, „3 x A. Winkel“: der Buchstabe benennt eine Ausführung
    if (!k[1] && /(?:^|[^\p{L}])(?:typ|modell|klasse|größe|gr\.|gruppe|reihe|serie|variante|ausführung|abschnitt|teil|pos\.?|x)[ \t]*$/iu.test(src.slice(Math.max(0, k.index - 16), k.index))) continue;
    if (!istStopp(wort) && !istBelegwort(wort)) roh.push({ wert, typ: ANKER_TYP.PERSON, grund: MUSTER_GRUND.KONTEXT, start, end: start + wert.length });
  }
  for (const b of src.matchAll(BELEG_STRICH_RE)) {
    const wert = b[1], start = b.index + b[0].length - wert.length;
    if (/^\p{Lu}/u.test(wert) && !KEIN_ANHANG.test(wert) && !istStopp(wert) && !istBelegwort(wert)) roh.push({ wert, typ: ANKER_TYP.PERSON, grund: MUSTER_GRUND.KONTEXT, start, end: start + wert.length });
  }
  // Zwei-Wort-Namen: beide Wörter dürfen keine Stoppwörter sein.
  const zwei = [];
  ZWEI_RE.lastIndex = 0;
  let m;
  while ((m = ZWEI_RE.exec(src))) {
    const [ganz, vor, mitte, nach] = m;
    // Alle Wörter des Fensters müssen ein Name sein können. Passt das letzte nicht („Mara Testfeld Rechnung“), zählen die beiden davor.
    const gut = (w) => !istStopp(w) && !istKette(w), name = (...w) => w.every(gut) && !w.every(istBelegwort);
    if (mitte === undefined ? name(vor, nach) : name(vor, mitte, nach)) zwei.push({ start: m.index, end: m.index + ganz.trimEnd().length });
    else if (mitte !== undefined && name(vor, mitte)) zwei.push({ start: m.index, end: m.index + ganz.indexOf(mitte, vor.length) + mitte.length });
    if (m.index === ZWEI_RE.lastIndex) ZWEI_RE.lastIndex++;
    else ZWEI_RE.lastIndex = m.index + vor.length;   // überlappend weitersuchen („Anna Maria Berg" → auch „Maria Berg")
  }
  // Das Muster sieht höchstens drei Wörter: überlappende Treffer sind eine Wortfolge – sonst bliebe vom Namen am Ende ein Teil stehen.
  const folgen = [];
  for (const z of zwei) { const l = folgen[folgen.length - 1]; if (l && z.start < l.end) l.end = Math.max(l.end, z.end); else folgen.push({ ...z }); }
  // Sehr lange Folgen (Zeilen aus lauter großgeschriebenen Wörtern) in Stücken: aus jedem Treffer wird später ein Suchausdruck
  for (const z of folgen.flatMap((x) => stuecke(src, x))) roh.push({ ...ohneSachwort(src, z), typ: ANKER_TYP.PERSON, grund: MUSTER_GRUND.ZWEI_WOERTER });
  // Bei Überlappung gewinnt der Treffer mit Kontext (Firma, Anrede, z. Hd.) vor dem bloßen Zwei-Wort-Muster,
  // dann der längere („Berater Petra Klein": Kontext „Petra Klein", nicht Zwei-Wort „Berater Petra").
  const RANG = { [MUSTER_GRUND.FIRMA]: 0, [MUSTER_GRUND.ANREDE]: 1, [MUSTER_GRUND.KONTEXT]: 1, [MUSTER_GRUND.ZWEI_WOERTER]: 2 };
  roh.sort((a, b) => RANG[a.grund] - RANG[b.grund] || (b.end - b.start) - (a.end - a.start) || a.start - b.start);
  const behalten = [];
  for (const k of roh) {
    if (geschuetzt(k.wert, schutz)) continue;
    if (!behalten.some((b) => ueberlappt(k, b))) { behalten.push(k); continue; }
    // Überlappt eine Wortfolge einen besseren Treffer („Herr Müller Mara Testfeld …“), bleibt ihr Rest verdeckt, statt mit wegzufallen
    if (k.grund !== MUSTER_GRUND.ZWEI_WOERTER) continue;
    let reste = [[k.start, k.end]];
    for (const b of behalten) reste = reste.flatMap(([v, e]) => (b.end <= v || b.start >= e ? [[v, e]] : [[v, b.start], [b.end, e]].filter(([p, q]) => q > p)));
    for (const [v, e] of reste) {
      const r = ohneSachwort(src, { start: v, end: e });
      if (/\p{Lu}\p{L}/u.test(r.wert) && !r.wert.split(/\s+/).every((w) => istBelegwort(w) || istSachwort(w) || istStopp(w) || istKette(w)) && !geschuetzt(r.wert, schutz)) behalten.push({ ...k, ...r });
    }
  }
  behalten.sort((a, b) => a.start - b.start);
  return behalten;
}

/**
 * Anker-Liste für pseudonym.tokenize(): entdoppelt nach Wert; `bekannt` (Stammdaten, Weitere Namen)
 * wird ausgelassen, die exakten Anker stehen ohnehin vorn. Mit `scope` tragen die Typen den Präfix
 * (EXTERN_PERSON …, wie ner.piiAnker im Briefkasten-Modus).
 * @param {string} text
 * @param {{schutz?:string[], bekannt?:string[], scope?:string}} [options]
 * Dazu, was nur die Regeln von 0.1.31 finden (netz: 'nur') oder auch sie (netz: 'auch'): maske.js lässt sie als Sicherheitsnetz mitlaufen. Für alles andere gilt 'nur' nicht.
 * @returns {{wert:string, typ:string, grund:string, netz?:'nur'|'auch'}[]}
 */
export function musterAnker(text, { schutz = [], bekannt = [], scope } = {}) {
  const b = new Set((bekannt || []).map((w) => String(w == null ? '' : w).trim()).filter(Boolean));
  const gesehen = new Set();
  const out = [];
  const s = String(scope == null ? '' : scope).trim();
  const alt = new Map(namenImText(text, { schutz, alt: true }).map((t) => [t.wert, t]));
  const dazu = (t, netz) => {
    if (gesehen.has(t.wert) || b.has(t.wert)) return;
    gesehen.add(t.wert);
    out.push({ wert: t.wert, typ: s ? `${s}_${t.typ}` : t.typ, grund: t.grund, ...(netz ? { netz } : {}) });
  };
  for (const t of namenImText(text, { schutz })) dazu(t, alt.has(t.wert) ? 'auch' : '');
  for (const t of alt.values()) dazu(t, 'nur');
  return out;
}
