// tests/messung_listen.mjs — Namen in ERFUNDENEN Listen mit Überschrift, alt gegen neu (28.12.2026, 0.1.39).
//   node tests/messung_listen.mjs [Anzahl] [Startzahl]     Rückgabe 0 grün · 1 ROT · BLP_WURZEL=<Kopie> für die Gegenprobe · ZEIGE=5
// alt = derselbe Weg ohne `listeMitTrenner`. Regeln: kein Name lesbar, nie mehr lesbar als vorher, nichts neu angehalten. Doppelte Texte zählen nicht.
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const WURZEL = resolve(process.env.BLP_WURZEL || join(dirname(fileURLToPath(import.meta.url)), '..')), von = (d) => import(pathToFileURL(join(WURZEL, d)).href);
await von('sbkim/25_pseudonym.js');
const { appTextVerdecken } = await von('src/ai/appMaske.js'), { textAnkerMit } = await von('src/ai/anker.js'), { listeMitTrenner } = await von('src/vendor/maskenliste/maske.mjs'), basis = { ...(await von('src/ai/ner.js')), ...(await von('src/ai/namensmuster.js')) };
const weg = (liste) => (t) => { const r = appTextVerdecken({ P: globalThis.SbkimPseudonym, stamm: [], settings: {}, textAnker: (e, x, s) => textAnkerMit(e, x, s, { ...basis, listeMitTrenner: liste }) }, t); return r.text ?? null; }, neu = weg(listeMitTrenner), alt = weg(() => []);
const ANZAHL = Number(process.argv[2]) || 3000, ZEIGE = Number(process.env.ZEIGE) || 3;
let [a, b, c, d] = [0x9e3779b9, 0x243f6a88, 0xb7e15162, (Number(process.argv[3]) || 1) ^ 0xdeadbeef];   // sfc32, 128 Bit Zustand
const z = () => { a |= 0; b |= 0; c |= 0; d |= 0; const t = (a + b | 0) + d | 0; d = d + 1 | 0; a = b ^ b >>> 9; b = c + (c << 3) | 0; c = c << 21 | c >>> 11; c = c + t | 0; return (t >>> 0) / 4294967296; }; for (let i = 0; i < 20; i++) z();
const ganz = (x, y) => x + Math.floor(z() * (y - x + 1)), eins = (l) => l[ganz(0, l.length - 1)], mal = (p) => z() < p;
const VOR = ['Mara', 'Henrik', 'Zoraya', 'Ayşe', 'Jolande', 'Tjark', 'Ocke', 'Swantje', 'Jorin', 'Levke', 'Çağla', 'Wiebke'], NACH = ['Testfeld', 'Osterloh', 'Quendelin', 'Demirkök', 'Mooskamp', 'Heydekamp', 'Dornbach', 'Quittjer', 'Sandkuhl', 'Tiedemann', 'Åkerblom', 'Strulik'];
const KOPF = ['Name', 'Schüler', 'Teilnehmer', 'Kind', 'Nachname, Vorname', 'Name, Vorname', 'Vorname Nachname', 'Nachname'], SPALTE = { Klasse: () => ganz(1, 10) + eins(['a', 'b', 'c']), Alter: () => String(ganz(4, 90)), Betrag: () => `${ganz(1, 400)},${ganz(10, 99)}`, Beitrag: () => `${ganz(1, 90)},00`, Gruppe: () => eins(['Igel', 'Bären', 'Blau']), Telefon: () => `04321 ${ganz(100000, 999999)}` };
const TRENN = [' – ', ' - ', ' / ', ' | ', '\t', ' — ', ' : ', '; ', ' · ', ', ', '  ', '   '], RAHMEN = [['Liste zum Ausflug', 'Bitte bis Freitag zurück.'], ['Sommerfest', ''], ['', ''], ['Beiträge 2026', 'Kasse stimmt.']];
// Benannte Grenzen der Quelle (gemeldet, nicht rot): „Vorname Nachname“ als eine Überschrift vor zwei oder mehr Leerzeichen; Komma als Trennzeichen neben Beträgen mit Komma.
const grenze = (kopf, t, spalten) => (kopf === 'Vorname Nachname' && /^ {2,}$/.test(t)) || (t === ', ' && spalten.some((s) => /trag$/.test(s)));
const gesehen = new Set(), je = {}, gezeigt = {}; let doppelt = 0, bekannt = 0, lesbarAlt = 0, lesbarNeu = 0, mehr = 0, gesperrt = 0;
const rot = (art, text, r) => { if ((gezeigt[art] = (gezeigt[art] || 0) + 1) <= ZEIGE) console.log(`✗ ${art}\n${text.replace(/^/gm, '    ')}\n  →\n${String(r).replace(/^/gm, '    ')}`); };
for (let n = 0; n < ANZAHL; n++) {
  const kopf = eins(KOPF), spalten = [eins(Object.keys(SPALTE))]; if (mal(0.25)) { const s = eins(Object.keys(SPALTE)); if (!spalten.includes(s)) spalten.push(s); }
  const t = eins(TRENN), fuge = eins(['\n', '\n', '\n\n', '\n \n']), [oben, unten] = eins(RAHMEN), personen = Array.from({ length: ganz(1, 5) }, () => [eins(VOR), eins(NACH)]);
  const wert = ([v, x]) => (kopf.includes(', ') ? `${x}, ${v}` : kopf === 'Nachname' ? x : `${v} ${x}`), zeilen = [[kopf, ...spalten].join(t), ...personen.map((p) => [wert(p), ...spalten.map((s) => SPALTE[s]())].join(t))];
  const text = [oben, zeilen.join(fuge), unten].filter(Boolean).join('\n\n'); if (gesehen.has(text)) { doppelt++; continue; } gesehen.add(text);
  const namen = [...new Set(personen.flatMap(([v, x]) => (kopf === 'Nachname' ? [x] : [v, x])))], offen = (r) => (r == null ? [] : namen.filter((x) => r.includes(x))), rA = alt(text), rN = neu(text), oA = offen(rA), oN = offen(rN);
  if (oA.length) lesbarAlt++; if (oN.length && grenze(kopf, t, spalten)) bekannt++; else if (oN.length) { lesbarNeu++; const k = `${kopf} ${JSON.stringify(t)}`; je[k] = (je[k] || 0) + 1; rot('Name lesbar', text, rN); }
  if (rA != null && oN.some((x) => !oA.includes(x))) { mehr++; rot('mehr lesbar als vorher', text, rN); }
  if (rN == null && rA != null) { gesperrt++; rot('neu angehalten', text, 'gesperrt'); }
}
console.log(`${gesehen.size} verschiedene Listen (${doppelt} doppelte übergangen) · Name lesbar vorher in ${lesbarAlt}, jetzt in ${lesbarNeu} (dazu ${bekannt} benannte Grenzen) · mehr lesbar als vorher ${mehr} · neu angehalten ${gesperrt}`);
if (Object.keys(je).length) console.log(Object.entries(je).map((x) => x.join(' = ')).join(' · '));
const schlecht = lesbarNeu || mehr || gesperrt; console.log(schlecht ? '✗ ROT' : '✓ grün'); process.exit(schlecht ? 1 : 0);
