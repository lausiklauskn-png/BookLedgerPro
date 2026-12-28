// tests/vergleich_betrag.mjs — liest zufällige, ERFUNDENE Belege mit dem Leser von 0.1.36 und mit dem heutigen (28.12.2026, nach der unabhängigen Prüfung).
//   node tests/vergleich_betrag.mjs [Anzahl] [Startzahl]     Rückgabe 0 grün · 1 ROT · BLP_WURZEL=<Kopie> für die Gegenprobe · ZEIGE=5 zeigt Beispiele
// Regel 1: Was 0.1.36 richtig las, darf nie zu einem ANDEREN Betrag werden, der als sicher gilt.   Regel 2: Kein sicherer Betrag ist falsch.
// Regel 3: Ein sauber geschriebener Beleg, den 0.1.36 richtig las, wird nicht unnötig unsicher (höchstens 2 von 100).
// Regel 4: Las 0.1.36 richtig, bleibt das Feld nie stumm leer. Dabei auch: Menge + Einheit + Betrag, wiederholte Beträge, Summenzeile mit Einheit (Nachprüfung 28.12.2026).
// Alte Fassung: tests/betrag-0.1.36/ (byte-gleich aus eac9db0, nie ändern; domain/auszugText.js und vendor/ reichen nur weiter).
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const HIER = dirname(fileURLToPath(import.meta.url)), WURZEL = resolve(process.env.BLP_WURZEL || join(HIER, '..')), ANZAHL = Number(process.argv[2]) || 20000, ZEIGE = Number(process.env.ZEIGE) || 3;
const aus = async (w) => { const von = (d) => import(pathToFileURL(join(w, d)).href); return { ...(await von('ai/extract.js')), ...(await von('domain/belegPositionen.js')), ...(await von('domain/money.js')), ...(await von('domain/bankCsv.js')) }; };
const alt = await aus(join(HIER, 'betrag-0.1.36')), neu = await aus(join(WURZEL, 'src'));
let saat = Number(process.argv[3]) || 1;
const z = () => { saat = (saat + 0x6d2b79f5) | 0; let t = Math.imul(saat ^ (saat >>> 15), 1 | saat); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const ganz = (a, b) => a + Math.floor(z() * (b - a + 1)), eins = (l) => l[ganz(0, l.length - 1)], mal = (p) => z() < p;
const punkte = (c) => String(Math.floor(c / 100)).replace(/\B(?=(\d{3})+$)/g, '.') + ',' + String(c % 100).padStart(2, '0'), glatt = (c) => `${Math.floor(c / 100)},${String(c % 100).padStart(2, '0')}`;
const VERLESEN = [(s) => s.replace('.', ' '), (s) => s.replace('.', '\u00a0'), (s) => s.replace('.', ','), (s) => s.replace(',', '.'), (s) => s.replace('.', '. '), (s) => s.replace(',', ' ,'), (s) => s.replace('.', '..'), (s) => s.replace('.', '·'), (s) => s.replace(/0/, 'O'), (s) => s.replace(/[.,]/g, ''), (s) => s.replace(/(\d)(\d)/, '$1 $2')];
const WARE = ['Laptop', 'Lampe LED', 'Büromaterial', 'Reinigung', 'Kabel', 'Regal weiß', 'Maler Flur', 'Versand', 'Schrauben M8', 'Toner'], SUMME = ['Gesamtbetrag', 'Rechnungsbetrag', 'Summe EUR', 'Zu zahlen', 'Gesamt', 'Endbetrag', 'Total', 'Bruttobetrag'];
const zahlen = () => eins(['2.350', '45.321', '1.250', '12.345', '200.123.456', '4711', '20.12', '9.876']);
const STOER = [() => `Gesamtverbrauch kWh ${zahlen()}`, () => `Gesamtverbrauch ${zahlen()} kWh`, () => `Zählerstand gesamt ${zahlen()}`, () => `Gesamtgewicht ${ganz(1, 90)},${ganz(10, 99)} kg`, () => `Gesamtgewicht ${ganz(1, 30)}.${ganz(10, 99)} kg`, () => `Kd-Nr. ${zahlen()}`, () => `Vertragskonto ${zahlen()}`,
  () => `Rechnungsbetrag zahlbar bis ${tag()}`, () => `Zu zahlen bis ${tag()} ohne Abzug`, () => `Datum ${tag()}2026`, () => `Uhrzeit ${ganz(8, 19)}.${ganz(10, 59)}`, () => `Total ${ganz(1, 9)} Artikel`, () => `Gesamtpunkte ${zahlen()}`, () => `Rechnungsnummer 2026-${ganz(1000, 9999)}`, () => `Zeitraum 01.12.-31.12.2026`, () => 'MwSt-Satz 19,00 %', () => 'Tel. 04321 98.76.54', () => `Seite 1 von ${ganz(1, 9)}`, () => 'Danke für Ihren Einkauf', () => `${ganz(1, 9)},5 Std Arbeit`, () => `Füllmenge ${ganz(100, 900)} g`, () => `19,00 %`, () => `Am ${tag()}2026 um ${ganz(8, 19)}:${ganz(10, 59)} Uhr`, () => `Lieferschein ${ganz(100, 999)} vom ${tag()}26`, () => `Postfach ${ganz(10, 99)} ${ganz(10, 99)} ${ganz(10, 99)}`, () => `Rabattstufe ${ganz(1, 9)}`,
  () => `Gesamtverbrauch kWh ${ganz(1, 3)}.${ganz(100, 999)},${ganz(10, 99)}`, () => `Verbrauch 2026 kWh ${ganz(100, 999)},${ganz(10, 99)}`, () => `Gesamtgewicht kg ${ganz(1, 90)},${ganz(10, 99)}`, () => `Menge Stück ${ganz(1, 90)},00`, () => `Preis je kg ${ganz(1, 9)},${ganz(10, 99)}`];
const EINHEIT = ['Stk', 'Stk.', 'Stück', 'km', 'kg', 'qm', 'm²', 'Liter', 'ltr', 'cbm', 'kWh'], mitEinheit = (n) => ` ${mal(0.2) ? punkte(ganz(100000, 900000)).slice(0, -3) : n} ${eins(EINHEIT)}`;
const tag = () => `${String(ganz(1, 28)).padStart(2, '0')}.${String(ganz(1, 12)).padStart(2, '0')}.`;
const VOR = [() => ` bis ${tag()}`, () => ` bis ${ganz(1, 28)}.`, () => ` fällig ${ganz(10, 28)}/12/26`, () => ` (${ganz(2, 9)} Artikel)`, () => ` ${ganz(2, 9)}`, () => ':', () => ' am 24.12.2026'], NACH = [() => ` Kd-Nr. ${zahlen()}`, () => ` Vertragskonto ${zahlen()}`, () => ` bis ${tag()}`, () => ' inkl. 19 % MwSt', () => ' *'];
const zaehl = { belege: 0, altRichtig: 0, neuRichtig: 0, regel1: 0, regel2: 0, regel4: 0, sauber: 0, unnoetig: 0, positionen: 0, posFalsch: 0, eingaben: 0, eingabeFalsch: 0 }, gezeigt = {};
const rot = (art, text, info) => { zaehl[art]++; if ((gezeigt[art] = (gezeigt[art] || 0) + 1) <= ZEIGE) console.log(`✗ ${art}: ${info}\n${text.replace(/^/gm, '    ')}`); };
for (let n = 0; n < ANZAHL; n++) {
  const verlesen = mal(0.3) ? eins(VERLESEN) : null, ohneTausender = mal(0.3), schreib = (c) => { const s = ohneTausender ? glatt(c) : punkte(c); return verlesen ? verlesen(s) : s; };
  const posten = Array.from({ length: ganz(1, 5) }, () => { const menge = mal(0.3) ? ganz(2, 9) : 1, einzel = mal(0.25) ? ganz(100000, 400000) : ganz(95, 99999), minus = mal(0.08); return { ware: eins(WARE), menge, einzel, cent: menge * einzel * (minus ? -1 : 1), minus }; });
  if (mal(0.25)) { const p = eins(posten); for (let k = ganz(1, 3); k; k--) posten.push({ ...p, ware: eins(WARE) }); }   // derselbe Betrag mehrmals
  const einheiten = mal(0.4);
  if (posten.reduce((s, p) => s + p.cent, 0) <= 0) continue;
  const summe = posten.reduce((s, p) => s + p.cent, 0), waehrung = eins(['', ' €', ' EUR', ' Euro']), zeilen = ['Muster GmbH', 'Rechnung'];
  const mitStoer = mal(0.6), stoer = () => { if (mitStoer && mal(0.3)) zeilen.push(eins(STOER)()); };
  const pos = posten.map((p) => { stoer(); const b = Math.abs(p.cent), betrag = (p.minus ? eins(['-', '−']) : '') + schreib(b) + (p.minus && mal(0) ? '-' : ''); zeilen.push(`${mal(0.2) ? zeilen.length + ' ' : ''}${p.ware}${einheiten && mal(0.6) ? mitEinheit(p.menge) : p.menge > 1 ? ` ${p.menge} x ${schreib(p.einzel)}` : ''} ${betrag}${mal(0.3) ? ' €' : ''}`); return { ...p, zeile: zeilen.length }; });
  stoer();
  if (mal(0.25)) { const netto = Math.round(summe / 1.19); zeilen.push(`Nettobetrag ${schreib(netto)}${waehrung}`, `MwSt 19 % ${schreib(summe - netto)}${waehrung}`); }
  const vor = mitStoer && mal(0.35) ? eins(VOR)() : '', nach = mitStoer && mal(0.35) ? eins(NACH)() : '';
  // Schreibweisen der Summenzeile: Füllpunkte, Spalten, Währung davor, Klammern …
  const rahmen = eins([(b) => ` ${b}${waehrung}`, (b) => ` ${b}${waehrung}`, (b) => ` ........ ${b}${waehrung}`, (b) => `........${b}${waehrung}`, (b) => `:${b}${waehrung}`, (b) => ` EUR ${b}`, (b) => ` €${b}`, (b) => ` ${b}€`, (b) => ` *${b}*`, (b) => ` = ${b}`, (b) => `      ${b}`, (b) => ` | ${b} |`, (b) => ` (${b} EUR)`]);
  const einheitSumme = einheiten && !vor && mal(0.5) ? mitEinheit(ganz(1, 99)) : '';
  zeilen.push(`${eins(SUMME)}${vor}${einheitSumme}${rahmen(schreib(summe))}${nach}`);
  if (mal(0.2)) zeilen.push(`EC-Karte ${schreib(summe)}${waehrung}`);
  stoer();
  const text = zeilen.join('\n'), a = alt.extractFromText(text).betragBrutto, r = neu.extractFromText(text), sicher = r.betragBrutto != null && !r.betragHinweis;
  zaehl.belege++; if (a === summe) zaehl.altRichtig++; if (sicher && r.betragBrutto === summe) zaehl.neuRichtig++;
  if (sicher && r.betragBrutto !== summe) rot(a === summe ? 'regel1' : 'regel2', text, `soll ${punkte(summe)}, 0.1.36 las ${a == null ? 'nichts' : punkte(a)}, jetzt sicher ${punkte(r.betragBrutto)}`);
  if (a === summe && r.betragBrutto == null && !r.betragHinweis) rot('regel4', text, `soll ${punkte(summe)}, 0.1.36 las es, jetzt leer ohne Hinweis`);
  if (!verlesen && a === summe && !vor && !nach) { zaehl.sauber++; if (!sicher) { zaehl.unnoetig++; if (process.env.UNNOETIG && zaehl.unnoetig <= ZEIGE) console.log(`· unnötig unsicher: ${r.betragHinweis}\n${text.replace(/^/gm, '    ')}`); } }
  const pa = alt.belegPositionen(text).positionen, pn = neu.belegPositionen(text).positionen;
  for (const p of pos) { zaehl.positionen++; const x = pa.find((q) => q.zeile === p.zeile), y = pn.find((q) => q.zeile === p.zeile); if (y && !y.hinweis && y.betragCent !== p.cent) rot('posFalsch', process.env.GANZ ? text : zeilen[p.zeile - 1], `soll ${p.cent}, 0.1.36 las ${x && x.betragCent}, jetzt sicher ${y.betragCent}`); }
  // Eingabe von Hand und Bankdatei: gleiche Zahl in beiden Schreibweisen
  const c = ganz(1, 900000000), en = punkte(c).replace(/[.,]/g, (x) => (x === '.' ? ',' : '.')), faelle = [[neu.parseEuroToCents(punkte(c)), punkte(c)], [neu.parseEuroToCents(glatt(c)), glatt(c)], [neu.parseEuroToCents(en), en], [neu.betragLesen(punkte(c), ','), 'CSV , ' + punkte(c)], [neu.betragLesen(en, '.'), 'CSV . ' + en], [neu.betragLesen('-' + glatt(c), ','), 'CSV - ' + glatt(c), -c]];
  for (const [ist, wie, soll = c] of faelle) { zaehl.eingaben++; if (ist !== soll) rot('eingabeFalsch', wie, `soll ${soll}, ist ${ist}`); }
  for (const w of ['1.234.567', '1,234,567', '0.500', '12.5', `${ganz(1, 99)}.${ganz(100, 999)}.${ganz(100, 999)}`]) for (const d of [',', '.']) { const x = alt.betragLesen(w, d), y = neu.betragLesen(w, d); if (x !== y && !(y === null)) rot('eingabeFalsch', w, `CSV ${d}: 0.1.36 ${x}, jetzt ${y}`); }
}
const p = (a, b) => (100 * a / Math.max(1, b)).toFixed(1).replace('.', ',') + ' %';
console.log(`${zaehl.belege} Belege · 0.1.36 richtig ${p(zaehl.altRichtig, zaehl.belege)} · jetzt sicher und richtig ${p(zaehl.neuRichtig, zaehl.belege)} · Regel 1 verletzt ${zaehl.regel1} · Regel 2 verletzt ${zaehl.regel2} · Regel 4 verletzt ${zaehl.regel4} · sauber, aber unsicher ${p(zaehl.unnoetig, zaehl.sauber)}`);
console.log(`${zaehl.positionen} Positionen, falsch und ohne Hinweis ${zaehl.posFalsch} · ${zaehl.eingaben} Eingaben, falsch ${zaehl.eingabeFalsch}`);
const schlecht = zaehl.regel1 || zaehl.regel2 || zaehl.regel4 || zaehl.posFalsch || zaehl.eingabeFalsch || zaehl.unnoetig * 50 > zaehl.sauber;
console.log(schlecht ? '✗ ROT' : '✓ grün'); process.exit(schlecht ? 1 : 0);
