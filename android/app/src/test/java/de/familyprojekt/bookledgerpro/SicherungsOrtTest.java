package de.familyprojekt.bookledgerpro;

import de.familyprojekt.tresor.DateiAblage;
import java.io.File;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import org.junit.Test;
import static org.junit.Assert.*;

/** „Wohin sicherst du?“ (Klaus 2026-12-03): fester Ordner, nie überschrieben, nachgelesen, Tresor abgewiesen. Erfundene Inhalte. */
public final class SicherungsOrtTest {
    static File leer() throws IOException { File d = Files.createTempDirectory("blp-sicherung").toFile(); d.deleteOnExit(); return d; }
    static File quelle(String inhalt) throws IOException { File f = File.createTempFile("blp-quelle", ".json"); f.deleteOnExit(); Files.write(f.toPath(), inhalt.getBytes(StandardCharsets.UTF_8)); return f; }

    @Test public void festerOrdnerImGewaehltenSpeicher() {
        assertEquals("BookLedgerPro Backup", SicherungsOrt.ORDNER);
        assertEquals(SicherungsOrt.ORDNER, SicherungsOrt.ordnerPfad("USB-SSD"));
        assertEquals("Schon der Backup-Ordner gewählt → kein zweiter darin", "", SicherungsOrt.ordnerPfad("BookLedgerPro Backup"));
    }

    @Test public void nieUeberschriebenUndNachgelesen() throws Exception {
        File d = leer(); DateiAblage a = new DateiAblage(d);
        String n1 = SicherungsOrt.speichern(a, SicherungsOrt.ORDNER, "bookledgerpro-backup-2026-12-04.blpr.json", quelle("{\"eins\":1}"));
        String n2 = SicherungsOrt.speichern(a, SicherungsOrt.ORDNER, "bookledgerpro-backup-2026-12-04.blpr.json", quelle("{\"zwei\":2}"));
        assertEquals("bookledgerpro-backup-2026-12-04.blpr.json", n1);
        assertEquals("bookledgerpro-backup-2026-12-04 (2).blpr.json", n2);
        File ordner = new File(d, SicherungsOrt.ORDNER);
        assertEquals("{\"eins\":1}", new String(Files.readAllBytes(new File(ordner, n1).toPath()), StandardCharsets.UTF_8));
        assertEquals("{\"zwei\":2}", new String(Files.readAllBytes(new File(ordner, n2).toPath()), StandardCharsets.UTF_8));
    }

    @Test public void tresorIstKeinSicherungsort() throws Exception {
        File d = leer(); DateiAblage a = new DateiAblage(d);
        assertFalse(SicherungsOrt.istTresor(a));
        Files.write(new File(d, "tresorordner.json").toPath(), "{}".getBytes(StandardCharsets.UTF_8));
        assertTrue(SicherungsOrt.istTresor(a));
    }

    @Test public void datentraegerVergleich() {
        assertEquals("primary", SicherungsOrt.datentraeger("primary:Family_Projekt_de"));
        assertEquals("1A2B-3C4D", SicherungsOrt.datentraeger("1A2B-3C4D:"));
        assertTrue(SicherungsOrt.gleicherDatentraeger("1A2B-3C4D:Backup", "1A2B-3C4D:Family_Projekt_de"));
        assertFalse(SicherungsOrt.gleicherDatentraeger("5E6F-7A8B:", "1A2B-3C4D:Family_Projekt_de"));
        assertFalse("Unbekannt zählt nicht als gleich", SicherungsOrt.gleicherDatentraeger("", ""));
    }
}
