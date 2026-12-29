/* apps/blp-bruecke.js — Klebstoff von BookLedgerPro in den eingebetteten Apps (Workflow Calculate, Workflow Needs).
   Klaus 2026-10-26: „eins zu eins übernehmen … als Brücke". Die Apps liegen byte-1:1 unter apps/<app>/; diese Datei
   wird nur über die kontrollierte Abweichung in index.html (tools/apps-patch.mjs) VOR jedem Modul der App geladen.
   Sie tut genau neun Dinge, 1 bis 4 nur, wenn die App in BLP eingebettet läuft (sonst kehrt sie dann zurück):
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
     8. Sprachmodell nie ungefragt (28.12.2026): Fehlt es auf dem Gerät, fragt ein Knopf vorher mit Größe, und Einbetten nebenbei holt nichts. Hat die App
        selbst gefragt (Suche nach Bedeutung), gilt ihr Ja.
     9. Bauauftrag der Bedarfsanalyse (28.12.2026): Die Datei ist für eine KI-Sitzung gedacht. Die App verdeckt darin nur die Kundenfelder und „Weitere Namen“;
        ein Name im freien Text („klärt Frau …“) blieb lesbar. Jeder Text läuft jetzt zusätzlich durch die Maske von BookLedgerPro, sonst entsteht keine Datei.
   Kein Zugriff auf Daten der App, keine Änderung an ihrem Speicher. Klassisches Skript, kein Modul. */
(function () {
  "use strict";
  var fragenVorher = window.confirm;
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
      var auch = opt && opt.auch && KI.angaben ? KI.angaben(opt.auch) : [];   // das Feld „Diese Angaben auch verdecken“ (0.1.40): erst die Maske, was sie nicht nimmt, verdeckt danach die App
      var namen = [an.absender && an.absender.name, an.kunde && an.kunde.kunde && an.kunde.kunde.name].concat((kunden || []).map(function (k) { return k.name; }), (opt && opt.namen) || [], auch).filter(Boolean);
      var m = maske([an.betreff ? "Betreff: " + an.betreff : "", an.text || ""].filter(Boolean).join("\n\n"), namen, warenWoerter());
      if (m && m.aus) { var a = vorher(roh, an, kunden, opt); return a.fehler ? a : merken(a); }   // Datenschutz „Aus“ in den Einstellungen: wie in der einzelnen App
      if (!m || m.fehler || typeof m.text !== "string") return { fehler: (m && m.fehler) || "Der Text ließ sich nicht sicher verdecken. Es geht nichts hinaus." };
      var v = vorher(roh, { betreff: "", text: m.text, absender: { name: "" }, kunde: null }, [], { auch: auch.join("\n") });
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
  // 9. Zuerst verdeckt die App wie bisher (⟦KUNDE-1⟧ …), dann die Maske, was übrig ist (⟦B_PERSON-1⟧ …). Zwei Durchgänge: Im ersten werden alle Texte gesammelt,
  // damit ein Name, der in einem Text erkannt wird, auch in jedem anderen verdeckt ist. Gleicher Wert = gleicher Platzhalter, auch beim nächsten Bauauftrag.
  function bauauftragMitMaske(BA) {
    var vorher = BA.erzeuge;
    // Die App rahmt den Grund mit „Letzte Sicherung: … Fundstelle“. Hier steht stattdessen, warum und was zu tun ist.
    var satzJetzt = "";
    function stopp(satz) {
      satzJetzt = satz;
      setTimeout(function () { var m = document.querySelector("[data-meldung]"); if (m && m.textContent.indexOf(satzJetzt) >= 0) m.textContent = "Es ist kein Bauauftrag entstanden. " + satzJetzt; }, 0);
      return { ok: false, grund: "sicherung", fund: satz, zeile: null };
    }
    BA.erzeuge = function (v, alt, neu, opts, P, tabellen) {
      if (!v || v.eigenesVorhaben || !P || typeof P.pseudonymize !== "function") return vorher.apply(this, arguments);   // eigenes Vorhaben: die App sagt „verdeckt: nein“
      if (window.parent === window) return stopp("Im eigenen Fenster fehlen die Stammdaten von BookLedgerPro, Namen könnten lesbar bleiben. Bitte in BookLedgerPro unter Verkauf → Bedarfsanalyse öffnen.");
      var maske = null; try { maske = window.parent.BLP_APP_MASKE; } catch (_e) { maske = null; }
      if (typeof maske !== "function") return stopp("Das Verdecken von BookLedgerPro ist noch nicht bereit. Bitte in BookLedgerPro eine andere Seite öffnen und dann wieder Verkauf → Bedarfsanalyse.");
      var WN = window.WN || {}, waren = JSON.stringify([WN.BAUSTEINE, WN.FAKTOREN, WN.BEREICHE]).match(/[A-Za-zÄÖÜäöüß]{3,}/g) || [];
      var namen = BA.bekannte(v).values.map(function (x) { return x.value; }), eigene = {}, blp = {}, nachWert = {}, hoechste = {}, texte = [], fertig = {}, sammeln = true, app = this;
      Object.keys(v.zuordnung || {}).forEach(function (k) { (/^⟦B_/.test(k) ? blp : eigene)[k] = v.zuordnung[k]; });
      function merken(tok) { var m = /^⟦B_(\w+)-(\d+)⟧$/.exec(tok); if (m) { nachWert[m[1] + "|" + blp[tok]] = tok; hoechste[m[1]] = Math.max(hoechste[m[1]] || 0, Number(m[2])); } }
      Object.keys(blp).forEach(merken);
      function verdecken(t) {
        // Die Platzhalter der App gehen als ‹aa›, ‹ab› … durch die Maske: „BETRAG-1“ hielte sie sonst selbst für eine Nummer.
        var drin = [], kurz = function (i) { return String.fromCharCode(97 + Math.floor(i / 26) % 26, 97 + i % 26); };
        var m = maske(t.replace(/⟦[A-Z][A-Z0-9_]*-\d+⟧/g, function (x) { var i = drin.indexOf(x); if (i < 0) i = drin.push(x) - 1; if (i > 675) throw new Error("Zu viele Platzhalter in einem Text."); return "‹" + kurz(i) + "›"; }), namen, waren, true);   // immer: die Datei ist zum Weitergeben da, auch bei Datenschutz „Aus“
        if (!m || m.fehler || typeof m.text !== "string") throw new Error((m && m.fehler) || "Der Text ließ sich nicht sicher verdecken.");
        return m.text.replace(/⟦B_(\w+)-\d+⟧/g, function (tok, typ) {
          if (!(tok in m.map)) return tok;
          var w = m.map[tok], schon = nachWert[typ + "|" + w]; if (schon) return schon;
          var neu = "⟦B_" + typ + "-" + ((hoechste[typ] || 0) + 1) + "⟧"; blp[neu] = w; merken(neu); return neu;
        }).replace(/‹([a-z])([a-z])›/g, function (x, a, b) { return drin[(a.charCodeAt(0) - 97) * 26 + b.charCodeAt(0) - 97] || x; });
      }
      var Q = Object.assign({}, P, { pseudonymize: function (t, o) {
        var r = P.pseudonymize.call(P, t, o); if (sammeln) { texte.push(r.text); return r; }
        if (!(r.text in fertig)) fertig[r.text] = verdecken(r.text);   // derselbe Text steht mehrmals im Auftrag
        return Object.assign({}, r, { text: fertig[r.text] });
      } });
      var ohneBlp = Object.assign({}, v, { zuordnung: eigene });
      try {
        var probe = vorher.call(app, ohneBlp, alt, neu, opts, Q, tabellen); if (!probe.ok) return probe;
        sammeln = false;
        var alles = texte.join("\n\n"), m = maske(alles, namen, waren, true);
        if (!m || m.fehler) return stopp((m && m.fehler) || "Der Text ließ sich nicht sicher verdecken.");
        if (m.fremd && !fragenVorher.call(window, "Die Texte sind überwiegend nicht deutsch. Namen und Anschriften werden darin oft nicht erkannt und stehen dann lesbar im Bauauftrag. Trotzdem erzeugen?")) return stopp("Der Text ist überwiegend nicht deutsch, und du hast „Abbrechen“ gewählt.");
        Object.keys(m.map || {}).forEach(function (k) { if (/(?:PERSON|NAME|FIRMA|KUNDE|MITARBEITER)-/.test(k)) namen.push(m.map[k]); });
        var r = vorher.call(app, ohneBlp, alt, neu, opts, Q, tabellen);
        if (r.ok) r.zuordnung = Object.assign({}, r.zuordnung, blp);
        return r;
      } catch (e) { return stopp(String(e && e.message || e)); }
    };
    return BA;
  }
  if (/\/apps\/needs\//.test(location.pathname)) {
    var wn = window.WN = window.WN || {}, bauauftrag;
    Object.defineProperty(wn, "bauauftrag", { configurable: true, enumerable: true, get: function () { return bauauftrag; }, set: function (BA) { bauauftrag = bauauftragMitMaske(BA); } });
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
  // 8. Wie modellTor() in sbkim/sbkim-init.js (seit 0.1.39 trägt die App dasselbe Modul 03): Einbetten nebenbei rechnet nur mit der Kopie auf dem Gerät, ein
  // init() ohne Angabe fragt mit Größe. Hat die App selbst gefragt (Suche nach Bedeutung), gilt ihr Ja für genau das nächste Laden.
  var MODELL_FRAGE = "Dafür lädt die App einmal das Sprachmodell (etwa 118 MB, von family-projekt.de oder Hugging Face, das Programm dazu von jsDelivr). Jetzt laden?";
  var zugestimmt = false;
  window.confirm = function (satz) { var ja = fragenVorher.call(window, satz); if (ja && satz !== MODELL_FRAGE && /Sprachmodell/.test(String(satz)) && /\d MB/.test(String(satz))) zugestimmt = true; return ja; };
  function modellTor(E) {
    if (!E || typeof E.init !== "function") return E;
    var echt = E.init, fragen = E.ladeMitJa, gestellt = false;
    function vomGeraet() { gestellt = true; return Promise.resolve(echt.call(E, { nurVomGeraet: true })); }
    function danach(p) { return Promise.resolve(p).then(vomGeraet, function (e) { return vomGeraet().catch(function () {}).then(function () { throw e; }); }); }
    E.init = function (o) {
      var ja = zugestimmt; zugestimmt = false;
      if (ja || (o && o.nurVomGeraet === false)) return danach(echt.call(E, Object.assign({}, o, { nurVomGeraet: false })));
      if (o && o.nurVomGeraet === true) { gestellt = true; return echt.call(E, o); }
      return vomGeraet().catch(function () {
        return fragen.call(E, MODELL_FRAGE).then(function (da) { if (!da) throw new Error("Das Sprachmodell wurde nicht geladen."); });
      });
    };
    E.ladeMitJa = function (satz) { return fragen.call(E, satz || MODELL_FRAGE); };
    ["embedQuery", "embedPassage", "embedQueryBatch", "embedPassageBatch", "embedContentVector", "embedSnippets", "reload"].forEach(function (name) {
      var fn = E[name]; if (typeof fn !== "function") return;
      E[name] = function () { var a = arguments; return (gestellt ? Promise.resolve() : vomGeraet()).then(function () { return fn.apply(E, a); }); };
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
