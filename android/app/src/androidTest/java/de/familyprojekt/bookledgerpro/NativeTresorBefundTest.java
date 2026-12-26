package de.familyprojekt.bookledgerpro;

import static org.junit.Assert.*;

import android.content.Context;
import android.net.Uri;
import android.os.SystemClock;
import android.provider.DocumentsContract;
import android.view.View;
import android.view.ViewGroup;
import android.view.inspector.WindowInspector;
import android.widget.EditText;
import android.widget.TextView;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.filters.SdkSuppress;
import androidx.test.platform.app.InstrumentationRegistry;
import de.familyprojekt.tresor.Eintrag;
import de.familyprojekt.tresor.SafAblage;
import de.familyprojekt.tresor.TresorOrdner;
import de.familyprojekt.tresor.Uebergaben;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.RandomAccessFile;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;

/**
 * Halber neuester Stand im Tresorordner, durch die ganze App (26.12.2026): echte Oberfläche in der WebView → Brücke → BlpTresorPlugin →
 * SafAblage → Androids Speicherzugriff (gestellter Speicher ProbeSpeicher). Passwort-Fenster mit falschem Passwort und halbem Platz, Fenster mit
 * dem Hinweis, Brief davor lesbar, erneutes Senden ohne Doppel. Gegenprobe mit der App ohne alleHinweise: tools/native/tresor-befund-geraet.sh.
 */
@RunWith(AndroidJUnit4.class)
@SdkSuppress(minSdkVersion = 29) // WindowInspector
public class NativeTresorBefundTest {
    private static final String KENNWORT = "Erfundenes Kennwort 1", KEIN_HINWEIS = "KEIN HINWEIS GEZEIGT";
    private final Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();
    private ActivityScenario<MainActivity> app;

    // ---------- Oberfläche ----------
    private String js(String ausdruck) throws Exception {
        AtomicReference<String> wert = new AtomicReference<>(); CountDownLatch da = new CountDownLatch(1);
        app.onActivity(a -> a.getBridge().getWebView().evaluateJavascript(ausdruck, r -> { wert.set(r); da.countDown(); }));
        assertTrue("WebView antwortet nicht: " + ausdruck, da.await(30, TimeUnit.SECONDS));
        return wert.get();
    }
    private void warteJs(String bedingung, String sonst) throws Exception {
        for (long ende = SystemClock.uptimeMillis() + 60000; SystemClock.uptimeMillis() < ende; SystemClock.sleep(250)) if ("true".equals(js("!!(" + bedingung + ")"))) return;
        fail(sonst);
    }
    private void starten(String versprechen) throws Exception {
        js("window.__r=null;(" + versprechen + ").then(function(r){window.__r=JSON.stringify(r||{})},function(e){window.__r=JSON.stringify({fehler:String(e&&e.message||e)})});0");
    }
    private JSONObject antwort() throws Exception {
        warteJs("window.__r", "keine Antwort der Brücke");
        return new JSONObject((String) new org.json.JSONTokener(js("window.__r")).nextValue());
    }
    private JSONObject ruf(String versprechen) throws Exception { starten(versprechen); return antwort(); }

    // ---------- Passwort-Fenster ----------
    private static <T extends View> T finde(View v, Class<T> art, String text) {
        if (art.isInstance(v) && v.isShown() && (text == null || (v instanceof TextView && ((TextView) v).getText().toString().contains(text)))) return art.cast(v);
        if (v instanceof ViewGroup) for (int i = 0; i < ((ViewGroup) v).getChildCount(); i++) { T t = finde(((ViewGroup) v).getChildAt(i), art, text); if (t != null) return t; }
        return null;
    }
    private interface Tun { boolean mit(View fenster); }
    /** Führt etwas im Passwort-Fenster aus, sobald es geht. Ohne Pause zwischen den Blicken: Der erste Tipp trifft das Fenster im selben Augenblick, in dem es erscheint. */
    private void imFenster(String was, Tun tun) {
        boolean[] gut = { false };
        for (long ende = SystemClock.uptimeMillis() + 60000; !gut[0] && SystemClock.uptimeMillis() < ende; )
            InstrumentationRegistry.getInstrumentation().runOnMainSync(() -> { for (View w : WindowInspector.getGlobalWindowViews()) if (!gut[0] && finde(w, EditText.class, null) != null) gut[0] = tun.mit(w); });
        if (gut[0]) return;
        StringBuilder da = new StringBuilder();
        InstrumentationRegistry.getInstrumentation().runOnMainSync(() -> { for (View w : WindowInspector.getGlobalWindowViews()) { da.append(" [").append(w.getClass().getSimpleName()); texte(w, da); da.append("]"); } });
        fail("Passwort-Fenster: " + was + ". Offene Fenster:" + da);
    }
    private static void texte(View v, StringBuilder da) {
        if (v instanceof TextView && !(v instanceof EditText)) da.append(" · ").append(((TextView) v).getText());
        if (v instanceof ViewGroup) for (int i = 0; i < ((ViewGroup) v).getChildCount(); i++) texte(((ViewGroup) v).getChildAt(i), da);
    }
    private void passwort(String p) {
        imFenster("eingeben", w -> {
            TextView ok = finde(w, android.widget.Button.class, "OK");
            if (ok == null || !ok.isEnabled()) return false;
            finde(w, EditText.class, null).setText(p); return ok.performClick();
        });
    }

    // ---------- Ordner ----------
    private File halbieren(File wurzel, String fach, String schreiber) throws Exception {
        File ordner = new File(wurzel, "Tresorordner/verzeichnis/" + fach + "/" + schreiber);
        String[] namen = ordner.list((d, n) -> n.startsWith("v-")); assertNotNull(namen); Arrays.sort(namen);
        File neuester = new File(ordner, namen[namen.length - 1]);
        try (RandomAccessFile r = new RandomAccessFile(neuester, "rw")) { r.setLength(r.length() / 2); }
        return neuester;
    }
    private static int dateien(File f) { File[] k = f.listFiles(); if (k == null) return f.getName().endsWith(".fpt") ? 1 : 0; int n = 0; for (File x : k) n += dateien(x); return n; }
    private static String senden(String id, int nr) {
        return "BLPNative.tresor.uebergabeSenden('" + id + "',{ziel:'familienakte',id:'blp-" + nr + "',dokumentId:'beleg-" + nr + "'},new File(['Erfundener Beleg " + nr + "'],'Beleg " + nr + ".pdf',{type:'application/pdf'}))";
    }
    private static boolean hinweisVon(JSONObject r, String schreiber) throws Exception {
        JSONArray h = r.optJSONArray("tresorHinweise");
        for (int i = 0; h != null && i < h.length(); i++) if (schreiber.equals(h.getJSONObject(i).getString("schreiber")) && "abgeschnitten".equals(h.getJSONObject(i).getString("art"))) return true;
        return false;
    }

    @Test public void halberStandWirdGezeigtUndNichtsGehtVerloren() throws Exception {
        String authority = context.getPackageName() + ".probe.documents";
        context.getContentResolver().call(Uri.parse("content://" + authority), "probe-leeren", null, null);
        Uri baum = DocumentsContract.buildTreeDocumentUri(authority, ProbeSpeicher.ORDNER);
        File wurzel = new File(context.getCacheDir(), ProbeSpeicher.WURZEL + "/" + ProbeSpeicher.ORDNER);
        context.deleteSharedPreferences(BlpTresorPlugin.PREFS);
        assertTrue(context.getSharedPreferences(BlpTresorPlugin.PREFS, Context.MODE_PRIVATE).edit().putString("baum", baum.toString()).putString("name", "Probe").commit());
        try (TresorOrdner akte = TresorOrdner.anlegen(new SafAblage(context.getContentResolver(), baum), "familienakte", KENNWORT)) {
            Eintrag erster = null;
            for (int i = 1; i <= 2; i++) {
                Eintrag e = new Uebergaben(akte).senden("bookledgerpro", "brief-" + i, "akte-" + i, "", "Brief " + i + ".pdf", "application/pdf", new ByteArrayInputStream(("Erfundener Brief " + i).getBytes(StandardCharsets.UTF_8)));
                if (i == 1) erster = e;
            }
            halbieren(wurzel, "eingang-bookledgerpro", "familienakte");
            try (FileOutputStream o = new FileOutputStream(new File(wurzel, "Tresorordner/kennwort-00000000-0000-4000-8000-000000000000.json"))) { o.write("{\"format\":\"famil".getBytes(StandardCharsets.UTF_8)); }

            app = ActivityScenario.launch(MainActivity.class);
            warteJs("window.BLPNative&&BLPNative.tresor&&document.readyState==='complete'", "Hülle fehlt in der Seite");
            // Falsches Passwort: neuer Versuch im selben Fenster, mit dem Zusatz zum halben Platz. Das richtige öffnet trotz des halben Platzes.
            starten("BLPNative.tresor.entsperren(true)");
            passwort("ganz falsches Kennwort");
            imFenster("Grund mit Zusatz zum unlesbaren Platz", w -> finde(w, TextView.class, "passt nicht zu diesem Tresor") != null && finde(w, TextView.class, "Passwort-Platz unlesbar") != null);
            passwort(KENNWORT);
            JSONObject z = antwort();
            assertTrue("offen: " + z, z.optBoolean("offen")); assertTrue(z.optBoolean("gemerkt"));

            // Halber neuester Stand einer anderen App: der Brief davor kommt an, das Fenster erscheint.
            JSONObject v = ruf("BLPNative.tresor.verzeichnis('eingang-bookledgerpro')");
            assertEquals("Brief davor lesbar: " + v, 1, v.optJSONArray("eintraege") == null ? -1 : v.getJSONArray("eintraege").length());
            assertEquals(erster.id, v.getJSONArray("eintraege").getJSONObject(0).getString("id"));
            assertTrue(KEIN_HINWEIS + " (Antwort): " + v, hinweisVon(v, "familienakte"));
            warteJs("(document.querySelector('[data-tresor-befund]')||{textContent:''}).textContent.indexOf('geschrieben von Familienakte')>=0", KEIN_HINWEIS + " (Fenster)");
            js("document.querySelector('[data-befund-zu]').click();0");
            JSONObject text = ruf("BLPNative.tresor.lesen('eingang-bookledgerpro','" + erster.id + "').then(function(f){return f.text()}).then(function(t){return {text:t}})");
            assertEquals("Erfundener Brief 1", text.optString("text"));

            // Eigener halber Stand (hartes Ende einer älteren BookLedgerPro-Fassung): melden, noch einmal senden, nichts doppelt.
            String id = z.getString("kennung");
            JSONObject a = ruf(senden(id, 1)), b = ruf(senden(id, 2));
            assertTrue(a + " " + b, a.has("id") && b.has("id"));
            File halb = halbieren(wurzel, "eingang-familienakte", "bookledgerpro");
            JSONObject e = ruf("BLPNative.tresor.verzeichnis('eingang-familienakte')");
            assertEquals(1, e.getJSONArray("eintraege").length()); assertTrue(KEIN_HINWEIS + " (eigener Stand): " + e, hinweisVon(e, "bookledgerpro"));
            JSONObject ohne = ruf("BLPNative.tresor.ohneEintrag('" + id + "')");
            assertEquals("ohne Eintrag: " + ohne, 1, ohne.getJSONArray("items").length()); assertTrue(ohne.getJSONArray("items").getJSONObject(0).getString("verweis").startsWith("Uebergaben/blp-2/"));
            assertEquals("dieselbe Datei wieder eingetragen", b.getString("id"), ruf(senden(id, 2)).getString("id"));
            assertEquals(2, dateien(new File(wurzel, "Eingang-Familienakte"))); assertEquals(2, new Uebergaben(akte).offen().size());
            assertFalse(halb.exists()); assertTrue(new File(halb.getParentFile(), "beiseite-abgeschnitten-" + halb.getName()).isFile());

            // Neustart: der gemerkte Schlüssel öffnet, der eigene Hinweis ist noch da.
            app.close(); app = ActivityScenario.launch(MainActivity.class);
            warteJs("window.BLPNative&&BLPNative.tresor&&document.readyState==='complete'", "Hülle fehlt nach dem Neustart");
            JSONObject neu = ruf("BLPNative.tresor.zustand()");
            assertTrue("gemerkt geöffnet: " + neu, neu.optBoolean("offen")); assertTrue(KEIN_HINWEIS + " (nach dem Neustart): " + neu, hinweisVon(neu, "bookledgerpro"));
        } finally {
            if (app != null) app.close();
            context.deleteSharedPreferences(BlpTresorPlugin.PREFS);
        }
    }
}
