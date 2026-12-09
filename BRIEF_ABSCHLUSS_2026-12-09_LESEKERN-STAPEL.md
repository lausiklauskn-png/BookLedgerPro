# Abschluss 09.12.2026 — Lesekern + „Stapel prüfen“ (Belege) + Masse (Bausitzung M3)

Auftrag der Leitsitzung M (im Auftrag der Hauptsitzung Familienakte; Klaus: „los“). Zweig `claude/lesekern-stapel`, Fassung **0.1.27**
(Android Code 28, Windows gleich), `sw.js` v320. **Nichts veröffentlicht, kein Release-Workflow gestartet.**

## Was gebaut ist

**A – Gemeinsamer Lesekern** (Workflow PDF Pro `native/lesekern/` @ `b21607e8f43a8fc27781f921a0fc1b61cf815aaf`)
- Ganzer Ordner **byte-gleich** unter `assets/lesekern/` (11 Dateien, 27,6 MB: `seite-putzen.js`, `paddle-leser.js`, PaddleOCR-Modelle, onnxruntime-web).
  Pin `assets/lesekern-herkunft.json` (Quelle, Commit, SHA-256 je Datei); Werkzeug `tools/lesekern-nachziehen.mjs` (`--quelle … --commit …` / `--pruefen`);
  `.gitattributes` hält Zeilenenden fest. CI: `ci.yml` prüft den Pin, `tests/gegenprobe_lesekern.mjs` (Byte ändern → rot, 9/9).
- Anschluss `assets/lesekern-anschluss.js` (BLP-eigen, Vorlage `native/native-lesekern.js`): `WFPSeitePutzen.fensterAnbinden(window, { leser, paddle, auslassen })`,
  in `index.html` per `defer` vor `src/main.js` (also vor jedem Laden von `tesseract.min.js`). Prüfkern (`assets/pruefer-anhang.js`) ausgelassen. PSM 3 statt 6.
  Einstellungen → Kasten **„Texterkennung“** (Genau/Schnell, „ab Werk“, Lizenzzeile hinter ⓘ), gemerkt `blpr_texterkennung_v1`.
- Ab Werk (Klaus' Regel, wie WPP #105 @ `dd7f719`): **„Genau“ nur unter Windows** (Hülle isoliert, mehrere Fäden), **Android und PWA „Schnell“**.
- Hüllen: Windows `tauri.conf.json` → `app.security.headers` COOP `same-origin` + COEP `credentialless` (keine CSP in BLP, also kein `blob:`/WASM-Problem).
  Android `Isolation.java` (+ `IsolationTest`): jede eigene Antwort von localhost trägt COOP/COEP/DIP – vorbereitet, die WebView isoliert trotzdem nicht.
- `sw.js`: eigener Vorrat `blpr-lesekern-b21607e` (bleibt beim Versionswechsel).

**B – Stapel prüfen** (Familienakte main `880a9dd8b6f328d18f922ad489e216815db91221`, #345; `index.ts` als Vorlage nachgebaut)
- Kern `lib/stapel-kern/erkennung.ts` + `lesbar.ts` **per Werkzeug** nach JS (`node:module` `stripTypeScriptTypes`, nur Typen entfernt):
  `src/vendor/stapelkern/`, Pin `stapel-herkunft.json` mit Quell-SHA und Ergebnis-SHA; `tools/stapelkern-nachziehen.mjs --pruefen` in der CI.
- `src/domain/stapel.js` (Vorlage `index.ts`): Analyse Seite für Seite, Zerlegen, **Vorschlag je Beleg** (Datum, Betrag, Lieferant, Art, Konto-Vorschlag) und
  **Fälligkeiten** (zahlbar bis, fällig am, Abbuchung am, Skonto bis, „innerhalb von 14 Tagen“) mit Textstelle.
- `src/ui/stapelLesen.js` (Browser: pdf.js, Tesseract über den Lesekern, Wortebene → unsichere Wörter; gelesene Seiten **verschlüsselt** im Gerätespeicher),
  `src/ui/pdfLeser.js` (Scrollband wie PDF-Leser: Miniaturen, Suche gelb, „Seite x von n“, Springen, Zoom/Doppeltipp/Spreizen, Drehen, unsichere Wörter
  gelb → ändern/✓/×, Zähler + „nächstes“ + „Alle als richtig“), `src/ui/stapelPruefen.js` (Fenster 1 Wählen · 2 Trennen · 3 Einordnen · 4 Ablegen).
- Reihenfolge wie Klaus will: Wählen startet **sofort** im Hintergrund (Putzen → Erkennung → Trennen → Vorschläge), Meldung „n Belege bereit zum Prüfen“,
  erst dann Schnitte und Einordnung bestätigen. Trennlinien: durchgezogen = Trennblatt, gestrichelt = Vorschlag, Tipp in den Spalt = Schnitt, „nächste unsichere“.
  Seiten weglassen (leer/fast leer/Trennblatt/doppelt vorgeschlagen, Beilage als Hinweis, Rückgängig). **Ablegen**: nur bestätigte Belege, verschlüsselt,
  erkannter (korrigierter) Text am Beleg; angehakte Fälligkeit → **offene Verbindlichkeit mit Fälligkeitsdatum** (vorhandene Fristen), gebucht wird nichts.
  **Zurückholen** (Ergebnis und „Zuletzt aufgeteilt“). **Lesbare Kopie** (ab Werk aus, Hinweis „nicht verschlüsselt“): Ordnerwahl im Browser
  (`showDirectoryPicker`, gemerkt), in der App je Datei „Speichern unter“; Name `JJJJ-MM-TT_Absender_Titel.pdf`, Metadaten, Textschicht.
- Trennblatt `assets/trennblatt-bookledgerpro.pdf` (`tools/trennblatt-erzeugen.mjs`): **derselbe QR „FA-TRENNBLATT-1“**, Aufschrift „BookLedgerPro“.
- Belege → Knopf **„Stapel prüfen“**; neue PDFs im Tresor-Eingang werden beim Öffnen des Fensters von selbst gelesen (keine Daueraufsicht über Ordner).

**C – Masse**: Seite für Seite, Fortschritt „Seite 37 von 120, Datei 4 von 31“ (Fenster und Meldung am Rand), Abbrechen, **Fortsetzen an der letzten Stelle**
(gemerkte Seiten verschlüsselt, auch nach Neustart wenn dieselben Dateien neu gewählt werden), Android: `ProHintergrund` (Vordergrund-Dienst mit Mitteilung).

**D – CI**: `tools/ci/gradle-mit-wiederholung.sh` byte-gleich aus WPP #100 (Pin `tools/ci/HERKUNFT.json`); `android.yml` mit `cache: gradle` + Wiederholung,
`android-release.yml` nur Wiederholung (Datei geändert, **nicht ausgelöst**).

## Proben
`run.mjs` 3069/0 · `smoke_stapel` 32/0 · `smoke_lesekern` 20/0 · `gegenprobe_lesekern` 9/9 · `gegenprobe_stapel` 5/5 · `test-native` 68/0 · `smoke_windows` 23/0 · `smoke_design` 92/0 · `smoke_umbau4` 23/0 · `smoke_scanner` 13/0 · `smoke_befunde10` 54/0 · `smoke_updatefahne` 34/0 · vorbestehend wie auf main: `smoke_ohne_web` 26/2, `smoke_spracherkennung` 18/1. Dateien: `run.mjs` · `smoke_lesekern` · `smoke_stapel` · `gegenprobe_lesekern` · `gegenprobe_stapel` · `test-native` · JUnit `IsolationTest` (nur CI).

## Grenzen (ehrlich)
- Nicht am Gerät: Android-WebView (1 Faden, Paddle ~4× langsamer), Windows-WebView2 mit den neuen Kopfzeilen, Vordergrund-Dienst bei Bildschirm aus.
- Stapel-Fenster nur Deutsch (wie in der Familienakte); Android: lesbare Kopie über „Speichern unter“ je Datei (keine Ordnerwahl mit Freigabe gebaut).
- Java nur in der CI übersetzt.

## Für BookLedger-Basic (geänderte/neue Dateien)
Siehe Bericht an M und PR-Beschreibung (Liste „Für Basic“).

## Stundennachweis
Erste Spur 09.12. ≈ 21:10 UTC (Sitzungsbeginn) – letzte Spur ≈ 22:20 UTC (nach Merge); Obergrenze ≈ 1 h 10 min. Ein Block, ohne Klaus (Auftrag der Leitsitzung), aktive Zeit nicht gemessen.
