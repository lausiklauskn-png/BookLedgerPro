package de.familyprojekt.bookledgerpro;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import java.util.Collection;
import java.util.HashSet;
import java.util.Set;

/**
 * Android-Ordnerfreigaben, die Teile von BookLedgerPro dauerhaft brauchen: Pro-Tresor, Sicherungsort, Modellablage.
 *
 * Befund Private Brain Pro 1.0.67 (Klaus 2026-12-03, Tablet): eine Freigabe gilt für den Ordner, nicht für den Teil der App. Wer
 * eine Freigabe zurückgibt, die ein anderer Teil mit derselben Adresse benutzt, nimmt diesem den Zugang. Seit „nur den Speicher
 * wählen“ ist das wahrscheinlich: Tresor, Sicherung und Modellablage können alle die Wurzel derselben SD-Karte halten. Deshalb gibt
 * BookLedgerPro eine Freigabe nur noch über {@link #zurueckgeben} ab. Vorbild: Privat-Brain-Pro #194 (`freigabeInGebrauch`),
 * Workflow-PDF-Pro (Zweig claude/ein-arbeitsplatz, `Freigaben.java`).
 */
final class Freigaben {
    private Freigaben() { }
    /** {Einstellungen, Schlüssel} der Teile, die eine Freigabe halten. */
    static final String[][] TEILE = {{BlpTresorPlugin.PREFS, "baum"}, {SicherungsOrt.PREFS, "baum"}, {"modellablage", "baum"}};
    static final String SCHUTZ = "blp-freigabe-schutz-v1";

    /** Rein: ist {@code uri} unter den gebrauchten Adressen? */
    static boolean inGebrauch(Collection<String> gebraucht, String uri) { return uri != null && !uri.isEmpty() && gebraucht.contains(uri); }

    /** Alle Adressen, deren Freigabe ein Teil der App braucht; {@code ohne} = {Einstellungen, Schlüssel} eines Teils, der nicht zählt. */
    static Set<String> gebraucht(Context context, String[] ohne) {
        Set<String> aus = new HashSet<>();
        for (String[] t : TEILE) {
            if (ohne != null && t[0].equals(ohne[0]) && t[1].equals(ohne[1])) continue;
            String s = context.getSharedPreferences(t[0], Context.MODE_PRIVATE).getString(t[1], null);
            if (s != null) aus.add(s);
        }
        // Während der Modellwahl beiseitegelegt (siehe modellwahlVorher) – zählt weiter als gebraucht.
        String beiseite = context.getSharedPreferences(SCHUTZ, Context.MODE_PRIVATE).getString("baum", null);
        if (beiseite != null) aus.add(beiseite);
        return aus;
    }
    static boolean inGebrauch(Context context, Uri tree) { return tree != null && inGebrauch(gebraucht(context, null), tree.toString()); }

    /** Gibt die Freigabe nur zurück, wenn kein Teil der App den Ordner benutzt. {@code true} = zurückgegeben. */
    static boolean zurueckgeben(Context context, Uri tree) {
        if (tree == null || inGebrauch(context, tree)) return false;
        try { context.getContentResolver().releasePersistableUriPermission(tree, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION); return true; }
        catch (Exception keine) { return false; }
    }

    /*
     * Modellablage: das Plugin „ModellAblage“ ist aus der Vorlage (Mein Mixarium @ 76326c5) gepinnt und gibt bei einer neuen Wahl die
     * alte Freigabe ohne Rückfrage zurück (ModellAblagePlugin.wahlFertig). Liegt die Modellablage auf derselben Freigabe wie Tresor
     * oder Sicherung, legt die App deren Adresse vor der Wahl beiseite, damit das Plugin nichts zurückgibt, und stellt sie wieder her,
     * wenn die Wahl abgebrochen oder abgewiesen wurde. Ohne Gefahr bleibt alles, wie das Plugin es macht.
     */
    static boolean modellwahlVorher(Context context) {
        SharedPreferences m = context.getSharedPreferences("modellablage", Context.MODE_PRIVATE);
        String baum = m.getString("baum", null);
        if (baum == null || !inGebrauch(gebraucht(context, new String[] {"modellablage", "baum"}), baum)) return false;
        if (!context.getSharedPreferences(SCHUTZ, Context.MODE_PRIVATE).edit().putString("baum", baum).putString("ort", m.getString("ort", "")).commit()) return false;
        return m.edit().remove("baum").commit();
    }
    /** Nach der Wahl (oder beim Start nach einem Abbruch der App): nichts Neues gewählt → alten Ort zurück. */
    static void modellwahlNachher(Context context) {
        SharedPreferences s = context.getSharedPreferences(SCHUTZ, Context.MODE_PRIVATE);
        String baum = s.getString("baum", null);
        if (baum == null) return;
        SharedPreferences m = context.getSharedPreferences("modellablage", Context.MODE_PRIVATE);
        if (m.getString("baum", null) == null) m.edit().putString("baum", baum).putString("ort", s.getString("ort", "")).commit();
        s.edit().clear().commit();
    }
}
