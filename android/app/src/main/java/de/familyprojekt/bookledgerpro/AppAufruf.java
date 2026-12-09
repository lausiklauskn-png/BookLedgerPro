package de.familyprojekt.bookledgerpro;

import de.familyprojekt.tresor.Json;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Map;

/**
 * „In ‹App› öffnen“ mit Ziel (Bausitzung J, Klaus' Gerätetest 09.12.2026): beim Start der anderen Pro-App geht ein String-Extra
 * {@code fp_oeffnen} mit, damit sie gleich an der richtigen Stelle aufgeht – z. B. bei einer Mail
 * {@code {"art":"mail","datei":"<Name .eml im Fach>","messageId":"<Message-ID>","id":"<Eintrags-id>","verweis":"<Verweis>"}}.
 * Ohne Auftrag (leer) wird die App nur gestartet, wie bisher. Rein und ohne Android (Json aus dem Tresor-Paket), damit die
 * JVM-Probe ihn prüft. Gedacht zum Zurückspielen ins gemeinsame Paket de.familyprojekt.tresor (Quelle Workflow PDF Pro):
 * die Klasse hängt nur an {@link Json}; BlpTresorPlugin.appOeffnen ruft {@link #pruefen} und setzt {@link #EXTRA}.
 */
final class AppAufruf {
    static final String EXTRA = "fp_oeffnen";
    static final int MAX_ZEICHEN = 4096;
    private AppAufruf() {}

    /** Leer/null → null (nur starten). Sonst ein JSON-Objekt mit Text-Feld „art“ (1–40 Zeichen), höchstens 4096 Zeichen;
     *  alles andere: IOException „APP_AUFTRAG_UNGUELTIG“ (dann wird nichts gestartet). Gibt den Text unverändert zurück. */
    static String pruefen(String auftrag) throws IOException {
        if (auftrag == null || auftrag.trim().isEmpty()) return null;
        if (auftrag.length() > MAX_ZEICHEN || auftrag.getBytes(StandardCharsets.UTF_8).length > 4 * MAX_ZEICHEN) throw new IOException("APP_AUFTRAG_UNGUELTIG");
        Map<String, Object> m;
        try { m = Json.objekt(auftrag); } catch (IOException | RuntimeException e) { throw new IOException("APP_AUFTRAG_UNGUELTIG"); }
        Object art = m == null ? null : m.get("art");
        if (!(art instanceof String) || ((String) art).isEmpty() || ((String) art).length() > 40) throw new IOException("APP_AUFTRAG_UNGUELTIG");
        return auftrag;
    }
}
