// tests/java/PrivateAkteSteuermappe.java — Probe (Klaus 08.12.2026): Die Private Akte gibt ihre Steuermappe über den Pro-Tresor an BookLedgerPro.
// Gemeinsames Paket de.familyprojekt.tresor (byte-gleich aus Workflow PDF Pro), echte Verschlüsselung, Tresor in einem Wegwerf-Ordner. Ohne JUnit,
// damit sie ohne Gradle läuft: `node tests/smoke_tresor_privateakte.mjs` übersetzt und startet sie. Ausgabe je Prüfung „OK …“ oder „ROT …“.
import de.familyprojekt.tresor.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.*;

public class PrivateAkteSteuermappe {
    static int rot = 0;
    static void ok(String name, boolean wahr) { System.out.println((wahr ? "OK  " : "ROT ") + name); if (!wahr) rot++; }

    public static void main(String[] args) throws Exception {
        final String pw = "erfundenes-Probe-Passwort-123";
        File d = Files.createTempDirectory("tresor-pa").toFile();
        DateiAblage a = new DateiAblage(d);
        byte[] mappe = "{\"art\":\"steuermappe\",\"fassung\":1,\"quelle\":\"private-akte\",\"jahr\":2025,\"posten\":[]}".getBytes(StandardCharsets.UTF_8);
        try (TresorOrdner blp = TresorOrdner.anlegen(a, Fach.BOOKLEDGER_APP, pw)) { blp.fachAnlegen("bookledgerpro"); }
        String id;
        try (TresorOrdner pa = TresorOrdner.oeffnen(a, "private-akte", pw)) {
            Uebergaben u = new Uebergaben(pa);
            Eintrag e = u.senden(Fach.BOOKLEDGER_APP, "pa-steuermappe-2025", "steuermappe-2025", "steuermappe-2025", "steuermappe-2025.json", "application/json", new ByteArrayInputStream(mappe));
            id = e.id;
            ok("Private Akte öffnet den Tresor und legt in eingang-bookledgerpro ab", id != null && !id.isEmpty());
        }
        try (TresorOrdner blp = TresorOrdner.oeffnen(a, Fach.BOOKLEDGER_APP, pw)) {
            Uebergaben u = new Uebergaben(blp);
            List<Map<String, Object>> offen = u.offen();
            ok("BookLedgerPro sieht genau eine offene Übergabe", offen.size() == 1);
            Map<String, Object> b = u.beschreibung(id);
            ok("Vertrag: quelle private-akte, ziel bookledgerpro, bezug steuermappe-2025", "private-akte".equals(b.get("quelle")) && "bookledgerpro".equals(b.get("ziel")) && "steuermappe-2025".equals(b.get("bezug")));
            ok("Inhalt kommt unverändert an", Arrays.equals(mappe, u.lesen(id)));
            u.quittieren(id, (String) b.get("sha256"));
            ok("nach der Quittung nichts mehr offen", u.offen().isEmpty());
        }
        System.out.println(rot == 0 ? "— grün —" : "— " + rot + " ROT —");
        System.exit(rot == 0 ? 0 : 1);
    }
}
