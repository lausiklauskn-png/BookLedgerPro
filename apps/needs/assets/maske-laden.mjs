// Die Maske der Familienakte (vendor/maske/, byte-gleich mit Pin) für den Bauauftrag bereitstellen (29.12.2026).
// Die App läuft in klassischen Skripten, die Maske ist ein Modul: darum dieser Anschluss. Fehlt sie, entsteht kein Bauauftrag (assets/kern/bauauftrag.js).
import { maskieren, leckSuchen, listeMitTrenner, MARKE } from "../vendor/maske/maske.mjs";

const WN = globalThis.WN = globalThis.WN || {};
// Spaltenüberschriften, die die Quelle manchmal für einen Namen hält („Kunden-Nr.“ hinter einem Tabulator): Dann fehlte ihr die Spalte, und die Nummer darunter bliebe lesbar.
const KOPFWORT = ["Kundennummer", "Kundennr", "Kundennr.", "Kunden-Nr", "Kunden-Nr."];
/** „Anschrift: ‹aa›“: Verdeckt die Maske einen fertigen Platzhalter noch einmal, stünde einer im anderen und käme nicht zurück. Der innere bleibt, was daneben
 *  steht, bekommt einen eigenen. */
function entschachteln(text, map) {
  const m = { ...map }; let t = text;
  for (const [k, w] of Object.entries(map)) {
    if (!/‹[a-z]{2}›/.test(w)) continue;
    delete m[k]; const art = /^⟦(\w+)-/.exec(k)[1]; let nr = Math.max(0, ...Object.keys({ ...map, ...m }).map((x) => (new RegExp(`^⟦${art}-(\\d+)⟧$`).exec(x) || [])[1] | 0));
    t = t.split(k).join(w.split(/(‹[a-z]{2}›)/).map((s) => {
      if (/^‹/.test(s) || !/[\p{L}\p{N}]/u.test(s)) return s;
      const [, vor, kern, nach] = /^([^\p{L}\p{N}]*)([\s\S]*?)([^\p{L}\p{N}]*)$/u.exec(s), da = Object.keys(m).find((x) => m[x] === kern && x.startsWith("⟦" + art + "-")) || `⟦${art}-${++nr}⟧`; m[da] = kern; return vor + da + nach;
    }).join(""));
  }
  return { text: t, map: m };
}

/** Hinter „Familienstand:“ oder „Anschrift:“ schreibt die Maske manchmal nur „(verdeckt)“, ohne Platzhalter: Das käme nie zurück. Hier bekommt der Wert einen
 *  eigenen Platzhalter ⟦ANGABE-1⟧, und ein fertiger Platzhalter bleibt stehen. Ist der Wert nicht zu finden, geht nichts hinaus. */
function verdecktMerken(vorher, text, map) {
  const W = "(verdeckt)"; if (!text.includes(W)) return { text, map };
  const alt = vorher.split("\n"), neu = text.split("\n"), m = { ...map }; if (alt.length !== neu.length) throw new Error("nicht zuzuordnen");
  let nr = Math.max(0, ...Object.keys(m).map((x) => (/^⟦ANGABE-(\d+)⟧$/.exec(x) || [])[1] | 0));
  return { text: neu.map((z, i) => { let ab = 0, schutz = 0;
    for (let p; (p = z.indexOf(W, ab)) >= 0 && schutz++ < 50;) {
      const feld = (/[^:|;\t]*[:|;\t][ \t]*$/.exec(z.slice(0, p)) || [""])[0], start = feld ? alt[i].indexOf(feld) : -1, danach = z.slice(p + W.length), ende = danach ? alt[i].lastIndexOf(danach) : alt[i].length;
      if (start < 0 || ende < start + feld.length) throw new Error("nicht zuzuordnen");
      const wert = alt[i].slice(start + feld.length, ende); if (wert === W) { ab = p + W.length; continue; }
      let hin = wert; if (/[\p{L}\p{N}]/u.test(wert.replace(/‹[a-z]{2}›/g, ""))) { hin = Object.keys(m).find((x) => m[x] === wert && x.startsWith("⟦ANGABE-")) || `⟦ANGABE-${++nr}⟧`; m[hin] = wert; }
      z = z.slice(0, p) + hin + danach; ab = p + hin.length;
    }
    return z; }).join("\n"), map: m };
}

/** Verdeckt einen Text. personen = bekannte Namen, map = Zuordnung Platzhalter → Klartext (wird nicht verändert). @returns {{text:string, map:object}} */
WN.maske = function (P, text, personen, map) {
  // „Größe“ und „Rückennummer“ neben „Name“ gehören zu Trikots, also zu Personen; die Quelle hält „Größe“ für ein Zeichen, dass Waren aufgezählt werden.
  // („Name | Menge“ bleibt der Quelle überlassen, das sind meist Waren.)
  const liste = listeMitTrenner(text.replace(/^(?=.*(?<!\p{L})(?:Name|Vorname|Nachname|Spieler|Teilnehmer)(?!\p{L})).*$/gimu, (z) => z.replace(/(?<!\p{L})(?:\p{L}*[Gg]röße|Rückennummer)(?!\p{L})/gu, "Klasse"))), r = maskieren(P, text, { personen: [...personen, ...liste.filter((n) => /\s/.test(n))], stellen: [], nieVerdecken: KOPFWORT }, map);
  if (r.schonPseudonymisiert) throw new Error("nicht verdeckt");
  const v = verdecktMerken(text, r.text.startsWith(MARKE) ? r.text.slice(MARKE.length).replace(/^\n/, "") : r.text, r.map);
  return entschachteln(v.text, v.map);
};
/** Steht ein Klartext aus der Zuordnung noch als ganzes Wort im Text? */
WN.maske.leck = leckSuchen;
