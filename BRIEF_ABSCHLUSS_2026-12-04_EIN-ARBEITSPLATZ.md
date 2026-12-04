# Abschluss: Ein Arbeitsplatz, zwei Fragen (BookLedgerPro, 04.12.2026)

Auftrag: Klaus 03.12.2026, Sitzungskette „Ein Arbeitsplatz“ (Privat-Brain-Pro `docs/KETTE_2026-12-03_EIN-ARBEITSPLATZ.md`), Zeile
**Welle A2: BookLedgerPro – Ende dieser Kette (startet niemanden)**. Keine Version erhöht (App bleibt 0.1.20), nichts veröffentlicht.

## Umgesetzt

1. **Wo arbeitest du?** Fester Name `Family_Projekt_de` beim Einrichten des Pro-Tresors (keine Namensfrage, nur bei belegtem Namen). Eigener Unterordner
   `BookLedgerPro/` war schon da. BookLedgerPro hat **keine Ablage außerhalb des Tresors** (die Buchhaltung liegt verschlüsselt im Speicher der App, Dateien
   in `BookLedgerPro/` im Tresor) – ein „In den Tresor umziehen“ gibt es hier deshalb nicht; nichts zu kopieren.
2. **Wohin sicherst du?** Einstellungen → Datensicherung: App – ein Knopf je eingestecktem Speicher, fester Ordner `BookLedgerPro Backup`, nie überschrieben,
   nachgelesen (SHA-256), Tresor abgewiesen, gleicher Datenträger ruhig gewarnt, Erklärung hinter ⓘ, keine Kästen im Kasten. PWA – „Ordner“ = Speicher wählen,
   die App legt denselben festen Unterordner an, nie überschrieben. Ohne gewählten Speicher fragt „Jetzt sichern“ zuerst danach; Abbruch → Speichern-Fenster wie
   bisher (nie blockieren).
3. **Einlesen ohne Doppelungen:** „Wiederherstellen“ und „Einspielen (ergänzen)“ ergänzen nur – gleiche Kennung = derselbe Eintrag, der auf dem Gerät bleibt
   (vorher überschrieb ein älteres Backup z. B. eine inzwischen stornierte Buchung). Zweimal einlesen ändert nichts. Sicherung eines anderen Tresors → abgewiesen
   mit Satz statt unlesbarer Einträge.
4. **Freigabe-Fehler aus Private Brain Pro 1.0.67:** BookLedgerPro selbst gab keine Freigabe zurück. **Gefunden:** das gepinnte `ModellAblagePlugin`
   (Vorlage Mein Mixarium @ `76326c5`) gibt bei neuer Wahl die alte Freigabe ungeprüft zurück. Nicht geändert; umgangen mit `modellwahlVorher/-Nachher`
   (wie Workflow PDF Pro). Neu: `Freigaben.zurueckgeben` (prüft Tresor, Sicherungsort, Modellablage), genutzt bei abgewiesener Tresor-Wahl und altem Sicherungsort.
5. PWA gleich mit (Datensicherung, Einlesen); Windows behält das Speichern-Fenster (Brücke ohne Sicherungsort, benannt).

## Für andere Repos (hier nicht geändert)

- **Mein Mixarium** `paket/android/ModellAblagePlugin.java.vorlage`: in `wahlFertig` die alte Freigabe nur zurückgeben, wenn kein anderer Teil der App
  dieselbe Adresse hält; danach in BookLedgerPro, Workflow PDF Pro, Mein Rezeptbuch u. a. nachziehen (der Umweg hier schadet dann nicht).
- **Tresor-Paket** (Quelle Workflow PDF Pro): unverändert, gibt keine Freigabe zurück – nichts nachzuziehen. Offen wie dort: `Hauptordner.VORSCHLAG`
  („Family-Projekt“) gegen den festen Namen `Family_Projekt_de`.
- **BookLedger Basic** (PWA-Klon): `src/domain/arbeitsplatz.js`, `src/core/backup.js`, `src/core/db.js`, `src/ui/datensicherung.js`, i18n nachziehen.

## Grenzen (benannt)

Nicht am Gerät, keine echte USB-SSD, kein echtes Android-Fenster; Android-Klassen nur in der CI übersetzt (JUnit-Teile lokal). Auto-Backup einmal am Tag
nicht gebaut (die Sicherung ist mit dem Passwort verschlüsselt, das nur beim Tipp abgefragt wird). Gerätewechsel mit eigenem Tresor (anderer Datenschlüssel):
nur „Einspielen (ersetzen)“, Ergänzen wird abgewiesen. Vorbestehend rot, auch auf main: `smoke_spracherkennung` 1 Zeile, `smoke_ohne_web` 2 Zeilen.

## Nachweise

`smoke_arbeitsplatz` 36 grün (darin JUnit 9) · Gegenprobe 11 gefangen, 0 durchgerutscht · `run.mjs` 2991/0 · `test-native` 68 · `smoke_tresorordner` 35 ·
`smoke_tresorplan` 11 · `smoke_design` 92 · `smoke_updatefahne` 34 · `smoke_umbau4` 23. CI: PR „Ein Arbeitsplatz“.

## Stand der Kette

BookLedgerPro ist das Ende der Kette Workflow-PDF-Pro → BookLedgerPro. Workflow-PDF-Pro: PR #90 grün, wartet auf Klaus (Zusammenführen wurde dort
von der Berechtigungsprüfung abgelehnt). Die Kette Datei-Organizer → Familienbuero-Pro → Welle B läuft getrennt; ihr Stand ist hier nicht bekannt.

## Stundennachweis

Erste Spur 04.12. ≈ 00:49 UTC, letzte ≈ 01:40 UTC; ein Block, Obergrenze ≈ 1 h inkl. Warten auf CI. Ohne Klaus (Kette), aktive Zeit nicht gemessen.
