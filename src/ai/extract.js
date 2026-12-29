// src/ai/extract.js
// Heuristische Extraktion von Buchungs-Feldern aus Beleg-TEXT (rein, testbar).
// Quelle des Textes: eingefügt/abgetippt ODER aus Google Vision EU (ai/vision.js).
// Dieses Modul kennt keine KI — nur robuste Regex-Heuristik.

import { altBrutto, betraegeImText, betraegeInZeile, betragText, GEGEBEN, KARTE, mitMinuszeichen, nettoUndSteuer, restZahlen, RUECKGELD, SUMMENWORT, vorgeschlagen, zeilenart } from '../domain/betragLeser.js';
import { erkenneAbsender, absenderAusGruss } from '../vendor/sortierkern/erkennen.js';
import { nummerAb } from '../domain/auszugText.js';

/** Zeilen mit „gesamt“ oder „Summe“, die nicht den Betrag der Rechnung nennen. */
const KEINE_RECHNUNGSSUMME = /kredit(?:limit|rahmen|linie)|limit|verfügungsrahmen|verfügbar|guthaben|(?:gesamt|jahres|monats)umsatz|kontostand|(?:alter|neuer|bisheriger|letzter)\s+(?:saldo|stand)|vorjahr|vormonat|ersparnis|gespart|sparen|sie\s+spar|punkte|bonus|warenwert\s+ab|versandkostenfrei|mindest(?:bestell|umsatz)|jahresumsatz|umsatz\s+gesamt/i;
const OFFENER_REST = /rest(?:zahlung|betrag|schuld|summe|forderung)|nachzahlung|noch\s+(?:offen|zu\s+zahlen)|offener\s+betrag|verbleib(?:en|t)|zahlbetrag|zu\s+überweisen/i;
const ZUSCHLAG = /versand|porto|fracht|liefer(?:ung|kosten)|pfand|trinkgeld|auslagen|gebühr|steuerfrei|rundung/i;
const ANGEZAHLT = /abschl[aä]g|anzahlung|vorauszahlung|vorauskasse|bereits\s+(?:gezahlt|bezahlt|geleistet)|teilzahlung|teilrechnung|teilbetrag|(?<!\p{L})(?:akonto|[aà]\s?conto)|(?:sicherheits)?einbehalt/iu, ABSCHLAGSRECHNUNG = /(?<!\p{L}|(?:Artikel|Art\.|Modell|Typ)(?:[-. ]?Nr\.?)?[ \t:]*)A\.?R\.?\s*(?:Nr\.?\s*)?\d/u;   // „abzgl. AR 1 vom 01.03.“, nicht „Artikel AR 2“
/** Hier kommt vielleicht Geld zurück: kein Betrag, der zu zahlen ist. */
const ERSTATTUNG = /erstattung|(?:wir|werden)\s+(?:\S+\s+)?überw(?:eisen|iesen)|guthaben/i, ERSTATTUNG_KOPF = /^[ \t]*(?:ihre?[ \t]+)?(?:rück)?erstattung(?:sbetrag)?[ \t]*:?[ \t]*$/im;
/** Guthaben auf einer Karte, die hier verkauft, aufgeladen oder benutzt wurde: keine Erstattung. */
const KARTENGUTHABEN = /(?:geschenk|gutschein|prepaid|guthaben)[- ]?karte|prepaid/i, KOMMT_ZURUECK = /erstatt|überw|aus(?:ge)?zahl|gutschr|gutgeschr|rück(?:ge)?zahl|zurück(?:ge)?zahl/i;
/** Zeilen, die nur etwas erklären: „Bei Zahlung innerhalb von 10 Tagen 2 % Skonto: 116,62“, „Sie haben 5,00 gespart“. */
const NUR_HINWEIS = /gespart|ersparnis|(?:bei|zahlung|zahlbar)[^\n]{0,30}(?:innerhalb|binnen|tagen|bis\s+zum)/i;
const VERLESENES_ENDE = /\p{L}[^\d]*\s(\d{1,3}(?:[.,' ]?\d{3})*(?:(?:\s?[,.:;·]{1,3}\s?|\s)\d{2}|,\d{3})(?:\s?(?:€|eur))?)\s*[A-Z]?\s*$/iu;
/** Nummern, die Kassen und Kartengeräte unter die Summe drucken. */
const KASSENNUMMER = /terminal|trace|genehmig|autoris|transaktion|vorgang|filiale|markt|kunde|personal|bedien|konto|signatur|(?<!\p{L})[a-z]{2}\d{2}(?:\s|$)|(?<!\p{L})(?:id|ta|vu|pos|plz|aid|tid|as|hrb?|ust)(?!\p{L})/iu;
/** Kommt unter der Summe noch dazu: nie eine Fußzeile. */
const ZUSCHLAGSWORT = /zuschlag|aufschlag|aufpreis|mahn|gebühr|pfand|versand|porto|fracht|trinkgeld|lieferkosten|kaution|service|express|zzgl|zuzüglich/i;
/** Eng gehalten (Prüfung vom 29.12.2026: „Treuebonus -5,00“ galt als Fußzeile): Was unter der Summe steht und nichts an ihr ändert. Minus, Abzug und Zuschlag sind es nie. */
const FUSSZEILE = /stammkapital|grundkapital|enthalten|^\s*mindest(?:bestell|umsatz)|kredit(?:limit|rahmen|linie)|verfügungsrahmen|jahresumsatz|gespart|sie\s+spar/iu, FUSSZEILE_OHNE_EURO = /verbrauch|zähler|gewicht|kwh|(?<!\p{L})menge(?!\p{L})|postfach|nummer|nr\.|vertragskonto|uhrzeit|datum/iu;
const EINHEITSWORT = /(?<!\p{L})(?:kwh|kg|gramm|km|m²|m³|qm|cbm|ltr|liter|stk|stück)(?!\p{L})/iu;
const UHRZEITEN = /(?<!\d)(?:[01]?\d|2[0-4])(?:[.:][0-5]\d)?\s?(?:-|–|bis)\s?(?:[01]?\d|2[0-4])(?:[.:][0-5]\d)?(?!\d|[.,]\d)/g, EURO = /€|(?<!\p{L})eur/iu, STEUERWORT = /mwst|(?<!\p{L})ust(?!\p{L})|steuer|netto|brutto|(?<![\d,.])(?:19|16|7|5|0|10[.,]7|5[.,]5)(?:[.,]0+)?\s?%/iu;
/** Eine Zeile, die nur vom nächsten Einkauf oder von einem Skonto redet, das noch keiner abgezogen hat (0.1.40). Tage, Daten, Prozente und „ab 30,00 EUR“ zählen nicht als Betrag. */
const NAECHSTER_EINKAUF = /(?<!\p{L})(?:auf|für|bei|beim|zum|zur)\s+(?:\p{L}+\s+){0,2}?nächste[nrms]?\s+(?:einkauf|bestellung|besuch|auftrag)(?!\p{L})/iu, SCHON_VERRECHNET = /einlös|eingelöst|verrechn|abgezogen|berücksichtigt|angerechnet/i;
const ohneFristen = (z) => z.replace(/\d{1,2}(?:[.,]\d{1,2})?\s?%/g, ' ').replace(/(?<![\d.,])\d{1,2}\.\s?\d{1,2}\.(?:\s?\d{4}|\s?\d{2})?(?![\d,])/g, ' ').replace(/(?<![\d.,])\d{1,3}\s?(?:werk|kalender|bank)?tagen?(?!\p{L})/giu, ' ');
function nurWerbungOderFrist(z) {
  const rest = ohneFristen(z);
  if (SCHON_VERRECHNET.test(z) || ZUSCHLAGSWORT.test(z) || /[-−–]\s?\d|\d\s?[-−–]/.test(rest)) return false;
  const naechster = NAECHSTER_EINKAUF.exec(rest);   // der Betrag steht davor („Gutschein 5 EUR beim nächsten Einkauf“) oder heißt „ab 30,00 EUR“, nie als letzte Spalte dahinter
  if (naechster) return !/abzüglich|abzgl/i.test(z) && !/\d/.test(rest.slice(naechster.index + naechster[0].length).replace(/(?<!\p{L})ab\s+(?:\p{L}+\s+){0,3}?\d+(?:[.,]\d{2})?\s?(?:€|eur(?:o)?)?/iu, ''));
  return /skonto/i.test(z) && /(?<!\p{L})(?:innerhalb|binnen|bis|tagen?|werktagen?)(?!\p{L})/iu.test(z) && !/\d/.test(rest);
}
/** @param {object|null} x gelesener Betrag der Zeile  @param {number} summe */
function istFusszeile(z, x, summe) {
  const ohneZeiten = z.replace(UHRZEITEN, ' ');   // „Zuschlag So 10 - 18 Uhr 7,25“ nennt noch einen Betrag
  if (ohneZeiten !== z && !/\d[.,]\d/.test(ohneZeiten) && /uhr|geöffnet|öffnung|(?<!\p{L})(?:mo|di|mi|do|fr|sa|so)(?!\p{L})/iu.test(z) && !EURO.test(z)) return true;
  if (x && mitMinuszeichen(x)) return false;
  if (/sammeln|gesammelt|punktestand|punkte(?!\p{L})/iu.test(z) && !EURO.test(z) && !/einlös|eingelöst|[-−–]\s?\d|\d\s?[-−–]|\d,\d{2}(?!\d)/i.test(z)) return true;   // „Sie sammeln 12 Bonuspunkte“
  if (nurWerbungOderFrist(z)) return true;
  // „Bei Zahlung innerhalb von 10 Tagen 2 % Skonto: 116,62“: die Bedingung, nicht der Abzug. Der Betrag ist der Skonto selbst oder die Summe ohne ihn.
  if (zeilenart(z) === 'abzug') return /skonto/i.test(z) && !SCHON_VERRECHNET.test(z) && (NUR_HINWEIS.test(z) || /bis|tag|binnen/i.test(z)) && !!x && x.cent != null && (x.cent <= summe * 0.05 || (x.cent >= summe * 0.95 && x.cent <= summe));
  if (KARTENGUTHABEN.test(z) && /guthaben|rest/i.test(z) && !KOMMT_ZURUECK.test(z)) return true;   // „Geschenkkarte Restguthaben 12,50“
  if (/^\s*(?:davon|darin|hiervon)(?!\p{L})/iu.test(z)) return true;
  if (ZUSCHLAGSWORT.test(z)) return /(?:versand|liefer)\p{L}*frei/iu.test(z);
  if (/(?<!\p{L})(?:nicht|ohne|extra|zusätzlich|mehr)/iu.test(z)) return false;   // „nicht enthalten: Kurtaxe 5,00“, „Mehrverbrauch 5,00“
  return FUSSZEILE.test(z) || (!EURO.test(z) && FUSSZEILE_OHNE_EURO.test(z) && (EINHEITSWORT.test(z) || !/\d,\d{2}(?!\d)/.test(z)));
}
/** Hier steht derselbe Betrag noch einmal, es ist kein zweiter Posten („Betrag 19,46“, „Bezahlt 19,46“). */
const NOCHMAL = /debit|kontaktlos|contactless|betrag|bezahlt|zahlung|zahlen|lastschrift|überweis|abgebucht|rechnung|quittung|(?<!\p{L})(?:bar|preis|euro?)(?!\p{L})|erhalten/iu;
const EURO_ENDE = /\d\s?[-−]?\s?(?:€|eur(?:o)?)\s*[A-Z]?\s*$/i, KEIN_POSTEN = /bon|beleg|kasse|uhr|zeit|datum|stra(?:ß|ss)e|str\.|tisch|zimmer|weg|platz|seite|tel\.|telefon|fax|mobil|nummer|nr\.|iban|konto|blz|steuer|hrb/i;
/** „Bohrer 80357992“, „Teile 24-15“, „Kabel 1935 A“: ein Wort und am Ende eine Zahl ab drei Ziffern, kein Tag, keine Nummer. */
const postenArtig = (z) => /^\s*\p{L}.*?\s\d[^\p{L}]*\d\s*[A-Z]?\s*$/u.test(z) && z.replace(/^\s*\p{L}.*?\s(?=\d)/u, '').replace(/\D/g, '').length > 2 && !KEIN_POSTEN.test(z) && !/\d{1,2}\.\s?\d{1,2}\.(?:\s?\d{2,4})?\s*$/.test(z);
/** Die Währung steht für sich allein („Beträge in CHF“, eine Zeile „USD“), nicht am Betrag. */
const FREMDE_ZEILE = /^[ \t(]*(?:(?:alle[ \t]+)?(?:beträge|preise|angaben|währung|currency)[ \t]*(?:in|:)?[ \t]*)?(?:usd|chf|gbp|pln|czk|dkk|sek|nok|huf|ron|us[- ]?dollar|dollar|schweizer[ \t]+franken|britische[ \t]+pfund|z[lł]oty)[ \t).:]*$/im;

/** Wählt den Bruttobetrag: bevorzugt Summen-Zeilen, sonst größter Betrag. Was nicht sicher zu lesen ist, kommt mit Hinweis zurück (domain/betragLeser.js). */
function findeBrutto(text) {
  const zeilen = text.split(/\r?\n/), gelesen = betraegeImText(text).filter((f) => f.cent !== 0 || f.stueck);
  // Steht die Bezeichnung allein („Summe:“) und die Zahl in der nächsten Zeile?
  const ohneSatz = (s) => s.replace(/\d{1,2}(?:[.,]\d{1,2})?\s?%/g, ''), nurWort = (nr) => zeilen[nr] != null && !/\d/.test(ohneSatz(zeilen[nr])) && /^[^\p{L}]*\p{L}[\p{L}.\- ]{0,40}[^\p{L}]*$/u.test(ohneSatz(zeilen[nr])),   // auch „Endbetrag inkl. 7 % MwSt:“
    nurZahl = (nr) => /\d/.test(zeilen[nr]) && !/\p{L}{2,}/u.test(zeilen[nr].replace(/eur(?:o)?(?!\p{L})/giu, ''));
  const wortDavor = (nr) => { if (!nurZahl(nr)) return ''; let k = nr - 1; while (k >= 0 && !zeilen[k].trim()) k--; return nurWort(k) ? zeilen[k] : ''; };
  // Bar gegeben mit Rückgeld: nie der Rechnungsbetrag (28.12.2026)
  const mitRueckgeld = RUECKGELD.test(text), istBar = (s) => GEGEBEN.test(s) && (!SUMMENWORT.test(s) || /gegeben|erhalten/i.test(s)), beiBar = (f) => istBar(f.zeilentext) || istBar(wortDavor(f.zeile)), beiRueck = (f) => RUECKGELD.test(f.zeilentext) || RUECKGELD.test(wortDavor(f.zeile));
  const werteVon = (p) => [...new Set(gelesen.filter((f) => f.sicher && f.cent != null && p(f)).map((f) => f.cent))], gegeben = mitRueckgeld ? werteVon((f) => beiBar(f) && !beiRueck(f)) : [], zurueckGeld = mitRueckgeld ? werteVon(beiRueck) : [];
  const nachRueckgeld = gegeben.length === 1 && zurueckGeld.length === 1 ? gegeben[0] - zurueckGeld[0] : null;
  const alle = gelesen.filter((f) => !mitRueckgeld || !(beiBar(f) || beiRueck(f))), inSumme = (f) => zeilenart(f.zeilentext) === 'ende' && !KEINE_RECHNUNGSSUMME.test(f.zeilentext);
  const probe = nettoUndSteuer(alle), klar = alle.filter((f) => f.sicher && f.cent != null), werte = new Set(klar.map((f) => f.cent));
  const fertig = (cents, viaKeyword, hinweis = null) => ({ cents, viaKeyword, hinweis });
  const groesster = (l) => l.reduce((a, b) => ((b.cent ?? b.moeglich) > (a.cent ?? a.moeglich) ? b : a));
  const jeZeile = (l) => { const m = new Map(); for (const x of l) m.set(x.zeile, Math.max(m.get(x.zeile) ?? 0, x.cent)); return m; }, addiert = (m, von = -1) => [...m].reduce((s, [nr, c]) => (nr > von ? s + c : s), 0);
  const karte = [...new Set(klar.filter((x) => KARTE.test(x.zeilentext) && !inSumme(x)).map((x) => x.cent))];
  // Posten minus alle Abzüge, oder Zwischensumme minus die Abzüge danach, ergibt genau diesen Betrag.
  const bewiesen = (e) => {
    const vor = klar.filter((x) => x.zeile < e.zeile && !x.ganzeEuro && !inSumme(x) && !NUR_HINWEIS.test(x.zeilentext)), abzug = (x) => zeilenart(x.zeilentext) === 'abzug' || mitMinuszeichen(x);
    const ab = jeZeile(vor.filter(abzug)); if (!ab.size) return false;
    const posten = jeZeile(vor.filter((x) => !x.lose && !abzug(x) && zeilenart(x.zeilentext) === '' && !KARTE.test(x.zeilentext) && !GEGEBEN.test(x.zeilentext) && !['ende', 'zwischen', 'netto'].includes(zeilenart(wortDavor(x.zeile)))));
    return addiert(posten) === e.cent + addiert(ab) || vor.some((x) => (zeilenart(x.zeilentext) === 'zwischen' || zeilenart(wortDavor(x.zeile)) === 'zwischen') && addiert(ab, x.zeile) > 0 && x.cent === e.cent + addiert(ab, x.zeile));
  };
  // Reihenfolge: klarer Betrag mit Cent in einer Summenzeile, dann ganze Euro, dann der größte klare Betrag. Unsicheres verdrängt nie etwas Klares.
  const wahl = [klar.filter((f) => inSumme(f) && !f.ganzeEuro), klar.filter((f) => inSumme(f)), klar.filter((f) => !f.ganzeEuro), klar].find((l) => l.length);
  // Steht die Summe unter ihrer Bezeichnung („Rechnungsbetrag:“ ⏎ „45,00“), gilt sie nur mit Beleg: Karte oder Rechnung.
  const darunter = klar.some((x) => inSumme(x)) ? null : klar.filter((x) => zeilenart(wortDavor(x.zeile)) === 'ende' && !KEINE_RECHNUNGSSUMME.test(wortDavor(x.zeile)) && (karte.includes(x.cent) || bewiesen(x))).pop();
  const f = darunter || (wahl ? groesster(wahl) : null), viaKeyword = !!f && (f === darunter || inSumme(f)), offen = alle.filter((x) => !x.sicher);
  // Eine unsichere Zahl in einer Summenzeile, wo keine klare steht, oder eine größere als die gewählte: nicht darüber hinweggehen.
  const stoert = offen.filter((x) => !((x.schwach || (x.cent == null && !x.waehrung && !/,/.test(x.text))) && viaKeyword)).filter((x) => (inSumme(x) && !viaKeyword) || ((x.cent ?? x.moeglich) > (f ? f.cent : 0) && (inSumme(x) || !viaKeyword)));
  if (stoert.length) {
    const x = groesster(stoert.some(inSumme) ? stoert.filter(inSumme) : stoert);
    if (probe && !probe.lose && [x.cent, x.andere, x.moeglich].includes(probe.brutto)) return fertig(probe.brutto, true, zeilen.some((z) => /\d/.test(z) && (/trinkgeld/i.test(z) || ANGEZAHLT.test(z) || ABSCHLAGSRECHNUNG.test(z) || OFFENER_REST.test(z) || ERSTATTUNG.test(z))) || (karte.length && !karte.includes(probe.brutto)) ? x.grund : null);
    if (x.cent == null || x.punkt || x.stueck) return fertig(viaKeyword ? f.cent : null, viaKeyword, x.grund);
    return fertig(viaKeyword ? f.cent : vorgeschlagen(x), viaKeyword || inSumme(x), x.grund);
  }
  // Am Zeilenende steht etwas, das ein verlesener Betrag sein kann („Regal 10, 01“, „Farbe 14:26 €“, „19,380 EUR“); eine Uhrzeit oder ein Tag nicht
  const kaputteZeile = (z, nr) => { const m = VERLESENES_ENDE.exec(z); return !!m && !klar.some((x) => x.zeile === nr) && zeilenart(z) === '' && !/^(?:[01]?\d|2[0-3])[:.][0-5]\d$/.test(m[1]); }, kaputt = zeilen.some(kaputteZeile);
  const alt = altBrutto(text), unlesbar = () => { const nr = zeilen.findIndex((s, i) => kaputteZeile(s, i) || (/\d/.test(s) && SUMMENWORT.test(wortDavor(i))) || (SUMMENWORT.test(s) && /\d{3}\s*(?:€|eur(?:o)?)?\s*$/i.test(s)) || restZahlen(s).length && (SUMMENWORT.test(s) || /€|(?<!\p{L})eur/iu.test(s)) || postenArtig(s) || EURO_ENDE.test(s)); return nr < 0 ? null : `„${zeilen[nr].trim().slice(0, 40)}“ ist nicht sauber zu lesen`; };
  if (!f && mitRueckgeld && gegeben.length) return nachRueckgeld > 0 ? fertig(nachRueckgeld, false, `gegeben ${betragText(gegeben[0])}, Rückgeld ${betragText(zurueckGeld[0])}: das ergibt ${betragText(nachRueckgeld)}`) : fertig(null, false, `im Beleg steht nur, was bar gegeben wurde (${betragText(Math.max(...gegeben))})`);
  if (!f) return fertig(null, false, alt && alt.stellen.some((a) => !/^\s?[%‰]/.test(a.nach)) ? `im Beleg steht ${betragText(alt.cent)}, vielleicht eine Menge` : unlesbar());   // nie stumm leer
  if (f && KEINE_RECHNUNGSSUMME.test(f.zeilentext)) return fertig(f.cent, false, `„${f.zeilentext.trim().slice(0, 40)}“ ist vielleicht nicht der Rechnungsbetrag`);
  if (f && !viaKeyword) {
    // In einer Summenzeile steht eine Zahl, die niemand lesen kann, und keine andere nennt einen klaren Betrag: der größte Posten ist dann nicht die Summe.
    const summenzeile = (nr) => { const w = SUMMENWORT.test(zeilen[nr]) ? zeilen[nr] : wortDavor(nr); return zeilenart(w) === 'ende' && !KEINE_RECHNUNGSSUMME.test(w) && !KEINE_RECHNUNGSSUMME.test(zeilen[nr]); };
    for (let nr = 0; nr < zeilen.length; nr++) {
      if (!/\d/.test(zeilen[nr]) || !summenzeile(nr)) continue;
      const rest = restZahlen(zeilen[nr]), hier = klar.filter((x) => x.zeile === nr);
      if (rest.length) return fertig(f.cent, false, `in der Summenzeile steht „${rest[0]}“, das ist nicht sauber zu lesen`);
      if (!SUMMENWORT.test(zeilen[nr]) && (hier.length ? !hier.some((x) => x.cent === f.cent) : /\d{3}/.test(zeilen[nr].replace(/\D/g, '')))) return fertig(hier.length ? hier[hier.length - 1].cent : f.cent, false, `unter „${wortDavor(nr).trim().slice(0, 30)}“ steht „${zeilen[nr].trim().slice(0, 30)}“`);
    }
    if (beiBar(f) && klar.some((x) => x.cent !== f.cent) && klar.filter((x) => x.cent === f.cent).length < 2) return fertig(f.cent, false, `„${f.zeilentext.trim().slice(0, 40)}“ ist vielleicht nur, was bar gegeben wurde`);
  }
  if (f.lose && !klar.some((x) => x.cent === f.cent && !x.lose)) return fertig(f.cent, viaKeyword, `vor „${f.text}“ steht noch eine Zahl, vielleicht gehört beides zusammen`);
  if (nachRueckgeld != null && nachRueckgeld !== f.cent) return fertig(f.cent, viaKeyword, `gegeben ${betragText(gegeben[0])}, Rückgeld ${betragText(zurueckGeld[0])}: das ergibt ${betragText(nachRueckgeld)}, gelesen wurde ${betragText(f.cent)}`);
  // Netto + Steuer ergibt etwas anderes: unsicher. Nur Versand, Pfand und Ähnliches darf den Unterschied erklären, kein alter Saldo und kein Posten (0.1.38).
  if (probe && probe.brutto !== f.cent && !klar.some((x) => ZUSCHLAG.test(x.zeilentext) && probe.brutto + x.cent === f.cent)) return fertig(f.cent, viaKeyword, `Netto ${betragText(probe.netto)} und Steuer ${betragText(probe.steuer)} ergeben ${betragText(probe.brutto)}, gelesen wurde ${betragText(f.cent)}`);
  if (mitMinuszeichen(f)) return fertig(f.cent, viaKeyword, `im Beleg steht „${f.zeilentext.trim().slice(0, 40)}“ mit Minus, vielleicht eine Gutschrift`);
  if (!f.waehrung && FREMDE_ZEILE.test(text)) return fertig(f.cent, viaKeyword, 'die Beträge sind vielleicht nicht in Euro');
  // Auch ein mehrdeutiger Betrag zählt hier („abzgl. AR 2 2.975,00“ kann 2 × 2.975,00 heißen): Die Zeile sagt, dass etwas abgeht.
  const wert = (x) => x.cent ?? x.moeglich, finde = (p) => klar.find(p) || alle.find((x) => wert(x) != null && p(x)),
    nennen = (x) => (klar.includes(x) ? `von ${betragText(x.cent)}` : `(„${x.zeilentext.trim().slice(0, 40)}“)`);
  const zurueck = finde((x) => ERSTATTUNG.test(x.zeilentext) && !(KARTENGUTHABEN.test(x.zeilentext) && !KOMMT_ZURUECK.test(x.zeilentext))), abgezogen = (x) => ANGEZAHLT.test(x.zeilentext) || ABSCHLAGSRECHNUNG.test(x.zeilentext);
  if (zurueck || ERSTATTUNG_KOPF.test(text)) return fertig(f.cent, viaKeyword, `„${zurueck ? zurueck.zeilentext.trim().slice(0, 40) : 'Erstattung'}“: vielleicht bekommst du Geld zurück`);
  // Abschläge, Anzahlung: Rechnungsbetrag und was noch zu zahlen ist, sind zweierlei. Entscheiden muss die Person.
  const rest = finde((x) => OFFENER_REST.test(x.zeilentext) && wert(x) !== f.cent), angezahlt = finde((x) => abgezogen(x) && (wert(x) !== f.cent || klar.some((y) => y.cent > f.cent) || (x.zeile < f.zeile && /zahlen|bleib|offen|rest/i.test(f.zeilentext)) || /bereits|erhalten|geleistet|abzgl|abzüglich/i.test(x.zeilentext))) || (abgezogen(f) ? f : null);
  if (rest) return fertig(f.cent, viaKeyword, `im Beleg steht auch ein offener Rest ${nennen(rest)}`);
  if (angezahlt) return fertig(f.cent, viaKeyword, `im Beleg steht ${/einbehalt/i.test(angezahlt.zeilentext) ? 'ein Einbehalt' : /teilbetrag|teilrechnung/i.test(angezahlt.zeilentext) ? 'ein Teilbetrag' : 'eine Vorauszahlung'} ${nennen(angezahlt)}`);
  // Keine Endsumme, aber eine Zwischensumme oder ein Abzug: Der größte Betrag ist dann meist nicht der Rechnungsbetrag. Nur die Kartenzahlung kann ihn bestätigen.
  const davor = alle.find((x) => !NUR_HINWEIS.test(x.zeilentext) && ['zwischen', 'netto', 'abzug'].includes(zeilenart(x.zeilentext) || zeilenart(wortDavor(x.zeile))) || mitMinuszeichen(x)), einzelner = !alle.some((x) => ((x.cent ?? x.moeglich) !== f.cent || (x.zeile !== f.zeile && !NOCHMAL.test(x.zeilentext) && !NOCHMAL.test(f.zeilentext) && !NOCHMAL.test(wortDavor(x.zeile)))) && zeilenart(x.zeilentext) === '' && !KARTE.test(x.zeilentext) && !beiBar(x) && !NUR_HINWEIS.test(x.zeilentext));
  const bestaetigt = karte.includes(f.cent) || klar.some((x) => x.cent === f.cent && zeilenart(wortDavor(x.zeile)) === 'ende') || (probe && !probe.lose && probe.brutto === f.cent);   // auch „Rechnungsbetrag:“ in der Zeile darüber
  // Ohne Endsumme zählt auch eine Zeile, deren Zahl niemand lesen kann: „Rabatt 788,325- €“, „Regal 345 EUR“, gleich neben dem Betrag auch „Bohrer 80357992“
  const ohneBetrag = (z, nr) => /\d/.test(z) && !NUR_HINWEIS.test(z) && !klar.some((x) => x.zeile === nr), abzugKaputt = zeilen.find((z, nr) => ohneBetrag(z, nr) && ['zwischen', 'netto', 'abzug'].includes(zeilenart(z)) && /\d/.test(ohneSatz(z)));
  const nebenan = (nr) => zeilen.slice(Math.min(nr, f.zeile) + 1, Math.max(nr, f.zeile)).every((z) => !z.trim()), postenKaputt = zeilen.some((z, nr) => ohneBetrag(z, nr) && zeilenart(z) === '' && (EURO_ENDE.test(z) || (nebenan(nr) && postenArtig(z))));
  if (!viaKeyword && NUR_HINWEIS.test(f.zeilentext) && !bestaetigt) return fertig(f.cent, false, `„${f.zeilentext.trim().slice(0, 40)}“ ist vielleicht nicht der Rechnungsbetrag`);
  if (!viaKeyword && abzugKaputt && !bestaetigt) return fertig(f.cent, false, `im Beleg steht „${abzugKaputt.trim().slice(0, 40)}“, aber keine Endsumme`);
  if (!viaKeyword && davor && !bestaetigt) return fertig(karte.length === 1 ? karte[0] : f.cent, false, `im Beleg steht „${(zeilenart(davor.zeilentext) ? davor.zeilentext : `${wortDavor(davor.zeile)} ${davor.zeilentext}`).trim().slice(0, 40)}“, aber keine Endsumme`);
  if (!viaKeyword && (!einzelner || kaputt || postenKaputt) && !bestaetigt) return fertig(karte.length === 1 ? karte[0] : f.cent, false, 'im Beleg stehen mehrere Beträge, aber keine Summe');
  // Nennen zwei Summenzeilen verschiedene klare Beträge, ist nichts sicher – außer die Rechnung erklärt es: Teilsummen ergeben die Summe, oder Versand, Pfand, Trinkgeld kommt dazu.
  const enden = [...new Set(jeZeile(klar.filter((x) => inSumme(x) && !x.ganzeEuro)).values())];
  if (enden.length > 1) {
    const andere = enden.filter((c) => c !== f.cent), dazu = [...jeZeile(klar.filter((x) => ZUSCHLAG.test(x.zeilentext) && !inSumme(x))).values()];
    const erklaert = (andere.length > 1 && andere.reduce((a, b) => a + b, 0) === f.cent) || (andere.length === 1 && dazu.length && andere[0] + dazu.reduce((a, b) => a + b, 0) === f.cent);
    if (!erklaert) return fertig(enden.find((c) => karte.includes(c)) ?? enden[enden.length - 1], viaKeyword, `im Beleg stehen verschiedene Summen: ${enden.slice(0, 3).map(betragText).join(' und ')}`);
  }
  // Trinkgeld, das in keiner Summe steckt: Wer die Summe bucht, bucht zu wenig.
  const trinkgeld = klar.find((x) => /trinkgeld|(?<!\p{L})tip(?!\p{L})/iu.test(x.zeilentext) && !inSumme(x));
  if (trinkgeld && !klar.some((x) => (viaKeyword || zeilenart(wortDavor(f.zeile)) === 'ende') && trinkgeld.zeile < f.zeile && x.zeile < f.zeile && x.cent === f.cent - trinkgeld.cent)) return fertig(f.cent, viaKeyword, `im Beleg steht ein Trinkgeld von ${betragText(trinkgeld.cent)}`);
  // Steht unter der Endsumme noch ein Abzug, ein Posten oder ein anderer Betrag, war sie vielleicht nur ein Zwischenstand („Gesamt 50,00 / Rabatt 5,00- / Ausgleich 45,00“) – egal, wie
  // das letzte Wort heißt. Steuer, Karte, Bargeld und Fußzeilen („davon …“, Werbung) zählen nicht.
  const endzeilen = klar.filter((x) => x.cent === f.cent && (inSumme(x) || zeilenart(wortDavor(x.zeile)) === 'ende')).map((x) => x.zeile);   // auch „Gesamt:“ mit dem Betrag in der Zeile darunter
  if (endzeilen.length) {
    const letzte = Math.max(...endzeilen), art = (x) => zeilenart(x.zeilentext) || zeilenart(wortDavor(x.zeile));
    const abzugVor = addiert(jeZeile(klar.filter((x) => x.zeile < letzte && art(x) === 'abzug'))), wortVon = (x) => (/\p{L}{2}/u.test(x.zeilentext.replace(/eur(?:o)?/i, '')) ? x.zeilentext : wortDavor(x.zeile) || x.zeilentext);
    // Eine Steuerzeile zählt nicht, wenn die Steuer in der Summe steckt. „zzgl.“, „plus“ oder genau der Satz von der Summe (50,00 und 9,50) heißt: Sie kommt noch dazu.
    const dazu = (z) => /plus|\+|dazu|kommt/i.test(z) || (!/inkl|incl|einschl|enth|netto|brutto|darin|davon/i.test(z) && betraegeInZeile(z).some((y) => [0.19, 0.07].some((q) => y.cent != null && Math.abs(y.cent - f.cent * q) <= 1 && y.cent > 20)));
    const steuer = (z) => ['steuer', 'netto'].includes(zeilenart(z)) && (/mwst|(?<!\p{L})ust(?!\p{L})|steuer|netto|brutto/iu.test(z) || (STEUERWORT.test(z) && !/\p{L}{3}/u.test(z.replace(/eur(?:o)?/gi, '')))) && !ZUSCHLAGSWORT.test(z) && !dazu(z), derselbe = (x) => wert(x) === f.cent && (KARTE.test(wortVon(x)) || beiBar(x) || NOCHMAL.test(wortVon(x)) || art(x) === 'ende' || !/\p{L}{3}/u.test(wortVon(x)));
    // Eine Fußzeile, die doch mit der Summe rechnet („Summe 50,00 / … 5,00 / Bar 45,00“), fällt am dritten Betrag auf: Er ist weder Steuer noch Fußzeile noch die Summe.
    const danach = alle.filter((x) => x.zeile > letzte && wert(x) != null && !steuer(wortVon(x)) && !derselbe(x) && !istFusszeile(wortVon(x), x, f.cent));
    const teile = jeZeile(danach.filter((x) => x.cent != null)), nurAbzug = danach.length && danach.every((x) => art(x) === 'abzug') && abzugVor > 0 && [...teile.values()].every((c) => c === abzugVor);
    const kaputtDanach = zeilen.find((z, nr) => nr > letzte && !alle.some((x) => x.zeile === nr) && (EURO_ENDE.test(z) || (zeilenart(z) === 'abzug' && /\d/.test(ohneSatz(z))) || ((kaputteZeile(z, nr) || postenArtig(z)) && !KEIN_POSTEN.test(z) && !KASSENNUMMER.test(z))) && !istFusszeile(z, null, f.cent) && !steuer(z) && !KARTE.test(z) && !GEGEBEN.test(z) && !RUECKGELD.test(z));
    if ((danach.length && !nurAbzug) || kaputtDanach) return fertig(f.cent, viaKeyword, `unter der Summe steht noch „${(danach.length ? danach[0].zeilentext : kaputtDanach).trim().slice(0, 40)}“`);
  }
  // Bar gegeben mit Rückgeld, das nicht zu lesen ist: weniger als die Summe kann es nicht sein
  if (mitRueckgeld && nachRueckgeld == null && gegeben.some((c) => c < f.cent)) return fertig(f.cent, viaKeyword, `bar gegeben wurden ${betragText(Math.min(...gegeben))}, gelesen wurde ${betragText(f.cent)}`);
  if (karte.length && !karte.includes(f.cent)) return fertig(f.cent, viaKeyword, `mit Karte bezahlt wurden ${betragText(karte[0])}, gelesen wurde ${betragText(f.cent)}`);
  const mitAbzug = viaKeyword && bewiesen(f);   // der größere Betrag, den der alte Leser nahm, ist damit erklärt
  // Gegenprobe mit dem Leser von 0.1.36: Kam dort ein anderer Betrag heraus, ist nichts sicher, auch wenn der gewählte mehrmals dasteht oder Netto + Steuer ihn
  // ergeben. Einzige Ausnahme: Der alte Leser las nur ein Stück genau der Zahl, die hier ganz gelesen ist (mit Leerraum darin nur, wenn die Lesart belegt ist).
  const stueck = (a) => alle.some((x) => x.zeile === a.zeile && x.start <= a.start && x.ende >= a.ende && (x.start < a.start || x.ende > a.ende) && (x.belegt || !/[ \t\u00a0]/.test(x.text)));
  const nurGegeben = nachRueckgeld === f.cent && gegeben.includes(alt?.cent);   // der alte Leser nahm das gegebene Bargeld, und die Rechnung mit dem Rückgeld geht auf
  if (alt && !nurGegeben && !mitAbzug && alt.cent !== f.cent && !alt.stellen.every(stueck)) return fertig(f.cent, viaKeyword, `im Beleg steht auch ${betragText(alt.cent)}`);
  return fertig(f.cent, viaKeyword);
}

const MONATE = { januar: 1, jan: 1, februar: 2, feb: 2, 'märz': 3, maerz: 3, mrz: 3, 'mär': 3, april: 4, apr: 4, mai: 5, juni: 6, jun: 6, juli: 7, jul: 7, august: 8, aug: 8, september: 9, sept: 9, sep: 9, oktober: 10, okt: 10, november: 11, nov: 11, dezember: 12, dez: 12 };
const MONAT_RE = Object.keys(MONATE).sort((x, y) => y.length - x.length).join('|');
// Alle Schreibweisen eines Datums: 2026-03-08 · 8.3.2026 · 08.03.26 · 8. März 2026 · 8. Mrz. 26
const DATUM_RE = new RegExp(`(?<![\\d.])(?:(\\d{4})-(\\d{2})-(\\d{2})|(\\d{1,2})\\.\\s?(\\d{1,2})\\.\\s?(\\d{4}|\\d{2})|(\\d{1,2})\\.?\\s?(${MONAT_RE})\\.?\\s?(\\d{4}|\\d{2}))(?![\\d])`, 'gi');
// Was unmittelbar vor einem Datum steht, sagt, was es ist.
const DATUM_BELEG = /(rechnungsdatum|belegdatum|ausstellungsdatum|bondatum|abrechnungsdatum|ausgestellt am|erstellt am|ausführung am|ausgeführt am|buchungstag|(?:^|\s)datum|(?:rechnung|gutschrift|quittung|beleg|bescheid|abrechnung|mahnung|nachtrag)\b[^\n]{0,40}\bvom|(?:^|\s)den)\W*$/i;
const DATUM_ANDERES = /(fällig|zahlbar|bis zum|bis|spätestens|liefer\w*|leistungs\w*|zeitraum|termin|eintritt|übergabe|abholung|anreise|abreise|geb\.|geboren|gültig\w*|valuta|wertstellung|beginn|ablauf|ende|von|–|-|vereinbarung vom|vertrag vom|bestellung vom|auftrag vom|schreiben vom|angebot vom|kündigung zum|zum|ab|seit|am)\W*$/i;

function datumAus(m) {
  let y, mo, d;
  if (m[1]) [y, mo, d] = [m[1], Number(m[2]), Number(m[3])];
  else if (m[4]) [d, mo, y] = [Number(m[4]), Number(m[5]), m[6]];
  else [d, mo, y] = [Number(m[7]), MONATE[m[8].toLowerCase()], m[9]];
  if (y.length === 2) y = (Number(y) > 70 ? '19' : '20') + y;
  if (!(mo >= 1 && mo <= 12 && d >= 1 && d <= 31)) return null;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Alle Daten im Text mit einer Wertung: Belegdatum hoch, Fälligkeit/Lieferung/Zeitraum niedrig; bei Gleichstand gewinnt das erste. */
export function findeDaten(text) {
  const out = [];
  const zeilen = text.split(/\r?\n/);
  zeilen.forEach((zeile, nr) => {
    DATUM_RE.lastIndex = 0;
    let m, ende = 0;
    while ((m = DATUM_RE.exec(zeile))) {
      const iso = datumAus(m);
      const davor = zeile.slice(ende, m.index);
      ende = m.index + m[0].length;
      if (!iso) continue;
      let wert = 0;
      if (DATUM_BELEG.test(davor)) wert += 10;
      else if (DATUM_ANDERES.test(davor)) wert -= 6;
      if (/zeitraum|von\b.*\bbis|\d\s*[–-]\s*$/i.test(davor) || /^\s*(?:[–-]|bis)\s*\d/.test(zeile.slice(ende))) wert -= 6;   // Teil einer Spanne
      out.push({ iso, wert, zeile: nr });
    }
  });
  return out;
}

function findeDatum(text) {
  const alle = findeDaten(text);
  if (!alle.length) return null;
  return alle.reduce((a, b) => (b.wert > a.wert ? b : a)).iso;
}

const SATZ_RE = /(?<![\d,.])(19|7)(?:[.,]0{1,2})?\s?%/g;
const centsIn = (s) => betraegeInZeile(s).filter((f) => f.cent != null && f.sicher && !f.ganzeEuro).map((f) => f.cent);
// Prozentangaben, die kein Umsatzsteuersatz sind
const KEIN_UST_SATZ = /(versicherungs?teuer|skonto|rabatt|nachlass|zins|abzugsfähig|anteil|disagio|provision von|provisionssatz)/i;
const STEUERFREI = /(umsatzsteuerfrei|steuerfrei|steuerbefreit|nicht\s+(?:umsatz)?steuerbar|unterliegt\s+nicht\s+der\s+umsatzsteuer|keine\s+umsatzsteuer|ohne\s+umsatzsteuer|kein\s+ausweis\s+der\s+umsatzsteuer|kleinunternehmer|§\s*19\s*ustg|§\s*4\s*nr|reverse[\s-]?charge|steuerschuldnerschaft|(?<![\d,.])0\s*%\s*(mwst|ust|umsatzsteuer))/i;

/** USt-Satz des Belegs: 19 oder 7 (bei zwei Sätzen der mit dem größeren Betrag), 0 bei ausdrücklich steuerfrei, sonst null. */
function findeUstSatz(text) {
  const summe = { 19: 0, 7: 0 }, zahl = { 19: 0, 7: 0 };
  for (const zeile of text.split(/\r?\n/)) {
    if (KEIN_UST_SATZ.test(zeile)) continue;
    const treffer = [...zeile.matchAll(SATZ_RE)];
    treffer.forEach((m, i) => {
      const satz = Number(m[1]);
      zahl[satz]++;
      const bis = i + 1 < treffer.length ? treffer[i + 1].index : zeile.length;
      const von = i > 0 ? treffer[i - 1].index + treffer[i - 1][0].length : 0;
      const danach = centsIn(zeile.slice(m.index + m[0].length, bis));
      const betraege = danach.length ? danach : centsIn(zeile.slice(von, m.index));
      summe[satz] += Math.max(0, ...betraege);
    });
  }
  if (zahl[19] || zahl[7]) {
    if (zahl[19] && zahl[7]) {
      if (summe[19] !== summe[7]) return summe[19] > summe[7] ? 19 : 7;
      return zahl[7] > zahl[19] ? 7 : 19;
    }
    return zahl[19] ? 19 : 7;
  }
  if (STEUERFREI.test(text)) return 0;
  return null;
}

// Aussteller: zuerst der Sortier-Kern des Datei-Organizers (Briefkopf, Rechtsform, Grußzeile; gemessen an fremden Belegen
// 44 % → 84–96 %), sonst wie bisher die erste Zeile mit Buchstaben. Kern byte-gleich mit Pin (src/vendor/sortierkern/).
function findeVendor(text) {
  try {
    const k = erkenneAbsender(text.slice(0, 1500)) || absenderAusGruss(text);
    if (k && k.wert && k.wert !== 'unbekannt') return String(k.wert).slice(0, 80);
  } catch { /* Kern nicht lesbar: alter Weg */ }
  return ersteZeile(text);
}

function ersteZeile(text) {
  for (const zeile of text.split(/\r?\n/)) {
    const t = zeile.trim();
    if (t.length < 3) continue;
    if (!/[A-Za-zÀ-ÿ]{2,}/.test(t)) continue;          // muss Buchstaben enthalten
    if (/^\d{1,2}\.\d{1,2}\.\d{2,4}/.test(t)) continue;  // keine Datumszeile
    if (/^(rechnung|invoice|beleg|quittung)\b/i.test(t)) continue;
    return t.slice(0, 80);
  }
  return null;
}

// Rechnungs-/Beleg-/Invoice-Nummer: nur hinter einer ausdrücklichen Bezeichnung. Gewicht 3 = „…nummer/Nr.“,
// 2 = Rechnungsart mit Nummer („Rechnung AZ-250518“, „Beitragsrechnung B-2025-0417“). Kunden-, Vertrags-, Auftrags-,
// Steuer-, Mandats- und Mitgliedsnummern haben eigene Bezeichnungen und werden darum nie genommen.
const RNR_MARKE = [
  { w: 3, re: /(?<![A-Za-zÄÖÜäöüß-])(?:rechnungs-?\s?(?:nummer|nr\.?)|rechnung\s?-?\s?nr\.?|rg\.?\s?-?\s?nr\.?|re\.?\s?-?\s?nr\.?|beleg-?\s?(?:nummer|nr\.?)|gutschrifts?-?\s?(?:nummer|nr\.?)|invoice\s?(?:no\.?|number|nr\.?|#)|rechnung\s?#)(?:\s?\/\s?[A-Za-zäöü.-]+)?/gi },
  { w: 3, re: /(?<![A-Za-zÄÖÜäöüß-])(?:quittungs?-?\s?(?:nummer|nr\.?))/gi },
  { w: 2, re: /(?<![A-Za-zÄÖÜäöüß-])(?:(?:beitrags|schluss|abschlags|teil|jahres|sammel|gebühren|gebuehren|honorar|korrektur|storno)?rechnung|gutschrift|invoice|(?:gebühren|gebuehren)?quittung)(?![A-Za-zäöüß])/gi },
];
// Steht davor „zu/aus/abzüglich …“, ist es der Verweis auf einen ANDEREN Beleg.
const RNR_VERWEIS = /(?:\bzu|\bzur|\bzum|\baus|abzgl\.?|abzüglich|abzueglich|bezüglich|bezueglich|betr\.?|betreff|gemäß|gemaess|laut|\blt\.?|siehe|ersetzt|storniert)\s*$/i;
// Kurzer Vorsatz mit Leerzeichen vor der Nummer: „R 26-014“, „RE 2026 0087“, „Rg 2026-031“.
const RNR_VORSATZ = /^([A-Z][A-Za-z]{0,2})\s(?=\d)/;
const KEIN_VORSATZ = /^(?:nr|no|kd|eur|vom|von|für|zum|zur|am|im|per|mai|jan|feb|mär|apr|jun|jul|aug|sep|okt|nov|dez|q)$/i;

function nummerHier(zeile, ab) {
  const rest = zeile.slice(ab);
  const v = rest.match(RNR_VORSATZ);
  if (v && !KEIN_VORSATZ.test(v[1])) {
    const n = nummerAb(zeile, ab + v[0].length);
    if (n) return { n: `${v[1]} ${n}`, ende: ab + v[0].length + n.length };
  }
  const n = nummerAb(zeile, ab);
  return n ? { n, ende: ab + n.length } : null;
}

function findeRechnungsnummer(text) {
  const zeilen = text.split(/\r?\n/);
  const funde = [];
  zeilen.forEach((zeile, nr) => {
    for (const { w, re } of RNR_MARKE) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(zeile))) {
        if (RNR_VERWEIS.test(zeile.slice(0, m.index))) continue;
        const ab = m.index + m[0].length;
        const rest = zeile.slice(ab);
        // „Rechnung / Quittung Nr. 25-0719“, „Beitragsrechnung Nr. BR-7741902“, „QUITTUNG      Nr. 3/2026“
        const vorlauf = rest.match(/^\s{0,3}(?:\/\s?[A-Za-zÄÖÜäöü]+\s?)?(?:\s{0,60}(?:nr|no|nummer)\.?\s?)?[:.#]?\s{0,12}/i)[0];
        const hier = nummerHier(zeile, ab + vorlauf.length);
        let nrText = hier ? hier.n : '';
        if (hier && /^,\d{2}\b/.test(zeile.slice(hier.ende))) nrText = '';                // ein Betrag („Rechnung: 3.960,00“)
        // Bezeichnung am Zeilenende, Nummer darunter (Tabellenkopf „Rechnungsnummer   Datum“ / Wert in der nächsten Zeile).
        if (!nrText && w === 3 && /^\s*[:.]?\s*$/.test(rest) && zeilen[nr + 1] != null) {
          const naechste = zeilen[nr + 1];
          const start = naechste.search(/\S/);
          if (start >= 0) nrText = nummerAb(naechste, start);
        }
        if (!nrText && w === 3 && /^\s{2,}[A-Za-zÄÖÜäöü]/.test(rest)) {
          // Tabellenkopf mit mehreren Bezeichnungen: Nummer in der nächsten Zeile unter der Spalte.
          const naechste = zeilen[nr + 1] || '';
          const spalte = m.index;
          const teil = naechste.slice(Math.max(0, spalte - 2));
          const start = teil.search(/\S/);
          if (start >= 0 && start <= 4) nrText = nummerAb(teil, start);
        }
        if (!nrText) continue;
        const n = nrText.trim().replace(/[-\/.,;:]+$/, '');
        if ((n.match(/\d/g) || []).length < 3) continue;
        if (/^\d{1,2}\.\d{1,2}\.(\d{2,4})?$/.test(n) || /^(19|20)\d{2}$/.test(n)) continue;   // Datum oder nur ein Jahr
        if (/^\d{1,3}(?:\.\d{3})*(?:,\d{2})?$/.test(n) && /[.,]/.test(n)) continue;        // ein Betrag
        if (/^[A-Za-z]+\s(19|20)\d{2}$/.test(n)) continue;                                // „Mai 2026“
        funde.push({ n, w, nr });
      }
    }
  });
  if (!funde.length) return null;
  const besteW = Math.max(...funde.map((f) => f.w));
  const kandidaten = [...new Set(funde.filter((f) => f.w === besteW).map((f) => f.n.replace(/\s/g, '').toUpperCase()))];
  if (kandidaten.length !== 1) return null;                 // widersprüchlich → lieber leer als falsch
  return funde.find((f) => f.w === besteW).n;
}

/**
 * Extrahiert Felder aus Beleg-Text.
 * `rechnungsnummer` nur, wenn sie ausdrücklich als Rechnungs-/Beleg-/Invoice-Nummer bezeichnet ist (sonst null).
 * @returns {{betragBrutto:?number, datum:?string, ustSatz:?number, vendor:?string, rechnungsnummer:?string, confidence:number}}
 */
export function extractFromText(text) {
  const safe = String(text || '');
  const brutto = findeBrutto(safe);
  const datum = findeDatum(safe);
  const ustSatz = findeUstSatz(safe);
  const vendor = findeVendor(safe);
  const rechnungsnummer = findeRechnungsnummer(safe); // seit 0.1.17 ab Werk an (Vermieter 2, drei Einordner: 2 % falsch)

  let confidence = 0;
  if (brutto.cents != null && !brutto.hinweis) confidence += brutto.viaKeyword ? 0.5 : 0.25;
  if (datum) confidence += 0.2;
  if (ustSatz != null) confidence += 0.2;
  if (vendor) confidence += 0.1;
  confidence = Math.min(1, Math.round(confidence * 100) / 100);

  // betragHinweis: gesetzt, wenn der Betrag nicht sicher zu lesen war – dann nie von selbst weiterverarbeiten
  return { betragBrutto: brutto.cents, betragHinweis: brutto.hinweis, datum, ustSatz, vendor, rechnungsnummer, confidence };
}
