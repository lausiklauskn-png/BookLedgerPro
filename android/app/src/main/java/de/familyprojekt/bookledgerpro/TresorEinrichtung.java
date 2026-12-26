package de.familyprojekt.bookledgerpro;

import de.familyprojekt.tresor.Ablage;
import de.familyprojekt.tresor.Fach;
import de.familyprojekt.tresor.Hauptordner;
import de.familyprojekt.tresor.TresorOrdner;
import java.io.IOException;

/**
 * „Tresor einrichten – nur Speicher wählen“ (Klaus 2026-11-04), gerätefrei und ohne Android-Klassen, damit JUnit es prüfen kann.
 * Vorbild Workflow PDF Pro ProVaultPlugin.tresorEinrichten und Familienakte ProTresorAdapter.einrichten.
 * Der Nutzer wählt nur den Speicher; der Tresor-Hauptordner wird am Inhalt gefunden oder mit dem festen Namen
 * {@link #HAUPTORDNER} angelegt (nur wenn der belegt ist, fragt die App nach einem anderen). Ein falsches Passwort schreibt nichts; ungültige Wahl wird abgewiesen, bevor etwas entsteht.
 */
public final class TresorEinrichtung {
    private TresorEinrichtung() { }

    public static final class Ergebnis {
        public final TresorOrdner tresor;
        /** Hauptordner relativ zum gewählten Speicher ("" = der gewählte Ordner selbst). */
        public final String pfad;
        public final boolean angelegt;
        Ergebnis(TresorOrdner tresor, String pfad, boolean angelegt) { this.tresor = tresor; this.pfad = pfad; this.angelegt = angelegt; }
    }

    /** Fester Name des gemeinsamen Pro-Tresors (Plan „Ein Arbeitsplatz, zwei Fragen“, Klaus 2026-12-03; gleich in Workflow PDF Pro
     *  ProVaultPlugin.HAUPTORDNER). Erkannt wird ein Tresor weiter am Inhalt; nur beim Anlegen gilt dieser Name. */
    public static final String HAUPTORDNER = "Family_Projekt_de";

    /** Beim Anlegen im gewählten Speicher: {@link #HAUPTORDNER}, wenn dort frei (oder ein leerer Ordner dieses Namens), sonst null –
     *  dann fragt die App nach einem anderen Namen. Nur lesend. */
    public static String festerName(Ablage gewaehlt) throws IOException {
        if (!gewaehlt.gibtEs(HAUPTORDNER)) return HAUPTORDNER;
        return gewaehlt.istOrdner(HAUPTORDNER) && gewaehlt.liste(HAUPTORDNER).isEmpty() ? HAUPTORDNER : null;
    }

    /** Nur lesend, vor jeder Passwortfrage. */
    public static Hauptordner.Ergebnis pruefen(Ablage gewaehlt, String ordnerName) throws IOException {
        Hauptordner.Ergebnis e = Hauptordner.suchen(gewaehlt, letzterTeil(ordnerName));
        if (e.gefunden()) return e;
        if (Hauptordner.UNTERORDNER.equals(e.art) || istFachName(ordnerName)) throw new IOException("TRESOR_ORDNER_UNTERORDNER");
        // MEHRERE und alles Unbekannte: TRESOR_ORDNER_<art>, nichts angelegt.
        if (!e.anlegen()) throw new IOException("TRESOR_ORDNER_" + e.art);
        return e;
    }

    /** Gefunden: mit dem Passwort öffnen (falsch → TRESOR_PASSWORT_FALSCH, nichts geschrieben). Sonst Name und Länge
     *  prüfen, dann Hauptordner, Tresor und die Fächer von BookLedgerPro anlegen. In beiden Fällen die Lies-mich-Datei. */
    public static Ergebnis einrichten(Ablage gewaehlt, Hauptordner.Ergebnis e, String neuerName, CharSequence passwort) throws IOException {
        if (e.gefunden()) {
            Ablage haupt = Hauptordner.ablage(gewaehlt, e, null);
            TresorOrdner t = TresorOrdner.oeffnen(haupt, Fach.BOOKLEDGER_APP, passwort);
            boolean gut = false;
            try { eigenesFach(t); liesMich(haupt); gut = true; return new Ergebnis(t, e.pfad, false); }
            finally { if (!gut) t.close(); }
        }
        if (!e.anlegen()) throw new IOException("TRESOR_ORDNER_" + e.art);
        if (passwort == null || Character.codePointCount(passwort, 0, passwort.length()) < TresorOrdner.MIN_PASSWORT)
            throw new IOException("TRESOR_PASSWORT_KURZ");
        String name = Hauptordner.ANLEGEN_DARIN.equals(e.art) ? Hauptordner.name(neuerName) : "";
        Ablage haupt = Hauptordner.ablage(gewaehlt, e, name);
        TresorOrdner t = TresorOrdner.anlegen(haupt, Fach.BOOKLEDGER_APP, passwort);
        boolean gut = false;
        try {
            t.fachAnlegen(Fach.BOOKLEDGER.slug);
            t.fachAnlegen(Fach.EINGANG_BOOKLEDGER.slug);
            liesMich(haupt);
            gut = true;
            return new Ergebnis(t, name, true);
        } finally { if (!gut) t.close(); }
    }

    static final String SCHLUESSEL_FEHLT = "TRESOR_FACH_SCHLUESSEL_FEHLT";
    /** Eigenes Fach anlegen, falls es fehlt. Liegt darin schon etwas, aber sein Schlüssel ist weg, entsteht nie still ein zweiter: Der Tresor geht
     *  trotzdem auf (die anderen Fächer sind in Ordnung), und der Grund kommt zurück. Schreiben ins eigene Fach lehnt das Paket dann ab. */
    static String eigenesFach(TresorOrdner t) throws IOException {
        try { t.fachAnlegen(Fach.BOOKLEDGER.slug); return ""; }
        catch (IOException e) { if (!SCHLUESSEL_FEHLT.equals(e.getMessage())) throw e; return SCHLUESSEL_FEHLT; }
    }

    private static void liesMich(Ablage haupt) {
        try { Hauptordner.liesMichAnlegen(haupt); } catch (IOException zusatz) { /* Lies-mich ist ein Zusatz */ }
    }

    static String letzterTeil(String n) {
        if (n == null) return "";
        String s = n.replace('\\', '/');
        while (s.endsWith("/")) s = s.substring(0, s.length() - 1);
        s = s.substring(s.lastIndexOf('/') + 1);
        if (s.contains(":")) s = s.substring(s.indexOf(':') + 1);
        return s.trim();
    }

    static boolean istFachName(String n) {
        String s = letzterTeil(n);
        if (s.isEmpty()) return false;
        if (s.equalsIgnoreCase(TresorOrdner.VERWALTUNG)) return true;
        for (Fach f : Fach.ALLE) if (s.equalsIgnoreCase(f.ordner)) return true;
        return s.regionMatches(true, 0, "Eingang-", 0, 8);
    }
}
