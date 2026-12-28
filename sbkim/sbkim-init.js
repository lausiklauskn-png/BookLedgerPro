/*
 * SBKIM — Andock-Runtime + Auto-Lauschen (Stufe 2, 2026-06-27)
 *
 * BookLedgerPro war bisher SBKIM-Knoten nur über Identität (Ed25519-Spore) +
 * Briefkasten (§11.6). Dieser Init hebt den Knoten auf den Live-Nostr-Kanal:
 * er lädt den Modul-Runtime (01 Storage / 02 Spore / 03 Embedding /
 * 04 Match / 05 Anastomose / 05b Nostr-Relais / 07 Apoptose). Am Relais lauscht
 * er seit 0.1.37 NUR, wenn das Netz eingeschaltet ist (ab Werk aus, siehe „Netz-Schalter“).
 *
 * EMPFANGSMODUS MIT ANTWORTRECHT: der Knoten lauscht auf eingehende
 * Handshakes und ANTWORTET nur — er initiiert NIE von sich aus (kein
 * Crawler, keine Pulsation, keine Eigenanfrage ins offene Netz). Der
 * Handshake betrifft AUSSCHLIESSLICH die SBKIM-Identität (Ed25519-Spore) —
 * NIE Buchhaltungs-/Klartext-Daten (die bleiben verschlüsselt, lokal).
 *
 * Vollständig fail-soft + nicht-blockierend: ohne Browser (WebCrypto/
 * IndexedDB), ohne Relais-Client (Modul 05b, type=module) oder bei
 * Netz-Fehler passiert schlicht nichts — die App bleibt voll nutzbar.
 *
 * Muster: family-project/sbkim/sbkim-init.js + Sage-Protokol/sbkim-init.js.
 * Die acht Module sind byte-identisch aus Sage `src/modules/` kopiert.
 */
(function () {
  "use strict";

  // Eigener IndexedDB-Namensraum der SBKIM-Identität — getrennt von der
  // Buchhaltungs-DB (DB-Suffix `bookledgerpro` der App bleibt unberührt).
  var DB_SUFFIX = "bookledgerpro-sbkim";

  // KI-Richter der Netz-Fenster (Modul 04/23) ist in BookLedgerPro AUS (22.12.2026): er schickte Frage und Treffer-Titel im Klartext an
  // den Anbieter. Text an eine KI geht hier nur durch src/ai/kiTor.js. Die Kanon-Dateien bleiben byte-gleich; genommen wird den drei
  // sendenden Funktionen der Schlüssel – ohne ihn antwortet der Kanon ehrlich „nicht opt-in“, auch bei früher gemerktem Schalter oder
  // Schlüssel. Die Zeile im Mycel-Fenster blendet assets/sbkim-blp.css aus.
  function richterAus() {
    var m = window.SbkimMatch;
    if (!m || m.__blpRichterAus) return;
    function ohneSchluessel(name, stelle) {
      var echt = m[name];
      if (typeof echt !== "function") return;
      m[name] = function () {
        var a = Array.prototype.slice.call(arguments);
        if (name === "explainMatchLLM") a[stelle] = "";
        else a[stelle] = Object.assign({}, a[stelle], { apiKey: "" });
        return echt.apply(m, a);
      };
    }
    ohneSchluessel("hybridMatch", 2);
    ohneSchluessel("queryLocalJudged", 2);
    ohneSchluessel("explainMatchLLM", 1);
    m.__blpRichterAus = true;
  }
  richterAus();

  // ── Netz-Schalter (28.12.2026, 0.1.37): ab Werk AUS. Bis 0.1.36 verband sich die App beim Öffnen von selbst mit dem Relais. Aus heißt: keine
  // Verbindung, auch nicht über das Mycel-Fenster oder den Briefkasten. Bestand: Wer ein eigenes Netz gespeichert hat, behält es an. Die Kanon-Dateien
  // bleiben byte-gleich; das Tor sitzt vor publish/subscribe (Modul 05b, jede Sendung kommt dort vorbei) und vor den Netz-Funktionen von Modul 23.
  var NETZ_SCHALTER = "blpr_netz";   // "an" | "aus"; fehlt = nie gewählt = aus
  var NETZ_AUS_SATZ = "Das Netz ist aus. Einschalten: Netz → Mycel → „Netz verwenden“.";
  var ANTWORT_SATZ = "Antworten aus deinen Belegen gibt es nur im eigenen Netz. Einschalten: Netz → Mycel → „Anderen antworten“.";
  function ereignis(name, detail) { try { window.dispatchEvent(new CustomEvent(name, { detail: detail || {} })); } catch (e) {} }
  function eigenesNetzGespeichert() {
    try { var s = JSON.parse(window.localStorage.getItem("sbkim_netz_" + DB_SUFFIX) || "null"); return !!(s && typeof s.code === "string" && s.code); } catch (e) { return false; }
  }
  function netzAn() { try { return window.localStorage.getItem(NETZ_SCHALTER) === "an"; } catch (e) { return false; } }
  function netzMerken(an) { try { window.localStorage.setItem(NETZ_SCHALTER, an ? "an" : "aus"); } catch (e) {} ereignis("blp-netz-schalter", { an: netzAn() }); }
  try { if (window.localStorage.getItem(NETZ_SCHALTER) === null && eigenesNetzGespeichert()) window.localStorage.setItem(NETZ_SCHALTER, "an"); } catch (e) {}

  // Was hinaus darf: ins eigene Netz nur der verschlüsselte Umschlag (wechselt das Netz mitten in einer Antwort, ginge sie sonst im Klartext
  // hinaus), im Klartext nie eine Trefferliste. Damit gibt BookLedgerPro öffentlich nur die Beschreibung der App heraus.
  function darfHinaus(body) {
    var marken = ((body && body.tags) || []).filter(function (x) { return x && x[0] === "t"; }).map(function (x) { return String(x[1]); }), o = null;
    try { o = JSON.parse(body.content); } catch (e) {}
    if (marken.some(function (x) { return x.indexOf("sbkim-netz") === 0; })) return !!(o && o.v === 1 && typeof o.iv === "string" && typeof o.ct === "string" && Object.keys(o).length === 3);
    return !(o && Array.isArray(o.results) && o.results.length);
  }
  function torRelais(rel) {
    if (!rel || rel.__blpTor || typeof rel.publish !== "function") return rel;
    var senden = rel.publish, hoeren = rel.subscribe;
    rel.publish = function (body) {
      if (!netzAn()) return Promise.reject(new Error(NETZ_AUS_SATZ));
      if (!darfHinaus(body)) return Promise.reject(new Error("Nicht gesendet: Diese Antwort gehört nicht in dieses Netz."));
      var weg = senden.apply(rel, arguments), zu = function () { if (!netzAn()) { try { rel.close(); } catch (e) {} } };   // inzwischen ausgeschaltet: nicht offen lassen
      weg.then(zu, zu);
      return weg;
    };
    rel.subscribe = function () { if (!netzAn()) throw new Error(NETZ_AUS_SATZ); return hoeren.apply(rel, arguments); };
    rel.__blpTor = true;
    return rel;
  }
  function torRaum(r) {
    if (!r || r.__blpTor) return;
    ["connectAndAnnounce", "announce", "discover", "askNode", "fetchAnswers", "handshakeCard", "repairAndReconnect"].forEach(function (name) {
      var echt = r[name];
      if (typeof echt === "function") r[name] = function () { return netzAn() ? echt.apply(r, arguments) : Promise.resolve({ ok: false, outcome: "netz-aus", reason: NETZ_AUS_SATZ, cards: [], answers: [] }); };
    });
    // Antworten schaltet nur src/sbkim/netz.js ein (sie meldet dafür ihren Bestand an). Der Knopf im Mycel-Fenster allein genügt nicht.
    var antworten = r.enableAnswering;
    if (typeof antworten === "function") r.enableAnswering = function () {
      if (!netzAn()) return Promise.resolve({ ok: false, reason: NETZ_AUS_SATZ });
      var m = r._meta || {};
      return m.network === "eigen" && m.hasPrepareCorpus ? antworten.apply(r, arguments) : Promise.resolve({ ok: false, reason: ANTWORT_SATZ });
    };
    // Netzwechsel: erst hört das Antworten auf (netz.js lauscht auf das Ereignis), dann wird gewechselt.
    var anwenden = r.applyNetwork, setzen = r.setNetwork, speichern = r.saveNetwork;
    if (typeof setzen === "function") r.setNetwork = function () { ereignis("blp-netz-wechsel"); return setzen.apply(r, arguments); };
    if (typeof anwenden === "function") r.applyNetwork = function (s) {
      ereignis("blp-netz-wechsel");
      // Eigenes Netz entfernt: nicht still im öffentlichen weiterlauschen.
      if (s == null && (r._meta || {}).network !== "oeffentlich") netzSchalten(false);
      return anwenden.apply(r, arguments).then(function (res) { if (res && res.ok && s != null) lauschen(); return res; });
    };
    // Ein eigenes Netz einzurichten heißt, es zu benutzen (Chefcode, Beitritts-Zettel, Link).
    if (typeof speichern === "function") r.saveNetwork = function () { var res = speichern.apply(r, arguments); if (res && res.ok) netzMerken(true); return res; };
    r.__blpTor = true;
  }
  function netzTor() {
    torRaum(window.SbkimRendezvous);
    if (window.SbkimNostrRelay) { torRelais(window.SbkimNostrRelay); return; }
    var rel;   // Modul 05b kommt als ES-Modul, notfalls später: dann greift das Tor beim Setzen.
    try { Object.defineProperty(window, "SbkimNostrRelay", { configurable: true, enumerable: true, get: function () { return rel; }, set: function (x) { rel = torRelais(x); } }); } catch (e) {}
  }
  netzTor();

  // ── Speicher-Tor (28.12.2026, 0.1.38): Legt Modul 01 eine Ablage an, schließt es kurz die Datenbank. Wer genau dann las, öffnete sie mit der alten Nummer und
  // scheiterte; auf einem langsamen Gerät entstand so beim ersten Verbinden gleich nach dem Öffnen keine Kennung („Noch keine Identität“). Jetzt warten Lesen und
  // Schreiben, bis die Ablage steht. Läuft keine Anlage, ändert sich nichts. Die Kanon-Datei bleibt byte-gleich.
  function speicherTor() {
    var S = window.SbkimStorage;
    if (!S || S.__blpTor || typeof S.ensureStore !== "function") return;
    var laufend = 0, kette = Promise.resolve();
    function frei() { var k = kette; return k.then(function () { return k === kette ? undefined : frei(); }); }
    ["ensureStore", "migrateIdentityFrom"].forEach(function (name) {
      var echt = S[name];
      if (typeof echt !== "function") return;
      S[name] = function () {
        var p = echt.apply(S, arguments), davor = kette, fertig = function () { laufend--; return davor; };
        laufend++;
        kette = Promise.resolve(p).then(fertig, fertig);
        return p;
      };
    });
    ["init", "get", "put", "del", "all", "clear"].forEach(function (name) {
      var echt = S[name];
      if (typeof echt !== "function") return;
      S[name] = function () { var a = arguments; return laufend ? frei().then(function () { return echt.apply(S, a); }) : echt.apply(S, a); };
    });
    S.__blpTor = true;
  }
  speicherTor();

  // ── Kennungs-Tor (28.12.2026, 0.1.38): Modul 02 sieht erst nach, ob es einen Schlüssel gibt, und legt dann einen an. Zwei Bausteine gleichzeitig (Modul 05 beim
  // Öffnen, „Verbinden“ gleich danach) legten zwei an: Visitenkarte vom einen, gespeicherter Schlüssel vom anderen. Jede Unterschrift war dann falsch, auf Dauer,
  // und niemand bekam eine Antwort. Jetzt läuft das Anlegen hintereinander.
  function kennungTor() {
    var S = window.SbkimSpore, davor = Promise.resolve();
    if (!S || S.__blpTor) return;
    ["getOrCreateIdentity", "generateOwnSpore"].forEach(function (name) {
      var echt = S[name];
      if (typeof echt !== "function") return;
      S[name] = function () {
        var a = arguments, p = davor.then(function () { return echt.apply(S, a); });
        davor = p.catch(function () {});
        return p;
      };
    });
    S.__blpTor = true;
  }
  kennungTor();
  // Geräte, auf denen das schon passiert ist: die Visitenkarte mit dem gespeicherten Schlüssel neu schreiben. Verloren geht nichts, der andere ist nirgends mehr.
  function kennungHeilen() {
    var S = window.SbkimSpore;
    if (!S || typeof S.regenerateOwnSpore !== "function") return Promise.resolve(false);
    return Promise.all([S.getOwnSpore(), S.getNodeId()]).then(function (x) {
      if (!x[0] || !x[1] || x[0].id === x[1]) return false;
      console.info("[BLP-SBKIM] Visitenkarte und Schlüssel passten nicht zusammen, neu geschrieben.");
      return S.regenerateOwnSpore({}).then(function () { return true; });
    }).catch(function (e) { console.warn("[BLP-SBKIM] Kennung nicht geprüft:", e); return false; });
  }

  // ── Sprachmodell-Tor (28.12.2026, 0.1.38): Modul 03 darf ab Werk herunterladen, sobald jemand etwas einbetten lässt – „Antwort holen“ im Mycel-Fenster
  // holte so 118 MB, ohne zu fragen, auch bei ausgeschaltetem Netz. Hier rechnet es nur mit der Kopie auf dem Gerät (nurVomGeraet, gesetzt beim ersten
  // Gebrauch, damit das Öffnen der App nichts lädt). Ein init() ohne Angabe kommt von einem Knopf der Netz-Fenster: Fehlt das Modell, wird gefragt.
  // init({ nurVomGeraet: false }) heißt: Die Person hat schon zugestimmt. Die Kanon-Datei bleibt byte-gleich.
  // Läuft ein bestätigtes Laden, bekommt es jeder weitere Aufruf zurück: Modul 03 verwirft es sonst beim nächsten „nur vom Gerät“, und es fängt von vorn an.
  var MODELL_FRAGE = "Dafür lädt die App einmal das Sprachmodell (etwa 118 MB, von family-projekt.de oder Hugging Face, das Programm dazu von jsDelivr). Jetzt laden?";
  function modellTor() {
    var E = window.SbkimEmbedding;
    if (!E || E.__blpTor || typeof E.init !== "function") return;
    var echt = E.init, gestellt = false, laeuft = null;
    function vomGeraet() { gestellt = true; return Promise.resolve(echt.call(E, { nurVomGeraet: true })); }
    function laden(o) {
      if (laeuft) return laeuft;
      var mein = laeuft = Promise.resolve(echt.call(E, Object.assign({}, o, { nurVomGeraet: false }))).then(vomGeraet, function (e) { return vomGeraet().catch(function () {}).then(function () { throw e; }); });
      function fertig() { if (laeuft === mein) laeuft = null; }
      mein.then(fertig, fertig);
      return mein;
    }
    E.init = function (o) {
      if (laeuft) return laeuft;
      if (o && o.nurVomGeraet === false) return laden(o);
      return vomGeraet().catch(function (e) {
        if (laeuft) return laeuft;   // zwei Tipps kurz hintereinander: Der erste wurde schon bestätigt.
        if ((o && o.nurVomGeraet) || !e || e.code !== "modell_nicht_auf_dem_geraet") throw e;
        if (!window.confirm(MODELL_FRAGE)) throw new Error("Das Sprachmodell wurde nicht geladen.");
        return laden(o);
      });
    };
    ["embedQuery", "embedPassage", "embedQueryBatch", "embedPassageBatch", "embedContentVector", "embedSnippets", "reload"].forEach(function (name) {
      var fn = E[name];
      if (typeof fn !== "function") return;
      E[name] = function () {
        var a = arguments;
        // Eine Frage einbetten ist hier immer für das Netz: ist es aus, wird gar nichts geholt, auch nicht das Programm zum Modell auf dem Gerät.
        if (/^embedQuery/.test(name) && !netzAn()) return Promise.reject(new Error(NETZ_AUS_SATZ));
        return (laeuft || (gestellt ? Promise.resolve() : vomGeraet())).then(function () { return fn.apply(E, a); });
      };
    });
    E.__blpTor = true;
  }
  modellTor();
  function lauschen() {
    if (!netzAn() || !window.SbkimNostrRelay || !window.SbkimAnastomose || typeof SbkimAnastomose.listenNostr !== "function") return Promise.resolve(false);
    return SbkimAnastomose.listenNostr().then(function () {
      console.info("[BLP-SBKIM] Netz an: lauscht (Empfangsmodus mit Antwortrecht).");
      ereignis("sbkim:nostr-listening", { active: true });   // VERKEHR-Lampe im Widget
      return true;
    }).catch(function (e) { console.warn("[BLP-SBKIM] Lauschen übersprungen:", e); return false; });
  }
  function netzSchalten(an) {
    if (an) {
      netzMerken(true);
      return lauschen().then(function (l) {
        var r = window.SbkimRendezvous, s = window.SbkimSpore;
        if (!r || !r._meta || r._meta.network !== "eigen" || !s || typeof s.getOwnSpore !== "function") return { ok: l };
        // Im eigenen Netz gleich anmelden, wie beim Öffnen. Ohne Kennung nicht: die legt erst „Verbinden …“ nach Rückfrage an.
        return s.getOwnSpore().then(function (own) { return own && own.id ? r.connectAndAnnounce({}) : { ok: l }; }).catch(function () { return { ok: l }; });
      });
    }
    ereignis("blp-netz-wechsel");
    try { if (window.SbkimRendezvous) SbkimRendezvous.disableAnswering(); } catch (e) {}
    try { if (window.SbkimAnastomose) SbkimAnastomose.stopListenNostr(); } catch (e) {}
    try { if (window.SbkimNostrRelay) SbkimNostrRelay.close(); } catch (e) {}
    netzMerken(false);
    ereignis("sbkim:nostr-listening", { active: false });
    return Promise.resolve({ ok: true });
  }
  window.BLP_NETZ = { an: netzAn, schalten: netzSchalten, satz: NETZ_AUS_SATZ };

  // Wartet kurz, bis das deferred type=module 05b window.SbkimNostrRelay
  // gesetzt hat (Module laufen nach klassischen Skripten). Fail-soft.
  function waitForRelay(tries) {
    return new Promise(function (resolve) {
      var n = tries || 25;
      (function poll() {
        if (window.SbkimNostrRelay) return resolve(window.SbkimNostrRelay);
        if (--n <= 0) return resolve(null);
        setTimeout(poll, 80);
      })();
    });
  }

  function boot() {
    (async function () {
      try {
        if (!window.SbkimStorage) return; // Module nicht geladen — still aussteigen.
        await SbkimStorage.init({ dbSuffix: DB_SUFFIX });

        // Modul 17 Floating-Widget — Lampen-Design (LEBT/VERKEHR/FREMD/SIEGEL),
        // self-mountend, verschiebbar, schließbar. Klick auf VERKEHR zeigt die
        // letzten 10 Handshakes/Knoten. Betrifft NUR die SBKIM-Statusanzeige,
        // nie Buchhaltungsdaten. Fail-soft. MUSS vor Membran (15) + Siegel (16)
        // laufen, damit die Proxy-Spans #lamp-fremd + #sbkim-siegel-badge im
        // DOM stehen (Karte 09 § Schritt 12).
        if (window.SbkimWidget && typeof SbkimWidget.init === "function") {
          try {
            await SbkimWidget.init({
              slots: ["lebt", "verkehr", "fremd", "siegel"],
              allowedOrigins: ["https://lausiklauskn-png.github.io"],
              repoUrl: "https://github.com/lausiklauskn-png/BookLedgerPro",
            });
          } catch (e) { console.warn("[BLP-SBKIM] Widget-Init übersprungen:", e); }
        }

        // Modul 15 Membran (Außenhülle / Fremdzugriff-Lampe) + Modul 16 Siegel
        // (Selbst-Bezeugung). Nach dem Widget, damit die Proxy-Spans bereitstehen.
        // Das Siegel rendert NUR, wenn die Pflicht-Module 01/02/03/04/05/07/15
        // wirklich geladen sind (Anti-Greenwashing). Fail-soft.
        if (window.SbkimMembrane && typeof SbkimMembrane.init === "function") {
          try {
            await SbkimMembrane.init({
              allowedOrigins: ["https://lausiklauskn-png.github.io"],
              // Unsere Fachworte beim Antworten (Kanon-Option seit 2026-08-14).
              //
              // Fragt ein anderer Knoten nach „Faktura", soll er auch das
              // finden, was bei uns „Rechnung" heißt. Die Frage wird dafür vor
              // dem Suchen aufgefächert und zusätzlich nach Wörtern gesucht
              // (BM25 neben dem Vektor) — es kommen nur Treffer DAZU.
              //
              // Diese Karte stand bis zum 2026-08-14 in unserer KOPIE von
              // Modul 15. Das war der Griff, den „kopieren, nicht klonen"
              // verbietet: das nächste byte-1:1-Nachziehen hätte sie gelöscht.
              // Jetzt liegt die Mechanik im Kanon und die Worte hier, wo die
              // Domäne bekannt ist. Wer hier ein Fachwort ergänzt, ändert
              // KEIN Modul.
              queryInclusion: {
                synonyms: {
                  "rechnung": ["faktura"], "faktura": ["rechnung"],
                  "beleg": ["quittung"], "quittung": ["beleg"],
                  "ust": ["umsatzsteuer", "mehrwertsteuer"], "umsatzsteuer": ["ust", "mehrwertsteuer"],
                  "mehrwertsteuer": ["umsatzsteuer", "ust"], "mwst": ["umsatzsteuer", "ust"],
                  "foto": ["bild"], "bild": ["foto"],
                },
              },
            });
          } catch (e) { console.warn("[BLP-SBKIM] Membran-Init übersprungen:", e); }
        }
        if (window.SbkimSiegel && typeof SbkimSiegel.init === "function") {
          try {
            SbkimSiegel.init({
              badgeSelector: "#sbkim-siegel-badge",
              repoUrl: "https://github.com/lausiklauskn-png/BookLedgerPro",
              // PFLICHT (Skill „status-leiste-siegel"): ohne ribbonText bleibt das
              // Ordens-Band im Wappen LEER — es gibt bewusst keine Auto-Ableitung
              // aus repoUrl. Jede App graviert ihren eigenen Namen ein.
              ribbonText: "BookLedgerPro",
            });
          } catch (e) { console.warn("[BLP-SBKIM] Siegel-Init übersprungen:", e); }
        }

        if (window.SbkimApoptose && typeof SbkimApoptose.init === "function") {
          try { await SbkimApoptose.init(); }
          catch (e) { console.warn("[BLP-SBKIM] Apoptose-Init übersprungen:", e); }
        }

        if (window.SbkimAnastomose && typeof SbkimAnastomose.init === "function") {
          await SbkimAnastomose.init();
        }
        await kennungHeilen();

        await waitForRelay();
        lauschen();   // nur bei eingeschaltetem Netz
      } catch (e) {
        console.warn("[BLP-SBKIM] Andock-Init übersprungen (braucht Browser):", e);
      }
    })();
  }

  // ── Modul 23 Rendezvous — öffentlicher Floating-Knopf „🌐 Mit dem Netz
  // verbinden" (Klaus 2026-06-28: sofort öffentlich, eigener kleiner Knopf).
  // UNABHÄNGIG von der Andock-Kette gemountet (soll immer erscheinen). Mechanik
  // = geteiltes Modul 23 (SbkimRendezvous), nutzt den vorhandenen Stack lazy;
  // createIdentity erzeugt die lebende Spore bei Bedarf (Modul 03 Embedding —
  // schon Teil des Stacks, kein NEUES CDN — + Modul 02 generateOwnSpore) mit der
  // Buchhaltungs-Domänen-Beschreibung. Verfassungstreu: nutzer-ausgelöst, kein
  // Auto-Connect. EU-/BYOK-Leitplanken unberührt (Embedding ist lokales Modell).
  // Gerätename (frei wählbar, lokal) — reine ANZEIGE, kein Vertrauens-Beweis und
  // KEIN Spore-Re-Sign. Der Name reist nur als Anzeige-Zusatz zur Anmelde-Karte im
  // Raum mit; die signierte Identität (generateOwnSpore) behält RDV_CFG.nodeName.
  // sbkim-init.js ist ein klassisches Skript (kein ES-Import) → eigener Mini-Helfer,
  // liest denselben localStorage-Schlüssel wie src/ui/geraetename.js.
  function bkGeraetename() {
    try { return (window.localStorage.getItem("sbkim_geraetename") || "").trim().slice(0, 40); }
    catch (e) { return ""; }
  }
  // Alle Namensfelder der Seite gleichziehen. Eine App darf mehrere haben (Panel +
  // eigenes Feld in den Einstellungen); sie schreiben denselben Speicher und dürfen
  // beim Tippen nicht auseinanderlaufen. Programmatisches Setzen von .value löst
  // kein "input" aus — deshalb keine Schleife.
  function syncGeraetenameFields() {
    try {
      var v = geraetename();
      var list = document.querySelectorAll("[data-sbkim-geraetename]");
      for (var i = 0; i < list.length; i++) { if (list[i].value !== v) list[i].value = v; }
    } catch (_e) {}
  }
  // NETZWEITE BAUREGEL (INTERFACES §11.7): jeder Knoten mit Verbinden-Panel trägt
  // das Gerätenamen-Feld IM Panel. Der Einbau hängt sich an das geteilte Panel
  // (#sbkim-rdv-panel) — kein index.html-Eingriff, und NIEMALS in die byte-kopierte
  // Panel-Datei schreiben (Drift-Guard).
  function injectGeraetenameField() {
    function tryInject() {
      var panel = document.getElementById("sbkim-rdv-panel");
      if (!panel) return false;
      // Erkennungs-Marke statt fester id, und bewusst NUR im Panel gesucht: ein
      // app-eigenes Feld an anderer Stelle bleibt erlaubt (es zieht per
      // syncGeraetenameFields mit), aber im Panel steht nie ein zweites.
      if (panel.querySelector("[data-sbkim-geraetename]")) return true;
      var wrap = document.createElement("div");
      wrap.style.cssText = "margin:8px 0;display:flex;gap:6px;align-items:center;flex-wrap:wrap";
      var lab = document.createElement("span"); lab.textContent = "🏷️ Gerätename:"; lab.style.cssText = "color:#9aa7b6;font-size:.85rem";
      var inp = document.createElement("input"); inp.id = "sbkim-geraetename"; inp.type = "text"; inp.maxLength = 40;
      inp.setAttribute("data-sbkim-geraetename", "1");
      inp.placeholder = "z. B. Klaus-Handy (frei wählbar)"; inp.value = geraetename();
      inp.style.cssText = "flex:1;min-width:120px;padding:4px 6px;border-radius:6px;border:1px solid #33414f;background:#0d1520;color:#dfeaf2;font:inherit";
      inp.title = "Nur ein Anzeige-Hinweis, kein Vertrauens-Beweis — die Kennung bleibt daneben.";
      inp.addEventListener("input", function () {
        try { localStorage.setItem("sbkim_geraetename", String(inp.value || "").trim().slice(0, 40)); } catch (_e) {}
        try { window.dispatchEvent(new CustomEvent("sbkim:geraetename-changed")); } catch (_e) {}
      });
      wrap.appendChild(lab); wrap.appendChild(inp);
      panel.insertBefore(wrap, panel.children[1] || null);
      return true;
    }
    if (tryInject()) return;
    try { var mo = new MutationObserver(function () { if (tryInject()) mo.disconnect(); }); mo.observe(document.body, { childList: true, subtree: true }); } catch (_e) {}
  }
  function displayNodeName(base) {
    var g = bkGeraetename();
    return g ? (base + " · " + g) : base;
  }

  var RDV_CFG = {
    nodeName: "BookLedgerPro",
    domain: "BookLedgerPro-Buchhaltung",
    endpoint: "https://lausiklauskn-png.github.io/BookLedgerPro/",
    nodeType: "hybrid",
    domainDescription: "Offline-first, verschlüsselte Buchhaltung: Belege, Konten, USt/EÜR, GoBD, Aufträge.",
    domainKeywords: ["Buchhaltung", "Beleg", "Konto", "Rechnung", "USt", "EÜR", "GoBD", "Kostenstelle", "Offline", "Verschlüsselung"],
  };

  // ── Inhalts-treuer domainVector (Brief 2026-06-28) ──────────────────────────
  // Statt der EINEN Hüllen-Beschreibung (Marketing-Satz oben) beschreibt sich der
  // Knoten durch seinen DOMÄNEN-INHALT: die Standard-Kontenrahmen-Labels
  // (SKR03-Auswahl) + Standard-Kostenstellen. Das ist der „vom Inhalt statt von
  // der Hülle"-Pfad der Lehre (Sage docs/LEHRE-EMBEDDING-MATCH-KALIBRIERUNG.md).
  //
  // DATENSCHUTZ (BookLedgerPro ist eine sensible App):
  //   • NUR unkritische STANDARD-Labels — verbatim aus src/domain/accounts.js
  //     (SKR03_SEED) + src/domain/crm-store.js (KS_SEED). Öffentliches Buchhaltungs-
  //     Vokabular, kein Nutzer-Datum.
  //   • BEWUSST STATISCH gespiegelt: live angelegte / umbenannte Konten oder
  //     Kostenstellen könnten Klarnamen (Kunden, Lieferanten) tragen → werden
  //     NIE eingebettet. Beträge, Belege, Buchungstexte, OCR-Inhalte ohnehin NIE.
  //   • sbkim-init.js ist ein klassisches Skript (kein ES-Modul-Import), darum
  //     hier gespiegelt statt aus accounts.js gelesen — und damit zugleich von
  //     jedem Live-Nutzer-Datum entkoppelt.
  var STANDARD_KONTO_LABELS = [
    "Kasse", "Bank", "Forderungen aus Lieferungen und Leistungen",
    "Abziehbare Vorsteuer 19%", "Umsatzsteuer 19%", "Umsatzsteuer-Vorauszahlungen",
    "Verbindlichkeiten aus Lieferungen und Leistungen", "Eigenkapital",
    "Privatentnahmen allgemein", "Wareneingang 19% Vorsteuer", "Löhne und Gehälter",
    "Miete", "Gas, Strom, Wasser", "Versicherungen", "Fahrzeugkosten", "Werbekosten",
    "Reisekosten Unternehmer", "Bewirtungskosten (abzugsfähig 70%)",
    "Abschreibungen auf Sachanlagen", "Porto", "Telefon", "Bürobedarf",
    "Fortbildungskosten", "Rechts- und Beratungskosten", "Buchführungskosten",
    "Sonstige betriebliche Aufwendungen", "Erlöse 19% USt", "Provisionserlöse",
    "Steuerfreie Umsätze §4 UStG",
    // Standard-Kostenstellen (KS_SEED) — generische Bereichs-Labels, kein PII.
    "Allgemein", "Vertrieb", "Produktion",
  ];
  function sampleContent() {
    var out = [];
    try {
      for (var i = 0; i < STANDARD_KONTO_LABELS.length && out.length < 32; i++) {
        var t = String(STANDARD_KONTO_LABELS[i] || "").trim();
        if (t.length) out.push(t);
      }
    } catch (e) { /* fail-soft */ }
    return out;
  }
  // Hüllen-Vektor (Selbstbeschreibung) — der Fallback, wenn der Inhalts-Pfad
  // nicht greift (Funktion fehlt / leere Stichprobe / Fehler).
  function embedDescriptionVector() {
    return window.SbkimEmbedding
      .embedPassage(RDV_CFG.domainDescription + ". " + RDV_CFG.domainKeywords.join(", "))
      .then(function (vec) { return { vec: vec, source: "description" }; });
  }

  function rdvCreateIdentity() {
    if (!window.SbkimEmbedding || !window.SbkimSpore) {
      return Promise.reject(new Error("Module 02/03 nicht geladen."));
    }
    return window.SbkimEmbedding.init()   // fragt, wenn das Sprachmodell fehlt (modellTor)
      .then(function () {
        // Inhalts-Vektor bevorzugen (Domänen-Labels), fail-soft auf Beschreibung.
        if (typeof window.SbkimEmbedding.embedContentVector === "function") {
          var samples = sampleContent();
          if (samples.length) {
            return window.SbkimEmbedding.embedContentVector(samples)
              .then(function (res) {
                if (res && res.vector) {
                  if (window.console && console.info) {
                    console.info("[BLP-SBKIM] Inhalts-Vektor aus " + samples.length + " Standard-Konto-Labels erzeugt (kein PII).");
                  }
                  return { vec: res.vector, source: "content" };
                }
                return embedDescriptionVector();
              })
              .catch(function (e) {
                if (window.console && console.warn) console.warn("[BLP-SBKIM] embedContentVector — Fallback auf Beschreibung:", e);
                return embedDescriptionVector();
              });
          }
        }
        return embedDescriptionVector();
      })
      .then(function (r) {
        return window.SbkimSpore.generateOwnSpore({
          domain: RDV_CFG.domain, endpoint: RDV_CFG.endpoint, nodeType: RDV_CFG.nodeType, nodeName: RDV_CFG.nodeName,
          domainDescription: RDV_CFG.domainDescription, domainKeywords: RDV_CFG.domainKeywords,
          domainVector: Array.from(r.vec),
          embeddingSource: r.source, embeddingVersion: 1,
        });
      });
  }
  function mountRendezvous() {
    richterAus();
    netzTor();
    modellTor();
    if (!window.SbkimRendezvousUI) return;
    // Anzeige-Name = Basis-Name + optionaler Gerätename. NUR an die Anzeige/den
    // Announce geben — NIE an generateOwnSpore (rdvCreateIdentity nutzt weiter
    // RDV_CFG.nodeName, damit die signierte Spore unverändert bleibt).
    var announceName = displayNodeName(RDV_CFG.nodeName);
    try {
      if (window.SbkimRendezvous && typeof window.SbkimRendezvous.init === "function") {
        try {
          window.SbkimRendezvous.init({ nodeName: announceName, dbSuffix: DB_SUFFIX, createIdentity: rdvCreateIdentity });   // ensureIdentity ABSICHTLICH NICHT (Stufe 0b): keine wortlose Neu-Anlage beim Seiten-Start
        } catch (e) { if (window.console && console.warn) console.warn("[BLP-SBKIM] Rendezvous (Modus A) übersprungen:", e); }
      }
      window.SbkimRendezvousUI.init({ nodeName: announceName, dbSuffix: DB_SUFFIX, corner: "bl", createIdentity: rdvCreateIdentity });
      if (window.console && console.info) console.info("[BLP-SBKIM] Rendezvous-UI gemountet (öffentlicher 🌐-Knopf).");
    } catch (e) { if (window.console && console.warn) console.warn("[BLP-SBKIM] Rendezvous-UI übersprungen:", e); }

    // Kopplung: ändert der Nutzer den Gerätenamen (Netz-Ansicht), den Anzeige-Namen
    // im Raum neu setzen — fail-soft, ohne Re-Sign der Spore.
    try {
      injectGeraetenameField();
      window.addEventListener("sbkim:geraetename-changed", function () {
        syncGeraetenameFields();
        try {
          if (window.SbkimRendezvous && typeof window.SbkimRendezvous.configure === "function") {
            window.SbkimRendezvous.configure({ nodeName: displayNodeName(RDV_CFG.nodeName) });
          }
          if (window.SbkimRendezvousUI && typeof window.SbkimRendezvousUI.configure === "function") {
            window.SbkimRendezvousUI.configure({ nodeName: displayNodeName(RDV_CFG.nodeName) });
          }
        } catch (e) { /* fail-soft */ }
      });
    } catch (e) { /* fail-soft */ }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { boot(); mountRendezvous(); });
  } else {
    boot();
    mountRendezvous();
  }
})();
