// src/ui/stapelLesen.js — „Stapel prüfen“: Anschluss an den Browser (pdf.js, pdf-lib, Texterkennung über den gemeinsamen Lesekern)
// und an die Masse (Seite für Seite, Abbrechen, Fortsetzen an der letzten Stelle, Android: Vordergrund-Dienst mit Mitteilung über
// ProHintergrund, damit das Lesen bei ausgeschaltetem Bildschirm weiterläuft). Vorlage: Familienakte app/stapel-trennen.ts (L).
// Jede gelesene Seite liegt VERSCHLÜSSELT (Sitzungsschlüssel des Tresors) im Gerätespeicher, bis der Stapel abgelegt ist.
import { stapelAnalysieren, stapelZerlegen, teilText, wortKorrigieren, StapelAbgebrochen } from '../domain/stapel.js';
import { skriptLaden, VENDOR_PDFJS, VENDOR_TESSERACT } from '../domain/belegPruefung.js';
import { pdfLibLaden, pdfReinLaden } from '../core/scanPdf.js';
import { encryptWithKey, decryptWithKey } from '../core/crypto.js';
import { getSessionKey } from '../core/vault.js';
import { getActiveDbName } from '../core/db.js';

export { StapelAbgebrochen };
export const stapelSchluessel = (f) => `${f.name}|${f.size}`;

export async function pdfjs() {
  if (!window.pdfjsLib) {
    const basis = new URL(VENDOR_PDFJS, location.href).href;
    await skriptLaden(basis + 'pdf.min.js');
    if (!window.pdfjsLib) throw new Error('pdf.js meldet sich nicht');
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = basis + 'pdf.worker.min.js';
  }
  return window.pdfjsLib;
}

// ---------- Texterkennung: Tesseract wie im Scanner geladen – der Lesekern (assets/lesekern-anschluss.js) putzt und wählt den Leser ----------
let _ocr = null;
async function ocrWorker() {
  if (_ocr) return _ocr;
  _ocr = (async () => {
    const basis = new URL(VENDOR_TESSERACT, location.href).href;
    if (!window.Tesseract) await skriptLaden(basis + 'tesseract.min.js');
    return window.Tesseract.createWorker('deu', 1, { workerPath: basis + 'worker.min.js', corePath: basis, langPath: basis + 'lang', gzip: false, cacheMethod: 'none' });
  })();
  _ocr.catch(() => { _ocr = null; });
  return _ocr;
}
/** Leinwand → Zeilen mit Lage in % und unsicheren Wörtern (Wortebene des Lesekerns: data.unsicher bzw. Sicherheit je Wort). */
export async function ocrZeilen(c) {
  const w = await ocrWorker();
  const r = await w.recognize(c, {}, { blocks: true, text: false });
  const schwelle = typeof globalThis.__unsicherUnter === 'number' ? globalThis.__unsicherUnter : (r.data && r.data.unsicherSchwelle != null ? r.data.unsicherSchwelle * 100 : 63);
  const out = [];
  for (const bl of r.data.blocks || []) for (const pa of bl.paragraphs || []) for (const li of pa.lines || []) {
    const t = String(li.text || '').replace(/\s+/g, ' ').trim();
    if (!t || li.confidence < 30 || !/[\p{L}\p{N}]/u.test(t)) continue;
    const b = li.bbox, unsicher = []; let ab = 0;
    for (const wo of li.words || []) {
      const wt = String(wo.text || '').trim(); if (!wt) continue;
      const k = t.indexOf(wt, ab); if (k < 0) continue; ab = k + wt.length;
      if ((wo.confidence ?? 100) < schwelle && /[\p{L}\p{N}]/u.test(wt)) unsicher.push({ s: k, l: wt.length });
    }
    out.push({ text: t, x: b.x0 / c.width * 100, y: b.y0 / c.height * 100, w: (b.x1 - b.x0) / c.width * 100, h: (b.y1 - b.y0) / c.height * 100, ...(unsicher.length ? { unsicher } : {}) });
  }
  return out;
}

// ---------- Fortsetzen: gelesene Seiten verschlüsselt im Gerätespeicher ----------
const FACH = 'seiten';
const dbName = () => `${getActiveDbName() || 'bookledgerpro'}-stapel`;
function db() {
  return new Promise((ok) => {
    try { const r = indexedDB.open(dbName(), 1); r.onupgradeneeded = () => r.result.createObjectStore(FACH); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch { ok(null); }
  });
}
async function idb(art, fn) {
  const d = await db(); if (!d) return null;
  try { return await new Promise((ok) => { const t = d.transaction(FACH, art); const erg = fn(t.objectStore(FACH)); t.oncomplete = () => ok(erg && 'result' in erg ? erg.result : erg); t.onerror = () => ok(null); t.onabort = () => ok(null); }); } finally { d.close(); }
}
async function seiteMerken(k, i, s) {
  const key = getSessionKey(); if (!key) return;
  const pkg = await encryptWithKey(key, JSON.stringify(s));
  await idb('readwrite', (f) => f.put(pkg, `${k}#${i}`));
}
async function gemerkteSeiten(k, n) {
  const key = getSessionKey(); if (!key) return [];
  const roh = await idb('readonly', (f) => { const out = []; for (let i = 0; i < n; i++) { const r = f.get(`${k}#${i}`); r.onsuccess = () => { out[i] = r.result; }; } return out; }) || [];
  const out = [];
  for (let i = 0; i < n; i++) if (roh[i]) { try { out[i] = JSON.parse(await decryptWithKey(key, roh[i])); } catch { /* fremder Schlüssel: neu lesen */ } }
  return out;
}
/** Nach dem Ablegen: gemerkte Seiten eines Stapels freigeben. */
export async function stapelVergessen(file) { const k = stapelSchluessel(file); await idb('readwrite', (f) => f.delete(IDBKeyRange.bound(`${k}#`, `${k}#￿`))); }
/** Wie viele Seiten eines Stapels schon gelesen und gemerkt sind. */
export async function stapelGemerkt(file, n) { return (await gemerkteSeiten(stapelSchluessel(file), n)).filter(Boolean).length; }

// ---------- Lesen (einmal je Datei), Abbrechen, Zuhörer ----------
const analysen = new Map(), halt = new Set(), zuhoerer = new Map(), letzterStand = new Map();
/** „Abbrechen“: das Lesen hält vor der nächsten Seite an; Gelesenes bleibt gemerkt. */
export function stapelAbbrechen(file) { halt.add(stapelSchluessel(file)); }
export function stapelAnalyseVergessen(file) { analysen.delete(stapelSchluessel(file)); }

/** Liest einen Stapel; weitere Aufrufe bekommen dasselbe Ergebnis. `o.aufgabe` = laufende ProHintergrund-Aufgabe (Mitteilung). */
export function stapelLesen(file, fortschritt, o = {}) {
  const k = stapelSchluessel(file);
  let h = zuhoerer.get(k); if (!h) { h = new Set(); zuhoerer.set(k, h); }
  if (fortschritt) { h.add(fortschritt); const l = letzterStand.get(k); if (l) fortschritt(l[0], l[1]); }
  let p = analysen.get(k);
  if (!p) {
    const alle = h; halt.delete(k);
    p = (async () => {
      const lib = await pdfjs();
      const bytes = new Uint8Array(await file.arrayBuffer());
      const n = await lib.getDocument({ data: bytes.slice() }).promise.then(async (d) => { const z = d.numPages; await d.destroy?.().catch(() => undefined); return z; }).catch(() => 0);
      if (!n) throw new Error(`„${file.name}“ ist kein lesbares PDF.`);
      const vorher = await gemerkteSeiten(k, n);
      try {
        const a = await stapelAnalysieren(bytes, {
          pdfjs: lib, vorher, abbrechen: () => halt.has(k) || !!o.aufgabe?.signal?.aborted, signal: o.signal,
          seiteFertig: (i, s) => seiteMerken(k, i, s),
          fortschritt: (t, st) => { letzterStand.set(k, [t, st]); alle.forEach((f) => f(t, st)); },
          ocr: ocrZeilen,
        });
        globalThis.__stapelProbe = { name: file.name, gelesen: a.gelesen, seiten: a.seiten.map((s) => ({ trennblatt: s.trennblatt, leer: s.leer, qr: s.qr, ocr: !!s.ocr, zeilen: s.zeilen })), schnitte: a.schnitte, weg: a.weg };
        return a;
      } finally { halt.delete(k); letzterStand.delete(k); zuhoerer.delete(k); }
    })();
    analysen.set(k, p); p.catch(() => analysen.delete(k));
  }
  return p;
}

/** Zerlegt (pdf-lib) – erst beim Ablegen. Original unverändert. Ohne den Baustein „PDFs ohne Reste“ wird nicht zerlegt (Fehler statt stiller Reste). @returns {Promise<{bytes:Uint8Array, grund:string}[]>} */
export async function stapelTeilen(file, teile, drehung = {}) {
  const rein = await pdfReinLaden();
  return stapelZerlegen(new Uint8Array(await file.arrayBuffer()), teile, await pdfLibLaden(), drehung, rein);
}
export { teilText };

// ---------- Zeichnen für das Scrollband: nur sichtbare Seiten, höchstens zwei Dokumente offen ----------
const offen = new Map();
function leserDok(file) {
  const k = stapelSchluessel(file);
  let p = offen.get(k);
  if (!p) {
    p = (async () => (await pdfjs()).getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise)();
    offen.set(k, p); p.catch(() => offen.delete(k));
    while (offen.size > 2) { const [alt, ap] = offen.entries().next().value; offen.delete(alt); ap.then((d) => d.destroy?.()).catch(() => undefined); }
  }
  return p;
}
export async function stapelSeiteZeichnen(file, i, c, breite, drehung = 0) {
  const d = await leserDok(file); const s = await d.getPage(i + 1);
  const v1 = s.getViewport({ scale: 1, rotation: drehung }); const vp = s.getViewport({ scale: breite / v1.width, rotation: drehung });
  const neu = document.createElement('canvas'); neu.width = Math.round(vp.width); neu.height = Math.round(vp.height);
  const x = neu.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, neu.width, neu.height);
  await s.render({ canvasContext: x, viewport: vp }).promise;
  c.width = neu.width; c.height = neu.height; c.getContext('2d').drawImage(neu, 0, 0); neu.width = neu.height = 0;
}

/** Unsicheres Wort korrigieren (`neu`) oder als richtig bestätigen (null) – im gelesenen Text (Suche, Vorschlag, gespeicherter Belegtext,
 *  Textschicht der lesbaren Kopie) und in den gemerkten Seiten. Das Seitenbild bleibt. */
export async function stapelKorrigieren(file, a, seite, zeile, s, l, neu) {
  const x = a.seiten[seite]; const z = x?.zeilen?.[zeile]; if (!x || !z) return;
  x.zeilen = x.zeilen.map((alt, j) => j === zeile ? wortKorrigieren(alt, s, l, neu) : alt);
  await seiteMerken(stapelSchluessel(file), seite, x).catch(() => undefined);
}
export async function stapelAlleRichtig(file, a) {
  const k = stapelSchluessel(file);
  for (const [i, x] of a.seiten.entries()) {
    if (!x.zeilen?.some((z) => z.unsicher?.length)) continue;
    x.zeilen = x.zeilen.map((z) => z.unsicher ? { ...z, unsicher: undefined } : z);
    await seiteMerken(k, i, x).catch(() => undefined);
  }
}
