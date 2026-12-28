package de.familyprojekt.bookledgerpro;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.text.Editable;
import android.text.InputType;
import android.util.Base64;
import android.widget.CheckBox;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import de.familyprojekt.tresor.Ablage;
import de.familyprojekt.tresor.AppAufruf;
import de.familyprojekt.tresor.Eintrag;
import de.familyprojekt.tresor.Fach;
import de.familyprojekt.tresor.Hauptordner;
import de.familyprojekt.tresor.SafAblage;
import de.familyprojekt.tresor.TresorOrdner;
import de.familyprojekt.tresor.Uebergaben;
import de.familyprojekt.tresor.UnterAblage;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.security.KeyStore;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import org.json.JSONObject;

/**
 * Brücke zum gemeinsamen Tresorordner (Schritt C, Klaus 2026-10-27). Die Ordnerschicht selbst ist das byte-gleich
 * kopierte Paket de.familyprojekt.tresor (Quelle Workflow PDF Pro). Hier nur: Ordnerwahl mit dauerhafter Freigabe,
 * Passwort ausschließlich im nativen Dialog (nie durch die WebView), Merken des Hauptschlüssels im Android-Schlüsselspeicher,
 * Ablegen und Lesen in Stücken. BookLedgerPro schreibt nur ins eigene Fach und ins Eingangsfach; fremde Fächer liest es.
 */
@CapacitorPlugin(name = "BlpTresor")
public final class BlpTresorPlugin extends Plugin {
    static final String PREFS = "blp-tresorordner-v1";
    private static final String ALIAS = "bookledgerpro-tresorordner-merken-v1";
    private static final String APP = Fach.BOOKLEDGER_APP;
    private final PluginWorker worker = new PluginWorker("tresor");
    private Ablage ablage;
    private TresorOrdner offen;
    private String fachProblem = ""; // eigenes Fach ohne Schlüssel (TresorEinrichtung.eigenesFach): steht in zustand()
    // Von Hand gesperrt (Tablet-Probe 2026-10-28: „Sperren“ tat nichts, weil zustand() mit dem gemerkten Schlüssel
    // sofort wieder öffnete). Bis zum nächsten Entsperren oder App-Neustart öffnet der gemerkte Schlüssel nicht von selbst.
    private boolean vonHandGesperrt;
    private final Map<String, Ablegen> ablegen = new HashMap<>();
    private final Map<String, InputStream> lesen = new HashMap<>();

    private static final class Ablegen { String fach, unterordner, name, art, auszug; long datum, groesse; File datei; JSONObject uebergabe; }

    private SharedPreferences prefs() { return getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE); }
    private static String code(Exception e) {
        String m = e.getMessage();
        return m != null && m.matches("[A-Z_]{3,60}") ? m : "TRESOR_FEHLER";
    }
    /** Freigegebener Ordner („baum“) plus Tresor-Hauptordner darunter („pfad“, "" = der freigegebene Ordner selbst). */
    private Ablage ablage() throws IOException {
        if (ablage != null) return ablage;
        String baum = prefs().getString("baum", null);
        if (baum == null) throw new IOException("TRESOR_KEIN_ORDNER");
        SafAblage s = new SafAblage(getContext().getContentResolver(), Uri.parse(baum));
        String pfad = prefs().getString("pfad", "");
        ablage = pfad.isEmpty() ? s : new UnterAblage(s, pfad);
        return ablage;
    }

    // ---------- Zustand ----------
    @PluginMethod public void zustand(PluginCall call) {
        worker.submit(call, () -> {
            try { call.resolve(zustandJetzt()); } catch (Exception e) { call.reject(code(e)); }
        });
    }
    private JSObject zustandJetzt() throws Exception {
        JSObject z = new JSObject().put("uebergaben", true);
        SharedPreferences p = prefs();
        z.put("gewaehlt", p.contains("baum")).put("ordner", p.getString("name", "")).put("gemerkt", p.contains("merken"));
        // Ganzer Pfad und Speicher (Leitfaden § 5): „Gerät“ oder „SD-Karte“ + Pfad hinter dem Doppelpunkt der Dokument-Kennung.
        String id = mitPfad(baumId()); z.put("pfad", id.contains(":") ? id.substring(id.indexOf(':') + 1) : id).put("speicher", id.startsWith("primary:") ? "geraet" : id.contains(":") ? "karte" : "");
        z.put("offen", offen != null);
        if (!p.contains("baum")) return z;
        try {
            Ablage a = ablage();
            boolean da = TresorOrdner.vorhanden(a);
            z.put("erreichbar", true).put("vorhanden", da);
            z.put("istFachOrdner", !da && a.gibtEs("tresor.json") && !a.gibtEs(TresorOrdner.KOPF));
            if (da) z.put("kennung", TresorOrdner.kennung(a));
            if (offen == null && da && p.contains("merken") && !vonHandGesperrt) entsperrenGemerkt();
            z.put("offen", offen != null);
            if (offen != null) {
                // Schlüsseldatei zurückgelegt? Dann gilt der Hinweis nicht mehr, ohne Sperren und neu Öffnen.
                if (!fachProblem.isEmpty()) try { fachProblem = TresorEinrichtung.eigenesFach(offen); } catch (IOException spaeter) { /* bleibt stehen */ }
                JSArray faecher = new JSArray();
                for (Map<String, Object> f : offen.faecher()) faecher.put(new JSONObject(f));
                z.put("faecher", faecher).put("ersatz", new JSONObject(offen.ersatzInfo())).put("fachProblem", fachProblem);
            }
        } catch (IOException e) { z.put("erreichbar", false).put("problem", code(e)); }
        return mitHinweisen(z);
    }
    /** Fiel ein Inhaltsverzeichnis auf den Stand davor zurück (heilenErlauben), steht es in JEDER Antwort des offenen Tresors: „tresorHinweise“.
     *  Gezeigt wird es zentral (native/blp-native.js → src/ui/tresorBefund.js), nie still. Nur im Arbeits-Thread rufen. */
    private JSObject mitHinweisen(JSObject z) throws org.json.JSONException {
        if (offen == null) return z;
        List<Map<String, Object>> alle = offen.alleHinweise();
        if (alle.isEmpty()) return z;
        JSArray liste = new JSArray();
        for (Map<String, Object> h : alle) liste.put(new JSONObject(h));
        return z.put("tresorHinweise", liste);
    }
    /** Antwort auf eine Tresor-Anfrage, immer mit den Hinweisen. */
    private void antworten(PluginCall call, JSObject z) throws org.json.JSONException { call.resolve(mitHinweisen(z)); }

    /** Dokumentkennung samt Hauptordner darunter (Android-Speicher: „…:Pfad/Name“). */
    private String mitPfad(String id) {
        String pfad = prefs().getString("pfad", "");
        return pfad.isEmpty() || !id.contains(":") ? id : id + (id.endsWith(":") ? "" : "/") + pfad;
    }
    private String baumId() {
        String b = prefs().getString("baum", null); if (b == null) return "";
        try { return android.provider.DocumentsContract.getTreeDocumentId(Uri.parse(b)); } catch (Exception e) { return ""; }
    }
    /** „In Dateien öffnen“ (Leitfaden § 5): Tresorordner oder die Ablage „BookLedgerPro/“ darin in der Dateien-App zeigen.
     *  Nichts wird gelesen oder verändert. Die Kennung des Unterordners folgt dem Muster des Android-Speichers („…:Pfad/Name“);
     *  fehlt der Ordner, zeigt die App den Tresorordner selbst. */
    @PluginMethod public void ordnerOeffnen(PluginCall call) {
        worker.submit(call, () -> {
            String b = prefs().getString("baum", null);
            if (b == null) { call.reject("TRESOR_KEIN_ORDNER"); return; }
            Uri baum = Uri.parse(b); String id = mitPfad(baumId());
            if ("ablage".equals(call.getString("welcher"))) {
                try { if (ablage().istOrdner(APP_ORDNER) && id.contains(":")) id = id + (id.endsWith(":") ? "" : "/") + APP_ORDNER; }
                catch (IOException e) { /* dann der Tresorordner selbst */ }
            }
            Intent intent = new Intent(Intent.ACTION_VIEW)
                .setDataAndType(android.provider.DocumentsContract.buildDocumentUriUsingTree(baum, id), android.provider.DocumentsContract.Document.MIME_TYPE_DIR)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            try { getActivity().startActivity(intent); call.resolve(); }
            catch (android.content.ActivityNotFoundException keine) { call.reject("KEIN_DATEIEN_PROGRAMM"); }
            catch (SecurityException verweigert) { call.reject("TRESOR_NICHT_VERFUEGBAR"); }
        });
    }
    private static final String APP_ORDNER = "BookLedgerPro";
    /** „In ‹App› öffnen“ (Tresorordner-Ansicht, Schritt 3): startet die andere Pro-App. Feste Liste, kein Paket aus der Seite;
     *  übergeben wird höchstens ein geprüfter Auftrag „oeffnen“ als String-Extra fp_oeffnen (Bausitzung J: z. B. welche Mail,
     *  {@link AppAufruf}); ohne Auftrag nur der Start. Ohne installierte App: APP_FEHLT. */
    private static final Map<String, String[]> PRO_APPS = new HashMap<>();
    static {
        // Vertrag Sitzung I (09.12.2026): zuerst die veröffentlichte Fassung (Kanal public, Paket .preview), sonst die Bau-Fassung.
        PRO_APPS.put(Fach.PRIVATE_BRAIN_APP, new String[] { "de.familyprojekt.privatebrain.pro.preview", "de.familyprojekt.privatebrain.pro" });
        PRO_APPS.put(Fach.WORKFLOW_PDF_APP, new String[] { "de.familyprojekt.workflowpdf.pro" });
    }
    @PluginMethod public void appOeffnen(PluginCall call) {
        String[] pakete = PRO_APPS.get(call.getString("app", ""));
        if (pakete == null) { call.reject("APP_UNBEKANNT"); return; }
        String auftrag;
        try { auftrag = AppAufruf.pruefen(call.getString("oeffnen", "")); }
        catch (IOException e) { call.reject("APP_AUFTRAG_UNGUELTIG"); return; }
        for (String paket : pakete) {
            Intent start = getContext().getPackageManager().getLaunchIntentForPackage(paket);
            if (start == null) continue;
            if (auftrag != null) start.putExtra(AppAufruf.EXTRA, auftrag);
            try { getActivity().startActivity(start.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); call.resolve(); return; }
            catch (android.content.ActivityNotFoundException weg) { /* nächstes Paket */ }
        }
        call.reject("APP_FEHLT");
    }

    /** „Mit Workflow PDF scannen“ (Pro-Umbau 6): erst der Intent SCANNEN (Scanner geht sofort auf), sonst — ältere Workflow PDF Pro
     *  ohne diesen Intent — die App normal starten. Ohne installierte App: APP_FEHLT. Antwort { weg: "direkt" | "app" }. */
    @PluginMethod public void scanStarten(PluginCall call) {
        Intent direkt = new Intent(ScanAufruf.AKTION).setPackage(ScanAufruf.PAKET)
            .putExtra(ScanAufruf.EXTRA_VON, ScanAufruf.VON).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        boolean hatDirekt = direkt.resolveActivity(getContext().getPackageManager()) != null;
        Intent start = getContext().getPackageManager().getLaunchIntentForPackage(ScanAufruf.PAKET);
        String weg = ScanAufruf.weg(hatDirekt, start != null);
        if (weg == null) { call.reject("APP_FEHLT"); return; }
        try {
            getActivity().startActivity("direkt".equals(weg) ? direkt : start.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            call.resolve(new JSObject().put("weg", weg));
        } catch (android.content.ActivityNotFoundException fehlt) { call.reject("APP_FEHLT"); }
    }

    // ---------- Ordner wählen ----------
    @PluginMethod public void ordnerWaehlen(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION
            | Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION | Intent.FLAG_GRANT_PREFIX_URI_PERMISSION);
        startActivityForResult(call, i, "gewaehlt");
    }
    @ActivityCallback private void gewaehlt(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null || data.getData() == null) { call.resolve(new JSObject().put("gewaehlt", false)); return; }
        Uri baum = data.getData();
        worker.submit(call, () -> {
            try {
                getContext().getContentResolver().takePersistableUriPermission(baum, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                schliessen();
                String name = baum.getLastPathSegment() == null ? "" : baum.getLastPathSegment();
                if (name.contains(":")) name = name.substring(name.indexOf(':') + 1);
                // Ein anderer Ordner: der gemerkte Schlüssel gehört zum alten und wird vergessen.
                if (!prefs().edit().putString("baum", baum.toString()).putString("name", name).remove("pfad").remove("merken").remove("kennung").commit()) throw new IOException("TRESOR_NICHT_VERFUEGBAR");
                ablage = null;
                call.resolve(zustandJetzt());
            } catch (Exception e) { call.reject(code(e)); }
        });
    }

    // ---------- „Tresor einrichten – nur Speicher wählen“ (Klaus 2026-11-04) ----------
    // Speicher wählen → Hauptordner am Inhalt finden oder anlegen (Name frei, Vorschlag „Family-Projekt“) → EIN Passwort-Fenster.
    // Logik in TresorEinrichtung (JUnit); hier nur Ordnerwahl und Fenster. Bis zur Bestätigung ist nichts geschrieben.
    @PluginMethod public void tresorEinrichten(PluginCall call) {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION
            | Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION | Intent.FLAG_GRANT_PREFIX_URI_PERMISSION);
        startActivityForResult(call, i, "einrichtenGewaehlt");
    }
    private static JSObject abgebrochen() { return new JSObject().put("abgebrochen", true); }
    @ActivityCallback private void einrichtenGewaehlt(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null || data.getData() == null) { call.resolve(abgebrochen()); return; }
        Uri baum = data.getData();
        boolean merken = Boolean.TRUE.equals(call.getBoolean("merken", false));
        worker.submit(call, () -> {
            try {
                int f = Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
                if ((data.getFlags() & f) != f) throw new IOException("TRESOR_NICHT_VERFUEGBAR");
                getContext().getContentResolver().takePersistableUriPermission(baum, f);
                SafAblage s = new SafAblage(getContext().getContentResolver(), baum);
                String id = android.provider.DocumentsContract.getTreeDocumentId(baum);
                final Hauptordner.Ergebnis e = pruefenOderZurueck(s, id, baum);
                // Ein Arbeitsplatz (Klaus 2026-12-03): der Nutzer wählt nur den Speicher; der Hauptordner heißt fest „Family_Projekt_de“.
                // Nur wenn dieser Name dort schon mit fremdem Inhalt belegt ist, fragt die App nach einem anderen Namen.
                final String fest = Hauptordner.ANLEGEN_DARIN.equals(e.art) ? TresorEinrichtung.festerName(s) : null;
                if (Hauptordner.ANLEGEN_DARIN.equals(e.art) && fest == null) getActivity().runOnUiThread(() -> einrichtenName(call, baum, s, e, merken, true));
                else getActivity().runOnUiThread(() -> einrichtenPasswort(call, baum, s, e, fest, merken));
            } catch (Exception e) { call.reject(code(e)); }
        });
    }
    /** Abgewiesene Wahl behält keine Freigabe – außer ein Teil der App benutzt den Ordner (Befund Private Brain Pro 1.0.67). */
    private Hauptordner.Ergebnis pruefenOderZurueck(SafAblage s, String id, Uri baum) throws IOException {
        try { return TresorEinrichtung.pruefen(s, id); }
        catch (IOException abgewiesen) { Freigaben.zurueckgeben(getContext(), baum); throw abgewiesen; }
    }
    private LinearLayout kasten(Context c) {
        LinearLayout box = new LinearLayout(c); box.setOrientation(LinearLayout.VERTICAL);
        int rand = (int) (20 * c.getResources().getDisplayMetrics().density); box.setPadding(rand, rand / 2, rand, 0);
        return box;
    }
    private static final String NAME_GEHT_NICHT = "Dieser Name geht nicht (keine Zeichen wie / \\ : * ? \" < > |, nicht der Name eines Fachs, kein Ordner mit Inhalt). Bitte anderen Namen.";
    /** Name des neuen Hauptordners, nur wenn im Speicher schon anderes liegt. UI-Thread. */
    private void einrichtenName(PluginCall call, Uri baum, SafAblage s, Hauptordner.Ergebnis e, boolean merken, boolean falsch) {
        Context c = getActivity(); LinearLayout box = kasten(c);
        TextView hilfe = new TextView(c); hilfe.setText("Im gewählten Speicher ist der Name „" + TresorEinrichtung.HAUPTORDNER + "“ (oder der eingegebene) schon mit anderem Inhalt belegt. Bitte einen anderen Namen für den Ordner aller Pro-Apps:"); box.addView(hilfe);
        EditText feld = new EditText(c); feld.setSingleLine(true); feld.setText(falsch ? "" : TresorEinrichtung.HAUPTORDNER); feld.selectAll(); box.addView(feld);
        TextView status = new TextView(c); box.addView(status);
        AlertDialog d = new AlertDialog.Builder(c).setTitle("Neuer Tresor-Hauptordner").setView(box)
            .setNegativeButton("Abbrechen", (x, w) -> call.resolve(abgebrochen())).setPositiveButton("Weiter", null).create();
        d.setOnCancelListener(x -> call.resolve(abgebrochen()));
        d.show(); // erst zeigen, im selben Zug den Knopf belegen: über setOnShowListener schloss ein Tipp dazwischen das Fenster ohne Antwort
        d.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v -> {
            String n;
            try { n = Hauptordner.name(feld.getText().toString()); } catch (IOException ungueltig) { status.setText(NAME_GEHT_NICHT); return; }
            d.dismiss();
            worker.submit(call, () -> {
                try {
                    boolean belegt = s.gibtEs(n) && (!s.istOrdner(n) || !s.liste(n).isEmpty());
                    getActivity().runOnUiThread(() -> { if (belegt) { einrichtenName(call, baum, s, e, merken, true); } else einrichtenPasswort(call, baum, s, e, n, merken); });
                } catch (Exception f) { call.reject(code(f)); }
            });
        });
        feld.requestFocus();
    }
    /** EIN Passwort-Fenster. Gefunden: Passwort des Tresors (falsch → neu versuchen). Neu: zweimal + Bestätigung. UI-Thread. */
    private void einrichtenPasswort(PluginCall call, Uri baum, SafAblage s, Hauptordner.Ergebnis e, String name, boolean merkenVorgabe) {
        boolean neu = !e.gefunden();
        Context c = getActivity(); LinearLayout box = kasten(c);
        String zeige = e.gefunden() ? (e.pfad.isEmpty() ? "der gewählte Ordner" : e.pfad) : name == null ? "der gewählte Ordner" : name;
        TextView ort = new TextView(c); ort.setText((neu ? "Neu: " : "Gefunden: ") + zeige); box.addView(ort);
        TextView hilfe = new TextView(c);
        hilfe.setText(neu ? "Ein Passwort für den neuen gemeinsamen Tresor aller Pro-Apps. Es verlässt das Gerät nie. Mindestens 10 Zeichen."
            : "Das Passwort dieses Tresors (dasselbe wie in den anderen Pro-Apps). Es wird kein neuer Tresor angelegt.");
        box.addView(hilfe);
        EditText eins = new EditText(c), zwei = new EditText(c);
        for (EditText f : new EditText[] {eins, zwei}) f.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        eins.setHint("Passwort"); zwei.setHint("Passwort wiederholen");
        box.addView(eins); if (neu) box.addView(zwei);
        CheckBox notiert = new CheckBox(c); notiert.setText("Ich habe das Passwort sicher notiert. Ohne Passwort kann niemand die Dateien wieder lesen.");
        if (neu) box.addView(notiert);
        CheckBox merken = new CheckBox(c); merken.setText("Auf diesem Gerät merken"); merken.setChecked(merkenVorgabe); box.addView(merken);
        TextView status = new TextView(c); box.addView(status);
        android.widget.ScrollView scroll = new android.widget.ScrollView(c); scroll.addView(box);
        Runnable leeren = () -> { eins.getText().clear(); zwei.getText().clear(); };
        AlertDialog d = new AlertDialog.Builder(c).setTitle(neu ? "Tresor einrichten" : "Tresor öffnen").setView(scroll)
            .setNegativeButton("Abbrechen", (x, w) -> { leeren.run(); call.resolve(abgebrochen()); })
            .setPositiveButton(neu ? "Einrichten" : "Öffnen", null).create();
        d.setOnCancelListener(x -> { leeren.run(); call.resolve(abgebrochen()); });
        d.show(); // wie oben: Knopf im selben Zug belegen
        d.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v -> {
            String p = Normalizer.normalize(eins.getText(), Normalizer.Form.NFC);
            if (neu && (p.codePointCount(0, p.length()) < TresorOrdner.MIN_PASSWORT || !p.equals(Normalizer.normalize(zwei.getText(), Normalizer.Form.NFC)) || !notiert.isChecked())) {
                status.setText("Bitte mindestens 10 Zeichen, zweimal gleich, und das Notieren bestätigen."); return;
            }
            boolean behalten = merken.isChecked();
            leeren.run(); d.setCancelable(false);
            d.getButton(AlertDialog.BUTTON_POSITIVE).setEnabled(false); d.getButton(AlertDialog.BUTTON_NEGATIVE).setEnabled(false);
            status.setText(neu ? "Tresor wird angelegt …" : "Passwort wird geprüft …");
            worker.submit(call, () -> {
                try {
                    TresorEinrichtung.Ergebnis r = TresorEinrichtung.einrichten(s, e, name, p);
                    String ordner = baum.getLastPathSegment() == null ? "" : baum.getLastPathSegment();
                    if (ordner.contains(":")) ordner = ordner.substring(ordner.indexOf(':') + 1);
                    if (!r.pfad.isEmpty()) ordner = ordner.isEmpty() ? r.pfad : ordner + "/" + r.pfad;
                    if (!prefs().edit().putString("baum", baum.toString()).putString("pfad", r.pfad).putString("name", ordner)
                        .remove("merken").remove("kennung").commit()) { r.tresor.close(); throw new IOException("TRESOR_NICHT_VERFUEGBAR"); }
                    ablage = null;
                    uebernehmen(r.tresor, behalten);
                    JSObject z = zustandJetzt().put("angelegt", r.angelegt);
                    getActivity().runOnUiThread(() -> { d.dismiss(); call.resolve(z); });
                } catch (Exception f) {
                    String k = code(f);
                    if (!neu && "TRESOR_PASSWORT_FALSCH".equals(k)) getActivity().runOnUiThread(() -> {
                        status.setText(passtNicht(f));
                        d.setCancelable(true); d.getButton(AlertDialog.BUTTON_POSITIVE).setEnabled(true); d.getButton(AlertDialog.BUTTON_NEGATIVE).setEnabled(true);
                    });
                    else { getActivity().runOnUiThread(d::dismiss); call.reject(k); }
                }
            });
        });
        eins.requestFocus();
    }

    // ---------- Passwort-Dialog (nur nativ) ----------
    private interface MitPasswort { void mit(Editable eins, Editable zwei) throws Exception; }

    private void dialog(PluginCall call, String titel, String text, boolean zweimal, MitPasswort weiter) {
        getActivity().runOnUiThread(() -> {
            Context c = getActivity();
            LinearLayout box = new LinearLayout(c);
            box.setOrientation(LinearLayout.VERTICAL);
            int rand = (int) (20 * c.getResources().getDisplayMetrics().density);
            box.setPadding(rand, rand / 2, rand, 0);
            if (text != null) { TextView t = new TextView(c); t.setText(text); box.addView(t); }
            EditText eins = new EditText(c), zwei = new EditText(c);
            for (EditText e : new EditText[] {eins, zwei}) e.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
            eins.setHint("Passwort (mindestens 10 Zeichen)");
            box.addView(eins);
            if (zweimal) { zwei.setHint("Passwort wiederholen"); box.addView(zwei); }
            TextView status = new TextView(c); box.addView(status);
            AlertDialog d = new AlertDialog.Builder(c).setTitle(titel).setView(box).setPositiveButton("OK", null)
                .setNegativeButton("Abbrechen", (x, w) -> call.resolve(abgebrochen())).create();
            d.setOnCancelListener(x -> call.resolve(abgebrochen()));
            Runnable leeren = () -> { eins.getText().clear(); zwei.getText().clear(); };
            d.show(); // wie oben: Knopf im selben Zug belegen
            d.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v -> {
                d.setCancelable(false);
                d.getButton(AlertDialog.BUTTON_POSITIVE).setEnabled(false); d.getButton(AlertDialog.BUTTON_NEGATIVE).setEnabled(false);
                worker.submit(call, () -> {
                    try { weiter.mit(eins.getText(), zweimal ? zwei.getText() : null); getActivity().runOnUiThread(() -> { leeren.run(); d.dismiss(); }); }
                    catch (Exception e) {
                        // Falsches Passwort: neuer Versuch im selben Fenster (wie beim Einrichten); alles andere beendet die Anfrage.
                        if (!zweimal && "TRESOR_PASSWORT_FALSCH".equals(code(e))) getActivity().runOnUiThread(() -> {
                            leeren.run(); status.setText(passtNicht(e)); d.setCancelable(true);
                            d.getButton(AlertDialog.BUTTON_POSITIVE).setEnabled(true); d.getButton(AlertDialog.BUTTON_NEGATIVE).setEnabled(true);
                        });
                        else { getActivity().runOnUiThread(() -> { leeren.run(); d.dismiss(); }); call.reject(code(e)); }
                    }
                });
            });
        });
    }
    private static final String PASST_NICHT = "Das Passwort passt nicht zu diesem Tresor. Es wurde nichts verändert. Bitte erneut eingeben.";
    private static final String HALBER_PLATZ = " Außerdem ist im Tresor ein Passwort-Platz unlesbar (Schreiben abgebrochen). Bist du sicher, dass das Passwort stimmt, versuche das vorherige oder den Ersatzschlüssel.";
    private static String passtNicht(Exception e) { return PASST_NICHT + (TresorOrdner.PasswortFalsch.mitHalbemPlatz(e) ? HALBER_PLATZ : ""); }
    private static void gleich(Editable a, Editable b) throws IOException {
        if (b == null) return;
        String x = Normalizer.normalize(a, Normalizer.Form.NFC), y = Normalizer.normalize(b, Normalizer.Form.NFC);
        if (!x.equals(y)) throw new IOException("TRESOR_PASSWORT_UNGLEICH");
    }

    @PluginMethod public void anlegen(PluginCall call) {
        boolean merken = Boolean.TRUE.equals(call.getBoolean("merken", false));
        worker.submit(call, () -> {
            try {
                Ablage a = ablage();
                if (TresorOrdner.vorhanden(a)) throw new IOException("TRESOR_DA");
                if (a.gibtEs("tresor.json")) throw new IOException("TRESOR_ORDNER_IST_FACH");
            } catch (Exception e) { call.reject(code(e)); return; }
            dialog(call, "Tresorordner anlegen", "Ein Passwort für alle Pro-Apps. Es verlässt das Gerät nie.", true, (p1, p2) -> {
                gleich(p1, p2);
                TresorOrdner t = TresorOrdner.anlegen(ablage(), APP, p1);
                uebernehmen(t, merken);
                t.fachAnlegen(Fach.EINGANG_BOOKLEDGER.slug);
                call.resolve(zustandJetzt());
            });
        });
    }

    @PluginMethod public void entsperren(PluginCall call) {
        boolean merken = Boolean.TRUE.equals(call.getBoolean("merken", false));
        dialog(call, "Tresorordner entsperren", null, false, (p1, p2) -> {
            TresorOrdner t = TresorOrdner.oeffnen(ablage(), APP, p1);
            uebernehmen(t, merken);
            call.resolve(zustandJetzt());
        });
    }

    @PluginMethod public void passwortAendern(PluginCall call) {
        if (offen == null) { call.reject("TRESOR_GESPERRT"); return; }
        dialog(call, "Neues Passwort", "Gilt für alle Pro-Apps in diesem Ordner.", true, (p1, p2) -> {
            gleich(p1, p2);
            if (offen == null) throw new IOException("TRESOR_GESPERRT");
            offen.passwortAendern(p1);
            antworten(call, new JSObject().put("geaendert", true));
        });
    }

    @PluginMethod public void wiederherstellen(PluginCall call) {
        List<String> teile = new ArrayList<>();
        try { for (Object o : call.getArray("teile").toList()) teile.add(String.valueOf(o)); }
        catch (Exception e) { call.reject("TRESOR_ERSATZ_INCOMPLETE"); return; }
        dialog(call, "Neues Passwort setzen", "Die Ersatzschlüssel stimmen, wenn das neue Passwort angenommen wird.", true, (p1, p2) -> {
            gleich(p1, p2);
            TresorOrdner t = TresorOrdner.wiederherstellen(ablage(), APP, teile, p1);
            uebernehmen(t, false);
            call.resolve(zustandJetzt());
        });
    }

    @PluginMethod public void ersatzErstellen(PluginCall call) {
        worker.submit(call, () -> {
            try {
                if (offen == null) throw new IOException("TRESOR_GESPERRT");
                JSArray teile = new JSArray();
                for (String t : offen.ersatzErstellen(5, 3)) teile.put(t);
                antworten(call, new JSObject().put("teile", teile).put("n", 5).put("k", 3));
            } catch (Exception e) { call.reject(code(e)); }
        });
    }

    @PluginMethod public void sperren(PluginCall call) {
        boolean vergessen = Boolean.TRUE.equals(call.getBoolean("vergessen", false));
        worker.submit(call, () -> {
            schliessen();
            vonHandGesperrt = true;
            if (vergessen) prefs().edit().remove("merken").remove("kennung").commit();
            try { call.resolve(zustandJetzt()); } catch (Exception e) { call.reject(code(e)); }
        });
    }

    /** Haken „Entsperrt lassen“ (Klaus 08.12.: ein Haken statt „Auf diesem Gerät vergessen“, gesperrt wie offen an derselben Stelle).
     *  an: den offenen Tresor auf diesem Gerät merken. aus: das Gemerkte löschen – der Tresor bleibt jetzt offen und fragt erst beim nächsten Start. */
    @PluginMethod public void entsperrtLassen(PluginCall call) {
        boolean an = Boolean.TRUE.equals(call.getBoolean("an", false));
        worker.submit(call, () -> {
            try {
                if (an) { if (offen == null) throw new IOException("TRESOR_GESPERRT"); merken(offen); }
                else prefs().edit().remove("merken").remove("kennung").commit();
                call.resolve(zustandJetzt());
            } catch (Exception e) { call.reject(code(e)); }
        });
    }

    private void uebernehmen(TresorOrdner t, boolean merken) throws Exception {
        schliessen();
        vonHandGesperrt = false;
        offen = t;
        offen.heilenErlauben(); // jede Antwort trägt die Hinweise (mitHinweisen), die Oberfläche zeigt sie
        if (merken) merken(t);
        fachProblem = TresorEinrichtung.eigenesFach(t);
    }
    private void schliessen() {
        for (InputStream in : lesen.values()) try { in.close(); } catch (IOException ignoriert) { }
        lesen.clear();
        for (Ablegen a : ablegen.values()) a.datei.delete();
        ablegen.clear();
        if (offen != null) offen.close();
        offen = null; fachProblem = "";
    }

    // ---------- Gerät merkt sich den Hauptschlüssel (Android-Schlüsselspeicher) ----------
    private SecretKey geraeteSchluessel(boolean anlegen) throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore"); ks.load(null);
        if (ks.containsAlias(ALIAS)) return (SecretKey) ks.getKey(ALIAS, null);
        if (!anlegen) return null;
        KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        g.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build());
        return g.generateKey();
    }
    private static byte[] geraetAad(String id) { return ("familyprojekt-tresorordner|" + id + "|geraet|" + APP).getBytes(java.nio.charset.StandardCharsets.UTF_8); }
    private void merken(TresorOrdner t) throws Exception {
        byte[] haupt = t.hauptschluesselKopie();
        try {
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.ENCRYPT_MODE, geraeteSchluessel(true));
            c.updateAAD(geraetAad(t.id()));
            byte[] zu = c.doFinal(haupt), wert = new byte[12 + zu.length];
            System.arraycopy(c.getIV(), 0, wert, 0, 12); System.arraycopy(zu, 0, wert, 12, zu.length);
            if (!prefs().edit().putString("merken", Base64.encodeToString(wert, Base64.NO_WRAP)).putString("kennung", t.id()).commit()) throw new IOException("TRESOR_NICHT_VERFUEGBAR");
        } finally { Arrays.fill(haupt, (byte) 0); }
    }
    private void entsperrenGemerkt() {
        byte[] haupt = null;
        try {
            Ablage a = ablage();
            String id = TresorOrdner.kennung(a);
            if (!id.equals(prefs().getString("kennung", ""))) return;
            byte[] wert = Base64.decode(prefs().getString("merken", ""), Base64.NO_WRAP);
            SecretKey k = geraeteSchluessel(false);
            if (k == null || wert.length != 12 + 32 + 16) return;
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE, k, new GCMParameterSpec(128, wert, 0, 12));
            c.updateAAD(geraetAad(id));
            haupt = c.doFinal(wert, 12, wert.length - 12);
            offen = TresorOrdner.mitHauptschluessel(a, APP, haupt);
            offen.heilenErlauben(); // jede Antwort trägt die Hinweise (mitHinweisen), die Oberfläche zeigt sie
            try { fachProblem = TresorEinrichtung.eigenesFach(offen); } catch (IOException spaeter) { fachProblem = ""; /* Speicher gerade weg: offen bleibt offen */ }
        } catch (Exception e) {
            // Gemerkter Schlüssel passt nicht mehr (anderer Ordner, Passwort/Ersatz neu): dann von Hand entsperren.
            offen = null;
        } finally { if (haupt != null) Arrays.fill(haupt, (byte) 0); }
    }

    // ---------- Ablegen in Stücken (eigenes Fach, Eingangsfach) ----------
    @PluginMethod public void ablegenBeginnen(PluginCall call) {
        worker.submit(call, () -> {
            try {
                if (offen == null) throw new IOException("TRESOR_GESPERRT");
                Ablegen a = new Ablegen();
                a.fach = call.getString("fach", Fach.BOOKLEDGER.slug);
                if (!Fach.nachSlug(a.fach).darfSchreiben(APP)) throw new IOException("TRESOR_FACH_FREMD");
                a.unterordner = call.getString("unterordner", "");
                a.name = NativeUtil.filename(call.getString("name"));
                a.art = NativeUtil.mime(call.getString("art"));
                a.auszug = call.getString("auszug", "");
                a.datum = NativeUtil.integer(call.getData().opt("datum"));
                a.uebergabe = call.getData().optJSONObject("uebergabe");
                if (a.uebergabe != null) {
                    uebergaben(a.uebergabe.optString("vaultId"));
                    a.fach = Uebergaben.eingang(a.uebergabe.optString("ziel")).slug;
                    a.name = call.getString("name", ""); a.art = call.getString("art", "");
                }
                File ordner = new File(getContext().getCacheDir(), "tresor-ablegen");
                if (!ordner.isDirectory() && !ordner.mkdirs()) throw new IOException("TRESOR_NICHT_VERFUEGBAR");
                a.datei = File.createTempFile("ablegen-", ".tmp", ordner);
                String ticket = UUID.randomUUID().toString();
                ablegen.put(ticket, a);
                antworten(call, new JSObject().put("ticket", ticket));
            } catch (Exception e) { call.reject(code(e)); }
        });
    }
    @PluginMethod public void ablegenTeil(PluginCall call) {
        worker.submit(call, () -> {
            try {
                Ablegen a = ablegen.get(call.getString("ticket"));
                if (a == null) throw new IOException("TRESOR_UEBERGABE_UNGUELTIG");
                byte[] b = Base64.decode(call.getString("data", ""), Base64.DEFAULT);
                if (a.groesse + b.length > (a.uebergabe != null ? Uebergaben.MAX_BYTES : 1L << 30)) throw new IOException("TRESOR_DATEI_ZU_GROSS");
                try (FileOutputStream out = new FileOutputStream(a.datei, true)) { out.write(b); }
                a.groesse += b.length;
                antworten(call, new JSObject().put("groesse", a.groesse));
            } catch (Exception e) { call.reject(code(e)); }
        });
    }
    @PluginMethod public void ablegenFertig(PluginCall call) {
        worker.submit(call, () -> {
            Ablegen a = ablegen.remove(call.getString("ticket"));
            try {
                if (a == null) throw new IOException("TRESOR_UEBERGABE_UNGUELTIG");
                if (offen == null) throw new IOException("TRESOR_GESPERRT");
                Eintrag e;
                try (InputStream in = new FileInputStream(a.datei)) {
                    JSONObject m = a.uebergabe;
                    e = m == null ? offen.ablegen(a.fach, a.unterordner, a.name, a.art, a.datum, in, a.auszug)
                        : uebergaben(m.optString("vaultId")).senden(m.optString("ziel"), m.optString("id"), m.optString("dokumentId"), m.optString("bezug", null), a.name, a.art, in);
                }
                antworten(call, new JSObject(new JSONObject(e.alsMap()).toString()));
            } catch (Exception e) { call.reject(code(e)); }
            finally { if (a != null) a.datei.delete(); }
        });
    }
    @PluginMethod public void ablegenAbbrechen(PluginCall call) {
        worker.submit(call, () -> { Ablegen a = ablegen.remove(call.getString("ticket")); if (a != null) a.datei.delete(); try { antworten(call, new JSObject()); } catch (Exception e) { call.reject(code(e)); } });
    }

    // ---------- Lesen: Verzeichnis, Dateien, Marken ----------
    @PluginMethod public void verzeichnis(PluginCall call) {
        worker.submit(call, () -> {
            try {
                if (offen == null) throw new IOException("TRESOR_GESPERRT");
                String fach = call.getString("fach");
                JSArray liste = new JSArray();
                for (Eintrag e : offen.verzeichnis(fach)) liste.put(new JSONObject(e.alsMap()));
                JSArray marken = new JSArray();
                for (String m : offen.marken(fach)) marken.put(m);
                antworten(call, new JSObject().put("eintraege", liste).put("marken", marken));
            } catch (Exception e) { call.reject(code(e)); }
        });
    }
    @PluginMethod public void lesenOeffnen(PluginCall call) {
        worker.submit(call, () -> {
            try {
                if (offen == null) throw new IOException("TRESOR_GESPERRT");
                String fach = call.getString("fach"), id = call.getString("id");
                Eintrag gefunden = null;
                for (Eintrag e : offen.verzeichnis(fach)) if (e.id.equals(id)) gefunden = e;
                if (gefunden == null) throw new IOException("TRESOR_EINTRAG_FEHLT");
                String ticket = UUID.randomUUID().toString();
                lesen.put(ticket, offen.oeffnen(fach, gefunden));
                antworten(call, new JSObject().put("ticket", ticket).put("groesse", gefunden.groesse).put("name", gefunden.name).put("art", gefunden.art));
            } catch (Exception e) { call.reject(code(e)); }
        });
    }
    @PluginMethod public void lesenTeil(PluginCall call) {
        worker.submit(call, () -> {
            String ticket = call.getString("ticket");
            InputStream in = lesen.get(ticket);
            try {
                if (in == null) throw new IOException("TRESOR_UEBERGABE_UNGUELTIG");
                byte[] puffer = new byte[NativeUtil.CHUNK];
                int n = 0, r;
                while (n < puffer.length && (r = in.read(puffer, n, puffer.length - n)) != -1) n += r;
                boolean fertig = n < puffer.length;
                if (fertig) { lesen.remove(ticket); in.close(); }
                antworten(call, new JSObject().put("data", Base64.encodeToString(puffer, 0, n, Base64.NO_WRAP)).put("fertig", fertig));
            } catch (Exception e) {
                lesen.remove(ticket);
                if (in != null) try { in.close(); } catch (IOException ignoriert) { }
                call.reject(code(e));
            }
        });
    }
    @PluginMethod public void markieren(PluginCall call) {
        worker.submit(call, () -> {
            try {
                if (offen == null) throw new IOException("TRESOR_GESPERRT");
                offen.markeSetzen(call.getString("fach"), call.getString("id"));
                antworten(call, new JSObject());
            } catch (Exception e) { call.reject(code(e)); }
        });
    }

    private Uebergaben uebergaben(String id) throws IOException {
        if (offen == null) throw new IOException("TRESOR_GESPERRT");
        if (id.isEmpty() || !id.equals(offen.id()) || !id.equals(TresorOrdner.kennung(ablage()))) throw new IOException("TRESOR_UEBERGABE_FREMD");
        if (ablage().gibtEs(de.familyprojekt.tresor.Umzug.VERMERK)) throw new IOException("TRESOR_UMGEZOGEN");
        return new Uebergaben(offen);
    }
    @PluginMethod public void uebergabeBeschreibung(PluginCall call) {
        worker.submit(call, () -> { try { antworten(call, new JSObject(new JSONObject(uebergaben(call.getString("vaultId", "")).beschreibung(call.getString("entryId", ""))).toString())); } catch (Exception e) { call.reject(code(e)); } });
    }
    @PluginMethod public void uebergabeQuittieren(PluginCall call) {
        worker.submit(call, () -> { try { uebergaben(call.getString("vaultId", "")).quittieren(call.getString("entryId", ""), call.getString("sha256", "")); antworten(call, new JSObject().put("stand", "im-eingang")); } catch (Exception e) { call.reject(code(e)); } });
    }
    @PluginMethod public void uebergabeStand(PluginCall call) {
        worker.submit(call, () -> { try { antworten(call, new JSObject().put("bestaetigt", uebergaben(call.getString("vaultId", "")).bestaetigt(call.getString("ziel", ""), call.getString("entryId", "")))); } catch (Exception e) { call.reject(code(e)); } });
    }
    /** „Dateien ohne Eintrag suchen“: nur in Übergabefächern, in denen ein eigener Stand unlesbar war oder ist. Nur nennen, nie löschen. */
    @PluginMethod public void ohneEintrag(PluginCall call) {
        worker.submit(call, () -> {
            try {
                uebergaben(call.getString("vaultId", ""));
                JSArray items = new JSArray();
                for (String ziel : new String[] { Fach.FAMILIENAKTE_APP, Fach.WORKFLOW_PDF_APP, Fach.PRIVATE_BRAIN_APP }) {
                    Fach f = Uebergaben.eingang(ziel);
                    if (!offen.fachBekannt(f.slug) || !offen.hatBeiseite(f.slug)) continue;
                    for (Map<String, Object> m : offen.ohneEintrag(f.slug)) items.put(new JSONObject(m).put("ziel", ziel).put("ordner", f.ordner));
                }
                antworten(call, new JSObject().put("items", items));
            } catch (Exception e) { call.reject(code(e)); }
        });
    }
    // ---------- „Wohin sicherst du?“ (Klaus 2026-12-03, Plan „Ein Arbeitsplatz, zwei Fragen“) ----------
    // Der Nutzer wählt nur den Speicher; die App legt darin den festen Ordner „BookLedgerPro Backup“ an (SicherungsOrt) und schreibt
    // jede Sicherung dorthin – nie überschrieben, nachgelesen. Der Inhalt ist die passwortverschlüsselte Sicherung der Seite (.blpr.json).
    @Override public void load() { Freigaben.modellwahlNachher(getContext()); }
    private SharedPreferences sicherungPrefs() { return getContext().getSharedPreferences(SicherungsOrt.PREFS, Context.MODE_PRIVATE); }
    private final Map<String, File> sicherungen = new HashMap<>();
    private static String sicherungCode(Exception e) {
        String m = e.getMessage();
        if (m != null && m.matches("(SICHERUNG|TRESOR)_[A-Z_]+")) return m;
        return e instanceof SecurityException || e instanceof java.io.FileNotFoundException ? "SICHERUNG_ORT_NICHT_ERREICHBAR" : "SICHERUNG_FEHLER";
    }
    private static String baumKennung(String uri) {
        try { return android.provider.DocumentsContract.getTreeDocumentId(Uri.parse(uri)); } catch (Exception keine) { return ""; }
    }
    private JSObject sicherungZustand() {
        SharedPreferences p = sicherungPrefs();
        String baum = p.getString("baum", null);
        JSObject o = new JSObject().put("gewaehlt", baum != null).put("ordnerName", SicherungsOrt.ORDNER);
        if (baum == null) return o;
        String kennung = baumKennung(baum), ordner = p.getString("ordner", SicherungsOrt.ORDNER), ort = p.getString("ort", "");
        String tresor = prefs().getString("baum", null);
        boolean frei = false;
        for (android.content.UriPermission u : getContext().getContentResolver().getPersistedUriPermissions()) frei |= u.getUri().toString().equals(baum) && u.isWritePermission();
        String sp = "primary".equals(SicherungsOrt.datentraeger(kennung)) ? "Gerät" : "Speicher " + SicherungsOrt.datentraeger(kennung);
        o.put("speicher", "primary".equals(SicherungsOrt.datentraeger(kennung)) ? "geraet" : "extern");
        o.put("pfad", sp + "/" + (ort.isEmpty() ? "" : ort + (ordner.isEmpty() ? "" : "/")) + ordner);
        o.put("gleicherDatentraeger", tresor != null && SicherungsOrt.gleicherDatentraeger(kennung, baumKennung(tresor))).put("erreichbar", frei);
        return o;
    }
    /** Eingesteckte Speicher (Gerät, SD-Karte, USB-SSD …) für je einen Knopf; ab Android 10 öffnet die Wahl direkt dort. */
    @PluginMethod public void speicherListe(PluginCall call) {
        JSArray liste = new JSArray();
        try {
            // Wo der Tresor liegt (Klaus' Gerätetest 08.12.: Tresor und Sicherung auf derselben SD-Karte): der Knopf wird markiert.
            String tresor = prefs().getString("baum", null);
            String tresorTraeger = tresor == null ? "" : SicherungsOrt.datentraeger(baumKennung(tresor));
            android.os.storage.StorageManager sm = (android.os.storage.StorageManager) getContext().getSystemService(Context.STORAGE_SERVICE);
            if (sm != null) for (android.os.storage.StorageVolume v : sm.getStorageVolumes()) {
                if (!android.os.Environment.MEDIA_MOUNTED.equals(v.getState())) continue;
                String id = v.isPrimary() ? "primary" : String.valueOf(v.getUuid());
                liste.put(new JSONObject().put("id", id).put("name", v.getDescription(getContext())).put("extern", !v.isPrimary())
                    .put("tresor", !tresorTraeger.isEmpty() && SicherungsOrt.gleicherDatentraeger(id + ":", tresorTraeger + ":")));
            }
        } catch (Exception keine) { /* dann ein allgemeiner Knopf */ }
        call.resolve(new JSObject().put("speicher", liste));
    }
    @PluginMethod public void sicherungsOrt(PluginCall call) { worker.submit(call, () -> call.resolve(sicherungZustand())); }
    @PluginMethod public void sicherungsOrtWaehlen(PluginCall call) {
        Intent i = null; String gewaehlt = call.getString("volume", "");
        if (android.os.Build.VERSION.SDK_INT >= 29 && !gewaehlt.isEmpty()) {
            android.os.storage.StorageManager sm = (android.os.storage.StorageManager) getContext().getSystemService(Context.STORAGE_SERVICE);
            if (sm != null) for (android.os.storage.StorageVolume v : sm.getStorageVolumes()) if (gewaehlt.equals(v.isPrimary() ? "primary" : String.valueOf(v.getUuid()))) i = v.createOpenDocumentTreeIntent();
        }
        if (i == null) i = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION | Intent.FLAG_GRANT_PREFIX_URI_PERMISSION);
        try { startActivityForResult(call, i, "sicherungsOrtGewaehlt"); } catch (Exception keine) { call.reject("SICHERUNG_WAHL_FEHLT"); }
    }
    @ActivityCallback private void sicherungsOrtGewaehlt(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null || data.getData() == null) { call.resolve(sicherungZustand().put("abgebrochen", true)); return; }
        Uri baum = data.getData(); int f = Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
        worker.submit(call, () -> {
            try {
                if (!"content".equals(baum.getScheme()) || (data.getFlags() & f) != f) throw new SecurityException();
                getContext().getContentResolver().takePersistableUriPermission(baum, f);
                SafAblage s = new SafAblage(getContext().getContentResolver(), baum);
                // Der Tresor selbst ist kein Sicherungsort. Die eben genommene Freigabe geht nur zurück, wenn sie niemand sonst braucht.
                if (SicherungsOrt.istTresor(s)) { Freigaben.zurueckgeben(getContext(), baum); throw new IOException("SICHERUNG_IM_TRESOR"); }
                String name = baum.getLastPathSegment() == null ? "" : baum.getLastPathSegment();
                if (name.contains(":")) name = name.substring(name.indexOf(':') + 1);
                if (name.contains("/")) name = name.substring(name.lastIndexOf('/') + 1);
                String ordner = SicherungsOrt.ordnerPfad(name);
                if (!ordner.isEmpty()) s.ordner(ordner);
                String alt = sicherungPrefs().getString("baum", null);
                if (!sicherungPrefs().edit().putString("baum", baum.toString()).putString("ordner", ordner).putString("ort", name).commit()) throw new IOException("SICHERUNG_ORT_NICHT_ERREICHBAR");
                // Befund Private Brain Pro 1.0.67: die alte Freigabe nur zurückgeben, wenn kein anderer Teil der App sie benutzt.
                if (alt != null && !alt.equals(baum.toString())) Freigaben.zurueckgeben(getContext(), Uri.parse(alt));
                call.resolve(sicherungZustand());
            } catch (Exception e) { String c = sicherungCode(e); call.reject(c, c); }
        });
    }
    @PluginMethod public void sicherungBeginnen(PluginCall call) {
        worker.submit(call, () -> {
            try {
                File dir = new File(getContext().getCacheDir(), "sicherung");
                if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("SICHERUNG_FEHLER");
                String ticket = UUID.randomUUID().toString();
                File datei = new File(dir, ticket);
                new FileOutputStream(datei).close();
                synchronized (sicherungen) { sicherungen.put(ticket, datei); }
                datei.deleteOnExit();
                sicherungNamen.put(ticket, NativeUtil.filename(call.getString("name", "Sicherung.blpr.json")));
                call.resolve(new JSObject().put("ticket", ticket));
            } catch (Exception e) { String c = sicherungCode(e); call.reject(c, c); }
        });
    }
    private final Map<String, String> sicherungNamen = new java.util.concurrent.ConcurrentHashMap<>();
    @PluginMethod public void sicherungTeil(PluginCall call) {
        worker.submit(call, () -> {
            File datei; synchronized (sicherungen) { datei = sicherungen.get(call.getString("ticket", "")); }
            try {
                if (datei == null) throw new IOException("SICHERUNG_FEHLER");
                byte[] b = Base64.decode(call.getString("data", ""), Base64.DEFAULT);
                try (FileOutputStream out = new FileOutputStream(datei, true)) { out.write(b); }
                call.resolve();
            } catch (Exception e) { String c = sicherungCode(e); call.reject(c, c); }
        });
    }
    @PluginMethod public void sicherungFertig(PluginCall call) {
        worker.submit(call, () -> {
            String ticket = call.getString("ticket", "");
            File datei; synchronized (sicherungen) { datei = sicherungen.remove(ticket); }
            String name = sicherungNamen.remove(ticket);
            try {
                if (datei == null || datei.length() == 0) throw new IOException("SICHERUNG_FEHLER");
                String baum = sicherungPrefs().getString("baum", null);
                if (baum == null) throw new IOException("SICHERUNG_KEIN_ORT");
                SafAblage s = new SafAblage(getContext().getContentResolver(), Uri.parse(baum));
                String frei = SicherungsOrt.speichern(s, sicherungPrefs().getString("ordner", SicherungsOrt.ORDNER), name == null ? "Sicherung.blpr.json" : name, datei);
                call.resolve(sicherungZustand().put("gespeichert", true).put("name", frei));
            } catch (Exception e) { String c = sicherungCode(e); call.reject(c, c); }
            finally { if (datei != null) datei.delete(); }
        });
    }
    @PluginMethod public void sicherungAbbrechen(PluginCall call) {
        File datei; String ticket = call.getString("ticket", "");
        synchronized (sicherungen) { datei = sicherungen.remove(ticket); }
        sicherungNamen.remove(ticket);
        if (datei != null) datei.delete();
        call.resolve();
    }
    /** Vor und nach der Wahl der Modellablage (src/ui/spracherkennung.js): schützt eine Freigabe, die Tresor oder Sicherung brauchen. */
    @PluginMethod public void modellwahlVorher(PluginCall call) { call.resolve(new JSObject().put("geschuetzt", Freigaben.modellwahlVorher(getContext()))); }
    @PluginMethod public void modellwahlNachher(PluginCall call) { Freigaben.modellwahlNachher(getContext()); call.resolve(new JSObject().put("fertig", true)); }

    @Override protected void handleOnDestroy() { worker.close(this::schliessen); }
}
