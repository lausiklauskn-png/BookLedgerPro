#!/usr/bin/env node
// tools/portemonnaie-nachziehen.mjs — der Abgleich des Portemonnaies (Netz, Schlüssel, Zusammenführen, Monatsrechnung) aus der Privaten Akte als EIN ES-Modul nach
// src/vendor/portemonnaiekern/ holen (29.12.2026). Eine Quelle für Private Akte, Familienakte und BookLedgerPro: nie von Hand ändern, Fehler an die Quelle melden.
// Übersetzt wird durch Entfernen der Typen; die Abweichungen vom Wortlaut stehen unter ERSETZEN, jede muss genau so oft vorkommen wie angegeben, sonst bricht es ab.
// FORMAT und Schlüsselableitung bleiben gleich, sonst verstünden sich die Apps nicht. BookLedgerPro hört nur zu: Hinaus geht nur sein Gerätename (Punkte 6 bis 8).
// Dazu nur für die Proben: tests/portemonnaie/pa-kern.mjs (derselbe Kern OHNE die Abweichungen, spielt das andere Gerät) und der echte Briefkasten des Servers.
//   node tools/portemonnaie-nachziehen.mjs --quelle ../Private-Akte --commit <Hash>   |   --pruefen
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto'; import { join, dirname, resolve } from 'node:path'; import { fileURLToPath } from 'node:url'; import { execFileSync } from 'node:child_process'; import * as nodeModule from 'node:module';

const WURZEL = resolve(dirname(fileURLToPath(import.meta.url)), '..'), ORDNER = 'src/vendor/portemonnaiekern', PIN = `${ORDNER}/HERKUNFT.json`;
export const KERN = `${ORDNER}/portemonnaiekern.mjs`, PA_KERN = 'tests/portemonnaie/pa-kern.mjs';
/** Reihenfolge = Abhängigkeit. src/haushalt/code.ts gehört nicht dazu: Das ist der Prüfcode auf Kassenbons, nicht der Code zum Verbinden. */
const TEILE = [['RECHNEN', 'src/haushalt/rechnen.ts'], ['GLEICH', 'src/haushalt/gleich.ts'], ['AKTE', 'src/haushalt/gleich-akte.ts'], ['ABGLEICH', 'src/abgleich.ts']];
const BYTEGLEICH = [['tests/briefkasten/briefkasten.mjs'], ['tests/briefkasten/server.mjs'], ['tests/briefkasten/HERKUNFT.json']];
const LADEN = 'const laden = async () => { const a = await tx<Ablage | undefined>("readonly", (s) => s.get("jetzt")); if (a) ort = a.server || ""; return a; }, sichern = (a: Ablage) => tx("readwrite", (s) => s.put(a, "jetzt")), vergessen = () => tx("readwrite", (s) => s.delete("jetzt"));';
/** Nur Schreibweise: Node entfernt Typen, baut aber keine Kurzform `readonly` im Konstruktor um. Gilt auch für den Kern der Proben. */
const SCHREIBWEISE = [['class Satz extends Error { constructor(text: string, readonly art = "") { super(text); } }', 'class Satz extends Error { art: string; constructor(text: string, art = "") { super(text); this.art = art; } }']];
export const ERSETZEN = [
  // 1 · Eigene Datenbank, eigene Sperre, eigenes Ereignis: Private Akte, Familienakte und BookLedgerPro liegen im Browser auf derselben Adresse
  ['const DB = "PrivateAkteAbgleich1"', 'const DB = "blpr_portemonnaie_bookledgerpro"'],
  ['l.request("pa-abgleich", tun)', 'l.request("blpr-portemonnaie", tun)'],
  ['"privateakte:abgeglichen"', '"blpr:portemonnaie"'],
  ['__paAbgleichServer', '__blpAbgleichServer', 2],
  // 2 · Alles, was auf dem Gerät liegt, geht durch die Hülle: verschlüsselt mit dem Schlüssel des Tresors, je Mandant ein eigener Zugang
  [LADEN, 'const laden = async (): Promise<Ablage | undefined> => { const a = await huelle!.auf(await tx("readonly", (s) => s.get(huelle!.kennung()))) as Ablage | undefined; if (a) ort = a.server || ""; return a; }, sichern = async (a: Ablage) => { const z = await huelle!.zu(a); return tx("readwrite", (s) => s.put(z, huelle!.kennung())); }, vergessen = () => tx("readwrite", (s) => s.delete(huelle!.kennung()));'],
  ['let ort = "";', 'type Huelle = { kennung: () => string; auf: (roh: unknown) => Promise<unknown>; zu: (a: Ablage) => Promise<unknown> }; let huelle: Huelle | null = null;\nexport const huelleSetzen = (h: Huelle) => { huelle = h; }, ablageLoeschen = (kennung: string) => tx("readwrite", (s) => s.delete(kennung));\nlet ort = "";'],
  // 3 · Eigener Code: Private Akte und Familienakte leiten ihn verschieden ab. Beide still versuchen; welche es war, steht in der Ablage
  ['async function tuerSchluessel(person: string, code: string): Promise<Uint8Array> {', 'const HAEUSER: Array<[string, string]> = [["private-akte", `${FORMAT}|eigener-code`], ["familienakte", "familienakte|eigener-code"]];\nasync function tuerSchluessel(person: string, code: string, salz: string): Promise<Uint8Array> {'],
  ['salt: enc.encode(`${FORMAT}|eigener-code`)', 'salt: enc.encode(salz)'],
  ['const t = await tuerSchluessel(person, code), tb = await bund(t);', 'const t = await tuerSchluessel(person, code, HAEUSER[0]![1]), tb = await bund(t);'],
  ['const c = codePruefen(eigen.person, eigen.code), t = await tuerSchluessel(eigen.person, c), tb = await bund(t); if (await laden())', 'const c = codePruefen(eigen.person, eigen.code); if (await laden())'],
  ['let teile: Record<string, number>; try { teile = (await antwort<{ teile: Record<string, number> }>(await ruf(`/tuer/${tb.fach}`, { kopf: mitFach(tb) }))).teile; } catch (e) { throw e instanceof Satz && (e.art === "fach" || e.art === "beendet") ? new Satz("Name oder Code stimmt nicht. Beides muss genauso sein wie auf dem ersten Gerät.", "fach") : e; }',
    'let teile: Record<string, number> | null = null, tb!: Bund, haus = ""; for (const [h, salz] of HAEUSER) { tb = await bund(await tuerSchluessel(eigen.person, c, salz)); try { teile = (await antwort<{ teile: Record<string, number> }>(await ruf(`/tuer/${tb.fach}`, { kopf: mitFach(tb) }))).teile; haus = h; break; } catch (e) { if (!(e instanceof Satz && (e.art === "fach" || e.art === "beendet"))) throw e; } } if (!teile) throw new Satz("Name oder Code stimmt nicht. Beides muss genauso sein wie auf dem ersten Gerät.", "fach");'],
  // 4 · Der Schlüssel der Tür wird nicht aufgehoben: BookLedgerPro legt sie nie neu hin, das tun die Akten
  ['await anlegen(unhex(d.geheim), name, true, { vorrat: fern, leeren, ...(hier ? { server: hier } : {}) }); const a = (await laden())!; a.tuer = { ...(await hinterRiegel(a, t)), am: 0 }; await sichern(a); return jetzt();', 'await anlegen(unhex(d.geheim), name, true, { vorrat: fern, leeren, haus, ...(hier ? { server: hier } : {}) }); return jetzt();'],
  // 5 · Das Heft zum Anzeigen; `kern` = der Teil „kern“ genau so, wie er auf dem Server liegt; `haus` = aus welcher Akte
  ['/** Eigener Server */ server?: string;', '/** Eigener Server */ server?: string; kern?: Heft; haus?: string;'],
  ['codeForm, zugangLesen, serverForm, eigenerCode, codeVorschlag, jetzt,', 'codeForm, zugangLesen, serverForm, eigenerCode, codeVorschlag, jetzt,\n    async heft(): Promise<Heft | null> { return (await laden())?.heft || null; },'],
  ['{ an: true, tuer: !!a.tuer,', '{ an: true, haus: a.haus || "", tuer: !!a.tuer,'],
  ['tuer?: boolean; server?: string };', 'tuer?: boolean; server?: string; haus?: string };'],
  // 6 · Nur zuhören: hinaus geht nur der Teil „kern“, und zwar der vom Server mit dem eigenen Gerätenamen darin. Fehlt er dort oder ist er unlesbar, geht nichts hinaus
  ['a.erst = false; Object.assign(a.teile, geholt); await sichern(a);', 'a.erst = false; Object.assign(a.teile, geholt); const kernName = await teilName(b, "kern"), kernNeu = fern.find((h) => Object.keys(h).some((id) => teilVonDing(id) === "kern")); if (kernNeu) a.kern = kernNeu; else if (!da.has(kernName) || kaputt.includes(kernName)) delete a.kern; await sichern(a);'],
  ['const hinaus = await Promise.all(Object.entries(teileVon(a.heft)).map(async ([teil, h]) => [await teilName(b, teil), h] as [string, Heft])); for (const n of kaputt) if (!hinaus.some(([x]) => x === n)) hinaus.push([n, {}]);', 'const hinaus: Array<[string, Heft]> = a.kern ? [[kernName, { ...a.kern, [ich]: { ...a.kern[ich], ...a.heft[ich] } }]] : [];'],
  // 7 · Danach ist das Gelegte der Stand auf dem Server
  ['stand: (await antwort<{ stand: number }>(r)).stand, inhalt: s }; }', 'stand: (await antwort<{ stand: number }>(r)).stand, inhalt: s }; a.kern = h; }'],
  // 8 · Abmelden: ebenso nur der eigene Name
  ['if ((await runde()).fehler || !(a = await laden())) break;', 'if ((await runde()).fehler || !(a = await laden()) || !a.kern) break;'],
  ['h = teileVon(a.heft).kern || {}; h[`g:${a.geraet}`]', 'h = a.kern; h[`g:${a.geraet}`]'],
];
const sha = (b) => createHash('sha256').update(b).digest('hex');
/** Genau so oft wie angegeben, sonst Abbruch: Ändert sich die Quelle an einer dieser Stellen, soll ein Mensch hinsehen. */
export function ersetzen(t, paare, wozu) {
  for (const [a, b, mal = 1] of paare) { const n = t.split(a).length - 1; if (n !== mal) throw new Error(`${wozu}: „${a.slice(0, 90)}“ kommt ${n}-mal vor, erwartet ${mal}.`); t = t.split(a).join(b); }
  return t;
}
/** Jede Datei ein eigener Raum (gleiche Namen stören sich nicht), alles in einem Modul. */
function buendeln(quellen, paare) {
  const aus = [], namenVon = {}; let hinaus = [];
  for (const [raum, pfad] of TEILE) {
    let t = ersetzen(quellen[pfad], raum === 'ABGLEICH' ? [...SCHREIBWEISE, ...paare] : [], pfad);
    t = nodeModule.stripTypeScriptTypes(t, { mode: 'strip' });
    t = t.replace(/^import\s*\{([^}]*)\}\s*from\s*"\.\/(?:haushalt\/)?([\w-]+)\.ts";[^\n]*$/gm, (_, was, datei) => {
      const von = TEILE.find(([, p]) => p.endsWith(`/${datei}.ts`)); if (!von) throw new Error(`${pfad}: Import aus ${datei}.ts ist nicht vorgesehen.`);
      return `const { ${was.split(',').map((x) => x.trim()).filter(Boolean).join(', ')} } = ${von[0]};`;
    });
    if (/^\s*import\s/m.test(t)) throw new Error(`${pfad}: ein Import ist übrig.`);
    const namen = [];
    t = t.replace(/^export (async function|function|const) (\w+)/gm, (_, art, n) => { namen.push(n); return `${art} ${n}`; });
    if (/^\s*export\s/m.test(t)) throw new Error(`${pfad}: ein Export ist übrig.`);
    if (raum === 'ABGLEICH' && /ablageLoeschen = /.test(t)) namen.push('ablageLoeschen');
    namenVon[raum] = namen; hinaus = [...hinaus, ...namen.map((n) => [raum, n])];
    aus.push(`// ---------- ${pfad} ----------\nconst ${raum} = (() => {\n${t.replace(/[ \t]+$/gm, '').trim()}\nreturn { ${namen.join(', ')} };\n})();`);
  }
  // Aus der Anbindung an das Register der Akten geht nur hinaus, was der Abgleich selbst braucht: BookLedgerPro schreibt nie in ein Portemonnaie
  const sichtbar = hinaus.filter(([r, n]) => r !== 'AKTE' || n === 'teilVonDing'), doppelt = sichtbar.map(([, n]) => n).filter((n, i, l) => l.indexOf(n) !== i);
  if (doppelt.length) throw new Error('doppelter Name: ' + doppelt.join(', '));
  return `// Aus lausiklauskn-png/Private-Akte (${TEILE.map(([, p]) => p).join(', ')}). Nie von Hand ändern, nur über tools/portemonnaie-nachziehen.mjs.\n${aus.join('\n')}\n`
    + Object.keys(namenVon).map((r) => `export const { ${sichtbar.filter(([x]) => x === r).map(([, n]) => n).join(', ')} } = ${r};`).join('\n') + '\n';
}
/** @returns {string[]} Abweichungen vom Pin (leer = gleich) */
export function pruefen(wurzel = WURZEL) {
  const pin = JSON.parse(readFileSync(join(wurzel, PIN), 'utf8')), aus = [];
  for (const p of [KERN, PA_KERN, ...BYTEGLEICH.map(([x]) => x)]) if (!pin.dateien[p]) aus.push('ohne Pin: ' + p);
  for (const [p, d] of Object.entries(pin.dateien)) if (!existsSync(join(wurzel, p)) || sha(readFileSync(join(wurzel, p))) !== d.ergebnisSha256) aus.push('weicht ab: ' + p);
  for (const f of readdirSync(join(wurzel, ORDNER))) if (f !== 'HERKUNFT.json' && !pin.dateien[`${ORDNER}/${f}`]) aus.push('ohne Pin: ' + f);
  return aus;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : undefined; };
  if (!process.argv.includes('--pruefen')) {
    if (typeof nodeModule.stripTypeScriptTypes !== 'function') throw new Error('Zum Übersetzen Node ≥ 22.13 nötig.');
    const git = (...a) => execFileSync('git', ['-C', resolve(arg('--quelle') || '../Private-Akte'), ...a], { maxBuffer: 1 << 26 });
    const commit = git('rev-parse', (arg('--commit') || 'origin/main') + '^{commit}').toString().trim(), roh = {}, quellen = {}, dateien = {};
    for (const [, p] of TEILE) { roh[p] = git('show', `${commit}:${p}`); quellen[p] = roh[p].toString('utf8'); }
    const legen = (p, b, quelle) => { mkdirSync(dirname(join(WURZEL, p)), { recursive: true }); writeFileSync(join(WURZEL, p), b); dateien[p] = { ...quelle, ergebnisSha256: sha(b) }; };
    const herkunft = { quelleSha256: Object.fromEntries(TEILE.map(([, p]) => [p, sha(roh[p])])) };
    legen(KERN, Buffer.from(buendeln(quellen, ERSETZEN), 'utf8'), herkunft); legen(PA_KERN, Buffer.from(buendeln(quellen, []), 'utf8'), { nurProben: true, ...herkunft });
    for (const [p] of BYTEGLEICH) legen(p, git('show', `${commit}:${p}`), { nurProben: true, bytegleich: true });
    writeFileSync(join(WURZEL, PIN), JSON.stringify({ regel: 'Nie von Hand ändern. Fehler an die Quelle melden (Private Akte src/abgleich.ts, src/haushalt/). Abweichungen vom Wortlaut: ERSETZEN im Werkzeug.', quelle: 'lausiklauskn-png/Private-Akte', werkzeug: 'tools/portemonnaie-nachziehen.mjs', commit, dateien }, null, 1) + '\n');
    console.log(`Portemonnaie-Kern nachgezogen @ ${commit.slice(0, 7)}`);
  }
  const f = pruefen(); console.log(f.length ? 'Portemonnaie-Kern: ' + f.join(' | ') : 'Portemonnaie-Kern passt zum Pin'); process.exit(f.length ? 1 : 0);
}
