// tools/native/tresor-anschluss-pruefen.mjs — liest den Tresor-Anschluss beider Hüllen im Quelltext (26.12.2026, docs/TRESORORDNER.md „Halbes Inhaltsverzeichnis“):
// Heilen nur zusammen mit dem Hinweis in jeder Antwort, Zusatz im Passwort-Fenster, ein Arbeits-Thread. Teil von test-native.mjs; allein: node tools/native/tresor-anschluss-pruefen.mjs
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** Liefert [Name, gut, Hinweis] je Prüfung. */
export function tresorAnschluss(root) {
  const aus = [], ok = (name, gut, info) => aus.push([name, !!gut, info]), lies = (p) => readFileSync(join(root, p));
  const P = lies('android/app/src/main/java/de/familyprojekt/bookledgerpro/BlpTresorPlugin.java').toString('utf8'), W = lies('windows/engine/src/DesktopTresor.java').toString('utf8'), D = lies('windows/engine/src/DesktopService.java').toString('utf8');
  const auf = (t) => (t.match(/=\s*TresorOrdner\.mitHauptschluessel\(|offen\s*=\s*t;/g) || []).length, heil = (t) => (t.match(/offen\.heilenErlauben\(\);/g) || []).length;
  ok('Tresor: nach jedem Öffnen heilenErlauben (Passwort und gemerkt), Android und Windows', auf(P) === 2 && heil(P) === 2 && auf(W) === 2 && heil(W) === 2, [auf(P), heil(P), auf(W), heil(W)].join());
  const teil = P.slice(P.indexOf('// ---------- Zustand ----------'), P.indexOf('„Wohin sicherst du?“ (Klaus 2026-12-03')), antworten = teil.split('\n').filter((z) => /call\.resolve\(/.test(z) && !/startActivity|catch \(IOException abgewiesen/.test(z));
  const roh = antworten.filter((z) => !/call\.resolve\((zustandJetzt\(\)|mitHinweisen\(z\)|abgebrochen\(\)|z|new JSObject\(\)\.put\("(weg", weg|gewaehlt", false)\))\)/.test(z));
  ok('Tresor (Android): jede Antwort trägt die Hinweise (antworten/zustandJetzt), Ausnahme nur Abbrechen und Starten anderer Apps', antworten.length > 10 && roh.length === 0 && /return mitHinweisen\(z\);\n {4}\}/.test(P), roh.join(' | ').slice(0, 300));
  ok('Tresor (Windows): die Hinweise hängen zentral an jeder Antwort', /JSONObject z=ausfuehren\(method,o\);[\s\S]{0,200}offen\.alleHinweise\(\)/.test(W));
  const text = (t, n) => (new RegExp(n + '\\s*=\\s*"([^"]+)"').exec(t) || [])[1];
  ok('Tresor: falsches Passwort ist ein neuer Versuch mit Zusatz zum halben Platz, gleicher Wortlaut in beiden Hüllen', !!text(P, 'HALBER_PLATZ') && text(P, 'HALBER_PLATZ') === text(W, 'HALBER_PLATZ') && text(P, 'PASST_NICHT') === text(W, 'PASST_NICHT')
    && (P.match(/setText\(passtNicht\(/g) || []).length === 2 && /mitHalbemPlatz\(e\)/.test(P) && /falsch\.halberPlatz/.test(W));
  ok('Tresor: Arbeit nur in einem Thread (Android PluginWorker „tresor“, Windows „blp-tresor“)', /new PluginWorker\("tresor"\)/.test(P) && /Executors\.newSingleThreadExecutor\(r->\{Thread t=new Thread\(r,"blp-tresor"\)/.test(D) && /case "BlpTresor" -> imTresor\(/.test(D));
  ok('Tresor: fehlt der Schlüssel des eigenen Fachs, geht der Tresor trotzdem auf (Android über TresorEinrichtung.eigenesFach, bei jedem Öffnen)', (P.match(/fachProblem = TresorEinrichtung\.eigenesFach\(/g) || []).length === 3 && /put\("fachProblem", fachProblem\)/.test(P) && !/fachAnlegen\(Fach\.BOOKLEDGER\.slug\)/.test(P));
  ok('Tresor (Android): Passwort-Fenster belegen ihren Knopf im selben Zug wie das Zeigen (ein sehr früher Tipp schließt es sonst ohne Antwort)', !/\.setOnShowListener\(/.test(P) && (P.match(/d\.show\(\);[^\n]*\n\s*d\.getButton\(AlertDialog\.BUTTON_POSITIVE\)\.setOnClickListener\(/g) || []).length === 3);
  ok('Tresor: liegt die Schlüsseldatei wieder da, nimmt der Zustand den Hinweis weg (Android und Windows)', /if \(!fachProblem\.isEmpty\(\)\) try \{ fachProblem = TresorEinrichtung\.eigenesFach\(offen\); \}/.test(P) && /if\(!fachProblem\.isEmpty\(\)\)try\{fachProblem=eigenesFach\(offen\);\}/.test(W));
  ok('Der gestellte Probe-Speicher steht nur im Prüf-Bau', existsSync(join(root, 'android/app/src/debug/AndroidManifest.xml')) && !/ProbeSpeicher/.test(lies('android/app/src/main/AndroidManifest.xml').toString('utf8')));
  return aus;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const alle = tresorAnschluss(join(dirname(fileURLToPath(import.meta.url)), '..', '..'));
  for (const [name, gut, info] of alle) console.log(gut ? '  ✓ ' + name : '  ✗ ROT: ' + name + (info ? '  — ' + info : ''));
  process.exit(alle.every((x) => x[1]) ? 0 : 1);
}
