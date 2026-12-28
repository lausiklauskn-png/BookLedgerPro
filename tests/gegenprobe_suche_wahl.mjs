// tests/gegenprobe_suche_wahl.mjs — jeder eingebaute Fehler der Belegsuche muss seine EIGENE rote Zeile werfen (smoke_suche_wahl.mjs, smoke_modell_ablage.mjs, run.mjs).
//   node tests/gegenprobe_suche_wahl.mjs        alle Fälle, drei nebeneinander, Zeitmessungen einzeln (Wegwerf-Kopien) · NUR_FALL="Finger" · NUR_ANKER=1
import { cp, readFile, writeFile, rm, mkdtemp, symlink, readdir } from 'node:fs/promises';
import { join, dirname, resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
const WURZEL = resolve(dirname(fileURLToPath(import.meta.url)), '..'), D = 'src/ui/views/documents.js', B = 'src/domain/belegsuche.js', E = 'src/sbkim/embed.js', S = 'src/ui/spracherkennung.js';
// [Name, Datei, Anker, Ersatz, Teil der Browser-Probe oder 'run', Stück der erwarteten roten Zeile, wahlweise [Datei in src, Anker, Ersatz] einer zweiten Sicherung]
const FAELLE = [
  ['alter Stand: Alltagswörter unbekannt', B, 'const n = normalisieren(frage), { gruppen, rest } = alltagsFrage(n);', 'const n = normalisieren(frage), gruppen = [], rest = n;', 'A', 'Arbeitsunfähigkeitsbescheinigung steht oben'],
  ['beiläufige Nennung gilt als klar', B, 'n === \'art\' ? 3 : anderes ? 0 :', 'n === \'art\' ? 3 : anderes ? 2 :', 'run', 'Gehaltsabrechnung nur beiläufig'],
  ['„ich suche meine“ ist Pflicht', B, 'alle.filter((w) => !BEIWERK.has(w))', 'alle.slice()', 'run', 'Beiwerk der Frage'],
  ['alter Stand: Wörter immer vor Bedeutung', B, 'klar.length || schwach ?', 'true ?', 'run', 'die drei Nächsten nach Bedeutung stehen davor'],
  ['klarer Worttreffer verliert gegen die Nähe', B, 'klar.length || schwach ?', 'schwach ?', 'run', 'klarer Worttreffer'],
  ['Treffer doppelt', B, 'if (da.has(k)) return false;', '', 'run', 'steht einmal da'],
  ['reine Nummer sucht nach Bedeutung', B, 'f.gruppen.length > 0 || f.woerter.some((w) => /\\p{L}{3}/u.test(w))', 'true', 'A', 'bei einer reinen Nummer kein Angebot'],
  ['kein Angebot, solange aus', D, "anbieten: s.bedeutungssuche !== 'an' && brauchtBedeutung(f)", 'anbieten: false', 'A', 'solange aus'],
  ['ab Werk automatisch', 'src/state.js', "bedeutungEinordnen: 'selbst'", "bedeutungEinordnen: 'auto'", 'B', 'ab Werk'],
  ['„Selbst“ ordnet trotzdem von selbst ein', D, "&& getSettings().bedeutungEinordnen === 'auto';", ';', 'B', 'beim Öffnen startet nichts'],
  ['„Selbst“: ein Tipp gilt für immer', D, 'ziel.replaceChildren(); bedeutungStarten(undefined, { laden })', "ziel.replaceChildren(); updateSettings({ bedeutungEinordnen: 'auto' }, { still: true }); bedeutungStarten(undefined, { laden })", 'B', 'ein neuer Beleg wartet wieder'],
  ['„Automatisch“ tut nichts', D, "=== 'an') { if (vonSelbst()) setTimeout(() => stillEinordnen().catch(() => {}), 0); else", "=== 'an') { if (vonSelbst()) {} else", 'C', 'kommen still dazu'],
  ['ruht nicht beim Tippen', D, 'if (warten) await warten(); else', 'if (false) {} else', 'C', 'solange jemand tippt'],
  ['Suchen lädt das Modell ungefragt', D, "if (wo === 'da') { const vorher", 'if (true) { const vorher', 'F', 'weder Öffnen noch Suchen'],
  ['Öffnen lädt das Modell ungefragt', D, "if (wo !== 'da') { modellAnbieten(wo); return; }", '', 'F', 'weder Öffnen noch Suchen'],
  ['springt unter dem Finger', D, "while (ziel._unten) {", 'while (false) {', 'D', 'mit dem Finger auf der Liste'],
  ['stilles Einordnen nimmt eine Änderung zurück', 'src/domain/documents.js', 'const vektorDaten = await encryptBytesWithKey(key(), enc.encode(JSON.stringify(liste)));', "const alt = await fileGet(id); alt.vektorDaten = await encryptBytesWithKey(key(), enc.encode(JSON.stringify(liste))); alt.vektorAnzahl = liste.length; alt.vektorZerlegung = zerlegung; await filePut(alt); return { id, vektorAnzahl: liste.length, vektorZerlegung: zerlegung }; const vektorDaten = 0;", 'C', 'eine Änderung am Beleg'],
  ['Belegliste ohne eigene Ebene: 500 Zeilen werden neu gemalt', 'assets/app.css', '.beleg-liste-karte:not([data-menue-offen]) { will-change: transform; }', '', 'D', '506 Belege'],
  ['Frage: mehr als fünf Belege gehen hinaus', B, 'export const FRAGE_BELEGE_MAX = 5;', 'export const FRAGE_BELEGE_MAX = 9;', 'frage', 'höchstens 5 Belege'],
  ['Frage: Belege der vorigen Suche', D, "for (let i = 0; i < 4 && _letzteFrage !== f && _neuSuchen; i++) { _frage = frage; await _neuSuchen(); }\n  if (_letzteFrage !== f) return;", '', 'frage', 'gehören zur neuen Frage'],
  ['Frage: alte Vorschau bleibt sendbar', D, 'ziel.replaceChildren();   // die Vorschau der vorigen Frage weg', '// die Vorschau der vorigen Frage weg', 'frage', 'Vorschau zeigt genau sie'],
  ['Frage: alter Stand, Bedeutung vor klaren Treffern', B, '...wort.filter((y) => y.stufe >= KLAR), ...bed', '...bed', 'run', 'ein klarer Worttreffer ist dabei'],
  // „nicht erreichbar“ ist nicht „fehlt“ (smoke_modell_ablage.mjs)
  ['Karte abgezogen gilt als „Modell fehlt“', S, "if (!await ablageErreichbar()) return 'zu';", '', 'ablage', 'B Karte abgezogen'],
  ['Karte abgezogen: Laden aus dem Netz ohne Frage', E, "throw Object.assign(new Error('Die Ablage", "if (false) throw Object.assign(new Error('Die Ablage", 'ablage', 'B … „Nachsehen“ lädt nichts',
    [D, "if (wo !== 'da') { modellAnbieten(wo, noch); return; }", '']],   // seit 0.1.38 sieht auch die Ansicht vorher nach: beide Sicherungen weg
  ['Karte abgezogen stellt „Auf dem Gerät“ auf Google um', S, 'if (ers) { e.stufe = ers; await wahlSichern(e); } }', "if (ers) e.stufe = ers; else e.weg = 'google'; await wahlSichern(e); }", 'ablage', 'M Modell gelöscht'],
  ['ohne Modell hört still Google', S, "throw Object.assign(new Error('Keine Stufe da')", "return null; throw Object.assign(new Error('Keine Stufe da')", 'ablage', 'nichts an Google'],
  ['„Diesmal Google“ gilt für immer', 'src/ui/mikro.js', 'const mitGoogle = diesmal; diesmal = false;', 'const mitGoogle = diesmal;', 'ablage', 'danach wieder nichts von selbst'],
  ['„Diesmal Google“ stellt die Wahl um', 'src/ui/mikro.js', "() => { diesmal = true; knopf.click(); }", "async () => { diesmal = true; await updateSettings({ spracherkennung: { weg: 'google' } }, { still: true }); knopf.click(); }", 'ablage', 'die Wahl bleibt'],
  ['abgezogene Karte heißt „kein Modell“', S, "grund: ab.zu ? 'zu' : 'fehlt'", "grund: 'fehlt'", 'ablage', 'M Karte abgezogen'],
  ['Satz läuft aus dem Bild', 'assets/app.css', "white-space: normal; width: min(20rem, calc(100vw - 3rem)); }", 'white-space: nowrap; }', 'ablage', 'ganz im Bild'],
  ['Karte wieder da, nichts geht weiter', D, "document.visibilityState !== 'visible' || !_ablageZu", "true || !_ablageZu", 'ablage', 'C Karte wieder drin'],
  ['„Neu laden“ sieht nur nach', D, 'onClick: () => los(true)', 'onClick: () => los(false)', 'ablage', '„Neu laden“ ist'],
  ['Freigabe weg gilt als „fehlt“', S, "return da_ ? 'zu' : '';", "return '';", 'ablage', 'D Ordner nicht mehr freigegeben'],
  ['leere Prüfsumme löscht das gute Modell', S, "if (!h) throw new Error('Ablage nicht erreichbar');", '', 'ablage', 'E Karte wackelt'],
  ['gelöschtes Modell bleibt „nicht erreichbar“', S, "if (!await ablageErreichbar()) return 'zu';", "return 'zu';", 'ablage', 'F Ordner da'],
  ['neue Fassung räumt das Modell weg', 'sw.js', 'k.startsWith(VORRAT_PRAEFIX) && k !== CACHE_NAME', 'k !== CACHE_NAME', 'ablage', 'H Neue Fassung'],
  ['„Überall suchen“ lädt das Modell ungefragt', E, "if (wo !== 'da') throw", 'if (false) throw', 'tresorfund', 'nichts wird aus dem Netz geladen'],
  ['Tresorordner lädt das Modell ungefragt', E, "if (wo !== 'da') throw", 'if (false) throw', 'tresorordner', 'lädt nichts aus dem Netz'],
  ['„Überall suchen“ verschweigt es', 'src/ui/views/sbkimsuche.js', 'ohneBedeutung.textContent = bedeutungGrund(e);', '', 'tresorfund', 'ein Satz sagt'],
  ['Stopp genau beim Ende: Google hört zu', 'src/ui/mikro.js', 'if (!start && !aktiv && !aufnahme) return;', '', 'sprache', 'Google hört danach nicht zu'],
  // Bauregel Bedeutungssuche (smoke_vektoren.mjs)
  ['„Einordnen“ lädt das fehlende Modell ungefragt', D, "if (wo !== 'da') { modellAnbieten(wo, noch); return; }", '', 'F', '„Einordnen“ ohne Modell lädt nicht'],
  ['Neustart rechnet alles neu', B, '(!meta.vektorAnzahl ||', '(true ||', 'vektoren', 'eingeordnet: „bereit“'],
  ['anderes Modell wird mitverglichen', D, 'if (!gleichesModell(b)) return [];', '', 'vektoren', 'nie mit dem heutigen verglichen'],
  ['anderes Modell fällt nicht auf', B, ' || !gleichesModell(meta)));', '));', 'vektoren', 'Vektoren eines anderen Modells'],
  ['Bestand ohne Kennung wird neu gerechnet', B, '((meta && meta.vektorModell) || MODELL_KENNUNG)', '(meta && meta.vektorModell)', 'vektoren', 'Bestand ohne Kennung'],
  ['beschädigter Vektor wird benutzt', 'src/domain/documents.js', 'l.every((s) => s && vektorGut(s.vec)) ? l : []', 'l.length ? l : []', 'vektoren', 'falsche Länge: verworfen'],
  ['beschädigter Vektor wird nie neu gerechnet', D, '_kaputt.add(b.id);', '', 'vektoren', 'bietet das Einordnen an'],
  ['gescheiterte Belege zählt niemand', D, "  if (fehl) {", '  if (false) {', 'vektoren', 'einer scheitert'],
  ['alle gescheitert, trotzdem kein Fehler', D, "fehl === mitText.length ? 'fehler' : 'wartet'", "'wartet'", 'vektoren', 'alle scheitern'],
  ['nach dem Hängen kein zweiter Versuch', D, '    if (!zeitAus(e)) throw e;\n    _embedder = null;', '    throw e;', 'vektoren', 'hängt es einmal'],
  ['keine Frist: wartet endlos', E, 'mitWachfrist(FRISTEN.text, () => fn(s))', 'fn(s)', 'vektoren', 'hängt es einmal'],
  ['Uhr läuft im Standby weiter', E, "if (typeof document === 'undefined' || document.visibilityState !== 'hidden') rest -= teil;", 'rest -= teil;', 'vektoren', 'ruht die Uhr'],
  ['Speicher voll verschluckt', D, '    if (!/quota/i.test(`${e && e.name} ${e && e.message}`)) throw e;', '    throw e;', 'vektoren', 'Speicher voll'],
  ['Vektoren liegen in der Sicherung', 'src/core/db.js', 'f.map(ohneVektoren)', 'f', 'vektoren', 'aber keine Vektoren'],
  ['rechnet am Stück', D, 'if (performance.now() - seit > 24)', 'if (false)', 'D', '506 Belege'],
];
const PROBEN = { frage: 'smoke_frage_auswahl.mjs', tresorfund: 'smoke_tresorfund.mjs', tresorordner: 'smoke_tresorordner.mjs', sprache: 'smoke_spracherkennung.mjs', vektoren: 'smoke_vektoren.mjs' };
async function kopie(f) {
  const ziel = await mkdtemp(join(tmpdir(), 'blp-such-'));
  for (const e of await readdir(WURZEL)) if (!['src', 'tests', 'assets', '.git', f[1]].includes(e)) await symlink(join(WURZEL, e), join(ziel, e));
  for (const o of ['src', 'tests', 'assets']) await cp(join(WURZEL, o), join(ziel, o), { recursive: true });
  if (!f[1].includes('/')) await cp(join(WURZEL, f[1]), join(ziel, f[1]));
  const s = await readFile(join(ziel, f[1]), 'utf8'), n = s.split(f[2]).length - 1; if (n !== 1) throw new Error('Anker ' + n + '-mal');
  await writeFile(join(ziel, f[1]), s.replace(f[2], () => f[3]));
  if (f[6]) { const p = join(ziel, f[6][0]), z = await readFile(p, 'utf8'), m = z.split(f[6][1]).length - 1; if (m !== 1) throw new Error('zweiter Anker ' + m + '-mal'); await writeFile(p, z.replace(f[6][1], () => f[6][2])); }
  return ziel;
}
const laufen = (args, env) => new Promise((r) => { let aus = ''; const p = spawn(process.execPath, args, { env: { ...process.env, FOTOS: '', ...env }, timeout: 240000 }); p.stdout.on('data', (d) => aus += d); p.stderr.on('data', (d) => aus += d); p.on('close', () => r(aus)); });
const nur = process.env.NUR_FALL || '', liste = FAELLE.filter((f) => !nur || f[0].includes(nur)); let gut = 0, schlecht = 0;
async function reihe() {
  for (let f; (f = liste.shift());) {
    // BookLedger Basic hat keinen Tresorordner: diese Proben überspringen sich dort selbst, ein Fehler kann nichts auslösen
    if (['tresorfund', 'tresorordner'].includes(f[4]) && !existsSync(join(WURZEL, 'native/pro-ueberall.js'))) { console.log('ÜBERSPRUNGEN    ' + f[0] + ' — nur in der Pro-App'); continue; }
    let ziel; try { ziel = await kopie(f); } catch (e) { schlecht++; console.log('TOTER ANKER     ' + f[0] + ' — ' + e.message); continue; }
    if (process.env.NUR_ANKER) { gut++; await rm(ziel, { recursive: true, force: true }); continue; }
    const aus = await laufen(f[4] === 'run' ? [join(ziel, 'tests/run.mjs')] : f[4] === 'ablage' ? [join(ziel, 'tests/smoke_modell_ablage.mjs')] : PROBEN[f[4]] ? [join(ziel, 'tests/' + PROBEN[f[4]])] : [join(ziel, 'tests/smoke_suche_wahl.mjs')], { BLP_WURZEL: ziel, TEIL: f[4] });
    await rm(ziel, { recursive: true, force: true });
    const rote = aus.split('\n').filter((z) => /✗/.test(z)), da = rote.some((z) => z.includes(f[5]));
    if (da) gut++; else schlecht++;
    console.log((da ? 'gefangen        ' : rote.length ? 'STOLPERT        ' : 'DURCHGERUTSCHT  ') + f[0] + (da ? '' : ' — ' + (rote[0] || aus.slice(-200)).replace(/\s+/g, ' ').trim().slice(0, 300)));
  }
}
// Teil D misst Zeiten: diese Fälle laufen danach allein, sonst wäre auch ein gesunder Stand rot
const messen = liste.filter((f) => f[4] === 'D'); for (const f of messen) liste.splice(liste.indexOf(f), 1);
await Promise.all([reihe(), reihe(), reihe()]); liste.push(...messen); await reihe();
console.log(`\n${gut} gefangen · ${schlecht} nicht`); process.exit(schlecht ? 1 : 0);
