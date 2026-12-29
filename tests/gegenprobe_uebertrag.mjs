// tests/gegenprobe_uebertrag.mjs — Gegenprobe zu smoke_ki_maske, smoke_eingaben, smoke_pruefkern und den run.mjs-Abschnitten vom 22.12.2026:
// je Fall eine Wegwerf-Kopie mit einem gezielten Fehler; die genannte Probe muss ROT werden. Vier Fälle laufen gleichzeitig.
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { nurInDerApp, auslassen } from './hilfe_app.mjs';

const WURZEL = resolve(join(dirname(fileURLToPath(import.meta.url)), '..'));
const AUSLASSEN = new Set(['.git', 'windows', 'node_modules', 'discovery', 'docs/archiv']);
const M = 'smoke_ki_maske', E = 'smoke_eingaben', P = 'smoke_pruefkern', K = 'smoke_ki_richter', W = 'smoke_ki_wege', R = 'run', D = 'smoke_spracherkennung', V = 'vergleich_maske', A = 'smoke_apps', H = 'smoke_genau_haengt', L = 'smoke_leiste', J = 'smoke_rechtliches', N = 'smoke_android_worker', T = 'smoke_lesekern_vorrat';
// Seit 0.1.33 läuft die ganze Fassung 0.1.32 als Netz mit und fängt fast jeden Fehler in den eigenen Regeln auf. Damit die Regeln selbst geprüft bleiben, läuft
// ein Fall, den das Netz auffängt, ein zweites Mal ohne Netz: dann muss die Probe ROT werden (gegen den Grundstand ohne Netz).
const NETZ_AN = 'mitNetz(t, neu, alt.texte[i], m, alt.wertVon, tage)', NETZ = 'src/ai/maske.js', NETZ_GANZ = `mitNetz(t, ${NETZ_AN}, allein[i].text, m, allein[i].wertVon, tage)`;   // ohne Netz heißt auch: ohne den zweiten Lauf je Text (einzeln)
const ALLE = [
  [R, 'Name vor einem Postenwort lesbar', 'src/ai/maske.js', 'if (POSTEN_WORT.test(y[1])) { x = x.slice(0, y.index); break; }', 'if (POSTEN_WORT.test(y[1])) { x = ""; break; }'],
  [V, 'Zufallsvergleich gegen 0.1.33: Name vor einem Postenwort lesbar', 'src/ai/maske.js', 'if (POSTEN_WORT.test(y[1])) { x = x.slice(0, y.index); break; }', 'if (POSTEN_WORT.test(y[1])) { x = ""; break; }', '3000'],
  [R, 'Postenwort als zweites Wort macht den Namen zur Ware', 'src/ai/maske.js', "POSTEN_WORT.test(worte[0] ?? '')", 'worte.some((w) => POSTEN_WORT.test(w))'],
  [R, 'gelernter Name nimmt der Angabe daneben den Halt', 'src/ai/maske.js', 'allein[i].text, m, allein[i].wertVon, tage)', 'neu, m, ((k) => (tok) => k.get(tok))(new Map(m.map().map((e) => [e.token, e.wert]))), tage)'],
  [R, 'Geburtstag hinter straßenähnlichem Nachnamen lesbar', 'src/ai/maske.js', 'vor + frei[n - 1] : ganz', 'ganz : ganz'],
  [R, 'Hausnummer im Dorf über dem Ort lesbar', 'src/ai/maske.js', "m : merke(m, 'ADRESSE')));", 'm : m));'],
  [R, 'Filiale über dem Ort gilt als Anschrift', 'src/ai/maske.js', ' || KEIN_HAUS.test(x))', ')'],
  [R, 'Belegdatum aus dem nächsten Jahr verdeckt', 'src/ai/maske.js', 'Math.abs(Number(m[1]) - j) <= 1', 'Number(m[1]) <= j && Number(m[1]) >= j - 1'],
  [J, 'Fußzeile wieder da', 'index.html', '</body>', '<footer>Impressum</footer></body>'],
  [J, 'Einstellungen ohne Rechtliches', 'src/ui/shell.js', '    rechtlichesAbschnitt(),\n', ''],
  [J, 'Anmeldung ohne Impressum', 'src/ui/lock.js', '      rechtlicheZeile(),\n', ''],
  [J, 'Deckblatt ohne Impressum', 'src/ui/intro.js', '        rechtlicheZeile(),\n', ''],
  [J, 'Tippfläche der kleinen Zeile zu klein', 'assets/app.css', 'min-height: 44px; padding: 0 .7rem; color: inherit;', 'padding: 0 .7rem; color: inherit;'],
  [J, 'Rechtsseite wechselt die Seite und sperrt den Tresor', 'src/ui/rechtliches.js', 'e.preventDefault(); rechtsseiteOeffnen(art);', ''],
  [J, 'Lizenz fehlt ohne Netz', 'sw.js', "  './LICENSE',\n", ''],
  [J, 'letzter Knopf unter dem Mycel-Knopf', 'assets/app.css', 'calc(2.75rem + var(--leisten-platz)); min-width: 0;', 'var(--leisten-platz); min-width: 0;'],
  [J, 'Leiste schwebt über der Rechtsseite', 'assets/app.css', 'body:has([data-rechtsseite]) :is(#sbkim-widget, #sbkim-rdv-btn) { visibility: hidden !important; }', ''],
  [J, 'Verweis im Rahmen legt Verlaufseinträge an', 'src/ui/rechtliches.js', 'rahmen.contentWindow.location.replace(a.href);', 'rahmen.contentWindow.location.assign(a.href);'],
  [J, 'eingebettete Apps mit Fußzeile', 'apps/blp-thema.css', '.app-fuss { display: none !important; }', ''],
  [J, 'eigenes Fenster der Apps ohne Impressum', 'apps/blp-bruecke.js', 'if (document.getElementById("inhalt")) rechtliches(); else document.addEventListener("DOMContentLoaded", rechtliches);\n  if (window.parent === window) return;', 'if (window.parent === window) return;\n  document.addEventListener("DOMContentLoaded", rechtliches);'],
  [J, 'Vollbild der Apps: letzter Knopf verdeckt', 'src/ui/views/apps.js', "toggleAttribute('data-blp-vollbild', voll)", "toggleAttribute('data-blp-vollbild', false)"],
  [M, 'Sendestelle verdeckt nicht', 'src/ai/kiTor.js', "datenschutzModus === 'aus'", "datenschutzModus !== 'nie'"],
  [M, 'Sendestelle nimmt Unvorbereitetes an', 'src/ai/mistral.js', "if (!istVorbereitet(v)) throw new Error('Nicht vorbereitet: es wurde nichts gesendet.');", ''],
  [M, 'Stammdaten-Fehler wird verschluckt', 'src/ai/anker.js', 'Promise.all([listKunden(), listMitarbeiter()])', 'Promise.all([listKunden().catch(() => []), listMitarbeiter().catch(() => [])])'],
  [M, 'Dateiname gilt als fester Text', 'src/domain/belegsuche.js', "${daten(b.name, { art: 'datei' })}", '${fest(b.name)}'],
  [M, 'Suchtreffer gelten als fester Text', 'src/sbkim/match.js', 'c.fest ? fest(', 'true ? fest('],
  [M, 'Richter bekommt die unverdeckte Anfrage', 'src/ai/belegRichter.js', '    kiText,\n', ''],
  [M, 'Antwort ohne echte Namen', 'src/ai/kiTor.js', 'return reidentify(', 'return ((a) => a)('],
  [R, 'eigene Regeln weg (Schicht 2)', 'src/ai/maske.js', 'for (const [typ, re, pruef, kuerze] of REGELN_NEU) {', 'for (const [typ, re, pruef, kuerze] of []) {'],
  [R, 'gemeinsamer Kern weg (Schicht 3)', 'src/ai/maske.js', 'let r = maskieren(P, t, { personen: personenIm(t), stellen: [], nieVerdecken: schutz }, kmap);\n      //', 'let r = { text: t, map: {} };\n      //'],
  [R, 'Zeichen nicht geebnet', 'src/ai/maske.js', 'export const glaetten = (t) => suchform(ebnen(t))', 'export const glaetten = (t) => String(t ?? \'\')'],
  [R, 'nur ein Durchgang (späterer Name bleibt vorn lesbar)', 'src/ai/maske.js', 'i < 3 && m.stand() !== vor', 'i < 0 && m.stand() !== vor'],
  [R, 'Gegenkontrolle weg', 'src/ai/maske.js', "throw new KiSperre('Eine bekannte Angabe wäre lesbar geblieben.');\n    }", '{} }'],
  [R, 'beschriftete Namen: neue Regel fehlt', 'src/ai/maske.js', 'export function beschriftungVerdecken(t, merke, bekannt = null, artVon = () => \'NAME\') {', 'export function beschriftungVerdecken(t, merke, bekannt = null, artVon = () => \'NAME\') { return t;'],
  [R, 'beschriftete Namen: läuft nur nach den anderen Regeln', 'src/ai/maske.js', "if (art !== 'datei') t = beschriftungVerdecken(t, merke, istBekannterName, (w) => werte.find((x) => x.wert === w)?.art ?? 'NAME');", ';'],
  [R, 'beschriftete Namen: nimmt das nächste Feld mit', 'src/ai/maske.js', "const NAMENSWORT = `(?![\\\\p{L}'’.-]*[ ]?:)", 'const NAMENSWORT = `'],
  [R, 'beschriftete Namen: gespeicherter Kunde bekommt eine andere Art', 'src/ai/maske.js', 'if (worte.length && bekannt?.(worte)) continue;', ''],
  [R, 'viele Leerzeichen halten das Verdecken an', 'src/ai/maske.js', '.replace(/([ \\t])\\1{199,}/g, (m) => m.slice(0, 200))', ''],
  [R, 'gekürzte Leerzeichen nehmen den Tabulator mit', 'src/ai/maske.js', '/([ \\t])\\1{199,}/g', '/[ \\t]{200,}/g'],
  [R, 'Sicherheitsnetz fehlt', 'src/ai/maske.js', 'if (!dazu.length) return neu;', 'return neu;'],
  [R, 'Nachname, der auch ein Belegwort ist, lesbar', 'src/ai/namensmuster.js', 'const NIE_NAME = new Set(`', 'const NIE_NAME = new Set(`menge person herr ort stück gebühr '],
  [R, 'Zuordnung ohne zusammengerückte Wörter', 'src/ai/maske.js', 'return grob && grob.map(', 'return null && grob.map('],
  [R, 'Rufname allein sperrt die Anfrage', 'src/ai/maske.js', 'i < 5 && r.leck;', 'i < 0 && r.leck;'],
  [R, 'Eintrittsdatum gilt als Geburtsdatum', 'src/ai/maske.js', '(?:Eintritt|', '(?:'],
  [R, 'Angebotsplaner: Warenwörter gelten als Name', 'src/ai/appMaske.js', 'return istWarenwort(x) || ', 'return '],
  [A, 'Angebotsplaner: Vorlagennamen mit Kunden gehen hinaus', 'apps/blp-bruecke.js', 'name: ohnePersonen(v.name, "Vorlage")', 'name: v.name'],
  [A, 'Preis-Recherche nennt den Kunden', 'apps/blp-bruecke.js', 'recherche = rechercheOhnePersonen(R);', 'recherche = R;'],
  [V, 'Zufallsvergleich: Sicherheitsnetz fehlt', 'src/ai/maske.js', 'if (!dazu.length) return neu;', 'return neu;'],
  [V, 'Zufallsvergleich: Netz läuft mit den neuen Regeln', 'src/ai/namensmuster.js', "for (const t of alt.values()) dazu(t, 'nur');", ''],
  [R, 'Name auf der zweiten Zeile lesbar', 'src/ai/maske.js', 'if (z) { w += z[0]; worte = worteVon(w); }', ''],
  [R, 'zwei Leerzeichen trennen den Namen', 'src/ai/maske.js', 'f = `(?:[ ]{1,2}(?:(?:und', 'f = `(?:[ ](?:(?:und'],
  [R, 'Name mit Klammer hinter der Anrede lesbar', 'src/ai/namensmuster.js', '|[ \\\\t]+[(„“\\"]${NW_GROSS}[)“”\\"]){0,4})`', '){0,4})`'],
  [R, 'Behörden und Marken hinter „Empfänger:“ verdeckt', 'src/ai/maske.js', ' || (beginntMitStelle(worte) && !vornameWieMarke(m[2], worte, bekanntesWort)))) continue;', ')) continue;'],
  [R, 'Bank hinter Name und Komma verdeckt', 'src/ai/maske.js', 'if (/^⟦m\\d+⟧[ ]{0,2},/.test(w) && worte.some(bekanntesWort)) continue;', ''],
  [R, 'Belegwort in der Zeile unter dem Namen verdeckt', 'src/ai/maske.js', 'if (allein && m[1] && !marken ?', 'if (allein && m[1] ?'],
  [R, '„k. A.“ gilt als Name', 'src/ai/maske.js', 'OHNE_ANGABE.test(worte.join(\' \'))', 'false'],
  [R, '„Schrauben M8“ gilt als Name', 'src/ai/maske.js', 'if (!istSachwort(w)) return m; frei.push(m);', 'return m; frei.push(m);'],
  [R, 'Geburtsdatum hinter dem Namen lesbar', 'src/ai/maske.js', "`⟦m${n}⟧${zwischen}${merke(d, 'GEBURTSDATUM')}`", 'ganz'],
  [R, 'Angebotsplaner: Fehlermeldung trägt den Text', 'src/ai/appMaske.js', "e instanceof KiSperre ? e.message : 'Der Text ließ sich nicht sicher verdecken.'", 'e.message'],
  [R, 'Angebotsplaner: Ware reicht für einen lesbaren Namen', 'src/ai/appMaske.js', 'return w.length ? [{', 'return false ? [{'],
  [A, 'Angebotsplaner sendet ohne die Maske', 'apps/blp-bruecke.js', 'kiAnfrage = mitMaske(KI);', 'kiAnfrage = KI;'],
  [A, 'Angebotsplaner im eigenen Fenster sendet', 'apps/blp-bruecke.js', 'if (window.parent === window) return { fehler: EIGEN };', 'if (window.parent === window) return vorher(roh, an, kunden, opt);'],
  [A, 'Angebotsplaner: fehlende Maske wird übergangen', 'apps/blp-bruecke.js', 'if (typeof maske !== "function") return { fehler:', 'if (typeof maske !== "function") return vorher(roh, an, kunden, opt); if (false) return { fehler:'],
  [A, 'Angebotsplaner: Zuordnung fehlt, Zitat zeigt den Platzhalter', 'apps/blp-bruecke.js', 'Object.keys(m.map).forEach(function (k) { v.map[k] = m.map[k]; });', ''],
  [A, 'Angebotsplaner: Platzhalter im gespeicherten Angebot', 'apps/calculate/assets/kern/anfrage.js', 'a.notiz = "Aus Anfrage"', 'a.notiz = "⟦B_NAME-1⟧ Aus Anfrage"'],
  [A, 'Angebotsplaner: „unklar“ zeigt den Platzhalter', 'apps/blp-bruecke.js', 'unklar: (e.unklar || []).map(function (u) { return echt(u, map); })', 'unklar: e.unklar || []'],
  [A, 'Angebotsplaner: verworfene Zeile zeigt den Platzhalter', 'apps/blp-bruecke.js', '{ zeile: echt(x.zeile, map) }', '{}'],
  [A, 'Angebotsplaner: Feld „auch verdecken“ wird übergangen', 'apps/blp-bruecke.js', 'KI.angaben ? KI.angaben(opt.auch) : [];', 'KI.angaben ? [] : [];'],
  [A, 'Angebotsplaner: fremde Sprache hält nicht an', 'apps/blp-bruecke.js', 'if (m.fremd) {', 'if (false) {'],
  [V, 'Zufallsvergleich: neue Beschriftungsregel fehlt', 'src/ai/maske.js', 'export function beschriftungVerdecken(t, merke, bekannt = null, artVon = () => \'NAME\') {', 'export function beschriftungVerdecken(t, merke, bekannt = null, artVon = () => \'NAME\') { return t;'],
  [V, 'Zufallsvergleich: Vorauswahl lässt Namen weg', 'src/ai/maske.js', '(x.length > 2 || zerlegt || k.includes(klein(w)) || worte.some((y) => y.startsWith(x) && y.length <= x.length + 2))', '(zerlegt || k.includes(klein(w)))'],
  [V, 'Zufallsvergleich: ohne Vorauswahl zu langsam', 'src/ai/maske.js', 'if (personen.length < 20) return personen;', 'if (personen.length < 20) return personen; if (roh) return personen;', '600'],
  [R, 'Anrede: Großbuchstaben und Zusatz („von“) nicht erkannt', 'src/ai/namensmuster.js', '[[ANREDE_GROSS_RE, false], ', '['],
  [R, 'Anrede: klein getippter Name nicht erkannt', 'src/ai/namensmuster.js', ', [ANREDE_KLEIN_RE, true]]', ']'],
  [R, 'Anrede: „VON“ gilt als Teil des Namens', 'src/ai/namensmuster.js', 'if (x.w === x.w.toUpperCase() && NUR_ZUSATZ.test(x.w)) { auf = null; continue; } ', ''],
  [R, 'Anrede: Satzwort gilt als Name', 'src/ai/namensmuster.js', 'SATZWORT.has(worte[0].w) || ', ''],
  [R, 'gleicher Betrag sperrt die Anfrage', 'src/ai/maske.js', "const nurBetrag = (b, ab, bis, davor = '') => ", "const nurBetrag = (b, ab, bis, davor = '') => false && "],
  [R, 'jeder Betrag gilt als sicher', 'src/ai/maske.js', '/,\\d{2}$/.test(b[0]) && ab >= b.index && bis <= b.index + b[0].length && (', 'ab >= b.index && bis <= b.index + b[0].length && (true || '],
  [R, 'Betrag hinter „Kundennummer“ lesbar', 'src/ai/maske.js', ' && !NUMMER_DAVOR.test(davor.slice(-60))', ''],
  [R, 'Beschriftung wird für jedes Paar gefragt (langsam)', 'src/ai/maske.js', "davor = '') => /,", "davor = '') => !NUMMER_DAVOR.test(davor.slice(-60)) && /,"],
  [R, 'Telefon mit Ländervorwahl vor Komma lesbar', 'src/ai/ner.js', 'const mitLand = /^(?:\\+|00)/.test(treffer.wert)', 'const mitLand = false'],
  [R, 'Betrag zählt zur Telefonnummer', 'src/ai/ner.js', 'const k = ohneBetrag(roh[i], src);', 'const k = roh[i];'],
  [R, 'Cent zählen zur Telefonnummer dahinter', 'src/ai/ner.js', '  if (vorn) {', '  if (false) {'],
  [R, 'gespeicherte Nummer ohne führende 0 lesbar', 'src/ai/maske.js', "['0', '+49', '0049', '']", "['0', '+49', '0049']"],
  [R, 'Beträge nicht geschützt', 'src/ai/maske.js', 'frei.push(m); return `⟦f${frei.length}⟧`;\n    });', 'return m;\n    });'],
  [R, 'Tabellen mit Kopfzeile nicht gelesen', 'src/ai/maske.js', '    t = tabellenVerdecken(t, merke);\n', ''],
  [R, 'zweibuchstabige Namen vergessen', 'src/ai/maske.js', 'if (reKurz) t =', 'if (false) t ='],
  [R, 'Straße mit Straßenwort vorn lesbar', 'src/ai/maske.js', '((?:Straße|Strasse|STRASSE|Platz|Allee|Weg|Ufer|Ring)[ ](?:des|', '((?:Xstraße)[ ](?:des|'],
  [R, 'lange Strich-Kette geht an den Kern', 'src/ai/maske.js', 't = kettenVerdecken(t, merke);', ''],
  [R, 'Belegwörter gelten als Person', 'src/ai/namensmuster.js', '&& !w.every(istBelegwort);', '&& !w.every(istFachwort);'],
  [R, 'Wortfolgen nicht zusammengefasst', 'src/ai/namensmuster.js', 'if (l && z.start < l.end)', 'if (false)'],
  [R, 'Belegnummern verdeckt', 'src/ai/maske.js', 'belegZahlen(t.replace(BELEGNR, freigeben), freigeben)', 'belegZahlen(t, freigeben)'],
  [R, 'Tabelle endet an der Leerzeile', 'src/ai/maske.js', 'k < j + 3 && !zeilen[k].trim()', 'k < j && !zeilen[k].trim()'],
  [R, 'Vorauswahl vergleicht zu genau', 'src/ai/maske.js', "replace(/[mwi1|ßeco0]/g, (z) => GROB[z])", 'replace(/ß/g, (z) => GROB[z])'],
  [R, 'Vorauswahl nimmt nichts heraus', 'src/ai/maske.js', 'return w.some(da);', 'return true;'],
  [R, 'dvh ohne vh davor', 'assets/sbkim-blp.css', 'max-height: min(80vh, calc(100vh - 72px - var(--sicher-oben) - var(--sicher-unten))) !important; ', ''],
  [R, 'Name über der Anschrift lesbar', 'src/ai/maske.js', 't = namenAmAnschriftfeld(t,', 't = ((x) => x)(t,'],
  [R, 'Laden über der Anschrift verdeckt', 'src/ai/maske.js', '.every((w) => istStopp(w) || istBelegwort(w))) return n;', '.every((w) => !w)) return n;'],
  [R, 'Ziffern in anderer Schrift', 'src/ai/maske.js', '=> suchform(ebnen(t))', '=> ebnen(t)'],
  [R, 'Telefon mit Punkt lesbar', 'src/ai/maske.js', '    t = kontaktFinden(t, merke);\n', ''],
  [R, 'Firmenname nimmt die Zeile davor mit', 'src/ai/namensmuster.js', '|&|\\\\+)(?:[ \\\\t]+(?:', '|&|\\\\+)(?:\\\\s+(?:'],
  [R, 'Telefon mit Vorwahl in Klammern lesbar', 'src/ai/maske.js', '(\\(0\\d{1,5}\\)', '(\\(x\\d{1,5}\\)'],
  [R, 'Telefon mit Ländervorwahl lesbar', 'src/ai/maske.js', '((?:\\+[1-9]\\d{0,2}|00', '((?:x[1-9]\\d{0,2}|00'],
  [R, 'abgekürzter Vorname lesbar', 'src/ai/namensmuster.js', 'for (const k of src.matchAll(KURZ_RE)) {', 'for (const k of []) {'],
  [M, 'fremdsprachiger Text ohne Rückfrage', 'src/ai/mistral.js', '  await fremdFreigabe(v);   // fremdsprachiger Text: nur nach ausdrücklichem Ja, sonst wirft es hier\n', ''],
  [M, 'ein Nein gilt als Ja', 'src/ai/kiTor.js', 'if (!ja) throw new KiSperre(FREMD_SATZ);', ''],
  [R, 'andere Schrift nicht als fremd erkannt', 'src/ai/fremdsprache.js', 'if (andere >= 2 && andere > buchstaben.length / 10) return true;', ''],
  [R, 'deutsche Texte gelten als fremd', 'src/ai/fremdsprache.js', 'fremd >= 2 && fremd > deutsch', 'fremd >= 0'],
  [M, 'Fehlermeldung trägt den Text', 'src/ai/kiTor.js', "throw e instanceof KiSperre ? e : new KiSperre('Der Text ließ sich nicht sicher verdecken.');", 'throw e;'],
  [R, 'Rest einer Wortfolge fällt weg', 'src/ai/namensmuster.js', 'if (k.grund !== MUSTER_GRUND.ZWEI_WOERTER) continue;', 'continue;'],
  [R, 'Fenster mit unpassendem letzten Wort verworfen', 'src/ai/namensmuster.js', 'else if (mitte !== undefined && name(vor, mitte))', 'else if (false)'],
  [R, 'lange Folgen nicht geteilt', 'src/ai/namensmuster.js', 'folgen.flatMap((x) => stuecke(src, x))', 'folgen'],
  [R, 'Suchausdruck aus sehr langem Wert', 'src/ai/maske.js', 'const LANG = 400;', 'const LANG = 4e6;'],
  [R, 'Straßen ohne PLZ in weiteren Formen', 'src/ai/maske.js', 't = strassenVorab(t, merke);', ''],
  [R, 'Randzelle verschiebt die Spalten', 'src/ai/maske.js', 'const einzugVon = (z) => (/^[ ]*/', 'const einzugVon = (z) => (/^\\s*/'],
  [R, 'Vorauswahl übergeht Nummern', 'src/ai/maske.js', 'if (!w.length || TAG.test(wert.trim())) return true;', 'if (!w.some((x) => /\\p{L}{3}/u.test(x)) || TAG.test(wert.trim())) return true;'],
  [R, 'Erkanntes gilt nur an seiner Stelle (Bon gesperrt)', 'src/ai/maske.js', 'imText(t, reg.entries).filter((e) => e.wert.length <= LANG && gegenkontrolle(e.wert))', '[]'],
  [R, 'Name oben gilt unten auf dem Bon nicht', 'src/ai/maske.js', 'for (const n of oben) t =', 'for (const n of []) t ='],
  [R, 'Zeitraum gilt als Telefonnummer', 'src/ai/ner.js', 'if (roh[i].typ === NER_TYP.TELEFON && frei.some(', 'if (false && frei.some('],
  [R, 'Belegzahlen nicht freigegeben', 'src/ai/maske.js', 't = belegZahlen(t.replace(BELEGNR, freigeben), freigeben);', 't = t.replace(BELEGNR, freigeben);'],
  [R, 'Geburtsdatum und Handynummer gelten als Belegzahl', 'src/ai/ner.js', 'return GEBURT.test(davor) || MOBIL.test(z) || ', 'return '],
  [R, 'Festnetz hinter „Rechnung“ lesbar', 'src/ai/ner.js', '(/^0[1-9]\\d{7,10}$/.test(zahl) && ', '(false && '],
  [R, 'Versichertennummer oder Steuer-ID hinter „Rechnung“ lesbar', 'src/ai/ner.js', '/^[A-Z]\\d{9}$/i.test(zahl) || (/^[1-9]\\d{10}$/.test(zahl) && steuerId(zahl))', 'false'],
  [R, 'Kundennummer mit anderer Vorwahl lesbar', 'src/ai/maske.js', "for (const v of ['0', '+49', '0049', ''])", 'for (const v of [])'],
  [R, 'Zeitraum mit zweistelligem Jahr sperrt', 'src/ai/ner.js', '|(?:0?[1-9]|1[0-2])/[1-3]\\\\d(?!\\\\d))', ')'],
  [R, 'gespeicherte Nummer hinter Lieferschein lesbar', 'src/ai/maske.js', 'if (bekannteNummern.some(', 'if (false && bekannteNummern.some('],
  [W, 'Bauauftrag ohne Maske', 'apps/blp-bruecke.js', 'bauauftrag = bauauftragMitMaske(BA);', 'bauauftrag = BA;'],
  [W, 'Bauauftrag: ohne geladene Maske entsteht trotzdem einer', 'apps/blp-bruecke.js', 'if (typeof maske !== "function") return stopp(', 'if (typeof maske !== "function") return vorher.apply(this, arguments); if (false) return stopp('],
  [W, 'Bauauftrag: Datenschutz „Aus“ schaltet das Verdecken ab', 'src/ai/appMaske.js', 'if (_stand?.aus && !immer)', 'if (_stand?.aus)'],
  [W, 'Angebotsplaner: „Aus“ gilt nicht mehr', 'src/ai/appMaske.js', 'if (_stand?.aus && !immer)', 'if (false)'],
  [W, 'Bauauftrag: Satz fehlt, warum keiner entsteht', 'apps/blp-bruecke.js', 'm.textContent = "Es ist kein Bauauftrag entstanden. " + satzJetzt;', 'm.title = "";'],
  [W, 'Bauauftrag: Platzhalter der App gehen durch die Maske', 'apps/blp-bruecke.js', 'return "‹" + kurz(i) + "›"; })', 'return x; })'],
  [W, 'Bauauftrag: Stammdaten beim Öffnen nicht geladen', 'src/ui/views/apps.js', "key === 'calculate' || key === 'needs'", "key === 'calculate'"],
  [W, 'Pseudonymisieren: Datenschutz „Aus“ schaltet es ab', 'src/ui/schluesselabgleich.js', '{ immer: true }', '{}'],
  [W, 'Pseudonymisieren: fremde Sprache ohne Hinweis', 'src/ui/schluesselabgleich.js', 'istFremdsprachig(klartext) ?', 'false ?'],
  [R, 'Liste: Namen unter der Personenspalte lesbar', 'src/ai/anker.js', '...listeMitTrenner(text)', '...[]'],
  [R, 'Liste: „Nie verdecken“ gilt dort nicht', 'src/ai/anker.js', ".filter((x) => !nie.has(x.toLocaleLowerCase('de')))", ''],
  [R, 'Liste: fehlt im Vorrat', 'sw.js', "  './src/vendor/maskenliste/maske.mjs',\n", ''],
  [R, 'Liste: ein Byte in der gepinnten Datei', 'src/vendor/maskenliste/maske.mjs', 'export function listeMitTrenner(', 'export  function listeMitTrenner('],
  [R, 'ein Byte im Maskenkern', 'src/vendor/maskenkern/ki-kern/maske.mjs', '// Maske (Plan', '// Maske  (Plan'],
  [R, 'Manifest: Systemschrift startet die App neu', 'android/app/src/main/AndroidManifest.xml', '|fontScale', ''],
  [E, 'neue Breite zeichnet alles neu', 'src/ui/shell.js', 'if (!leisteGewuenscht()) leisteStellen(); };', 'if (!leisteGewuenscht()) paint(); };'],
  [E, 'Klapp-Knopf zeichnet alles neu', 'src/ui/shell.js', '/* ignore */ } leisteStellen(); }', '/* ignore */ } paint(); }'],
  [E, 'Mikrofon nimmt dem Feld den Fokus', 'src/ui/mikro.js', 'if (fokus) { feld.focus(', 'if (false) { feld.focus('],
  [D, 'Diktat: Stopp vor dem Öffnen lässt das Mikrofon an', 'src/ui/spracherkennung.js', 'aufnahme: (o) => aufnehmenSicher(o, anzeige), ', ''],
  [D, 'Testfeld: „Fertig“ vor dem Öffnen verschluckt', 'src/ui/spracherkennung.js', 'aufn = aufnehmenSicher({ maxSek', 'aufn = aufnehmen({ maxSek'],
  [D, 'spät geöffnetes Mikrofon wird nicht geschlossen', 'src/ui/spracherkennung.js', 'if (zu) { strom.getTracks().forEach((s) => s.stop());', 'if (zu) {'],
  [D, 'Stopp in der Erlaubnis-Abfrage verschluckt', 'src/ui/mikro.js', '    if (start && start.aus) return;   //', '    //'],
  [D, 'Cloud-Aufnahme: erstes Mikrofon bleibt an', 'src/ui/mikro.js', '{ ctl.done.catch(() => {}); ctl.stop(); return; }', 'return;'],
  [H, 'Stapel: eigene Frist kürzer als die von „Genau“', 'src/ui/stapelLesen.js', 'const r = await w.recognize(c, {}, { blocks: true, text: false });', "const r = await Promise.race([w.recognize(c, {}, { blocks: true, text: false }), new Promise((_, n) => setTimeout(() => n(new Error('Frist')), 90000))]);"],
  [H, 'Scanner: eigene Frist kürzer als die von „Genau“', 'assets/wfpdf/scanner.js', 'const r = await w.recognize(c, {}, { blocks: true, text: false });', "const r = await Promise.race([w.recognize(c, {}, { blocks: true, text: false }), new Promise((_, n) => setTimeout(() => n(new Error('Frist')), 90000))]);"],
  [H, 'jede Seite wartet die volle Frist', 'assets/lesekern-anschluss.js', "stand.ersatzGrund = m.ersatz; stand.ausgefallen = true;", 'stand.ersatzGrund = m.ersatz;'],
  [K, 'KI-Richter der Netz-Fenster behält den Schlüssel', 'sbkim/sbkim-init.js', 'ohneSchluessel("hybridMatch", 2);', ''],
  [K, 'Zeile des KI-Richters sichtbar', 'assets/sbkim-blp.css', '#sbkim-rdv-panel div:has(> button ~ select + input[type="password"])', '#sbkim-x'],
  [K, 'KI-Richter in den eingebetteten Apps behält den Schlüssel', 'apps/blp-bruecke.js', 'match = richterAus(m);', 'match = m;'],
  [K, 'eingebettete Apps: Frage an die Treffer sendet weiter', 'apps/blp-bruecke.js', '["queryLocalJudged", 2], ', ''],
  [K, 'eingebettete Apps: Zeile des KI-Richters sichtbar', 'apps/blp-thema.css', '#sbkim-rdv-panel div:has(> button ~ select + input[type="password"])', '#sbkim-x'],
  [M, 'Platzhalter-Rest bleibt in der Begründung', 'src/ai/berater.js', ' && !mitPlatzhalterRest(text)', ''],
  [A, 'Hell/Dunkel-Knopf im Angebotsplaner leer', 'src/ui/strich.js', "'☀': 'blp-sonne', '🌙': 'blp-mond', ", ''],
  [A, 'versteckter Knopf wird leer angezeigt', 'assets/app.css', '.btn[hidden] { display: none !important; }', ''],
  [R, 'zweite Person hinter dem Schrägstrich lesbar', 'src/ai/maske.js', 'for (let k = 0; gross && k < 5; k++) {', 'for (let k = 9; gross && k < 5; k++) {'],
  [R, '„PENNY QUARNBEK“ gilt als Markt', 'src/ai/maske.js', '&& !vornameWieMarke(m[2], worte, bekanntesWort)', ''],
  [R, 'zwei Namen nebeneinander in Großbuchstaben lesbar', 'src/ai/maske.js', 't = t.replace(ZWEI_GROSSE,', 't = t.replace(/(?!)/,'],
  [R, 'Name im Dateinamen mitten im Text lesbar', 'src/ai/maske.js', 't = t.replace(DATEI_IM_TEXT,', 't = t.replace(/(?!)/,'],
  [R, 'Straße im Dateinamen lesbar', 'src/ai/maske.js', "name.replace(DATEI_STRASSE,", "name.replace(/(?!)/,"],
  [R, 'Geburtsdatum des Kindes lesbar', 'src/ai/maske.js', 'Number(jahr) < belegJahr() - (wort ? 1 : 0) &&', 'false &&'],
  [R, 'neue Telefonregeln fehlen', 'src/ai/maske.js', 'of REGELN_NEU) {', 'of REGELN) {'],
  [R, 'Bestellmenge gilt als Postleitzahl', 'src/ai/maske.js', 'const st = mengenStellen(t, istNachname);', 'const st = [];'],
  [R, 'Netz verdeckt die Bestellmenge wieder', 'src/ai/maske.js', 'const mengen = mengenStellen(t, m.istNachname);', 'const mengen = [];'],
  [R, 'Belegdatum hinter „Datum:“ verdeckt', 'src/ai/maske.js', '(tage.has(wort) &&', '(false &&'],
  [R, 'Kurzname „Ing“ gilt als Titel', 'src/ai/maske.js', " : /^ing$/i.test(x)) && (", ' : false) && ('],
  [R, 'Farbname hinter einer Zahl lesbar', 'src/ai/maske.js', 'if (GEGENSTAND.test(m[3]) && !istNachname(m[3]) && !(', 'if (istWarenwort(m[3]) && !('],
  [R, 'Bestellmenge gibt den Namen dahinter frei', 'src/ai/maske.js', '!(m[4] && !istNieName(m[4].trim()) && !GEGENSTAND.test(m[4].trim())) &&', ''],
  [R, 'Bank ING gilt als Name', 'src/ai/maske.js', "x === 'ING' ? EIN_TEIL.test(m[1] ?? '') : ", ''],
  [R, 'nächstes Feld in derselben Zeile verschluckt', 'src/ai/maske.js', 'if (!m || !(m.index > 0 && m.index < w.length)) return w;', 'return w;'],
  [R, 'Warenspalten in Großbuchstaben verdeckt', 'src/ai/maske.js', '(personenNah(', '(!!String('],
  [R, 'Posten hinter dem Kunden verdeckt', 'src/ai/maske.js', 'if (/[;|]/.test(s[0]) && !/', 'if (false && !/'],
  [R, 'Netz mit der Fassung 0.1.32 fehlt', 'src/ai/maske.js', NETZ_AN, 'neu'],
  [R, 'eingefrorene Fassung im Netz verändert', 'src/netz/maske.js', 'export const glaetten =', 'export  const glaetten ='],
  [V, 'Zufallsvergleich gegen 0.1.32: Nachnamen, die auch ein Feld sind (ohne Netz)', 'src/ai/maske.js', ["return /[ ]{2,}$|[\\t\\n]$/.test(vor) || /[ ]/.test(rest) ||", NETZ_AN], ['return true ||', 'neu']],
  [R, 'Geburtstag gilt hinter „Datum:“ als Belegdatum', 'src/ai/maske.js', 'filter((m) => Math.abs(Number(m[1]) - j) <= 1)', 'filter(() => true)'],
  [R, '„Geburts Datum: …“ lesbar', 'src/ai/maske.js', "['GEBURTSDATUM', new RegExp(`${L}geb(?:urts?|oren)(?:[ ]am)?[", "['GEBURTSDATUM', new RegExp(`${L}gebx(?:urts?|oren)(?:[ ]am)?["],
  [R, 'Geburtstag hinter mehreren Kindern lesbar', 'src/ai/maske.js', '(?:[\\/&+,;]|und)[ ]{0,2}){0,5})⟦m', '(?:[\\/&+,;]|und)[ ]{0,2}){0,0})⟦m'],
  [R, 'Nachname wie eine Ware lesbar', 'src/ai/maske.js', 'if (GEGENSTAND.test(m[3]) && !istNachname(m[3]) &&', 'if (GEGENSTAND.test(m[3]) &&'],
  [R, 'Zwei Lebensmittel hinter „/“ verdeckt', 'src/ai/maske.js', '(worte.length > 1 && worte.every((w) => LEBENSMITTEL.test(w)))', 'false'],
  [R, 'Ein Lebensmittelwort reicht für einen Posten', 'src/ai/maske.js', '(worte.length > 1 && worte.every((w) => LEBENSMITTEL.test(w)))', 'worte.some((w) => LEBENSMITTEL.test(w))'],
  [R, 'Warenspalten neben „Mieter“ verdeckt', 'src/ai/maske.js', "!istPosten(x.split(' ')) && !istPosten(y.split(' ')) && ", ''],
  [R, 'Leerzeichen und Tabulator im Wechsel bremsen', 'src/ai/maske.js', 'return n <= 50 ? m :', 'return n <= 1e9 ? m :'],
  [R, 'Tabelle verrutscht hinter vielen leeren Spalten', 'src/ai/maske.js', "replace(/\\t{150}/g, '$& ')", "replace(/(?!)/g, '')"],
  [R, 'Uhr geht nach: Geburtsjahr gilt als Belegjahr', 'src/ai/maske.js', 'Math.max(FASSUNG_JAHR, new Date().getFullYear() || 0)', 'new Date().getFullYear()'],
  [R, 'Jahreswechsel: Beleg aus dem Dezember verdeckt', 'src/ai/maske.js', 'Math.abs(Number(m[1]) - j) <= 1', 'Number(m[1]) >= j && Number(m[1]) <= j + 1'],
  [R, 'Artikelliste unter „Name“ verdeckt', 'src/ai/maske.js', '&& !POSTEN_NAH.test(x)', ''],
  [R, 'Posten hinter „/“ verdeckt', 'src/ai/maske.js', 'if (istPosten(wo)) break;', ''],
  [V, 'Zufallsvergleich gegen 0.1.32: Farbnamen (ohne Netz)', 'src/ai/maske.js', ['if (GEGENSTAND.test(m[3]) && !istNachname(m[3]) && !(m[4] && !istNieName(m[4].trim()) && !GEGENSTAND.test(m[4].trim())) &&', NETZ_AN], ['if (istWarenwort(m[3]) &&', 'neu']],
  [V, 'Zufallsvergleich: Rückweg setzt einen falschen Namen ein', 'src/ai/pseudonym.js', 'eintraege.sort((a, b) => b.token.length - a.token.length);', "eintraege.sort((a, b) => b.token.length - a.token.length); eintraege.forEach((e, i) => { if (i && i < 3) e.wert = eintraege[0].wert; });"],
  [L, 'Leiste schwebt schon vor der Anmeldung (Marke fehlt)', 'index.html', ' data-vor-anmeldung>', '>'],
  [L, 'Mycel-Knopf schwebt weiter über dem Deckblatt', 'assets/sbkim-blp.css', ':is(#sbkim-widget#sbkim-widget, #sbkim-rdv-btn#sbkim-rdv-btn) { position: static', ':is(#sbkim-widget#sbkim-widget) { position: static'],
  [L, 'Leiste schwebt nach dem Entsperren nicht mehr', 'src/ui/shell.js', "document.documentElement.removeAttribute('data-vor-anmeldung');", ''],
  [L, 'Seite beginnt nach dem Entsperren mitten im Bild', 'src/main.js', "onLock: () => location.reload() });\n  window.scrollTo(0, 0);", 'onLock: () => location.reload() });'],
  [T, 'Lesekern: vorhandener Vorrat mit gleichem Inhalt wird nicht übernommen', 'sw.js', 'lesekernUmziehen(keys).catch(() => {}).then(() => keys)', 'keys'],
  [T, 'Lesekern: Vorrat mit anderem Inhalt wird übernommen', 'sw.js', 'LESEKERN_VORHER.filter((k) => keys.includes(k))', 'keys.filter((k) => /lesekern/.test(k) && k !== LESEKERN_VORRAT)'],
  [N, 'Android: neuer Worker wird angemeldet', 'native/blp-native.js', 'try { sw.register = function', 'try { sw.registrieren = function'],
  [N, 'Android: alter Worker bleibt', 'native/blp-native.js', "return r.unregister().catch(function () { return false; });", 'return false;'],
  [N, 'Android: Seite kommt noch aus dem alten Vorrat', 'native/blp-native.js', 'if (!sw.controller) return;', 'return;'],
  [N, 'Android: lädt in einer Schleife neu, wenn das Abmelden scheitert', 'native/blp-native.js', 'if (n >= 1) return;', 'if (n >= 99) return;'],
  [N, 'Android: Vorrat der Modelle und Geteiltes gelöscht', 'native/blp-native.js', "return n.indexOf('blpr-shell-') === 0;", 'return true;'],
  [P, 'senkrechte Schrift wieder waagerecht gerechnet', 'assets/pruefer-anhang.js', 'var rx = breit ? t[0] / breit : 1, ry = breit ? t[1] / breit : 0, hx = hoch ? t[2] / hoch : 0, hy = hoch ? t[3] / hoch : 1;', 'var rx = 1, ry = 0, hx = 0, hy = 1;'],
];
// NUR=<Suchausdruck>: nur passende Fälle (Probe, Name, Datei), GLEICHZEITIG=<Zahl>: Vorgabe 4. Ohne beides läuft der ganze Satz (CI).
const NUR = process.env.NUR ? new RegExp(process.env.NUR) : null, GLEICHZEITIG = Number(process.env.GLEICHZEITIG) || 4;
const [TEIL_NR, TEIL_VON] = (process.env.HAELFTE || "1/1").split('/').map(Number);   // HAELFTE=1/2: jeder zweite Fall (CI, zwei Jobs nebeneinander)
const DATEI = 2, FAELLE = ALLE.filter((f) => !NUR || NUR.test(f.slice(0, 3).join(' '))).filter((f, i) => i % TEIL_VON === TEIL_NR - 1).filter((f) => !nurInDerApp(WURZEL, f[DATEI]) || auslassen(f[1]));
// NUR_ANKER=1: nur nachsehen, ob jede Stelle noch genau einmal dasteht (Sekunden, läuft in der CI ganz vorn)
if (process.env.NUR_ANKER) {
  const tot = FAELLE.filter(([, , datei, alt]) => { const t = readFileSync(join(WURZEL, datei), 'utf8'); return [alt].flat().some((a) => t.split(a).length !== 2); });
  for (const f of tot) console.log(`  ✗ Stelle nicht genau einmal gefunden: ${f[1]} (${f[2]})`);
  console.log(`${FAELLE.length} Fälle · ${tot.length} veraltet`); process.exit(tot.length ? 1 : 0);
}
async function fall(f) {
  const r = await einFall(f); if (r[0] || !/^src\/ai\//.test(f[2]) || ![R, M].includes(f[0]) || r[1].startsWith('  ?')) return r;
  const o = await einFall(f, true); return o[0] ? [true, o[1] + ' – mit Netz unsichtbar, das Netz fängt ihn auf'] : [false, r[1] + '\n  ohne Netz: ' + o[1]];
}
async function einFall([probe, name, datei, alt, neu, anzahl = '6000'], ohneNetz = false) {
  const stellen = [alt].flat(), dafuer = [neu].flat();   // anzahl: Texte im Zufallsvergleich; der langsame Fall braucht nur die langen
  const ziel = mkdtempSync(join(tmpdir(), 'blp-gp-ue-'));
  try {
    cpSync(WURZEL, ziel, { recursive: true, filter: (q) => { const r = q.slice(WURZEL.length + 1); return !AUSLASSEN.has(r) && !AUSLASSEN.has(r.split('/')[0]) && !r.startsWith('assets/discovery/'); } });
    const pfad = join(ziel, datei), text = readFileSync(pfad, 'utf8');
    if (stellen.some((a) => text.split(a).length !== 2)) return [false, `  ? „${name}“: Stelle nicht genau einmal gefunden — Gegenprobe veraltet`];
    writeFileSync(pfad, stellen.reduce((t, a, i) => t.replace(a, () => dafuer[i]), text));
    if (ohneNetz) netzAus(ziel);
    const skript = probe === V ? join(WURZEL, 'tests/vergleich_maske.mjs') : probe === R ? join(ziel, 'tests/run.mjs') : join(WURZEL, `tests/${probe}.mjs`);
    const r = await new Promise((ok) => { let aus = ''; const k = spawn(process.execPath, probe === V ? [skript, anzahl, '2'] : [skript], { env: { ...process.env, BLP_WURZEL: ziel } }); const u = setTimeout(() => k.kill('SIGKILL'), probe === V ? 420000 : 180000);
      k.stdout.on('data', (d) => { aus += d; }); k.stderr.on('data', (d) => { aus += d; }); k.on('close', (status) => { clearTimeout(u); ok({ status, aus: aus.replaceAll(ziel, '') }); }); });
    // run.mjs läuft hier ohne die ausgelassenen Ordner: gezählt werden nur rote Zeilen, die es ohne den Fehler nicht gibt
    const rote = r.aus.split('\n').filter((z) => /✗/.test(z) && !((probe === R || ohneNetz) && (ohneNetz ? GRUND_OHNE[probe] : GRUND).has(z.trim())));
    return rote.length && r.status === 1 ? [true, `  ✓ gefangen (${probe}): ${name} (${rote.length} ROT)`] : [false, `  ✗ NICHT gefangen (${probe}): ${name} (Status ${r.status})\n${r.aus.slice(-600)}`];
  } finally { rmSync(ziel, { recursive: true, force: true }); }
}
function netzAus(ziel) { const p = join(ziel, NETZ), q = readFileSync(p, 'utf8'); if (q.split(NETZ_GANZ).length !== 2) throw new Error('Netz nicht gefunden – Gegenprobe veraltet'); writeFileSync(p, q.replace(NETZ_GANZ, 'neu')); }
// Grundstand derselben Teilkopie (fehlende Ordner machen in run.mjs Zeilen rot, die nichts mit den Fällen zu tun haben), einmal mit und einmal ohne Netz
async function grundstand(probe, ohneNetz) {
  const ziel = mkdtempSync(join(tmpdir(), 'blp-gp-ue-'));
  cpSync(WURZEL, ziel, { recursive: true, filter: (q) => { const r = q.slice(WURZEL.length + 1); return !AUSLASSEN.has(r) && !AUSLASSEN.has(r.split('/')[0]) && !r.startsWith('assets/discovery/'); } });
  if (ohneNetz) netzAus(ziel);
  const aus = await new Promise((ok) => { let a = ''; const k = spawn(process.execPath, [probe === R ? join(ziel, 'tests/run.mjs') : join(WURZEL, `tests/${probe}.mjs`)], { env: { ...process.env, BLP_WURZEL: ziel } }); k.stdout.on('data', (d) => { a += d; }); k.stderr.on('data', (d) => { a += d; }); k.on('close', () => ok(a)); });
  rmSync(ziel, { recursive: true, force: true }); return new Set(aus.replaceAll(ziel, '').split('\n').filter((z) => /✗/.test(z)).map((z) => z.trim()));
}
const [GRUND, ohneR, ohneM] = await Promise.all([grundstand(R), grundstand(R, true), grundstand(M, true)]), GRUND_OHNE = { [R]: ohneR, [M]: ohneM };
let gefangen = 0; const offen = FAELLE.slice();
await Promise.all(Array.from({ length: GLEICHZEITIG }, async () => { for (let f; (f = offen.shift());) { const [gut, satz] = await fall(f); if (gut) gefangen++; console.log(satz); } }));
console.log(`\n— ${gefangen}/${FAELLE.length} gefangen —`);
if (NUR || TEIL_VON > 1) console.log(`(Auswahl: ${FAELLE.length} von ${ALLE.length} Fällen)`);
process.exit(FAELLE.length && gefangen === FAELLE.length ? 0 : 1);
