// tests/vergleich_maske.mjs — Zufallsvergleich der KI-Maske gegen die Fassung 0.1.31 (22.12.2026, nach der unabhängigen Prüfung von 0.1.32):
// zwei Rückschritte (Name über zwei Zeilen, zwei Leerzeichen) kamen nur so heraus. Regel: von einem Namen darf NIE mehr lesbar sein als in 0.1.31,
// und was hinter einer eindeutigen Beschriftung oder Anrede steht, ist ganz verdeckt. Alle Namen sind erfunden.
// Alte Fassung: tests/maske-0.1.31/ (byte-gleich aus d4b9c59), nur zum Vergleichen, wird nie geladen.
// Aufruf: node tests/vergleich_maske.mjs [Anzahl] [Startzahl]   Rückgabe 0 grün · 1 ROT. BLP_WURZEL = andere Kopie (Gegenprobe).
import { mkdtempSync, cpSync, rmSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
const HIER = dirname(fileURLToPath(import.meta.url)), WURZEL = resolve(process.env.BLP_WURZEL || join(HIER, '..')), ANZAHL = Number(process.argv[2] || 6000), START = Number(process.argv[3] || 20261222);
const alt = mkdtempSync(join(tmpdir(), 'blp-maske-alt-'));
cpSync(join(WURZEL, 'src'), join(alt, 'src'), { recursive: true }); cpSync(join(WURZEL, 'package.json'), join(alt, 'package.json'));
cpSync(join(HIER, 'maske-0.1.31'), join(alt, 'src/ai'), { recursive: true });
await import(pathToFileURL(join(WURZEL, 'sbkim/25_pseudonym.js')).href);
async function maske(w) {
  const von = (d) => import(pathToFileURL(join(w, 'src/ai', d)).href), { nachrichtenVerdecken, ki, daten } = await von('maske.js'), { kombiniereAnker } = await von('ner.js'), { musterAnker } = await von('namensmuster.js'), { baueAnker } = await von('anker.js');
  const stamm = baueAnker({ kunden: [{ name: 'Mara Achterkirch', telefon: '04321 987654' }], mitarbeiter: [{ name: 'Tore Sandmoor' }], firma: { name: 'Werkstatt Beispiel' } });
  return (t) => { const a = kombiniereAnker(stamm, t, {}), anker = [...a, ...musterAnker(t, { bekannt: a.map((x) => x.wert) })];
    try { return nachrichtenVerdecken([{ role: 'user', ...ki`${daten(t)}` }], { P: globalThis.SbkimPseudonym, anker }).nachrichten[0].content; } catch (e) { return e.name === 'KiSperre' ? '' : 'FEHLER ' + e.message; } };   // Sperre = nichts geht hinaus
}
const neu = await maske(WURZEL), vorher = await maske(alt);
let zustand = START; const zufall = () => { zustand = (zustand + 0x6D2B79F5) | 0; let t = Math.imul(zustand ^ (zustand >>> 15), 1 | zustand); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, aus = (l) => l[Math.floor(zufall() * l.length)];
const VOR = ['Jorin', 'Tjark', 'Henrike', 'Swantje', 'Ocke', 'Jorin-Ole', 'Wiebke'], NACH = ['Mooskamp', 'Sandkuhl', 'Heydekamp', 'Dornbach', 'Quittjer', 'Vossloh-Reht', "O'Darrel"];
const SICHER = ['Name', 'Kontoinhaber', 'Vorname', 'Nachname', 'Vor- und Zuname', 'Versicherte Person', 'Name des Kindes', 'First name', 'Surname', 'Account holder', 'Customer name'];
const ROLLEN = ['Kunde', 'Patient', 'Mieter', 'Empfänger', 'Absender', 'Kind', 'Versicherte', 'Vater', 'Halter', 'Rechnung an', 'Auftraggeber', 'Sachbearbeiter', 'Customer', 'Tenant'], ANREDE = ['Herr', 'Herrn', 'Frau', 'HERR', 'FRAU', 'Frau Dr.', 'Prof. Dr.', 'Dr.'];
const DAVOR = ['', '', 'Rechnung 4711\n', 'Beleg vom 03.12.2026; ', 'Miete 500,00 EUR\n', '- '], DANACH = ['', '', '\nBetrag 20,00 EUR', ' 12,00', '; Ort: Kiel', ' Datum: 03.12.2026', '\nIBAN DE89370400440532013000', '\t03.04.1980', ', Lindenweg 5, 24103 Kiel', ' hat bezahlt'];
function fall() {
  const v = aus(VOR), n = aus(NACH), z = aus(VOR), zusatz = aus(['', '', '', 'von ', 'van der ', 'de ']), lz = aus([' ', ' ', ' ', '  ']);
  let w = aus([() => v + lz + zusatz + n, () => v + lz + zusatz + n, () => n, () => n + aus([', ', ' , ', ',']) + v, () => v + lz + z + lz + n, () => `${v} (${z}) ${n}`, () => v + '\n' + n, () => v + ' ' + z + '\n' + n, () => v[0] + '. ' + n, () => v + ' und ' + z + ' ' + n])();
  const form = aus(['', '', '', 'GROSS', 'klein']); if (form === 'GROSS') w = w.toUpperCase(); else if (form === 'klein') w = w.toLowerCase();
  const art = aus(['sicher', 'sicher', 'rolle', 'rolle', 'anrede', 'frei']), trenn = aus([': ', ': ', ':', ' : ', ':\n', '\t', '   ']);
  const kopf = art === 'sicher' ? aus(SICHER) + trenn : art === 'rolle' ? aus(ROLLEN) + trenn : art === 'anrede' ? aus(ANREDE) + ' ' : aus(['', 'an ', 'Zahlung ']);
  return { t: aus(DAVOR) + kopf + w + aus(DANACH), namen: [v, z, n].filter((x) => w.toLowerCase().includes(x.toLowerCase())), art, form, trenn, w, einTeil: /^(?:Vorname|Nachname|First name|Surname)/.test(kopf) };
}
const lesbar = (a, namen) => { const t = a.replace(/\[\[[^\]]*\]\]/g, ' ').toLowerCase(); return namen.filter((x) => x.toLowerCase().split('-').some((y) => t.includes(y))); };
const SACHE = ['Rechnung 4711', 'Miete 500,00 EUR', 'Betrag 20,00 EUR', '12,00', '03.12.2026', 'Datum:', 'hat bezahlt', 'IBAN'];   // braucht die Kontierung
let rueck = 0, offen = 0, fehler = 0, zuviel = 0, gesperrt = 0; const zahl = { alt: 0, neu: 0 }, zeigen = [];
for (let i = 0; i < ANZAHL; i++) {
  const f = fall(), a = vorher(f.t), b = neu(f.t), la = lesbar(a, f.namen), lb = lesbar(b, f.namen);
  zahl.alt += la.length > 0; zahl.neu += lb.length > 0;
  const mehr = lb.filter((x) => !la.includes(x)), datum = /1980/.test(b) && !/1980/.test(a);
  const weg = SACHE.filter((x) => f.t.includes(x) && a.includes(x) && b && !b.includes(x)); if (weg.length) { zuviel++; zeigen.push(['zu viel verdeckt: ' + weg, f.t, b, a]); }
  if (!b && a) { gesperrt++; zeigen.push(['neu gesperrt', f.t, a]); }
  if (b.startsWith('FEHLER')) { fehler++; zeigen.push(['Fehler', f.t, b]); }
  if (mehr.length || datum) { rueck++; zeigen.push(['Rückschritt', f.t, b, a]); }
  // „Vorname: Jorin⏎Mooskamp hat bezahlt“: hinter einer Beschriftung für EINEN Namensteil gehört die nächste Zeile nicht sicher dazu, ebenso nach zwei klein
  // getippten Wörtern (benannte Grenzen)
  else if (lb.length && f.art === 'sicher' && /:/.test(f.trenn) && !((f.einTeil || (f.form === 'klein' && /\S\s+\S+\n/.test(f.w))) && f.w.includes('\n'))) { offen++; zeigen.push(['lesbar hinter eindeutiger Beschriftung', f.t, b]); }
}
rmSync(alt, { recursive: true, force: true });
for (const z of zeigen.slice(0, Number(process.env.ZEIGEN || 12))) console.log('  ' + z.map((x) => JSON.stringify(x)).join(' → '));
console.log(`${ANZAHL} erfundene Texte · Name lesbar: 0.1.31 in ${zahl.alt}, jetzt in ${zahl.neu}`);
const ok = (n, w) => console.log((w ? '  ✓ ' : '  ✗ ROT: ') + n);
ok(`nie mehr lesbar als in 0.1.31 (${rueck})`, !rueck); ok(`hinter einer eindeutigen Beschriftung ist der Name ganz verdeckt (${offen})`, !offen); ok(`Beträge, Belegdaten und gewöhnliche Wörter daneben bleiben lesbar wie vorher (${zuviel})`, !zuviel); ok(`keine Anfrage neu gesperrt (${gesperrt})`, !gesperrt); ok(`kein Fehler beim Verdecken (${fehler})`, !fehler);
process.exit(rueck || offen || fehler || zuviel || gesperrt ? 1 : 0);
