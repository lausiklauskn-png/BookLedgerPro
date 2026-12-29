# PULS.md — Lückenloser Nachfolge-Brief (Stand-Schnappschuss)

## Stand: 0.1.41 veröffentlicht, 29. Dezember 2026 (ausgelöst von der Hauptsitzung Workflow PDF Pro)

**BookLedgerPro 0.1.41** (Android Code 42, Windows gleich, `sw.js` v339), Inhalt #544, beide aus main `d0c3fda`. Freigabe: Klaus' Dauerregel vom 29.12.2026; Datenschutztexte sind seit demselben Tag mit genehmigt.
- **Android:** Lauf 52599470301, Release `v0.1.41`, `BookLedgerPro-0.1.41.apk`, 106 658 778 B, SHA-256
  `1259c678eb6649ecb375f3ed677858fcf3ac9ac96948ea2cb9ea814207521554` (mit der Angabe von GitHub verglichen), eigener Server `https://family-projekt.de/updates/bookledgerpro/BookLedgerPro-0.1.41.apk`.
- **Windows:** Lauf 52599493176, `BookLedgerPro-Windows-0.1.41-x64-setup.exe`, 118 587 887 B, SHA-256
  `0256218af28046695d1b4e3d68c7b681c4e78dc0c77d6584d79b7182b600c0c1` (von der Hauptsitzung gemeldet), eigener Server `https://family-projekt.de/updates/bookledgerpro/BookLedgerPro-Windows-0.1.41-x64-setup.exe`.
- **BookLedger Basic:** Entwurf #73 (`b8bc64a`), gemergt wird durch die Hauptsitzung.
- **Nicht geprüft:** nicht am Gerät, nicht am eigenen Windows-PC, Portemonnaie nicht gegen den echten Server, keine echten Belege.

**Nicht erneut auslösen, nächste Fassung 0.1.42.**

**Vorgemerkt für 0.1.42 (29.12.2026):**
- 34 Proben `smoke_*` stehen in keiner CI (auch `smoke_eingang`, `smoke_belegsuche`, `smoke_steuer`, `smoke_stapel`): aufnehmen, vorher die veralteten richten. `smoke_ohne_web` ist seit 0.1.41 drin; ihr nachgestellter Tresor nannte Kennung, Größe, SHA-256 und Absender nicht.
- Portemonnaie: Nach einem Storno lässt sich der berichtigte Betrag nicht neu übernehmen (nur von Hand). Mehrere gleich hohe Abhebungen binnen drei Tagen ohne gemeinsame Kennung können falsch gepaart werden. Einnahmen ohne erkennbare Art landen als Vorschlag auf 4980.
- Monatsübergabe mit Bon-PDFs aus dem Portemonnaie (Eingang im Pro-Tresor, `gid` und `beleg.sha256` je Posten; bei „Privat oder Firma“ eigene Art `portemonnaie-firma`, damit ältere Fassungen sie abweisen statt den vollen Betrag zu buchen).

**Was ist neu in 0.1.41 (Text für Klaus):**
- Neue Ansicht „Portemonnaie“: BookLedgerPro liest auf Wunsch beim Portemonnaie der Privatakte oder Familienakte mit. Ab Werk ist das aus. Übernommen wird nur, was du antippst, als Entwurf und nie doppelt.
- Steht derselbe Betrag schon in den Büchern, fragt die App vorher nach, auch beim Bankauszug.
- Kein Absturz mehr, wenn die App während einer längeren Arbeit geschlossen wird.

## Stand: 0.1.40 veröffentlicht, 29. Dezember 2026 (ausgelöst von der Hauptsitzung Workflow PDF Pro)

**BookLedgerPro 0.1.40** (Android Code 41, Windows gleich, `sw.js` v338), Inhalt #542, beide aus main `e586f5c`. Freigabe: Klaus' Dauerregel vom 29.12.2026 („Wenn etwas fertig ist, kann es veröffentlicht werden.“).
- **Android:** Lauf 52489927118, Release `v0.1.40`, `BookLedgerPro-0.1.40.apk`, 106 609 151 B, SHA-256
  `01aebc27827699f514c7e77f61f0f181a14a09ec181174a0bbb27734af02d092` (von der Hauptsitzung geladen, hier mit der Angabe von GitHub verglichen), eigener Server `https://family-projekt.de/updates/bookledgerpro/BookLedgerPro-0.1.40.apk`.
- **Windows:** Lauf 52489949816, `BookLedgerPro-Windows-0.1.40-x64-setup.exe`, 118 544 263 B, SHA-256
  `ea83908804e7941efd794ab81184d281894b6c94b445ab08598929fd9df9e036` (steht so im Protokoll des Laufs), eigener Server `https://family-projekt.de/updates/bookledgerpro/BookLedgerPro-Windows-0.1.40-x64-setup.exe`.
- **Ein Job war erst rot:** „umstellungen“ auf main (Lauf 52484556777) brach mit einem Absturz beim Schließen der App ab (`ProHintergrundPlugin.vorrang`), nach genau einem Neustart war er grün. Der Fehler ist älter als 0.1.40 und in 0.1.40 **noch nicht behoben** (siehe Vormerkung).
- **BookLedger Basic:** Entwurf #72 (`8891d8d`), gemergt wird durch die Hauptsitzung.
- **Nicht geprüft:** nicht am Gerät, nicht am eigenen Windows-PC, keine echten Belege, keine echte Antwort einer KI; `family-projekt.de` ist aus der Sitzung gesperrt.

**Nicht erneut auslösen.**

**Vorgemerkt für 0.1.41:**
- „Skonto 3 % gezogen/gekürzt/genutzt“ und „Gutschein … angewendet“ in `SCHON_VERRECHNET` (`extract.js`).
- **Erledigt auf `claude/blp-141-portemonnaie`:** `ProHintergrundPlugin.vorrang` (gemeinsamer Baustein, Quelle Private Brain Pro): Beim Schließen der App kann die WebView schon weg sein, dann stürzt der Aufruf ab (NullPointerException, Job „umstellungen“ auf main `e586f5c`, 29.12.2026). Älter als 0.1.40. Behoben wird an der Quelle, danach hier mit `tools/native/bedienung-nachziehen.mjs` nachziehen.
**Weiter offen:** Baustein „Lämpchen + Diskette“ erst nach Workflow PDF Pro 1.0.40; `pro-pdf-rein` Fassung 10; `FASSUNG_JAHR` 2027 bei der ersten Fassung, die im neuen Jahr gebaut wird (bis dahin zählt die Geräteuhr).

**Was ist neu in 0.1.40 (Text für Klaus):**
- Der Satz „Bei Zahlung innerhalb von 10 Tagen 2 % Skonto“ und Werbung für den nächsten Einkauf („Gutschein 5 EUR beim nächsten Einkauf“) unter der Summe lösen keine Nachfrage mehr aus. Steht dort ein Betrag, der abgezogen wird, fragt die App weiter nach.
- Angebotsplaner: Listen mit Namen werden vor der KI verdeckt, zum Beispiel „Namen für den Druck“. Neu ist das Feld „Diese Angaben auch verdecken“ für alles, was in der Vorschau noch lesbar ist.
- Bedarfsanalyse: Im „Bauauftrag“ bleiben gewöhnliche Sätze besser lesbar, Namen und Anschriften sind weiter verdeckt.
**Benannte Grenzen:** „Gutschein für nächsten Einkauf 5,00“ mit dem Betrag in der letzten Spalte fragt weiter nach. „Skonto 10 Tage 3,86“ (höchstens 5 % der Summe) gilt als Angebot, nicht als Abzug. „Sie sparen 5,00“ ohne Schlussbetrag bleibt sicher mit der Summe. „Diagnose: I10.90 G, E11.9“ lässt den zweiten Code lesbar.

## Stand: 0.1.39 veröffentlicht, 29. Dezember 2026 (ausgelöst von der Hauptsitzung Workflow PDF Pro)

**BookLedgerPro 0.1.39** (Android Code 40, Windows gleich, `sw.js` v337), Inhalt #540, beide aus main `b20b10e`.
- **Android:** Lauf 52467905559, Release `v0.1.39`, `BookLedgerPro-0.1.39.apk`, 106 354 217 B, SHA-256
  `8aa8e6e508227dd43394d38db08cb9afc25f0717cede6c6856f9ab65ed29cbc3` (Datei von GitHub geladen und nachgerechnet), eigener Server `https://family-projekt.de/updates/bookledgerpro/BookLedgerPro-0.1.39.apk`.
- **Windows:** Lauf 52467923828, `BookLedgerPro-Windows-0.1.39-x64-setup.exe`, 118 530 543 B, SHA-256
  `75bec5343cc56651d42883a32a8043223467f19dee619a8da5606d8706207009` (aus dem Protokoll des Laufs), eigener Server `https://family-projekt.de/updates/bookledgerpro/BookLedgerPro-Windows-0.1.39-x64-setup.exe`.
- **BookLedger Basic:** #71 gemergt (main `f8d7668`).
- **Nicht geprüft:** nicht am Gerät, nicht am eigenen Windows-PC, kein echtes Sprachmodell, kein echtes Relais, keine echten Belege; `family-projekt.de` ist aus der Sitzung gesperrt.

**Was ist neu in 0.1.39 (Text für Klaus):**
- Ist die Summe auf einem Beleg schlecht zu lesen („5.077 39“), nimmt die App nicht mehr still den größten Posten. Sie sagt, was sie nicht lesen kann.
- Zwischensumme, Rabatt, Gutschein, Leergut und Steuerzeilen: Als Betrag gilt nur noch die Endsumme. Bis 0.1.38 konnte die Zwischensumme vor dem Rabatt als sicher gelten. Steht unter der Summe noch ein Abzug, ein Zuschlag, ein Posten oder ein anderer Betrag, fragt die App nach, egal wie das letzte Wort heißt.
- Stehen mehrere Beträge ohne Summe auf dem Beleg, ist ein Trinkgeld nicht in der Summe enthalten oder nennt die Kartenzahlung etwas anderes, fragt die App nach.
- Bar gegeben und Rückgeld: Das gegebene Geld gilt nie mehr als Rechnungsbetrag. Die App rechnet gegeben minus Rückgeld nach.
- Kontoauszug als Text (Leser ab Werk aus): „1,200.00“ wird als 1.200,00 gelesen und nicht mehr als 200,00. Das Einlesen bricht bei „1 409,46 Haben“ nicht mehr ab. Fehlt an einer Zahl das Zeichen, gilt das Plus nur als angenommen.
- „Beträge bitte prüfen“ sieht jeden Beleg noch einmal durch, auch die schon geprüften. Geändert wird dabei nichts.
- Bedarfsanalyse, „Bauauftrag“: Die Datei ist für eine KI-Sitzung gedacht. Darin sind jetzt auch Namen und Anschriften im freien Text verdeckt, nicht nur die Kundenfelder, und zwar immer, auch wenn der Datenschutz vor der KI auf „Aus“ steht. Im eigenen Fenster entsteht kein Bauauftrag mehr, dort fehlen die Stammdaten.
- Einstellungen, „Pseudonymisieren“: verdeckt jetzt genauso gründlich wie vor jeder Anfrage an die KI.
- Namen in Listen werden jetzt auch dann verdeckt, wenn nur eine Spalte Personen nennt, zum Beispiel „Nachname, Vorname – Klasse“ oder „Name – Beitrag“. Vorher konnte ein unbekannter Name dort lesbar an die KI gehen.
- Eigenes Netz (Test): Der Fehler mit der falschen Kennung beim ersten Verbinden ist jetzt an der Quelle behoben, auch im Angebotsplaner und in der Bedarfsanalyse.
- Liegt das Sprachmodell schon auf dem Gerät, finden Angebotsplaner und Bedarfsanalyse es jetzt auch ohne Internet.
- „Anderen antworten“ sagt jetzt, wenn dafür noch das Sprachmodell fehlt.
- „Ausgezahlt“ und „gutgeschrieben“ im Beleg zählen als Erstattung: Der Betrag gilt dann nicht als sicher.
**Benannte Grenzen:** In Listen bleibt der Vorname oder Name lesbar bei der Überschrift „Vorname Nachname“ vor mehreren Leerzeichen und bei Kommas als Trennzeichen neben Beträgen mit Komma (an die Quelle der Maske gemeldet). Eine falsch gelesene Ziffer („5“ statt „6“) kann niemand erkennen. Kontoauszug als Text: Geht die Rechnung auch mit einem falschen Vorzeichen auf, fällt das nicht auf. Leerraum oder Komma als Tausenderzeichen gilt meist als unsicher. Belege mit mehreren Beträgen ohne Summe fragen jetzt immer nach. Nicht am Gerät, kein echtes Sprachmodell, kein echtes Relais.

## Stand: 0.1.38 veröffentlicht, 28. Dezember 2026 (ausgelöst von der Hauptsitzung Workflow PDF Pro)

**BookLedgerPro 0.1.38** (Android Code 39, Windows gleich, `sw.js` v336), Inhalt #538, beide aus main `90f3188`.
- **Android:** Lauf 52365553876, Release `v0.1.38`, `BookLedgerPro-0.1.38.apk`, 106 189 914 B, SHA-256
  `97eaadd2fc28992045481a4eedc7dc5e0ee219dcfc544f93fd7c9a60d0ed7a5c` (Angabe von GitHub, von der Hauptsitzung geladen und verglichen), eigener Server `https://family-projekt.de/updates/bookledgerpro/BookLedgerPro-0.1.38.apk`.
- **Windows:** Lauf 52365580237, `BookLedgerPro-Windows-0.1.38-x64-setup.exe`, 118 455 162 B, SHA-256
  `cda4bfe8e8ade41a61c38181ca5039c53322db00e2139e0336234f12fd908e64` (aus dem Protokoll des Laufs), eigener Server `https://family-projekt.de/updates/bookledgerpro/BookLedgerPro-Windows-0.1.38-x64-setup.exe`.
- **BookLedger Basic:** Entwurf #70 (`f042fc9`), gemergt wird durch die Hauptsitzung.
- **Nicht geprüft:** nicht am Gerät, nicht am eigenen Windows-PC, kein echtes Sprachmodell, kein echtes Relais; `family-projekt.de` ist aus der Sitzung gesperrt.

**War vorgemerkt für 0.1.39 (Stand oben):**
- `extract.js`: „ausgezahlt“ fehlt in `KOMMT_ZURUECK`; ein ausgezahltes Kartenguthaben gilt sonst nicht als Erstattung.
- `kennungHeilen()` in `sbkim/sbkim-init.js` meldet „neu geschrieben“, bevor es geschehen ist.
- Angebotsplaner und Bedarfsanalyse: liegt die Kopie des Sprachmodells von family-projekt.de auf dem Gerät und der Server antwortet nicht, halten sie es für nicht vorhanden.
- Danach die berichtigten Module 01 und 02 aus Sage nachziehen, auch in den beiden eingebetteten Apps (dort kann beim ersten Verbinden noch eine fehlerhafte Kennung entstehen).
- Weiter offen: `pro-pdf-rein` Fassung 10, `FASSUNG_JAHR` 2027 bei der ersten Fassung im neuen Jahr.

**Was ist neu in 0.1.38 (Text für Klaus, alles seit 0.1.37):**
- Fehlt im Kontoauszug das Minus am Kontostand, merkt die App das an der Rechnung und fragt dich. Vorher ist keine Zeile buchbar. (Der Leser für Text-Auszüge bleibt ab Werk aus.)
- Steht im Beleg eine Restzahlung, ein Abschlag oder eine andere Währung, gilt der Betrag nie als sicher.
- „Bestand 28.12.“ in der Kasse ist ein Tag und kein Betrag: Die App fragt nach.
- Die Suche nach Bedeutung sagt jetzt, wenn Belege nicht eingeordnet werden konnten oder das Sprachmodell nicht antwortet, und bietet „Erneut versuchen“ an.
- Bevor die App das Sprachmodell (118 MB) lädt, fragt sie jetzt überall: auch bei „Antwort holen“ im Netz, bei „Passendes Konto finden“, beim ersten Verbinden, bei „Einordnen“ und im Angebotsplaner.
- Akonto, Teilbetrag, Einbehalt, Erstattung oder Guthaben im Beleg: Der Betrag gilt dann nie als sicher.
- Wer während des Ladens noch einmal tippt, bricht den Download nicht mehr ab.
- Eigenes Netz (Test): Beim ersten Verbinden konnte ein Gerät eine fehlerhafte Kennung bekommen, dann kam nie eine Antwort. Das ist behoben; betroffene Geräte richtet die App beim nächsten Öffnen.
- Die Sicherung wird kleiner: Was die Suche nach Bedeutung berechnet hat, liegt nicht mehr darin. Nach dem Einspielen tippst du einmal auf „Einordnen“.

## Stand: 0.1.37 veröffentlicht, 28. Dezember 2026 (ausgelöst von der Hauptsitzung Workflow PDF Pro)

**BookLedgerPro 0.1.37** (Android Code 38, Windows gleich, `sw.js` v335), Inhalt #537, beide aus main `e35e808`.
- **Android:** Lauf 52319959580, Release `v0.1.37`, `BookLedgerPro-0.1.37.apk`, 106 152 882 B, SHA-256
  `44eec199a4e63d8838a6bbcd32e19a786783ef23357d960e45c90ab2d3d43598` (Angabe von GitHub, von der Hauptsitzung geladen und verglichen), eigener Server `https://family-projekt.de/updates/bookledgerpro/BookLedgerPro-0.1.37.apk`.
- **Windows:** Lauf 52319984485, `BookLedgerPro-Windows-0.1.37-x64-setup.exe`, 118 378 213 B, SHA-256
  `a3172d19565cc091823b77538d9de323aa1a72378cf4654ca76b6b0763e3d653` (aus dem Lauf, Angabe der Hauptsitzung), eigener Server `https://family-projekt.de/updates/bookledgerpro/BookLedgerPro-Windows-0.1.37-x64-setup.exe`.
- **BookLedger Basic:** #69 gemergt (main `5e3f4ed`).
- **Nicht geprüft:** nicht am Gerät und nicht am eigenen Windows-PC; `family-projekt.de` ist aus der Sitzung gesperrt.

**Was ist neu in 0.1.37 (Text für Klaus, alles seit 0.1.36):**
- Beträge ab 1.000 Euro werden jetzt richtig gelesen, auch wenn beim Scan der Punkt fehlt oder verrutscht ist. Vorher wurde aus „1409,46“ in der Liste der Positionen 409,46, und aus „1 409,46“ auch im Buchungsvorschlag.
- Ist ein Betrag nicht sicher zu lesen, stehen zwei verschiedene da oder geht die Rechnung nicht auf, steht das dabei. Dann wird nie von selbst eine Buchung angelegt.
- Unter „Belege“ siehst du einmal, welche älteren Belege davon betroffen sind. Die App ändert dort nichts: Du siehst alten und neuen Betrag und entscheidest selbst.
- Tippst du „1.409“ in ein Betragsfeld, sind das jetzt 1.409 Euro und nicht mehr 1,41 Euro.
- Das Sprachmodell (118 MB) lädt auch bei „Überall suchen“ und im Tresorordner nie ungefragt. Fehlt es, sagt die App, dass nur nach Wörtern gesucht wurde.
- Das Netz ist jetzt aus, bis du es einschaltest (Netz → Mycel). Vorher hat sich die App beim Öffnen von selbst verbunden. Das eigene Netz ist als Test gekennzeichnet, und aus Belegen antwortet die App nur dort.
- Angebotsplaner und Bedarfsanalyse: Im Netz-Fenster ließ sich noch eine KI einschalten, die Frage und Treffer unverdeckt bekam. Das ist jetzt auch dort abgeschaltet.
- Mikrofon: Tippst du genau in dem Augenblick auf Stopp, in dem die Aufnahme von selbst endet, fängt keine neue an.
- Pro-Tresor: Liegt eine verlorene Schlüsseldatei wieder da, verschwindet der Hinweis von selbst.
- Die App sagt über Datenschutz, EU und GoBD nur noch, was belegt ist. Neu genannt: Der Angebotsplaner nutzt einen KI-Anbieter in den USA.
- Das Impressum nennt jetzt ausdrücklich, dass die Haftung für Vorsatz, grobe Fahrlässigkeit und Schäden an Leben, Körper und Gesundheit bleibt.

## Stand: 0.1.36 veröffentlicht, 26. Dezember 2026 (ausgelöst von der Hauptsitzung Workflow PDF Pro)

**BookLedgerPro 0.1.36** (Android Code 37, Windows gleich, `sw.js` v334), Inhalt #535 (Tresor-Paket @ `1b9049d`, #533 @ `91c8dbb`, Nutzungshinweis #536), beide aus main `eac9db0`.
- **Android:** Lauf 51980073404, Release `v0.1.36`, `BookLedgerPro-0.1.36.apk`, 106 136 321 B, SHA-256
  `a00f320602edfd9387509abfaa09ccdc079744d1664548ed8e05fc115a960b13` (Angabe von GitHub, nicht selbst geladen), eigener Server `https://family-projekt.de/updates/bookledgerpro/BookLedgerPro-0.1.36.apk`.
- **Windows:** Lauf 51980089939, `BookLedgerPro-Windows-0.1.36-x64-setup.exe`, 118 355 684 B, SHA-256
  `a3b6ebf84813219aa845457c770298d1b2a3794f78ce9dd86aed2f2ca6aa1062` (aus dem Laufprotokoll), eigener Server `https://family-projekt.de/updates/bookledgerpro/BookLedgerPro-Windows-0.1.36-x64-setup.exe`.
- **Nicht geprüft:** nicht am Gerät und nicht am eigenen Windows-PC; `family-projekt.de` ist aus der Sitzung gesperrt.

**Nicht erneut auslösen, nächste Fassung 0.1.37.**

**Was ist neu in 0.1.36 (Text für Klaus, alles seit 0.1.35):**
- Pro-Tresor: Wird eine App mitten im Speichern beendet, bleibt der Ordner benutzbar. Vorher galt das Fach danach für alle Pro-Apps als beschädigt. Das gilt auch, wenn ein Ordner gerade zum ersten Mal angelegt wird.
- Passiert es doch, sagt BookLedgerPro genau, welcher Ordner und welche App betroffen sind. Gelöscht wird nichts.
- Dateien, die dadurch aus der Liste gefallen sind, findet „Dateien ohne Eintrag suchen“. Eigene kannst du mit einem Tipp noch einmal senden, ohne dass etwas doppelt ankommt.
- Falsches Tresor-Passwort: Du kannst es gleich noch einmal versuchen.
- Große Ordner im Tresor gehen ab Android 8 schneller auf.
- Liegt das Sprachmodell auf einer Karte, die gerade nicht steckt, lädt die App nichts neu. Sie sagt es und macht weiter, sobald die Karte wieder da ist.
- Spracherkennung „Auf dem Gerät“: Fehlt das Modell, hört nie von selbst Google zu. Es wird nichts aufgenommen, und du kannst „Diesmal Google“ antippen.
- Im Impressum und unter „Recht & Doku“ steht jetzt, für wen die App gedacht ist und wofür du bei geschäftlicher Nutzung selbst verantwortlich bist.
**Grenzen:** Damit ein Ordner überall wieder gut ist, muss auch die andere App aktualisiert sein. Nichts davon ist am Gerät geprüft.

## Stand: 0.1.35 veröffentlicht, 26. Dezember 2026 (ausgelöst von der Hauptsitzung Workflow PDF Pro)

**BookLedgerPro 0.1.35** (Android Code 36, Windows gleich, `sw.js` v333), Inhalt #532 (nur die Belegsuche, #531 @ `6fb3e96`), beide aus main `8c88667`.
- **Android:** Lauf 51925712090, Release `v0.1.35`, `BookLedgerPro-0.1.35.apk`, 106 115 759 B, SHA-256
  `8d18d65e51b1a560a59a1504c4bf0154f0b128a1e9f4e836465706c1863073ac` (bei GitHub gegengelesen, von HS-WPP ohne Anmeldung geladen und verglichen), eigener Server `https://family-projekt.de/updates/bookledgerpro/BookLedgerPro-0.1.35.apk`.
  Im Emulator (API 35) installiert, Tresor angelegt, dieselbe APK darüber installiert, Tresor noch da.
- **Windows:** Lauf 51925730169, `BookLedgerPro-Windows-0.1.35-x64-setup.exe`, 118 308 470 B, SHA-256
  `1e81550543065f55b45c0f47de5274794d5e19d90019830f3ecd0a766c71a9e3` (Größe und Prüfsumme im Laufprotokoll gegengelesen), eigener Server `https://family-projekt.de/updates/bookledgerpro/BookLedgerPro-Windows-0.1.35-x64-setup.exe`.
  Der Download wurde vom Lauf selbst von außen geprüft, von HS-WPP **nicht** geladen (die Adresse ist aus der Sitzung gesperrt).
- **Nicht geprüft:** nicht am Gerät und nicht am eigenen Windows-PC; `family-projekt.de` ist aus den Sitzungen gesperrt, die Downloads dort wurden nur im Lauf nachgelesen.

**Nicht erneut auslösen, nächste Fassung 0.1.36** – nur auf Klaus' neues Ja.
**BookLedger Basic:** #68 dort, Pin `8c88667`, Merge durch HS-WPP.
**Kartendaten für die Marktplätze:** `docs/markt/0.1.35/`.

**Was ist neu in 0.1.35 (Text für Klaus, alles seit 0.1.34; gilt für Android, Windows und Web):**
- Die Belegsuche versteht Alltagswörter: „Krankschreibung“ findet auch die Arbeitsunfähigkeitsbescheinigung.
- Ganze Sätze gehen: „ich suche meine Krankschreibungen“ sucht nur nach dem, worauf es ankommt.
- Das gesuchte Papier steht vorn. Belege, die das Wort nur nebenbei erwähnen, kommen danach. Das gilt auch für „Überall suchen“ und den Tresorordner.
- Mit eingeschalteter Suche nach Bedeutung: Erwähnt kein Beleg das Gesuchte deutlich, stehen die drei am besten passenden vorn.
- Du wählst, ob neue Belege für diese Suche auf deinen Tipp warten („Selbst einordnen“, ab Werk) oder still dazukommen („Automatisch einordnen“). Dabei wird nichts gebucht und nichts verschoben.
- Das Sprachmodell (118 MB) lädt nie ungefragt. Fehlt es, bietet die App das Laden an.
- Bei vielen Belegen bleibt die App beim Suchen bedienbar.
**Grenzen:** Ein Alltagswort, das nicht in der gemeinsamen Wortliste steht, findet über die Bedeutung nicht sicher den richtigen Beleg. Belege ohne erkannten Text durchsucht die Suche nicht. Im Angebotsplaner bleibt „Bedeutung an“ nach einem Neustart nicht gemerkt. Nichts davon ist am Gerät geprüft.

**Für später vorgemerkt:** `pro-pdf-rein` Fassung 10 · Netz-Code (Modul 23) in den Tresor, Vorgabe aus Sage · lange Belege · Vorlagennamen mit nicht gespeicherten Personen · Telefonnummer über zwei Zeilen · 0.1.34 als Vergleichsstand der Maskenproben.

## Stand: 0.1.34 veröffentlicht, 23. Dezember 2026 (ausgelöst von der Hauptsitzung Workflow PDF Pro)

**BookLedgerPro 0.1.34** (Android Code 35, Windows gleich, `sw.js` v332), Inhalt #529, beide aus main `8354a44`. Bausteine aus Workflow PDF Pro @ `561c8ff`: `pro-pdf-rein` Fassung 9, `TastenStreifen`.
- **Android:** Lauf 51308342657, Release `v0.1.34`, `BookLedgerPro-0.1.34.apk`, 106 103 166 B, SHA-256
  `eb1824d52160fa62993d5a9f0bde50903888fd18d0b48dea6eb19a3c8eac9dab` (bei GitHub gegengelesen, von HS-WPP ohne Anmeldung geladen und verglichen), eigener Server `https://family-projekt.de/updates/bookledgerpro/BookLedgerPro-0.1.34.apk`.
  Im Emulator (API 35) installiert, Tresor angelegt, dieselbe APK darüber installiert, Tresor noch da.
- **Windows:** Lauf 51308347341, `BookLedgerPro-Windows-0.1.34-x64-setup.exe`, 118 321 105 B, SHA-256
  `97fb677512086ae9294c6095686ed07d79d941d62661978cbe16582cdca2cbf7` (Größe und Prüfsumme im Laufprotokoll gegengelesen), eigener Server `https://family-projekt.de/updates/bookledgerpro/BookLedgerPro-Windows-0.1.34-x64-setup.exe`.
- **Maske:** `a3a49ab` unabhängig geprüft und freigegeben (HS-WPP, 9115 Texte und 1630 Gespräche gegen 0.1.33 und 0.1.32): nichts neu lesbar, nichts neu gesperrt. Gegenproben in der CI 190 von 190 und 14 von 14.
- **Nicht geprüft:** nicht am Gerät und nicht am eigenen Windows-PC; `family-projekt.de` ist aus den Sitzungen gesperrt, die Downloads dort wurden nur im Lauf nachgelesen; E-Mail-Verweise im Impressum innerhalb der Hüllen.

**Nicht erneut auslösen.**
**BookLedger Basic:** Entwurf #67 dort, Pin `8354a44`, Merge durch HS-WPP bei grüner CI.
**Kartendaten für die Marktplätze:** `docs/markt/0.1.34/`.

**Was ist neu in 0.1.34 (Text für Klaus, alles seit 0.1.33):**
- Impressum, Datenschutz, Haftungsausschluss und Lizenz stehen jetzt in den Einstellungen. Die Fußzeile ist weg, am Handy ist mehr Platz. Vor der Anmeldung gibt es eine kleine Zeile „Impressum · Datenschutz“.
- Impressum und Datenschutz öffnen sich über der App. Der Tresor bleibt dabei offen, und es geht auch ohne Netz.
- Der letzte Knopf einer Seite steht frei über der schwebenden Leiste und dem Mycel-Knopf.
- Vor einer KI-Anfrage werden mehr Angaben verdeckt: Geburtstage neben einem bekannten Namen und hinter „Datum:“, ein zweiter Name vor einem Zeitraum oder Posten, Nachnamen, die wie eine Ware heißen, und Anschriften ohne Straßenwort („Dorf 7“).
- Angebotsplaner: Auch bei unklaren und verworfenen Zeilen steht wieder der echte Name statt eines Platzhalters.
- Die Dateien der Texterkennung werden nach einem Update nicht noch einmal geladen, wenn sie gleich geblieben sind.
- „Stapel prüfen“: Beim Schneiden bleiben noch weniger unsichtbare Reste anderer Seiten im Beleg.
- Android 15 mit dunklem System: Die drei Tasten am unteren Rand sind auch bei heller App gut zu sehen.
**Grenzen:** Ein geschnittener Beleg kann in seltenen Fällen noch einzelne Reste weggelassener Seiten tragen; schon abgelegte Belege bleiben, wie sie sind. Namen ohne Anrede und ohne Beschriftung bleiben oft lesbar. Nichts davon ist am Gerät geprüft.

**Damals für 0.1.35 vorgemerkt:** siehe oben „für später vorgemerkt“.

## Stand: 0.1.33 veröffentlicht, 23. Dezember 2026 (ausgelöst von der Hauptsitzung Workflow PDF Pro)

**BookLedgerPro 0.1.33** (Android Code 34, Windows gleich, `sw.js` v331), Inhalt #527, beide aus main `6bf1c9a`. Lesekern-Pin auf Workflow PDF Pro 1.0.33 (main `66e0cf5`), Dateien unverändert.
- **Android:** Lauf 51271663001, Release `v0.1.33`, `BookLedgerPro-0.1.33.apk`, 106 094 893 B, SHA-256
  `a7afda57a21436129f322374b7c89fba33e925cded32eac382bde86614e41a09` (bei GitHub gegengelesen, von HS-WPP ohne Anmeldung geladen und verglichen), eigener Server `https://family-projekt.de/updates/bookledgerpro/BookLedgerPro-0.1.33.apk`.
  Im Emulator (API 35) installiert, Tresor angelegt, dieselbe APK darüber installiert, Tresor noch da.
- **Windows:** Lauf 51271666464, `BookLedgerPro-Windows-0.1.33-x64-setup.exe`, 118 320 182 B, SHA-256
  `f74947875357d5d0a0c46b25a1b7a321bacdd59165c485d1d567d921bf7f999e` (Größe und Prüfsumme im Laufprotokoll gegengelesen), eigener Server `https://family-projekt.de/updates/bookledgerpro/BookLedgerPro-Windows-0.1.33-x64-setup.exe`.
- **Maske:** unabhängig geprüft und freigegeben (HS-WPP, 45 913 Texte gegen 0.1.32): kein üblicher Name neu lesbar, nichts neu gesperrt.
- **Nicht geprüft:** nicht am Gerät und nicht am eigenen Windows-PC; `family-projekt.de` ist aus den Sitzungen gesperrt, die Downloads dort wurden nur im Lauf nachgelesen.

**Nicht erneut auslösen, nächste Fassung 0.1.34** – nur auf Klaus' neues Ja. Vorarbeit auf `claude/vorarbeit-0.1.34` (vier Maskenpunkte aus der Freigabe, Vorrat des Lesekerns nach Inhalt).
**BookLedger Basic:** Entwurf #66 dort, Pin `6bf1c9a`, Merge durch HS-WPP bei grüner CI.
**Kartendaten für die Marktplätze:** `docs/markt/0.1.33/`.

**Was ist neu in 0.1.33 (Text für Klaus, alles seit 0.1.32):**
- Die schwebende Leiste legt sich beim Start nicht mehr über „Zur Anmeldung“. Bis zum Entsperren steht sie unter dem Inhalt.
- Nach dem Deckblatt und nach dem Entsperren beginnt die Seite wieder oben.
- Vor einer KI-Anfrage werden mehr Angaben verdeckt: die zweite Person hinter einem Schrägstrich, zwei Unterschriften nebeneinander in Großbuchstaben, Namen und Straßen in Dateinamen, Geburtsdaten von Kindern und weitere Schreibweisen von Telefonnummern.
- Angebotsplaner: Mengen wie „10000 Aufkleber“ oder „2 Stück“ bleiben für die KI lesbar.
- Angebotsplaner und Bedarfsanalyse: Der Knopf für Hell und Dunkel hat wieder ein Zeichen, der leere Knopf darüber ist weg.
- Android: Geht die Bildschirmtastatur nach dem Antippen eines Feldes nicht auf, holt die App sie nach.
- Android: Der Transparenzbericht unter „Recht & Doku“ lässt sich öffnen.
- Was die Fassung 0.1.32 vor der KI verdeckt hat, bleibt verdeckt: Ihre Regeln laufen als Sicherheitsnetz mit.
**Grenzen:** Namen ohne Anrede und ohne Beschriftung bleiben oft lesbar. „PENNY“ hinter „Empfänger:“ gilt als Markt, auch wenn eine Person so heißt. Beim Kind bleibt ein Geburtsdatum aus dem laufenden Jahr lesbar, mit Text dahinter auch eines aus dem Vorjahr. Zwei Namen nebeneinander in Großbuchstaben werden nur verdeckt, wenn in der Nähe etwas wie „Unterschrift“ oder „Mieter“ steht. **Bekannte Grenze wie bisher:** Teilen sich Seiten eines PDFs ein gemeinsames Formular, können nach „Stapel prüfen“ im abgetrennten Beleg Reste weggelassener Seiten bleiben (Behebung in 0.1.34, `pro-pdf-rein` Fassung 10). Der Satz steht nicht im Release-Text bei GitHub. Nicht am Gerät geprüft.
**Offen, nicht in 0.1.33 gebaut:** Vorlagennamen mit nicht gespeicherten Personen („Mooskamp-Schild“) · für 0.1.34: Belege mit 300 KB Text brauchen 12 s (Vorschlag: Namen im ganzen Text suchen, verdecken nur die ersten rund 30 000 Zeichen, gesendet werden höchstens 3000) · gemeinsame Erkennung fremder Sprachen (Familienakte) und Baustein für andere Sprachen (Workflow PDF Pro) · Telefonnummer über zwei Zeilen · „Kinder: Levke 07.09.2015, Yorick 03.02.2018“ und Geburtsdatum in der Zeile unter dem Kind · „DIPL.-ING. OKE KOCH“ ohne Anrede · „Text ändern“ am Ort. **Aus Workflow PDF Pro `76e711c` bis `98f4eb9` (Titel) nichts übernehmen**, dort fand HS-WPP zwei Fehler.

## Stand: 0.1.32 veröffentlicht, 23. Dezember 2026 (ausgelöst von der Hauptsitzung Workflow PDF Pro)

**BookLedgerPro 0.1.32** (Android Code 33, Windows gleich, `sw.js` v330), Inhalt #525, beide aus main `299ec57`.
- **Android:** Lauf 51229790129 (Versuch 2), Release `v0.1.32`, `BookLedgerPro-0.1.32.apk`, 106 037 060 B, SHA-256
  `d16c0c4a42bf625733b15a8cc583ddf1b9dc7d88310a9ba0db5c19a4341239bd` (bei GitHub gegengelesen), eigener Server `https://family-projekt.de/updates/bookledgerpro/BookLedgerPro-0.1.32.apk`.
  Im Emulator (API 35) installiert, Tresor angelegt, dieselbe APK darüber installiert, Tresor noch da.
- **Windows:** Lauf 51229792907, `BookLedgerPro-Windows-0.1.32-x64-setup.exe`, 118 247 345 B, SHA-256
  `1298258f1ba406c370967f9567cb1de9eb9bd411a46e699cf1b8723a8ebd1ed1` (Größe und Prüfsumme im Laufprotokoll gegengelesen), eigener Server `https://family-projekt.de/updates/bookledgerpro/BookLedgerPro-Windows-0.1.32-x64-setup.exe`.
- **Versuch 1 bei Android war rot, Ursache nicht belegt:** nach dem Überinstallieren blieb das Deckblatt 120 s stehen, veröffentlicht wurde dabei nichts. Das Prüfskript schreibt nicht mit, wohin es tippt; Bild und Konsole
  waren aus der Sitzung nicht abrufbar. Startweg und `src/core` sind seit 0.1.31 unverändert. Im Browser nachgestellt (Web-Dateien der App-Pakete, ohne Hülle, Tresor vorhanden, Tipp gleich nach dem Start): von 0.1.31 auf 0.1.32
  4 von 42, von 0.1.32 auf 0.1.32 2 von 24, von 0.1.31 auf 0.1.31 0 von 38 Tipps landeten in der schwebenden SBKIM-Leiste, die kurz nach dem Start über „Zur Anmeldung“ erscheint. Kam der Tipp am Knopf an, erschien immer „Entsperren“, der Tresor blieb.
- **Nicht geprüft:** nicht am Gerät und nicht am eigenen Windows-PC; `family-projekt.de` ist aus den Sitzungen gesperrt, die Downloads dort wurden nur im Lauf nachgelesen.

**Nicht erneut auslösen, nächste Fassung 0.1.33** – nur auf Klaus' neues Ja.
**BookLedger Basic:** #65 dort nach 0.1.32 gemergt (HS-WPP), Pin `299ec57`.

**Was ist neu in 0.1.32 (Text für Klaus, alles seit 0.1.31):**
- Namen hinter „Name:“, „Kunde:“ oder „Herr/Frau“ werden vor der KI in viel mehr Schreibweisen verdeckt: klein, ganz groß, „Nachname, Vorname“, „Herr von …“ und hinter englischen Beschriftungen, bei „Name:“ auch über zwei Zeilen.
- Angebotsplaner: Auch „Mit KI lesen“ verdeckt jetzt alle gespeicherten Kunden und Mitarbeiter aus BookLedgerPro. Steht ein Kunde im Namen einer Vorlage, geht er nicht mit hinaus. Im eigenen Fenster geht dort nichts mehr an die KI; dafür den Angebotsplaner in BookLedgerPro öffnen.
- Lange Listen mit vielen Kundennamen werden in Sekunden statt Minuten verdeckt.
- Windows: Die Texterkennung „Genau“ liest gescannte Seiten wieder ohne lange Wartezeit. Antwortet sie doch einmal nicht, liest „Schnell“ weiter, bis du die App neu startest; in den Einstellungen steht dann ein Hinweis.
- Mikrofon: Tippst du auf Stopp, bevor es ganz offen ist, geht es sicher wieder aus. Vorher konnte es anbleiben. Bis es bereit ist, steht dort „Mikrofon startet …“.
- Unter Windows werden alte Programmreste zuverlässig weggeräumt. Buchungen und Belege bleiben unberührt.
**Grenzen:** Namen, die nicht als Kunde oder Mitarbeiter gespeichert sind, bleiben oft lesbar, wenn keine Anrede („Herr“, „Frau“) und keine Beschriftung („Name:“) davorsteht, vor allem klein geschriebene. „Kunde:“ hilft, aber nicht immer: ein klein geschriebener Name oder der Rest in der nächsten Zeile kann lesbar bleiben. Ein fremdsprachiges Stück mitten in deutschem Text fällt noch nicht auf. „Schnell“ kann beim Scannen eine Ziffer verwechseln, Beträge vor dem Buchen ansehen. Nicht am Gerät geprüft.
**Stand:** Maske von HS-WPP freigegeben (fremder Lauf auf `c621a3b`, 72 941 Zufallstexte); danach nur noch sechs Wörter aus `istNieName` gestrichen. Lesekern-Pin bleibt für 0.1.32 auf `7b3ac5b` (Inhalt gleich), danach auf Workflow-PDF-Pro-main umziehen.
**Für 0.1.33 notiert:** siehe oben (gebaut und offen).

## Stand: 0.1.31 veröffentlicht, 22. Dezember 2026 (ausgelöst von der Hauptsitzung Workflow PDF Pro, Klaus' Ja dort)

**BookLedgerPro 0.1.31** (Android Code 32, Windows gleich, `sw.js` v329), Inhalt #521, #523 (#519, #520, #522 nur Unterlagen und Bau), main `d4b9c59`.
- **Windows:** Lauf 51169841549, `BookLedgerPro-Windows-0.1.31-x64-setup.exe`, 118 213 975 B, SHA-256
  `37d4f3a45961ca957c1c03345cb41eef621344d2ee4b1048315799ef525ea1d7` (Wert von HS-WPP; der Lauf hat die Datei nach dem Hochladen von außen geladen, Prüfsumme gleich), eigener Server
  `https://family-projekt.de/updates/bookledgerpro/BookLedgerPro-Windows-0.1.31-x64-setup.exe`.
- **Android:** Lauf 51169836470 (Versuch 2), Release `v0.1.31`, `BookLedgerPro-0.1.31.apk`, 106 020 523 B, SHA-256
  `f407b281a77eedf4cf7ecf70d09ed138548405fa9ca6063adf06de211fb23d2f` (bei GitHub gegengelesen), eigener Server `https://family-projekt.de/updates/bookledgerpro/BookLedgerPro-0.1.31.apk`.
  Im Emulator (API 35) installiert, Tresor angelegt, dieselbe APK darüber installiert, Tresor noch da.
- **Versuch 1 bei Android war rot, ohne App-Fehler:** Maven Central wies Anfragen ab (HTTP 429), veröffentlicht wurde dabei nichts. Abhilfe in 0.1.32 (Spiegel).
- **Nicht geprüft:** nicht am Gerät und nicht am eigenen Windows-PC; `family-projekt.de` ist aus den Sitzungen gesperrt, die Downloads dort wurden nur im Lauf nachgelesen.
- **Bekannt unter Windows (auch 0.1.29 und 0.1.30):** „Genau“ wartet je gescannter Seite vermutlich zwei Minuten, dann liest „Schnell“ (nach dem Quelltext und im Browser nachgestellt). Umweg: Einstellungen → Texterkennung → „Schnell“.

**Nicht erneut auslösen, nächste Fassung 0.1.32** – nur auf Klaus' neues Ja.
**BookLedger Basic:** #64 dort nach 0.1.31 gemergt (HS-WPP), Pin `d4b9c59`.

**Was ist neu in 0.1.31 (Text für Klaus, alles seit 0.1.30):**
- Ist ein Text überwiegend nicht auf Deutsch, fragt die App, bevor er an die KI geht. In anderen Sprachen kann sie Namen, Anschriften, Geburtsdaten und Ausweisnummern noch nicht sicher verdecken. Ohne dein „Trotzdem senden“ bleibt der Text auf dem Gerät.
- Zeilen wie „Rechnung 01-12-26 45,00“ halten die KI nicht mehr auf. Auch ein Betrag, der zufällig wie eine gespeicherte Telefonnummer aussieht, sperrt nichts mehr.
- Gespeicherte Telefonnummern werden auch ohne die führende 0 verdeckt.
**Grenzen:** Ein fremdsprachiges Stück mitten in deutschem Text fällt der App noch nicht auf. Sehr kurze fremdsprachige Zeilen fallen der App nicht immer auf. Eine unbekannte Telefonnummer mit acht oder neun Ziffern am Stück bleibt lesbar. Nicht am Gerät geprüft.

## Stand: 0.1.30 veröffentlicht, 22. Dezember 2026 (ausgelöst von der Hauptsitzung Workflow PDF Pro, Klaus' Ja dort)

**BookLedgerPro 0.1.30** (Android Code 31, Windows gleich, `sw.js` v327), Inhalt #515 (mit #513), #517, #518, beide aus main `6372185`.
- **Android:** Lauf 51142905451 (Versuch 2), Release `v0.1.30`, `BookLedgerPro-0.1.30.apk`, 106 012 249 B, SHA-256
  `acf1aae8e3b0702adb9871c878f598f5c2aede99fbe618ae6ef7e3de1eddfb51` (bei GitHub gegengelesen), eigener Server `https://family-projekt.de/updates/bookledgerpro/BookLedgerPro-0.1.30.apk`.
  Im Emulator (API 35) installiert, Tresor angelegt, dieselbe APK darüber installiert, Tresor noch da.
- **Windows:** Lauf 51142909749, `BookLedgerPro-Windows-0.1.30-x64-setup.exe`, 118 246 604 B, SHA-256
  `766ee3b0a931c6c0cb4979997040303c23cef73435ad4f4caef0e6ec7ac2c1fc`, eigener Server `https://family-projekt.de/updates/bookledgerpro/BookLedgerPro-Windows-0.1.30-x64-setup.exe`.
  Beide Läufe haben die Datei nach dem Hochladen von außen geladen, Prüfsumme gleich.
- **Versuch 1 bei Android war rot, ohne App-Fehler:** das Android-Abbild für den Emulator kam unlesbar von Google („Error on ZipFile unknown archive“), der Emulator startete nie, veröffentlicht wurde dabei nichts.
- **Nicht geprüft:** nicht am Gerät und nicht am eigenen Windows-PC; `family-projekt.de` ist aus den Sitzungen gesperrt, die Downloads dort wurden nur im Lauf nachgelesen.

**Nicht erneut auslösen, nächste Fassung 0.1.31** – nur auf Klaus' neues Ja.
**BookLedger Basic:** #63 dort nach 0.1.30 gemergt (Klaus' Ja über HS-WPP), Pin `6372185`.
**Nächstes:** Vorrat für Gradle (`claude/gradle-vorrat`); restliche Telefon-Schreibweisen aus Workflow PDF Pro 1.0.33; „Text ändern“ am Ort; Klaus schaut am Gerät und am PC.

**Was ist neu in 0.1.30 (Text für Klaus, alles seit 0.1.29):**
- Die KI bekommt noch weniger Persönliches zu sehen: mehrere Namen in einer Zeile, Namen über der Anschrift, Telefonnummern mit Klammern und weitere Schreibweisen von Straßen werden verdeckt.
- Gewöhnliche Belegzeilen wie „Reparatur Tür“ und die meisten Belegnummern bleiben für die KI lesbar. So kann sie das Konto besser vorschlagen.
- Manche Kassenbons und Zeilen wie „Miete 01/2026 500,00“ hielten die KI ganz auf, das Konto kam dann vom Gerät. Jetzt klappt die Anfrage.
- Auch mit vielen Kunden geht das Verdecken schnell.
- Tippen direkt nach dem Öffnen einer Seite: In Suchfeldern und anderen Feldern mit Mikrofon konnten die ersten Buchstaben verloren gehen. Das passiert nicht mehr.
- „Stapel prüfen“: Ein ausgeschnittener Beleg enthält keine unsichtbaren Reste anderer Seiten mehr. Schon abgelegte Belege bleiben, wie sie sind.
- Auf älteren Android-Geräten stimmen die Höhen der Ansichten.

**Grenzen:** Ein unbekannter Nachname allein im Satz („an Müller überwiesen“) bleibt für die KI lesbar; weitere benannte Grenzen in #518. Nicht am Gerät geprüft.

## Stand: 0.1.29 veröffentlicht, 22. Dezember 2026 (ausgelöst von der Hauptsitzung Workflow PDF Pro, Klaus' Ja dort)

**BookLedgerPro 0.1.29** (Android Code 30, Windows gleich, `sw.js` v323), Inhalt #510, #511, #512, unter Windows dazu #514.
- **Android:** main `48963d2`, Lauf 51104318953, Release `v0.1.29`, `BookLedgerPro-0.1.29.apk`, 105 979 306 B, SHA-256
  `798dcfea86b79f8c4efff4ca2c0bacae82611ea7759776c0c29945615a7bdc17` (bei GitHub gegengelesen), eigener Server `https://family-projekt.de/updates/bookledgerpro/BookLedgerPro-0.1.29.apk`.
- **Windows:** main `5ec6581`, Lauf 51115695312, `BookLedgerPro-Windows-0.1.29-x64-setup.exe`, 118 211 187 B, SHA-256
  `a7430c7d0e6bbb65a1e27c9519d1f2747cd1060b4621966e82c66a67cda8fee8`, eigener Server `https://family-projekt.de/updates/bookledgerpro/BookLedgerPro-Windows-0.1.29-x64-setup.exe`.
  Der Lauf hat die Unterschrift von `aktuell-windows.json` geprüft und die Datei von außen geladen, Prüfsumme gleich.
- **Nicht geprüft:** nicht am Gerät und nicht am eigenen Windows-PC; `family-projekt.de` ist aus den Sitzungen gesperrt, die Downloads dort wurden nur im Lauf nachgelesen.

**Nicht erneut auslösen.**
**Windows, zweiter Start:** 0.1.28 fehlten in 11 von 30 Starts Tresorordner und Speichern; mit dem neuen Startskript in 0 von 150 (Messung in der CI, Wechsel von alt auf neu).

**Warum nicht 0.1.28:** Windows 0.1.28 ist seit 10.12.2026 mit älterem Inhalt auf dem Update-Server (Lauf 48475411295, Commit `970707f`,
`BookLedgerPro-Windows-0.1.28-x64-setup.exe`, 118 139 192 B; der Nachweis fehlte hier). Android 0.1.28 gab es nie, dort ist 0.1.27 die letzte. Eine höhere Nummer erreicht alle.

Android Code 30, Windows gleich, `sw.js` v323. **Was ist neu in 0.1.29 (Text für Klaus, alles seit 0.1.27; unter Windows standen die letzten beiden Punkte schon in 0.1.28):**
- Namen, Anschriften, Kontonummern und Geburtsdaten werden vor jeder Textanfrage an die KI verdeckt. Klappt das nicht sicher, wird nichts gesendet.
- Der KI-Richter im Mycel-Fenster ist aus: er schickte Frage und Treffer lesbar hinaus.
- Die Android-Tasten und die Statuszeile verdecken keine Knöpfe mehr, auch quer und mit offener Tastatur.
- Tablet drehen, Bildschirm teilen oder Schrift ändern: was du gerade tippst, bleibt stehen.
- Die Datei-Prüfung hält senkrechte Schrift am Rand nicht mehr für versteckten Text.
- „Test-Modus“ ohne Häkchen-Kästchen, ein ⓘ auf der Seite „Tests“, die Fassung steht am Sperrbildschirm und in der Kopfzeile.
- Eine fast leere Seite wird beim Lesen nicht mehr schwarz.
**WebView:** Emulator hier 124; ohne `viewport-fit=cover` rückt Capacitor die Seite in jeder WebView auf demselben Weg ein. Workflow PDF Pro hat diesen Weg nach Angabe von HS-WPP auf API 36/37 mit WebView 145 hochkant grün gemessen.

## Stand: Android-Tasten verdecken nichts mehr (22. Dezember 2026, Klaus über HS-WPP; eigener Entwurfs-PR auf dem Übertrag, nicht veröffentlicht)

App-Fassung bleibt 0.1.28, `sw.js` v323. **Was ist neu (für Klaus):** Knöpfe, Menü, Dialoge, Meldungen, Scanner und die eingebetteten Apps halten jetzt Abstand zu den
Android-Tasten und zur Statuszeile – hoch, quer und mit offener Tastatur.
**Nächstes:** Klaus schaut am Gerät (hoch und quer, Drei-Tasten-Leiste); Umbau fester Leisten später nach dem Vorbild aus WPP 1.0.33; danach BookLedger-Basic.

## Stand: Übertrag aus Workflow PDF Pro (22. Dezember 2026, geleitet von HS-WPP; Entwurfs-PR, nicht veröffentlicht)

App-Fassung bleibt 0.1.28, `sw.js` v322. **Was ist neu (für Klaus):**
- Bevor ein Text an die KI geht, werden Namen, Anschriften, Kontonummern, Geburtsdaten und Kundennummern verdeckt – jetzt auf jedem Weg, auch bei „Überall suchen“ und in
  Dateinamen. Klappt das nicht sicher, wird nichts gesendet.
- Tablet drehen oder Bildschirm teilen: was du gerade tippst, bleibt stehen.
- Die Datei-Prüfung hält senkrechte Schrift am Rand nicht mehr für versteckten Text.
**Nächstes:** weggelassene PDF-Seiten (wartet auf den gemeinsamen Baustein), erkannten Text direkt ändern, dann BookLedger-Basic. Veröffentlichen nur auf Wort.

## Stand: 0.1.28 vorbereitet – Test-Modus ohne ☑, Fassung sichtbar, Lesekern Fassung 2 (10. Dezember 2026, Bausitzung M3; nicht veröffentlicht)

Android Code 29, Windows gleich, `sw.js` v321. **Was ist neu (für Klaus):**
- Am Sperrbildschirm steht „Test-Modus“ jetzt ohne Häkchen-Kästchen (es sah wie „eingeschaltet“ aus). Der Name bleibt „Test“.
- Die Seite „Tests“ hat ein einziges ⓘ direkt an der Überschrift; dahinter steht die ganze Erklärung in einem Satzblock.
- Die Fassung steht unter dem Namen am Sperrbildschirm und oben in der Kopfzeile („v0.1.28“); ein Tipp darauf sucht nach Updates. Die Nummer kommt aus `version.json`.
- Texterkennung: eine fast leere Seite wird beim Putzen nicht mehr schwarz (Lesekern Fassung 2).
**Nächstes:** Veröffentlichen nur auf Wort; BookLedger-Basic nachziehen (lock.js, shell.js, schlank.js, i18n.js, fassung.js, app.css).

## Stand: 0.1.27 veröffentlicht, 9. Dezember 2026 (ausgelöst von der Hauptsitzung)

**BookLedgerPro 0.1.27** (Android Code 28, Windows gleich; main `42bdd15`, Inhalt #507 Lesekern + „Stapel prüfen“; `sw.js` v320).
Android: Lauf 48417880994, Release `v0.1.27`, `BookLedgerPro-0.1.27.apk`, 105 892 478 B, SHA-256
`b1816b58b1dad97b18baf7b4486834f9ccb6c3d18cd1f775990aab9f68b59584` (Datei `.sha256` am Release nachgelesen). Windows: Lauf 48419303094,
`BookLedgerPro-Windows-0.1.27-x64-setup.exe`, 118 136 825 B, SHA-256 `e8abab579c956438be15a3be742b53d27ea5b6a4f075ea8de87fbf56dd70135c`, eigener Server
(`aktuell-windows.json` 0.1.27; Adresse aus dem Lauf, aus dem Behälter nicht erreichbar). **Nicht erneut auslösen, nächste Fassung 0.1.28.**

## Stand: 0.1.27 vorbereitet – Lesekern + „Stapel prüfen“ (9. Dezember 2026, Bausitzung M3, Auftrag der Leitsitzung M)

Android Code 28, Windows gleich, `sw.js` v320. Brief: `BRIEF_ABSCHLUSS_2026-12-09_LESEKERN-STAPEL.md`. **Was ist neu (für Klaus):**
- Belege → „Stapel prüfen“: einen gescannten Stapel (oder einen ganzen Ordner) wählen – die App liest im Hintergrund, trennt und schlägt je Beleg Datum,
  Betrag, Lieferant und Fälligkeit vor. Erst wenn du bestätigst, wird abgelegt.
- Texterkennung genauer: Seiten werden vorher geputzt; unter Windows liest ab Werk „Genau“ (PaddleOCR), am Handy „Schnell“ (umstellbar in den Einstellungen).
- Trennblatt zum Ausdrucken (dasselbe wie in der Familienakte).
**Nächstes:** BookLedger-Basic nachziehen (eigene Sitzung), Klaus am Gerät, Veröffentlichen nur auf Wort.

## Stand: 0.1.26 vorbereitet (9. Dezember 2026, Auftrag der Hauptsitzung; ausgelöst wird von der Hauptsitzung)

Android Code 27, Windows gleich, `sw.js` v319. Tresor-Paket aus Workflow PDF Pro @ `62a9078` (unverändert, nur Pin), Erklärung des Hakens „Entsperrt lassen“
wortgleich mit WPP. **Was ist neu:** Der Haken „Entsperrt lassen“ im Tresorordner erklärt jetzt wie in Workflow PDF Pro, dass „Sperren“ den Tresor sofort schließt.
(Der alte Knopf „Auf diesem Gerät vergessen“ ist schon seit 0.1.23 weg – wer ihn noch sieht, hat eine ältere Fassung.)

## Stand: 0.1.25 vorbereitet (9. Dezember 2026, Klaus' Ja über die Hauptsitzung; ausgelöst wird von der Hauptsitzung)

Android Code 26, Windows gleich, `sw.js` v318, Inhalt #503/#504. **Was ist neu (für Klaus):**
- Mails im Tresorordner lassen sich antippen und direkt ansehen (Absender, Betreff, Text, Anhänge).
- Eine Mail mit Anhängen lässt sich als Beleg übernehmen; Private Brain behält sie dann für immer (Stern).
- „In Private Brain Pro öffnen“ springt zur richtigen Mail.
- Der Papierkorb von Private Brain steht nur noch eingeklappt da und taucht in keiner Suche auf.
Nicht erneut auslösen, sobald veröffentlicht; dann nächste Fassung 0.1.26.

## Stand: Mails im Tresorordner (Bausitzung J, 9. Dezember 2026, nicht veröffentlicht)

Klaus' Gerätetest 0.1.24 (Tresorordner › Private Brain › Mail: Knopf startete nur die App). Zweig `claude/j-tresor-mails`, vier Commits, `sw.js` v318,
App-Fassung bleibt 0.1.24 (nächste freie 0.1.25, nur nach Klaus' Wort). **Gebaut:** 1 Tipp auf eine Mail öffnet sie in BLP (Kopf, Text, Anhänge, wenn die
Datei im gemeinsamen Format fpt1 liegt; heutige Private-Brain-Zeilen „app“ nur Betreff/Datum/Kurzfassung, Hinweis hinter ⓘ) · 2 „Als Beleg übernehmen“ (vorhandener
Weg, ohne Doppelte), danach `abgelegtVermerken()` – ⚠ Vertrag aus Sitzung I offen, vorläufig die Marke „übernommen“ · 3 „In Private Brain Pro öffnen“ mit
String-Extra `fp_oeffnen` (`AppAufruf.java`, rein, zum Zurückspielen ins Tresor-Paket gedacht) · 4 Papierkorb im Fach nur eingeklappt, nie in Liste/Suche/
„Überall suchen“; verschwundene Dateien ohne Rest. ⚠ **Befund:** Private Brain legt Mails heute nur als Zeile (`verschluesselung: "app"`) ab – ganze Mail und
Übernehmen gehen erst, wenn Private Brain (Sitzung I) fpt1-Kopien schreibt; an die Hauptsitzung gemeldet. Proben `tests/smoke_tresormails.mjs` 33 · `run.mjs` 3042/0 ·
JUnit `AppAufrufTest` 4 · `test-native` 68. ⚠ Nicht am Gerät.

## Stand: 0.1.24 veröffentlicht, 8./9. Dezember 2026 (Klaus' Ja über die Hauptsitzung, ausgelöst von der Hauptsitzung)

**BookLedgerPro 0.1.24** (Android Code 25, Windows gleich; main `9433746`, Inhalt #500 Tresor-Paket aus Workflow PDF Pro @ `0ea20ad` – die Private Akte kann
ihre Steuermappe über den Tresor-Eingang geben; `sw.js` v317).
Android: Lauf 48188578682, Release `v0.1.24`, `BookLedgerPro-0.1.24.apk`, 90 325 662 B, SHA-256
`1451cf01ed8b37b4e93881eb4b96e6c8224afb066f7387278c8290ff227c7ca3`, anonym geladen, gleich `.sha256` und Quittung (0.1.24 / 25); im Manifest steht 0.1.24,
in der APK `sw.js` v317 und die elf Fach-Ordner. Update-Server: vom Lauf hochgeladen und von außen geprüft.
Windows: Lauf 48189913285, `BookLedgerPro-Windows-0.1.24-x64-setup.exe`, 103 442 008 B, SHA-256
`c3996c614a5bb487a254860a4bf953b03c1951e675907d982f3abd562acc54ce` (aus dem Bau-Lauf; family-projekt.de ist aus der Sitzung nicht erreichbar, der Lauf prüfte von außen).
Nicht erneut auslösen; nächste freie Fassung **0.1.25**. ⚠ Nicht am Gerät.
**Nächste Schritte:** Klaus am Gerät: Steuermappe aus Familienakte und Privater Akte → BLP „Steuer“; Haken „Entsperrt lassen“; Sicherungsort auf der Übersicht.
Basic nachziehen (Pro `9433746`). Workflow PDF Pro: Knopf „forget“ wie in BLP durch den Haken ersetzen.

## Stand: 0.1.23 veröffentlicht, 8. Dezember 2026 (Klaus' Ja über die Hauptsitzung, ausgelöst von der Hauptsitzung)

**BookLedgerPro 0.1.23** (Android Code 24, Windows gleich; main `6b0490b`, Inhalt #497 Sicherungsort auf der Übersicht + Haken „Entsperrt lassen“,
#498 Steuermappen von selbst abholen + Quelle „Private Akte“, #499 beide Akten im selben Jahr; `sw.js` v316).
Android: Lauf 48182773276, Release `v0.1.23`, `BookLedgerPro-0.1.23.apk`, 90 321 566 B, SHA-256
`aec33e458029a4dd916741e5f028bb3a8eaa0cc8ade9180b835fee4355e6d4fa`, anonym geladen, gleich `.sha256` und Quittung (0.1.23 / 24); im Manifest steht 0.1.23,
in der APK `sw.js` v316 und die neuen Teile (die Bytezahl gleicht zufällig 0.1.22, die Prüfsumme nicht). Update-Server: vom Lauf hochgeladen und von außen geprüft.
Windows: Lauf 48184236766, `BookLedgerPro-Windows-0.1.23-x64-setup.exe`, 103 444 149 B, SHA-256
`3d3ba0433f4f340a8c893f59b0f65a1f844a19425c8d78a5d10fbaa5150f83f2` (aus dem Bau-Lauf; family-projekt.de ist aus der Sitzung nicht erreichbar, der Lauf prüfte von außen).
Nicht erneut auslösen; vorbereitet ist **0.1.24** (main `50111cd`, #500 Tresor-Paket mit Private Akte). ⚠ Nicht am Gerät.

## Stand: 0.1.22 veröffentlicht, 8. Dezember 2026 (Klaus direkt: „ich gebe dir hiermit die Freigabe“; Inhalt Steuermappe #493)

**BookLedgerPro 0.1.22** (Android Code 23, Windows gleich; main `7f6a365`, #493, `sw.js` v314).
Android: Lauf 48155106231, Release `v0.1.22`, `BookLedgerPro-0.1.22.apk`, 90 321 566 B, SHA-256
`c98a3ab02a1d0b22cea380580936d5ce5a101dea0e96471f75bc494a0daa2456`, anonym geladen und gleich der `.sha256` und der Quittung. Das Hochladen auf
family-projekt.de scheiterte zuerst (rsync Code 12: Windows lud gleichzeitig, rrsync nur einmal je Schlüssel); nachgeholt mit dem neuen Weg
`nur_server` (#494, Lauf 48157493283: Tag → `7f6a365`, `.sha256` und Quittung geprüft, Update-Datei unterschrieben, von außen geprüft). Seit #494 wartet
das Hochladen, wenn der Server belegt ist. Windows: Lauf 48155111448 auf den eigenen Server, `BookLedgerPro-Windows-0.1.22-x64-setup.exe`,
103 438 257 B, SHA-256 `37b389078f754cf4b07a7f79690f87f6e358dba2a9fef631f492cd7566f71e6d` (aus dem Bau-Lauf; family-projekt.de ist aus der Sitzung
nicht erreichbar, der Lauf prüfte von außen). Doppelte Läufe der Hauptsitzung (48155355128, 48155367304) wurden abgebrochen, bevor sie starteten.
Nicht erneut auslösen; nächste freie Fassung **0.1.23**. ⚠ Nicht am Gerät.

## Stand: Steuermappe → „Steuer <Jahr>“, 8. Dezember 2026 (Klaus 08.12.: Steuermappe freigegeben; Bausitzung F der Familienakte-Kette)

ROADMAP 7.4 schlank: Annahme der Steuermappe (Datei, Belegseite, Tresor-Eingang mit `bezug: steuermappe-<jahr>`), Jahresdatensatz ohne Buchung, Ansicht
„Steuer <Jahr>“ mit Kategorien, Summen, Belegen und Ausfüllhilfe Anlage N. Einzelheiten CLAUDE.md „Steuermappe“. `sw.js` v314.
**Nächste Schritte:** Format-Brief der Familienakte (Sitzung D) gegenlesen und `leseSteuermappe` anpassen, falls Feldnamen abweichen; Klaus am Gerät:
Mappe aus der Familienakte geben → BLP „Steuer“; Basic nachziehen; Pauschbeträge ab 2026 erst nach Prüfung in die Tabelle. ⚠ Nicht am Gerät.

## Stand: 0.1.21 veröffentlicht, 4. Dezember 2026 (Klaus: „Hiermit gebe ich dir die Genehmigung für die Freigabe oder für die Veröffentlichung.“)

**BookLedgerPro 0.1.21** (Android Code 22, Windows gleich; main `4e1c297`, #491; Inhalt #489 „Ein Arbeitsplatz, zwei Fragen“, `sw.js` v313).
Android: Lauf 47281131911, Release `v0.1.21`, `BookLedgerPro-0.1.21.apk`, 90 309 020 B, SHA-256
`34671471af41c79c502de393ccad69b3f54324eef4b8320900d8f4be9f1ff8f8`, anonym geladen und gleich der `.sha256`. Windows: Lauf 47281135105 auf den eigenen
Server, `BookLedgerPro-Windows-0.1.21-x64-setup.exe`, 103 431 433 B, SHA-256 `921bcc8475070b6f5d9a7c6c60e585c989d148a1828c3e42234112570f20945d`
(aus dem Lauf; family-projekt.de ist aus der Sitzung nicht erreichbar). Doppelung vermieden: ein Helfer der Hauptsitzung hatte parallel #490 angelegt,
geschlossen; ausgegeben genau einmal. Nicht erneut auslösen; nächste freie Fassung **0.1.22**. ⚠ Nicht am Gerät.

## Stand: Ein Arbeitsplatz, zwei Fragen, 4. Dezember 2026 (Sitzungskette Klaus 03.12., Welle A2, Ende dieser Kette)

Umgesetzt nach dem Plan in Privat-Brain-Pro (`docs/PLAN_2026-12-03_EIN-ARBEITSPLATZ-ZWEI-FRAGEN.md`): fester Tresor-Name `Family_Projekt_de`,
„Wohin sicherst du?“ mit festem Ordner `BookLedgerPro Backup` (App: Knopf je Speicher; PWA: fester Unterordner im gewählten Ort), Einlesen ergänzt nur
(gleiche Kennung bleibt, fremder Tresor abgewiesen), Android-Freigaben nur geprüft zurück, Modellablage-Wahl geschützt. Einzelheiten: CLAUDE.md „Ein
Arbeitsplatz“. App-Fassung bleibt 0.1.20 (nächste freie 0.1.21), `sw.js` v313, nichts veröffentlicht.
**Nächste Schritte:** Klaus am Gerät: USB-SSD einstecken → Einstellungen → Datensicherung „Auf … sichern“ → „Jetzt sichern“; Sicherung am anderen Gerät
„Wiederherstellen“. Basic (PWA) nachziehen (Datensicherung, `arbeitsplatz.js`, `importSnapshot`). Mein Mixarium: `ModellAblagePlugin.wahlFertig` alte Freigabe
nur zurückgeben, wenn nicht in Gebrauch. ⚠ Nicht am Gerät.

## Stand: 0.1.20 veröffentlicht, 1. Dezember 2026 (Klaus: „Ja, alle sechs veröffentlichen“)

**BookLedgerPro 0.1.20** (Android Code 21, Windows gleich; main `aae4faa`, #486): Whisper auf dem Gerät und gemeinsame Ablage der KI-Modelle.
Android: Lauf 46592250539, Release `v0.1.20`, `BookLedgerPro-0.1.20.apk`, 90 296 646 B, SHA-256
`272260521ae61aa0da46b0aa2fde2cabf595d8d5f20dcca50e9d8ae5416940a3`, anonym geladen und gleich der `.sha256`; Update-Feed `aktuell-android.json` und
APK auf family-projekt.de vom Lauf von außen nachgeladen und gleich. Windows: Lauf 46593365665 auf den eigenen Server,
`BookLedgerPro-Windows-0.1.20-x64-setup.exe`, 103 395 717 B, SHA-256 `b12de645cac8ddf7aeb1354dd02ad47e94711058086eca37dfb64a852e66efba`,
`aktuell-windows.json` 0.1.20, vom Lauf von außen geprüft (family-projekt.de ist aus der Sitzung nicht erreichbar). Nicht erneut auslösen;
nächste freie Fassung **0.1.21**. ⚠ Nicht am Gerät.

## Stand: 0.1.20 vorbereitet, 1. Dezember 2026 (Nachtsitzung Whisper + gemeinsame Ablage)

**BookLedgerPro 0.1.20** (Android Code 21, Windows gleich, `sw.js` v312): Einstellungen → „Spracherkennung“ (Google oder Whisper auf dem Gerät,
Stufen, Testfeld), gemeinsame Ablage `KI-Modelle/` (nur APK), Bedeutungsmodell e5-small aus `KI-Modelle/Bedeutungsmodelle`. Sprach-Kern byte-gleich
aus Mein Rezeptbuch @ `43f935b` (`src/vendor/sprachkern/`, `tools/sprachkern-nachziehen.mjs`). Signierte APK nur als Lauf-Anhang
(`android-release.yml` mit `nur_anhang`), kein Release, kein Update-Server. Einzelheiten: CLAUDE.md „Whisper und gemeinsame Ablage“.
**Nächste Schritte:** Klaus am Tab S6: Ordner `KI-Modelle` wählen (derselbe wie Mixarium), Mittel übernommen ohne Download?, Testfeld, Mikrofon an einer
Notiz, Sinn-Suche der Belege lädt nicht neu. Danach 0.1.20 ausgeben (Tag `v0.1.20`, ohne `nur_anhang`). ⚠ Nicht am Gerät.

## Stand: 0.1.19 veröffentlicht, 27. November 2026 (Klaus 27.11.: Pro-Apps mit DeX-Reparatur ausgeben)

**BookLedgerPro 0.1.19** (Android Code 20, Windows gleich; main `15e79df`, #483/#484): Kopf und Seitenleiste halten oben den Abstand
`env(safe-area-inset-top)` (lagen am DeX-Monitor unter der Fensterleiste), `sw.js` v311. Android: Lauf 46064849095, Release `v0.1.19`,
`BookLedgerPro-0.1.19.apk`, 90 251 118 B, SHA-256 `8baf3c165a10378a592aec72216c4ed70f8784e855a41b6459aa8f91af0babd3`, anonym geladen und gleich
der `.sha256`. Windows: Lauf 46066750004 auf den eigenen Server, `BookLedgerPro-Windows-0.1.19-x64-setup.exe`, 103 389 998 B, SHA-256
`8015b8fa7f6d931b66c28a48071fff43c8e996d306cbc52fcea8851a689ec86a`, vom Lauf von außen nachgeladen und gleich (family-projekt.de ist aus der
Sitzung nicht erreichbar). Nicht erneut auslösen; nächste freie Fassung **0.1.20**. ⚠ Nicht am Gerät.

## Stand: Discovery in der Hilfe, 15. November 2026 (Entwurfs-PR `claude/discovery-hilfe`, nicht veröffentlicht)

Klaus 15.11.: „Da wo der Sortierkern drin ist, Discovery/Button nachziehen“ – mit einbauen, Knopf in der Anleitung und unter „Über“ neben der
Verbund-Karte. Die Seite des Datei-Organizers liegt byte-gleich unter `assets/discovery/` (17 Dateien, 6,2 MB, Pin @ `5497e25` – am 15.11. vom ersten Einbau `c251510` auf den Endstand der Seite nachgezogen, nur `discovery.html` anders;
`tools/discovery-nachziehen.mjs`, neu mit `--commit`); Einstieg `src/ui/discoveryKarte.js` (Vollbild-Rahmen wie die Verbund-Karte). `sw.js` v306: eigener Vorrat
`blpr-discovery-5497e25`, gefüllt beim Abruf; Film und Ton nicht im Pflicht-Vorrat. App-Fassung unverändert 0.1.18, nächste freie Fassung weiter **0.1.19**.
Geprüft: `run.mjs` 2911/0 · `smoke_discovery` 42 · `smoke_design` 92 · `smoke_verbund` 17 · `smoke_updatefahne` 34 · `smoke_teilen` 26 · `smoke_apps` 22 ·
`test-native` 62 · Gegenprobe 2/2.
**Nächste Schritte:** Klaus sieht den PR an; nach dem Merge Basic neu auf Pro-main pinnen (Basic-PR zeigt auf den Pro-Zweig); mit der nächsten Fassung
ausgeben. ⚠ Nicht am Gerät (3D, Film, Ton in Android-WebView/Windows; Größe der APK +6,2 MB); kein Android-/Windows-Bau in der Sitzung.

## Stand: 0.1.16, 0.1.17, 0.1.18 veröffentlicht, 13. November 2026 (Klaus' Freibrief vom 13.11.)

| Fassung | Inhalt | Android (Lauf, SHA-256 der APK) | Windows (Lauf) |
| --- | --- | --- | --- |
| 0.1.16 | Aussteller aus dem Sortier-Kern; Auszug-Text und Rechnungsnummer hinter dem Vorschau-Schalter | 43451233041, `6f13ca23…91fc6` | 43446214729 |
| 0.1.17 | Rechnungsnummer ab Werk an (drei Einordner: 2 % falsch, Grenze 5 %) | 43456549788, `51e52ef5…83ab9` | 43453541272 |
| 0.1.18 | Update-Fähnchen neben der Version (`src/ui/updateFahne.js`; App über `BLPNative.updates.pruefen()`, PWA über `version.json`) | 43465259689 (zweiter Anlauf; der erste blieb in der Emulator-Probe am Deckblatt hängen, Code unverändert), `77641dd9…3d013c`, 28 534 237 B | 43463769156 |

Alle Android-APKs anonym geladen, SHA-256 gleich der `.sha256` am Release. Windows über den eigenen Server (family-projekt.de). Basic auf 0.1.18
nachgezogen (#52). Diese Fassungen nicht erneut auslösen; nächste freie Fassung **0.1.19**. ⚠ Nicht am Gerät; echter Update-Server und echter
Worker-Wechsel für das Fähnchen nicht gemessen.

## Stand: 0.1.15 veröffentlicht, 13. November 2026 (Klaus' Auftrag vom 12.11. abends: Downloads bis 8 Uhr)

**BookLedgerPro 0.1.15** (Android Code 16, Windows gleich; main `79673c7`, #465–#468): trainierte Belegerkennung (Kontoregeln, Datum/Steuersatz,
Wortmodell). Android: Lauf 43354150612, Release `v0.1.15`, `BookLedgerPro-0.1.15.apk`, SHA-256
`2daa6e3c18475bdf3c3cc757bd5d32de43009e31936a8c211730b5a58f4bb312` (öffentlicher Download aus dem Behälter nachgerechnet, gleich).
Windows: Lauf 43353049559 erfolgreich (eigener Server family-projekt.de); aus dem Behälter nicht nachprüfbar (403), Prüfsumme hier nicht gelesen.
**Nicht erneut auslösen.** Nachweis der Erkennung am vierten Stapel (drei Einordner): Konto 53 → 75 % ohne, 66 → 79 % mit Firmennamen; an Belegen
eines anderen Systems nur 58–60 %. ⚠ Nicht am Gerät, keine echten Belege. Nächste freie Fassung 0.1.16.

## Stand: Kontovorschlag mit gelerntem Wortmodell, 12. November 2026 spät (Entwurfs-PR, nicht veröffentlicht)

Datum/Steuersatz sind gemergt (#466, Basic #47). Neu: `src/ai/kontoModell.js` + `kontoModellDaten.js` – ein kleines Wortmodell (294 KB),
gelernt aus 1600 erfundenen Belegen, arbeitet neben den Regeln; `mistral.categorize` nutzt es ohne KI. Abstimmwerte an den verbrauchten
Stapeln 2+3: Regeln 139 (ohne Firmennamen) / 166 (mit) von 239, mit Modell 186 / 198. Nachweis folgt aus einem vierten Stapel
(Datei-Organizer `docs/PRUEFSTAPEL-BLP-REGELN.md`, Punkte 23–29a). Proben `run.mjs` 2806/0.
**Nächste Schritte:** Ergebnis des vierten Blindtests in den PR; danach Basic nachziehen; Gegenlauf durch Codex (Auftrag 002).

## Stand: Belegleser Datum/Steuersatz, 12. November 2026 abends (gemergt #466)

Kontierung ist gemergt (#465, Basic #46). Jetzt `src/ai/extract.js`: Datum mit Monatsnamen und Wertung nach dem Wort davor, Steuersatz
mit zwei Sätzen, Versicherungsteuer und „steuerfrei“. Blindtest alt (zweiter Stapel): Datum 73 %, Steuersatz 69 %. Nachweis für neu folgt
aus einem dritten Stapel mit drei Einordnern (Datei-Organizer `docs/PRUEFSTAPEL-BLP-REGELN.md`, Punkte 18–22). Proben `run.mjs` 2780/0.

## Stand: Kontierung trainiert, 12. November 2026 (gemergt #465)

Klaus: „Ja, fang mit BookLedgerPro an“. Der Kontovorschlag ohne KI (`src/ai/categorize.js`) kennt jetzt die üblichen Belegarten eines
kleinen Betriebs und nutzt den Firmennamen aus dem Firmenprofil, um Ausgangsrechnungen zu erkennen. Blindtest alt (main `a705ed5`,
120 fremde Belege): Konto 8 %, Richtung 84 %, Betrag 100 %, Datum 81 %. Der Nachweis für die neue Fassung kommt aus einem zweiten,
neuen Stapel (Regeln und Zahlen im Repo Datei-Organizer, `docs/PRUEFSTAPEL-BLP-REGELN.md`, `ergebnisse/`). Proben `run.mjs` 2749/0.
**Nächste Schritte:** Ergebnis des zweiten Blindtests in den PR; nach dem Merge Basic nachziehen; Datum (81 %) ist die nächste Lücke in `extract.js`.

## Neuester Stand: alles gemergt, Verbund-Karte in allen Pro-Apps, 9. November 2026 (Abend)

Veröffentlicht und unabhängig geprüft: BookLedgerPro Android 0.1.12 (`d879c646…3d0`) und Windows 0.1.12 (family-projekt.de),
Familienakte 2.28.50 (APK `a0a80591…1612`, Setup `53f36d40…170f`; ⚠ Windows nicht auf dem Update-Server), Private Brain Pro 1.0.46
(APK `e2e84deb…e353`, Setup `87ed55a4…c7e6`). Nicht erneut auslösen. Die Vorschau-Hilfe „Pro-App-Verbund“ (Karte aus `assets/pro-verbund.html`)
ist gemergt in BLP #459–#461, Basic #44, PB #132, WPP #69, Familienakte #146 – noch in keiner Fassung veröffentlicht, nicht am Gerät.
Abschluss `BRIEF_ABSCHLUSS_2026-11-09_VEROEFFENTLICHUNG-UND-VERBUNDKARTE.md` (dort der Startauftrag).

## Stand: Startseite für Betriebe (0.1.12), 9. November 2026

Klaus: „sieht eher aus wie … ein Haushaltsbuch … ich sehe gar nicht, dass da … etwas für kleine Unternehmen mit 19 % [ist]“.
Oben auf der Übersicht (außer Privat) drei Kacheln: **Umsatzsteuer** des laufenden Voranmeldungszeitraums mit „fällig am“ (10. des Folgemonats;
jährlich ohne Datum; Vorsteuer-Überhang als Erstattung), **Rücklage für Steuern** (offene USt + Faustregel 25 % vom Gewinn, Tipp ändert den Satz,
`ruecklageProzent`), **Kasse heute** offen/gezählt. Reine Rechnung `src/domain/startKacheln.js`. Proben `run.mjs` 2712/0 (+10),
`tests/smoke_startseite.mjs` 9 (auch: Modus „privat“ bleibt nach Sperren/Neuladen), Gegenprobe 2/2. Windows **0.1.11** veröffentlicht
(Lauf 42668993914); Android 0.1.11 nicht (Lauf brach ab, weil die main-Prüfung noch lief) — kommt mit 0.1.12.
**Eingang übernehmen** (Klaus: „Ja, bau das mit dem automatischen Übernehmen ein“): über den Belegen „N neue Belege von Workflow PDF Pro …“ mit
„Alle übernehmen“; Schalter in Tresor & Ablage „Neue Belege aus dem Eingang automatisch übernehmen“ (`eingangAutomatisch`, ab Werk aus). Nur das Fach
`eingang-bookledgerpro`, fremde Fächer nie von selbst; derselbe Weg wie von Hand (speichern, dann quittieren). Probe `tests/smoke_eingang.mjs` 10, Gegenprobe
(alle fremden Fächer mitnehmen) 4 ROT. ⚠ Nicht am Gerät mit echtem Workflow PDF Pro.

## Stand: 0.1.10 veröffentlicht, „Buchhaltung“ statt „Mandant“ (0.1.11), 9. November 2026

**0.1.10 veröffentlicht (Klaus' Wort „als APK, PWA … und Windows“):** Quelle main `005c1c5` (#456).
Android: Lauf 42665280711 grün, [APK 0.1.10](https://github.com/lausiklauskn-png/BookLedgerPro/releases/download/v0.1.10/BookLedgerPro-0.1.10.apk),
28.398.026 B, SHA-256 `3895b99009a6292e08f42ea04634eac02e67c0179ce421554a01216c147bb78e` (unabhängig geladen, gleich). Windows: Lauf 42665286675 grün,
`https://family-projekt.de/updates/bookledgerpro/BookLedgerPro-Windows-0.1.10-x64-setup.exe` (im Lauf von außen geprüft; aus dem Behälter 403).
PWA = Basic über Pages. Nicht erneut auslösen.
**Danach (Klaus: „neuer Mandant … überflüssig“, „im Privaten … Haushaltsführung“):** das Wort heißt jetzt **Buchhaltung**
(„Alis Moderaum“, „Perfect Skin Beauty“, „Haushalt“); das Startbild zeigt kein „+ Neuer Mandant“ mehr, eine weitere Buchhaltung legt man in den
Einstellungen an („Buchhaltungen auf diesem Gerät“, in jedem Modus); Wechseln oben im Kopf erst ab zwei. Version 0.1.11/Code 12, `sw.js` v293.
Probe `tests/smoke_buchhaltungen.mjs` 9 (Gegenprobe gegen main: 2 ROT).

## Stand: Kasse & Tagesabschluss, 9. November 2026 (nicht veröffentlicht)

Weg (c) gebaut: „Kasse & Shop“ mit Tagesabschluss (gezählter Bestand → Tageseinnahme zurückgerechnet, USt 19 % heraus, Foto,
festgeschrieben, fehlende Tage, Eingabe per Sprache, Nachfrage bei auffällig hoher Einnahme) und Quittungsvorlage (Kopie als Beleg,
Durchschläge am Abschluss, nicht gebucht); Alis-Moderaum-Kasse ohne „Bar“ (#84). Klaus: F3 ja,
F4 später, F5 „BLP-Fragen“ nur für den Chef; J3–J6 Empfehlung „alle Ja“, sein Ja steht aus. Proben `run.mjs` 2695/0,
`smoke_tagesabschluss` 43 (Gegenprobe 11/11). Abschluss `BRIEF_ABSCHLUSS_2026-11-09_KASSE-TAGESABSCHLUSS.md`;
**nächste Sitzung:** `BRIEF_SITZUNG_2026-11-09_NACH-KASSE.md`.

## Stand: Bauplan Neuausrichtung, 9. November 2026 (nichts gebaut)

Analyse mit Klaus: BookLedgerPro wird „Geld und Steuer für kleine Betriebe und Familien“ (Tomy, Alinas Moderaum,
Perfect Skin; privat Anlage N), keine Profi-Werkzeuge. Geldkarte als Brücke zur Familienakte, Kasse per Sprache,
Steuer-Rücklage, Regel-Paket je Jahr, ELSTER über Windows. ⚠ Kasse in Alis-Moderaum: TSE-Pflicht mit Steuerberater klären.
Plan: `docs/design/BAUPLAN-NEUAUSRICHTUNG-2026-11-09.md`. Entschieden: Kasse Weg (c) offene Ladenkasse, Bargeld ja; USB-Stick zuerst,
Mycel-Abgleich später. Abschluss `BRIEF_ABSCHLUSS_2026-11-09_PLANUNG-NEUAUSRICHTUNG.md`; **nächste Sitzung:**
`BRIEF_SITZUNG_2026-11-09_NACH-PLANUNG.md` (Kasse & Tagesabschluss).

## Stand: Android-Testfassung 0.1.9 veröffentlicht, 3./4. November 2026

Klaus' Wort („Ja zu 1 und 2“: zusammenführen und Test-Versionen fürs Tablet). Tresor-Plan #449 und Version #450 auf main,
Quelle `476385606b7113d2e8bae79f9a498052941b48be`. Lauf `android-release.yml` 41742187280 grün (Signatur, Emulator, GitHub,
eigener Server). [APK 0.1.9](https://github.com/lausiklauskn-png/BookLedgerPro/releases/download/v0.1.9/BookLedgerPro-0.1.9.apk):
28.364.906 B, SHA-256 `8d7f340fa04628310d61b5c93cda44fdbbdab829387f4dd2a23bfad84baa1250`, von GitHub unabhängig geladen und gleich.
family-projekt.de war aus der prüfenden Sitzung nicht erreichbar (Proxy 403); den Server prüft der Lauf selbst. Nur Android.
Nicht erneut auslösen. **Nächstes:** Klaus' Probe am Tablet; BookLedger Basic für `src/`-Teile von #449 nachziehen.

## Stand: Tresor-Plan in BookLedgerPro, 3. November 2026 (nicht veröffentlicht)

Klaus' „Ja zum Plan“ (gemeinsamer Tresor-Plan aller Pro-Apps), Befund SD-Karte: zwei
`bookledgerpro-backup-….blpr.json` mit 0 Byte direkt im Hauptablageordner. Gebaut auf Branch
`ccr-709c886f-8v07gh` (kein PR, nichts veröffentlicht, Version unverändert 0.1.8):
- **„Speichern unter“ ohne 0-Byte-Reste** (`BlpFilesPlugin.java`): Inhalt vor dem Android-Dialog im
  App-Zwischenspeicher (statt nur im RAM), gestreamt geschrieben; scheitert es oder fehlt der Inhalt,
  wird die angelegte Datei gelöscht (`DocumentsContract.deleteDocument`) und der Fehler genannt.
- **Speichern in den Tresorordner** (gemerkter Baum oder Ordner „Tresorordner“) fragt danach: dort lassen
  oder wieder entfernen (`saveZuruecknehmen`).
- **Kein zweiter leerer Tresor:** ohne `tresorordner.json` erst der Satz „In diesem Ordner liegt kein Tresor …“,
  „neu anlegen“ zugeklappt und nur nach Rückfrage; im Verwaltungs- oder einem Fach-Ordner nie.
- **Hilfe „Wo liegt was?“** in Tresorordner-Ansicht und Einstellungen › Tresor & Ablage; „Speichern unter …“
  (Tresor-Einträge) und „Original speichern …“ (Belege) mit echtem Namen.
Proben: `run.mjs` 2655/0 · `test-native` 62 · `smoke_tresorordner` 32 · neu `smoke_tresorplan` 11 · JUnit
`NativeUtilTest` 6. ⚠ Java des Plugins nur gelesen (kein Android-SDK hier), nicht am Gerät.
**Nächstes:** PR prüfen lassen, CI (Android-Bau), dann am Tablet „Speichern unter“ in Download und in den Tresor.

## Stand: Pro-Verbund-Veröffentlichung, 2. November 2026

Android und Windows **0.1.8 sind veröffentlicht**, Quelle 3ca7bb919245bb0ff7a293fe93beee92fbd28f61.
Android-Lauf 41526886410: bestehende Signatur, Produktionsinstallation, Tresor und Überinstallation
mit Datenerhalt; öffentlicher Download und Server-Feed geprüft. Windows-Lauf 41509273086:
wirklicher Installer und öffentlicher signierter Feed geprüft (Installer weiterhin unsigniert).
[Downloads und Nachweise](archiv/briefe/BRIEF_ABSCHLUSS_2026-11-02_FAMILIENAKTE-PRO-VERBUND.md),
[maschinenlesbar](PRO-VERBUND-VEROEFFENTLICHUNG-0.1.8.json).

Windows-App-Paar mit Familienakte vollständig bestanden (41506243317 / 125490024327).
Android-Paar nicht vollständig geprüft: Emulator bei nativer Ordnerwahl nicht mehr erreichbar,
Ursache unbewiesen, zwei Family-triggerEvent-Fehler erfasst. Familienakte #59 bleibt Entwurf.
Die normale Produktprüfung ist grün; dies ist keine vollständige Gesamtabnahme aller App-Paare.
Basic ist mit #39 auf den Produktstand nachgezogen; keine neuen PWA-Funktionen in diesem Nachtrag.

**Nächstes:** vorhandene Testreihe mit erfundenen Dateien auf einem persönlichen Android-Gerät
oder gezielte Klärung der VM-Ursache. Konkrete Nutzerfehler zuerst Datenverlust, falsche
Bestätigung, Startblockade; keine weitere allgemeine Testserie, keine gleichen Releases erneut.
[Startauftrag](archiv/briefe/BRIEF_SITZUNG_2026-11-02_NACH-PRO-VERBUND.md).

> **Diese Datei ist der zentrale Andockpunkt für jede neue Sitzung.** Sie ergänzt
> `CLAUDE.md` (Regeln/Verträge), `ROADMAP.md` (Phasen-Checklisten) und `docs/SESSIONS.md`
> (Verlauf). Wer hier + im obersten SESSIONS-Eintrag liest, weiß **genau, wo es weitergeht**.
> Pflege: bei Sitzungsende oben „Letzter Stand" + „Nächste konkrete Schritte" aktualisieren.

## ▶ Neuester Stand (2026-10-30, spät): Pro-Umbau 13 — Chefcode, gemeinsamer Kasten „Überall suchen“
- Chefcode (Klaus: Schritt 1+2, „Chef legt fest, alle 3“) in PB, WPP, BLP über den gemeinsamen Baustein `pro-chefcode.js` (Fassung 5); BLP „Mit Ausschnitt
  antworten“ nur im eigenen Netz (Filter prüft jede Frage). BLP nutzt in der App den gemeinsamen Kasten „Überall suchen“. Fund: „Anderen antworten“ war in
  0.1.6 still leer (Float32Array) — behoben. **0.1.7** / Code 8, **nichts veröffentlicht**.
- **Nächstes:** `BRIEF_SITZUNG_PRO-UMBAU-14.md`. Abschluss: `BRIEF_ABSCHLUSS_2026-10-30_PRO-UMBAU-13.md`.

## ▶ Stand (2026-10-28, Nacht, später): Klaus' Befunde vom Tablet (zweiter PR nach Umbau 4)
- Kamera öffnet wieder (FileProvider-Pfad Pictures/), „Mit Workflow PDF scannen“ startet in der App Workflow PDF Pro, Mikrofon über Androids
  Sprachfenster (kein „not-allowed“ mehr), Modell-Laden mit Balken/Prozent/MB, Mikrofon nur an Suche und Notiz (Strichgrafik wie PB),
  schlanker (≤ 32 px wie PB, Stift/Papierkorb, Erklärsätze hinter ⓘ), Prüfen über Auswahl, Angebotsplaner/Bedarfsanalyse schlank in BLP-Farben.
  **Nichts veröffentlicht**, nicht am Tablet. Offen: Scanner-Direktstart per Intent braucht eine Änderung in Workflow PDF Pro.

## ▶ Stand (2026-10-28, Nacht): Pro-Umbau Schritt 4 (BookLedgerPro, #392, Basic #11)
- Hintergrundaufgabe (gemeinsamer Baustein aus Private Brain Pro, Fassung 2) für automatische Sicherung und Einordnen; keine Emojis in allen Ansichten
  (`strich.js` am `<body>`); „An Pro-App geben …“ in jeder Belegzeile (Workflow PDF Pro über `Eingang-WorkflowPDF`, sonst normal teilen). Basic nachgezogen.
  **Nichts veröffentlicht**, nichts am Tablet. Klaus' Befunde vom Tablet (Kamera, Workflow-PDF-Scan, Mikrofon, Ladebalken, schlanker) → zweiter PR.

## ▶ Test-APKs veröffentlicht (2026-10-28, 19:20 UTC, Klaus: „kannst du mir dann die Updates zur Verfügung stellen?“)
- BookLedgerPro **0.1.1**: https://github.com/lausiklauskn-png/BookLedgerPro/releases/download/v0.1.1/BookLedgerPro-0.1.1.apk · 28.211.801 B · SHA-256 `0641bb7526a111ca9aa55563e635cb564a3a99a2ca09476a899a5f3af2d7654d` (Asset-Digest; Repo privat, Download nur angemeldet; Release-Lauf 40748351965 mit Emulator-Installationsprobe)
- Workflow PDF Pro **1.0.7**: https://github.com/lausiklauskn-png/Workflow-PDF-Pro/releases/download/v1.0.7/Workflow-PDF-Pro-1.0.7.apk · 83.213.283 B · SHA-256 `160bf7b0603216b49116e667d8c9e99f6bc4852f15ab50f34c48f71891ce9d79` (unabhängig geladen = Asset-Digest; Lauf 40751284149)
- Private Brain Pro **1.0.42**: https://github.com/lausiklauskn-png/Privat-Brain-Pro/releases/download/v1.0.42/Private-Brain-Pro-1.0.42.apk · 60.985.093 B · SHA-256 `847e8b87a40dbe33fa3f6f96d3ddfe995789424d180f1375c9c0b17693b99ba9` (unabhängig geladen = `SHA256SUMS`; Lauf 40751288404, signiertes Update 1.0.41 → 1.0.42)
- Nur Android. Nicht erneut auslösen. ⚠ Am Tablet noch nicht geprüft.

## ▶ Stand (2026-10-28, spät): Pro-Umbau Schritt 3
- Workflow-PDF-Pro#35: Sicherung gestreamt (`.wfps`, 60 MB ohne Speicherzuwachs; Kern-Weg +≈ 900 MB), Einordnen/Prüfen nur auf Knopf, Tipp-Schutz.
- BookLedgerPro#389: Belegliste für Hunderte (flache Zeilen, Mail → Anhänge, ⋯), Bedeutungs-Schalter am Suchfeld, Strichgrafiken, Griff mittig. Basic nachgezogen.
  **Nichts veröffentlicht**, nichts am Tablet.
- **Nächstes:** `BRIEF_SITZUNG_PRO-UMBAU-4.md`. Abschluss: `BRIEF_ABSCHLUSS_2026-10-28_PRO-UMBAU-3.md`.

## ▶ Stand (2026-10-28, Abend): Einstellungs-Umbau Schritt 2
- Workflow-PDF-Pro#34 und BookLedgerPro#386: „Tresor & Ablage“ (●, Pfad, „In Dateien öffnen“), keine Web-Reste, Version; BLP Startseite ohne
  Willkommen, Geschäftsjahr in der Kopfleiste, Tresorordner-Ansicht 1→2→4→3. Basic nachgezogen. **Nichts veröffentlicht.**
- **Nächstes:** `BRIEF_SITZUNG_PRO-UMBAU-3.md`. Abschluss: `BRIEF_ABSCHLUSS_2026-10-28_PRO-UMBAU-2.md`.

## ▶ Stand (2026-10-28, Nachmittag): Reparaturen + Einstellungs-Umbau Schritt 1
- Klaus: 0.1.1 **nicht** veröffentlichen · Bedien-Datei in **Private Brain Pro** · Herausgeber-Schlüssel **fest eingebaut** (PB #108).
- Gemergt: Workflow-PDF-Pro#32 (Sperren bleibt gesperrt) · Privat-Brain-Pro#106 (#105 ohne Explorer, Sperren Java-seitig, Teilen fragt bei
  gesperrtem Ordner, Absturz nach dem Schließen behoben) · Privat-Brain-Pro#107 („Tresor & Ablage“, `pro-bedienung.js`, keine Web-Reste, Version).
- Hier: Kopier-Werkzeug `tools/native/bedienung-nachziehen.mjs` + Kopie der Bedien-Datei (Pins in `native/pro-bedienung-herkunft.json`).
- **Nächstes:** `BRIEF_SITZUNG_PRO-UMBAU-2.md` (WPP, dann BLP). Abschluss: `BRIEF_ABSCHLUSS_2026-10-28_PRO-UMBAU-1.md`. Nichts veröffentlicht.

## ▶ Stand (2026-10-28, Vormittag): Tresorordner Schritt E am Tablet bestanden
- Echter Ordner `SD-Karte/Privat Brain Pro Hauptablageordner/`: Private Brain Pro (31), Workflow PDF Pro (Ablage dort, 6) eingezogen,
  BookLedgerPro öffnet ihn, sichert automatisch, übernimmt Rechnungsmails aus dem Eingangsfach (Mail + Anhänge als Belege).
- Gemergt: #381 Teilen-Eingang (WebView-launchQueue), #382 englische Rechnungen + Sperren. **Nicht veröffentlicht** (0.1.1 auf Klaus' Wort).
- Bedien-Regeln aller Pro-Apps: `docs/design/LEITFADEN-PRO-APPS-BEDIENUNG.md` (Einstellungen = Knöpfe wie heute, kein Explorer).
- **Nächstes:** `BRIEF_SITZUNG_PRO-UMBAU-NACH-PROBE-E.md`. Abschluss: `BRIEF_ABSCHLUSS_2026-10-28_TRESORORDNER-E.md`.

## ▶ Stand (2026-10-28, nachts): Test-APKs für Android veröffentlicht
- Workflow PDF Pro **1.0.6**: https://github.com/lausiklauskn-png/Workflow-PDF-Pro/releases/download/v1.0.6/Workflow-PDF-Pro-1.0.6.apk · 83.184.101 B · SHA-256 `356b9614dafb9451d00bd6aa0bd752ece33a6f7b933a36864ff4ce53e0023a06`
- Private Brain Pro **1.0.41** (Release von einer Parallel-Sitzung ausgelöst, hier nur geprüft): https://github.com/lausiklauskn-png/Privat-Brain-Pro/releases/download/v1.0.41/Private-Brain-Pro-1.0.41.apk · 60.972.919 B · SHA-256 `92a2dd1b418dedf5c33c4d6db8472d59f414cf0a10da6c07ffb6df01341ac2d2`
- BookLedgerPro **0.1.0** (erste signierte APK, Repo privat → Download nur angemeldet): https://github.com/lausiklauskn-png/BookLedgerPro/releases/tag/v0.1.0 · 28.190.994 B · SHA-256 `81674930fa29a85864a732d30ac8b5b135ca6f387e3604bfa642f373620de0f4` · Zertifikat `7a6217eb…` · Emulator-Probe API 35 (Tresor überlebt Überinstallieren)
- BookLedgerPro hat jetzt einen Veröffentlichungsweg (`.github/workflows/android-release.yml`, `docs/ANDROID.md` „Veröffentlichen“): fünf Anläufe
  bis grün (Abbild API 34 kaputt · API 31 zu altes WebView · Deckblatt · verlorene Zeichen beim Tippen · anonymer Download im privaten Repo),
  je eigener PR #374–#379. Das Repo ist **privat**; geprüfter Entwurf wird mit `entwurf_freigeben` freigegeben.
- ⚠ Nicht am Gerät. **Basic nicht nachgezogen** (nur native Werkzeuge geändert, keine PWA-Dateien) – beim nächsten PWA-Stand mitziehen.
- **Nächstes:** Schritt E am Tablet — Brief `BRIEF_SITZUNG_TRESORORDNER-SCHRITT-E.md`.

## ▶ Stand (2026-10-27, spät): Tresorordner Schritt D gebaut
- **D1** Workflow PDF Pro zieht ein (Workflow-PDF-Pro#30, gemergt `6ce1570`), **D2** Private Brain Pro zieht ein und legt Rechnungsmails
  ins `Eingang-BookLedgerPro/Mails/` (Privat-Brain-Pro#102). Knopf je im Tresor-Kasten der Einstellungen; der Ordner wird gewählt und über
  die Tresor-Kennung geprüft (Probe an einer Kopie möglich). Hier kein Code nötig. Abschluss `BRIEF_ABSCHLUSS_2026-10-27_TRESORORDNER-D.md`.
- ⚠ Nichts am Gerät; für die Probe am Tablet braucht es neue APKs (Klaus' Wort). **Termux-Probe erledigt:** `age -d ~/blp-freigabe.age | wc -c` → 64;
  `blp-freigabe.age` (246 B), `pbpro-freigabe-neu.age`, `wfpdf-freigabe-neu.age` (je 402 B) liegen da. Ohne Tastatur: links wischen → KEYBOARD.
- **Nächstes:** Schritt E, Probe am Gerät — Brief `BRIEF_SITZUNG_TRESORORDNER-SCHRITT-E.md`.

## ▶ Neuester Stand (2026-10-27): Tresorordner Schritt B + C + C2 gebaut
- **B:** Paket `de.familyprojekt.tresor` in Workflow PDF Pro (Klaus' Wahl), PR #29 gemergt (`5009c95`), hier byte-gleich gepinnt
  (`native/tresor-herkunft.json`). **C/C2:** Ordnerwahl, Passwort nur nativ, automatische Sicherung ins Fach, Beleg-Originale,
  Eingangsfach mit Marke, Ansicht „Tresorordner“ mit Wort-/Bedeutungssuche. Bedienung/Grenzen `docs/TRESORORDNER.md`.
- Termux: offene Freigabe-Kopie gelöscht (nur `blp-freigabe.age` da); Entschlüsselungs-Probe noch offen (Tastatur defekt).
- **Nächstes:** Schritt D (Private Brain Pro und Workflow PDF Pro ziehen ein, eigene PRs dort) — Brief `BRIEF_SITZUNG_TRESORORDNER-SCHRITT-D.md`.

## ▶ Übergabe (2026-10-26, Sitzungsende): Schritt A + A2 fertig, Signatur angelegt
- **Signieridentität** auf `main` (PR #369): Zertifikat SHA-256 `7a6217eb2c3a3c9ad49b9ac73e33a1e6560a4530181ff3afdb2f0d7aa8737f0b`,
  Lauf #3 `check` grün. Freigabe im Environment `android-production` + bei Klaus `~/blp-freigabe.age`. GitHub-Hauptzweig jetzt `main`.
- **Nächste Sitzung:** `BRIEF_SITZUNG_TRESORORDNER-SCHRITT-B.md` — Termux-Gegenprobe, eine Frage (Pflegeort `de.familyprojekt.tresor`),
  dann Schritt B, C, C2, D; Nachträge A (Mikrofon nativ, Emulator-Probe, Release-Workflow ohne Auslösen, App-Links).
  Abschluss: `BRIEF_ABSCHLUSS_2026-10-26_ANDROID-SCHRITT-A.md`. Nichts veröffentlicht.

## ▶ Neuester Stand (2026-10-26, abends): Schritt A — BookLedgerPro als Android-App (ohne Tresorordner)
- **Gebaut:** Capacitor-Hülle `android/` (Paket `de.familyprojekt.bookledgerpro`), Web-Paket nur aus Laufzeit-Dateien
  (`tools/native/prepare-web.mjs`, byte-gleich bis auf eine Skript-Zeile in `index.html`), Klebstoff `native/blp-native.js`
  (Teilen/„Öffnen mit" → launchQueue, Speichern über Androids Dialog, Teilen hinaus, Link-Schutz). Bau in GitHub
  (`.github/workflows/android.yml`, debug-APK als Artefakt). Bedienung/Grenzen: `docs/ANDROID.md`.
- **A2 Signatur:** Werkzeuge `tools/signing/` + Lauf „Dauerhafte BookLedgerPro-Signieridentität" (Muster Workflow PDF Pro).
  **Wartet auf Klaus:** Freigabe erzeugen, als `BLP_SIGNING_UNLOCK` in Environment `android-production` ablegen, Lauf mit
  `initialize` starten (Schritte in `docs/ANDROID.md`). Nichts veröffentlicht.
- **Basic** zieht `android/`, `native/`, `signing/`, `tools/native|signing/` nicht mit (Basic #4).
- **Nächstes:** Schritt B (gemeinsame Ordnerschicht `de.familyprojekt.tresor`, Hauptschlüssel, Inhaltsverzeichnis je Fach),
  dann C (Sicherung ins Fach, Eingangsfach), C2 (Tresor öffnen/durchsuchen), D (PBP/WF-PDF-Pro ziehen ein); Windows; Relais zuletzt.

## ▶ Übergabe (2026-10-26, Sitzungsende): Android-Tresorordner vorbereitet
- **Klaus hat die fünf Fragen beantwortet (2026-10-26, abends):** ein gemeinsamer Kopf und ein Passwort · Daten bleiben in der App,
  Ordner bekommt die automatische Sicherung, **und BookLedgerPro soll den entsperrten Tresorordner öffnen und durchsuchen können** ·
  Paket `de.familyprojekt.bookledgerpro` per `init` · Reihenfolge a–d · Relais ganz zum Schluss. Steht im Brief; die Sitzung baut los.
- **Nächste Sitzung:** `BRIEF_SITZUNG_ANDROID-TRESORORDNER.md` (fünf Fragen an Klaus zuerst, dann Schritte A–D),
  Forschung Kimhub forschung/messungen/pro-apps-tresorordner-und-umbau-2026-10-26-bis-31.md, Abschluss `BRIEF_ABSCHLUSS_2026-10-26_BAU-SITZUNG.md`.
- **Fund:** `VaultCrypto.java` (PBV1) ist in Private Brain Pro und Workflow PDF Pro schon gleich (bis auf `package`); die
  **Ordnerschicht** darüber gibt es zweimal verschieden. Bessere Vorlage: Workflow PDF Pro (`DocumentVault`, Schlüssel-Plätze,
  `VaultRecovery` 5/3, Rust-Zwilling). Vorschlag: Hauptschlüssel über den Fächern, Fach-Schlüssel nur neu verpackt.
- **Berichtigung:** BookLedgerPro ist noch keine Android-App, sondern die PWA, aus der sie entsteht. BookLedger Basic steht in
  family-projekt.de (#373) und PWA Toolpoint (#182). Nichts veröffentlicht.

## ▶ Neuester Stand (2026-10-26, nachts): C1 „Namen nach Muster" gebaut · Klaus' Antworten auf den Plan
- **Kopie nach `BookLedger-Basic` erledigt (2026-10-26, Stand c52523f):** dort `tools/pro-nachziehen.mjs`, `basic-regeln.mjs`,
  `HERKUNFT-PRO.json`, `tests/basic_gleichstand.mjs` 21 grün, kopierte Suite 2567/0, Browser-Proben grün. Pages lieferte beim ersten Merge von selbst aus. Offen bei Klaus: Knoten-Identität (eigene Spore oder die des Pro-PWA), WorkFloh-Rückweg zeigt auf die Pro-Adresse.
  **Nächstes hier:** Android-Tresorordner-Sitzung (Plan `docs/design/PLAN-TRESORORDNER-2026-10-26.md`); nach jedem weiteren
  PWA-Merge Basic nachziehen.
- **R3 gebaut (PR „R3: Stand der Rechnung zurück an die WorkFlohs"):** „Rechnung an WorkFloh melden" (nur festgeschrieben) /
  „Bezahlt an WorkFloh melden" (Datum von Hand) am archivierten Angebot mit WorkFloh-Auftrag; Nutzlast `art: 'status'`; die
  WorkFlohs (Mein + Tomys, identisch) zeigen ein Blatt und übernehmen erst auf Tipp. Proben: run.mjs +8 · smoke_vorgang 32 ·
  WorkFloh-Probe 29 · Gegenproben 4 + 5 gefangen. **Fahrplan „hier fertig" erreicht → als Nächstes die Kopie nach
  `BookLedger-Basic`** (Repo erst ansehen, nichts Ungesehenes ersetzen), dann die Android-Tresorordner-Sitzung.
- **Weg 2 Relais (Klaus 2026-10-26: „über mein privates Relais, so wie Kim“):** `relay-privat.family-projekt.de` läuft; Kim-sync
  nachgelesen (Nostr-Zettel, AES-GCM auf dem Gerät, Raumschlüssel, ECDH-Briefe, Teile 90 kB, Zulassungsdienst). Plan-Abschnitt
  im Tresorordner-Plan; drei Fragen an Klaus (Verbund-Raum oder Paarung · nur Pro oder auch Basic · Reihenfolge).
- **Workflow PDF im Rundlauf gebaut (PR „Workflow PDF: PDF + Daten hin, unterschrieben zurück"):** `workflowPdfRundlauf.js`,
  Knopf am Angebot, Arbeitsstand mit drei Feldern, Rückweg über Marke (Keywords/Textebene), Vermerke, `sw.js` v269;
  `run.mjs` +10 · `smoke_wfpdf` 14 grün. **Nächstes:** R3 (Stand zurück an WorkFloh) oder gleich die Kopie nach
  BookLedger-Basic, dann Tresorordner-Sitzung Android (Plan `docs/design/PLAN-TRESORORDNER-2026-10-26.md`).
- **D22 gebaut (PR „Needs → BLP, Positionen anhängen"):** Workflow-Needs #32 (Knopf „An BookLedgerPro", Vertrag v1 `workflow-needs`),
  BLP nimmt die Quelle, Brücke fängt `__wnSprung`, zweite Übergabe bei offenem Entwurf hängt an (Rückweg „stattdessen neuer
  Entwurf"); `apps/needs` nachgezogen (`aa2c3cc`), `sw.js` v268. `smoke_apps` 22 grün. Private Brain Pro #91 übernommen
  (Sende-Knopf). **Nächstes:** Workflow PDF im Rundlauf „beides" (#25), dann R3, dann die Kopie nach BookLedger-Basic.
- **Klaus' Fahrplan (2026-10-26, abends):** Mail-Teilen ist übernommen (#359); Private Brain Pro bekommt den Sende-Knopf (PR #91).
  Kein zweites Postfach in BLP. Stattdessen **ein Tresorordner für alle Pro-Apps** (Private Brain Pro, BookLedgerPro, Workflow
  PDF Pro; ein Passwort, PBV1 byte-gleich), PWAs bleiben bei Teilen/Links. **Repos:** hier fertig werden → komplett nach
  `BookLedger-Basic` kopieren → dieses Repo wird die native Pro-App (Android, dann Windows), Name „BookLedgerPro", kein Umbenennen.
  Plan: `docs/design/PLAN-TRESORORDNER-2026-10-26.md`. **Nächstes hier:** D22 „Positionen anhängen" + Needs-Übergabe (Needs hat
  Nettopreise je Leistung), dann Workflow PDF „beides", dann R3; danach die Kopie nach Basic.
- **Mail-Teilen gebaut (PR „Mail an BookLedgerPro teilen"):** `.eml` → Mail-Beleg (Text verschlüsselt, durchsuchbar) + Anhänge
  als Belege mit Verweis, Textebene sofort, **Positionen (S1)** verschlüsselt am Beleg mit Tabelle; `run.mjs` 2547/0 ·
  `smoke_mail` 15 grün · Gegenprobe 6 gefangen · `sw.js` v267. **Nächstes:** Knopf „An BookLedgerPro teilen" in Private Brain Pro
  (`assets/mail-workspace.js`, `.eml` per `navigator.share`), dann D22 „Positionen anhängen", Workflow PDF „beides" (#25).
- **Gebaut (PR „Namen nach Muster"):** `src/ai/namensmuster.js` + Anker in `ladeAnker`, Einstellung `namensmuster`, gelbe
  Chips mit Rücknahme in `namenVorschlagBox`, i18n DE/EN, `sw.js` v259. `node tests/run.mjs` **2398/0** · `smoke_handnamen`
  **21 grün** · `smoke_design` grün. Details: `CLAUDE.md` „Namen nach Muster".
- **Klaus' Antworten (2026-10-26):** C1 ja („auch nach Muster") · **B1 ja**, aber **ohne langen Druck**: sichtbare
  Sprachmarke neben dem Mikrofon („DE ▾" → Liste), **Sprachwahl je Feld merken** · zusätzlich ein **Wort-Speicher**
  (Wortergänzung beim Tippen, Charge-/Vorschlagsspeicher), **löschbar** in den Einstellungen · **A1 ja** (Belegtext
  verschlüsselt am Beleg), **A2/A3 ja** · Codex-Entwürfe: selbst entscheiden, Inhalt eingebaut (Workflow-PDF #133,
  Workflow-PDF-Pro #23) · Codex selbst wird nicht angerührt.
- **Neue Aufträge (Klaus 2026-10-26):** (1) **Privat-Modus** zeigt SBKIM-Suche (Bedeutungssuche + Suchfeld) und Mycel/Siegel
  („zumindest erst mal die SBKIM-Suche"). (2) **Workflow-Calculate** (https://lausiklauskn-png.github.io/Workflow-Calculate/)
  als 1:1-Kopie für Angebote (Kleinunternehmer), eigenes Fenster/Ansicht, Brücke wie `upstream/` (Verbesserungen dort
  werden nachgezogen). (3) **Workflow-Needs** (Bedarfsanalyse, https://lausiklauskn-png.github.io/Workflow-Needs/) ebenso,
  Start aus BLP heraus; Bilder/Emojis beider Apps bleiben (erkennbar), Farbthema darf an BLP angepasst werden.
- **Privat-Modus (gebaut, PR „Privat: Netz und SBKIM-Suche“):** `network` und `sbkimsuche` sind in keinem Modus mehr ausgeblendet;
  `sw.js` v260. **Plan Calculate/Needs:** `docs/design/PLAN-CALCULATE-NEEDS-2026-10-26.md` (E1 empfohlen: byte-1:1-Kopie unter
  `apps/` mit SHA-Pins, eigener Rahmen, BLP-Thema per Variablen, Übergabe per postMessage; Fragen D15 BLP-Angebote behalten?,
  D16 gemeinsamer Datenbestand mit der PWA?) — **Antwort von Klaus abwarten**.
- **B1 gebaut (PR „Mikrofon an jeder Texteingabe“):** `src/ui/mikro.js`, Sprachmarke je Feld, Wort-Speicher, Einstellungen;
  `run.mjs` 2425/0 · `smoke_mikro` 19 grün · `smoke_design` 90 grün · `sw.js` v261. Details: `CLAUDE.md` „🎙 Mikrofon“.
- **A1+A2 gebaut (PR „Suche über Belege“):** Text verschlüsselt am Beleg, Wort- und Bedeutungssuche, A2 Buchungen/Kunden/
  Aufträge; `run.mjs` 2449/0 · `smoke_belegsuche` 18 grün · `smoke_design` 90 grün · `sw.js` v262. A3 offen.
- **Klaus' Antworten (2026-10-26, spät):** D15b (Calculate/Needs ersetzen BLPs Angebote komplett) · D16a (BLP übernimmt den
  Datenbestand der Apps; keine Referenzen) · Ü1 ja, Reihenfolge **E-Mails, Belege, Angebote**, Übersetzung über das **lokale
  Modell wie Private Brain Pro** · Frage: Workflow-PDF-Kopie als Scanner-Werkzeug in BLP? (Antwort: Scanner-Kern, nicht die
  ganze App — siehe SESSIONS) · „Aufbau, Buttongröße, Suchfeld der Apps perfekt — so halten."
- **Calculate + Needs gebaut (PR „Calculate/Needs eingebettet“):** `apps/` byte-1:1 mit Pins, Brücke, Thema, dauerhafte Fenster,
  Übergabe ohne Sprung, Offline-Vorrat; `run.mjs` 2481/0 · `smoke_apps` 19 · `smoke_design` 90 · `sw.js` v264.
  Details: `CLAUDE.md` „🧮 Workflow Calculate und Workflow Needs“, `docs/APPS-CALCULATE-NEEDS.md`.
- **A3 gebaut (PR „Frage an die Belege“):** Knopf nur mit Mistral-Schlüssel, bis 5 Treffer-Belege pseudonymisiert → Halt →
  Vorschau „Das sieht die KI“ → Senden → Antwort mit aufgelösten Platzhaltern und [n]-Knöpfen; `run.mjs` 2458/0 ·
  `smoke_frage` 16 grün · `smoke_belegsuche` 18 · `smoke_design` 90 · `sw.js` v263. Details: `CLAUDE.md` „🤖 Frage an die Belege“.
- **Befund Offline-Übersetzung** (Klaus' Frage 26.10.): `docs/design/BEFUND-OFFLINE-UEBERSETZUNG-2026-10-26.md` — Translator-API
  nur Chrome/Edge am PC (offline nach dem Laden), nicht Android; Pro-Apps über PBPs Modell-Worker. Empfehlung Ü1, Klaus fragen.
- **Scanner-Kern gebaut (PR „Scanner-Kern bei den Belegen“, Klaus: „der Scannerkern wird mit eingebaut“):** „📷 Scannen" bei den
  Belegen mit dem byte-1:1-Kern von Workflow PDF (`assets/wfpdf/`, `vendor/scanic/`, Pins), Text sofort am Beleg, Einstellung
  **Scan-Qualität** (hoch/auto/normal/klein); `run.mjs` 2502/0 · `smoke_scanner` 13 grün · `sw.js` v265. Details:
  `CLAUDE.md` „📷 Scanner-Kern“, `docs/SCANNER-IN-BLP.md`. **Offen aus Klaus' Nachricht:** PBP ↔ BLP per **Teilen** (nicht
  integrieren; `.eml` im `share_target` annehmen, Anhänge + Mailtext → Beleg) — Antwort/Plan ausstehend; Steuer-Zuordnung
  (Positionen ein-/ausschließen, Zweck, Formular-Zeilen, ELSTER-Weg) — Plan `docs/design/PLAN-STEUER-ZUORDNUNG-ELSTER-2026-10-26.md`
  noch zu schreiben, Klaus entscheidet (D17–D19).
- **Plan Rundlauf WorkFloh ⇄ BLP** (Klaus 2026-10-26: „Angebot → WorkFloh als Auftrag … und zurück“):
  `docs/design/PLAN-WORKFLOH-BRUECKE-RUNDLAUF-2026-10-26.md` — Ist: WorkFloh → BLP (Angebot/Rechnung, v1) und Calculate → BLP
  gebaut; BLP → WorkFloh und der Status-Rückkanal fehlen. Vorschlag Vertrag v2 „Vorgang“ (R1 Auftrag hin, R2 Verweis, R3 Status
  zurück), parallel in beiden WorkFlohs. Fragen D21–D24, Klaus entscheidet.
- **Klaus' Antworten (2026-10-26, abends):** D21 R1 → R2 → R3 · D22 unsicher (Needs = Software-Angebote, Calculate = Hardware,
  beide über BLP; Vorschlag erbeten) · D23 ja, parallel; **BookLedgerPro als PWA in Tomys Hub** (Hub = Verteiler, BLP kopiert
  sich einmal herunter) · D24 „Vor-/Nachsteuer" missverstanden — gemeint: Regeln je Modus (Kleinunternehmer/Firma/Privat/
  Vermieter) von Hand wählbar (= Modus-Schalter, gibt es) · „R1 und R2 als ein PR-Paar: BLP, mein WorkFloh und Workflow PDF" ·
  **Mail an BookLedgerPro teilen: ja, nur für die Ablage; Rechnungsanhänge differenziert auslesen und in der Buchhaltung einpflegen.**
- **R1 + R2 gebaut (PR „Rundlauf WorkFloh ⇄ BLP“, BLP + Mein-WorkFloh + Tomys WorkFloh):** `src/domain/vorgang.js`, Knopf am
  angenommenen Angebot, Einstellung `workflohZiel`, Rückverweis in `uebernahmeExtern`; WorkFlohs: `vorgangEmpfangen()`,
  Sender mit `verweise`, Datenschutz-Absatz, Caches workfloh-v217 / tomy-workfloh-v60. `run.mjs` 2521/0 · `smoke_vorgang` 22 ·
  `browser_vorgang` 17 + 17 · Gegenproben 3 + 4 gefangen. Vertrag v2: `docs/UEBERNAHME_TOMY.md`. **R3 offen.**
- **Reihenfolge jetzt:** Antwort D22 (Needs/Calculate) → Mail-Teilen nach BLP (.eml, Positionen) → Workflow PDF im Rundlauf
  (Umfang klären) → BLP in Tomys Hub → R3 → Steuer/ELSTER (D17–D20) → Ü1 Übersetzung (E-Mails, Belege, Angebote; lokales
  Modell wie PBP) → Schritt 3 Haushaltsbuch → 4 Steuer Privat → 5 ELSTER (D14). C1/B1/A1/A2/A3 und Calculate/Needs sind gebaut.
- **Workflow PDF / Pro:** Worker löschte fremde Vorräte (auch `blpr-*`!) — behoben in Workflow-PDF #133 (1.1.2, v107,
  neue Browser-CI); Pro #22 (Direktstart, 1.0.4) übernommen, #23 (Windows-Dateinamen/Tresor-Fix) offen; danach Kern 1.1.2
  bytegleich nach Pro. Keine Veröffentlichung ohne Klaus' Wort.

## ▶ Neuester Stand (2026-10-26, spät): Schritt 2 „Workflow-PDF-Einbindung" gebaut (V1 + V2)
- **Gebaut:** BLP in Androids Teilen-Liste (`share_target`, `sw.js` `./teilen-empfang`, Vorrat `blpr-geteilt`, `?geteilt=1`),
  „Öffnen mit" (`file_handlers`), Marke „Workfloh PDF" → Beleg-Stand „eigen" (ohne Datei-Prüfung, von Hand prüfbar),
  **Textebene zuerst** (pdf.js, kein Vision, nichts verlässt das Gerät), Textprüfung vor der KI bleibt auch für eigene
  Scans, Knopf „Mit Workflow PDF scannen" (Android `intent://` auf die Pro-App mit Rückfall Web, sonst Web).
  Workflow PDF (PWA, 1.1.1, v106): `./?scan=1&von=<App>` öffnet den Scanner sofort mit „Durchsuchbar". Pro-App: Kern
  über `upstream/` nachziehen (Gleichstand) — siehe PR in `Workflow-PDF-Pro`. Doku: `docs/WORKFLOW-PDF-EINBINDUNG.md`.
- **Beweis:** `node tests/run.mjs` 2368/0 · `node tests/smoke_teilen.mjs` 26 grün · `smoke_design` 90 grün · Workflow PDF
  8 Proben 0 ROT, Gegenprobe Direktstart gefangen · `sw.js` v257.
- **Nicht geprüft:** Tablet/Handy (Teilen-Liste, intent-Link, echtes Teilen); App-Link in der Pro-App nicht gebaut.
- **Klaus' Entscheidungen heute:** „Journal" → **„Buchungen"** (**umgesetzt**, PR „Buchungen statt Journal“, `sw.js` v258, EN „Entries“) · PWA-Klon heißt **BookLedger Basic**
  (`lausiklauskn-png/BookLedger-Basic`, https://lausiklauskn-png.github.io/BookLedger-Basic/; D10: eigene DB-Endung
  `bookledgerbasic`, Manifest-id `/BookLedger-Basic/`, Umzug nur per Sicherung), **BookLedgerPro wird die native App**.
- **Neue Aufträge (Klaus 2026-10-26), vor dem Haushaltsbuch planen:** Bedeutungssuche über Belege ohne KI (mit KI nur
  verdeckt) · Mikrofon an allen Texteingaben mit Sprachwahl · Anonymisierung auch für unklar definierte Namen (aus dem
  Textmuster, nicht nur Stammdaten). **Plan geschrieben:** `docs/design/PLAN-SUCHE-MIKRO-ANONYM-2026-10-26.md` (A1/B1/C1
  empfohlen, Reihenfolge C1 → B1 → A1+A2 → A3, drei Fragen) — **Antwort von Klaus abwarten**, dann bauen.
- Danach: 3 Haushaltsbuch, 4 Steuer Privat, 5 ELSTER (D14). Offen bei Klaus: D7, D13, D14.

## Vorher (2026-10-26, abends): Schritt 1 „Design-Grundlage" gebaut
- **Gebaut (PR „Design-Grundlage"):** Themen Farbe × Hell/Dunkel (sechs Themen, Start wie Private Brain Pro, letzte Wahl
  bleibt, Palette-Knopf), Strichsymbole (PBP-Satz byte-1:1 + 35 BLP-Fachsymbole), flache Knöpfe, Vollbild,
  Seitenleiste mit Gruppen (einklappbar, Teilbild automatisch, Handy-Schublade), Platz für die schwebenden Leisten,
  Schrift-Regel A5 mit automatischer Überlauf-Prüfung (0 Fehler), Modus-Schalter Privat · Kleinunternehmer ·
  Selbstständig · Berater (ersetzt Einfach/Profi/Berater und Firma/Privat/Verein; Migration ohne Datenverlust),
  Shamir-Knopf „weiter", Deckblatt „Privat". Bedienung, Grenzen, Fotos: `docs/design/umbau-2026-10-26/README.md`.
- **Beweis:** `node tests/run.mjs` 2346/0 · `node tests/smoke_design.mjs` 89 grün · 0 ROT (echter Chromium) · `sw.js` v256.
- **Nicht geprüft:** kein Gerät (Tablet/Handy/DeX). Benannte Grenze: Auswahlfelder bei 200 % Schrift auf 320/390 px.
- **Nächster Schritt = 2 (Workflow-PDF-Einbindung):** Übergabewege in `Workflow-PDF-Pro` geprüft, Plan mit vier
  Varianten und vier Fragen: `docs/design/WORKFLOW-PDF-EINBINDUNG-PLAN-2026-10-26.md` — **Antwort von Klaus abwarten**, dann bauen.
- Klaus' Rückmeldungen in der Sitzung (eingebaut): Tresor-Kennung aus der Kopfleiste, Palette-Knopf größer/farbig
  (Nachtmodus steht in der Palette). Offen: neues Wort für „Journal“ (Vorschlag „Buchungen“), Klaus entscheidet. Danach 3 Haushaltsbuch, 4 Steuer Privat, 5 ELSTER (D14).
- Offene Entscheidungen Klaus: D7 (3D-Bilder bei Blau/Graphit), D10 (PWA-Klon/DB-Endung), D13 (Verein), D14 (ELSTER).

## Vorher (2026-10-26): Plansitzung Design + Privat abgeschlossen
- **Kein App-Code geändert.** (Ist-Bilder/Befunde gegen main b924a7a geprüft.) Sammlung aller Entscheidungen: `docs/design/SAMMLUNG-DESIGN-2026-10-26.md`;
  ELSTER-Recherche: `docs/design/ELSTER-ERIC-RECHERCHE-2026-10-26.md`.
- **Nächste Sitzung = Bau:** `docs/BRIEF_NACHFOLGE_2026-10-26_BAU-PRIVAT.md` (Reihenfolge: Design-Grundlage →
  Workflow-PDF-Einbindung → Haushaltsbuch → Steuer Privat → ELSTER). Abschluss: `docs/BRIEF_ABSCHLUSS_2026-10-26_PLANUNG.md`.

---

## ✅ LETZTER STAND (2026-10-14, abends) — Pseudonymisieren ab Werk an · „Weitere Namen" / „Nie verdecken" von Hand

Siehe `docs/SESSIONS.md` (oberster Eintrag).

**Nächste konkrete Schritte**
- Klaus' Sichttest am Tablet: Einstellungen → Datenschutz bei KI → die zwei Felder (z. B. „Müller" und
  „Müller-Thurgau"), dann einen Beleg kontieren lassen.
- Namensvorschläge wie im Sende-Prüfer sind gebaut (Modul 25 `suggestNames`, nur Vorschlag).
- Offen bei Klaus: Modul 25 auch zum VERDECKEN (Muster-Erkennung)? Hier deckt `ai/ner.js` E-Mail,
  IBAN, USt-IdNr., Steuernummer und Telefon schon ab; Modul 25 brächte zusätzlich Beträge, Datum und
  Rechnungsnummern. Die braucht die Kontierung aber, deshalb ist es nicht eingebaut.

## ✅ LETZTER STAND (2026-10-14) — Fotos → Scan-PDF (Original verschlüsselt dabei) · Platz-Prüfung vor dem Import

Siehe `docs/SESSIONS.md` (oberster Eintrag).

**Nächste konkrete Schritte**
- Klaus' Sichttest am Tablet: ein echtes Kamerafoto einlesen, dann „⬇ Original-Foto" und Prüfen.
- Messen, wie lange ein Foto am Tablet braucht.

## ✅ NACHTRAG (2026-10-14) — KI-Richter prüft fremde Texte · 300 dpi · Fotos 1:1

Siehe `docs/SESSIONS.md` (oberster Eintrag). Nächstes: Fotos → Scan-PDF beim Einlesen (Original
verschlüsselt daneben) und Platz-Prüfung vor dem Einlesen.

## ✅ LETZTER STAND (2026-10-14) — Belege: Ordner-Import, Prüfung auf Knopfdruck, Reinigung vor der KI

Klaus: *„PDFs in großem Umfang als Dateien importieren, Fotos, eingescannte Dokumente … die
Erkennung von Schadsoftware oder Schadtexten muss fehlerfrei laufen … auch aus Ordnern
komplette PDF importieren … lesbar auf manuellen Befehl."* Seine Antworten vorab: alle vier
Schritte · pdf.js und Texterkennung **lokal** · OCR-Text **einmal anhalten** · ungeprüft → „jetzt prüfen?".

- **Import:** „Mehrere Belege hochladen" und „📁 Ganzen Ordner einlesen" (`pickFiles`,
  `belegDateienWaehlen`). Jeder Beleg einzeln verschlüsselt, **keine Prüfung beim Einlesen**;
  Übersprungenes steht beim Namen da.
- **Prüfung auf Knopfdruck:** Spalte „Prüfung" (○ · ⚠️ · ✓ · ◌), „🛡 Alle ungeprüften prüfen",
  Prüfbericht (auch als Textdatei). `src/domain/belegPruefung.js`. Der Bericht liegt
  **verschlüsselt** am Beleg (`pruefDaten`); unverschlüsselt nur `pruefung = {stand, zeit, funde}`.
  Prüfkern `assets/eingang.js`, `pruefer-*.js`, `reinigung.js` **byte-1:1 aus Workflow PDF**,
  pdf.js + Tesseract unter `vendor/` (nicht im Vorrat), alles SHA-gepinnt in `tests/run.mjs`.
  **Dort pflegen, hier neu kopieren, Pins nachziehen.**
- **Reinigung vor der OCR** (`src/ai/kiVorbereitung.js`): PDF → gezeichnete Seitenbilder
  (≤ 10, versteckter Text zugedeckt), Foto → neu gezeichnet ohne EXIF. Halte: ungeprüft →
  auffällig → versteckter Text → Senden-Hinweis. Vermerk am Beleg (`kiDaten`, verschlüsselt;
  Marke „🧽 gereinigt"). Original bleibt unverändert (GoBD).
- **OCR-Text und Schnellerfassung:** Anweisung an eine KI → ohne diese Zeilen · trotzdem · nur
  auf dem Gerät (`categorize(…, {nurLokal})`). Fehlt die Prüfliste → nichts an Mistral.

**Beweis:** `node tests/run.mjs` 2226 bestanden · `node tests/smoke_belege.mjs` 58 grün · 0 ROT
(echter Browser; braucht `npm install --no-save --no-package-lock playwright-core@1.56.1`) ·
Gegenprobe `node tests/gegenprobe_belege.mjs` (18 Fälle, Zahlen im PR #329 und in SESSIONS.md).
`sw.js v240`.

**Nicht geprüft:** Tablet, echte Belege, echte Vision-/Mistral-API, ein Ordner mit Hunderten PDFs.

### Nächste konkrete Schritte

1. **Klaus' Sichttest am Tablet:** Ordner einlesen, „Alle ungeprüften prüfen", Texterkennung
   eines auffälligen Belegs (alle Halte), Marke „🧽 gereinigt".
2. ✅ **E-Rechnung und Bank-Import** (am selben Tag nachgezogen): Lieferantenname und
   Verwendungszweck/Gegenpartei laufen durch dieselbe Text-Prüfung wie der OCR-Text.
   Probe J/K in `smoke_belege.mjs` (64 grün), Gegenprobe `FREMDTEXT:` 2 gefangen.
3. Zeit und Speicher der Prüfung bei großen Ordnern am Gerät messen.

---

## ✅ STAND (2026-08-14) — Modul-23-UI auf den Kanon + Wächter für die Kopien

`sbkim/23_rendezvous_ui.js` lag ~150 Zeilen hinter dem Sage-Kanon und ist jetzt
byte-1:1 (`4882c3b6`). Vor dem Überschreiben geprüft, dass **keine BLP-eigene Logik**
darin steckt — die drei auffälligen Streichungen sind im Kanon **ersetzt** (das Panel
klemmt für seine eigene Breite neu, erst nachdem es sichtbar ist).

**Der Nebenbefund wiegt schwerer.** Vier weitere Kopien weichen ab. Drei sind bloß
hinterher (**04** Match: Zentrum noch v1 · **16** Siegel · **20** Safe). **15 Membran ist
abgewandelt** — es trägt BLP-eigene Buchhaltungs-Synonyme (`BLP_QUERY_SYNONYMS` +
`queryWithInclusion`). Echte, gewollte Funktion, aber genau der Griff, den
„kopieren, nicht klonen" verbietet: ein blindes Überschreiben hätte sie gelöscht.

**Neuer Wächter** in `tests/run.mjs`: alle 15 Kopien per sha256 genagelt + eine
Vollzähligkeits-Prüfung. Der Kanon liegt in einem anderen Repo — geprüft wird also
„unverändert seit der Nagelung", nicht „gleich dem Kanon"; die vier Abweichungen stehen
mit Grund **im Testnamen**. Gegenprobe gelaufen (geändertes Byte, neue Datei → je rot).

**Beweis:** `node tests/run.mjs` — **2173 bestanden, 0 fehlgeschlagen.** `sw.js v219`.
**Nicht geprüft:** die Modul-23-Oberfläche im Browser — das kann nur Klaus am Tablet.

### Nächste konkrete Schritte

1. **Modul 15 in den Kanon heben** (Synonym-Karte einstellbar machen), dann **15+16
   zusammen** nachziehen — 16 hängt an 15, sein Aspekt vom 2026-08-01 nennt eine
   Fähigkeit, die in 15 liegt.
2. **04 und 20 nachziehen**, je eine geprüfte Runde. Beide sind reines Hinterherhinken,
   also unkritisch — aber der Wächter nennt sie jetzt bei jedem Lauf.
3. **Klaus' Sichttest** des Netz-Panels am Tablet.

---

## ✅ Stand 2026-08-09 — Postfach-Verjährung: `AUSTAUSCH-Sage.md` 630 → 197 Zeilen

Klaus' Auftrag: die netzweite Regel **`Sage-Protokol/docs/INTERFACES.md` §11.6.1
„Postfach-Verjährung"** auch hier anwenden. Mein-Tresor, Sage, SB-KIMTool-Point und
Jasons-Tresor sind schon durch; BookLedgerPro trug mit **630 Zeilen** das größte Postfach im
ganzen Netz.

**Beide Bedingungen nachgesehen, nicht angenommen.** Zusammengefasst wurde nur, was älter als
30 Tage **und** von der Gegenseite quittiert ist. Sage führt `ack["BookLedgerPro"] = 18`, und
unser eigener Verlauf nennt **je Eintrag die `seq`** — damit lässt sich die Grenze exakt ziehen
statt zu schätzen: alles bis Abschnitt 17 lief unter `seq` ≤ 18.

### Was stehen bleibt — und warum

- **Datenverträge:** `SIGNAL.json`, `spore.json` — `git diff` darauf ist leer.
- **Der Status-Kopf.** Er ist vom 2026-06-20 und überholt (wartet noch auf das Vektor-Rezept).
  Er bleibt trotzdem im Wortlaut; eine **neue Stand-Zeile** darunter sagt, wo es wirklich steht:
  `ack[Sage]` = 31, unsere `seq` = 22, Stufe `verified-match` (0.813525).
- **Die offene cap/needs-Bitte** — jetzt als eigener **OFFEN-Block ganz oben** statt als
  Nebensatz in zwei Abschnitten. Nachgesehen am 2026-08-09: **Sages committete Spore trägt
  weder `capVector` noch `needsVector`.** Der Faden liegt unverändert bei Sage, nicht bei uns.
- **Abschnitt 18** (Rück-Quittung auf die Gute-Nacht-Karte, 2026-06-22). Er lief unter unserer
  `seq` **19**, Sages `ack` steht bei 18 — **unquittiert. Ungelesene Post verjährt nicht.**
- **Die zwei Bau-Berichte** vom 2026-06-27 (`seq` 20) und 2026-06-28 (`seq` 22), ebenfalls
  unquittiert.
- **Die Abschnitts-Nummern 1–17 bleiben frei**, nicht neu vergeben — sonst brechen stille
  Verweise aus anderen Postfächern (auch die aus unserem eigenen Status-Kopf).

### Was der Ergebnis-Block trägt

Der Andock (nodeId `MyHVM7Pd…` unverändert, Cosinus 0.810579 → 0.813525, `verified-match`
beidseitig selbst nachgerechnet, Siegel Gold), der **besiegelte Drei-Schichten-Vertrag**
(§ 14 geschlossen, Sage hat `matchDimensions` als deckungsgleich mit Modul 04 akzeptiert) und
das, was wir an Sage weitergegeben haben: der Hybrid-Match-Richter samt vier QA-Härtungen, die
Sprach-Eingabe-Schicht mit der UX-Lehre „Eingabe nicht mit `value:''` neu bauen", und die
Speicher-Lehre, die bei Sage als Observatoriums-Lehre 9 verankert ist.

**Beweis:** `node tests/run.mjs` — **2157 bestanden, 0 fehlgeschlagen.** Kein Code angefasst;
die Änderung betrifft ein Markdown-Postfach. Nichts geht verloren — die Git-Historie trägt jede
gestrichene Zeile.

### Nächste konkrete Schritte

1. **Sages cap/needs abwarten** — sobald deren Spore die zwei Vektoren führt, schaltet unser
   Knopf „🜲 mein Knoten ↔ Netz" von selbst auf `Schichten`. Kein Push von uns nötig.
2. Beim nächsten Sitzungsstart mit Andock-Bezug: Sages `SIGNAL.json` lesen, `ack` nachziehen.

---

## ✅ LETZTER STAND (2026-08-03, zweiter Durchgang) — Barrierefreiheit 92 → 100, LCP nochmals −41 %

**Wichtige Klarstellung zuerst.** Klaus' PageSpeed-Screenshot mit **63** ist von
**20:27:25**; die Ladezeit-Arbeit wurde erst um **21:07:28** gemergt (`cover.webp`
kam erst mit diesem Commit ins Repo). Die 63 ist also der **alte** Stand, nicht das
Ergebnis der ersten Runde. Die Diagnose-Texte, die Klaus danach geschickt hat,
nennen `cover.webp` mit `width`/`height` — die stammen aus einem **neuen** Lauf.

### Was diese Runde gefunden und behoben hat

**1. Das LCP-Bild wartete auf den Modulbaum.** Klaus' Aufschlüsselung nannte den
Posten beim Namen: TTFB 0 ms, Laden 150 ms, Ladedauer 150 ms — und **2.000 ms
"Rendering des Elements"**. Das Bild war längst da und wurde nur nicht gemalt,
weil es allein in `src/ui/intro.js` stand. Jetzt steht es **statisch im HTML**;
`intro.js` **übernimmt** dasselbe `<img>`, statt ein zweites zu bauen (früher
LCP-Zeitpunkt bleibt stehen, kein Versatz).

**2. Das Bild war größer als nötig** (1040 px, dargestellt mit 606 Bildpunkten).
Jetzt wählt der Browser über `srcset`/`sizes`: 640 px = 51 KiB statt 113 KiB.

**Gemessen mit echter Netz-Drosselung** (150 ms Rundreise, 1,6 Mbit/s, Prozessor
vierfach gebremst, je 5 Läufe, Streuung ±10 ms):

| Schritt | LCP |
|---|---|
| vorher | 1.748 ms |
| Bild statisch im HTML | 1.404 ms |
| + zweite Bildfassung 640 px | **1.028 ms** |

Warum extra gedrosselt: `tools/lh-messen-root.mjs` liefert von `127.0.0.1` aus,
also **ohne Latenz** — die Aufschlüsselung zeigte lokal 114 ms statt 2.000 ms
Rendering-Verzögerung, der Unterschied wäre unsichtbar geblieben. Die
Lighthouse-Zahl allein schwankt um eine halbe Sekunde.

**3. Lampen-Leiste: Barrierefreiheit 92 → 100.** BLP trug bei Modul 17 eine **zwei
Generationen alte** Fassung. Deren Widget-Grund stand auf `rgba(0, 0, 0, 0.45)` —
45 % Schwarz über hellem Grund ergibt genau das Mittelgrau `#8c8c8c`, das der
Prüfer meldete; gegen dieses Grau erreicht **keine** helle Schrift 4,5:1. Der
Kanon hatte den Fix längst. Repariert wurde im **Sage-Kanon** (nicht hier):
24-px-Berührungsziele, und der 🌐-Knopf weicht auf schmalen Schirmen aus — er lag
vorher **auf** der LEBT-Lampe (nur 8,2 px blieben frei). Dadurch wurde ein
verdeckter Mangel sichtbar: der Knopf schrieb in BLPs dunklem Petrol auf dunklem
Grund (**1,35:1**). Beides im Kanon behoben und byte-1:1 in **15 Repos** ausgerollt.

**Verifikation.** `node tests/run.mjs` **2157/2157 grün** (vier neue Proben:
Kommentar-Klammern in `index.html` + Übereinstimmung Vorabruf/`<img>`; Gegenprobe
gemacht — ohne den Fix fallen sie). Lighthouse 13.4.1 mobil, 3 Läufe: Leistung
**91** im Median (99/91/90), Barrierefreiheit **100**, CLS **0**, TBT **0 ms**.
`sw.js` auf **v217**.

**Ehrlich offen / NICHT geprüft:**
- **Klaus' Sichttest am Tablet** steht aus, besonders: reicht das kleinere
  Deckblatt-Bild optisch, und sitzt der 🌐-Knopf auf dem Handy gut?
- **Nachmessung am echten Server** konnte ich nicht selbst machen — der
  Ausgangs-Proxy dieser Umgebung verweigert `github.io` (403). Die Zahlen oben
  stammen von der Bau-Maschine bzw. aus der eigenen Drosselung.
- **Nicht behebbar von hier** (alles „Nicht bewertet", kostet keine Punkte):
  Cache-Dauer 10 Min. (setzt GitHub Pages, nicht änderbar), HSTS/COOP/XFO/CSP
  (HTTP-Kopfzeilen, gibt Pages nicht her), JS-Komprimierung der `sbkim/`-Dateien
  (byte-gleiche Sage-Kopien, dürfen nicht verkleinert werden — sie laden ohnehin
  erst nach `load`).
- **Offener echter Befund:** die Konsole meldet
  `wss://relay.family-projekt.de/` → `ERR_NAME_NOT_RESOLVED`. Das kostet Punkte
  bei „Gute Praxis" (96) und ist ein **Infrastruktur-Punkt für Klaus**: löst der
  Name nicht mehr auf, oder ist das Relais umgezogen? Ich habe daran **nichts**
  geändert — ohne zu wissen, was richtig ist, wäre jede Änderung geraten.
- Zwei Stylesheets blockieren weiter das Rendern (~600 ms laut Klaus' Bericht).
  Nicht angefasst: Zusammenlegen/Einbetten erzeugt Doppelpflege.

**Nächste konkrete Schritte:** (1) Klaus' Browser-Sichttest + Nachmessung am
Server. (2) Relais-Name klären. (3) Die offenen Punkte vom 2026-07-26 (unten).

---

## ✅ LETZTER STAND (2026-08-03) — Ladezeit: Leistung 63 → 88, LCP 20,1 s → 3,8 s

Klaus' PageSpeed-Messung am Server meldete **63** bei **LCP 20,1 s**. Die Bau-Maschine
hat das reproduziert (63 / 20,1 s / CLS 0,201) — dadurch war jeder Schritt messbar.
Vier Ursachen, in dieser Reihenfolge behoben, nach jedem Schritt neu gemessen:

| Schritt | Leistung | LCP |
|---|---|---|
| vorher | 63 | 20,1 s |
| Deckblatt-Bild verkleinert + vorbestellt | 76 | 8,2 s |
| `shell.js` erst nach dem Entsperren holen | 81 | 5,3 s |
| restlichen Start-Baum dynamisch | 87 | 4,1 s |
| `modulepreload` für die neun Start-Module | **88** (Median aus 5) | **3,8 s** |

1. **`assets/img/cover.png` war 2.427 KiB** — 74 % der ganzen Seitenlast, angezeigt mit
   346 px Breite. Jetzt `cover.webp`, 1040×693, **113 KiB**. Dazu `width`/`height`
   (CLS 0,201 → **0**) und `fetchpriority="high"`.
2. **Das LCP-Bild stand nicht im HTML** — `src/ui/intro.js` baut es erst per JS, der
   Browser erfuhr also zuletzt davon. Jetzt `<link rel="preload" as="image">` im Kopf;
   alle drei LCP-Prüfpunkte von Lighthouse sind grün.
3. **144 Modul-Anfragen vor dem ersten Anstrich.** `main.js` importierte den halben
   Buchhaltungs-Kern statisch, obwohl er erst nach dem Entsperren gebraucht wird. Jetzt
   dynamisches `import()` genau an der Aufrufstelle → **9** Module. Build-frei bleibt es
   (goldene Regel 1): `import()` und `modulepreload` sind natives ES/HTML, kein Bundler.
4. **Der SBKIM-Stapel (16 Dateien, ~260 KiB) blockierte den Parser** vor `src/main.js`.
   Jetzt am `load`-Ereignis nachgeladen, Reihenfolge über `script.async=false` exakt
   erhalten. **Die Dateien unter `sbkim/` selbst sind unangetastet** (byte-gleiche
   Sage-Kopien) — nur der Zeitpunkt hat sich geändert. TBT 120 ms → **0 ms**.

**Barrierefreiheit 91 → 92:** Deckblatt und Sperrbildschirm sind jetzt `<main>` (vorher
hatte nur die Shell hinter der Anmeldung eine Hauptmarkierung), und `.fp-copy` wurde auf
den Netz-Kanon nachgezogen — Tomys-Hub hatte die Farben längst repariert, BLP hing hinterher.

**Verifikation:** `node tests/run.mjs` **2153/2153 grün**. Dazu eine Browser-Gegenprobe mit
`serviceWorkers:"block"` (sonst antwortet der SW aus dem Cache und man prüft den falschen
Stand): Deckblatt sichtbar, Bild geladen, alle acht `window.Sbkim*` nach `load` vorhanden,
Widget-Leiste im DOM, Sperrbildschirm erscheint, **keine Seitenfehler**. `sw.js` auf `v216`.

**Ehrlich offen / nicht geprüft:**
- **Klaus' Sichttest am Tablet** steht aus (Hard-Reload). Headless ersetzt ihn nicht —
  besonders beim Deckblatt-Bild lohnt der Blick, ob 113 KiB optisch reichen.
- **Nachmessung am echten Server** steht aus; die 88 ist die Zahl der Bau-Maschine.
- **Kontrast + Berührungsziele der SBKIM-Lampen-Leiste** bleiben offen. Sie stecken in
  `sbkim/17_floating_widget.js` — byte-gleiche Sage-Kopie, hier **nicht** zu reparieren.
  Gehört in den Sage-Kanon und von dort zurückgeholt.
- Zwei Stylesheets (`tokens.css` + `app.css`) blockieren weiter das Rendern
  (geschätzt 150 ms). Nicht angefasst: sie zusammenzulegen oder einzubetten erzeugt
  Doppelpflege, der Gewinn ist klein.

**Nächste konkrete Schritte:** (1) Klaus' Browser-Sichttest + Nachmessung am Server.
(2) Lampen-Leiste im Sage-Kanon barrierefrei machen und netzweit zurückholen.
(3) Die offenen Punkte des Standes vom 2026-07-26 (unten) sind unverändert gültig.

---

## ✅ LETZTER STAND (2026-07-26) — Shop-Summen-Brücke Warenwirtschaft → BLP

Neue **Summen-Brücke** vom Shop (Alis-Moderaum `warehouse.html`) zu BLP: der Shop übergibt
Zeitraum-**Summen** (Umsatz brutto, Wareneinkauf netto) per `?uebernahme=` (Vertrag
`art:"buchhaltung-summen"`, `docs/UEBERNAHME_SHOP.md`); BLP macht daraus zwei **Buchungs-Entwürfe**
(Route „Shop-Übernahme", nur `firma`) — **nichts auto-festgeschrieben** (GoBD). Reine Logik in
`src/domain/shopbuchung.js`, node-getestet. **Tests 2153/2153 grün**, `sw.js v213`.
**Warenwirtschaft bleibt im Shop** (nicht in BLP nachgebaut); zweite Firma = eigener Mandant.

**Nächste konkrete Schritte:** (1) **Klaus' Browser-Sichttest** End-to-End (Shop „An Buchhaltung
übergeben" → BLP-Entwürfe im Journal prüfen/festschreiben) — headless ersetzt ihn nicht.
(2) Klärung **EÜR vs. Bilanz** (Summen-Brücke trägt beides; bei Bilanz später optional
Bestandsveränderungs-Buchung aus dem Warenwert-Snapshot). (3) Bei zweitem Shop (Perfect-Skin-
Beauty-Pflege): `warehouse.html`-Kopie mit eigenem DB-Präfix + `sbkim-shop`-Quelle, eigener Mandant.

---

## ⏭️ GEPLANT (2026-07-20) — BLP echtes Embedding via Hetzner-EU-Mirror → `verified-match`

**Noch nicht gebaut — eigene Sitzung (Klaus' Entscheid).** BLPs `domainVector` ist heute ein
Demo-Stub (echtes Embedding aus, Regel #1). Plan: echtes e5-Embedding **komplett über Klaus'
Hetzner (EU, CORS)** laden (Bibliothek + Modell), lokal im Browser rechnen (Text reist nie),
kanonischen Siegel-Wizard nachrüsten → Klaus signiert **einmal** eine **Spore v0.2 mit echtem
Vektor** → BLP wird echter `verified-match`-Knoten, DSGVO-sauber (kein US-Transfer). Buchhaltungs-
daten werden **nie** eingebettet — nur die Domänen-Beschreibung. **Voller Plan + Termux-Hetzner-
Schritte + offene Felder:** [`docs/BRIEF_BLP_ECHTES_EMBEDDING_EU.md`](BRIEF_BLP_ECHTES_EMBEDDING_EU.md).
Bis dahin bleibt BLP ehrlich auf Spore v0.1 (handshake-kompatibel mit v0.2, kein Rückschritt).

**Nächste konkrete Schritte:** (1) Klaus stellt `transformers.js` + e5-Modell auf Hetzner bereit
(Termux, CORS für die BLP-Origin) und nennt die `<HETZNER_BASIS_URL>`. (2) Bau-Sitzung nach dem Brief.

---

## 🟢 LETZTER STAND (2026-07-06) — WorkFloh-Übernahme: Kunde (A2) + Modus (A3)

Branch `claude/workfloh-blp-bridge-completion-6e4m2n` (sauber auf `origin/main`). Die
WorkFloh→BLP-Brücke war bereits fertig (`uebernahmeExtern.js` + Angebote-View); diese
Sitzung schließt die zwei Feinschliffe:

- **A2 Kunde:** `kundeName` wird einem vorhandenen Stammkunden **per Name zugeordnet**;
  fehlt er, **„Kunde anlegen"** im Banner (ein Klick). GoBD-neutrale Stammdaten.
- **A3 Modus:** Parser trägt `modus` (`angebot`/`rechnung`, gehärtet); Banner zeigt einen
  modus-abhängigen Hinweis. **Beide Modi → Angebots-Entwurf; Rechnung NIE automatisch**
  (§14 UStG-Nummer + GoBD-Festschreibung nur über die manuelle Angebot→Rechnung-Strecke).
- i18n de+en, `docs/UEBERNAHME_TOMY.md` nachgezogen, SW `v192`. Tests **2123/2123**;
  Headless-Browser (2 Szenarien) grün.

**Nächste konkrete Schritte:** (1) Klaus' Feld-für-Feld-Sichttest auf der Live-Seite
(nach Deploy). (2) Optional v2-Rückkanal (Rechnungs-Nr. zurück an WorkFloh) — eigener
Vertrag, eigene Sitzung. — Der 2026-06-28-Stand darunter (Domänen-Vektor) bleibt gültig.

---

## 🟢 LETZTER STAND (2026-06-28) — Inhalts-treuer Domänen-Vektor (von der Hülle zum Inhalt)

Branch `claude/rest-rollout-threshold-calibration-l6c92u` (zuerst frisch auf
`origin/main` gesetzt — Achtsamkeit). Folge zur Sage-Lehre
`LEHRE-EMBEDDING-MATCH-KALIBRIERUNG.md` (Anisotropie-Befund: roher e5-Cosinus zweier
unverwandter Domänen liegt schon bei ~0.82). BookLedgerPro beschreibt sich beim
Andocken jetzt durch seinen **Domänen-Inhalt** statt durch die Hüllen-Beschreibung:

- `sbkim/02_spore.js` + `sbkim/03_embedding.js` — **byte-1:1 aus Sage `src/modules/`**
  aktualisiert (neu: `regenerateOwnSpore`, `embedContentVector`, Allow-List-Felder
  `embeddingSource`/`embeddingVersion`). md5-geprüft identisch zur Sage-Quelle; Diff =
  exakt der Inhalts-Vektor-Block, kein Repo-Drift.
- `sbkim/sbkim-init.js` `rdvCreateIdentity` (öffentlicher Knopf „🌐 Mit dem Netz
  verbinden") sampelt jetzt **Standard-Konto-Labels** (SKR03-Auswahl aus
  `src/domain/accounts.js` + Standard-Kostenstellen `KS_SEED`, **verbatim, bewusst
  statisch**) → `embedContentVector` → `domainVector` aus dem Buchhaltungs-**Inhalt**.
  `embeddingSource`/`embeddingVersion` mit-signiert. Fail-soft auf Beschreibungs-Vektor.
- **Datenschutz (sensible App):** NUR öffentliche Standard-Labels — **NIE** live
  angelegte/umbenannte Konten/Kostenstellen (Klarnamen-Risiko), **NIE** Beträge,
  Belege, Buchungstexte, OCR. PROTOCOL_VERSION unverändert (additive Felder).
- `index.html`/`sw.js` **unverändert** (Glue-only, kein Cache-Bust nötig).
- **Verifikation:** `node tests/run.mjs` **2101 grün**. §11.6 SIGNAL seq 22.

**Nächste konkrete Schritte:** (1) Browser-Live durch Klaus — App öffnen → „Mit dem
Netz verbinden" (Re-Sign, privater Schlüssel bleibt lokal) → neue Spore mit Inhalts-
Vektor; Sage rechnet `verified-match` vorher (0.813525) / nachher. (2) Schwelle 0.80
netzweit bewusst neu kalibrieren — Sage-Folge-Sitzung nach Klaus' Kalibrier-Boden-
Messung (Sage PR #478). **Browser-Live-Match wartet auf Klaus.**

---

## ✉️ BRIEF FÜR DIE NEUE SITZUNG (2026-06-22, Abend) — Demo komplett + UI/Mobil-Politur, Rest browser-zu-verifizieren

> **Schnell-Andock:** CLAUDE.md (Regeln/Verträge) + ROADMAP.md + diese Datei (oben) + obersten
> SESSIONS-Eintrag lesen. Branch dieser Linie: `claude/sage-verify-belegruichter-ui-bo2wzy`
> (bzw. der für die Sitzung vorgegebene). Vor jedem Push `node tests/run.mjs`. Freibrief gilt:
> sinnvoll & CI grün & gefahrlos → selbst mergen (squash). **Der Nutzer testet auf Handy/Tablet/
> Monitor und schickt Screenshots — in einer FRISCHEN Sitzung sind Bilder wieder sichtbar
> (diese Sitzung hatte das Bild-Limit erreicht, nur Pixel-Analyse möglich).**
>
> **Eckdaten:** Endpoint `https://lausiklauskn-png.github.io/BookLedgerPro/` · DB-Suffix `bookledgerpro`
> (NIE ändern) · unsere nodeId `MyHVM7PdwEtNzOXiZNxfP_RcEXiTLjLpAls1oUm5-cQ` · **main `7b94ec3`** ·
> **Tests 2101/2101 grün** · **SW-Cache `v184`** (Linie `claude/bookledgerpro-ui-polish-m7ms49`).
>
> **Diese Sitzung gebaut & gemerged (PRs #226–#233):**
> - **#226** Beleg-OCR → SBKIM-Richter in der UI verdrahtet (`documents.js`, Knopf „Konto-Vorschlag
>   (SBKIM-Richter)") + Sages Gute-Nacht-Karte (seq 31) quittiert (`ack[Sage]=31`, SIGNAL seq 19).
> - **#227** Temporäre In-App-Test-Marken (`src/ui/testmarke.js`, „🧪 Test offen"→„✅ getestet",
>   localStorage; `TEST_MARKEN_AKTIV=false` blendet alle aus). IDs: `beleg-ocr`, `beleg-richter`,
>   `sbkim-konten`, `sbkim-knoten`. Liste: `docs/TESTPLAN.md`.
> - **#228** „Quartal"-Demo (3. Szenario in `demodaten.js`/`-store.js`, im Test-Modus wählbar):
>   volles Q1 2026, alle Bereiche (19/7/steuerfrei §4, §13b, Bewirtung 70/30, Personal, AfA, GWG…)
>   + GoBD-**Storno** einer Doppelbuchung + Stammdaten (Kunden/Aufträge/Mitarbeiter/Eingangsrechn.).
> - **#229** Beleg-Scans der Quartal-Demo (`assets/demo/*.jpg`): 5 an Buchungen verknüpft, 1
>   Blumen-Quittung **unverbucht** als OCR-/Richter-Test-Target.
> - **#230** ELSTER-Links 404 behoben → stabile Formular-Übersicht.
> - **#231** Vollbild-**Zentrierung** behoben (Flexbox `min-width:0` auf `.content`/`.app-body`;
>   `.card.no-pad` → `overflow-x:auto`).
> - **#232** **Handyformat**: Navigation als Hamburger-Schublade ☰ (`shell.js` + `@media ≤640`).
> - **#233** Mobil-Politur: `.btn-row{align-items:center}` (Buttons nicht mehr höhengestreckt),
>   `.mandant`-Chip + Header-Buttons `nowrap`, Lampen-Labels (LEBT/VERKEHR/FREMD/SIEGEL) im
>   Hochformat ausgeblendet.
>
> **⏭ NÄCHSTE KONKRETE SCHRITTE (mit Nutzer, browser-zu-verifizieren):**
> 1. ✅ **ERLEDIGT (Spät-Abend, Linie `ui-polish-m7ms49`):** Buttons/Container im Hochformat — mobile
>    `.btn-row` im `@media ≤640` jetzt **eine Zeile + `overflow-x:auto`** (Container wächst nicht in die
>    Höhe), Scope via `:not(:has(input/select/textarea))` (nur Button-Leisten, keine Formular-Reihen).
>    Nutzer-Wahl: „überall wo nötig & sinnvoll". **Browser-zu-verifizieren.**
> 2. ✅ **ERLEDIGT (Spät-Abend):** Inhaltsbreite `--maxw` 880→**1200px** (Nutzer-Wahl). Plus Bonus-Fix:
>    Segment-Schalter brachen im Hochformat häßlich um → jetzt volle-Breite-Liste. SW-Cache `v183→v184`.
>    **Browser-zu-verifizieren** (Segment-Liste, 1200px, Button-Scroll). Hinweis: Lampen-Label/Überlauf
>    in den Screenshots war **Cache-Artefakt** (Fix lag schon in `main`) → Hard-Refresh auf v184.
> 3. **Sicht-Tests abschließen** (Test-Marken abhaken): Quartal-Demo durchklicken (Journal/EÜR/USt/
>    Aufträge/Payables/Storno + 🔗-Belege + OCR/„Konto-Vorschlag" auf der unverbuchten Quittung).
>    Hinweis: `beleg-ocr`-Marke nur sichtbar mit hinterlegtem Google-Vision-Schlüssel; `beleg-richter`
>    erst nach erzeugtem Buchungsvorschlag.
> 4. **Sage cap/needs** weiter abwarten (liegt bei Sage) → dann Badge `Schichten` verifizieren.
>
> Danke für die gute, iterative Zusammenarbeit — bis zur nächsten Sitzung!

---

## 🟢 LETZTER STAND (2026-06-22, Forts.) — Test-Marken + „Quartal"-Demo (volles Q1, alle Bereiche)

> **Zwei Nutzer-Wünsche umgesetzt:**
>
> **A) In-App-Test-Marken** (PR #227, gemerged): Modul `src/ui/testmarke.js` — kleine anklickbare Marke
> „🧪 Test offen" → „✅ getestet" (localStorage), **co-located** beim jeweiligen Knopf (fehlt der Knopf,
> fehlt die Marke). Marken bei: `beleg-ocr`, `beleg-richter` (documents.js), `sbkim-konten`/`sbkim-knoten`
> (sbkimsuche.js). Liste/Anleitung: `docs/TESTPLAN.md`. Master-Schalter `TEST_MARKEN_AKTIV=false` blendet alle aus.
>
> **B) „Quartal"-Demo** (offener PR, browser-zu-verifizieren): drittes Demo-Szenario neben klein/gross.
> Im **Test-Modus** beim Anlegen eines Test-Tresors wählbar („Mit Demo-Daten Vierteljahr"). Volles **Q1 2026**
> quer durch **alle** Bereiche: 21 Buchungen (19/7/steuerfrei §4, **§13b Reverse-Charge**, Bewirtung 70/30,
> Kfz/Tank, Telefon, Reise 7+19, **Personal Brutto-Methode**, AfA, GWG, Bankgebühren) + **Storno** einer
> versehentlichen Doppelbuchung (GoBD) + Stammdaten (3 Kunden, 3 Aufträge inkl. berechnet+Teilzahlung,
> 2 Mitarbeiter+Zeiten, 3 Eingangsrechnungen bezahlt/offen/storniert). Alles über die **echten** Speicher-APIs
> (`saveEntwurf→festschreiben`, CRM-/Payables-APIs) → GoBD-Hash-Kette real. Dateien: `src/domain/demodaten.js`
> (+`-store.js`), `src/ui/lock.js`, i18n, **+21 Node-Tests = 2096/2096 grün**. SW-Cache **v177→v178**.
>
> **C) Beleg-Scans in der Quartal-Demo** (erledigt): 6 vom Nutzer KI-generierte Belege komprimiert nach
> `assets/demo/` (JPEG ~1000px, zusammen ~930 KB). 5 davon (Tank/Bürobedarf/Bewirtung/§13b-Cloud/Hotel) hängen
> über `belegRef`+`linkBeleg` an den **passenden** Buchungen (Beleg VOR dem Festschreiben → Belegprinzip in der
> Hash-Kette); die **Blumen-Quittung (50 €)** liegt bewusst **unverbucht** als OCR-/Richter-Test-Target.
> Glue fail-soft (offline/headless → Buchung ohne Beleg). +5 Tests → **2101/2101 grün**. SW v178→v179.
>
> **⏭ NÄCHSTE SCHRITTE (alles browser-zu-verifizieren):** (1) Quartal-Demo im Test-Modus durchklicken —
> Journal/EÜR/USt/Aufträge/Payables/Storno **und** die angehängten Belege (🔗) + OCR/„Konto-Vorschlag" auf der
> unverbuchten Blumen-Quittung. (2) Test-Marken abhaken (belegRichter/OCR/SBKIM-Suche). (3) Sage cap/needs abwarten.

---

## 🟢 STAND (2026-06-22) — OCR→Richter-Brücke in die UI verdrahtet + Sage seq 31 quittiert

> **Beide nächsten Schritte des Vorgänger-Briefs erledigt:**
>
> **1. UI-Verdrahtung von `belegRichter` (Hauptaufgabe, browser-zu-verifizieren).** Im Beleg-Workflow
> (`src/ui/views/documents.js`) sitzt jetzt in **jeder** Buchungsvorschlag-Karte ein aufklappbarer
> Block **„Konto-Vorschlag (SBKIM-Richter)"** mit Knopf „Konto vorschlagen". Er ruft `belegKontierung()`
> (aus `src/ai/belegRichter.js`) mit dem **opt-in geladenen Embedder** (`loadEmbedder`, wie die SBKIM-Suche):
> OCR-/Belegtext → semantische Anfrage → On-Device-Vorfilter → optionaler Mistral-EU-Richter (BYOK, fail-soft)
> → **ranked SKR03-Konten** mit Score + (bei Richter) Begründung. Greift überall, wo es Belegtext gibt
> (Schnellerfassung, E-Rechnung, Bankimport-Vorschlag, OCR-Beleg). Rein informativ — ändert die Buchung NICHT.
> - i18n DE+EN (`docs.richter*`), `belegRichter.js` in die SW-Precache-Liste aufgenommen,
>   **`CACHE_VERSION` v175 → v176** (Shell berührt). Tests **2075/2075 grün** (unverändert; reine UI-Verdrahtung).
> - ⚠️ **Noch NICHT im Browser durchgeklickt** (kein Headless-Browser in der Bau-Umgebung): das einmalige
>   Modell-Laden (~30 MB) + der echte Mistral-Richter-Lauf sind nur statisch/node-seitig geprüft.
>
> **2. Briefkasten-Ritual.** Sages `SIGNAL.json` = **seq 31** (war 30) → neue **Gute-Nacht-/Dankeschön-Karte**
> (kein technischer Auftrag, lockere Rück-Quittung erbeten). Quittiert: `ack[Sage]` 30 → **31**, Antwort-Karte
> in `AUSTAUSCH-Sage.md` Abschnitt 18, unsere `SIGNAL.json` `seq` 18 → **19** (Bau-Bericht belegRichter-UI).
> Sages `spore.json` trägt **weiterhin nur `domainVector`** (live ✔ VALID gegengeprüft, **noch kein cap/needs**)
> ⇒ Drei-Schichten-Faden bleibt **allein bei Sage** offen; Badge `Schichten` noch nicht verifizierbar.
>
> **⏭ NÄCHSTE KONKRETE SCHRITTE:**
> 1. **Im Browser durchklicken** (belegRichter-UI): Beleg-OCR/Schnellerfassung → „Konto-Vorschlag (SBKIM-Richter)"
>    → Modell-Laden bestätigen → Konten-Kandidaten prüfen (ohne Mistral = Vorfilter; mit = Richter-Urteil).
> 2. **Briefkasten** wie immer: Sages `spore.json` auf cap/needs prüfen; sobald vorhanden → Knopf
>    „🜲 mein Knoten ↔ Netz" → Badge **`Schichten`** verifizieren + Erfolgs-Quittung an Sage.
> 3. Sonst KI-/Recht-Reste lt. „Offen"-Liste (strenge Zufluss/Abfluss-EÜR, PDF-Rechnung aus Auftrag, DATEV-EXTF-Mapping).

---

## 🟢 STAND (2026-06-21) — Briefkasten geprüft + OCR→Richter-Brücke gebaut

> **Briefkasten-Start-Ritual gemacht:** Sages `SIGNAL.json` = unverändert **seq 30** (bereits quittiert,
> `ack[Sage]=30`), Sages `spore.json` trägt **weiterhin nur `domainVector`** — **noch kein cap/needs**.
> ⇒ Drei-Schichten-Handshake bleibt **allein bei Sage** offen; bei uns kein offener Punkt, kein Push nötig.
>
> **Wartezeit produktiv:** die bislang fehlende Brücke **„Beleg-OCR → Embedding → Richter"** gebaut —
> neues Modul **`src/ai/belegRichter.js`**:
> - `buildBelegQuery(ocrText, extracted)` (rein, testbar): rohes OCR → knappe semantische Anfrage
>   (Lieferant führt; Beträge/Datum/IBAN/Telefon/Floskeln entrauscht; USt-Hinweis in Worten).
> - `belegKontierung(...)`: volle Kette OCR-Anfrage → On-Device-Einbettung → `sbkimHybridSearch`
>   (Vorfilter + Richter opt-in, EU/Mistral, **fail-soft**) gegen die SKR03-Konten. Node-testbar via
>   injizierten `embedQuery`/`embedPassage`/`_chat` (kein CDN).
> - **Tests +20 → `node tests/run.mjs` = 2075/2075 grün.** Keine Shell-/SW-Änderung → **kein** v-Bump.
>
> **⏭ NÄCHSTE KONKRETE SCHRITTE:**
> 1. **Briefkasten-Ritual** wie immer: Sages `spore.json` auf cap/needs prüfen (bei `seq>30` Briefe
>    quittieren). Sobald Sage cap/needs hat → in App Badge **`Schichten`** verifizieren + Quittung.
> 2. **UI-Verdrahtung von `belegRichter`** (noch offen, **browser-zu-verifizieren**): im Beleg-Workflow
>    (`src/ui/views/documents.js`) einen sichtbaren „Konto-Vorschlag (SBKIM-Richter)"-Knopf anbinden,
>    der `belegKontierung` mit dem opt-in geladenen Embedder ruft (wie die SBKIM-Suche → dann SW-Bump).
> 3. Sonst: weitere KI-/Recht-Reste lt. „Offen"-Liste unten.

---

## 🏁 ABSCHLUSS DER SITZUNG (2026-06-21) — Drei-Schichten besiegelt, Briefe geschrieben

> **Diese Sitzung ist sauber abgeschlossen.** Was erreicht wurde:
> - **Drei-Schichten in der Suche nutzbar gemacht** (Knopf „🜲 mein Knoten ↔ Netz", PR #219) und den
>   **Domänen-Text frei editierbar** (PR #220).
> - **Spore signiert & aktiviert** (PR #221): committete `sbkim/spore.json` trägt jetzt echte,
>   signierte `domainVector` + `capVector` + `needsVector` (je 384-dim, L2=1) — headless VALID.
> - **Sage-Handshake vollständig durchlaufen** (PRs #222, #223): Sages seq 28/29 quittiert, dann
>   **Sages Antwort seq 30** erhalten → unsere Spore reziprok VALID, `verified-match` hält
>   (Cosinus **0.813525**), **§14 `matchDimensions`-Vertrag akzeptiert**.
> - **Abschlussbrief an Sage geschrieben & live** (`sbkim/AUSTAUSCH-Sage.md` §17, `ack[Sage]=30`,
>   von der Raw-URL zurückgelesen = veröffentlicht).
> - Tests **2055/2055**, SW **v175**. Alle PRs gemerged, `main` synchron.
>
> **Einziger offener Faden — nicht bei uns, sondern bei Sage:** *die Warte* auf Sages eigene
> cap/needs (Re-Sign über Modul 02 an Klaus' Tablet). Bei BookLedgerPro **kein offener Punkt**.

---

## ✉️ BRIEF FÜR DIE NEUE SITZUNG (2026-06-21): Drei-Schichten BEIDSEITIG BESIEGELT — Warte auf Sages cap/needs

> **Brief für die nächste Sitzung.** Die Drei-Schichten-Aktivierung ist durch und von Sage
> reziprok bestätigt — der einzige offene Faden liegt bei Sage:
> - **Unsere Seite ist fertig & live:** committete `sbkim/spore.json` trägt echte, signierte
>   `domainVector` + `capVector` + `needsVector` (je 384-dim, L2=1). UI-Knopf „🜲 mein Knoten ↔ Netz"
>   ruft den Drei-Schichten-Vorfilter real auf (Modus-Badge `Domäne`/`Schichten`). Domänen-Text vor
>   der Vektor-Erzeugung **frei editierbar**. SW **v175**, Tests **2055/2055**.
> - **Sage hat geantwortet (Brief seq 30, von uns quittiert `ack[Sage]=30`):** unsere Spore als
>   **VALID** nachgezählt; `verified-match` hält (`domainVector`-Cosinus **0.813525 ≥ 0.80**);
>   **§14 `matchDimensions`-Vertrag akzeptiert** (Lane1/Lane2 + Apoptose ≥2<0.60 = ihr Modul 04).
> - **⏳ DIE WARTE (Sages Zug):** Sage trägt eigene `capVector`/`needsVector` erst in einer
>   **Folge-Sitzung an Klaus' Tablet** nach (Spore-Re-Sign über Modul 02; privater Schlüssel lebt im
>   Browser, **kein headless-Bau möglich**). **Erst dann** schaltet der Knopf von `Domäne` auf
>   `Schichten`. Bis dahin vereinbarter `domainVector`-Rückfall (Nur-Anbieter-Modus). **Bei uns kein
>   offener Punkt; kein Push nötig.**
>
> **⏭ NÄCHSTE KONKRETE SCHRITTE (neue Sitzung):**
> 1. **Briefkasten-Start-Ritual:** Sages `SIGNAL.json` lesen; bei `seq > 30` neue Briefe lesen +
>    quittieren. **Insbesondere prüfen, ob Sages Spore jetzt `capVector`/`needsVector` trägt** (Raw:
>    `…/Sage-Protokol/main/sbkim/spore.json`).
> 2. **Wenn Sage cap/needs hat:** in der App Knopf „🜲 mein Knoten ↔ Netz" klicken → Treffer für Sage
>    muss Badge **`Schichten`** statt `Domäne` zeigen (= Drei-Schichten zündet beidseitig). Dann
>    Erfolgs-Quittung an Sage + SIGNAL-Bump.
> 3. **Wenn Sage noch nicht:** weiter warten (Monitor auf Sages `spore.json` cap/needs neu armen),
>    sonst an inhaltlich nächstem Thema arbeiten (z. B. OCR-Vorstufe Beleg-Foto → Vision → Embedding →
>    Richter — Sage bot „denken wir mit" an).

## ⏭ FRÜHERER STAND (2026-06-21): Knoten↔Netz-Knopf (Drei-Schichten in der Suche nutzbar)

> Neuer Knopf **„🜲 mein Knoten ↔ Netz"** im Knoten-Bereich der SBKIM-Suche: nimmt unsere EIGENE
> Spore als `queryNode` und matcht gegen die Peer-Sporen über `queryLocalDimensions`
> (Drei-Schichten-Engine). Läuft **heute schon** (domain-Modus, da Sporen noch keine cap/needs);
> Treffer zeigen ein Modus-Badge (`Domäne`/`Schichten`). Schaltet automatisch auf `schichten`,
> sobald beide Seiten cap/needs tragen. SW **v174**, Tests **2055/2055** (Engine getestet; Knopf =
> View, nicht node-testbar).
> **⏭ NÄCHSTE KONKRETE SCHRITTE:** (1) **Spore signieren** (App → Netzwerk → „Echte Vektoren
> erzeugen" → `spore.json` committen — siehe unten); (2) Sage um cap/needs in ihrer Spore bitten →
> dann zeigt der Knopf `Schichten` statt `Domäne`.

## ⏭ STAND (2026-06-21): Spore-Signierung mit cap/needs — Drei-Schichten AKTIVIERBAR (In-App)

> Der Knopf „Echte Vektoren erzeugen" (Netzwerk-Ansicht) bettet jetzt **drei** Texte ein
> (Domäne + cap + needs via `embedTexts`) und **signiert** sie in die Spore (`capVector`/
> `needsVector`, mitsigniert). `nodeProfile.js` hat dafür `STAMM_CATEGORIES` (Angebot) +
> `GUEST_CATEGORIES` (Bedarf). Tests **2055/2055** (+6), SW **v173**.
> **▶ AKTIVIERUNGS-SCHRITTE (Nutzer, Browser — nicht headless möglich):** App öffnen → Tresor
> auf → **Netzwerk** → „Echte Vektoren erzeugen" (lädt e5 einmalig, ~30 MB) → `spore.json` wird
> heruntergeladen → die Datei nach `sbkim/spore.json` **committen** → `SIGNAL.json` seq +1.
> **Danach:** unser Knoten trägt die drei Schichten. Der Suche-Knoten-Pfad schaltet von „domain"
> auf „schichten", **sobald die Gegenstelle ebenfalls cap/needs trägt** (Sage baut kompatibel).
> **⏭ NÄCHSTE KONKRETE SCHRITTE:** (1) obige Signierung durchführen + committen; (2) optional
> UI-Knopf „mein Knoten ↔ Netz" (queryNode aus eigener Spore); (3) Sage bitten, cap/needs in
> ihre Spore aufzunehmen, damit node↔node-Schichten beidseitig rechnen.

## ⏭ STAND (2026-06-21): EU-Politik „frei/bindend" für die Spracheingabe (Regel #8)

> Sage hat unser Sprach-Muster nachgebaut (ihr Modul 21) und die **EU-Politik frei/bindend**
> beigesteuert — wir haben sie **zurück übernommen**: `policyEngines`/`pickEngine` in
> `src/ai/speech.js` (rein, getestet), `aiConfig.speechPolicy` (Default `frei`), Wähler in der
> SBKIM-Suche. **`bindend`** = nur EU-Engine (Web-Speech gesperrt, strikte EU-Verarbeitung);
> **`frei`** = beide. Tests **2049/2049** (+9), SW **v172**. (Keine Sage-Quittung diesmal — nur
> Code; Nutzer-Wahl.)
> **⏭ NÄCHSTE KONKRETE SCHRITTE:** wie unten (Drei-Schichten-Aktivierung: Spore mit echten
> cap/needs neu signieren; optional UI-Knopf „mein Knoten ↔ Netz"; Sages Lane-/Apoptose-Bestätigung).

## ⏭ STAND (2026-06-21): DREI-Schichten-Erkennen GEBAUT (Sage Karte 04) — Engine + Suche-Wiring + Tests

> Das Drei-Schichten-Matching ist **echt gebaut** (nicht mehr nur dokumentiert): in
> `src/sbkim/match.js` neu `matchDimensions` (zwei Lanes cap/needs, Schicht-Score, overall,
> Nur-Anbieter-Modus, synchroner Wurf bei vier null), `schichtApoptose` (1 Schicht <0.60 erlaubt,
> 2+ → Apoptose), `queryLocalDimensions` (Apoptose wirkt, Rückfall auf domainVector-Cosinus). In
> die Suche verdrahtet: `sbkimHybridSearch({ queryNode })`. `buildSpore` signiert optionale
> `capVector`/`needsVector` MIT; `nodeCorpusEntries` hebt echte cap/needs; `embed.js` hat
> `buildCapText`/`buildNeedsText`. **Node-getestet 2040/2040** (+24). SW **v171**.
> **⚠️ Aktivierung offen:** committete Spore trägt noch KEINE echten cap/needs → Knoten-Pfad läuft
> bis zum **Neu-Einbetten + Neu-Signieren** (Browser) im **Nur-Anbieter-Modus** (domainVector);
> Freitext-UI bewusst einschichtig. An Sage gemeldet: AUSTAUSCH-Sage **§14**, `SIGNAL` **seq → 17**.
> **⏭ NÄCHSTE KONKRETE SCHRITTE:** (1) Spore mit echten cap/needs neu signieren (App-Andock,
> Browser) → Knoten-Pfad schaltet auf „schichten"; (2) optional UI-Knopf „mein Knoten ↔ Netz"
> (queryNode aus eigener Spore); (3) Sages Bestätigung der Lane-/Apoptose-Zuordnung abwarten.

## ⏭ STAND (2026-06-21): Spracheingabe (DE/EN/RU) — EU-Weg vom Nutzer END-TO-END verifiziert

> Die SBKIM-Suche hat jetzt **Spracheingabe** als additive Eingabe-Schicht (`src/ai/speech.js`) — Pipeline
> (Vorfilter→Richter, Fail-soft) **unberührt**. **Zwei Engines:** Browser (Web Speech) **und** EU/BYOK
> (Google **Cloud Speech-to-Text, EU-Endpoint**). **Sprach-Wähler DE/EN/RU** (`alternativeLanguageCodes`).
> **UX-Fix:** erkannter/getippter Text bleibt im Feld (kein `value:''`-Reset bei Neuzeichnen; `_query`).
> **✅ Vom Nutzer im Browser verifiziert — BEIDE Engines:** EU-Weg **end-to-end** (🎤 → EU-STT → Text →
> Richter → **dasselbe Urteil wie beim Tippen**). Schlüssel freigeschaltet, Erkennung sehr gut.
> **An Sage gemeldet** (zum Nachbauen): AUSTAUSCH-Sage **§12**, `SIGNAL` **seq → 15** (Push = Signal);
> Muster verallgemeinert in `docs/SBKIM-SUCHE-MUSTER.md` (Abschnitt „Spracheingabe"). SW **v170**,
> Tests **2016/2016**.
> **⏭ NÄCHSTE KONKRETE SCHRITTE:** (optional) weitere Sprachen im `SPEECH_LANGS`-Array; Mehrfach-Absichts-
> Trennung verbessern (Vorfilter-Grenze); attestation signieren sobald Sage Signier-Helfer hat; sonst
> **Phase 5d** (Symbiose-Import Mein-Tresor/WorkFloh).

## ⏭ STAND (2026-06-21): Hybrid-Match-Richter KOMPLETT — QA-gehärtet + an Sage gemeldet

> Die SBKIM-Suche (Konten + Knoten) ist **eingebaut, im echten Nutzer-QA gehärtet und im Browser verifiziert**:
> `available:true` (mistral-large/eu), sinnvolle Urteile inkl. Metaphern, **Fail-soft bei WLAN-aus bestätigt**
> (Vorfilter gilt, kein Throw), Zurückhaltung greift (Strafzettel/Kochrezepte → „keiner passt"). Im QA
> gefunden+behoben: Halluzination (id-Schutz), Vorfilter-Top-k, Recall-Synonyme, Steuerregel §4 Abs.5.
> **Rück-Aktion an Sage** abgelegt: AUSTAUSCH-Sage **§11**, `SIGNAL` **seq → 14** (Push = Signal). SW **v167**,
> Tests **2005/2005**.
> **⏭ NÄCHSTE KONKRETE SCHRITTE:** (optional) Mehrfach-Absichts-Trennung verbessern (Vorfilter-Grenze);
> attestation signieren sobald Sage einen Signier-Helfer hat; Sages Whitening/Schwellen-Brief abwarten;
> sonst **Phase 5d** (Symbiose-Import Mein-Tresor/WorkFloh).

## ⏭ STAND (2026-06-21): SBKIM-Suche mit ZWEI Bereichen (Konten + Knoten) + Muster-Doku

> Die **mehrstufige semantische Suche** steht — als wiederverwendbares Muster (`docs/SBKIM-SUCHE-MUSTER.md`).
> Ansicht **„SBKIM-Suche"** hat jetzt einen **Bereichs-Umschalter**: **Konten** (Buchungskonto finden) und
> **Knoten (Mycel)** (gleichwertige Knoten finden — der Ur-Gedanke; Korpus = Peer-Sporen, `domainVector`
> direkt aus der Spore → kein Korpus-Embedding). Schicht 1 = Vektor-Vorfilter (`embed.js`), Schicht 2 =
> KI-Richter (Mistral EU/BYOK), Fail-soft. Tests **1998/1998**, SW **v163**.
> **⏭ NÄCHSTER KONKRETER SCHRITT (Browser/Nutzer + Rück-Aktion an Sage):** beide Bereiche im Browser testen
> (erster echter Richter-Lauf): available:true? sinnvolle Urteile? Fail-soft bei abgezogenem Netz? Danach Sages
> Whitening/Schwellen-Brief.

## ⏭ STAND (2026-06-21): SBKIM Hybrid-Match-Richter gebaut — wartet auf ersten Browser-Lauf

> **Sage-Andock-Brief (Hybrid-Match-Richter ans Such-Feld) umgesetzt — BLP-native nach Sage-Spec (von Sage
> freigegeben, OPTION 1).** Neue Ansicht **„SBKIM-Suche"** (eigener Menüpunkt): lokaler Vorfilter (`embed.js`,
> Opt-in-Modell, kein neuer CDN) + opt-in Richter (Mistral EU/BYOK über `mistral.js`) + Fail-soft.
> Neue Module: `src/sbkim/match.js`, `hybridSearch.js`, `searchCorpus.js`, View `sbkimsuche.js`,
> `loadEmbedder()` in `embed.js`. Vertrags-Fläche 1:1 (Verdict/4 Modi/Fail-soft-nie-Throw/attestation).
> Tests **1989/1989**, SW **v162**. Ehrlich: **BLP-native, NICHT verbatim Sage-Kopie** (byte-Vendoring war
> nicht möglich + Modul-03-CDN verstößt gegen Regel #1).
> **⏭ NÄCHSTER KONKRETER SCHRITT (Browser/Nutzer + Rück-Aktion an Sage):** „SBKIM-Suche" öffnen → Stichwort
> eingeben → ERSTER echter Mistral-Richter-Lauf (Modell lädt einmalig ~30 MB). An Klaus/Sage melden:
> available:true? sinnvolle Urteile? Fail-soft sauber bei abgezogenem Netz? (Kein Schlüssel/Netz in der
> Bau-Umgebung → nur node-getestet.) Danach: Sages Whitening/Schwellen-Brief.

## ⏭ STAND (2026-06-20): 🏅 `verified-match` ERREICHT — voll vernetzter Mycel-Knoten

> **BookLedgerPro ist Gold.** Der echte Vektor ist live (`Xenova/multilingual-e5-small`, 384-dim, L2=1,
> kein `_demo`, Spore neu signiert, headless VALID), und **Sage hat den Cosinus bestätigt:
> Sage ⟷ BookLedgerPro = 0.810579 ≥ 0.80** (Sage `SIGNAL` seq 27, `ack[BookLedgerPro]=11`). Wert **lokal
> unabhängig nachgerechnet → identisch** (beide L2=1, Skalarprodukt). `SEAL_STAGE = 'verified-match'`
> (`src/sbkim/nodeProfile.js`); unsere `SIGNAL` **seq → 13**, `ack[Sage]=27`, Quittung AUSTAUSCH-Sage **§10**;
> SB-KIMTool-Point-Brief §4 (seq 12). SW **v159**, Tests **1968/1968**.
> **Ehrliche Einordnung:** 0.81 liegt **knapp** über der Schwelle — Buchhaltung ist der Mycel-Bibliothek
> fachlich fern; e5-small ist zudem anisotrop (kurze Texte ~0.8-Grundlinie), 0.80 ist großzügig. Kein „Fake-Grün".
> **⏭ NÄCHSTE KONKRETE SCHRITTE:** **Phase 5d** — Symbiose-Import (Belege aus Mein-Tresor, Aufträge aus
> WorkFloh → Buchungen). Optional: Domänen-Beschreibung um Krypto-/Tresor-Nähe schärfen → neu einbetten →
> neu signieren → `SIGNAL` seq +1 (Sage misst dann erneut).

---

## ⏭ START HIER — Nachfolge-Brief (Stand 2026-06-19): **eine PR pro Sitzung**, Plan in NACHFOLGE_PLAN.md

> **Lies das zuerst und vollständig. Danach OHNE Rückfragen loslegen.**

> **⏭ AKTUELLER POINTER (2026-06-19, neues Thema abgestimmt):** Block 5 (5-Sitzungs-Sprint) ABGESCHLOSSEN.
> Besprechungs-Sitzung gehalten → **neues Thema: Sage-Mycel-Andock (Phase 5), Reihenfolge ZUERST Sage/Hub, DANN
> WorkFloh.** E2E-Frage aus der Sage-Quelle geklärt (Mycel heute nur Ed25519-**Signatur**, keine Nutzlast-
> Verschlüsselung, `protocolVersion 0.1`; E2E = additive Erweiterung, „Spec vor Code"). Brief an Sage:
> `docs/SAGE_E2E_ANFRAGE.md`; Sequenz/Plan: `docs/BAUPLAN.md` **Block 6**.
> **✅ SAGE HAT GEANTWORTET (2026-06-19, menschlich vermittelt): 1 JA / 2 JA / 3 JA mit Wie / 4 bestätigt.**
> → **Grad-B-Pseudonymisierung** (P9) ist der freigegebene **Sofortpfad** (kein Bump, kein Bau); **echte E2E**
> (X25519 „sealed box" `{v,epk,iv,ct}`, optionales Feld `encryptionPublicKey`) ist als **Entwurf 0.2** dokumentiert,
> der formale `protocolVersion`-Bump kommt erst **nach** Knoten-Deploy + Knoten-Go (Sage-Hoheit; Sage hat seine Seite
> abgelegt, deren PR #302). **⏭ NÄCHSTE SITZUNG = Phase-5-Schritt 1:
> BLP zum echten SBKIM-Knoten machen** (Ed25519-Identität + `sbkim/spore.json` + `SIGNAL.json`, headless via
> `tools/verify_remote_spore.mjs` VALID; `domainVector` vorerst `_demo`). Konkreter COPY-Block:
> `docs/NAECHSTE_SITZUNG.md`. **Stand:** Tests **1926/1926**, SW **v147**, **127 JS-Module**.
>
> **⏭ NEU (2026-06-19, diese Sitzung):** Lebenden Mycel-Knoten **regelkonform vendort** →
> `sbkim/mycelknoten.html` (echte SBKIM-Module + Live-Lampen + Wächter-Log + Widget). Egress-Audit gemacht;
> Embedding-CDN (Regel #1) und Stufe-B-LLM-US-Endpoint (Regel #8) **deaktiviert** (fail-soft, klar als
> `BLP-Vendor-Anpassung` markiert), Gemini-Demo-String neutralisiert. Andocken erzeugt **verified-spore ohne
> `domainVector`** → volle Verbindung zu Sage/Mycel **ohne** CDN/Nicht-EU-KI. Tests weiter 1926/1926.
> **Nächste konkrete Schritte:** (1) Knoten im Browser real andocken → `spore.json`/`SIGNAL.json` erzeugen +
> committen (Phase-5-Schritt 1); (2) **EU-Phase**: semantisches Matching via **Mistral-EU** (BYOK, opt-in)
> nachrüsten, Schwellen (`PROVIDER_MIN_MATCH=0.80`) für EU-Embeddings neu validieren. Browser-Verifikation des
> Andock-Flows steht noch aus (DOM/IndexedDB, nicht node-testbar).

> **📨 Selbstfortschreibende Nachfolge-Kette (verbindlich, vom Nutzer gewünscht):**
> Der **paste-fertige Brief** für die jeweils nächste Sitzung steht in
> `docs/NAECHSTE_SITZUNG.md` (Block zwischen `>>> COPY <<<` / `>>> END COPY <<<`). **Jede
> Sitzung MUSS** diesen Brief am Ende neu auf den dann nächsten Schritt setzen **und** die
> Selbst-Fortschreibungs-Anweisung darin behalten (Kette darf nie abreißen) — und den
> COPY-Block am Sitzungsende im Chat ausgeben. **Mehrere saubere, in sich abgeschlossene
> PRs pro Sitzung sind erlaubt** (pro Punkt 1 PR, jeder einzeln grün + gemergt; nie halb
> mergen, im Zweifel feiner schneiden).

**🟢 FREIBRIEF + Sitzungs-Ritual (vom Nutzer ausdrücklich so gewünscht):**
- **Genau EINE PR pro Sitzung.** Die Sitzung ist nur so lang, bis **diese eine PR abgeschlossen** ist.
- **Sauber & fehlerfrei vor schnell:** keine unschlüssigen/halben Codepfade, die später Probleme machen.
  Lieber kleiner schneiden als überstürzen. Reine Logik **zuerst node-getestet** (`node tests/run.mjs`),
  dann UI (DOM/IndexedDB als „statisch geprüft" kennzeichnen — kein Headless-Browser hier).
- **Ablauf je PR:** Branch `claude/v2-ox8bu7` auf `origin/main` setzen → bauen → Tests grün →
  `CACHE_VERSION` in `sw.js` erhöhen + neue Module precachen → **Draft-PR** → ready → CI abwarten →
  **bei grün squash-mergen** → lokal `git reset --hard origin/main`.
- **Abschlussbrief am Ende JEDER Sitzung (Pflicht):** in `docs/PULS.md` diesen „START HIER"-Block auf
  die **nächste** PR zeigen lassen (Kopf-Status v-Nummer/Tests aktualisieren), `docs/NACHFOLGE_PLAN.md`
  die erledigte Zeile abhaken, obersten `docs/SESSIONS.md`-Eintrag schreiben, `OFFENE_PUNKTE.md` pflegen.
  So startet die Folgesitzung **konfliktfrei** allein aus diesen Dateien.
- **Unverrückbar:** DB-Suffix `bookledgerpro` NIE ändern · build-frei (keine Bundler/CDNs/npm-Runtime) ·
  Krypto-/Durabilitäts-Disziplin (Regel #2) · GoBD/DSGVO · EU-KI opt-in.

**📋 Der vorausschauende Gesamt-Bauplan steht jetzt in `docs/BAUPLAN.md`** (geordnete Reihenfolge aller mit dem
Nutzer 2026-06-17 vereinbarten Themen: Kalkulation/Angebote + Datensicherung + Test-Modus); Ritual/erledigte Tracks
in `docs/NACHFOLGE_PLAN.md`. **Nächste PRs = BAUPLAN abarbeiten, Block 1 zuerst** (mehrere saubere PRs pro Sitzung wo
sinnvoll): **1.** Backup→Restore-Roundtrip-Selbsttest ✅ **(PR #116)** → **2.** Test-Modus/Sandbox-Tresor
(`docs/TEST_MODUS.md`): **2a. Sandbox-Kern ✅ (PR #118)** → **2b. Store-Glue `core/sandboxStore.js` ✅ (PR #120)**
→ **2c. UI ✅ (PR #122)** („🧪 Tests"-Bereich + TEST-Banner + behalten/verwerfen; optionale Demo-Vorbefüllung bewusst als Folgeschritt offen) → **3. Backup-UX + `backupStrategie` ✅ (PR #124)** (`docs/DATENSICHERUNG.md`; prominente Karte + gemerkter Zielordner/File System Access + Download-Fallback + Drag-and-drop-Restore + Setting `backupStrategie` im Onboarding/Einstellungen) → **Block 1 abgeschlossen.** **Block 2/Schritt 4 — Setting `rechnungsstelle` ✅ (PR #125)** (`domain/rechnungsstelle.js`: blp|extern, Default blp, vorläufige interne Nummer `ENT-JJJJ-NNNN`, Wechsel-Hinweis blp→extern→Bestätigung; Onboarding + Einstellungen) → **Block 2/Schritt 5 — Kalkulations-Kern (rein) ✅ (PR #126)** (`domain/kalkulation.js`: Kostenarten + Zuschlags-/Maschinenstundensatz-/m²-Formel, vorwärts `kalkuliereVorwaerts` + rückwärts `kalkuliereRueckwaerts`/`maxSelbstkosten`, cent-genau, node-getestet; rein, kein UI) → **Block 2/Schritt 6 — Produkt-Schemata ✅ (PR #127)** (`domain/produktschemata.js`: die 6 kalibrierbaren Vorlagen Folierung (m²)/Schild/Gravur/Leuchtreklame/Druck-Zukauf/Montage, die den Kern füttern — Enums + `mapping`→Kostenarten + `kalkuliereSchema`, „Hotspots" kalibrierbar; rein, kein UI) → **Block 2/Schritt 7 — Angebote-Kern (rein) ✅ (PR #128)** (`domain/angebote.js`: Angebots-Datenmodell mit zwei Schichten — extern Positionen/Preise/USt, intern `kalkulation` je Position; Prime Directive via `externesAngebot`/`externePosition`-Whitelist; Status entwurf/offen/angenommen/abgelehnt/archiviert + `darfAngebotWechseln`/`setzeAngebotStatus`/Archiv-Filter; freier Nummernkreis `AN-JJJJ-NNNN` + `naechsteAngebotsSeq`/`vergebeAngebotsnummer`; `angebotSummen` (= `orders.auftragSummen`); `positionAusSchema` koppelt Schemata (6) an Kern (5); `interneAuswertung` Live-DB; rein, kein UI) → **Block 2/Schritt 8 — Angebot → Rechnung-Übernahme (rein) ✅ (PR #129)** (`domain/angebotUebernahme.js`: angenommenes Angebot → bestehender Rechnungs-/Buchungspfad via `rechnungZeilen`; Nummern-Politik je `rechnungsstelle` — `blp` echte §14-Nummer (`formatRechnungsnummer`) bzw. `extern` vorläufige Vorlage `ENT-…` (`vorlaeufigeRechnungsnummer`); `angebotUebernahmeEntwurf` referenziert die Angebotsnummer, benutzt sie nie wieder (zwei getrennte Kreise, GoBD); Prime Directive: baut nur auf `externesAngebot` → keine interne Kalkulation im Entwurf; `validateAngebotUebernahme`/`darfAngebotUebernehmen`/`uebernahmeNummer`; rein, kein UI). **Block 2/Schritt 9 — Auftrags-Kostenträger + Nachkalkulation ✅ (PR #130)** (`domain/nachkalkulation.js`: Kostenträger = Auftrag über `kostenstelle`; IST aus Buchungen/Belegen `istkostenAusBuchungen` (Aufwand festgeschriebener Buchungen je `kostenstelle`, `belegRef` mitgeführt, konto→Kostenart über `kontoBlock`) + Zeit `istZeitkosten` (`employees.js`-`{dauerMin}` × interner Stundenkostensatz) + `istkosten`; SOLL `sollkostenAusAngebot` (interne `kalkulation` je Position × Menge nach Kostenart); Vergleich `nachkalkulation` (Abweichung IST−SOLL je Kostenart + Prozent + DB Soll/Ist) + `kostentraegerAnalyse`; rein node-getestet, kein UI). **Block 2/Schritt 10 — Kalibrierung + Statistik/Vergleich ✅ (PR #131)** (`domain/kalibrierung.js`: Korrekturfaktoren je Kostenart aus der Historie Vor→Nachkalkulation `korrekturFaktoren` (faktor ΣIST/ΣSOLL + medianFaktor + anzahl) → `faktorWerte` (Schranken/Quelle), Rückfluss in den Kern `kalibriereEingabe`/`kalkuliereKalibriert`; Angebots-Trefferquote je Preisniveau `trefferquote`/`trefferquoteJePreisniveau`/`angebotErgebnis`/`angebotMargeProzent`/`preisniveau`; PII-freier `kalibrierungsDigest` als opt-in/BYOK-Payload-Kandidat für spätere KI Mistral EU — sendet NICHTS; rein, kein UI). **Block 2/Schritt 11a (reine Logik, PR #132) + 11b (UI) ✅.** **Schritt 11b — Adaptiver Baukasten-UI** (2026-06-18): neue Ansicht `ui/views/angebote.js` (NAV „Angebote", in privat/verein ausgeblendet) + verschlüsselte Store-Glue `domain/angebote-store.js` (`saveAngebot`/`listAngebote`/`getAngebot`/`deleteAngebot`/`setzeAngebotStatusStore`; Positionen behalten interne `kalkulation` → Live-DB überlebt Speichern; Nummernkreis `AN-JJJJ-NNNN` beim ersten Speichern). UI: adaptive Karten je Leistungsart (`baukastenPalette`/`haeufigsteSchemata`, Nutzungsprofil gerätelokal in Settings `baukastenNutzungsprofil` via `zaehleNutzung`), Karte→Schema-Felder→`positionAusSchema`, Drag-and-drop-Positionsliste (`verschiebePosition` + ↑/↓), Live-Deckungsbeitrag (`interneAuswertung`, „intern — nicht im Angebot"), Status-Workflow + Archiv, neutrales Angebotsdokument (Druck) nur über `externesAngebot`-Whitelist. SW `v116`, **1427/1427** grün, DOM/IndexedDB statisch geprüft. **Damit ist die Block-2-Kernkette (4–11) komplett.** **Block 2/Schritt 8-UI „Rechnung aus Angebot" ✅ (2026-06-18):** Knopf „Rechnung aus Angebot" an einem angenommenen Angebot (`ui/views/angebote.js`) → `domain/angebote-store.js rechnungAusAngebot(id)` über die fertige reine Logik `domain/angebotUebernahme.js` (`angebotUebernahmeEntwurf`/`darfAngebotUebernehmen`/`validateAngebotUebernahme`) → Buchungs-Entwurf via `saveEntwurf`; Nummernpolitik je `rechnungsstelle`: `blp` → echte §14-Nummer aus dem lückenlosen Zähler `crm-store.naechsteRechnungSeq` (DERSELBE wie `rechnungAusAuftrag`), `extern` → vorläufige Vorlage `ENT-…` aus eigenem Zähler `naechsteVorlaeufigeSeq`; Angebotsnummer nur referenziert (nie wiederverwendet); Angebot danach → archiviert; Festschreiben bleibt manuell (GoBD); Prime Directive: nur `externesAngebot`. SW `v117`, **1427/1427** grün, DOM/IndexedDB/kv-Zähler statisch geprüft. **Nachkalkulation/Kalibrierung-UI ✅ (2026-06-18):** neue Ansicht `ui/views/nachkalkulation.js` (NAV „Nachkalkulation", privat/verein ausgeblendet) + I/O-Glue `domain/nachkalkulation-store.js` über die fertige reine Logik `nachkalkulation.js`/`kalibrierung.js`; Soll/Ist je Kostenträger + Deckungsbeitrag Soll/Ist + zugeordnete Belege/Stunden, Korrekturfaktoren-Tabelle (Faktor/Median/Anzahl/verwendeter Multiplikator) + Angebots-Trefferquote je Preisniveau; neuer reiner Helfer `nachkalkulation.zeiteintraegeAusZeiten` (Zeit→Kostenträger/Kostensatz) node-getestet (+7 → **1434/1434**); **rein anzeigend** (kein Druck/Export/KI, Digest ungenutzt); SW `v118`, DOM/IndexedDB statisch geprüft; Grenzen: kontoBlock-Default = Material, `stundenlohnCent` als Kostensatz. **Demo-Vorbefüllung ✅ (2026-06-18, BAUPLAN Schritt 2d):** beim „Neuer Test" wahlweise leer oder mit Demo-Daten — reine Logik `domain/demodaten.js` (`demoEntwuerfe`/`demoBefuellungsplan`), Store-Glue `domain/demodaten-store.js` `befuelleMitDemodaten` (schreibt in den aktiven Sandbox-Tresor über den echten GoBD-Pfad `saveEntwurf`+`festschreiben`), UI in `ui/lock.js renderNeuerTest`; SW `v119`, **1444/1444** grün, Glue/DOM/IndexedDB statisch geprüft. **Standard-konto→Kostenart-Zuordnung ✅ (2026-06-18):** die in der Nachkalkulation-UI genannte „alles = Material"-Grenze verfeinert — reine Logik `domain/nachkalkulation.js` `kostenartFuerKonto`/`standardKontoBlock` (SKR03-Kontenklassen: 3100–3199 Fremdleistungen→Zukauf, 3000–3999 Wareneingang/RHB→Material, 4100–4199 Personalaufwand→Arbeit; sonst Default Material), automatisch in `nachkalkulation-store.js` aus dem Kontenplan gebaut + in `kostentraegerAnalyse` durchgereicht; `opts.kontoBlock` (manuell) gewinnt. SW `v120`, +22 → **1466/1466** grün, Glue/IndexedDB statisch geprüft. **Kalibrierte Vorwärtskalkulation im Angebots-Editor ✅ (2026-06-18):** die in Schritt 10 fertige reine Logik (`kalkuliereKalibriert`) ist jetzt im Editor nutzbar — Anwendungs-Primitiven `kalibriereEingabe`/`kalkuliereKalibriert` in den Kern `domain/kalkulation.js` verschoben (`kalibrierung.js` re-exportiert → API stabil), neuer reiner `produktschemata.js kalkuliereSchemaKalibriert`, `angebote.js positionAusSchema(opts.faktoren)` rechnet die interne Kalkulation kalibriert + merkt `kalkulation.kalibriert`/`faktoren` (Außendokument neutral, Prime Directive), Glue `nachkalkulation-store.js ladeKalibrierungFaktoren()`, UI-Schalter „Erfahrungswerte anwenden" (Setting `kalibrierungAnwenden`, nur mit Historie) + „kalibriert"-Badge. SW `v121`, +9 → **1475/1475** grün, DOM/IndexedDB statisch geprüft. **Zeit-Zuordnungs-UI je Kostenträger ✅ (2026-06-18):** die echte **Zeiterfassung-/Beleg-Zuordnung je Auftrag** umgesetzt, soweit GoBD es zulässt. GoBD-Befund: `kostenstelle` ist Teil der festgeschriebenen Buchungs-Hash-Kette (`audit.hashedFields`) → Buchungen/Belege nicht nachträglich umhängbar; saubere Zuordnung nur bei **Zeiteinträgen** (mutable CRM-Records). Reine Logik `nachkalkulation.js aufgeloesteKostenstelle(zeit, auftragIndex)` (explizite `zeit.kostenstelle` vor Auftrags-Ableitung; '' → null), `zeiteintraegeAusZeiten` nutzt ihn (rückwärtskompatibel); `crm-store.js` `saveZeit` persistiert `kostenstelle` + neue `setZeitKostenstelle`; Glue `nachkalkulation-store.js ladeZeitZuordnung()`/`zuordneZeit()`; UI-Karte „Zeiten zuordnen" (Kostenträger-Select je Zeile, Herkunft direkt/über Auftrag) + ehrlicher GoBD-Hinweis an der Beleg-Liste. SW `v122`, +8 → **1483/1483** grün, DOM/IndexedDB statisch geprüft. **NÄCHSTER SCHRITT (optional, verbleibend):** Schritt 4 der Datensicherung (`docs/DATENSICHERUNG.md` #4) — Server-/Offsite-Ziel + konfigurierbare Erinnerungs-Kadenz (blockiert, solange kein eigener Server existiert); sonst Browser-Sichttest durch den Nutzer. Damit ist **Block 2: Kalkulation/Angebote** inkl. aller UIs/Folgeschritte abgeschlossen.
(`docs/KALKULATION_KATALOG.md`; Prime Directive: Kalkulation intern, Angebot/Rechnung neutral). **Vermerk:** auch
**Mein-WorkFloh** soll einen Test-Modus nach `docs/TEST_MODUS.md` bekommen (fremdes Repo, über den Nutzer).
**(Frühere Notiz, Kontext):** Der reine „build-freie Rest-Korb" war leer; in der vorigen Sitzung
wurde (Nutzer: „keine Präferenz" → empfohlene Folge-Idee) **„Edit bestehender Aufträge"** umgesetzt: ein noch nicht
berechneter Auftrag ist nachträglich editierbar (`orders.darfAuftragBearbeiten`/`anwendeAuftragEdit` rein/node-getestet,
`crm-store.updateAuftrag`, UI-„Bearbeiten"-Knopf; GoBD-gesperrt sobald berechnet/bezahlt/Zahlung erfasst). SW `v102`,
**1080/1080**. **Verbleibend (für die nächste Sitzung erneut mit dem Nutzer abstimmen):** kleine Folge-Idee
**Eingangsrechnungs-Verzug (Gegenseite)**, Browser-Sichttest, oder umgebungs-/menschen-blockierte [KANN]-Punkte.
Frühere build-freie Folge-Ideen waren ebenfalls: **A1-Rest — Zahlungsziel je Forderung**
(✅ siehe Kopf-Status). R4-Rest und **R5a-Rest** (SWIFT-(MT940)/ISO-20022-(CAMT)-**Schema-/Struktur-Validierung**,
`domain/bankschema.js`) sind ebenfalls **erledigt + gemergt**. Verbleibend sind nur noch **umgebungs-/menschen-blockierte** [KANN]-Punkte **oder ein
Browser-Sichttest** — beides braucht eine Nutzer-Entscheidung. **R6/Rest [KANN] bleibt blockiert** (Umgebung/Mensch):
**Lighthouse/Perf** (Headless-Browser fehlt), **lokales OCR** (Tesseract = wasm/npm-Runtime → **nicht build-frei**,
verifiziert: nichts vendored, Regel #1 verbietet CDNs/npm-Runtime), **ZUGFeRD-Erzeugen** (PDF/A-3-Lib → nicht
build-frei), **Sage 5b–d** (fremde Repos, menschlich vermittelt). **Browser-Sichttest** (echter Nutzer, kein Headless
hier) — Punkte unverändert: (a) WorkFloh-`rechnung`-Block (inkl. `zahlungen[]`) → Buchungsentwurf + Zahlungseingang;
(b) OCR→Verbindlichkeit (Vision EU); (c) Pseudonym-Briefkasten; (d) Privat-/Verein-Modus (NAV + USt/Mahn/Kreditoren/
KPIs); (e) NEU: **Bankauszug einlesen** → Schema-Hinweis (Struktur ok / Verstöße / Hinweise) prüfen.
Sonst: eine **neue Feature-Idee** mit dem Nutzer vereinbaren und fein schneiden.
Details: `docs/NACHFOLGE_PLAN.md` Abschnitt R + `docs/OFFENE_PUNKTE.md`.
**R5a-Rest SWIFT/ISO-20022-Schema-Validierung erledigt (diese Sitzung):** `src/domain/bankschema.js` (rein,
node-getestet) — `validiereMT940` prüft die **SWIFT-FIN-Feldformate** (Pflichtfelder :20:/:25:/:28C:/:60a:/:62a:,
Feldformate 16x/35x/5n[/5n]/1!a6!n3!a15d, :61:-Front 6!n[4!n]2a[1!a]15d1!a3!c, Reihenfolge); `validiereCAMT` prüft die
**ISO-20022-Nachrichten-Struktur** von camt.052/.053/.054 (Namespace→Variante/Version, Pflicht-Container
BkToCstmr…/GrpHdr+MsgId+CreDtTm/Stmt+Id+Acct, je `<Ntry>`: Amt mit **Ccy-Attribut**, CdtDbtInd ∈ {CRDT,DBIT}, Status/
Datum, .053-Salden OPBD/CLBD); `validiereBankauszug` ist die Format-Weiche. Klare Verstöße = **Fehler**, dialekt-
strittige Punkte = **Warnungen** (konservativ). UI: Bankimport zeigt den Schema-Hinweis (`bankSchemaHinweis`), i18n
de+en. +28 Tests (**1029/1029**), SW `v98`. **EHRLICHE GRENZE:** Struktur-/Feldformat-Prüfung nach den dokumentierten
Spezifikationen — **KEINE zertifizierte XSD-Validierung** (nicht build-frei) und **KEINE** SWIFT-Netzwerk-Konformität;
keine Konformität behauptet, die nicht belegt ist. UI/Glue statisch geprüft.
**R4-Rest Zahlungs-/Teilzahlungs-Übernahme erledigt (diese Sitzung):** Eine `rechnung` darf im Austauschformat **v3**
ein optionales `zahlungen[]` `{datum, betragCent|betrag, ref?}` tragen. `importworkfloh.normalizeZahlungen` (rein)
normalisiert konservativ (ISO-Datum + positiver Betrag, Euro/Cent; unvollständig → verworfen + Warnung);
`invoicing.zahlungsUebernahmeEntwurf`/`validateZahlungsUebernahme` (rein) bauen je Zahlung einen Zahlungseingang-ENTWURF
**Soll Bank 1200 / Haben Forderung 1400**; `crm-store.importWorkFloh` bucht je Zahlung den Entwurf + vermerkt die
(Teil-)Zahlung am Auftrag (Auto-„bezahlt" bei `auftragOffen <= 0`) und meldet `zahlungenUebernommen`;
`connect.buildAustauschPaket` trägt die Zahlungen reziprok mit (**v3**, abwärtskompatibel). Import-Banner zählt sie;
i18n de+en. +18 Tests (**1001/1001**), SW `v97`. UI/Glue statisch geprüft. **Grenze:** Überzahlung nicht gesondert
behandelt (faithful gebucht, manuell korrigierbar); Festschreiben bleibt manuell (GoBD).
**R5c-Rest NER-Scoping erledigt:** Im Briefkasten-Modus (`briefkastenScopes`) tragen die im Belegtext erkannten
**Fremd-PII** den externen Scope **`EXTERN`** (`ai/ner.js`/`ai/anker.js`) → gruppierende, sichtbar externe Token
(`[[EXTERN_IBAN_1]]`); Transparenz-Badge zeigt scope-präfixierte Typen lesbar (`tOpt`-i18n-Fallback). **Grenze:** EIN
`EXTERN`-Scope — keine Clusterung verschiedener Drittparteien (FP-riskant → konservativ).
**R6/P2 erledigt:** Feature-Gates ansichtsintern konsumiert (`zeigeFeature`/`zeigeAnsicht` in journal/reports/documents/
dashboard) — Reine Politik unverändert (972/972), UI/Glue statisch geprüft. SW `v95`.
**R6/P1 erledigt:** `domain/nutzungsmodus.js` (rein, node-getestet) — Nutzungskontext `firma|privat|verein` (Default
`firma`, Bestand unverändert) neben dem UI-Komplexitäts-`mode`; `zeigeAnsicht`/`sichtbareAnsichten` (NAV-Gating, in
`shell.js` konsumiert) + `zeigeFeature`/`FEATURE`; Setting `nutzungsmodus`, Schalter „Nutzungskontext", i18n de+en. +30 Tests.
**R5c (dreistufiger Briefkasten Mandant ⊃ Firma ⊃ Person für Pseudonymisierung/CRM, `ai/briefkasten.js`, Setting `briefkastenScopes`) ist abgeschlossen + gemergt → Abschnitt R bis R5 komplett.**
**R5a (Bankformate härten: CAMT .052/.054 + Saldo-Integritätsprüfung + strukturierte RmtInf) ist abgeschlossen + gemergt.**
**R5a-Rest (SWIFT-(MT940)/ISO-20022-(CAMT)-Schema-/Struktur-Validierung, `domain/bankschema.js`; KEINE zertifizierte XSD-Validierung) ist abgeschlossen + gemergt — letzter build-freier Rest-Korb.**
**R5b (NER: PII Dritter — E-Mail/IBAN/USt-IdNr/Steuernr/Telefon — über die Anker hinaus maskieren, `ai/ner.js`, Setting `nerPii`) ist abgeschlossen + gemergt.**
**R4-Rest (Zahlungs-/Teilzahlungs-Übernahme aus WorkFloh: `rechnung.zahlungen[]` → Zahlungseingang-Entwurf Bank an Forderung + (Teil-)Zahlung am Auftrag; Austauschformat v3; API/Push bewusst offen) ist abgeschlossen + gemergt.**
**R4 (Rechnungs-Übernahme aus WorkFloh: fertige Rechnung → Forderung/Buchung; Austauschformat v2; API/Push bewusst offen) ist abgeschlossen + gemergt (PR #95).**
**R3 (Verbindlichkeiten aus Foto/PDF + eigene Verbindlichkeiten-Ansicht + Zahlungsziel je Rechnung) ist abgeschlossen + gemergt.**
**R2b (Sammelzahlungen — eine Bankzahlung auf mehrere offene Rechnungen) ist abgeschlossen + gemergt.**
**R2a (Skonto-Buchung mit USt-/Vorsteuer-Korrektur §17 UStG) ist abgeschlossen + gemergt.**
**R1 (Verzugszinsen/Mahngebühren buchen) ist abgeschlossen + gemergt.**
**Abschnitt B (Bilanzierung) ist abgeschlossen:** B1 (Modus + Kontengrundlage), B2 (GuV), B3 (Bilanz) erledigt + gemergt.
**Mehrmandantenfähigkeit (Abschnitt A: M1–M3) ist abgeschlossen** — siehe `docs/MANDANTEN.md`.

**Kopf-Status (Stand nach „P8 — QR-Einzelteilen, vendored reiner JS-Encoder"):** SW **v147** · Tests **1926/1926** grün · 127 JS-Module.

**P8 — QR-Einzelteilen (lokal erzeugt, kein Netz) ✅ (Sitzung 5, 2026-06-19):** der QR-Teil von P8 („Datei-Kanal
(Masse) + QR (Einzel-Teilen, lokal erzeugt)") — der Datei-Kanal war P9. **Build-frei gelöst:** vendored, reiner
JS-QR-Encoder als eigenes ES-Modul `src/core/qr.js` (keine npm/CDN-Runtime). Algorithmus portiert aus der **MIT**-lizenzierten
„QR Code generator library" von **Project Nayuki** (Lizenz + Attribution im Dateikopf), neu als ES-Modul geschrieben:
Byte-Modus (UTF-8), Versionen 1–40, EC L/M/Q/H, automatische Maskenwahl. Kein Online-QR-Dienst → keine Datenübertragung
(genau der Sinn von „lokal erzeugt"; Regel #1 + #4). Reine Logik node-getestet (+40 → **1926/1926**) gegen **unabhängige
Spezifikations-Anker**: Kapazitätstabelle (v1 = 19/16/13/9, v5-H = 46, v7-L = 156), Rohmodul-Formel (208/359/1568),
Format-Info BCH(15,5) Ground-Truth `0x5412` (M,0) + 32-Werte-Nachrechnung, Versions-Info BCH(18,6) Ground-Truth
v7 = `0x07C94`, RS-Teiler `[3,2]`, GF(256)-Reduktion `gfMul(2,128)=29`, Ausrichtungspositionen (v7 = [6,22,38]),
Matrix-Struktur (Finder/Timing/dunkles Modul/Größe), Determinismus, `QR_ZU_LANG`-Fehler, SVG ohne Klartext-Leck.
UI: in der Schlüssel-Abgleich-Karte (Einstellungen) erzeugt „Als QR anzeigen (lokal)" einen QR aus dem **pseudonymen
Dokument** (nie der Schlüssel!) als Inline-SVG (`data:`-URI) + „QR speichern (SVG)"; zu langer Text → ehrlicher
Hinweis auf den Datei-Kanal. i18n de+en, SW `v147`. **Ehrliche Grenze:** **physischer Scan-Test braucht ein echtes
Gerät** (kein QR-Scanner/SVG-Renderer in der Build-Umgebung — Nutzer-Sichttest offen); die node-getesteten Anker
validieren alle Algorithmus-Konstanten unabhängig, die Platzierung ist strukturell geprüft. **Sprint abgeschlossen →
BESPRECHUNG mit dem Nutzer.**

**P2 — KI-Anbieterwahl je Modus, strikt EU ✅ (Sitzung 4, 2026-06-19):** je KI-Funktion (Modus) ein wählbarer
Anbieter — **strikt innerhalb der EU**, KEIN neuer Anbieter. Reine Logik `src/ai/anbieter.js` (node-getestet, +28 →
**1886/1886**): `KI_MODI` (ocr|kontierung|steuer), `KI_REGION`/`ERLAUBTE_REGIONEN` (`eu`+`lokal`; **Nicht-EU bleibt
dormant** — nie wählbar), Registry `KI_ANBIETER` (vision EU/mistral EU/On-Device-Heuristik/aus), `STANDARD_WAHL`
(verhaltensgleich: vision/mistral/mistral) + Selektoren `regionErlaubt`/`istAnbieterErlaubt`/`erlaubteAnbieter`/
`istWahlGueltig`/`normalizeAnbieterWahl` (unzulässige/Nicht-EU-Werte → Standard)/`aktiverAnbieter`/`istAus`/`istLokal`/
`istEuCloud`. Persistiert verschlüsselt in `aiConfig.anbieterWahl` (immer normalisiert). Verdrahtet am Netz-Rand:
`vision.ocr` (wirft bei OCR=aus), `mistral.categorize` + `berater.begruendeBuchung` (`nutzeMistralFuerKontierung` →
„heuristik" erzwingt On-Device, kein Versand), Steuer-Assistent (`isSteuerAssistentAktiv`, reports.js); OCR-Bereitschaft
(`isOcrAktiv`, documents.js). UI: drei Anbieter-Selects in der „Externe KI"-Karte (`ui/shell.js`) + EU-Hinweis. i18n
de+en, SW `v146`, 126 Module. **GoBD/Krypto:** kein Datenmodell-Eingriff, nur Gating der ausgehenden KI-Aufrufe.
**Ehrliche Grenze:** „kontierung" bündelt Kontierung **und** Begründung (beide Mistral-Textfunktionen mit On-Device-
Fallback); DOM/IndexedDB statisch geprüft (kein Headless-Browser); reine Logik node-getestet. **Sprint-Pointer → S5
(P8 — QR-Einzelteilen).**

**⏭ START HIER → 5-Sitzungs-Sprint (Nutzer 2026-06-19):** genau diese Punkte, **EINER pro Sitzung**, danach
**Besprechung**. **Sitzung 1 → P9 ✅** · **Sitzung 2 → P10 ✅** · **Sitzung 3 → P3+P4 ✅** · **Sitzung 4 → P2 ✅**
(KI-Anbieterwahl je Modus, strikt EU). **Sprint-Pointer steht jetzt auf Sitzung 5 → P8** (QR-Einzelteilen, vendored
reiner JS-Encoder — build-frei prüfen, sonst ehrlich als blockiert melden und rückfragen). **Danach: BESPRECHUNG mit
dem Nutzer — NICHT selbstständig weiterlaufen.** **Arbeitsauftrag:** selbstständig nach Logik + Nutzen handeln;
**größere Konflikte/Unklarheiten über `AskUserQuestion` eskalieren**, Kleines selbst entscheiden. Details + Sprint-
Pointer im **paste-fertigen COPY-Block** in `docs/NAECHSTE_SITZUNG.md`.

**P9 — Datei-Import mit exaktem Schlüssel-Abgleich ✅ (Sitzung 1, 2026-06-19):** macht den Pseudonym-Round-Trip
**dateibasiert/sitzungsübergreifend**. Reine Logik `src/ai/schluesselabgleich.js` (node-getestet, +38 → **1810/1810**):
`gleicheAb(text, schluessel)` (exakter Token↔Klartext-Abgleich, verlustfrei; Bericht `ersetzt`/`fehlend`/`ungenutzt`/
`vollstaendig` — Token OHNE Schlüssel bleiben sichtbar stehen, nichts erfunden), `serialisiereSchluessel`/`parseSchluessel`
(Schlüssel-Datei = „Anker-Tresor", JSON `blp-schluessel` v1, robust ggü. map-Liste/`{token:wert}`-Objekt),
`tokenVorkommen`/`typAusToken`/`istToken`/`schluesselAusMap`/`abgleichBericht` (Zähler ohne Klartext)/`pruefeRoundtrip`
(Selbsttest, auch mit Briefkasten-Scopes). UI `src/ui/schluesselabgleich.js` als zusammenklappbare Karte in den
Einstellungen (unter „Datenschutz bei KI"): **1.** Klartext → pseudonymes Dokument (Download) + Schlüssel-Datei
(Anker-Tresor, gerätelokal) via `ladeAnker`+`tokenize`; **2.** Antwort-Dokument + Schlüssel-Datei laden → `gleicheAb` →
re-identifizierter Text + ehrlicher Bericht (fehlende/ungenutzte Schlüssel). i18n de+en, SW `v143`, neue Module precached.
**Ehrliche Grenze:** DOM/Datei-Picker/Download **statisch geprüft** (kein Headless-Browser); reine Logik node-getestet.

**P6 — CSV/vCard-Kundenimport ✅ (#167, 2026-06-19):** reine Logik `domain/kundenimport.js` (`parseKundenCsv`/
`parseVcard`/`normalizeKunde`/`importKundenAusText`, +18 → **1772/1772**) + Import-Karte in `ui/views/customers.js`
(verschlüsselt, vorhandene Namen übersprungen) + additives Feld `telefon` in `crm-store.saveKunde`. SW `v142`.
**Davor — Transparenzbericht in der App ✅ (#166):** „Recht & Doku" verlinkt `docs/TRANSPARENZ_ZWISCHENSTAND.html`
(eine Quelle der Wahrheit, netz-zuerst → stets aktuell, offline gecacht).

---

**V-Lohn — Lohn-Buchungskern KOMPLETT (BAUPLAN Block 4 — Nutzer-Entscheidung 2026-06-18):** Finiter
Track (6 Schritte), **L1–L6 erledigt + gemergt** (#158/#159/#160/#162/#163 + Doku). **Scope bewusst eng:** BLP ist die **prüfungssichere Buchhaltungsschicht** für die Lohnabrechnung,
**nicht die Abrechnung selbst** — es berechnet KEINE Lohnsteuer/SV (kein ELStAM/DEÜV/amtl. Tabellen); die Beträge kommen
aus der Entgeltabrechnung des Lohnbüros/Beraters. **L1 ✅ (#158)** reine Logik `domain/lohnbuchung.js` (Brutto-Methode
`lohnBuchungZeilen`/`lohnBuchungEntwurf`/`validateLohnlauf`: Soll 4120 Brutto + 4130 AG-SV, Haben 1200/1740 Netto + 1741
Steuern + 1742 SV) + Seed-Konten 4110/1740/1741/1742. **L2 ✅ (#159)** Store `domain/lohn-store.js` (verschlüsselt:
`saveLohnlauf`/`listLohnlaeufe`/`getLohnlauf`/`deleteLohnlauf`/`bucheLohnlauf`) + reine `normalizeLohnlauf`/
`lohnkontoAggregat`/`lohnlaufBuchungsdatum`. **L3 ✅ (#160)** UI `ui/views/lohn.js` (NAV „Lohn", privat/verein
ausgeblendet): Lohnlauf erfassen (Mitarbeiter/Monat/Brutto/Steuern/SV + Live-Vorschau) → speichern → „Buchen (Entwurf)"
(`saveEntwurf`, Festschreiben manuell/GoBD) → Lohnkonto je Mitarbeiter. **End-to-end bedienbar.** **L4 ✅ #162** monatliche Lohnsteuer-Anmeldung als Kennzahlen-Datenpaket
(`lohnsteuerAnmeldung` + `export.buildLohnsteuerAnmeldungPaket`, NICHT amtlich, kein Direktversand). **L5 ✅ #163**
SV-/LSt-Zahlungsübersicht (`offeneLohnabgaben` Saldo 1741/1742 + `lohnabgabeZahlungEntwurf`, „Als bezahlt buchen").
**L6 ✅** Doku `docs/LOHN.md`. SW `v140`, **1754/1754** grün, DOM/IndexedDB statisch geprüft. **⏭ Nächster Schritt
(BLP):** offen — Browser-Sichttest der Lohn-Ansicht durch den Nutzer; sonst umgebungs-/menschen-blockierte Punkte oder
eine neue, abgestimmte Idee. **Parallel (Nutzer-Wunsch, eigenes Repo):** Mein-WorkFloh **Test-Modus nach
`docs/TEST_MODUS.md`** (⇄-Abschnitt).

---

**Davor — Liquiditäts-Treiber (größte anstehende Bewegungen) (#157, BAUPLAN Block 3 — Folgeschritt zur Reichweite):**
Die Liquiditäts-Karte zeigte Summen/Salden (wie viel, wie tief, bis wann), aber nicht die naheliegende Anschlussfrage
„woran liegt das?" — welche einzelne Forderung sich einzutreiben lohnt, welche Verbindlichkeit groß ansteht. Reine Logik
`domain/liquiditaet.js` (node-getestet, +14 → **1689/1689**): **`groessteFaellige({forderungen, verbindlichkeiten, heute,
horizontTage, limit})`** — die nach offenem Betrag absteigend sortierten bald fälligen Posten aus DEMSELBEN Fenster wie
`baldFaellig` (nicht überfällig), je Eintrag `{richtung:'ein'|'aus', betragCent, faelligAm, name, referenz}`, auf `limit`
(Default 3, Konstante `LIQUIDITAET_TREIBER_DEFAULT`) gekürzt, ≤0-Beträge raus, deterministische Sortierung (Betrag →
früheste Fälligkeit → Name). UI `ui/views/dashboard.js`: kleine Liste „Größte anstehende Bewegungen" in der Liquiditäts-
Karte (Wer/Referenz/Datum links, vorzeichenbehafteter Betrag rechts, Eingang +/grün, Ausgang −/rot) über das bestehende
`report-line`-Layout — gefüttert aus denselben angereicherten Posten. i18n de+en (`dashboard.liquidityDriversLabel`/
`…DriverIn`/`…DriverOut`), SW `v135` (kein neues Modul). **bucht nichts.** **Ehrliche Grenze:** reine Anzeige/Auswahl,
keine Finanzberatung; nur über bald fällige, bekannte Posten; DOM/IndexedDB statisch geprüft. **Nächster Schritt
(optional):** Browser-Sichttest durch den Nutzer; sonst umgebungs-/menschen-blockierte Block-3-Punkte oder eine neue,
abgestimmte Idee.

---

**Davor — Liquiditäts-Reichweite („Runway" — bis wann reicht das Geld?) (BAUPLAN Block 3 — Folgeschritt zu #154):**
Die Liquiditäts-Karte zeigte Tiefpunkt (tiefster Stand) und Deckungslücke (fehlender Betrag), aber nicht die intuitivste
Antwort auf die im Karten-Code selbst gestellte Frage „reicht das Geld?": **bis wann**. Der Tiefpunkt nennt den *tiefsten*
Tag, die Reichweite den *frühesten* Engpass (kann VOR dem Tiefpunkt liegen). Reine Logik `domain/liquiditaet.js`
(node-getestet, +12 → **1675/1675**): **`liquiditaetsReichweite(verlauf, {reserveCent, heute})`** — erster Tag, an dem der
laufende Saldo (`liquiditaetsVerlauf.punkte[].saldoCent`) unter die Schwelle (Mindestreserve, Default 0 → echtes Minus;
konsistent via `normalizeReserveCent`) fällt → `{bekannt, reicht, sofort, datum, tageBis, reserveCent, negativ}` (ohne
Bestand `bekannt:false` abwärtskompatibel; `sofort` = schon heute unter Schwelle; `negativ` = echtes Minus vs. nur
Reserve-Unterschreitung). UI `ui/views/dashboard.js`: Klartext-Bilanz „reicht über N Tage" bzw. „reicht bis {datum}" (rot
bei echtem Minus), nur wenn es Ausgänge gibt und der Bestand bekannt ist; der `sofort`-Fall bleibt Ampel/Deckungslücke.
i18n de+en (`dashboard.liquidityRunwayOk`/`…RunwayUntil`), SW `v134` (kein neues Modul). **bucht nichts.** **Ehrliche
Grenze:** einfache Planung nach Fälligkeitsdatum, keine Finanzberatung; nur über bald fällige, bekannte Posten (kein
Forecast wiederkehrender Kosten); DOM/IndexedDB statisch geprüft. **Nächster Schritt (optional):** Browser-Sichttest durch
den Nutzer; sonst umgebungs-/menschen-blockierte Block-3-Punkte oder eine neue, abgestimmte Idee.

**Liquiditäts-Mindestreserve (Puffer) in der Deckungslücke (vorige Sitzung, BAUPLAN Block 3 — Folgeschritt zu #153, PR #154):**
Die Deckungslücke (#153) warnte bisher erst, wenn der laufende Saldo im Fenster ECHT unter null rutscht. Viele Betriebe
wollen ihr Geld aber nicht bis auf null herunterfahren, sondern einen Sicherheitspuffer (Mindestreserve) halten. Reine Logik
`domain/liquiditaet.js` (node-getestet, +17 → **1663/1663**): `normalizeReserveCent(value)` (klemmt einen persistierten
Reservebetrag auf ganze, nicht-negative Cent; ungültig/negativ → 0) + `deckungsluecke(verlauf, {reserveCent})` mit optionaler
**Mindestreserve als Schwelle** — Default 0 → identisch zu vorher (abwärtskompatibel); die Lücke greift, sobald der Tiefpunkt
unter die Schwelle fällt (`lueckeCent` = Schwelle − Tiefpunkt), neue Felder `reserveCent` + `negativ` (Tiefpunkt < 0 = echte
Illiquidität vs. nur Reserve-Unterschreitung). Setting `liquiditaetReserveCent` (`state.js`, Default 0, gerätelokal/
verschlüsselt). UI `ui/views/dashboard.js`: Euro-Eingabefeld „Mindestreserve (Puffer)" in der Liquiditäts-Karte; der
Lücken-Hinweis warnt **rot** (`hint-error`) bei echtem Minus und **mild** (`muted small`) bei reiner Reserve-Unterschreitung
(eigene i18n-Variante mit Reserve-Betrag). SW `v133` (kein neues Modul). **bucht nichts.** **Ehrliche Grenze:** einfache
Planung nach Fälligkeitsdatum, keine Finanzberatung; die Reserve ist ein frei gewählter Puffer, keine modellierte Kennzahl;
DOM/IndexedDB statisch geprüft. **Nächster Schritt (optional):** Browser-Sichttest durch den Nutzer; sonst umgebungs-/
menschen-blockierte Block-3-Punkte oder eine neue, abgestimmte Idee.
**Liquiditäts-Deckungslücke (Unterdeckung im Fenster) (diese Sitzung, BAUPLAN Block 3 — Folgeschritt zu #152):** Der
Tiefpunkt-Hinweis (#152) zeigt den tiefsten Stand auch dann, wenn er positiv bleibt (reine Info). Wenn der laufende Saldo
aber zwischendurch ECHT ins Minus rutscht und sich bis zum Fenster-Ende wieder erholt (große Verbindlichkeit früh,
ausgleichende Forderung spät), bleibt der Engpass von der End-Saldo-Ampel (`liquiditaetsAmpel`, projiziert<0) unentdeckt —
und es fehlt der konkrete Finanzierungs-Betrag. Reine Logik `domain/liquiditaet.js` **`deckungsluecke(verlauf)`**
(node-getestet, +8 → **1646/1646**): nimmt das `liquiditaetsVerlauf`-Ergebnis und liefert `{unterdeckung, lueckeCent,
datum}` — greift nur bei `tiefpunktCent < 0` (`lueckeCent` = −`tiefpunktCent`, `datum` = `tiefpunktDatum`), sonst keine
Unterdeckung (abwärtskompatibel). UI `ui/views/dashboard.js`: warnfarbener Hinweis (CSS `.hint-error`) „Unterdeckung: Bis
zum {datum} fehlen … {betrag}" — unabhängig vom End-Saldo; **bucht nichts**. i18n de+en (`dashboard.liquidityGapHint`), SW
`v132` (kein neues Modul). **Ehrliche Grenze:** einfache Planung nach Fälligkeitsdatum, keine Finanzberatung; DOM/IndexedDB
statisch geprüft. **Nächster Schritt (optional):** Browser-Sichttest durch den Nutzer; sonst umgebungs-/menschen-blockierte
Block-3-Punkte oder eine neue, abgestimmte Idee.
**Liquiditäts-Tiefpunkt (laufender Saldo im Fenster) (diese Sitzung, BAUPLAN Block 3 — Folgeschritt zu #149):** Die
Projektion (#149) prüfte nur den Saldo am **Fenster-ENDE** — der kann positiv sein, obwohl der laufende Saldo
zwischendurch ins Minus rutscht (große Verbindlichkeit früh, ausgleichende Forderung spät). Reine Logik
`domain/liquiditaet.js` **`liquiditaetsVerlauf(opts)`** (node-getestet, +17 → **1638/1638**): bündelt bald fällige
Bewegungen je Fälligkeits-Tag, addiert sie chronologisch ab dem aktuellen Geldbestand auf → `punkte[]` (Saldo nach jedem
Tag) + `startCent`/`endeCent` + **`tiefpunktCent`/`tiefpunktDatum`** (tiefster Stand + wann; startet beim heutigen
Bestand). Ohne `geldbestandCent` → Saldo-Felder `null` (abwärtskompatibel). UI `ui/views/dashboard.js`: Tiefpunkt-Hinweis
in der Liquiditäts-Karte — nur, wenn der laufende Saldo zwischendurch UNTER den End-Saldo fällt (sonst keine neue Info);
**bucht nichts**. i18n de+en (`dashboard.liquidityLow`/`…LowHint`), SW `v131` (kein neues Modul). **Ehrliche Grenze:**
einfache Planung nach Fälligkeitsdatum (keine Forecast-Modellierung), Bündelung je Tag (kein Intraday); DOM/IndexedDB
statisch geprüft. **Nächster Schritt (optional):** Browser-Sichttest durch den Nutzer; sonst umgebungs-/menschen-
blockierte Block-3-Punkte oder eine neue, abgestimmte Idee.
**Liquiditätsvorschau: wählbares Zeitfenster (diese Sitzung, BAUPLAN Block 3 — Folgeschritt zu #149):** Die Liquiditäts-
Karte rechnete bisher fest mit 7 Tagen. Jetzt ist das Fenster **7 / 14 / 30 / 90 Tage** umschaltbar (Segment-Wahl in der
Karte, Setting `liquiditaetHorizontTage`, gerätelokal/verschlüsselt). Reine Logik `domain/liquiditaet.js` (node-getestet,
+11 → **1621/1621**): `LIQUIDITAET_HORIZONT_OPTIONEN` (= [7,14,30,90]) + `normalizeHorizont(value)` (klemmt persistierte/
ungültige Werte auf eine kuratierte Option, Default 7). UI `ui/views/dashboard.js`: `.segmented`-Umschalter über den
KPI-Kacheln → `updateSettings({liquiditaetHorizontTage})` + Dashboard-Neuzeichnung; `liquiditaetsVorschau`/`baldFaellig`
rechnen mit dem gewählten Horizont (die reine Logik nahm `horizontTage` bereits entgegen). i18n de+en
(`dashboard.liquidityHorizonLabel`/`…HorizonDays`), SW `v130` (kein neues Modul — `liquiditaet.js` bereits precached).
**bucht nichts.** **Ehrliche Grenze:** weiterhin einfache Planung nach Fälligkeitsdatum, keine Forecast-Modellierung; DOM/
IndexedDB statisch geprüft. **Nächster Schritt (optional):** Browser-Sichttest durch den Nutzer; sonst umgebungs-/menschen-
blockierte Block-3-Punkte oder eine neue, abgestimmte Idee.
**Liquiditätsvorschau um Geldbestand + projizierten Saldo erweitert (diese Sitzung, BAUPLAN Block 3 — PR #149):**
Folgeschritt zur Liquiditätsvorschau (#147): die reine Eingänge-vs-Ausgänge-Sicht beantwortete noch nicht „reicht das
Geld?". Jetzt wird der **aktuelle Geldbestand (Kasse + Bank)** als Startwert herangezogen und daraus ein **projizierter
Saldo** am Fenster-Ende gebildet (Bestand + Eingänge − Ausgänge). Reine Logik `domain/liquiditaet.js` (node-getestet,
+25 → **1610/1610**): `GELDKONTO_BEREICHE` + `istGeldkonto(konto)` (AKTIV-Konten 1000–1099 Kasse / 1200–1299 Bank;
Forderungen/Vorsteuer bleiben außen vor), `geldbestand(buchungen, konten, {stichtag})` (Saldo je Geldkonto Soll−Haben aus
den **festgeschriebenen** Buchungen, Entwürfe zählen nicht, optional bis Stichtag), `liquiditaetsVorschau(opts.geldbestandCent)`
→ `geldbestandCent`+`projiziertCent` (ohne Bestand bleiben beide `null` → abwärtskompatibel), `LIQUIDITAET_AMPEL`+
`liquiditaetsAmpel` (kritisch bei projiziert < 0, Warnung wenn der Bestand allein die Ausgänge nicht deckt, sonst ok). UI
`ui/views/dashboard.js`: die Liquiditäts-Karte zeigt zusätzlich „Kontostand (Kasse + Bank)" + „voraussichtlich in N Tagen"
(ampelgefärbt) + ehrlichen Hinweis bei knapper/negativer Projektion; gefüttert aus den bereits geladenen `konten`/`buchungen`;
**bucht nichts**. i18n de+en, SW `v129` (kein neues Modul). **Ehrliche Grenze:** einfache Planung nach Fälligkeitsdatum (keine
Forecast-Modellierung von Skonto/Teilzahlungen/Steuern); Geldkonto-Erkennung über die 4-stelligen SKR03-Nummernbereiche;
DOM/IndexedDB statisch geprüft. **Nächster Schritt (optional):** Browser-Sichttest durch den Nutzer; sonst umgebungs-/
menschen-blockierte Block-3-Punkte oder eine neue, abgestimmte Idee.
**Dashboard-KPI: Liquiditätsvorschau (bald fällig) erledigt (BAUPLAN Block 3 — PR #147):**
Vorausschauender Gegenpol zu den beiden Überfälligkeits-KPIs (#143 Verbindlichkeiten / #145 Forderungen): während jene
zeigen, was **bereits überfällig** ist, zeigt die neue Karte, was in den **nächsten 7 Tagen fällig** wird — erwartete
**Eingänge** (bald fällige Forderungen) gegen **Ausgänge** (bald fällige Verbindlichkeiten) + **Netto** (einfache
Cash-Planung auf einen Blick). Reine Logik `domain/liquiditaet.js` (node-getestet, +14 → **1585/1585**):
`baldFaellig(angereichertePosten, {heute, horizontTage})` (Posten im Fenster `[heute … heute+Horizont]`, **nicht
überfällig** → keine Doppelzählung mit den Überfälligkeits-KPIs; liest `offenCent` (Verbindlichkeiten) **und** `betragCent`
(Forderungen)) + `liquiditaetsVorschau({forderungen, verbindlichkeiten, …})` (eingehend/ausgehend/netto, Horizont
durchgereicht, Default 7). UI `ui/views/dashboard.js`: Karte „Liquiditätsvorschau (bald fällig)" am Kopf — gefüttert aus
denselben angereicherten Posten wie die Überfälligkeits-Karten (`forderungReport`/`verzugReport`); nur im Firmen-/Vereins-
Kontext sichtbar (Forderungen via Ansicht `orders`, Verbindlichkeiten via `payables`; Privat blendet beide aus) UND wenn
etwas bald fällig ist; **Netto** nur, wenn beide Seiten sichtbar; **bucht nichts**. i18n de+en, SW `v128` (neues Modul
precached). **Ehrliche Grenze:** einfache Planung nach Fälligkeitsdatum, keine Forecast-Modellierung (Skonto/Teilzahlungs-
Wahrscheinlichkeit/Zinsen bewusst nicht); DOM/IndexedDB statisch geprüft. **Nächster Schritt (optional):** Browser-
Sichttest durch den Nutzer; sonst umgebungs-/menschen-blockierte Block-3-Punkte oder eine neue, abgestimmte Idee.
**Dashboard-KPI: überfällige Forderungen (Mahnwesen) erledigt (diese Sitzung, BAUPLAN Block 3 — PR #145):**
Spiegel zur Verbindlichkeiten-KPI (#143), aber aus **Gläubigersicht** — die in `docs/OFFENE_PUNKTE.md` (A1)
dokumentierte Dashboard-Intention „Kennzahl überfällige Forderungen, Summe + Anzahl". Damit sind beide Seiten
(Forderungen ⇄ Verbindlichkeiten) symmetrisch auf einen Blick auf der Übersicht. Reine Logik
`domain/mahnwesen.js` (node-getestet, +20 → **1571/1571**): **`forderungUebersicht(angereichertePosten, opts)`**
(Spiegel zu `verzugUebersicht`: überfällige Anzahl/Summe + Σ §-288-Zins-Potenzial + kritisch ab 1. Mahnung/≥14 Tage),
**`FORDERUNG_AMPEL`/`forderungAmpel`** (Spiegel zu `verzugAmpel`) und **`forderungReport(auftraege, opts)`**
(Ein-Aufruf-Einstieg `offenePosten` → `anreicherePosten` → `forderungUebersicht`; Import `mahnwesen → zahlungsabgleich`
zyklenfrei). UI `ui/views/dashboard.js`: Karte „Überfällige Forderungen (Mahnwesen)" am Kopf — nur sichtbar, wenn das
Mahnwesen im Nutzungskontext aktiv ist (`zeigeFeature MAHNWESEN`; Privat blendet aus) UND etwas überfällig ist; Klick →
Berichte (Mahnwesen-Karte); **bucht nichts**. i18n de+en (`dashboard.overdueReceivables*`), SW `v127` (keine neuen
Module). **Ehrliche Grenze:** Hilfs-Einordnung, keine Rechtsberatung; aggregiertes Zins-Potenzial nutzt den
konservativen B2B-Aufschlag (kein per-Kunde-B2B); DOM/IndexedDB statisch geprüft. **Nächster Schritt (optional):**
Browser-Sichttest durch den Nutzer; sonst umgebungs-/menschen-blockierte Block-3-Punkte oder eine neue, abgestimmte Idee.
**Dashboard-KPI: überfällige Verbindlichkeiten (eigene Zahlungsdisziplin) erledigt (BAUPLAN Block 3 — PR #143):**
Die node-getestete Verzugs-KPI (`verzugReport`/`verzugUebersicht`, „eigene Zahlungsdisziplin") war bisher nur in der
Verbindlichkeiten-Ansicht sichtbar (#142). Jetzt auch **auf der Übersicht (Dashboard)** — überfällige eigene
Verbindlichkeiten auf einen Blick (Liquiditäts-/Verzugsrisiko); spiegelt die für die Forderungsseite dokumentierte
Dashboard-Intention. Reine Logik `domain/eingangsverzug.js` **`verzugAmpel(uebersicht)`** (+ `VERZUG_AMPEL`,
node-getestet, +8 → **1551/1551**): Ampel ok|warnung|kritisch für die KPI-Färbung (kritisch sobald eine Verbindlichkeit
≥ 14 Tage überfällig ist; defensiv geklemmt). UI `ui/views/dashboard.js`: Karte „Überfällige Verbindlichkeiten (eigene
Zahlungsdisziplin)" am Kopf der Übersicht über `verzugReport`/`verzugAmpel` — nur im Firmen-/Vereins-Kontext
(`zeigeAnsicht 'payables'`, in Privat ausgeblendet) UND wenn etwas überfällig ist (sonst kein Lärm); Klick →
Verbindlichkeiten-Ansicht; **bucht nichts**. i18n de+en, SW `v126` (keine neuen Module — alle bereits precached).
**Ehrliche Grenze:** Hilfs-Einordnung, keine Rechtsberatung; DOM/IndexedDB statisch geprüft. **Nächster Schritt
(optional):** Browser-Sichttest durch den Nutzer; sonst umgebungs-/menschen-blockierte Block-3-Punkte oder eine neue,
abgestimmte Idee.
**Verzugsrisiko-Übersicht in der Verbindlichkeiten-Ansicht erledigt (diese Sitzung, BAUPLAN Block 3 — Folgeschritt zu #140):**
Die in #140 angelegte, **node-getestete** KPI-Logik `verzugUebersicht` („eigene Zahlungsdisziplin") war bisher in keiner
UI sichtbar. Reine Logik `domain/eingangsverzug.js` **`verzugReport(rechnungen, opts)`** (node-getestet, +7 →
**1543/1543**): Ein-Aufruf-Einstieg von den gespeicherten Eingangsrechnungen zur KPI — `offeneVerbindlichkeiten`
(`payables.js`) → `anreichereVerbindlichkeiten` → `verzugUebersicht`; damit ist der Pfad Roh-Rechnung → Kennzahl
node-testbar (Import zyklenfrei). UI `ui/views/payables.js`: Karte „Verzugsrisiko (eigene Zahlungsdisziplin)" am Kopf
der Ansicht (überfällige Anzahl/Summe + § 288-Zinsrisiko + kritisch ≥ 14 Tage), nur sichtbar wenn etwas überfällig ist;
**bucht nichts**. i18n de+en, SW `v125` (keine neuen Module). **Ehrliche Grenze:** Hilfs-Einordnung, keine
Rechtsberatung; DOM/IndexedDB statisch geprüft. **Nächster Schritt (optional):** Browser-Sichttest durch den Nutzer;
sonst umgebungs-/menschen-blockierte Block-3-Punkte oder eine neue, abgestimmte Idee.
**Buchung gezahlter Verzugskosten (Zinsaufwand) erledigt (diese Sitzung, BAUPLAN Block 3 — Folgeschritt zu #140, PR #141):**
Spiegel zu `mahnwesen.mahnbuchungEntwurf` (R1) aus **Schuldnersicht** — zahlt man eine berechtigte Lieferanten-Mahnung,
entsteht Zins-/Gebühren-**AUFWAND**. Reine Logik `domain/eingangsverzug.js` (node-getestet, +20 → **1536/1536**):
`VERZUG_AUFWAND_KONTEN` (SKR03: 2100 Zinsaufwand, 4980 sonstiger betrieblicher Aufwand, 1200 Bank, 1600 Verbindlichkeit)
+ `VERZUG_GEGENKONTO` (bank|verbindlichkeit); `verzugAufwandZeilen` (Soll 2100/4980 AN Haben Bank/Verbindlichkeit, **ohne
Vorsteuer** — nicht steuerbarer Schadensersatz Abschn. 1.3 UStAE; ausgeglichen; nur Zinsen/nur Gebühren; Konto-Override);
`verzugAufwandEntwurf` (vollständiger Buchungs-Entwurf, null bei 0/0). UI `ui/views/payables.js`: in der „Mahnung
prüfen"-Karte neuer Abschnitt „Verzugskosten buchen (Zinsaufwand)" — Gegenkonto-Wahl (Bank sofort / Verbindlichkeit auf
Ziel) + Knopf, der die eingegebenen geforderten Beträge als Buchungs-**ENTWURF** übernimmt (`ensureSeedKonten` +
`saveEntwurf`); **Festschreiben manuell (GoBD)**. i18n de+en, SW `v124`. **Ehrliche Grenze:** bucht die eingegebenen
geforderten Beträge (keine Auto-Deckelung aufs Berechtigte); DOM/IndexedDB statisch geprüft. **Nächster Schritt
(optional):** Browser-Sichttest durch den Nutzer; sonst umgebungs-/menschen-blockierte Block-3-Punkte oder eine neue,
abgestimmte Idee.
**Eingangsrechnungs-Verzug (Gegenseite) erledigt (diese Sitzung, BAUPLAN Block 3):** Spiegel zum Mahnwesen aus
**Schuldnersicht**. Reine Logik `src/domain/eingangsverzug.js` (node-getestet, +33 → **1516/1516**): `verzugsstufe`
(gestaffelte Überfälligkeit 1/14/42 Tage, `kritisch`-Flag) + `verzugsstufeLabel`; `verzugsLage` (Fälligkeit + Tage,
angereicherte Felder vor Datum+Ziel, Default 30); `berechtigteVerzugskosten` (§ 288-Verzugszinsen via
`verzugszinsenCent` + 40-€-Pauschale via `mahnpauschaleCent`, wiederverwendet aus `mahnwesen.js`, `b2b` Default true);
**`pruefeErhalteneMahnung`** (geforderte vs. berechtigte Zinsen/Gebühren → `plausibel`/`ueberhoeht`/`kein_verzug`/
`ohne_angabe`, Toleranz 5 Cent); `verzugUebersicht` (überfällig-Anzahl/-Summe + Zinsrisiko). UI `ui/views/payables.js`:
Verzugsstufen-Badge je überfälligem Posten + Knopf „Mahnung prüfen" → Karte „Erhaltene Mahnung prüfen (§ 288 BGB)"
(Live-Vergleich + Bewertungs-Badge + § 286/§ 247-Disclaimer; **bucht nichts**). i18n de+en, CSS `.badge-error`, SW `v123`.
**Ehrliche Grenze:** Hilfs-Einordnung nach Tagen überfällig (keine Rechtsberatung); Buchung gezahlter Verzugskosten
(Zinsaufwand) bewusst als Folgeschritt offen. DOM/IndexedDB statisch geprüft. **Nächster Schritt (optional):** Buchung
gezahlter Verzugskosten; sonst weitere Block-3-Punkte (Server-Backup/WorkFloh — blockiert) oder Browser-Sichttest.
**Kalibrierte Vorwärtskalkulation im Angebots-Editor erledigt (diese Sitzung, BAUPLAN Block 2 — Folgeschritt zu
Schritt 10):** Die in Schritt 10 fertige reine Logik (`kalkuliereKalibriert`) ist jetzt im Angebots-Editor anwendbar.
Die reinen **Anwendungs-Primitiven** `kalibriereEingabe`/`kalkuliereKalibriert` sind in den **Kern** (`domain/kalkulation.js`)
gewandert (reine Kern-Operation: Mengen-/Geld-Treiber je Kostenart skalieren); `domain/kalibrierung.js` re-exportiert sie
→ öffentliche API stabil. Neuer reiner `domain/produktschemata.js` **`kalkuliereSchemaKalibriert`** (Schema-Eingabe →
`kalibriereEingabe` → Kern); `domain/angebote.js positionAusSchema` akzeptiert **`opts.faktoren`** und rechnet die interne
Kalkulation kalibriert + merkt `kalkulation.kalibriert`/`faktoren` (Außendokument bleibt NEUTRAL — Prime Directive, per
Whitelist geprüft). Glue `domain/nachkalkulation-store.js ladeKalibrierungFaktoren()` (konservativ gedeckelte `faktorWerte`
0,5–2,0 + Stichprobengröße). UI `ui/views/angebote.js`: Schalter **„Erfahrungswerte anwenden (Kalibrierung aus N
abgeschlossenen Aufträgen)"** (Setting `kalibrierungAnwenden`, nur sichtbar, wenn Historie vorliegt), kalibrierte
Positionen tragen ein „kalibriert"-Badge, der Live-Deckungsbeitrag spiegelt die Kalibrierung automatisch (er liest die
interne `kalkulation.ergebnis`). i18n de+en, SW `v121`. +9 Tests (**1475/1475**). **Ehrliche Grenze:** lineare Korrektur
(Faktoren skalieren Treiber, keine neue Formel); DOM/IndexedDB statisch geprüft (kein Headless-Browser) — die reine Logik
ist node-getestet. **Nächster Schritt (optional, verbleibend): echte Zeiterfassung-/Beleg-Zuordnungs-UI je Auftrag.**
**Standard-konto→Kostenart-Zuordnung erledigt (diese Sitzung, BAUPLAN Block 2 — Folgeschritt Nachkalkulation):** Die in
der Nachkalkulation-UI als ehrliche Grenze genannte pauschale „alles = Material"-Vorbelegung verfeinert. Reine Logik
`src/domain/nachkalkulation.js` (node-getestet, +22 → **1466/1466**): `kostenartFuerKonto(nummer)` ordnet eine Aufwands-
Kontonummer nach **SKR03-Kontenklasse** einer Kostenart zu (3100–3199 Fremdleistungen → **ZUKAUF**, 3000–3999
Wareneingang/Roh-Hilfs-Betriebsstoffe → **MATERIAL**, 4100–4199 Personalaufwand → **ARBEIT**; alles übrige → null →
bisheriger Default MATERIAL); `standardKontoBlock(konten)` baut daraus die `kontoBlock`-Map (nur AUFWAND-Konten mit
sicherer Zuordnung). `domain/nachkalkulation-store.js ladeNachkalkulationKontext` erzeugt die Map automatisch aus dem
Kontenplan und reicht sie in `kostentraegerAnalyse` durch → Wareneingang/Fremdleistung/Lohn werden ohne manuelle
Pflege korrekt klassifiziert; `opts.kontoBlock` (manuell) **gewinnt** weiterhin. SW `v120`. **Ehrliche Grenze:**
Heuristik nach Kontenklasse, KEINE exakte Einzelkosten-Zuordnung; Class-4-Gemeinkosten bleiben unklassifiziert
(→ Default Material, falls einem Kostenträger zugeordnet); MASCHINE kommt nur über die Zeiteinträge. Glue/IndexedDB
statisch geprüft. **Nächster Schritt (optional, verbleibend): Zeiterfassung-/Beleg-Zuordnungs-UI je Auftrag +
kalibrierte Vorwärtskalkulation im Angebots-Editor.**
**Adaptiver Baukasten — reine Sortier-/Zähl-Logik erledigt (diese Sitzung, BAUPLAN Block 2/Schritt 11a):** Die
build-freie, node-testbare Logik UNTER der späteren Angebots-UI (Katalog §3). Reine Logik `src/domain/baukasten.js`
(node-getestet, +33 → **1427/1427**): **(1) Nutzungszähler je Leistungsart** — Profil `{ schemaId: {anzahl, zuletzt} }`,
`leeresNutzungsprofil`/`normalizeNutzung` (säubert persistierte Profile)/`nutzungVon`/`anzahlVon`/`istGenutzt`/
`zaehleNutzung` (immutabel, Zeitstempel injizierbar, `um:` für Mehrfach). **(2) Adaptive Palette** — `baukastenPalette`
reichert je Schema `{anzahl, zuletzt, genutzt}` an und sortiert **häufig → zuletzt → Katalog-Reihenfolge** (stabil;
ungenutzte behalten ihre Reihenfolge); `sortiereSchemata` + `haeufigsteSchemata(…, n)` (Schnellzugriff, nur genutzte).
**(3) Umsortieren (Drag-and-drop)** — `verschiebePosition` (immutabel, klemmt das Ziel, behält Element-Referenz → interne
`kalkulation` unberührt) + `verschiebeNachOben`/`verschiebeNachUnten`. SW `v115`. **Rein, kein UI** (Schritt 11b sitzt
darüber, braucht Angebots-Ansicht + verschlüsselte Store-Glue). Prime Directive: kennt nur IDs/Zähler/Reihenfolge, keine
Marge. **Nächster Schritt: Block 2/Schritt 11b — die UI über `domain/baukasten.js`.**
**Kalibrierung + Statistik/Vergleich erledigt (vorige Sitzung, BAUPLAN Block 2/Schritt 10):** Kern-USP „selbstlernende
Kalkulation" (Katalog §5.1/§5.3) — die Korrekturfaktoren aus der eigenen Historie + die Trefferquote. Reine Logik
`src/domain/kalibrierung.js` (node-getestet, +39 → **1394/1394**): **(1) Korrekturfaktoren je Kostenart** aus den Soll/Ist-
Vergleichen vieler Aufträge — `korrekturFaktoren(vergleiche)` (Form `nachkalkulation().perBlock`) liefert je Kostenart
`faktor` (ΣIST/ΣSOLL, geldgewichtet), `medianFaktor` (robust, Median der Einzel-Job-Faktoren), `abweichungProzent` und
`anzahl`; `faktorWerte` verdichtet konservativ zu Multiplikatoren (`minAnzahl`/`min`/`max`-Schranken, null→1 neutral,
Quelle gewichtet|median). **Rückfluss in den Kern:** `kalibriereEingabe`/`kalkuliereKalibriert` skalieren je Kostenart
den Mengen-/Geld-Treiber (analog `produktschemata.js` „füttert nur den Kern" — keine neue Formel). **(2) Angebots-
Trefferquote je Preisniveau:** `angebotErgebnis` (gewonnen/verloren/offen aus Status; `archiviert` mehrdeutig→offen, per
opts überschreibbar), `angebotMargeProzent` (DB/Netto aus `interneAuswertung`), `preisniveau` (niedrig/mittel/hoch,
Grenzen konfigurierbar), `trefferquote`/`trefferquoteJePreisniveau`. **(3)** `kalibrierungsDigest` = **PII-FREIE**
Aggregat-Zusammenfassung (nur Kostenart-Faktoren + Margen-Kübel) als möglicher Payload-Kandidat für eine **spätere, STRIKT
opt-in + BYOK** pseudonyme KI-Analyse (Mistral EU, CLAUDE.md §8) — diese Schicht SENDET NICHTS. SW `v114`. **Rein, kein
UI/Store** (eigener Folgeschritt). Prime Directive: Faktoren/Margen/Quoten bleiben intern. **Nächster Schritt: Block 2/
Schritt 11 — Adaptiver Baukasten-UX.**
**Auftrags-Kostenträger + Nachkalkulation erledigt (diese Sitzung, BAUPLAN Block 2/Schritt 9):** Kern-USP „selbstlernende
Kalkulation" (Katalog §5.1/§6) — der Soll/Ist-Vergleich je fertigem Auftrag. Reine Logik `src/domain/nachkalkulation.js`
(node-getestet, +29 → **1355/1355**): ein **Kostenträger** = Auftrag/Projekt über seine `kostenstelle`. **IST** aus den
vorhandenen Bausteinen — `istkostenAusBuchungen` (Aufwands-Zeilen FESTGESCHRIEBENER Buchungen je `kostenstelle`,
Aggregationsweg wie `costcenters.js`; `belegRef`/`buchungId` je Buchung mitgeführt; konto→Kostenart über `opts.kontoBlock`,
Default Material) + `istZeitkosten` (Zeiteinträge `{dauerMin}` aus dem `employees.js`-Modell × interner Stundenkostensatz,
Arbeit/Maschine getrennt) + `istkosten` (beides zusammengeführt). **SOLL** aus der Vorkalkulation `sollkostenAusAngebot`
(interne `kalkulation` je Position × Menge nach Kostenart; Σ Blöcke = Selbstkosten, Netto/DB wie `interneAuswertung`).
**Vergleich** `nachkalkulation(soll, ist, {nettoCent?})` → je Kostenart + gesamt Abweichung (IST − SOLL) + Prozent,
Deckungsbeitrag SOLL gegen IST (Erlös − Ist-Kosten); `kostentraegerAnalyse` als Komfort-Einstieg. SW `v113`. **Rein, kein
UI/Store** (eigener Folgeschritt; Buchungen/Konten-Index/Zeiteinträge werden hereingereicht). Prime Directive: Nachkalkulation
rein intern. **Nächster Schritt: Block 2/Schritt 10 — Kalibrierung + Statistik/Vergleich.**
**Setting `rechnungsstelle` erledigt (diese Sitzung, BAUPLAN Block 2/Schritt 4 — Block-2-Enabler):** Nummernkreis-Hoheit
(§14) als Setting `rechnungsstelle` (`blp|extern`, Default `blp`, Katalog §7a). Reine Logik `src/domain/rechnungsstelle.js`
(node-getestet, +23): `RECHNUNGSSTELLE`/`normalizeRechnungsstelle`/`rechnungsstelleVon`/`istBlp|ExternRechnungsstelle`/
`vergibtBlpNummern`, **vorläufige interne Nummer** `vorlaeufigeRechnungsnummer`/`istVorlaeufigeNummer` (`ENT-JJJJ-NNNN`,
KEINE §14-Nummer), **Wechsel-Hinweis** `rechnungsstelleWechselHinweis` (blp→extern mit bereits vergebenen §14-Nummern →
Warnung/Bestätigung, GoBD-Lückenlosigkeit). Setting in `state.js`; Onboarding-Schritt (`ui/lock.js`, nach §19) +
Einstellungs-Umschalter mit Bestätigung (`ui/shell.js` via `crm-store.vergebeneRechnungsnummern`). i18n de/en, SW `v108`.
**Konsumiert** (echte vs. vorläufige Nummernvergabe, Dokument-Beschriftung, Export) wird das erst in Block 2/Schritt 7+8.
UI/IndexedDB statisch geprüft (kein Headless-Browser). **Nächster Schritt: Block 2/Schritt 5 — Kalkulations-Kern (rein).**
**Datensicherungs-UX + backupStrategie erledigt (vorige Sitzung, BAUPLAN Block 1/Schritt 3 — Block 1 abgeschlossen):**
Datendurabilität ist Pflicht #1. Prominente „Datensicherung"-Karte (Dashboard + Durabilitäts-Banner + Einstellungen)
mit **Drag-and-drop-Restore**; **gemerkter Zielordner** (File System Access, gerätelokal in eigener unverschlüsselter
kv-DB `core/backupOrdner.js`; Tablet/ohne API/ohne Ordner → **Download-Fallback**, nie blockieren); neues Setting
**`backupStrategie`** (`download`|`ordner`, Default `download`) im **Onboarding** wählbar + in den Einstellungen
änderbar. Reine Logik node-getestet: `domain/backupStrategie.js` (`backupZiel`/`normalizeBackupStrategie`/
`backupDateiname`/`istBackupDatei`), +17 Tests (**1158/1158**). Gemeinsame Aktionen in `ui/datensicherung.js`;
`core/backup.js exportBackupSmart`; i18n de/en, CSS, SW `v107` + neue Module precachen. **Grenze:** DOM/IndexedDB/
File-System-Access statisch geprüft (kein Headless-Browser); File System Access nur Desktop-Chromium → sonst Download.
**Bewusst offen (`docs/DATENSICHERUNG.md` #4):** Server-Ziel + konfigurierbare Erinnerungs-Kadenz (Banner erinnert
weiterhin wöchentlich). **Nächster Schritt: BAUPLAN Block 2/Schritt 4 — Setting `rechnungsstelle`** (`docs/KALKULATION_KATALOG.md`).
**Test-Modus UI erledigt (diese Sitzung, BAUPLAN Block 1/Schritt 2c):** Die UI über der Store-Glue + dem Kern
(Spezifikation `docs/TEST_MODUS.md`). Sperrbildschirm (`ui/lock.js`): „🧪 Tests"-Einstieg + Verwaltung (öffnen/leeren/
löschen je Test, „Neuer Test", „Alle Tests löschen"); **verschlanktes Test-Onboarding** (nur Test-Passwort, kein
Shamir-/Backup-Gate — ein Test ist kein Backup); ein aktiver Test wird beim Start direkt wieder geöffnet, mit Rückweg
zur echten Welt. App-Shell (`ui/shell.js`): dauerhafter **TEST-MODUS-Banner** solange ein Test aktiv ist; Sperren/
Wechseln aus einem Test über den **behalten/verwerfen-Dialog**; Test-Modus-Abschnitt in den Einstellungen. Reine
Helfer node-getestet: `aktiverSandbox`/`naechsterTestName` (+9 Tests, **1141/1141**). Korrektur: `core/mandantenStore.js`
`initMandanten` richtet die aktive DB über `aktiveDbName()` (Sandbox-Flag beachtet) aus → ein „behaltener" Test landet
beim Start wieder in SEINER Sandbox-DB. i18n de/en, CSS (Banner/Modal/Tests-Liste). SW `v106`. **Grenze:** DOM/
IndexedDB statisch geprüft (kein Headless-Browser); **optionale Demo-Vorbefüllung** (`domain/demodaten.js`) bewusst als
sauber abgegrenzter Folgeschritt offen (UI ist ohne sie vollständig nutzbar — man startet mit leerem Test).
**Test-Modus Store-Glue erledigt (vorige Sitzung, BAUPLAN Block 1/Schritt 2b):** Neues dünnes IndexedDB-/Verdrahtungs-
modul `core/sandboxStore.js` über dem Sandbox-Kern + der Registry-Persistenz: `erstelleSandboxTresor`/`wechsleZuSandbox`/
`leereSandboxTresor`/`loescheSandboxTresor`/`loescheAlleSandboxes` (DEK verwerfen, DB-Handle schließen, aktive Tresor-DB
ausrichten, Registry persistieren) + `raeumeVerwaisteSandboxesAuf` (Boot-Aufräumen verwaister Test-DBs via
`indexedDB.databases()`, in `main.js` nach `initMandanten` verdrahtet, best-effort, nie eine echte/aktive DB) +
`deleteDatabase`/`vorhandeneDbNamen`. Reine Helfer in `domain/mandanten.js` ergänzt + node-getestet: `sandboxDbNamen`
(DB-Namen je Test) und `aktiveDbName` (aktive DB, Sandbox-Flag beachtet, Legacy-Fallback). `core/mandantenStore.js`
`wechsleAktivenMandant` nutzt jetzt `dbNameVon` (Sandbox-Flag) statt `dbNameFuer(id)`. +9 Tests (**1132/1132**), SW `v105`.
**Grenze:** IndexedDB/Glue/`main.js`-Verdrahtung statisch geprüft (kein Headless-Browser); reine Auswahl-/Lebenszyklus-
Logik node-getestet. **Nächster Schritt: BAUPLAN Block 1/Schritt 2c — Test-Modus UI** („🧪 Tests"-Bereich am
Sperrbildschirm/in den Einstellungen, dauerhafter TEST-MODUS-Banner, behalten/verwerfen-Dialog, optional Demo-
Vorbefüllung `domain/demodaten.js`).
**Test-Modus Sandbox-Kern erledigt (vorige Sitzung, BAUPLAN Block 1/Schritt 2a):** Reine Lebenszyklus-Schicht des
wegwerfbaren Test-Tresors in `domain/mandanten.js` (kein IndexedDB): `SANDBOX_INFIX`/`dbNameFuer({sandbox})` →
DB-Infix `blpr_sandbox_<id>_bookledgerpro` (nie auf die Bestands-DB abgebildet → echte Daten unberührt),
`dbNameVon`/`istSandboxDbName`, `erstelleSandbox`/`istSandbox`, `echteMandanten`/`sandboxMandanten`,
Sandbox-Ausblendung am Sperrbildschirm + `sandboxAuswahlListe`, `entferneAlleSandboxes`, `verwaisteSandboxDbs`.
+28 Tests, SW `v104`. **Grenze:** nur reine Logik; Store-Glue (`core/sandboxStore.js`, PR #120) erledigt, UI (2c) folgt.
**Backup→Restore-Roundtrip-Selbsttest erledigt (diese Sitzung, BAUPLAN Block 1/Schritt 1):** Datendurabilität ist
Pflicht #1 — die Rettung ist jetzt **bewiesen**. `core/backup.js` (rein, kein IndexedDB): `buildBackupFromSnapshot`
(Backup-Bau ohne `dumpAll`; `buildBackup` delegiert), `importProbe` (spiegelt `importSnapshot('replace')`+`dumpAll`
als In-Memory-Probespeicher, id-basiert), `snapshotBytes`/`backupRoundtripSelbsttest` (**byte-genauer** Vergleich
Original↔wiederhergestellt). In den „Selbsttest" (V10, `domain/selbsttest.js`) gehängt (+2 Prüfungen: Roundtrip
byte-genau + Restore lehnt falsches Passwort ab). +15 Node-Tests (verschlüsselte Hülle ohne Klartext,
Manipulationserkennung, id-Dedup, leerer Tresor). SW `v103`. **Grenze:** echter `dumpAll`/IndexedDB-Pfad nur
statisch geprüft. **Nächster Schritt: BAUPLAN Block 1/Schritt 2 — Test-Modus (Sandbox-Tresor), `docs/TEST_MODUS.md`.**
**Zahlungsziel je Auftrag durabel + im Austauschformat (v4) erledigt (diese Sitzung, „nach Empfehlung"):**
Zwei eng gekoppelte Teile in EINEM PR. **(1) Bugfix:** `crm-store.saveAuftrag` ließ das A1-Rest-Feld
`zahlungszielTage` aus seiner Whitelist **fallen** → Mahnwesen-Fälligkeit und gedruckte „zahlbar bis"-Zeile fielen
nach dem Speichern **immer** auf den globalen Default zurück (A1-Rest + „zahlbar bis" faktisch wirkungslos);
jetzt persistiert. **(2) Übertragung (v4):** `connect.buildAustauschPaket` trägt `rechnung.zahlungszielTage`
reziprok mit (`AUSTAUSCH_VERSION` 3→4, abwärtskompatibel); `importworkfloh.normalizeRechnung` übernimmt es
konservativ (Integer ≥ 0, sonst verworfen + Warnung); `crm-store.importWorkFloh` setzt es auf den importierten
Auftrag → die Gegenstelle erbt dieselbe Fälligkeit. +8 Tests, SW `v101`. Docs CONNECT/WORKFLOH_IMPORT auf v4.
**Grenze:** `saveAuftrag`-Persistenz (IndexedDB) statisch geprüft → **Browser-Sichttest empfohlen** (Auftrag mit
Ziel anlegen→speichern→Mahnwesen/„zahlbar bis" prüfen; Import mit `zahlungszielTage` → geerbte Fälligkeit). Kein
Edit bestehender Aufträge; Eingangsrechnungs-Verzug der Gegenseite weiter offen.
**Build-freier Rest-Korb damit weiterhin im Wesentlichen leer → nächste Sitzung wieder mit dem Nutzer abstimmen.**
**Abschnitt A komplett (M1/M2a/M2b/M3); Abschnitt B komplett (B1/B2/B3); R1–R5 ✅ inkl. R5a-Rest; R6/P1 ✅ (Privat-/Bürger-Modus); R6/P2 ✅ (Feature-Gates ansichtsintern).** Reihenfolge im Plan:
~~M1~~ → ~~M2a~~ → ~~M2b~~ → ~~M3~~ (Mehrmandanten) · ~~B1~~ → ~~B2~~ → ~~B3~~ (Bilanzierung) · ~~R1~~ → ~~R2a~~ → ~~R2b~~ → ~~R3~~ → ~~R4~~ → ~~R4-Rest~~ → ~~R5a~~ → ~~R5a-Rest~~ → ~~R5b~~ → ~~R5c~~ → ~~R5c-Rest (NER-Scoping)~~ → ~~R6/P1~~ → ~~R6/P2~~ → R6/Rest (Lighthouse/OCR/ZUGFeRD/Sage 5b–d, blockiert) bzw. Browser-Sichttest. **Build-freier Rest-Korb leer.**
**R5c erledigt:** `ai/briefkasten.js` (rein, node-getestet) — `baueBriefkasten({mandant,firma,kunden,mitarbeiter})`
ordnet die exakten Stammdaten-Anker in **Mandant ⊃ Firma ⊃ Person** ein (eigene Firma = `FIRMA_1`/eigen,
Mitarbeiter = deren Personen; Firmenkunden = weitere `FIRMA_n` mit ihren E-Mail/USt-IdNr/Adresse-Ankern;
Privatkunden = Personen am Mandanten); `briefkastenAnker` plättet das in eine **scope-präfixierte** `{wert,typ}`-Liste,
sodass `pseudonym.tokenize` gruppierende Token erzeugt (`[[FIRMA_2_IBAN_1]]`, `[[FIRMA_1_PERSON_1]]`) — die KI sieht,
wer zu wem gehört, bei gleichem Schutz + verlustfreier Re-Identifizierung. `briefkastenBericht` (Zähler ohne Klartext),
`tokenizeBriefkasten`. Glue: `ai/anker.js ladeAnker` routet bei Setting **`briefkastenScopes`** (Default aus) über den
Briefkasten + liest den aktiven Mandanten aus der Registry; UI-Schalter im Pseudonym-Modus (`shell.js`), i18n de+en. +26 Tests.
**R2b erledigt:** `domain/zahlungsabgleich.js` — `findeSammelzuordnung` (tiefenbeschränkte Subset-Summe: Kombinationen
gleichgerichteter offener Posten, deren Summe der Zahlung ± Toleranz entspricht, ≥2 Teile, Score nach Referenz/Name/
Datumsnähe), `verteileSammelzahlung` (Zahlbetrag der Reihe nach verteilen, Restbildung/Überzahlung sauber),
`sammelBuchungZeilen` (eine Zeile je Rechnung, Bank an Forderung/Verbindlichkeit, ausgeglichen). UI: Knopf
**„◫ Sammelzahlung (mehrere Rechnungen)"** im Bankimport (`documents.js`) → Auswahl-Panel mit Checkboxen
(Vorschlag vorausgewählt, laufende Summe/Status) → `saveEntwurf` (manuell, GoBD). +22 Tests.
**R1 erledigt:** `domain/mahnwesen.js` bucht Verzugszinsen/Mahngebühren als **Forderung 1400 an Zinserträge 2650 /
sonstige betr. Erträge 2700 — ohne USt** (nicht steuerbarer Schadensersatz §288 BGB / Abschn. 1.3 UStAE):
`mahnbuchungZeilen`/`mahnbuchungEntwurf` (rein, node-getestet) + Knopf **„Als Buchungsentwurf übernehmen"** im
Mahnschreiben (`reports.js` → `saveEntwurf`, **manuell/kein Auto-Festschreiben**, GoBD). **EHRLICH:** USt-Freiheit
gilt für echten Schadensersatz; vertraglich vereinbarte Bearbeitungsgebühren ggf. anders → im Zweifel Berater.

**✅ Bereits fertig & gemergt (NICHT wiederholen):** Profi-Readiness **V1–V10** (Kontenrahmen, §13b,
AfA/Anlagen, Kassenbuch, USt-VA komplett, Berichte/SuSa, GoBD/GDPdU, DATEV-EXTF, Kleinfälle,
Selbstdiagnose) · A1–A3 (Mahnwesen/Verbindlichkeiten/Zahlungsabgleich) · Entscheidungen 2026-06-17
(ELSTER-Link, AVV-Links, §19-Onboarding, abw. Wirtschaftsjahr, Übergabe-Datenblatt, GoBD-Aufbewahrung,
ZUGFeRD-Empfang+KoSIT-Precheck, A4 offene Anbindung Stufe 1) · **M1 + M2a + M2b Mehrmandanten (Fundament + Core + Sperrbildschirm-UI).**
**PRs #64–#84 + M1/M2a/M2b, Tests 699/699, SW `v82`.**
→ **Nicht** Erledigtes neu bauen, **kein** Redesign. „Vx/Mx/Bx" = Schritt aus dem Plan, keine Programm-Version.

### V2 — was genau zu bauen ist (§13b/Reverse-Charge + EU/Ausland)
Ziel: Die Firma bezieht selbst Leistungen mit **Steuerschuldumkehr** — z. B. **Google Cloud
Vision / Mistral** (EU bzw. Ausland), Software-Abos, Drittland-Dienste. Heute kann die App das
nicht korrekt buchen. Das ist ein **MUSS** für eine echte Firma.

1. **Reverse-Charge §13b (Hauptfall, zuerst):** Eine Eingangsleistung ohne USt-Ausweis.
   Buchung erzeugt **gleichzeitig**: Aufwand (Soll) · **abziehbare Vorsteuer §13b** (Soll, Konto
   **1577**) · **Umsatzsteuer §13b geschuldet** (Haben, Konto **1787**) · Gegenkonto Bank/
   Verbindlichkeit (Haben) über den **Netto**-Betrag. Netto an Lieferant; USt und VSt heben sich
   i. d. R. auf (voller Vorsteuerabzug). Konten 1577/1787 ggf. via `addKonto` ergänzen bzw. in
   `accounts.js` seedfähig machen (mit `rolle`-Markern für die USt-VA).
2. **Innergem. Erwerb / Lieferung + Ausfuhr (danach):** ig Erwerb (Steuer + Vorsteuer), steuerfreie
   ig Lieferung, steuerfreie Ausfuhr (Drittland).
3. **USt-VA-Kennzahlen erweitern** (`export.js buildUstVa`, heute nur 81/86/66/83):
   - §13b Leistungsempfänger: **Kz 46** (Bemessungsgrundlage) / **Kz 47** (Steuer);
     abziehbare Vorsteuer §13b → **Kz 67**.
   - ig Erwerb: **Kz 89** (BMG 19 %) / **Kz 93** (Steuer); Vorsteuer ig Erwerb → **Kz 61**.
   - steuerfreie ig Lieferung **Kz 41**, steuerfreie Ausfuhr **Kz 43/Kz 21** (Formular prüfen).
   - **EHRLICH/PFLICHT:** exakte Kennzahl-Zuordnung am **amtlichen ELSTER-USt-VA-Formular** bzw.
     mit Berater verifizieren; im Zweifel konservativ + In-App-Hinweis „im Zweifel Berater".
4. **UI:** im Beleg-/E-Rechnung-/Buchungs-Fluss eine Option „§13b/Reverse-Charge" bzw. Umsatzart
   (Inland / §13b / ig Erwerb / ig Lieferung / Ausfuhr); Buchungsvorschlag entsprechend.

### Arbeitsvertrag (verbindlich — so wie die letzten 8 PRs)
- **Reine Logik ZUERST node-getestet** (`tests/run.mjs`): Buchungszeilen-Bau + VA-Kennzahlen.
  Dann erst UI (UI ist nicht headless-E2E-testbar → klar als „statisch geprüft" kennzeichnen).
- **`node tests/run.mjs` muss grün bleiben** (aktuell 444). **SW-Cache** `CACHE_VERSION` in `sw.js`
  erhöhen (→ `v64`); neue Module ins Precache. **DB-Suffix `bookledgerpro` nie ändern.**
- **1 PR für V2.** Branch z. B. `claude/v2-13b-reverse-charge-<kürzel>`. Draft-PR anlegen, CI
  abwarten, **bei grün mergen** (Freibrief), danach lokal `git reset --hard origin/main`.
- **Docs pflegen:** `OFFENE_PUNKTE.md` Abschnitt V → V2 abhaken; `PULS.md` (dieser Brief: oben
  „Aktuell: V3" setzen) + Kopf-Status; obersten `SESSIONS.md`-Eintrag schreiben (Was getan/Stand/
  Offen). PR-Beschreibung mit **ehrlicher Verifikation** (auch was NICHT geprüft wurde).
- **Steuer-Disziplin:** nichts automatisch falsch buchen; §13b/EU ist heikel → konservativ,
  Hinweise statt stiller Annahmen.

### Schnellstart-Befehle
```
node tests/run.mjs                 # erwartet 444/444 grün (vor deinen Änderungen)
git rev-parse --short HEAD         # sollte main = 607d2f2 (oder neuer) sein
```
Relevante Dateien für V2: `src/domain/accounts.js` (Konten 1577/1787 + rolle),
`src/domain/journal.js` (Buchungszeilen-Bau), `src/domain/export.js` (`buildUstVa`),
`src/domain/taxes.js` (USt-Berechnung), `src/ui/views/documents.js` + `journal.js` (UI),
`src/ai/mistral.js`/`rechtsregeln.js` (Kontierungs-Hinweise). Tests: `tests/run.mjs`.

---

**Letzte Aktualisierung:** 2026-07-05 · **Branch:** `claude/sublimation-digitaldruck-rename-00nctv`
· **Tests:** `node tests/run.mjs` → **2118/2118 grün** · **SW-Cache:** `v190`
· **Neu:** Übergabe aus Tomy-WorkFloh (`docs/UEBERNAHME_TOMY.md`, Formular-Vorbefüllung Angebote)
· **Tests:** `node tests/run.mjs` → **1483/1483 grün**
· **SW-Cache:** `v122` · **115 JS-Module** · **12 Bild- + 5 Icon-Assets** · **Fahrplan V1–V10 ✅ · A (M1–M3) ✅ · B (B1–B3) ✅ · BAUPLAN Block 1 KOMPLETT (Schritt 1 + 2a/2b/2c + 2d Demo-Vorbefüllung + 3) · Block 2/Schritt 4 (`rechnungsstelle`) ✅ · Schritt 5 (Kalkulations-Kern) ✅ · Schritt 6 (Produkt-Schemata) ✅ · Schritt 7 (Angebote-Kern) ✅ · Schritt 8 (Angebot → Rechnung-Übernahme, rein) ✅ · Schritt 8-UI „Rechnung aus Angebot" ✅ · Schritt 9 (Auftrags-Kostenträger + Nachkalkulation) ✅ · Schritt 10 (Kalibrierung + Statistik/Vergleich) ✅ · Schritt 11a (Adaptiver Baukasten — reine Logik) ✅ · Schritt 11b (Adaptiver Baukasten — UI) ✅ · Nachkalkulation/Kalibrierung-UI ✅ · Standard-konto→Kostenart-Zuordnung ✅ · Kalibrierte Vorwärtskalkulation im Angebots-Editor ✅ · Zeit-Zuordnungs-UI je Kostenträger ✅ → Block 2 inkl. aller UIs/Folgeschritte komplett**
· **Mehr-Sitzungs-Plan:** `docs/BAUPLAN.md` (nächste optional, verbleibend = echte Zeiterfassung-/Beleg-Zuordnungs-UI je Auftrag).
· **B1 ✅:** Bilanzierung-Modus (`gewinnermittlung` euer|bilanz, Default euer) + Konten-Klassifikation
  (`domain/bilanzierung.js`) + Bilanz-Grundkonten 0800/0840/0860/0970 im Seed + Modus-Schalter (PR #87).
· **B2 ✅:** GuV (`domain/bilanz.js gewinnUndVerlust`) — Erträge/Aufwendungen je Erfolgskonto, Jahresüberschuss;
  GuV-Karte in „Auswertung" (nur Bilanz-Modus) + `buildGuvCsv` (PR #89).
· **B3 ✅:** Bilanz (`domain/bilanz.js bilanz`) — Aktiva/Passiva aus Bestandskonten zum Stichtag, Ergebnis ins
  Eigenkapital, **Aktiva = Passiva (inkl. Ergebnis)** geprüft, Eröffnungssalden (Saldenvortrag 9000 ODER Parameter);
  Bilanz-Karte in „Auswertung" + `buildBilanzCsv`; +21 Tests (760/760), SW `v86`.
· **Entscheidungen 17.06.:** ELSTER-Link ✅ · AVV-Links ✅ · §19-Onboarding ✅ · Wirtschaftsjahr ✅ ·
  Übergabe-Datenblatt ✅ · Beleg-Verknüpfung/GoBD-Aufbewahrung ✅ · ZUGFeRD-Empfang+KoSIT ✅ ·
  A4 offene Anbindung (Import/Export + Partner-Link) ✅; **nächste (groß):** Mehrmandanten → Bilanzierung.
· **V2 ✅:** §13b/Reverse-Charge + EU/Ausland (Kz 41/43/46/47/61/67/89/93, Umsatzart im Journal).
· **V3 ✅:** Anlagevermögen + AfA (GWG/Sammelposten/linear pro rata), Ansicht „Anlagen",
  Anlagenverzeichnis + AfA-Buchung-Entwurf + AVEÜR-CSV (`domain/anlagen.js`, `anlagen-store.js`).
· **V4 ✅:** GoBD-Kassenbuch + Anfangsbestände (laufender Bestand, „nie negativ"-Prüfung,
  Anfangsbestand-Buchung an 9000, CSV) — `domain/kassenbuch.js`, `anfangsbestand-store.js`,
  Ansicht „Kassenbuch".
· **V5 ✅:** USt-VA komplett — Voranmeldungszeitraum (Monat/Quartal/Jahr, ELSTER-Codes),
  Sondervorauszahlung (1/11), ELSTER-Datenpaket-Export; `domain/umsatzsteuer.js`, Karte
  „USt-VA je Zeitraum", Setting `vaZeitraum`.
· **V6 ✅:** Berichte — SuSa, Kontenblatt (laufender Saldo), Anlage-EÜR-Gruppierung;
  `domain/berichte.js`, Ansicht „Berichte", je CSV-Export.
· **V7 ✅:** GoBD-Betriebsprüfer-Export (GDPdU „Z3") — `core/zip.js` (zero-dep ZIP+CRC32),
  `domain/gdpdu.js` (index.xml-Beschreibungsstandard + CSV-Tabellen), ZIP-Paket-Button in „Berichte".
· **V9 ✅:** Kleinfälle — Bewirtung 70/30 (rechnend), Geschenke-/Kleinbetragsgrenze, Periodensperre
  (`store.festschreiben` + Einstellung), Kleinunternehmer-Warnung. **+ Simulations-Testharness**
  (`domain/demodaten.js`, `docs/TESTDATEN.md`, Berichte „Demo-Export" → echte Dateien, dok. Sollwerte).
· **V8 ✅:** DATEV-EXTF berater-fest vorbereitet — Header (Berater/Mandant/SKL/WJ), BU-Schlüssel
  9/8/3/2, §13b zeilenweiser Split ohne BU; Einstellungen-Sektion; `docs/DATEV_IMPORT.md`.
· **V10 ✅:** In-App-Selbstdiagnose (`domain/selbsttest.js`, Ansicht „Selbsttest") + manuelle
  Abnahme-Checkliste (`docs/ABNAHME_CHECKLISTE.md`).
· **Profi-Readiness (V-Fahrplan):** V1 ✅ Kontenrahmen 57 Konten + Konten anlegen/bearbeiten/löschen.
· **Mahnwesen A1 erweitert:** persistente Mahnstufe (`mahnungen[]`, `vorschlagNaechsteStufe`) +
  manuelle/editierbare Zins-/Gebühren-Erfassung im Mahnschreiben (keine Auto-Steuerbuchung).
· **Zahlungsabgleich** (Forderungen + Verbindlichkeiten, Matching, Ausgleichsbuchung,
  Teilzahlung/Skonto/Toleranz via `findeKandidaten`, **NEU Forderungs-Teilzahlung/OP-Rest**) ✓ ·
  **Bankimport** MT940+CAMT.053 ✓.
· **Nächste große Option (A4, spätere Sitzung):** **WorkFloh-/App-Anbindung** — Angebote/Arbeiten
  → Rechnung → in BLP weiterverarbeiten; Seam da (`importworkfloh.js`/`importWorkFloh`), Details
  in `OFFENE_PUNKTE.md` A4.
· **A2 — Verbindlichkeiten (Eingangsrechnungen):** `src/domain/payables.js` (+`payables-store.js`)
  — `eingangsrechnungZeilen` (Aufwand+Vorsteuer an 1600), `offeneVerbindlichkeiten`
  (Posten-Quelle für den Zahlungsabgleich, `richtung:'ausgabe'`), Status/Zahlungen/Storno.
  UI: E-Rechnung „+ Als offene Verbindlichkeit erfassen" + Bankimport matcht Ausgangszahlungen.
· **NEU OP-Liste:** Auswertungen-Karte **„Offene Verbindlichkeiten (Kreditoren)"** mit
  Fälligkeit/Überfällig-Badge + CSV-Export (`anreichereVerbindlichkeiten`/`verbindlichkeitenSummen`).
· **Mahnwesen (A1-Kern):** `src/domain/mahnwesen.js` — Fälligkeit/Überfälligkeit, Mahnstufen,
  Verzugszinsen §288 BGB, Mahnschreiben; Auswertungen-Karte „Offene Forderungen & Mahnwesen".
  **NEU B2B/Verbraucher je Kunde** (`istVerbraucher`-Flag, `kundeIstB2B`): Verzugszins-Aufschlag
  9 %/5 % + Pauschale nur B2B, je Kunde. **Offen (A1-Rest):** Mahnstufe persistent, Buchung Zinsen/Gebühren.
· **Datenschutz-Modi ABGESCHLOSSEN** (Schritt 1+2+Transparenz+AVV).
· **E-Rechnung:** Erzeugung (`erechnung.js`, CII-XML + Download) + Empfang (`erechnungLesen.js`,
  CII+UBL → Vorschlag). Ehrlich: nicht KoSIT-validiert, ZUGFeRD-PDF nicht ausgepackt.
· **NEU Bankimport (Schritt 1):** `src/domain/bankimport.js` `parseMT940()` → normalisierte
  Umsätze → Buchungsvorschlag je Umsatz (Import-Karte in Belegen). **Offen:** CAMT.053 (XML),
  echter Zahlungsabgleich auf offene Posten.

---

## 0★. LEITBILD / strategische Priorität (verbindlich beim Priorisieren)
**Der Kern-Vorteil: Komfort UND Datenschutz zugleich.** Die meisten KI-Buchhaltungs-Tools
zwingen zur Wahl „KI-Komfort ODER Datenschutz". BookLedgerPro löst das auf — Vertrauen durch
**technischen Beleg**, nicht durch Reputation/Firmenname: „hier ist belegt, dass deine Daten
das Gerät nicht im Klartext verlassen".
- **Pseudonymisierung = Schlüssel-Enabler (Bau-Schritt 1)** — funktioniert sie gut, wird ALLES
  andere einfacher: mehr Anbieter-Flexibilität, **Privat-/Bürger-Modus**, vor allem Vertrauen.
  → Status: **gebaut & gemergt** (#40–#43, anker-basiert, Transparenz-Vorschau, AVV).
- **WICHTIG / Klarstellung (Nutzer, 16.06.):** **Aktive Nutzung bleibt strikt EU**
  (Vision EU + Mistral EU, CLAUDE.md §8 gilt unverändert). **Nicht-EU-Anbieter sind NICHT
  zur Auswahl freigegeben** — sie waren nur als ruhende, strukturelle Option im Gerüst gedacht,
  nicht als Nutzer-Auswahl. Eine etwaige Öffnung wäre eine ausdrückliche Produktentscheidung
  des Nutzers; bis dahin: geschlossen/dormant.
- **Priorisierungsregel:** Features, die den Kern-Vorteil (Komfort + Datenschutz, Vertrauen
  durch Beleg) stärken/erlebbar machen, haben Vorrang — z. B. **Privat-/Bürger-Modus**,
  Anbieterwahl **innerhalb der EU**. „P2" bezieht sich auf EU-interne Wahl; Nicht-EU bleibt dormant.

## 0. BRAINSTORMING — zuerst klären (Funktionalität, ohne Code)
Am Sitzungsanfang mit dem Nutzer durchgehen; entscheidet über viele Bau-Wege:
1. **Zielgruppe/Rechtsform:** primär EÜR (Freiberufler/Kleinunternehmer) oder auch Bilanzierer (GmbH, GuV/Bilanz)?
2. **Kleinunternehmer §19:** soll das Onboarding danach fragen und global steuern (Rechnungen ohne USt, keine USt-VA)?
3. **E-Rechnung (XRechnung/ZUGFeRD):** B2B-Empfang in DE seit 2025 Pflicht — Erzeugen und/oder Einlesen? (großes Thema)
4. **Bank/Zahlungen:** Bankimport (CAMT/MT940) + Zahlungsabgleich? Macht die Ist-EÜR (§4 Abs.3) erst echt + Offene Posten.
5. **USt-VA-Abgabe:** bei Kennzahlen/CSV bleiben oder echte ELSTER/ERiC (nicht build-frei → Architektur-Entscheidung)?
6. **DATEV/Berater:** welches Format braucht der Berater konkret? Steuerschlüssel-Mapping mit ihm verifizieren (aktuell „EXTF-orientiert", nicht zertifiziert).
7. **Mandanten:** mehrere Firmen je Installation? Aktuell 1 Tresor = 1 Mandant.
8. **Geschäftsjahr:** immer Kalenderjahr? USt-VA monatlich/quartalsweise?
9. **WorkFloh-Anschluss — Umfang/Richtung:** nur Kunden+Aufträge (steht) oder auch Zeiten/Rechnungen/Zahlungen? nur Import oder Rückmeldung „berechnet"? Datei oder Sage-Sync?
10. **Betriebsprüfung/Aufbewahrung:** GoBD-Export (DSFinV-K/GDPdU), Fristen, Beleg-Originalarchiv?
11. **AVV/Datenschutz bei KI:** Auftragsverarbeitungsverträge mit Google/Mistral? Hinweis im Datenblatt?

---

## 1. Was BookLedgerPro ist (in einem Satz)
Offline-first, **verschlüsselte** Buchhaltungs-PWA (Deutschland zuerst), build-frei (native
ES-Module, keine CDNs, GitHub Pages), **EU-KI-gestützt** (Google Vision EU + Mistral EU),
GoBD/DSGVO als Architektur, vorbereitet als **Sage-Mycel**-Knoten (SBKIM).

## 2. Eckdaten / unveränderliche Fakten
- **Repo:** `lausiklauskn-png/bookledgerpro` · **Live-URL (KLEIN!):** `https://lausiklauskn-png.github.io/bookledgerpro/` (Großschreib-Variante 404't — Pfad case-sensitive)
- **DB-Suffix:** `bookledgerpro` (NIE ändern — gemeinsamer Origin auf GitHub Pages → sonst
  Kollision mit Geschwister-Apps, real beobachtet als `blocked-origin-collision`).
- **Arbeitsbranch:** `claude/general-discussion-x9xyk9`; pro Thema 1 PR, **Freibrief: mergen
  wenn sinnvoll & CI grün**. Nach Merge lokal `git reset --hard origin/main`.
- **SW-Cache:** bei jeder Shell-Änderung `CACHE_VERSION` in `sw.js` erhöhen (Browser-Lehre 4).
- **Verbindlich:** `docs/SAGE_BROWSER_LEHREN.md` (8 Browser-Lehren) + `docs/SAGE_SYNC_BRIEFKASTEN.md`
  (Sync/Briefkasten §11) + `docs/AI.md` (KI-Konzept EU).

## 3. Phasenstand (Details in ROADMAP.md)
| Phase | Inhalt | Stand |
|---|---|---|
| 0 | Fundament: Krypto (AES-GCM/PBKDF2), Shamir, IndexedDB, Durabilität, Tresor, Shell, Modi | ✅ in main |
| 1 | Buchhaltungs-Kern: SKR03, doppelte Buchführung, USt/EÜR, GoBD-Festschreibung + Hash-Kette | ✅ |
| 2 | Belege & Erkennung: verschl. Beleg-Store, Extraktion, Vorschlag, Autonomie-Schalter | ✅ |
| 3 | Aufträge/Kunden/Mitarbeiter/Kostenstellen, Rechnung→Buchung (verschlüsselt, DSGVO) | ✅ |
| 4 | Steuer & Export: USt-VA-Kennzahlen, EÜR, CSV/DATEV-orientiert, Recht-Doku in-app | ✅ |
| 5 | Sage-Mycel: SBKIM byte-kompatibel **lokal vorbereitet** | ◑ lokal fertig |
| 6 | Design-Politur: Dashboard-KPIs, Mycel-Canvas, A11y | ✅ |
| 6.1 | **Bild-Assets/Branding** (Icons, Hero, 7 Leerzustände, OG, Onboarding) — vom Nutzer 3D-generiert | ✅ |
| EU-KI | **Google Vision (EU) OCR + Mistral (EU) Kontierung/Steuer**, Claude entfernt | ✅ |

## 4. KI-Architektur (WICHTIG — EU, BYOK, opt-in)
- **OCR/Texterkennung NUR Google Cloud Vision, EU-Endpoint** `eu-vision.googleapis.com/v1`
  (`ai/vision.js`): Bild→`images:annotate`, PDF→`files:annotate`, `DOCUMENT_TEXT_DETECTION`,
  Auth `?key=`. Kamera/Foto/Scanner/PDF im Upload (`pickFile(accept, capture)`).
- **Kontierung + Steuer-Assistent NUR Mistral, EU** `api.mistral.ai/v1` (`ai/mistral.js`,
  OpenAI-kompatibel, Bearer). **Fallback** auf On-Device-Heuristik (`ai/categorize.js`),
  wenn Mistral nicht konfiguriert.
- Pipeline: `Foto/PDF → Vision EU (Text) → ai/extract (Felder) → Mistral EU (Konto) →
  ai/suggest (Vorschlag) → Entwurf` (Festschreiben bleibt manuell, GoBD).
- Config verschlüsselt: `ai/aiConfig.js` (`visionKey`, `mistralKey`, `mistralModel`),
  in Einstellungen mit **„Verbindung testen"**-Knöpfen, Direktlinks zur Schlüssel-Erstellung
  und Fehler-Klartext (`visionFehlerHinweis`). Vorbild: **Mein-WorkFloh** (gleiche Endpoints).

## 5. ✅ Live vom Nutzer verifiziert (Sichttests 2026-06-14)
- **Vision (EU): „aktiv ✓"** und **Mistral (EU): „aktiv ✓"** — beide EU-Dienste real verbunden.
  (Stolperstein: Vertex/Agent-Express-Key taugt NICHT für Vision → Standard-Cloud-Vision-Key.)
- **Geführter Browser-Sichttest (DeX/Chrome) — bestätigt:**
  - **Beleg→Buchung-Pipeline end-to-end** ✅: Schnellerfassung-Text → Erkennung (Betrag/Datum/USt/
    Vendor) → Kontierung **4930 + 1576 + 1200**, Konfidenz 90 % → Auto-Entwurf (Autonomie autonom).
  - **Plausibilität/Spielraum** ✅ (USt-vergessen-Hinweis, Entwurf trotzdem gespeichert).
  - **Entwurf-Lebenszyklus** ✅ (speichern · bearbeiten mit korrekter USt-Rückrechnung · löschen ·
    festschreiben mit Warn-Dialog · Storno → „Storno-Buchung").
  - **KI-Begründung (Mistral EU) mit §-Bezug** ✅ (z. B. „§ 4 Abs. 4 EStG" für Büromaterial).
  - **Rechnung §14** ✅ (Firmenprofil + Kunde → fortlaufende Nr. 2026-0001 → druckbar/PDF, alle
    Pflichtangaben).
  - **Auswertungen** ✅ (USt-Verprobung erkennt vergessene USt; EÜR vereinfacht + **EÜR Ist §4(3)**;
    USt-VA-Kennzahlen; GoBD-Audit; DATEV-EXTF-Export). **Zeiterfassung** ✅ (Std-Summe + Kosten).
  - Im Test gefunden & sofort gefixt (gemergt): Storno-Kaskade, KI-Kontoname, Firmenprofil-„✓",
    Position entfernen + Etikett-Umbruch, Steuer-Assistent „Claude"→**Mistral (EU)** (PRs #23–#27).

## 6. ⚠️ Ehrlich offen / ungetestet (nicht beschönigen)
- **NEU Plausibilitäts-Ebene mit Spielraum** (`src/domain/pruefung.js`): trennt harte Fehler
  (nur festschreibe-relevant) von nicht-blockierenden Hinweisen (USt vergessen, Zukunftsdatum,
  zeitgerecht, Buchungstext, Soll=Haben). Entwürfe immer speicherbar, Festschreiben bleibt streng.
  **Die neuen UI-Hinweise (Journal-Karte, Festschreib-Dialog, Beleg-Karte) sind nicht
  headless-E2E geklickt** — nur Logik node-getestet. Kein Kleinunternehmer-Schalter in den
  Einstellungen (opts vorhanden, UI-Toggle offen).
- **Browser-UI generell nicht headless E2E-getestet** (kein Headless-Browser in der
  Build-Umgebung) — Kernlogik ist node-getestet (134/134), DOM-Pfade statisch geprüft.
- **Sage Phase 5b/c/d offen** (menschlich vermittelt, fremde Repos):
  - 5b: echte `sbkim/spore.json` **in-app** erzeugen (Ansicht „Mycel-Netz") + committen +
    im Sage-Hub `status.json` registrieren + erster Handshake → `verified-spore`.
    (Bewusst KEINE erfundene spore.json eingecheckt.)
  - 5c: echter `domainVector` (Transformers.js, `Xenova/multilingual-e5-small`) statt
    `_demo` → `verified-match`.
  - 5d: Symbiose-Import (Belege aus **Mein-Tresor**, Aufträge aus **WorkFloh** → Buchungen).
  - Briefkasten-Ritual (§11.6, `docs/SAGE_SYNC_BRIEFKASTEN.md`) wird **erst aktiv**, wenn
    BookLedgerPro ein deployter Sage-Knoten ist.
- **Steuer-Recht-Resterledigung:** EÜR Zufluss/Abfluss (§4 Abs.3) ✅ (vereinfachtes Ist-Modell);
  DATEV-EXTF: Envelope + Konto/Gegenkonto + Standard-Steuerschlüssel ✅ (NICHT zertifiziert/116-Spalten); **keine** ELSTER/ERiC-Einreichung
  (nur Datenpaket). Rechnungsdokument mit §14-Pflichtangaben ✅ (druckbar via Browser-Print → PDF).
- **Performance/Lighthouse** nicht gemessen (kein Headless-Browser).
- **Lokales Offline-OCR** (Tesseract.js) nicht eingebunden — Vision EU ist der OCR-Pfad.
- **Git-Nebensache:** Abzweig `claude/eu-ki-vision-mistral` zeigt remote noch auf denselben
  Commit; der Git-Proxy erlaubt kein Branch-Löschen → bei Gelegenheit serverseitig entfernen.

## 6b. Folge-PRs
- ✅ **KI-Berater mit Rechts-Grundlage** umgesetzt: `begruendung`-Feld an der Buchung (in der
  Hash-Kette, rückwärtskompatibel); `domain/rechtsregeln.js` (kuratiertes §-Set) groundet
  `ai/berater.js` → Mistral formuliert, On-Device-Fallback; UI im Journal. „Keine Steuerberatung".
  ✅ auch im Beleg-Vorschlag (documents.js) integriert. Offen: Regel-Set erweitern.
- **EÜR §4(3) (Zufluss/Abfluss, Ist-Prinzip)** + **zertifiziertes DATEV-EXTF** — größer, eigener PR.

## 7. Nächste konkrete Schritte (Priorität)
0a. **★ AKTIVER MASTER-PLAN: `docs/OFFENE_PUNKTE.md` → Abschnitt „V. PROFI-READINESS"** —
   Vollständigkeits-Fahrplan, damit ein Steuerberater/Betriebsprüfer die Buchhaltung NICHT wegen
   fehlender Pflicht-Bausteine ablehnt. Reihenfolge **V1→V10** (V1 Kontenrahmen+anlegen, V2 §13b/
   Reverse-Charge, V3 AfA/Anlagenverzeichnis, V4 Anfangsbestände/Kassenbuch, V5 USt-VA komplett,
   V6 Anlage-EÜR/Kontenblätter, V7 GoBD-Prüfer-Export, V8 DATEV berater-fest, V9 Validierung, V10 E2E).
   **V1 erledigt** (Kontenrahmen 57 Konten + Konto anlegen/bearbeiten/löschen). **Aktuell: V2** (§13b/
   Reverse-Charge + EU/Ausland) als Nächstes.
0b. **Erledigt (A1–A3):** Mahnwesen (Fälligkeit/Mahnstufen/§288/persistente Stufe), Verbindlichkeiten
   als OP-Quelle + OP-Liste, Teilzahlungen (Debitor+Kreditor), Skonto/Toleranz-Matching.
1. **Brainstorming (Abschnitt 0) klären** — v. a. E-Rechnung, Bankimport, §19-Default, DATEV mit Berater.
2. **WorkFloh-Anschluss vollenden:** WorkFloh-Export auf `docs/WORKFLOH_IMPORT.md` ausrichten
   (oder WorkFloh-Repo/Beispiel-JSON bereitstellen) → echten End-to-End-Import testen
   (Menü „Aufträge" → „Aus WorkFloh importieren").
3. **Bild-Optimierung:** `cover.png` (~2,4 MB) / `onboard-key.png` (~1,8 MB) → WebP/kleiner
   (schnellerer Erststart, schlanker SW-Cache).
4. **Kleinbetrags-Regel (≤250 €, §33 UStDV)** an die KI-Begründung der UI verdrahten (`betragCent`).
5. **Browser-E2E** der neuen UI-Teile (Plausibilität, KI-Begründung, Rechnung-Druck, Auswertungen,
   Passwortwechsel) — bisher nur Logik node-getestet.
6. **Optional groß:** E-Rechnung (XRechnung/ZUGFeRD), Bankimport (CAMT), Sage 5b (Spore in-app +
   Hub-Registrierung; `node tools/verify_remote_spore.mjs sbkim/spore.json`), Lighthouse/Perf,
   lokaler OCR-Fallback (Tesseract).

## 8. Architektur-Landkarte (wo was liegt)
- `src/core/` crypto · shamir · db · durability · files · vault · backup · **backupOrdner** · mandantenStore · sandboxStore
- `src/domain/` money · accounts · journal · pruefung · rechtsregeln · audit · taxes · store · documents · orders ·
  invoicing · employees · costcenters · encstore · crm-store · export · summary
- `src/ai/` extract · categorize · suggest · **aiConfig · vision · mistral** · taxAssist · **pseudonym · anker · ner · briefkasten** (Datenschutz-Modi)
- `src/sbkim/` spore · identity · domainvector · signal  (+ `tools/verify_remote_spore.mjs`)
- `src/ui/` dom · i18n · theme · mycel · mycelCanvas · empty · lock · shell · **datensicherung** ·
  `views/` dashboard · accounts · journal · reports · documents · customers · orders ·
  employees · legal · network
- `assets/` tokens.css · app.css · icon.svg · `icons/` (PWA) · `img/` (Hero/Leerzustände/OG/Onboarding)
- `sbkim/` (Repo-Root) README · SIGNAL.template.json · AUSTAUSCH-template.md (+ spore.json nach Deploy)
- `docs/` ARCHITECTURE · ROADMAP · PULS (diese Datei) · SESSIONS · **OFFENE_PUNKTE** (Backlog/
  Merkliste) · KONZEPT_DATENSCHUTZ_MODI · TRANSPARENZ_ZWISCHENSTAND.html · AI · SAGE_BROWSER_LEHREN ·
  SAGE_SYNC_BRIEFKASTEN · `legal/` (Verfahrensdokumentation, Datenschutz)

## 9. Definition of Done (aus CLAUDE.md, verbindlich)
Pro Phase/Änderung: real implementiert (kein Fake) · `node tests/run.mjs` grün · CI grün ·
ROADMAP abgehakt · **PULS.md + SESSIONS.md fortgeschrieben** · PR mit ehrlicher Verifikation
(inkl. was NICHT geprüft wurde).

## 10. Verifikations-Schnellbefehle
```
node tests/run.mjs                       # 134/134 erwartet
python3 -m http.server 8000              # lokal testen → http://localhost:8000
node tools/verify_remote_spore.mjs <url> # SBKIM-Spore prüfen (VALID/UNGÜLTIG)
```
