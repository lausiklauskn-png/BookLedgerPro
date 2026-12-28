# Textvorschlag: nur sagen, was belegt ist (28.12.2026)

**In 0.1.37 übernommen**, Ja der Hauptsitzung am 28.12.2026 (Klaus 28.12.2026: „Ja, Texte so einbauen“, danach: „Aber immer absprechen mit der Hauptsitzung. Die sagt erst Ja oder Nein.“). Mitgezogen, weil derselbe Fehler: Deckblatt-Zeile „EU-KI-gestützt“, Hinweis zur Anbieterwahl, Mikrofon in `datenschutz.html`. Anlass: Hinweis von Klaus zu Haftung und Recht (26.12.2026), „nichts zusagen, was nicht geprüft ist“.

**Was der Quelltext wirklich zeigt**
- BookLedgerPro selbst spricht nur mit Google (EU-Adressen `eu-vision`, `eu-speech`) und Mistral. Google ist aber eine US-Firma.
- Der **Angebotsplaner** schickt seine KI-Anfragen an **Anthropic (USA)**, mit eigenem Schlüssel und verdeckten Namen.
- Das Mikrofon ist ab Werk die Spracherkennung des Geräts, meist **Google**.
- **Bilder** gehen erst nach einer Rückfrage hinaus. **Text** für den Kontovorschlag geht verdeckt hinaus, sobald ein Schlüssel eingetragen ist, ohne Rückfrage je Beleg.
- Die App fragt **von selbst** beim Start und stündlich nach Updates (`family-projekt.de`, im Web GitHub).
- Niemand hat die App auf GoBD oder DSGVO geprüft.

| Wo | Heute | Vorschlag |
|---|---|---|
| Plakette (`intro.js`) | „EU · DSGVO · GoBD“ | „Daten auf deinem Gerät“ (ohne DSGVO/GoBD, ohne ISO-Bild) |
| Überschrift | „EU-Datenschutz & Konformität — nachprüfbar“ | „So geht die App mit deinen Daten um“ |
| Punkt 1 | „100 % EU-Datenverarbeitung: …“ | „KI ist ab Werk aus. Mit deinem eigenen Schlüssel: Texterkennung bei Google (Rechenzentren in der EU), Kontovorschlag und Steuer-Erklärung bei Mistral (Frankreich). Der Angebotsplaner nutzt Anthropic (USA).“ |
| Punkt 2 | „… Ende-zu-Ende verschlüsselt … kein Server, kein Tracking“ | „Deine Buchhaltung liegt verschlüsselt auf deinem Gerät (AES-256, Schlüssel aus deinem Passwort). Kein Konto, kein Tracking.“ |
| Punkt 3 | „DSGVO-konform gestaltet: …“ | „Namen, Anschriften und Kontonummern verdeckt die App, bevor Text an eine KI geht. Sie erkennt nicht jeden Namen.“ |
| Punkt 4 | „GoBD-Architektur: …“ | „Gebuchtes ändert die App nicht mehr: Korrektur nur als Storno, fortlaufende Nummern, Prüfkette gegen spätere Änderungen. Eine Prüfung nach GoBD gibt es nicht.“ |
| ISO-Zeile | Bild und „Anbieter-Zertifizierung: ISO/IEC …“ | Bild weg, nur die Links „Angaben von Google und Mistral“ |
| KI-Datenblatt | „Übertragung nur nach Bestätigung, nur in die EU …“ | „Nur mit deinem Schlüssel. Bilder gehen erst nach deiner Bestätigung hinaus, Text geht verdeckt. Festschreiben machst immer du.“ |
| Lohn (`i18n.js`) | „BLP bucht sie GoBD-sicher (Brutto-Methode)“ | „BLP bucht sie nach der Brutto-Methode“ |
| Recht & Doku, GoBD | „BookLedgerPro setzt die GoBD-Grundsätze technisch um:“ | „Was BookLedgerPro technisch für eine ordentliche Buchführung tut (keine Prüfung oder Bescheinigung nach GoBD):“ |
| Recht & Doku, KI | „… ausschließlich nach ausdrücklicher Bestätigung und innerhalb der EU (DSGVO)“ | „Bilder erst nach Ihrer Bestätigung; Text mit verdeckten Namen, sobald Sie einen Schlüssel eingetragen haben. Der Angebotsplaner nutzt Anthropic (USA).“ |
| KI-Grenzen | „Kein Datenabfluss ohne Bestätigung …“ | „Ohne deinen Schlüssel geht nichts an eine KI. Bilder erst nach Bestätigung, Text nur verdeckt.“ |
| `datenschutz.html` | „Von allein geht nichts. …“ | „An eine KI geht nichts ohne deinen eigenen Schlüssel. Von allein fragt die App nur nach Updates; dabei sieht der Server deine IP-Adresse, keine Buchungsdaten.“ |
| `datenschutz.html` | Kontierung: Mistral, **Anthropic oder Google (USA)** | „Kontierung, Steuer-Assistent, Berater: Mistral AI (Frankreich). Angebotsplaner: Anthropic PBC (USA).“ |
| Transparenz-Bericht | „Recht (DSGVO & GoBD) einhält“, „GoBD-sicher buchen“, „rechtskonform“ | „welche Regeln sie technisch unterstützt“, „buchen“, „freiwillig“ |
| `index.html` | „… KI-gestützt · GoBD/DSGVO.“ | „Offline nutzbare, verschlüsselte Buchhaltung mit KI-Unterstützung.“ |
| `docs/legal/Datenschutz.md` | nennt noch Anthropic als einzige KI | wie `datenschutz.html` |

Unverändert bleiben Sätze, die nur eine Regel nennen, zum Beispiel „Festschreiben bleibt manuell (GoBD)“, „§ 147 AO“ und der Name des GoBD-Exports.
