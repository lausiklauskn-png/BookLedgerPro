/* „Seiten putzen“ + Texterkennung „Genau“/„Schnell“ vor jeder Texterkennung von BookLedgerPro
 * (Auftrag 09.12.2026 über die Hauptsitzung: gemeinsamer Lesekern aus Workflow PDF Pro, Vorlage dort native/native-lesekern.js).
 *
 * Der Lesekern liegt byte-gleich unter assets/lesekern/ (Pin assets/lesekern-herkunft.json, nie von Hand ändern). Diese Datei ist
 * BookLedgerPro-eigen: sie bindet ihn EINMAL an, bevor Tesseract geladen wird (index.html lädt sie direkt nach seite-putzen.js und
 * paddle-leser.js, vor src/main.js). Tesseract lädt erst bei Bedarf (assets/wfpdf/scanner.js, Stapel prüfen) und setzt dabei
 * window.Tesseract – der Kern fängt diese Zuweisung ab: jede Leinwand wird vor dem Lesen geputzt (Farbmuster, Papier, Schräglage),
 * automatisch aufgeteilt (PSM 3 statt PSM 6), Kästen auf die ungeputzte Seite zurückgerechnet, Wortebene (data.woerter/unsicher).
 * Das gespeicherte Bild/PDF wird nie verändert.
 *
 * Ausgenommen: der Prüfkern (assets/pruefer-anhang.js). Er sucht versteckte Anweisungen, auch blasse – Schutz bleibt unverändert.
 * Ab Werk an. Aus nur für Proben/Gegenproben: localStorage „blpr_seite_putzen_v1“ = „aus“.
 */
(function () {
  'use strict';
  var Kern = window.WFPSeitePutzen;
  if (!Kern) return;
  var SCHLUESSEL = 'blpr_seite_putzen_v1', LESER = 'blpr_texterkennung_v1';
  var mehr = window.WFPPaddleLeser && window.WFPPaddleLeser.mehrfaden ? window.WFPPaddleLeser.mehrfaden() : !!self.crossOriginIsolated;
  // Ab Werk (Auftrag der Leitsitzung 09.12.2026): Windows-Hülle (isoliert, COOP/COEP in tauri.conf.json → mehrere Rechenfäden) „Genau“;
  // Android-Hülle „Schnell“ (die Android-WebView kann sich nicht isolieren → 1 Faden, gemessen in Workflow PDF Pro 4,4× langsamer).
  // Browser/PWA: „Genau“ nur, wenn die Seite isoliert ist. Wählbar bleibt beides (Einstellungen → Texterkennung).
  var plattform = window.BLPNative && window.BLPNative.plattform;   // native/blp-native.js lädt vor dieser Datei (nur in der App)
  var windows = plattform === 'windows', android = plattform === 'android';
  var VORGABE = !android && mehr && (navigator.hardwareConcurrency || 1) >= 2 && (windows || self.crossOriginIsolated) ? 'genau' : 'schnell';
  function wahl() { try { var w = localStorage.getItem(LESER); return w === 'schnell' || w === 'genau' ? w : VORGABE; } catch (_) { return VORGABE; } }
  var stand = { fassung: Kern.FASSUNG, geputzt: 0, ausgelassen: 0, paddle: 0, ersatz: 0, letzte: null };
  function an() { try { return localStorage.getItem(SCHLUESSEL) !== 'aus'; } catch (_) { return true; } }
  function vomPruefkern() { try { return /pruefer-anhang\.js/.test(String(new Error().stack || '')); } catch (_) { return false; } }
  window.WFPLesekern = {
    stand: stand, an: an, wahl: wahl, vorgabe: VORGABE, mehrfaden: mehr,
    waehlen: function (w) { try { localStorage.setItem(LESER, w === 'schnell' ? 'schnell' : 'genau'); } catch (_) {} },
    lizenz: 'PaddleOCR-Modelle (Apache-2.0), ONNX Runtime Web (MIT), Tesseract (Apache-2.0) – Texte in der App unter assets/lesekern/ und vendor/tesseract/.'
  };
  Kern.fensterAnbinden(window, {
    an: an,
    leser: function () { return wahl() === 'genau' ? 'paddle' : 'tesseract'; },
    paddle: function () { return window.WFPPaddleLeser || null; },
    auslassen: function () { var j = vomPruefkern(); if (j) stand.ausgelassen++; return j; },
    melde: function (m) { stand.geputzt++; stand.letzte = m; if (m.leser === 'paddle') stand.paddle++; if (m.ersatz) { stand.ersatz++; stand.ersatzGrund = m.ersatz; } }
  });
})();
