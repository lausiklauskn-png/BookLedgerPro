// tests/gegenprobe_netz.mjs — Gegenprobe zu smoke_netz_schalter.mjs: je Fall eine Kopie mit einem Fehler, die Probe muss ROT werden.
// NUR_ANKER=1 prüft nur die Anker · NUR='Suchausdruck' · GLEICHZEITIG=3
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const WURZEL = resolve(dirname(fileURLToPath(import.meta.url)), '..'), INIT = 'sbkim/sbkim-init.js', NETZ = 'src/sbkim/netz.js', UE = 'src/domain/ueberall.js', K23 = 'sbkim/23_rendezvous.js';
const FAELLE = [
  { name: 'Netz ab Werk an (Stand 0.1.36)', datei: INIT, erwartet: /A Öffnen: BookLedger/, alt: 'return window.localStorage.getItem(NETZ_SCHALTER) === "an"; }', neu: 'return window.localStorage.getItem(NETZ_SCHALTER) !== "aus"; }' },
  { name: 'ausgeschaltet verbinden die Bausteine trotzdem', datei: INIT, erwartet: /A ausgeschaltet/, alt: 'rel.subscribe = function () { if (!netzAn()) throw new Error(NETZ_AUS_SATZ); return', neu: 'rel.subscribe = function () { return' },
  { name: 'öffentlich lässt sich Antworten einschalten', erwartet: /B öffentlich lässt sich/, teile: [{ datei: INIT, alt: 'return m.network === "eigen" && m.hasPrepareCorpus ?', neu: 'return m ?' }, { datei: NETZ, alt: "!imEigenenNetz() ? 'Geantwortet", neu: "false ? 'Geantwortet" }] },
  { name: 'Belegbestand liegt im gemeinsamen Bestand von Modul 04 (Stand 0.1.36)', datei: UE, erwartet: /C der offene Frageweg/, alt: 'korpus = Array.isArray(liste) ? liste : []; };', neu: 'korpus = Array.isArray(liste) ? liste : []; if (korpus.length) echt.setLocalCorpus(korpus); };' },
  { name: 'Modul 05 bekommt eine Erlaubnis', datei: INIT, erwartet: /C der offene Frageweg/, alt: '  modellTor();\n  function lauschen', neu: '  modellTor(); if (window.SbkimAnastomose) SbkimAnastomose.configure({ canAnswer: function () { return true; } });\n  function lauschen' },
  { name: 'Tresor gesperrt, es antwortet weiter', datei: NETZ, erwartet: /C Tresor gesperrt/, alt: 'isUnlocked() && netzAn()', neu: 'netzAn()' },
  { name: 'die Belegkennung geht mit', datei: UE, erwartet: /C jede Zeile trägt nur/, alt: 'return { label: ausschnittLabel', neu: 'return { ...h, label: ausschnittLabel' },
  { name: 'ein Vektor aus einem Beleg steckt in der Antwort', datei: UE, erwartet: /C am Gesendeten geprüft/, alt: 'return { label: ausschnittLabel(h && h.label, t, frage),', neu: 'return { label: Object.assign([], { toString: () => ausschnittLabel(h && h.label, t, frage), toJSON: () => Array.from(korpus[0].passageVec) }),',
    zusatz: { datei: 'sbkim/23_rendezvous.js', alt: 'var r = { label: String(h.label || ""),', neu: 'var r = { v: h.label, label: String(h.label || ""),' } },
  { name: 'Netzwechsel wird mitten in der Antwort nicht bemerkt', erwartet: /D Netz mitten in der Antwort/, teile: [{ datei: UE, alt: "    if (!darf()) return [];   // das Netz", neu: '    // das Netz' }, { datei: INIT, alt: '      if (!darfHinaus(body)) return Promise.reject(new Error("Nicht gesendet: Diese Antwort gehört nicht in dieses Netz."));\n', neu: '' },
    { datei: INIT, alt: 'if (typeof setzen === "function") r.setNetwork = function () { ereignis("blp-netz-wechsel"); return', neu: 'if (typeof setzen === "function") r.setNetwork = function () { return' },
    // Modul 23 prüft das seit Sage 7f84ad6 auch selbst; hier fällt jede Sicherung weg, sonst fängt die nächste den Fehler auf.
    { datei: NETZ, alt: 'match: _filter, canAnswer: darfAntworten });', neu: 'match: _filter, canAnswer: () => true });' }, { datei: K23, alt: '            if (net !== netzBeimStart) return;\n', neu: '' },
    { datei: K23, alt: 'if (net !== netzBeimStart) return;          // vor dem Verpacken', neu: '' }, { datei: K23, alt: 'if (net !== netzBeimStart) return;          // unmittelbar vor dem Senden', neu: '' }] },
  { name: 'Netzwechsel lässt das Antworten stehen und sagt nichts', datei: NETZ, erwartet: /D das Antworten hat aufgehört/, alt: '  const lief = _an; antwortenAus();\n  if (lief)', neu: '  if (false)' },
  { name: 'eigenes Netz entfernt: lauscht öffentlich weiter', datei: INIT, erwartet: /D eigenes Netz entfernt/, alt: 'if (s == null && (r._meta || {}).network !== "oeffentlich") netzSchalten(false);', neu: '' },
  { name: 'erstes Verbinden lädt das Sprachmodell ungefragt', datei: INIT, erwartet: /B erstes Verbinden/, alt: 'return fragen.call(E, MODELL_FRAGE).then(function (ja) { if (!ja)', neu: 'return danach(echt.call(E, { nurVomGeraet: false })).then(function (ja) { if (false)' },
  { name: 'Neubau des Belegbestands darf herunterladen', datei: NETZ, erwartet: /C geladen werden darf nur/, alt: 'await emb.init({ nurVomGeraet: !laden });', neu: 'await emb.init({ nurVomGeraet: false });' },
  { name: 'Ausschalten trennt nicht', datei: INIT, erwartet: /D ausgeschaltet: getrennt/, alt: 'try { if (window.SbkimNostrRelay) SbkimNostrRelay.close(); } catch (e) {}\n    netzMerken(false);', neu: 'netzMerken(false);' },
  { name: 'Lesen wartet nicht auf die Anlage einer Ablage (Stand 921c02f)', erwartet: /A Speicher des Netzes/, teile: [{ datei: 'sbkim/01_storage.js', alt: '    dbPromise = waiting;\n', neu: '    dbPromise = null;\n' }, { datei: 'sbkim/01_storage.js', alt: 'if (!isVersionRace(err) || nr >= MAX_VERSUCHE) throw err;', neu: 'throw err;' }] },
  { name: 'zwei Bausteine legen je einen Schlüssel an (Stand 921c02f)', erwartet: /A Kennung gleichzeitig/, teile: [{ datei: 'sbkim/02_spore.js', alt: 'var running = creating.get(slotKey);', neu: 'var running = null;' }, { datei: 'sbkim/02_spore.js', alt: 'return there ? undefined : row;', neu: 'return row;' }] },
  { name: 'zerrissene Kennung bleibt', datei: 'sbkim/02_spore.js', erwartet: /A schon zerrissene/, alt: 'return await matchSporeToKey(slotKey, stored.sporeJson);', neu: 'return stored.sporeJson;' },
  { name: 'Bestand mit eigenem Netz geht aus', datei: INIT, erwartet: /E Bestand/, alt: '=== null && eigenesNetzGespeichert()) window', neu: '=== null && false) window' },
];
const teile = (f) => [...(f.teile || [{ datei: f.datei, alt: f.alt, neu: f.neu }]), ...(f.zusatz ? [f.zusatz] : [])];
let tot = 0;
for (const f of FAELLE) for (const t of teile(f)) if (readFileSync(join(WURZEL, t.datei), 'utf8').split(t.alt).length !== 2) { tot++; console.log('  ✗ toter Anker: ' + f.name + ' · ' + t.datei); }
console.log(`${FAELLE.length} Fälle · ${tot} tote Anker`);
if (process.env.NUR_ANKER || tot) process.exit(tot ? 1 : 0);
const lauf = (w) => new Promise((ja) => { const p = spawn(process.execPath, [join(WURZEL, 'tests/smoke_netz_schalter.mjs')], { env: { ...process.env, BLP_WURZEL: w } }); let aus = ''; p.stdout.on('data', (d) => { aus += d; }); p.stderr.on('data', (d) => { aus += d; });
  const uhr = setTimeout(() => p.kill(), 240000); p.on('close', (status) => { clearTimeout(uhr); ja({ status, aus }); }); });
let gefangen = 0, durch = 0;
const wahl = FAELLE.filter((f) => !process.env.NUR || new RegExp(process.env.NUR).test(f.name)), liste = [...wahl];
await Promise.all(Array.from({ length: Number(process.env.GLEICHZEITIG) || 3 }, async () => {
  for (let f; (f = liste.shift());) {
    const d = mkdtempSync(join(tmpdir(), 'gp-netz-')); for (const o of ['src', 'sbkim', 'assets', 'apps', 'index.html', 'version.json', 'manifest.webmanifest']) try { cpSync(join(WURZEL, o), join(d, o), { recursive: true }); } catch { /* nicht überall da */ }
    for (const t of teile(f)) { const p = join(d, t.datei); writeFileSync(p, readFileSync(p, 'utf8').replace(t.alt, () => t.neu)); }
    const r = await lauf(d); rmSync(d, { recursive: true, force: true });
    const rotZeilen = r.aus.split('\n').filter((z) => z.includes('✗ ROT')).map((z) => z.trim().slice(0, 150));
    if (r.status === 1 && rotZeilen.some((z) => f.erwartet.test(z))) { gefangen++; console.log('  ✓ gefangen: ' + f.name); }
    else { durch++; console.log('  ✗ durchgerutscht: ' + f.name + ' (Rückgabe ' + r.status + ')\n      ' + rotZeilen.join('\n      ')); }
  }
}));
console.log(`\n${gefangen} gefangen · ${durch} durchgerutscht`);
process.exitCode = durch ? 1 : 0;
