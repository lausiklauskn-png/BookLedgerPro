// tests/vergleich_maske.mjs — Zufallsvergleich der KI-Maske gegen die Fassung 0.1.31 (22.12.2026, nach der unabhängigen Prüfung von 0.1.32):
// zwei Rückschritte (Name über zwei Zeilen, zwei Leerzeichen) kamen nur so heraus. Regel: von einem Namen darf NIE mehr lesbar sein als in 0.1.31,
// und was hinter einer eindeutigen Beschriftung oder Anrede steht, ist ganz verdeckt. Alle Namen sind erfunden.
// Alte Fassung: tests/maske-0.1.31/ (byte-gleich aus d4b9c59), nur zum Vergleichen, wird nie geladen.
// Aufruf: node tests/vergleich_maske.mjs [Anzahl] [Startzahl]   Rückgabe 0 grün · 1 ROT. BLP_WURZEL = andere Kopie (Gegenprobe).
import { mkdtempSync, cpSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
const HIER = dirname(fileURLToPath(import.meta.url)), WURZEL = resolve(process.env.BLP_WURZEL || join(HIER, '..')), ANZAHL = Number(process.argv[2] || 6000), START = Number(process.argv[3] || 20261222);
const alt = mkdtempSync(join(tmpdir(), 'blp-maske-alt-'));
cpSync(join(WURZEL, 'src'), join(alt, 'src'), { recursive: true });
cpSync(join(HIER, 'maske-0.1.31'), join(alt, 'src/ai'), { recursive: true });
await import(pathToFileURL(join(WURZEL, 'sbkim/25_pseudonym.js')).href);
// Listen mit einer Personenspalte (0.1.39): nur der heutige Stand hat diese Quelle, die Vergleichsstände nicht
const { listeMitTrenner } = await import(pathToFileURL(join(WURZEL, 'src/vendor/maskenliste/maske.mjs')).href), listen = (w, t) => (w === WURZEL ? listeMitTrenner(t).map((wert) => ({ wert, typ: 'PERSON', grund: 'liste' })) : []);
async function maske(w, mehr = []) {
  const von = (d) => import(pathToFileURL(join(w, 'src/ai', d)).href), { nachrichtenVerdecken, ki, daten } = await von('maske.js'), { kombiniereAnker } = await von('ner.js'), { musterAnker } = await von('namensmuster.js'), { baueAnker } = await von('anker.js');
  const stamm = baueAnker({ kunden: [{ name: 'Mara Achterkirch', telefon: '04321 987654' }, ...mehr], mitarbeiter: [{ name: 'Tore Sandmoor' }], firma: { name: 'Werkstatt Beispiel' } });
  const voll = (texte) => { const t = texte.join('\n'), a = kombiniereAnker(stamm, t, {}), anker = [...a, ...musterAnker(t, { bekannt: a.map((x) => x.wert) }), ...listen(w, t)];
    try { return nachrichtenVerdecken(texte.map((x) => ({ role: 'user', ...ki`${daten(x)}` })), { P: globalThis.SbkimPseudonym, anker }); } catch (e) { if (e.name === 'KiSperre') return null; throw e; } };
  const eins = (t) => { const a = kombiniereAnker(stamm, t, {}), anker = [...a, ...musterAnker(t, { bekannt: a.map((x) => x.wert) }), ...listen(w, t)];
    try { return nachrichtenVerdecken([{ role: 'user', ...ki`${daten(t)}` }], { P: globalThis.SbkimPseudonym, anker }).nachrichten[0].content; } catch (e) { return e.name === 'KiSperre' ? '' : 'FEHLER ' + e.message; } };   // Sperre = nichts geht hinaus
  return Object.assign(eins, { voll });
}
// Zweiter Vergleichsstand: die zuletzt veröffentlichte Fassung 0.1.32 (tests/maske-0.1.32/, byte-gleich aus 299ec57). 0.1.33 brachte Rückschritte nur gegen sie, das
// Netz mit den Regeln von 0.1.31 sah sie nicht (unabhängige Prüfung 23.12.2026: „1 Schwarz Peter 45,00“, zwei Felder in einer Zeile).
const letzte = join(alt, 'letzte'); cpSync(join(WURZEL, 'src'), join(letzte, 'src'), { recursive: true }); cpSync(join(HIER, 'maske-0.1.32'), join(letzte, 'src/ai'), { recursive: true });
const neu = await maske(WURZEL), vorher = await maske(alt), zuletzt = await maske(letzte);
// Dritter Vergleichsstand: 0.1.33 (tests/maske-0.1.33/, byte-gleich aus 6bf1c9a), auch mit zwei Nachrichten in einer Anfrage (unabhängige Prüfung 23.12.2026: ein Posten hinter
// dem zweiten Namen; ein gelernter Name wie „Schüler“, der in der nächsten Nachricht die Beschriftung ist)
const stand33 = join(alt, 'stand33'); cpSync(join(WURZEL, 'src'), join(stand33, 'src'), { recursive: true }); cpSync(join(HIER, 'maske-0.1.33'), join(stand33, 'src/ai'), { recursive: true }); const maske33 = await maske(stand33);
let zustand = START; const zufall = () => { zustand = (zustand + 0x6D2B79F5) | 0; let t = Math.imul(zustand ^ (zustand >>> 15), 1 | zustand); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, aus = (l) => l[Math.floor(zufall() * l.length)];
// Kurze Namen, die wie ein Titel oder Kürzel aussehen (Fund aus Workflow PDF Pro, 23.12.2026)
const KURZ = ['Phil', 'Pol', 'Vet', 'Ing', 'Jur'];
const VOR = ['Jorin', 'Tjark', 'Henrike', 'Swantje', 'Ocke', 'Jorin-Ole', 'Wiebke', 'Çağla', 'Dörthe', 'Zoë', ...KURZ], NACH = ['Mooskamp', 'Sandkuhl', 'Heydekamp', 'Dornbach', 'Quittjer', 'Vossloh-Reht', "O'Darrel", 'Åkerblom', ...KURZ];
// Nachnamen, die auch Wörter sind (unabhängige Prüfung 22.12.2026)
const WORTNAME = ['Post', 'Freitag', 'Mai', 'März', 'Haus', 'Ring', 'Bank', 'Berater', 'Holz', 'Markt', 'Sommer', 'Schrank', 'Wasser', 'Ofen', 'Lager', 'Bahn', 'Glas', 'Tag', 'Reifen', 'Hausmeister'];
const SICHER = ['Name', 'Kontoinhaber', 'Vorname', 'Nachname', 'Vor- und Zuname', 'Versicherte Person', 'Name des Kindes', 'First name', 'Surname', 'Account holder', 'Customer name'];
const ROLLEN = ['Kunde', 'Patient', 'Mieter', 'Empfänger', 'Absender', 'Kind', 'Versicherte', 'Vater', 'Halter', 'Rechnung an', 'Auftraggeber', 'Sachbearbeiter', 'Customer', 'Tenant'], ANREDE = ['Herr', 'Herrn', 'Frau', 'HERR', 'FRAU', 'Frau Dr.', 'Prof. Dr.', 'Dr.'];
const DAVOR = ['', '', 'Rechnung 4711\n', 'Beleg vom 03.12.2026; ', 'Miete 500,00 EUR\n', '- '], DANACH = ['', '', '\nBetrag 20,00 EUR', ' 12,00', '; Ort: Kiel', ' Datum: 03.12.2026', '\nIBAN DE89370400440532013000', '\t03.04.1980', ', Lindenweg 5, 24103 Kiel', ' hat bezahlt'];
function fall() {
  const v = aus(VOR), n = aus(aus([NACH, NACH, WORTNAME])), z = aus(VOR), n2 = aus(NACH), tr = aus([' / ', '/', ' | ', ' - ', '; ', ' + ', ', ']), zusatz = aus(['', '', '', 'von ', 'van der ', 'de ']), lz = aus([' ', ' ', ' ', '  ']);
  let w = aus([() => v + lz + zusatz + n, () => v + lz + zusatz + n, () => n, () => n + aus([', ', ' , ', ',']) + v, () => v + lz + z + lz + n, () => `${v} (${z}) ${n}`, () => v + '\n' + n, () => v + ' ' + z + '\n' + n, () => v[0] + '. ' + n, () => v + ' und ' + z + ' ' + n, () => v + tr + z + tr + n2, () => `${v} ${n}${tr}${z} ${n2}`, () => `${v} „${z}“ ${n}`, () => `${v} "${z}" ${n}`, () => v + tr + n])();
  const form = aus(['', '', '', 'GROSS', 'klein']); if (form === 'GROSS') w = w.toUpperCase(); else if (form === 'klein') w = w.toLowerCase();
  const art = aus(['sicher', 'sicher', 'rolle', 'rolle', 'anrede', 'frei']), trenn = aus([': ', ': ', ':', ' : ', ':\n', '\t', '   ']);
  const kopf = art === 'sicher' ? aus(SICHER) + trenn : art === 'rolle' ? aus(ROLLEN) + trenn : art === 'anrede' ? aus(ANREDE) + ' ' : aus(['', 'an ', 'Zahlung ']);
  return { mehrere: w.toLowerCase().includes((z + ' ' + n2).toLowerCase()) || w.toLowerCase().includes((z + tr + n2).toLowerCase()), t: aus(DAVOR) + kopf + w + aus(DANACH), namen: [v, z, n, n2].filter((x) => w.toLowerCase().includes(x.toLowerCase())), art, form, trenn, w, einTeil: /^(?:Vorname|Nachname|First name|Surname)/.test(kopf) };
}
const lesbar = (a, namen) => { const t = a.replace(/\[\[[^\]]*\]\]/g, ' ').toLowerCase(); return namen.filter((x) => x.toLowerCase().split('-').some((y) => (y.length > 3 ? t.includes(y) : new RegExp(`(?<!\\p{L})${y}(?!\\p{L})`, 'u').test(t)))); };
const SACHE = ['Rechnung 4711', 'Miete 500,00 EUR', 'Betrag 20,00 EUR', '12,00', '03.12.2026', 'Datum:', 'hat bezahlt', 'IBAN'];   // braucht die Kontierung
let rueck32 = 0, rueck = 0, offen = 0, fehler = 0, zuviel = 0, gesperrt = 0; const zahl = { alt: 0, neu: 0 }, zeigen = [];
for (let i = 0; i < ANZAHL; i++) {
  const f = fall(), a = vorher(f.t), b = neu(f.t), la = lesbar(a, f.namen), lb = lesbar(b, f.namen);
  zahl.alt += la.length > 0; zahl.neu += lb.length > 0;
  const mehr = lb.filter((x) => !la.includes(x)), datum = /1980/.test(b) && !/1980/.test(a);
  const weg = SACHE.filter((x) => f.t.includes(x) && a.includes(x) && b && !b.includes(x)); if (weg.length) { zuviel++; zeigen.push(['zu viel verdeckt: ' + weg, f.t, b, a]); }
  if (!b && a) { gesperrt++; zeigen.push(['neu gesperrt', f.t, a]); }
  if (b.startsWith('FEHLER')) { fehler++; zeigen.push(['Fehler', f.t, b]); }
  const c = zuletzt(f.t), mehrAls32 = c ? lb.filter((x) => !lesbar(c, f.namen).includes(x)) : []; if (mehrAls32.length) { rueck32++; zeigen.push(['Rückschritt gegen 0.1.32', f.t, b, c]); }
  if (mehr.length || datum) { rueck++; zeigen.push(['Rückschritt', f.t, b, a]); }
  // „Vorname: Jorin⏎Mooskamp hat bezahlt“: hinter einer Beschriftung für EINEN Namensteil gehört die nächste Zeile nicht sicher dazu, ebenso nach zwei klein
  // getippten Wörtern (benannte Grenzen)
  else if (lb.length && f.art === 'sicher' && /:/.test(f.trenn) && !((f.einTeil || (f.form === 'klein' && /\S\s+\S+\n/.test(f.w))) && f.w.includes('\n')) && !f.mehrere && !/[/|;+"„]| - /.test(f.w) && !(/(?<!\p{L})ING(?!\p{L})/u.test(f.w) && !f.einTeil) && !WORTNAME.some((x) => f.w.toLowerCase().includes(x.toLowerCase()))) { offen++; zeigen.push(['lesbar hinter eindeutiger Beschriftung', f.t, b]); }
}
// Schwere Zeilen gegen 0.1.32: Nachnamen, die auch Farbe oder Ware sind, hinter einer Zahl; die Bank ING; mehrere Felder in einer Zeile; zwei Warenspalten in Großbuchstaben
const FARBNAME = ['Schwarz', 'Weiß', 'Grün', 'Rot', 'Braun', 'Blau', 'Becher', 'Stempel', 'Matt', 'Rothschild', 'Schild', 'Karte', 'Tasche', 'Block', 'Stoff', 'Gold', 'Silber'], WARE = ['BIO MILCH', 'ROGGEN BROT', 'LEDER SCHUHE', 'WOLL SOCKEN', 'HDMI Kabel', 'USB Stick', 'NIVEA CREME'];
const FELD = ['Kunde', 'Versicherte Person', 'Mieter', 'Patient', 'Kontoinhaber', 'Name', 'Empfänger', 'Absender'], P = () => aus([() => `${aus(VOR)} ${aus(NACH)}`, () => aus(NACH), () => `${aus(VOR)} ${aus(NACH)}`.toUpperCase()])();
// Nachnamen, die auch eine Beschriftung sind (unabhängige Prüfung 23.12.2026: „Mieter: OKE SCHÜLER  650,00 EUR“)
const FELDNAME = ['Schüler', 'Kind', 'Erbe', 'Halter', 'Zeuge', 'Sohn', 'Kunde', 'Vater', 'Vormund', 'Besitzer', 'Fahrer', 'Zahler', 'Bruder', 'Betreuer', 'Käufer', 'Vertreter'], LUECKE = ['  ', '\t', ' ', '   ', '\n', ''], FORM = [(x) => x, (x) => x, (x) => x.toUpperCase(), (x) => x.toLowerCase()];
const SCHWER = [
  ...Array(2).fill(() => { const v = aus(VOR), n = aus(FELDNAME), z = aus(VOR), n2 = aus([...FELDNAME, ...NACH]), w = aus(FORM)(aus([`${v} ${n}`, `${v} ${n}`, `${v} ${n}`, n, `${v}  ${n}`, `${n}, ${v}`, `${v} ${z} ${n}`, `${v} ${n} und ${z} ${n2}`, `${v} ${n} / ${z} ${n2}`, `${v}\n${n}`]));
    return { t: aus(DAVOR) + aus([...SICHER, ...ROLLEN, ...FELD]) + aus([': ', ': ', ':', '\t', '  ', ' ']) + w + aus(LUECKE) + aus(['650,00 EUR', '45,00', 'REWE Markt', '', 'Ort: Kiel', `${aus(FELD)}: ${P()}`, '03.12.2026']), namen: [v, n, z, n2].filter((x) => w.toLowerCase().includes(x.toLowerCase())) }; }),
  // Geburtstag, der gleich noch einmal hinter „Datum:“ steht; Nachnamen, die auch eine bestellte Ware sind (unabhängige Prüfung von 0.1.33, 23.12.2026)
  () => { const d = `0${1 + Math.floor(zufall() * 9)}.04.${2008 + Math.floor(zufall() * 14)}`, v = [aus(VOR), aus(VOR), aus(VOR)]; return { t: `${aus(['Kind', 'Kinder', 'Schüler', 'Name', 'Kunde'])}: ${v.slice(0, 1 + Math.floor(zufall() * 3)).join(aus([' / ', ', ', ' und ']))} ${d}${aus(['\n', ' ', '; '])}${aus(['Datum: ', 'Datum ', 'Geburts Datum: ', 'Geboren Datum ', 'Geb.-Datum: '])}${d}`, namen: [d] }; },
  () => { const n = aus(['Schilder', 'Folien', 'Poster', 'Flyer', 'Aufkleber', 'Tassen']), v = aus(VOR); return { t: `${aus(['Frau ', 'Herr ', 'Mieter: ', 'Kunde: '])}${v} ${n}${aus(['\n', ' ', ', '])}${aus(['Wohnung ', '', 'Haus '])}${aus([1, 4, 12, 24103])} ${n}${aus(['', ' 45,00', ' 650,00 EUR'])}`, namen: [v, n] }; },
  () => { const f = aus(FARBNAME), v = aus(VOR); return { t: `${aus(['', 'Miete Wohnung ', 'Pos. ', 'Lieferung '])}${aus([1, 2, 4, 12, 250, 10000, 24103])} ${aus([`${f} ${v}`, `${v} ${f}`, f, `${f}, ${v}`])}${aus([' 45,00', '', ' 650,00 EUR', ' 2 Stück'])}`, namen: [f, v] }; },
  () => { const a = P(), b = P(), c = P(); return { t: `${aus(FELD)}: ${a}${aus([' / ', '/', ' & ', '  ', ' | '])}${b}${aus(['  ', '\t', ' ', '; ', ' | '])}${aus(FELD)}${aus([': ', ':', '\t', '   '])}${c}`, namen: [a, b, c].flatMap((x) => x.split(' ')) }; },
  () => { const a = P(); return { t: `${aus(['Empfänger', 'Kontoinhaber', 'Absender', 'Auftraggeber'])}: ING${aus([' 500,00 EUR', ' Deutschland', '', '  '])}${aus(['\n', '  ', '\t'])}${aus(['Kunde', 'Mieter', 'Name'])}${aus([': ', '\t'])}${a}`, namen: a.split(' '), sache: ['ING'] }; },
  () => { const a = aus(WARE), b = aus(WARE), n = aus(['', `Kunde: ${P()} | `, `Empfänger: ${P()} | `]); return n ? { t: `${n}${a} ${aus(['1,19', '9,90', '120,00 EUR'])}`, namen: n.replace(/^\S+ | \| $/g, '').split(' '), sache: [a] } : { t: `${a}${aus(['    ', '\t', '          '])}${b}`, namen: [], sache: [a, b] }; },
];
let schwer = 0, schwerRueck = 0, schwerViel = 0, schwerSperre = 0; for (let i = 0; i < Math.round(ANZAHL / 2); i++) {
  const f = aus(SCHWER)(), a = zuletzt(f.t), b = neu(f.t); schwer++; if (!b && a) { schwerSperre++; zeigen.push(['schwer, neu gesperrt', f.t, a]); } if (!a) continue;
  const mehr = lesbar(b, f.namen).filter((x) => !lesbar(a, f.namen).includes(x)); if (mehr.length) { schwerRueck++; zeigen.push(['schwer, neu lesbar: ' + mehr, f.t, b, a]); }
  const weg = (f.sache || []).filter((x) => a.includes(x) && b && !b.includes(x)); if (weg.length) { schwerViel++; zeigen.push(['schwer, zu viel verdeckt: ' + weg, f.t, b, a]); }
}
// Lange Texte mit vielen Namen: die Vorauswahl (nur Namen, die noch im Text stehen können) spart Zeit und darf nichts am Ergebnis ändern.
// Verglichen wird mit derselben Fassung ohne Vorauswahl; dazu Lesefehler, gesperrte Schrift, Trennung am Zeilenende, zusammengeschriebene Namen.
const ohne = join(alt, 'ohne'), datei = join(ohne, 'src/ai/maske.js'); cpSync(join(WURZEL, 'src'), join(ohne, 'src'), { recursive: true });
const quelle = readFileSync(datei, 'utf8'), stelle = /length < 20\)/g, stellenZahl = (quelle.match(stelle) || []).length; writeFileSync(datei, quelle.replace(stelle, 'length < 1e9)'));
const SILBE = ['ba', 'ke', 'lo', 'mi', 'ru', 'te', 'wo', 'schi', 'gra', 'eck', 'ole', 'jo', 'ce', 'öh', 'ü', 'wem'], ENDE = ['kamp', 'berg', 'mann', 'sen', 'eck', 'oe', 'witz', 'ing'];
const wort = (n) => { let s = ''; for (let i = 0; i < n; i++) s += aus(SILBE); return s[0].toUpperCase() + s.slice(1); }, viele = Array.from({ length: 60 }, () => ({ v: aus([...VOR, wort(1), wort(2)]), n: wort(1) + aus(ENDE) }));
const kunden = viele.slice(0, 40).map((x) => ({ name: `${x.v} ${x.n}` })), mit = await maske(WURZEL, kunden), voll = await maske(ohne, kunden);
const ENTSTELLT = [(x) => x, (x) => x, (x) => x, (x) => x.toUpperCase(), (x) => x.toLowerCase(), (x) => x.replace(/m/g, 'rn'), (x) => x.replace(/i/g, 'l'), (x) => x.split('').join(' '), (x) => x.slice(0, 3) + '-\n' + x.slice(3), (x) => 'Scan' + x, (x) => x + 's', (x) => x + '2026', (x) => x.replace(/ü/g, 'ue').replace(/ö/g, 'oe')];
const langZahl = Math.max(20, Math.round(ANZAHL / 60)); let anders = 0, hinaus = 0;
for (let i = 0; i < langZahl; i++) {
  const arten = [ENTSTELLT[0], aus(ENTSTELLT), aus(ENTSTELLT)];   // je Text wenige: gesperrte Schrift irgendwo schaltet die genaue Prüfung ab
  const t = Array.from({ length: 30 }, () => { const x = aus(viele), v = aus(arten)(x.v), n = aus(arten)(x.n); return aus(['Kunde: ', 'Name: ', 'Herr ', 'an ', '', '', 'Miete ']) + aus([`${v} ${n}`, n, v, `${n}, ${v}`, v + n]) + aus([' 20,00', '', ' hat bezahlt', ', Lindenweg 5, 24103 Kiel']); }).join('\n');
  const a = voll(t), b = mit(t); hinaus += Boolean(a); if (a !== b) { anders++; const x = a.split('\n'), y = b.split('\n'), j = x.findIndex((z, k) => z !== y[k]); zeigen.push(['Vorauswahl ändert', t.split('\n').slice(0, 80)[j] ?? '', x[j] ?? a, y[j] ?? b]); }
}
const gross = Array.from({ length: 1200 }, (_, i) => `Kunde: ${aus(VOR)} ${wort(3)}berg ${i % 90 + 10},00`).join('\n'), ab = performance.now(); neu(gross); const dauer = Math.round(performance.now() - ab);
// Rückweg: zwei Texte in einer Anfrage. Setzt man die Namen wieder ein, muss jeder Text derselbe sein wie vorher (Groß- und Kleinschreibung und Abstände ausgenommen:
// gleicher Name = gleicher Platzhalter). Nie darf ein anderer Name an die Stelle kommen.
const { reidentify } = await import(pathToFileURL(join(WURZEL, 'src/ai/pseudonym.js')).href), gleich = (x) => x.normalize('NFC').toLowerCase().replace(/[\s-]+/g, '');
const paare = Math.round(ANZAHL / 6); let falsch = 0, zurueck = 0;
for (let i = 0; i < paare; i++) {
  const a = fall(), b = aus([fall, fall, () => ({ t: aus(['Rückfrage zu ', 'Anhang: Brief_', 'Kunde: ', 'Herr ', '']) + aus(a.namen) + aus(['', ' ', '_2026.pdf', ' 2 Stück', ' / ' + aus(VOR) + ' ' + aus(NACH)]) })])();
  const r = neu.voll([a.t, b.t]); if (!r) continue; zurueck++;
  r.daten.forEach((x, k) => { const da = reidentify(x, r.map), soll = [a.t, b.t][k]; if (gleich(da) !== gleich(soll)) { falsch++; zeigen.push(['Rückweg', soll, x, da]); } });
}
// Gegen 0.1.33 mit einer oder zwei Nachrichten. Namen: nie mehr lesbar. Geburtstage und Anschriften neben einem gelernten Namen: verdeckt, auch wo 0.1.33 sie stehen ließ.
const POSTEN = ['Zeitraum 01.10.2026 - 31.10.2026', 'BIO MILCH 1,19', 'HDMI Kabel 9,90', 'WLAN 20,00', 'Mietzeitraum 10/2026'], KIND = ['Kind', 'Schüler', 'Sohn', 'Tochter'];
const PAARE = [
  () => { const a = `${aus(VOR)} ${aus(NACH)}`, b = `${aus(VOR)} ${aus([...NACH, ...FELDNAME])}`, g = aus([(x) => x.toUpperCase(), (x) => x.toUpperCase(), (x) => x]); return { t: [`${aus(['Mieter', 'Kunde', 'Kontoinhaber', 'Name'])}: ${g(a)} / ${g(b)}${aus([' ', '  '])}${aus(POSTEN)}`], namen: [...a.split(' '), ...b.split(' ')], muss: [] }; },
  () => { const a = `${aus(VOR)} ${aus(aus([['Bio', 'Milch'], NACH]))}`.toUpperCase(), b = `${aus(VOR)} ${aus(NACH)}`.toUpperCase(); return { t: [`${aus(['Unterschrift', 'Mieter'])}\n${a}      ${b}`], namen: b.split(' '), muss: [] }; },
  () => { const k = aus(KIND), v = aus(VOR), d = `0${1 + Math.floor(zufall() * 9)}.04.${2008 + Math.floor(zufall() * 14)}`; return { t: [aus(['Frau ', 'Herr ', 'Kunde: ', 'Mieter: ']) + aus(['', '', aus(VOR) + ' ']) + k, `${k}: ${v}${aus(['', ' ' + aus(['Mooskamp', 'Quittjer', 'Sandkuhl'])])} ${d}`], namen: [v], muss: [d] }; },
  () => { const v = aus(['Jorin', 'Tjark', 'Henrike', 'Wiebke']), d = `11.07.19${50 + Math.floor(zufall() * 49)}`; return { t: [aus(['Frau ', 'Herr ']) + v, `${v} ${aus(['Mooskamp', 'Heydekamp', 'Dornbach'])}${aus(['\t', ' ', ', '])}${d}`], namen: [], muss: [d] }; },
  () => { const s = `${aus(['Dorf', 'Siel', 'Moor', 'Koog'])} ${1 + Math.floor(zufall() * 90)}${aus(['', 'b'])}`, o = aus(['Büsum', 'Husum']); return { t: [aus(['Wohnort: ' + o, 'Kunde Kind', 'Frau Kind']), `${aus(['', 'Gesche Mooskamp\n', 'Gesche\nKind\n'])}${s}\n${o === 'Husum' ? '25813' : '25761'} ${o}`], namen: [], muss: [s] }; },
  () => { const a = fall(), b = fall(); return { t: [a.t, b.t], namen: [...new Set([...a.namen, ...b.namen])], muss: [] }; },
];
let neuLesbar33 = 0, offen33 = 0, sperre33 = 0, paar33 = 0; for (let i = 0; i < Math.round(ANZAHL / 2); i++) {
  const f = aus(PAARE)(), t = aus([f.t, f.t, [f.t.join('\n')]]), a = maske33.voll(t), b = neu.voll(t); paar33++; if (!b) { if (a) { sperre33++; zeigen.push(['gegen 0.1.33 neu gesperrt', t.join(' ‖ ')]); } continue; }
  const text = (r) => r.daten.join('\n'), mehr = a ? lesbar(text(b), f.namen).filter((x) => !lesbar(text(a), f.namen).includes(x)) : [], steht = f.muss.filter((x) => text(b).includes(x));
  if (mehr.length) { neuLesbar33++; zeigen.push(['gegen 0.1.33 neu lesbar: ' + mehr, t.join(' ‖ '), text(b), text(a)]); } if (steht.length) { offen33++; zeigen.push(['bleibt lesbar: ' + steht, t.join(' ‖ '), text(b)]); }
}
rmSync(alt, { recursive: true, force: true });
for (const z of zeigen.slice(0, Number(process.env.ZEIGEN || 12))) console.log('  ' + z.map((x) => JSON.stringify(x)).join(' → '));
console.log(`${ANZAHL} erfundene Texte · Name lesbar: 0.1.31 in ${zahl.alt}, jetzt in ${zahl.neu}`);
const ok = (n, w) => console.log((w ? '  ✓ ' : '  ✗ ROT: ') + n);
ok(`nie mehr lesbar als in 0.1.31 (${rueck})`, !rueck); ok(`hinter einer eindeutigen Beschriftung ist der Name ganz verdeckt (${offen})`, !offen); ok(`Beträge, Belegdaten und gewöhnliche Wörter daneben bleiben lesbar wie vorher (${zuviel})`, !zuviel); ok(`keine Anfrage neu gesperrt (${gesperrt})`, !gesperrt); ok(`kein Fehler beim Verdecken (${fehler})`, !fehler);
ok(`${langZahl} lange Texte mit vielen Namen: die Vorauswahl ändert nichts (${anders}; ${hinaus} gingen hinaus)`, stellenZahl === 2 && !anders); ok(`1200 Zeilen „Kunde: …“ in unter 10 s (${dauer} ms, in 0.1.31 20 s)`, dauer < 10000);
ok(`Rückweg: zwei Texte in einer Anfrage kommen mit denselben Namen zurück (${falsch} von ${zurueck})`, zurueck > paare / 2 && !falsch);
ok(`nie mehr lesbar als in 0.1.32 (${rueck32})`, !rueck32); ok(`${schwer} schwere Zeilen (Farb- und Warennamen, Nachnamen wie Schüler oder Kind, ING, mehrere Felder, Warenspalten) gegen 0.1.32: nichts neu lesbar (${schwerRueck}), nichts zu viel verdeckt (${schwerViel}), nichts neu gesperrt (${schwerSperre})`, !schwerRueck && !schwerViel && !schwerSperre);
ok(`${paar33} Anfragen mit einer oder zwei Nachrichten gegen 0.1.33: nichts neu lesbar (${neuLesbar33}), Geburtstag und Anschrift neben einem gelernten Namen verdeckt (${offen33} offen), nichts neu gesperrt (${sperre33})`, !neuLesbar33 && !offen33 && !sperre33);
process.exit(neuLesbar33 || offen33 || sperre33 || rueck32 || schwerRueck || schwerViel || schwerSperre || falsch || zurueck <= paare / 2 || rueck || offen || fehler || zuviel || gesperrt || anders || stellenZahl !== 2 || dauer >= 10000 ? 1 : 0);
