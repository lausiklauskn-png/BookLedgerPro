# Tresorordner in BookLedgerPro (Schritt C + C2, Klaus 2026-10-27)

Der gemeinsame Ordner aller Pro-Apps (Private Brain Pro, Workflow PDF Pro, BookLedgerPro) mit **einem Passwort** und **einem
Ersatzschlüssel** (5 Teile, 3 genügen). Die Ordnerschicht ist das Paket `de.familyprojekt.tresor`, gepflegt in **Workflow PDF Pro**
(Klaus' Wahl 2026-10-27, Format: `Workflow-PDF-Pro/docs/TRESORORDNER.md`), hier byte-gleich kopiert:
`node tools/native/tresor-nachziehen.mjs --quelle ../workflow-pdf-pro` (Pins in `native/tresor-herkunft.json`, nie von Hand ändern).

## Was die App damit tut

| | Wo | Wie |
|---|---|---|
| Ordner wählen | Menü → Weiteres → **Tresorordner** (Android- und Windows-App) | Android: Androids Ordnerwahl, dauerhafte Freigabe (SD-Karte oder Tablet). Windows: Ordner-Dialog, jedes Laufwerk (auch USB-Stick), ganzer Pfad in „Tresor & Ablage“ (`windows/engine/src/DesktopTresor.java`). Den Ordner **über** „Private Brain“ wählen, nicht diesen selbst — die App warnt. |
| Anlegen / Entsperren | Knöpfe in der Ansicht | Passwort nur im **Fenster von Android** (nie in der WebView). „Auf diesem Gerät entsperrt lassen“ merkt den Hauptschlüssel im Android-Schlüsselspeicher. |
| Automatische Sicherung | `BookLedgerPro/Sicherung/` | Der ganze Bestand der App (`dumpAll`, Buchungen schon mit dem App-Schlüssel verschlüsselt) als PBV1-Datei mit dem Fach-Schlüssel — beim Gang in den Hintergrund, alle 15 Minuten, 20 s nach dem Start, aber nur wenn sich etwas geändert hat und höchstens alle 10 Minuten. „Jetzt sichern“ sichert sofort (wenn etwas geändert ist). Fehler stehen als Hinweis da. |
| Beleg-Originale | `BookLedgerPro/Belege/` | Nach jeder Sicherung (bei entsperrter App) bzw. per Knopf „Belege ins Fach legen“: jedes neue Original einzeln, mit Textauszug im Inhaltsverzeichnis — so finden die anderen Apps sie. Kein Doppel (SHA-256). |
| Eingangsfach | `Eingang-BookLedgerPro/` | Was Private Brain Pro / Workflow PDF Pro dorthin legen, steht offen in der Ansicht; „Als Beleg übernehmen“ geht den Teilen-Weg (`dateienEinlesen`) und setzt die Marke „übernommen“. Die Datei bleibt liegen. |
| Fremde Fächer | `Private Brain/`, `Workflow PDF Pro/`, `Eingang-WorkflowPDF/` | Nur lesen. Dateien im gemeinsamen Format: ansehen/teilen und übernehmen; App-eigene Dateien (z. B. Private Brains HMAC-Namen): nur die Zeile, „Öffnet nur in ihrer eigenen App“. |
| Suchen | Suchfeld oben | Wortsuche über alle Inhaltsverzeichnisse (wie bei den Belegen: Umlaute, Daten); Bedeutungssuche zusätzlich, wenn sie in den Einstellungen an ist (Vektoren nur im Speicher dieser Sitzung). |
| Einspielen | an jeder Sicherung | „Einspielen (ergänzen)“ = `importSnapshot(…, 'merge')`; „…mit Einstellungen“ = `replace` (dann gilt das App-Passwort aus der Sicherung). |
| Ersatzschlüssel | Knopf | fünf Teile `FPT1-…`, als Datei speicherbar; ein neuer Satz macht den alten ungültig. Mit drei Teilen öffnen und neues Passwort setzen. |

Teile: `android/…/BlpTresorPlugin.java` (Brücke), `native/blp-native.js` (`BLPNative.tresor`, automatische Sicherung),
`src/domain/tresorordner.js` (rein), `src/core/tresorBelege.js`, `src/ui/views/tresorordner.js`. Die PWA sieht die Ansicht nicht.

## Proben

```bash
node tests/run.mjs                       # Abschnitt „Tresorordner“ (14): Format, Fälligkeit, Fingerabdruck, Suche, Verdrahtung
node tools/native/test-native.mjs        # Pins des Pakets, Plugin: kein Passwort aus der WebView, kein Löschen
node tests/smoke_tresorordner.mjs        # echter Browser, gestellte Brücke: 30 grün
node tests/gegenprobe_tresorordner.mjs   # 11 eingebaute Fehler, je eigene rote Zeile
cd android && ./gradlew testDebugUnitTest   # TresorOrdnerTest (Paket) — in GitHub
```

## Grenzen (benannt)

- **Nicht am Gerät gemessen** — kein Tablet, keine echte SD-Karte, kein echter Passwort-Dialog. Die Browser-Probe stellt die
  Brücke; das Java-Plugin ist nur gebaut und gelintet (GitHub), nicht im Emulator gefahren.
- **Zwei Passwörter bis auf Weiteres** (Klaus' Antwort 2, Weg A): das App-Passwort von BookLedgerPro bleibt, der Tresorordner hat sein
  eigenes (gemeinsam mit den anderen Pro-Apps). Wiederherstellen aus der Sicherung braucht beide (oder Shamir der App).
- Gesichert wird der Bestand des **aktiven Mandanten**.
- Sicherungen werden nicht ausgedünnt (in einem Fach wird nichts gelöscht); sie wachsen nur, wenn sich etwas ändert.
- **Schritt D (2026-10-27):** Workflow PDF Pro (#30) und Private Brain Pro (#102) ziehen ein und führen ihr Inhaltsverzeichnis
  (`verschluesselung: "app"` → hier nur die Zeile). Private Brain legt Rechnungsmails auf Wunsch als `.eml` nach
  `Eingang-BookLedgerPro/Mails/`; „Als Beleg übernehmen“ nimmt sie über denselben Weg wie geteilte Mails (Mail-Beleg + Anhänge),
  ohne Code-Änderung hier. ⚠ Mit echtem Eingang am Gerät noch nicht gefahren.

## Ein Arbeitsplatz, zwei Fragen (Klaus 2026-12-03)

Plan: Privat-Brain-Pro `docs/PLAN_2026-12-03_EIN-ARBEITSPLATZ-ZWEI-FRAGEN.md`. **Ein Gerät, ein Arbeitsplatz. Jede Kopie auf einem anderen Datenträger.
Von Gerät zu Gerät über das Backup.** Der Nutzer wählt nur den Speicher.

- **Wo arbeitest du?** „Tresor einrichten – nur Speicher wählen“ legt den Hauptordner mit dem festen Namen `Family_Projekt_de` an
  (`TresorEinrichtung.HAUPTORDNER`, `festerName`); nur wenn dort schon ein Ordner dieses Namens mit fremdem Inhalt liegt, fragt die App. Ältere Tresore
  unter anderem Namen werden weiter am Inhalt erkannt. Das Paket `de.familyprojekt.tresor` ist unverändert (sein `Hauptordner.VORSCHLAG` heißt weiter
  „Family-Projekt“ und gilt nur noch, wenn jemand den Namen leer lässt). BookLedgerPros eigener Unterordner ist `BookLedgerPro/` wie bisher; eine Ablage
  außerhalb des Tresors gibt es in BookLedgerPro nicht (die Buchhaltung liegt verschlüsselt im Speicher der App) – „In den Tresor umziehen“ entfällt hier.
- **Wohin sicherst du?** Einstellungen → Datensicherung: ein Knopf je eingestecktem Speicher (`speicherListe`, ab Android 10 öffnet die Wahl direkt dort),
  fester Ordner `BookLedgerPro Backup` (`SicherungsOrt`), nie überschrieben, nachgelesen, Tresor abgewiesen (`SICHERUNG_IM_TRESOR`), gleicher Datenträger
  ruhig gewarnt. Die automatische Sicherung nach `BookLedgerPro/Sicherung` im Tresor bleibt daneben (sie schützt vor Verlust der App-Daten, nicht vor Verlust
  der Karte).
- **Einlesen** ergänzt nur (gleiche Kennung = derselbe Eintrag, der auf dem Gerät bleibt), auch beim „Einspielen (ergänzen)“ aus dem Fach.
- **Freigaben:** `Freigaben.zurueckgeben` gibt nur frei, was weder Tresor, Sicherungsort noch Modellablage halten; um das gepinnte `ModellAblagePlugin`
  (gibt ungeprüft zurück) legt die App vorher `modellwahlVorher` / nachher `modellwahlNachher`.

Proben: `tests/smoke_arbeitsplatz.mjs`, Gegenprobe `tests/gegenprobe_arbeitsplatz.mjs`. ⚠ Nicht am Gerät.

## Halbes Inhaltsverzeichnis (26.12.2026, ab 0.1.36)

**Fehler (bis 0.1.35, alle Pro-Apps):** Endete eine App hart, während sie das Inhaltsverzeichnis eines Fachs schrieb, blieb eine halbe Datei als neuester Stand liegen;
das Fach galt danach für alle dauerhaft als beschädigt. Dateien und ältere Stände waren noch da. **Behoben im gemeinsamen Paket** (Workflow PDF Pro @ `1b9049d`,
Erklärung dort in `docs/TRESORORDNER.md`): neue Stände erscheinen erst fertig unter ihrem Namen; ist trotzdem der neueste unlesbar, gilt der davor.

**In BookLedgerPro:**
- `heilenErlauben()` nach jedem Öffnen (`uebernehmen`, `entsperrenGemerkt`), nur zusammen mit `alleHinweise()` als `tresorHinweise` in jeder Antwort: Android
  `antworten`/`zustandJetzt` in `BlpTresorPlugin`, Windows zentral in `DesktopTresor.call`. Ausnahmen: Abbrechen und das Starten anderer Apps (dort ändert sich am Tresor nichts).
- Gezeigt wird zentral: `native/blp-native.js` umhüllt die ganze Tresor-Brücke, `src/ui/tresorBefund.js` zeigt das Fenster (je Stand einmal, Merker
  `blpr_tresor_befund_v1`) und eine ruhige Zeile (Tresorordner, Einstellungen → „Tresor & Ablage“), solange der Stand einer anderen App gilt. Es fragt nie von selbst nach.
- „Dateien ohne Eintrag suchen“ (im Fenster und bei „Pro-Übergaben“) nennt nur; „Noch einmal senden“ gibt es für den eigenen Ausgang, unter derselben Kennung
  (`proNochmalSenden`). Gelöscht wird nichts.
- Falsches Passwort ist ein neuer Versuch, mit Zusatz, wenn ein Passwort-Platz unlesbar ist (Android im selben Fenster; Windows schließt das Fenster und öffnet es mit dem Grund neu).
- Passwort-Fenster (Android) belegen ihren Knopf im selben Zug wie das Zeigen, nie über `setOnShowListener`: Ein Tipp dazwischen schloss das Fenster ohne Antwort (im Emulator aufgefallen).
- Fehlt die Schlüsseldatei `fach-bookledgerpro.json`, obwohl im Fach schon eine Datei des Tresors liegt (Fremdes wie `desktop.ini` zählt nicht), legt das Paket nie still eine neue an. Der Tresor geht trotzdem auf
  (`eigenesFach`, Android und Windows), `zustand()` nennt `fachProblem`, die Ansicht sagt den Handgriff; Schreiben ins eigene Fach wird abgelehnt
  (`TRESOR_FACH_SCHLUESSEL_FEHLT`, ausgetauscht `…_ANDERS`). `fachEinziehen` braucht BookLedgerPro nicht: Es bringt keinen eigenen Tresorschlüssel mit.
- Ein Arbeits-Thread: Android `PluginWorker("tresor")`, Windows `blp-tresor` in `DesktopService`.

**Grenzen:** Fehlt im eigenen Fach der letzte Eintrag (eine Sicherung oder ein Beleg-Original), legt die nächste Sicherung ihn neu ab; die alte Datei bleibt ohne Eintrag liegen.
Eine schon abgeschnittene `fach-….json` aus einer älteren App wird nie von selbst ersetzt (Handgriff in der Anleitung von Workflow PDF Pro). Nicht am Gerät.

Proben: `tests/smoke_tresor_befund.mjs`, `tests/bestand-0.1.35/` (Tresor, mit dem Motor der Fassung 0.1.35 angelegt, nur Erfundenes; nie ändern), `windows/engine/tests/EngineTests.java` (`halberStand`), `tools/native/tresor-anschluss-pruefen.mjs`, Gegenprobe
`tests/gegenprobe_tresor_befund.mjs`; Emulator `NativeTresorBefundTest` mit Gegenprobe-APK (`tools/native/tresor-befund-geraet.sh`, Job „umstellungen“); Windows
installiert `windows/pruefung/installed.mjs` (falsches Passwort).
