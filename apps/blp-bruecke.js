/* apps/blp-bruecke.js — Klebstoff von BookLedgerPro in den eingebetteten Apps (Workflow Calculate, Workflow Needs).
   Klaus 2026-10-26: „eins zu eins übernehmen … als Brücke". Die Apps liegen byte-1:1 unter apps/<app>/; diese Datei
   wird nur über die kontrollierte Abweichung in index.html (tools/apps-patch.mjs) VOR jedem Modul der App geladen.
   Sie tut genau acht Dinge, 1 bis 4 nur, wenn die App in BLP eingebettet läuft (sonst kehrt sie dann zurück):
     1. Thema: BLP schickt {typ:'blp-thema', theme, farbe} per postMessage; hier wird data-theme (hell/dunkel, das kennen
        die Apps selbst) und data-blp-farbe (blau · graphit · petrol, apps/blp-thema.css) am <html> der App gesetzt.
     2. Übergabe ohne Sprung: Calculates „An BookLedgerPro" würde die Seite nach …/BookLedgerPro/?uebernahme= schicken —
        im Rahmen hieße das: BLP lädt IN der App. Calculate hat dafür schon den Haken window.__wcSprungAbfangen /
        window.__wcSprung (für seine Proben); hier wird die Adresse stattdessen an BLP gemeldet
        ({typ:'blp-uebernahme', url}) und BLP öffnet die Übergabe wie bisher (Datenvertrag v1).
     3. Bereit-Meldung ({typ:'blp-bereit'}), damit BLP das Thema gleich nachreicht.
     4. Strichsymbole statt Emojis (src/ui/strich.js über den DOM, Sprites von BLP).
     5. KI-Maske (22.12.2026): was Calculate selbst an eine KI schickt, geht vorher durch die Maske von BookLedgerPro
        (src/ai/appMaske.js) mit allen Stammdaten. Ohne sie – auch im eigenen Fenster, dort fehlen die Stammdaten –
        geht nichts hinaus. Dieser Teil läuft darum immer, nicht nur eingebettet.
     6. Impressum und Datenschutz unten in den Einstellungen der App statt in einer Fußzeile (Klaus 23.12.2026; die
        Fußzeile blendet apps/blp-thema.css aus). Läuft ebenfalls immer, sonst wären sie im eigenen Fenster weg.
     7. KI-Richter der Netz-Fenster (Kanon-Module 04/23) aus, wie im Hauptfenster (sbkim/sbkim-init.js, richterAus; 28.12.2026):
        er schickte Frage und Treffer-Titel im Klartext an den Anbieter. Läuft immer; die Zeile blendet apps/blp-thema.css aus.
     8. Sprachmodell nie ungefragt (28.12.2026): „Antwort holen“ im Mycel-Fenster und das Verbinden holten rund 118 MB, ohne zu fragen. Fehlt das Modell
        auf dem Gerät, fragt ein Knopf jetzt vorher, und Einbetten nebenbei holt nichts. Hat die App selbst gefragt (Suche nach Bedeutung), gilt ihr Ja.
   Kein Zugriff auf Daten der App, keine Änderung an ihrem Speicher. Klassisches Skript, kein Modul. */
(function () {
  "use strict";
  // 5. zuerst, noch vor assets/kern/ki-anfrage.js: WC.kiAnfrage bekommt beim Setzen die Maske davor.
  var EIGEN = "Im eigenen Fenster kennt der Angebotsplaner die Stammdaten von BookLedgerPro nicht und kann nicht alles verdecken. Es geht nichts hinaus. Bitte in BookLedgerPro unter Verkauf → Angebotsplaner öffnen.";
  // Produktwörter aus dem mitgelieferten Katalog: „Anfrage Aufkleber“ ist kein Name. Eigene Vorlagen zählen nicht, dort steht oft ein Kunde („Schild Mooskamp“).
  function warenWoerter() {
    var texte = [], WC = window.WC || {}, kat = [WC.START].concat(Object.keys(WC.STARTKATALOGE || {}).map(function (k) { return WC.STARTKATALOGE[k]; }));
    kat.forEach(function (k) { ["materialien", "verfahren", "vorlagen"].forEach(function (f) { ((k && k[f]) || []).forEach(function (x) { texte.push(x.name, x.titelVorgabe); }); }); });
    return texte.filter(function (x) { return typeof x === "string"; }).join(" ").match(/[A-Za-zÄÖÜäöüß]{3,}/g) || [];
  }
  // Name einer Vorlage oder eines Materials, wie er hinausgeht: ohne Personen und Kunden. Ohne Maske (eigenes Fenster) nur die Wörter des mitgelieferten Katalogs.
  var kundenNamen = [];
  function ohnePersonen(name, ersatz) {
    var f = null; try { f = window.parent !== window ? window.parent.BLP_APP_NAME : null; } catch (_e) { f = null; }
    var waren = warenWoerter(), aus = "";
    if (typeof f === "function") aus = f(String(name || ""), kundenNamen, waren);
    else aus = String(name || "").split(/\s+/).filter(function (w) { var k = w.replace(/[^A-Za-zÄÖÜäöüß]/g, ""); return k && waren.indexOf(k) >= 0; }).join(" ");
    return aus || ersatz;
  }
  // Preis-Recherche: Produkt, Verfahren und Material ohne Personen und Kunden. Die App zeigt genau diesen Text vor dem Senden an.
  function rechercheOhnePersonen(R) {
    var vorher = R.auftragsInfo;
    R.auftragsInfo = function () {
      var i = vorher.apply(this, arguments); i.produkt = ohnePersonen(i.produkt, "Produkt"); i.verfahren = i.verfahren ? ohnePersonen(i.verfahren, "") : "";
      i.material = (i.material || []).map(function (m) { return ohnePersonen(m, ""); }).filter(Boolean); return i;
    };
    return R;
  }
  function mitMaske(KI) {
    var vorher = KI.vorbereiten, anfrageVorher = KI.anfrage, auswertenVorher = KI.auswerten, zuletzt = [];
    function merken(v) { zuletzt = zuletzt.filter(function (x) { return x.text !== v.text; }).slice(-9); zuletzt.push({ text: v.text, map: v.map }); return v; }   // die App verdeckt bei jedem Zeichnen neu, die Antwort kommt später
    // Die App setzt nur die Zitate übernommener Positionen zurück. „unklar“ und die verworfenen Zeilen zeigten den Platzhalter („Liefern an ⟦B_ADRESSE-2⟧?“).
    function echt(text, map) {
      var t = String(text == null ? "" : text).replace(/⟦[^⟧]*$/, "…"), P = window.SbkimPseudonym;   // die App kürzt lange Zeilen, auch mitten im Platzhalter
      return P && map ? P.rehydrate(t, map) : t;
    }
    KI.auswerten = function (antwort, verdeckt, kat) {
      var e = auswertenVorher.call(this, antwort, verdeckt, kat), da = zuletzt.filter(function (x) { return x.text === verdeckt; })[0], map = da && da.map;
      if (!e || !map) return e;
      return Object.assign({}, e, { unklar: (e.unklar || []).map(function (u) { return echt(u, map); }), verworfen: (e.verworfen || []).map(function (x) { return Object.assign({}, x, { zeile: echt(x.zeile, map) }); }) });
    };
    KI.anfrage = function (verdeckt, kat) {   // die Liste der Vorlagen geht mit hinaus
      return anfrageVorher.call(this, verdeckt, Object.assign({}, kat, { vorlagen: ((kat && kat.vorlagen) || []).map(function (v) {
        return Object.assign({}, v, { name: ohnePersonen(v.name, "Vorlage"), titelVorgabe: v.titelVorgabe ? ohnePersonen(v.titelVorgabe, "") : v.titelVorgabe }); }) }));
    };
    KI.vorbereiten = function (roh, an, kunden, opt) {
      kundenNamen = (kunden || []).map(function (k) { return k.name; }).filter(Boolean);
      if (window.parent === window) return { fehler: EIGEN };
      var maske = null; try { maske = window.parent.BLP_APP_MASKE; } catch (_e) { maske = null; }
      if (typeof maske !== "function") return { fehler: "Die Maske von BookLedgerPro ist nicht geladen. Es geht nichts hinaus." };
      var namen = [an.absender && an.absender.name, an.kunde && an.kunde.kunde && an.kunde.kunde.name].concat((kunden || []).map(function (k) { return k.name; }), (opt && opt.namen) || []).filter(Boolean);
      var m = maske([an.betreff ? "Betreff: " + an.betreff : "", an.text || ""].filter(Boolean).join("\n\n"), namen, warenWoerter());
      if (m && m.aus) { var a = vorher(roh, an, kunden, opt); return a.fehler ? a : merken(a); }   // Datenschutz „Aus“ in den Einstellungen: wie in der einzelnen App
      if (!m || m.fehler || typeof m.text !== "string") return { fehler: (m && m.fehler) || "Der Text ließ sich nicht sicher verdecken. Es geht nichts hinaus." };
      var v = vorher(roh, { betreff: "", text: m.text, absender: { name: "" }, kunde: null }, [], {});
      if (v.fehler) return v;
      Object.keys(m.map).forEach(function (k) { v.map[k] = m.map[k]; });
      merken(v);
      if (m.fremd) { v.halt = true; v.befunde = v.befunde.concat([{ zeile: 1, kennung: "FREMDE SPRACHE", satz: "Der Text ist überwiegend nicht deutsch. Namen und Anschriften werden darin oft nicht erkannt und gehen dann lesbar hinaus." }]); }
      return v;
    };
    return KI;
  }
  if (/\/apps\/calculate\//.test(location.pathname)) {
    var wc = window.WC = window.WC || {}, kiAnfrage;
    var recherche; Object.defineProperty(wc, "recherche", { configurable: true, enumerable: true, get: function () { return recherche; }, set: function (R) { recherche = rechercheOhnePersonen(R); } });
    Object.defineProperty(wc, "kiAnfrage", { configurable: true, enumerable: true, get: function () { return kiAnfrage; }, set: function (KI) { kiAnfrage = mitMaske(KI); } });
  }
  // 7. Die Kanon-Datei bleibt byte-gleich; beim Setzen wird den drei sendenden Funktionen der Schlüssel genommen. Ohne ihn antwortet der Kanon „nicht opt-in“.
  function richterAus(m) {
    [["hybridMatch", 2], ["queryLocalJudged", 2], ["explainMatchLLM", 1]].forEach(function (x) {
      var name = x[0], stelle = x[1], echt = m && m[name];
      if (typeof echt !== "function") return;
      m[name] = function () {
        var a = Array.prototype.slice.call(arguments);
        a[stelle] = name === "explainMatchLLM" ? "" : Object.assign({}, a[stelle], { apiKey: "" });
        return echt.apply(m, a);
      };
    });
    return m;
  }
  var match; Object.defineProperty(window, "SbkimMatch", { configurable: true, enumerable: true, get: function () { return match; }, set: function (m) { match = richterAus(m); } });
  // 8. Die Fassung von Modul 03 in den Apps kennt „nur vom Gerät“ noch nicht; nachgesehen wird darum hier, im selben Vorrat, aus dem sie liest.
  var zugestimmt = false, fragenVorher = window.confirm;
  window.confirm = function (satz) { var ja = fragenVorher.call(window, satz); if (ja && /Sprachmodell/.test(String(satz)) && /\d MB/.test(String(satz))) zugestimmt = true; return ja; };
  // Liegt eine vollständige Kopie da, die das Modul auch wirklich nimmt? Es fragt zuerst den eigenen Server und lädte von dort neu, auch wenn die Kopie
  // aus BookLedgerPro (Hugging Face) schon da ist: Dann bekommt es keine eigene Adresse. Antwortet der Server zur eigenen Kopie nicht, wiche es auf Hugging Face aus.
  function modellDa() {
    var dateien = ["config.json", "tokenizer.json", "tokenizer_config.json", "onnx/model_quantized.onnx"], M = "Xenova/multilingual-e5-small/";
    if (!window.caches) return Promise.resolve(false);
    return caches.has("transformers-cache").then(function (da) { return da ? caches.open("transformers-cache").then(function (c) { return c.keys(); }) : []; }).then(function (k) {
      var urls = k.map(function (x) { return decodeURIComponent(x.url || ""); }), ganz = function (basis) { return dateien.every(function (d) { return urls.indexOf(basis + d) >= 0; }); };
      if (ganz("https://huggingface.co/" + M + "resolve/main/")) { window.SBKIM_MODEL_ROOT = "-"; return true; }
      var eigen = String(window.SBKIM_MODEL_ROOT || "").replace(/\/?$/, "/") + M;
      return ganz(eigen) ? fetch(eigen + "config.json", { cache: "no-store" }).then(function (r) { return r.ok; }) : false;
    }).catch(function () { return false; });
  }
  function modellTor(E) {
    if (!E || typeof E.init !== "function") return E;
    var init = E.init;
    function darf() { return zugestimmt || (typeof E.isReady === "function" && E.isReady()) ? Promise.resolve(true) : modellDa(); }
    E.init = function () {
      var a = arguments;
      return darf().then(function (ja) {
        if (!ja && !window.confirm("Dafür lädt die App einmal das Sprachmodell (etwa 118 MB, von family-projekt.de oder Hugging Face, das Programm dazu von jsDelivr). Jetzt laden?")) throw new Error("Das Sprachmodell wurde nicht geladen.");
        return init.apply(E, a);
      });
    };
    ["embedQuery", "embedPassage", "embedQueryBatch", "embedPassageBatch", "embedContentVector", "embedSnippets"].forEach(function (name) {
      var fn = E[name]; if (typeof fn !== "function") return;
      E[name] = function () { var a = arguments; return darf().then(function (ja) { if (!ja) throw new Error("Das Sprachmodell ist nicht auf dem Gerät."); return fn.apply(E, a); }); };
    });
    return E;
  }
  var einbetten; Object.defineProperty(window, "SbkimEmbedding", { configurable: true, enumerable: true, get: function () { return einbetten; }, set: function (E) { einbetten = modellTor(E); } });
  // 6. Die App zeichnet #inhalt bei jedem Reiter neu; der Kasten kommt jedes Mal wieder unten dran.
  function rechtliches() {
    var main = document.getElementById("inhalt"); if (!main) return;
    function anhaengen() {
      if (main.getAttribute("data-reiter") !== "einstellungen" || main.querySelector("[data-blp-recht]")) return;
      var k = document.createElement("div"); k.className = "karte"; k.setAttribute("data-blp-recht", "");
      var t = document.createElement("h2"); t.textContent = "Rechtliches"; k.appendChild(t);
      var z = document.createElement("div"); z.style.cssText = "display:flex;flex-wrap:wrap;gap:8px"; k.appendChild(z);
      [["impressum.html", "Impressum und Haftungsausschluss"], ["datenschutz.html", "Datenschutz"]].forEach(function (x) {
        var a = document.createElement("a"); a.className = "btn"; a.href = x[0]; a.textContent = x[1]; z.appendChild(a);
      });
      main.appendChild(k);
    }
    new MutationObserver(anhaengen).observe(main, { childList: true, attributes: true, attributeFilter: ["data-reiter"] });
    anhaengen();
  }
  if (document.getElementById("inhalt")) rechtliches(); else document.addEventListener("DOMContentLoaded", rechtliches);
  if (window.parent === window) return;
  var html = document.documentElement;
  html.setAttribute("data-blp-eingebettet", "1");
  var m = /\/apps\/([a-z]+)\//.exec(location.pathname);
  var APP = m ? m[1] : "";
  var ORIGIN = location.origin;
  function melde(daten) { try { window.parent.postMessage(daten, ORIGIN); } catch (_e) {} }
  function thema(d) {
    if (!d || d.typ !== "blp-thema") return;
    if (d.theme === "light") html.setAttribute("data-theme", "light"); else html.removeAttribute("data-theme");
    if (d.farbe) html.setAttribute("data-blp-farbe", String(d.farbe));
    html.setAttribute("data-blp-thema", (d.farbe || "") + "/" + (d.theme || ""));
  }
  window.addEventListener("message", function (e) { if (e.origin !== ORIGIN) return; thema(e.data); });
  // 2. Übergabe an BLP: dieselben Haken in Calculate (__wcSprung) und Needs (__wnSprung, seit D22 2026-10-26).
  function haken(flagge, name) {
    window[flagge] = true;
    try {
      Object.defineProperty(window, name, {
        configurable: true,
        get: function () { return null; },
        set: function (url) { melde({ typ: "blp-uebernahme", app: APP, url: String(url || "") }); },
      });
    } catch (_e) {}
  }
  haken("__wcSprungAbfangen", "__wcSprung");
  haken("__wnSprungAbfangen", "__wnSprung");
  // Falls eine App einmal einen echten Link mit ?uebernahme= setzt: abfangen, nicht im Rahmen laden.
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href*="uebernahme="]') : null;
    if (!a) return;
    e.preventDefault();
    melde({ typ: "blp-uebernahme", app: APP, url: a.href });
  }, true);
  // 4. Keine Emojis im Rahmen (Klaus 2026-10-28, Leitfaden § 5): dieselbe Schicht wie in BLP (src/ui/strich.js, Emoji →
  //    Strichsymbol, in title/aria-label/placeholder/<option> fällt es weg). Die Sprites von BLP werden hier versteckt
  //    eingehängt, damit <use href="#…"> sie findet. Die Kopie der App bleibt byte-1:1; geändert wird nur der DOM.
  function striche() {
    var basis = new URL("../../", location.href).href;
    var host = document.createElement("div");
    host.setAttribute("data-symbole", "blp"); host.setAttribute("aria-hidden", "true");
    host.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
    document.body.appendChild(host);
    ["assets/pb-icons.svg", "assets/blp-icons.svg"].forEach(function (p) {
      fetch(basis + p).then(function (r) { return r.ok ? r.text() : ""; }).then(function (t) {
        if (!t) return; var d = document.createElement("div"); d.innerHTML = t;
        d.querySelectorAll("script").forEach(function (x) { x.remove(); }); host.appendChild(d);
      }).catch(function () {});
    });
    import(basis + "src/ui/strich.js").then(function (m) { m.strichBeobachten(document.body); window.BLP_BRUECKE_STRICH = true; }).catch(function () {});
  }
  if (document.body) striche(); else document.addEventListener("DOMContentLoaded", striche);
  // Bereit: sofort (die Skripte der App laufen vor "load") und noch einmal nach "load" — BLP antwortet mit dem Thema.
  melde({ typ: "blp-bereit", app: APP });
  window.addEventListener("load", function () { melde({ typ: "blp-bereit", app: APP }); });
  window.BLP_BRUECKE = { app: APP, eingebettet: true, thema: thema };
})();
