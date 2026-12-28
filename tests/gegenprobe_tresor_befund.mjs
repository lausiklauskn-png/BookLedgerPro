// tests/gegenprobe_tresor_befund.mjs — jeder eingebaute Fehler am Hinweis zum halben Inhaltsverzeichnis muss seine EIGENE rote Zeile werfen.
//   node tests/gegenprobe_tresor_befund.mjs        Wegwerf-Kopien; NUR_FALL="Zeile"
// 'web' = smoke_tresor_befund.mjs · 'motor' = windows/engine/test.mjs (Java) · 'hülle' = tools/native/tresor-anschluss-pruefen.mjs. Am Emulator: tools/native/tresor-befund-geraet.sh.
import { cp, readFile, writeFile, rm, mkdtemp, symlink, readdir } from 'node:fs/promises';
import { join, dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
const WURZEL = resolve(dirname(fileURLToPath(import.meta.url)), '..'), N = 'native/blp-native.js', F = 'src/ui/tresorBefund.js', W = 'windows/engine/src/DesktopTresor.java', P = 'android/app/src/main/java/de/familyprojekt/bookledgerpro/BlpTresorPlugin.java';
const FAELLE = [
  ['Brücke verwirft den Hinweis', N, 'p.then(melden)', 'p', 'web', 'das Fenster erscheint'],
  ['nur zwei Anfragen werden angesehen', N, 'p.then(melden)', "(/^(zustand|verzeichnis)$/.test(name) ? p.then(melden) : p)", 'web', 'neun weitere Wege'],
  ['Fenster kommt bei jeder Antwort', F, '!gezeigt.has(h.schluessel) && !gesehen().includes(h.schluessel)', 'true', 'web', 'kommt nicht wieder'],
  ['Merker fehlt nach dem Neustart', F, 'localStorage.setItem(MERK,', 'void (', 'web', 'auch nach einem Neustart nicht'],
  ['schon beim Zeigen als gesehen gemerkt', F, "    gezeigt.add(h.schluessel);", "    gezeigt.add(h.schluessel); localStorage.setItem(MERK, JSON.stringify([h.schluessel]));", 'web', 'gilt es nicht als gesehen'],
  ['Hinweis fällt ins eben geschlossene Fenster', F, 'overlay.remove(); document', 'setTimeout(() => overlay.remove(), 0); return document', 'web', 'neuer Hinweis genau beim Schließen'],
  ['fragt von selbst nach', F, "  texte.appendChild(el('p', { 'data-befund-stand'", "  suchen(); texte.appendChild(el('p', { 'data-befund-stand'", 'web', 'keine eigene Anfrage'],
  ['Zeile nennt auch den eigenen Stand', F, "&& !h.beiseite && h.schreiber !== 'bookledgerpro'", '', 'web', 'eine Zeile nennt die andere App'],
  ['Zeile bleibt für immer stehen', N, "(befundGalt && typeof r.offen === 'boolean')", 'false', 'web', 'ist sie weg'],
  ['fremde Datei lässt sich senden', F, 'if (auftrag && !unlesbar)', 'if (!unlesbar)', 'web', 'nur die eigene hat'],
  ['noch einmal senden unter neuer Kennung', 'src/core/proVerbund.js', 'tresor.uebergabeSenden(a.vaultId, v,', "tresor.uebergabeSenden(a.vaultId, { ...v, id: v.id + '-2' },", 'web', 'dieselbe Kennung'],
  ['Fenster lädt nicht und niemand sagt es', N, 'if (hat) hinweis(', 'if (false) hinweis(', 'web', 'ein Satz am Rand'],
  ['Satz am Rand fängt den Tipp ab', N, ';pointer-events:none', '', 'web', 'fängt keinen Tipp ab'],
  ['Windows: Antworten ohne alleHinweise', W, 'offen.alleHinweise()', 'new ArrayList<Map<String,Object>>()', 'motor', 'die Antwort trägt den Hinweis'],
  ['Windows: Heilen nicht erlaubt (Passwort)', W, 'offen=t;\n        offen.heilenErlauben();', 'offen=t;', 'motor', 'TRESOR_BESCHAEDIGT'],
  ['Windows: Heilen nicht erlaubt (gemerkt)', W, 'haupt);\n            offen.heilenErlauben();', 'haupt);', 'motor', 'TRESOR_BESCHAEDIGT'],
  ['Windows: falsches Passwort beendet', W, 'grund=PASST_NICHT+(falsch.halberPlatz?HALBER_PLATZ:"");continue;', 'throw falsch;', 'motor', 'TRESOR_PASSWORT_FALSCH'],
  ['Windows: halber Platz wird verschwiegen', W, 'falsch.halberPlatz?HALBER_PLATZ:""', '""', 'motor', 'Halber Passwort-Platz'],
  ['Windows: mehrere Threads am Tresor', 'windows/engine/src/DesktopService.java', 'imTresor(()->tresor.call(method,o))', 'tresor.call(method,o)', 'motor', 'in demselben Thread'],
  ['Windows: fehlende Schlüsseldatei sperrt aus', W, 'if(!SCHLUESSEL_FEHLT.equals(e.getMessage()))throw e;', 'if(true)throw e;', 'motor', 'TRESOR_FACH_SCHLUESSEL_FEHLT'],
  ['Windows: Hinweis bleibt nach dem Zurücklegen', W, 'if(!fachProblem.isEmpty())try{fachProblem=eigenesFach(offen);}', 'if(false)try{fachProblem=eigenesFach(offen);}', 'motor', 'nimmt den Hinweis weg'],
  ['Android: Hinweis bleibt nach dem Zurücklegen', P, 'if (!fachProblem.isEmpty()) try', 'if (false) try', 'hülle', 'nimmt der Zustand den Hinweis weg'],
  ['Windows: fehlende Schlüsseldatei wird verschwiegen', W, 'throw e;return SCHLUESSEL_FEHLT;', 'throw e;return "";', 'motor', 'Schlüsseldatei fehlt'],
  ['Ansicht verschweigt die fehlende Schlüsseldatei', 'src/ui/views/tresorordner.js', 'z.fachProblem ?', 'false ?', 'web', 'nennt den Grund mit Handgriff'],
  ['Android: eine Antwort ohne Hinweise', P, 'antworten(call, new JSObject().put("eintraege", liste)', 'call.resolve(new JSObject().put("eintraege", liste)', 'hülle', 'jede Antwort trägt die Hinweise'],
  ['Android: Knopf erst nach dem Zeigen belegt', P, 'd.show(); // wie oben: Knopf im selben Zug belegen\n            d.getButton', 'd.setOnShowListener(x -> {}); d.show();\n            d.getButton', 'hülle', 'im selben Zug wie das Zeigen'],
  ['Android: gemerkt geöffnet ohne heilenErlauben', P, 'haupt);\n            offen.heilenErlauben();', 'haupt);', 'hülle', 'nach jedem Öffnen heilenErlauben'],
];
async function kopie(f) {
  const ziel = await mkdtemp(join(tmpdir(), 'blp-befund-')), echt = ['src', 'native', 'windows', 'android', 'tools', 'tests'];
  for (const e of await readdir(WURZEL)) if (e !== '.git' && e !== 'www' && !echt.includes(e)) await symlink(join(WURZEL, e), join(ziel, e));
  for (const o of echt) await cp(join(WURZEL, o), join(ziel, o), { recursive: true, filter: (p) => !/node_modules|\/(target|\.gradle)(\/|$)|android\/(app\/)?build(\/|$)/.test(p.slice(WURZEL.length)) });
  const s = await readFile(join(ziel, f[1]), 'utf8'), n = s.split(f[2]).length - 1; if (n !== 1) throw new Error('Anker ' + n + '-mal');
  await writeFile(join(ziel, f[1]), s.replace(f[2], () => f[3])); return ziel;
}
const SKRIPT = { web: 'tests/smoke_tresor_befund.mjs', motor: 'windows/engine/test.mjs', 'hülle': 'tools/native/tresor-anschluss-pruefen.mjs' };
const laufen = (args, env) => new Promise((r) => { let aus = ''; const p = spawn(process.execPath, args, { env: { ...process.env, LC_ALL: 'C.UTF-8', ...env }, timeout: 240000 }); p.stdout.on('data', (d) => { aus += d; }); p.stderr.on('data', (d) => { aus += d; }); p.on('close', () => r(aus)); });
const nur = process.env.NUR_FALL || '', liste = FAELLE.filter((f) => !nur || f[0].includes(nur)); let gut = 0, schlecht = 0;
async function reihe() {
  for (let f; (f = liste.shift());) {
    let ziel; try { ziel = await kopie(f); } catch (e) { schlecht++; console.log('TOTER ANKER     ' + f[0] + ' — ' + e.message); continue; }
    const aus = await laufen([join(ziel, SKRIPT[f[4]])], { BLP_WURZEL: ziel });
    await rm(ziel, { recursive: true, force: true });
    const rote = aus.split('\n').filter((z) => /✗|ROT: |Exception: /.test(z) && !/ 0 ROT/.test(z)), da = rote.some((z) => z.includes(f[5]));
    if (da) gut++; else schlecht++;
    console.log((da ? 'gefangen        ' : rote.length ? 'STOLPERT        ' : 'DURCHGERUTSCHT  ') + f[0] + (da ? '' : ' — ' + (rote[0] || aus.slice(-200)).replace(/\s+/g, ' ').trim().slice(0, 300)));
  }
}
await Promise.all([reihe(), reihe()]);
console.log(`\n${gut} gefangen · ${schlecht} nicht`); process.exit(schlecht ? 1 : 0);
