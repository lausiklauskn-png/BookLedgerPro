package de.familyprojekt.bookledgerpro;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import java.util.HashMap;
import java.util.Map;
import org.junit.Test;

public final class IsolationTest {
    @Test public void nurEigeneAntworten() {
        assertTrue(Isolation.eigeneAntwort("localhost"));
        assertFalse(Isolation.eigeneAntwort("example.org"));
        assertFalse(Isolation.eigeneAntwort("localhost.example.org"));
        assertFalse(Isolation.eigeneAntwort(null));
    }
    @Test public void eigeneSeiten() {
        assertTrue(Isolation.eigeneSeite("localhost", "/", "text/html; charset=utf-8"));
        assertTrue(Isolation.eigeneSeite("localhost", "/apps/calculate/index.html", null));
        assertFalse(Isolation.eigeneSeite("localhost", "/assets/lesekern/paddle-leser.js", "application/javascript"));
        assertFalse(Isolation.eigeneSeite("example.org", "/seite.html", "text/html"));
    }
    @Test public void kopfzeilen() {
        Map<String, String> alt = new HashMap<>(); alt.put("Cache-Control", "no-cache");
        Map<String, String> neu = Isolation.mitKopf(alt);
        assertEquals("same-origin", neu.get("Cross-Origin-Opener-Policy"));
        assertEquals("credentialless", neu.get("Cross-Origin-Embedder-Policy"));
        assertEquals("isolate-and-credentialless", neu.get("Document-Isolation-Policy"));
        assertEquals("no-cache", neu.get("Cache-Control"));
        assertEquals("credentialless", Isolation.mitKopf(null).get("Cross-Origin-Embedder-Policy"));
    }
}
