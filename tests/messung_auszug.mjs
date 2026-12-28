// tests/messung_auszug.mjs — misst den Leser für Kontoauszüge als Text an zufälligen, ERFUNDENEN Auszügen (28.12.2026).
//   node tests/messung_auszug.mjs [Anzahl] [Startzahl]      HART=1 schwere Fälle · BLP_WURZEL=<anderer Stand> zum Vergleichen
// HART=1: zwei bis drei Störungen zugleich, dazu eine ganz verlorene Umsatzzeile, eine falsch gelesene Ziffer, ein verlesener Übertrag, zweites Datum, Zahlen im Zweck.
// Fünf Aufbauten (S/H, Minus vorn, Minus hinten, Soll-/Haben-Spalten, Saldo-Spalte), 1 bis 12 Umsätze, teils zwei Blätter mit Übertrag, Kontostand auch im
// Minus. Störungen der Texterkennung: Punkt verloren oder als Leerzeichen, Zeichen am Kontostand oder an einem Umsatz verloren, Leerraum gequetscht, O statt 0.
// Gezählt wird je Umsatz „vollständig richtig“ (Datum, Betrag, Richtung, Gegenseite). Wichtiger: Wie oft steht etwas Falsches als sicher da?
// ⚠ Selbst ausgedachte Auszüge sind leichter als echte: Die Zahl ersetzt keinen fremden Prüfstapel und schaltet nichts frei (src/domain/vorschau.js).
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const WURZEL = resolve(process.env.BLP_WURZEL || join(dirname(fileURLToPath(import.meta.url)), '..'));
const { leseAuszugText } = await import(pathToFileURL(join(WURZEL, 'src/domain/auszugText.js')).href);
const ANZAHL = Number(process.argv[2]) || 2000; let saat = Number(process.argv[3]) || 1;
const HART = !!process.env.HART;
const z = () => { saat = (saat + 0x6d2b79f5) | 0; let t = Math.imul(saat ^ (saat >>> 15), 1 | saat); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, ganz = (a, b) => a + Math.floor(z() * (b - a + 1)), eins = (l) => l[ganz(0, l.length - 1)];
const AUS = ['Lastschrift', 'Überweisung', 'Dauerauftrag', 'Kartenzahlung girocard', 'SEPA-Lastschrift'], EIN = ['Gutschrift', 'Zahlungseingang', 'Lohn'];
const NAMEN = ['Stadtwerke Beispiel', 'Elektro Quandel GmbH', 'Muster AG', 'Bäckerei Kornfeld', 'Büro Schmalstieg', 'Telefon Beispiel AG', 'Verein Musterhausen', 'Gärtnerei Lindenau', 'Autohaus Probefahrt', 'Druckerei Farbklecks'];
const ZWECK = ['Rechnung 4711', 'Abschlag April', 'RE 2026-0123', 'Vertrag 778899', 'danke', 'Miete April', ''];
const geld = (c) => String(Math.floor(c / 100)).replace(/\B(?=(\d{3})+$)/g, '.') + ',' + String(c % 100).padStart(2, '0');
const summe = { umsaetze: 0, voll: 0, zahl: 0, falschSicher: 0, still: 0, auszuege: 0, staende: 0, gefragt: 0, gekennzeichnet: 0 }, je = {};
for (let n = 0; n < ANZAHL; n++) {
  const art = eins(['SH', 'vorn', 'hinten', 'spalten', 'saldo']), anzahl = ganz(1, 12), start = ganz(1000, 900000) * (z() < 0.25 ? -1 : 1), mitWort = z() < 0.75;
  let stand = start, tag = 1; const soll = [];
  for (let i = 0; i < anzahl; i++) {
    const ein = z() < 0.35, cent = z() < 0.35 ? ganz(100000, 400000) : ganz(150, 99999); tag = Math.min(30, tag + ganz(0, 3));
    soll.push({ datum: `2026-04-${String(tag).padStart(2, '0')}`, cent, ein, wort: mitWort ? eins(ein ? EIN : AUS) : '', gegen: eins(NAMEN), zweck: eins(ZWECK) });
  }
  const arten = ['punkt', 'standzeichen', 'standzeichen', 'umsatzzeichen', 'quetsch', 'null'], hart = [...arten, 'zeileweg', 'ziffer', 'uebertrag', 'zweidaten', 'zweckzahl'];
  const st = new Set(HART ? [eins(hart), eins(hart), eins(hart)].slice(0, ganz(2, 3)) : z() < 0.4 ? [] : [eins(arten)]), hat = (x) => st.has(x), stoer = st.has('zeileweg') ? 'zeileweg' : st.has('ziffer') ? 'ziffer' : HART ? 'gemischt' : [...st][0] || 'keine', welche = ganz(0, anzahl - 1);
  const zahl = (c) => { let s = geld(c); if (hat('punkt') && z() < 0.7) s = s.replace(/\./, eins(['', ' '])); if (hat('null') && z() < 0.3) s = s.replace('0', 'O'); return s; };
  const betrag = (c, ohne) => { const a = zahl(Math.abs(c)), m = c < 0; if (ohne) return a; return art === 'SH' || art === 'saldo' ? `${a} ${m ? 'S' : 'H'}` : art === 'hinten' ? `${a}${m ? '-' : '+'}` : art === 'spalten' ? a : `${m ? '-' : z() < 0.5 ? '+' : ''}${a}`; };
  const zeile = (links, rechts) => links.padEnd(62) + rechts.padStart(16), spalte = (links, c) => (c < 0 ? links.padEnd(58) + zahl(-c).padStart(14) : links.padEnd(72) + zahl(c).padStart(14));
  const ohneStand = hat('standzeichen') ? eins(['start', 'ende', 'beide']) : '', stZeile = (t, c, ohne) => (art === 'spalten' && !ohne ? spalte(t, c) : zeile(t, betrag(c, ohne)));
  const kopf = art === 'spalten' ? 'Buchungstag  Erläuterung'.padEnd(58) + 'Soll EUR'.padStart(14) + 'Haben EUR'.padStart(14) : art === 'saldo' ? 'Buchungstag  Vorgang'.padEnd(62) + 'Betrag'.padStart(16) + 'Saldo'.padStart(16) : zeile('Buchungstag  Vorgang', 'Betrag EUR');
  const blatt2 = anzahl > 4 && z() < 0.4 ? ganz(2, anzahl - 2) : 0;
  let t = ['Musterbank eG   Kontoauszug Nr. 4/2026', 'IBAN DE12 5001 0517 0648 4898 90', 'Zeitraum 01.04.2026 bis 30.04.2026', kopf, stZeile('             alter Kontostand vom 31.03.2026', start, ohneStand === 'start' || ohneStand === 'beide')];
  soll.forEach((u, i) => {
    const c = u.ein ? u.cent : -u.cent, d = u.datum.slice(8) + '.04.' + (hat('zweidaten') ? ' ' + u.datum.slice(8) + '.04. ' : '  '), ohne = hat('umsatzzeichen') && i === welche, links = `${d}     ${u.wort ? u.wort : u.gegen}`; stand += c;
    const vorZeile = t.length;
    t.push(art === 'spalten' ? (ohne ? zeile(links, zahl(u.cent)) : spalte(links, c)) : zeile(links, betrag(c, ohne)) + (art === 'saldo' ? betrag(stand).padStart(16) : ''));
    if (u.wort) t.push('             ' + u.gegen); if (u.zweck || hat('zweckzahl')) t.push('             ' + (hat('zweckzahl') ? `${u.zweck} ${geld(ganz(1000, 99999))} EUR netto` : u.zweck));
    if (hat('ziffer') && i === welche) t[vorZeile] = t[vorZeile].replace(/\d(?=,\d\d)/, (x) => String((Number(x) + ganz(1, 9)) % 10));
    if (hat('zeileweg') && i === welche) { t.length = vorZeile; u.weg = true; }
    if (blatt2 === i + 1) t.push(stZeile('             Übertrag auf Blatt 2', hat('uebertrag') ? stand + 700 : stand), 'Kontoauszug Nr. 4/2026   Blatt 2 von 2', kopf, stZeile('             Übertrag von Blatt 1', stand));
  });
  t.push(stZeile('             neuer Kontostand vom 30.04.2026', stand, ohneStand === 'ende' || ohneStand === 'beide'));
  if (hat('quetsch')) t = t.map((x) => x.replace(/\s+/g, ' ').trim());
  const r = leseAuszugText(t.join('\n')), k = je[stoer] ||= { umsaetze: 0, voll: 0, falschSicher: 0 };
  summe.auszuege++;
  const standRichtig = r.saldoStartCent === start && r.saldoEndeCent === stand; if (standRichtig) summe.staende++; if (r.saldoFrage) summe.gefragt++; if (r.saldoHergeleitet) summe.gekennzeichnet++;
  if (!standRichtig && r.saldoStimmt && !r.saldoFrage && !r.saldoHergeleitet) { summe.still++; if (process.env.ZEIGE === 'stand' && summe.still < 5) console.log(`\n[${art} · ${stoer}] soll ${start}/${stand}, ist ${r.saldoStartCent}/${r.saldoEndeCent}\n` + t.join('\n')); }
  soll.filter((u) => !u.weg).forEach((u, i) => {
    const e = r.umsaetze[i], zahlRichtig = !!e && e.betragCent === u.cent && (e.richtung === 'einnahme') === u.ein, voll = zahlRichtig && e.buchung === u.datum && e.gegen === u.gegen;
    if (process.env.ZEIGE === stoer && !voll && (k.gezeigt = (k.gezeigt || 0) + 1) < 6) console.log(`[${art}] soll ${JSON.stringify(u)} ist ${JSON.stringify(e)}`);
    summe.umsaetze++; k.umsaetze++; if (voll) { summe.voll++; k.voll++; } if (zahlRichtig) summe.zahl++;
    if (!zahlRichtig && (!e || !e.unsicher)) { summe.falschSicher++; k.falschSicher++; if (process.env.ZEIGE && summe.falschSicher <= Number(process.env.ZEIGE)) console.log(`\n[${art} · ${stoer}] soll ${u.ein ? '+' : '-'}${geld(u.cent)}, ist ${e && e.richtung} ${e && e.betragCent}\n` + t.join('\n')); }
  });
}
const p = (a, b) => (100 * a / b).toFixed(1).replace('.', ',') + ' %';
console.log(`${summe.auszuege} Auszüge, ${summe.umsaetze} Umsätze · vollständig richtig ${p(summe.voll, summe.umsaetze)} · Betrag und Richtung richtig ${p(summe.zahl, summe.umsaetze)} · falsch und als sicher gezeigt ${summe.falschSicher}`);
console.log(`Kontostände richtig ${p(summe.staende, summe.auszuege)} · falscher Kontostand ohne Rückfrage ${summe.still} · gefragt ${summe.gefragt} · Minus hergeleitet und gekennzeichnet ${summe.gekennzeichnet}`);
for (const [n, x] of Object.entries(je).sort()) console.log(`  ${n.padEnd(14)} ${p(x.voll, x.umsaetze).padStart(8)}   falsch und als sicher gezeigt ${x.falschSicher}`);
// Als Probe: Falsches darf nie als sicher dastehen, ein falscher Kontostand nie ohne Rückfrage.
if (summe.falschSicher || summe.still) { console.log('✗ ROT: Falsches als sicher gezeigt'); process.exit(1); }
