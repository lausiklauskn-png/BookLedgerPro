// tests/gegenprobe_betrag.mjs — jeder eingebaute Fehler beim Lesen von Beträgen muss seine EIGENE rote Zeile werfen (run.mjs, smoke_betrag.mjs).
//   node tests/gegenprobe_betrag.mjs        vier nebeneinander in Wegwerf-Kopien · NUR_FALL="Punkt" · NUR_ANKER=1 · HAELFTE=1/2 (jeder zweite Fall, CI)
import { cp, readFile, writeFile, rm, mkdtemp, symlink, readdir } from 'node:fs/promises';
import { join, dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
const WURZEL = resolve(dirname(fileURLToPath(import.meta.url)), '..'), L = 'src/domain/betragLeser.js', A = 'src/domain/auszugText.js', P = 'src/domain/betragPruefung.js', D = 'src/ui/views/documents.js', K = 'src/ui/betragDurchsicht.js';
// [Name, Datei, Anker, Ersatz, 'run' oder 'seite', Stück der erwarteten roten Zeile]
const FAELLE = [
  ['alter Stand: Zahl ohne Anker, 1409,46 wird 409,46', L, "`(?<a>${GANZ}),(?<ac>\\\\d{2})`", "`(?<a>\\\\d{1,3}),(?<ac>\\\\d{2})`", 'run', 'Position: alle', [[L, "const START = `(?<!\\\\d)(?<!\\\\d[.,'’‘´/])`", 'const START = ``']]],
  ['Leerzeichen statt Punkt wird abgeschnitten', L, "(?<e>\\\\d{1,3})(?<s>", '(?<e>x)(?<s>', 'run', 'Buchungsvorschlag: alle', [[L, 'if (kopf && ', 'if (false && ']]],
  ['1,409,46 wird 9,46', L, "  '(?<c>\\\\d{1,3}(?:[.,]\\\\d{3})+)[.,](?<cc>\\\\d{2})',", "  '(?<c>x)(?<cc>x)',", 'run', 'Buchungsvorschlag: alle'],
  ['Komma fehlt: still geraten', L, 'else { f.moeglich = zahl; const wahl', 'else if (true) { f.cent = zahl; f.sicher = true; } else { f.moeglich = zahl; const wahl', 'run', 'Komma fehlt'],
  ['„2 409,46“ gilt als sicher', L, 'else if (!fest) zweifel(f,', 'else if (false) zweifel(f,', 'run', 'ohne Beleg dafür steht der Zweifel'],
  ['Menge × Preis in der Zeile zählt nicht', L, 'if (f.andere != null && f.zahlDavor > 1 && aus.some(', 'if (false && aus.some(', 'run', 'sind 2 × 409,46'],
  ['Summe entscheidet nicht', 'src/domain/belegPositionen.js', 'if (passt.length === 1)', 'if (false)', 'run', 'die Summe samt Vorzeichen'],
  ['Menge × Preis geht nicht auf, niemand sagt es', 'src/domain/belegPositionen.js', 'if (rechnung && Math.abs(', 'if (false && Math.abs(', 'run', 'Einzelpreis geht nicht auf'],
  ['Netto + Steuer geht nicht auf, niemand sagt es', L, 'if (netto.length !== 1 || steuer.length !== 1) return null;', 'return null;', 'run', 'Netto + Steuer passt nicht'],
  ['Eingabe „1.409“ wird 1,41', 'src/domain/stapel.js', "const c = parseEuroToCents(s);", 'const c = parseEuroToCents(s);', 'run', 'Eingabe:', [['src/domain/money.js', 'export function parseEuroToCents(input) {', 'export function parseEuroToCents(input) { if (/^\\d\\.\\d{3}$/.test(input)) return Math.round(Number(input) * 100);']]],
  ['ganze Zahl ohne Euro-Zeichen gilt als Betrag', L, 'if (g.strich || (g.g && geld)) {', 'if (g.strich || g.g) {', 'run', 'Vergleich mit 0.1.36'],
  ['ganze Euro verdrängen Cent-Beträge', 'src/ai/extract.js', 'klar.filter((f) => inSumme(f) && !f.ganzeEuro), ', '', 'run', 'Vergleich mit 0.1.36', [[L, 'if (g.strich || (g.g && geld)) {', 'if (g.strich || g.g) {']]],
  ['Tag.Monat gilt als Betrag', L, 'if (/^\\./.test(o.nach) || FRIST.test(o.vor)) continue; f.punkt = true;', '', 'run', 'Tag.Monat'],
  ['Summenwort gilt als Beweis', L, 'else if (!fest) zweifel(f,', 'else if (!fest && !o.summe) zweifel(f,', 'run', 'nur mit Beleg dafür sicher'],
  ['verlesene Zahl wird abgeschnitten', L, 'f.stueck = true; zweifel(f, `der', 'f.stueck = true; (() => 0)(f, `der', 'run', 'abgeschnittene und verlesene'],
  ['Leerraum mitten in der Zahl fällt nicht auf', L, 'if (kopf && ', 'if (false && ', 'run', 'nur mit Beleg dafür sicher'],
  ['Gegenprobe mit 0.1.36 fehlt', 'src/ai/extract.js', '!alt.stellen.every(stueck)', 'false', 'run', 'den 0.1.36 las'],
  ['„kommt zweimal vor“ schaltet die Gegenprobe ab', 'src/ai/extract.js', 'alt.cent !== f.cent && !alt.stellen', 'alt.cent !== f.cent && klar.filter((x) => x.cent === f.cent).length < 2 && !alt.stellen', 'run', 'auch nicht bei wiederholten'],
  ['passende Steuer schaltet die Gegenprobe ab', 'src/ai/extract.js', 'alt.cent !== f.cent && !alt.stellen', 'alt.cent !== f.cent && !(probe && probe.brutto === f.cent) && !alt.stellen', 'run', 'auch nicht bei wiederholten'],
  ['Einheit vor dem Betrag löscht ihn (Stand b2c2ff7)', L, "if (!m) return ''; const davor = vor.slice(0, m.index);", "if (!m) return ''; return 'kWh'; const davor = '';", 'run', 'Menge mit Einheit vor dem Betrag'],
  ['Einheit ohne Zahl davor fällt nicht auf', L, 'if (einheit) zweifel(f,', 'if (false) zweifel(f,', 'run', 'Einheit ohne eigene Zahl'],
  ['Verlesene Summe: ein Posten rückt still nach', L, 'for (const m of SUMMENWORT.test(z) ? z.matchAll(KOMMA_VERLESEN) : []) {', 'for (const m of []) {', 'run', 'kein Posten rückt still nach', [['src/ai/extract.js', 'if (rest.length) return fertig(', 'if (false) return fertig('], ['src/ai/extract.js', '(!einzelner || kaputt || postenKaputt)', '(false)']]],
  ['Verlesene Zahl unter „Gesamtbetrag“ fällt nicht auf', 'src/ai/extract.js', '  if (f && !viaKeyword) {', '  if (false) {', 'run', 'auch wenn die Zahl unter'],
  ['„Total 1274 3,48“ gilt als 3,48', L, 'if (lang && !NUMMERNWORT', 'if (false && !NUMMERNWORT', 'run', 'ist nicht sicher 3,48'],
  ['Bargeld gilt als Rechnungsbetrag', 'src/ai/extract.js', 'const mitRueckgeld = RUECKGELD.test(text)', 'const mitRueckgeld = false', 'run', 'gegebenes Bargeld mit Rückgeld'],
  ['Gegeben minus Rückgeld wird nicht gerechnet', 'src/ai/extract.js', 'if (nachRueckgeld != null && nachRueckgeld !== f.cent)', 'if (false)', 'run', 'ergibt etwas anderes: unsicher'],
  ['Summe mit loser Zahl davor beweist die kleine Lesart', L, "$/u.test(o.vor)) f.lose = true;", "$/u.test(o.vor)) f.lose = false;", 'run', 'mit einer losen Zahl davor'],
  ['Auszug: Betrag beginnt mitten in der Zahl', A, "String.raw`(?<!\\d)(?<!\\d[.,':;·’])(?:\\d{1,3}(?:[.']\\d{3})+|\\d{1,3}(?:,\\d{3})+(?=\\.)|\\d+)", "String.raw`(?:\\d{1,3}(?:[.']\\d{3})+|\\d+)", 'run', '1.200,00'],
  ['Auszug: verlesener Tausenderpunkt schneidet ab', A, "|-|\\s\\s)(?=\\d{3}", "|-|\\s\\s)(?=x\\d{3}", 'run', 'beginnt nie mitten in einer Zahl'],
  ['Auszug: „Haben“ bricht ab', A, "${/^[sd]/i.test(w) ? 'S' : 'H'}", '${w}', 'run', 'bricht nicht ab', [[A, 'if (!optionen.length) for', 'if (false) for']]],
  ['Auszug: Plus ohne Zeichen gilt als sicher', A, "if (angenommen) sicherR = 'niedrig';", '', 'run', 'Plus nur angenommen', [[A, 'zweifel: angenommen,', 'zweifel: false,']]],
  ['Auszug: Buchungsart widerspricht, niemand sagt es', A, "(plusGedruckt || artR === 'ausgabe')", 'plusGedruckt', 'run', 'auch wenn die Buchungsart widerspricht'],
  ['Auszug: Kontostand mit zwei Lesarten beweist einen errechneten Betrag', A, 'if (fraglich || standOffen)', 'if (fraglich)', 'run', 'beweisen nichts'],
  ['Auszug: fehlende Zeichen stützen sich gegenseitig', A, '(g.z.s.ohne || g.z.e.ohne) && ohneZeichen > 1', 'false', 'run', 'am Kontostand und an mehreren Zeilen'],
  ['Restzahlung wird übergangen', 'src/ai/extract.js', 'if (rest) return', 'if (false) return', 'run', 'Stromrechnung mit Abschlägen'],
  ['Kreditlimit gilt als Rechnungsbetrag', 'src/ai/extract.js', 'const KEINE_RECHNUNGSSUMME = /', 'const KEINE_RECHNUNGSSUMME = /(?!)', 'run', 'Kreditlimit gesamt', [['src/ai/extract.js', 'alt.cent !== f.cent && !alt.stellen', 'false && !alt.stellen']]],
  ['Akonto und Abschlagsrechnung gelten als bezahlt', 'src/ai/extract.js', 'abgezogen = (x) => ANGEZAHLT.test(x.zeilentext) || ABSCHLAGSRECHNUNG.test(x.zeilentext)', 'abgezogen = (x) => false', 'run', 'Sicherheitseinbehalt'],
  ['„zu überweisen“ und „verbleibend“ fallen nicht auf', 'src/ai/extract.js', '|verbleib(?:en|t)|zahlbetrag|zu\\s+überweisen/i', '/i', 'run', 'Akonto und „zu überweisen“'],
  ['Ausgezahltes Kartenguthaben gilt als sicher', 'src/ai/extract.js', ' && !KOMMT_ZURUECK.test(x.zeilentext)', '', 'run', 'Kartenguthaben ausgezahlt: nie sicher'],
  ['Kartenguthaben gilt als Erstattung (Stand 921c02f)', 'src/ai/extract.js', ' && !(KARTENGUTHABEN.test(x.zeilentext)', ' && !(false', 'run', 'Guthaben auf einer Karte'],
  ['Mehrdeutiger Abzug wird übergangen (Stand 921c02f)', 'src/ai/extract.js', 'klar.find(p) || alle.find((x) => wert(x) != null && p(x))', 'klar.find(p)', 'run', 'ausgezahltes Prepaid-Guthaben', [['src/ai/extract.js', 'if (endzeilen.length) {', 'if (false) {']]],
  ['Erstattung gilt als Ausgabe', 'src/ai/extract.js', 'if (zurueck || ERSTATTUNG_KOPF.test(text))', 'if (false)', 'run', 'Wir überweisen Ihnen'],
  ['Währung in eigener Zeile fällt nicht auf', 'src/ai/extract.js', 'if (!f.waehrung && FREMDE_ZEILE.test(text))', 'if (false)', 'run', 'Währung in einer Zeile für sich'],
  ['andere Währung gilt als Euro', L, 'if (!o.waehrung && (FREMD_NACH', 'if (false && (FREMD_NACH', 'run', 'nur andere Währung'],
  ['verlesene Ziffer S fällt nicht auf', L, "(?=[\\d.,]*[OolISBZG])", "(?=[\\d.,]*[OolI])", 'run', 'ist verlesen'],
  ['alter Saldo erklärt die Steuer', 'src/ai/extract.js', 'ZUSCHLAG.test(x.zeilentext) && probe', 'probe', 'run', 'alter Saldo erklärt den Widerspruch'],
  ['CSV: falsches Tausenderzeichen wird geraten', 'src/domain/bankCsv.js', ".test(s)) return null;\n  else if (dezimal", ".test(s) && false) return null;\n  else if (dezimal", 'run', 'in einer Komma-Datei wird abgewiesen'],
  ['Kasse liest einen Tag als Geld', 'src/domain/tagesabschluss.js', "if (teil.includes('\\u0001'))", 'if (false)', 'run', 'ist ein Tag, nachfragen'],
  ['Karte behauptet, es sei gesendet', 'src/ai/suggest.js', 'kiGesendet: !!kategorie.gesendet', 'kiGesendet: true', 'run', 'wenn wirklich gesendet'],
  // Zwischensumme, Rabatt, Steuerzeilen (0.1.39)
  ['ZS: Zwischensumme gilt als Endsumme', L, "if (ZWISCHEN.test(z)) return 'zwischen';", '', 'run', 'Zwischensumme vor dem Rabatt'],
  ['ZS: „Rabatt gesamt“ gilt als Endsumme', L, "return 'abzug';", "return 'ende';", 'run', 'Zwischensumme vor dem Rabatt'],
  ['ZS: Steuerzeile mit „Brutto“ gilt als Endsumme', L, "&& !NACH_ABZUG.test(z)) return 'steuer';", "&& !NACH_ABZUG.test(z)) return 'ende';", 'run', 'Steuertabelle und Leergut'],
  ['ZS: Abzug ohne Endsumme fällt nicht auf', 'src/ai/extract.js', 'if (!viaKeyword && davor && !bestaetigt)', 'if (false)', 'run', 'Abzug ohne Endsumme'],
  ['ZS: nicht lesbarer Abzug fällt nicht auf', 'src/ai/extract.js', 'if (!viaKeyword && abzugKaputt && !bestaetigt)', 'if (false)', 'run', 'wenn der Abzug nicht zu lesen ist'],
  ['ZS: mehrere Posten ohne Summe gelten als sicher', 'src/ai/extract.js', '(!einzelner || kaputt || postenKaputt)', '(false)', 'run', 'mehrere Posten ohne Summe'],
  ['ZS: Trinkgeld außerhalb der Summe fällt nicht auf', 'src/ai/extract.js', 'if (trinkgeld && ', 'if (false && ', 'run', 'Trinkgeld, das in keiner Summe', [['src/ai/extract.js', 'if (karte.length && !karte.includes(f.cent)) return', 'if (false) return']]],
  ['ZS: Anzahlung gleich Rest gilt als sicher', 'src/ai/extract.js', ' || /bereits|erhalten|geleistet|abzgl|abzüglich/i.test(x.zeilentext))', ')', 'run', 'auch wenn beide gleich hoch', [['src/ai/extract.js', ' || (x.zeile < f.zeile && /zahlen|bleib|offen|rest/i.test(f.zeilentext))', '']]],
  ['ZS: Karte und Summe widersprechen sich', 'src/ai/extract.js', 'if (karte.length && !karte.includes(f.cent)) return', 'if (false) return', 'run', 'zwei verschiedene Summen', [['src/ai/extract.js', 'if (endzeilen.length) {', 'if (false) {']]],
  ['ZS: zwei Summen ohne Erklärung', 'src/ai/extract.js', 'if (enden.length > 1) {', 'if (false) {', 'run', 'zwei verschiedene Summen'],
  ['ZS: Minus an der Summe fällt nicht auf', 'src/ai/extract.js', 'if (mitMinuszeichen(f)) return', 'if (false) return', 'run', 'ein Minus an der Summe'],
  ['ZS: „Gesamtbetrag 1950“ gilt als Jahr', L, "&& !nach.trim())", "&& false)", 'run', 'sind verlesen'],
  ['ZS: Skonto-Satz gilt als Rechnungsbetrag', 'src/ai/extract.js', 'if (!viaKeyword && NUR_HINWEIS.test(f.zeilentext) && !bestaetigt)', 'if (false)', 'run', 'nur ein Skonto-Satz'],
  ['ZS: belegter Rabatt macht saubere Belege unsicher', 'src/ai/extract.js', 'const mitAbzug = viaKeyword && bewiesen(f);', 'const mitAbzug = false;', 'run', 'Zwischensumme vor dem Rabatt'],
  ['ZS: unter der Summe steht noch etwas, niemand merkt es', 'src/ai/extract.js', 'if (endzeilen.length) {', 'if (false) {', 'run', 'unter der Summe kommt noch ein Abzug'],
  ['ZS: „Zu bezahlen“ ist kein Schlusswort', L, 'zu\\s*(?:zahlen|bezahlen|begleichen|entrichten)', 'zu\\s*zahlen', 'run', 'Schlusswörter „Zu bezahlen“'],
  ['ZS: Fußzeilen machen saubere Belege unsicher', 'src/ai/extract.js', 'return FUSSZEILE.test(z) || (', 'return false && (', 'run', 'echte Fußzeilen unter der Summe'],
  ['ZS: Abzug mit Fußzeilen-Wort rutscht durch', 'src/ai/extract.js', "if (zeilenart(z) === 'abzug') return /skonto", "if (/bonus|ab|je|gültig/i.test(z)) return true; if (zeilenart(z) === 'abzug') return /skonto", 'run', 'Abzug mit einem Fußzeilen-Wort', [['src/ai/extract.js', 'if (x && mitMinuszeichen(x)) return false;', '']]],
  ['ZS: Skonto-Satz und Werbung machen saubere Belege unsicher', 'src/ai/extract.js', 'if (nurWerbungOderFrist(z)) return true;', '', 'run', 'Skonto-Satz ohne Betrag und Werbung'],
  ['ZS: „nächster Einkauf“ mit Betrag dahinter gilt als Werbung', 'src/ai/extract.js', "if (naechster) return !/abzüglich|abzgl/i.test(z) && !/\\d/", "if (naechster) return true || !/\\d/", 'run', 'aber ein Abzug, der schon gerechnet ist'],
  ['ZS: abgezogenes Skonto gilt als Bedingung', 'src/ai/extract.js', 'verrechn|abgezogen|berücksichtigt', 'verrechn|berücksichtigt', 'run', 'aber ein Abzug, der schon gerechnet ist'],
  ['ZS: Zuschlag unter der Summe gilt als Fußzeile', 'src/ai/extract.js', 'if (ZUSCHLAGSWORT.test(z)) return /', 'if (ZUSCHLAGSWORT.test(z)) return true || /', 'run', 'Zuschlag mit einem Fußzeilen-Wort'],
  ['ZS: Steuer, die dazukommt, fällt nicht auf', 'src/ai/extract.js', '&& !ZUSCHLAGSWORT.test(z) && !dazu(z)', '', 'run', 'Steuer, die noch dazukommt'],
  ['ZS: „ohne Abzug“ gilt als Abzug', L, '(?<!ohne\\s)(?<!ohne\\sjeden\\s)abzug', 'abzug', 'run', 'Zeilenarten'],
  ['Feld bleibt stumm leer', 'src/ai/extract.js', "if (!f) return fertig(null, false, alt &&", "if (!f) return fertig(null, false, false &&", 'run', 'nie stumm leer', [['src/ai/extract.js', ' : unlesbar());   // nie stumm leer', ' : null);']]],
  ['Strich gilt als Minus', 'src/domain/belegPositionen.js', "(?:^|[\\s(€])[-−–](?:€\\s?)?$/", "(?:^|[\\s(€])[-−–]\\s?$/", 'run', 'Vorzeichen bei Positionen'],
  ['klebendes Minus fällt weg', 'src/domain/belegPositionen.js', "/^[-−–](?!\\d)/.test(dahinter) ? -1 : 1", "false ? -1 : 1", 'run', 'Vorzeichen bei Positionen'],
  ['„0.500“ sind 500 Euro', 'src/domain/money.js', '[1-9]\\d{0,2}(?:\\.\\d{3})+$', '\\d{1,3}(?:\\.\\d{3})+$', 'run', '0.500'],
  ['Stornierte Buchungen werden gemeldet', P, ' && !b.stornoVon && !b.storniertDurch', '', 'run', 'storniert oder fremder Beleg'],
  ['richtige Positionen werden gemeldet', P, 'if (zahlen(positionen) !== zahlen(jetzt))', 'if (true)', 'run', 'gleiche Zahlen'],
  ['Verbindlichkeit bei fremdem Beleg', P, 'ex.rechnungsnummer || r.rechnungsnr ?', 'ex.rechnungsnummer && r.rechnungsnr ?', 'seite', 'nur bei ihrem eigenen Beleg'],
  ['Karte fehlt', D, '    betragDurchsicht(belege),\n', "    el('div', { 'data-betrag-durchsicht': '', 'data-fertig': '0' }),\n", 'seite', 'genau die vier'],
  ['Positionen werden still ersetzt', K, "    if (f) funde.push({ b, f });", "    if (f && f.positionen) await setBelegPositionen(b.id, belegPositionen(text));\n    if (f) funde.push({ b, f });", 'seite', 'bis jemand tippt'],
  ['„Gesehen“ wird vergessen', K, 'm.add(id); await kvSet', 'await kvSet', 'seite', 'kommt nicht wieder'],
  ['unsicherer Betrag legt von selbst einen Entwurf an', D, "autonomy === 'suggest' || vorschlag.betragUnsicher", "autonomy === 'suggest'", 'seite', 'noch keine Buchung'],
  ['Verbindlichkeit ohne Rückfrage', D, 'let gesehen = !ex.betragHinweis;', 'let gesehen = true;', 'seite', 'der erste Tipp zeigt'],
  // Vorzeichen der Kontostände (saldoRechnung.js, auszugText.js, bankCsv.js)
  ['alter Stand: Kontostand ohne Zeichen ist immer Plus', 'src/domain/auszugText.js', '{ v: c, kosten: i, ohne: true }, { v: -c, kosten: i + 1, ohne: true }', '{ v: c, kosten: i, ohne: true }', 'run', 'neuer Stand −1.500'],
  ['hergeleitetes Minus wird nicht gemeldet', 'src/domain/auszugText.js', 'hergeleitet && (hergeleitet.start || hergeleitet.ende) ? hergeleitet : null', 'null', 'run', 'hergeleitet und gemeldet'],
  ['zwei Lesarten: eine wird still gewählt', 'src/domain/saldoRechnung.js', 'return je.size > 1 ? [...je.values()] : null;', 'return null;', 'run', 'gefragt statt gewählt'],
  ['Vorzeichen aus der Buchungsart gilt als gelesen', 'src/domain/auszugText.js', "if (u.vorzeichen === 'buchungsart') gruende.push(", "if (false) gruende.push(", 'run', 'als hergeleitet gekennzeichnet'],
  ['Übertrag zählt nicht mit', 'src/domain/auszugText.js', 'if (o && roheUmsaetze.length) staende.push(', 'if (false) staende.push(', 'run', 'ein Übertrag mit Minus klärt'],
  ['Saldo-Spalte zählt nicht mit', 'src/domain/auszugText.js', 'if (standDanach) staende.push(', 'if (false) staende.push(', 'run', 'genau die falsche Zeile'],
  ['Abschnitt, der aufgeht, gilt als sicher', 'src/domain/auszugText.js', 'if (!saldoStimmt) {      // solange', 'if (!geht) {      // solange', 'run', 'keine Zeile gilt als sicher'],
  ['verlorener Punkt: anderer Betrag errechnet', 'src/domain/auszugText.js', 'if (!b.luecke) for (const r of rs)', 'for (const r of rs)', 'run', 'nie ein anderer Betrag errechnet'],
  ['CSV-Hinweis fehlt', 'src/domain/bankCsv.js', '    vorzeichenPruefen(umsaetze, salden);\n', '', 'run', 'CSV: Saldo-Spalte'],
  ['vor der Bestätigung schon buchbar', D, 'umsatzRow(u, posten, { nurZeigen: true })', 'umsatzRow(u, posten)', 'bank', 'aber nicht zu buchen'],
  ['Antwort „Stimmt“ geht verloren', D, "(antwort) => leseAuszugText(roh, antwort)", "() => leseAuszugText(roh)", 'bank', 'Probe lief durch'],
  ['Positionsliste verschweigt den Zweifel', D, "p.hinweis ? el('div'", "false ? el('div'", 'seite', 'zeigt, was nicht aufgeht'],
];
async function kopie(f) {
  const ziel = await mkdtemp(join(tmpdir(), 'blp-betrag-'));
  for (const e of await readdir(WURZEL)) if (!['src', 'tests', '.git'].includes(e)) await symlink(join(WURZEL, e), join(ziel, e));
  for (const o of ['src', 'tests']) await cp(join(WURZEL, o), join(ziel, o), { recursive: true });
  for (const [datei, anker, ersatz] of [[f[1], f[2], f[3]], ...(f[6] || [])]) {
    const s = await readFile(join(ziel, datei), 'utf8'), n = s.split(anker).length - 1; if (n !== 1) throw new Error('Anker ' + n + '-mal: ' + anker.slice(0, 60));
    await writeFile(join(ziel, datei), s.replace(anker, () => ersatz));
  }
  return ziel;
}
const laufen = (args, env) => new Promise((r) => { let aus = ''; const p = spawn(process.execPath, args, { env: { ...process.env, FOTOS: '', ...env }, timeout: 240000 }); p.stdout.on('data', (d) => aus += d); p.stderr.on('data', (d) => aus += d); p.on('close', () => r(aus)); });
const nur = process.env.NUR_FALL || '', [teil, von] = (process.env.HAELFTE || "1/1").split('/').map(Number), liste = FAELLE.filter((f) => !nur || f[0].includes(nur)).filter((f, i) => i % von === teil - 1); let gut = 0, schlecht = 0;
async function reihe() {
  for (let f; (f = liste.shift());) {
    let ziel; try { ziel = await kopie(f); } catch (e) { schlecht++; console.log('TOTER ANKER     ' + f[0] + ' — ' + e.message); continue; }
    if (process.env.NUR_ANKER) { gut++; await rm(ziel, { recursive: true, force: true }); continue; }
    const aus = await laufen([join(ziel, f[4] === 'run' ? 'tests/run.mjs' : f[4] === 'bank' ? 'tests/smoke_bankcsv.mjs' : 'tests/smoke_betrag.mjs')], { BLP_WURZEL: ziel, BH_WURZEL: ziel });
    await rm(ziel, { recursive: true, force: true });
    const rote = aus.split('\n').filter((z) => /✗/.test(z)), da = rote.some((z) => z.includes(f[5]));
    if (da) gut++; else schlecht++;
    console.log((da ? 'gefangen        ' : rote.length ? 'STOLPERT        ' : 'DURCHGERUTSCHT  ') + f[0] + (da ? '' : ' — ' + (rote[0] || aus.slice(-200)).replace(/\s+/g, ' ').trim().slice(0, 300)));
  }
}
await Promise.all([reihe(), reihe(), reihe(), reihe()]);
console.log(`\n${gut} gefangen · ${schlecht} nicht`); process.exit(schlecht ? 1 : 0);
