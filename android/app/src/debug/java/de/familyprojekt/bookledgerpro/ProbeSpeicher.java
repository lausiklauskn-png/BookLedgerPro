package de.familyprojekt.bookledgerpro;

import android.database.Cursor;
import android.database.MatrixCursor;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;
import android.provider.DocumentsContract;
import android.provider.DocumentsContract.Document;
import android.provider.DocumentsProvider;
import androidx.annotation.RequiresApi;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.util.LinkedList;

/** Nur im Prüf-Bau: ein Speicher im Zwischenspeicher der App, den Androids Speicherzugriff (SAF) wie eine SD-Karte anspricht
 *  (Muster FixtureDocuments aus Workflow PDF Pro). Der Ordner „tresor“ ist die gewählte Wurzel. */
public class ProbeSpeicher extends DocumentsProvider {
    static final String WURZEL = "probe-speicher", ORDNER = "tresor";
    private static final String[] SPALTEN = { Document.COLUMN_DOCUMENT_ID, Document.COLUMN_DISPLAY_NAME, Document.COLUMN_MIME_TYPE, Document.COLUMN_SIZE, Document.COLUMN_FLAGS };
    private File wurzel;

    @Override public boolean onCreate() { wurzel = new File(getContext().getCacheDir(), WURZEL); new File(wurzel, ORDNER).mkdirs(); return true; }
    private File datei(String id) throws FileNotFoundException {
        try {
            File f = new File(wurzel, id).getCanonicalFile();
            if (!f.getPath().startsWith(wurzel.getCanonicalPath() + File.separator)) throw new IOException();
            return f;
        } catch (IOException e) { throw new FileNotFoundException(); }
    }
    private void zeile(MatrixCursor c, String id) throws FileNotFoundException {
        File f = datei(id);
        if (!f.exists()) throw new FileNotFoundException();
        MatrixCursor.RowBuilder z = c.newRow();
        for (String s : c.getColumnNames()) switch (s) {
            case Document.COLUMN_DOCUMENT_ID: z.add(id); break;
            case Document.COLUMN_DISPLAY_NAME: z.add(f.getName()); break;
            case Document.COLUMN_MIME_TYPE: z.add(f.isDirectory() ? Document.MIME_TYPE_DIR : "application/octet-stream"); break;
            case Document.COLUMN_SIZE: z.add(f.length()); break;
            case Document.COLUMN_FLAGS: z.add(f.isDirectory() ? Document.FLAG_DIR_SUPPORTS_CREATE : Document.FLAG_SUPPORTS_WRITE | Document.FLAG_SUPPORTS_DELETE | Document.FLAG_SUPPORTS_RENAME); break;
            default: z.add(null);
        }
    }
    @Override public Cursor queryRoots(String[] p) { return new MatrixCursor(p == null ? new String[] { DocumentsContract.Root.COLUMN_ROOT_ID } : p); }
    @Override public Cursor queryDocument(String id, String[] p) throws FileNotFoundException { MatrixCursor c = new MatrixCursor(p == null ? SPALTEN : p); zeile(c, id); return c; }
    @Override public Cursor queryChildDocuments(String eltern, String[] p, String s) throws FileNotFoundException {
        MatrixCursor c = new MatrixCursor(p == null ? SPALTEN : p);
        File[] liste = datei(eltern).listFiles();
        if (liste == null) throw new FileNotFoundException();
        for (File f : liste) zeile(c, eltern + "/" + f.getName());
        return c;
    }
    @Override public ParcelFileDescriptor openDocument(String id, String modus, CancellationSignal s) throws FileNotFoundException { return ParcelFileDescriptor.open(datei(id), ParcelFileDescriptor.parseMode(modus)); }
    @Override public String createDocument(String eltern, String mime, String name) throws FileNotFoundException {
        String id = eltern + "/" + name; File f = datei(id);
        try { if (name.contains("/") || !(Document.MIME_TYPE_DIR.equals(mime) ? f.mkdir() : f.createNewFile())) throw new IOException(); }
        catch (IOException e) { throw new FileNotFoundException(); }
        return id;
    }
    @Override public String renameDocument(String id, String name) throws FileNotFoundException {
        String neu = id.substring(0, id.lastIndexOf('/') + 1) + name;
        if (name.contains("/") || datei(neu).exists() || !datei(id).renameTo(datei(neu))) throw new FileNotFoundException();
        return neu;
    }
    @Override public void deleteDocument(String id) throws FileNotFoundException { if (!datei(id).delete()) throw new FileNotFoundException(); }
    @Override public boolean isChildDocument(String eltern, String kind) { return kind.startsWith(eltern + "/"); }
    @RequiresApi(26) // darunter fragt Android nie danach
    @Override public DocumentsContract.Path findDocumentPath(String eltern, String kind) throws FileNotFoundException {
        if (!datei(kind).exists() || (eltern != null && !kind.equals(eltern) && !kind.startsWith(eltern + "/"))) throw new FileNotFoundException();
        LinkedList<String> weg = new LinkedList<>();
        for (String id = kind; id != null; id = id.equals(eltern) || id.lastIndexOf('/') < 0 ? null : id.substring(0, id.lastIndexOf('/'))) weg.addFirst(id);
        return new DocumentsContract.Path(eltern == null ? "wurzel" : null, weg);
    }
    private static void leeren(File f) { File[] k = f.listFiles(); if (k != null) for (File x : k) leeren(x); f.delete(); }
    @Override public Bundle call(String methode, String arg, Bundle extras) {
        if (!"probe-leeren".equals(methode)) return super.call(methode, arg, extras);
        leeren(wurzel); new File(wurzel, ORDNER).mkdirs(); return Bundle.EMPTY;
    }
}
