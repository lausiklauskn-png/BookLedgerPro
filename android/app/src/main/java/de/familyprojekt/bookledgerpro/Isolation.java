package de.familyprojekt.bookledgerpro;

import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * Mehrere Rechenkerne für die Texterkennung (gemeinsamer Lesekern, 09.12.2026; Vorlage Workflow PDF Pro Isolation.java @ b21607e).
 * Bisher trugen nur eigene HTML-Seiten COEP (ModellAblagePlugin.isolieren, Whisper). Für PaddleOCR („Genau“) braucht die isolierte Seite
 * auch Skripte, Worker, .mjs, .wasm und Modelle mit COOP/COEP – sonst blockiert sie Worker aus Dateien ohne COEP. Darum bekommt JEDE eigene
 * Antwort von https://localhost die Kopfzeilen, fremde Hosts nie. Dazu Document-Isolation-Policy (neuere Chromium-Fassungen).
 * ⚠ Gemessen in Workflow PDF Pro (Emulator, WebView 124): die Android-WebView kennt COOP nicht → nie crossOriginIsolated, 1 Faden.
 * Darum ist das hier „vorbereitet“: „Schnell“ bleibt ab Werk (assets/lesekern-anschluss.js), „Genau“ wählbar.
 */
final class Isolation {
    static final String COOP = "Cross-Origin-Opener-Policy", COEP = "Cross-Origin-Embedder-Policy", DIP = "Document-Isolation-Policy";
    private Isolation() {}

    /** Eigene Antwort (Seite, Rahmen, Skript, Worker, Modell) von localhost? Fremde Hosts nie. */
    static boolean eigeneAntwort(String host) { return "localhost".equals(host); }

    /** Eigene HTML-Seite von localhost (Hauptseite oder Rahmen)? Nur für die Probe. */
    static boolean eigeneSeite(String host, String pfad, String mime) {
        if (!"localhost".equals(host)) return false;
        if (mime != null && mime.toLowerCase(Locale.ROOT).startsWith("text/html")) return true;
        return pfad != null && (pfad.endsWith(".html") || pfad.endsWith("/"));
    }

    /** Vorhandene Kopfzeilen plus COOP same-origin, COEP credentialless (fremde Inhalte laden weiter, nur ohne Cookies) und DIP. */
    static Map<String, String> mitKopf(Map<String, String> alt) {
        Map<String, String> k = alt == null ? new HashMap<>() : new HashMap<>(alt);
        k.put(COOP, "same-origin"); k.put(COEP, "credentialless"); k.put(DIP, "isolate-and-credentialless");
        return k;
    }
}
