// src/core/db.js
// IndexedDB-Schicht (adaptiert aus Mein-WorkFloh).
//
// WICHTIG (Browser-Lehre 1 + Sage Modul 09): GitHub-Pages-Project-Sites teilen
// denselben Origin (lausiklauskn-png.github.io). Ohne eigenen DB-Namen würde
// BookLedgerPro mit den Geschwister-Apps kollidieren ("blocked-origin-collision").
// Deshalb trägt JEDE Datenbank das Suffix `bookledgerpro`.

export const DB_SUFFIX = 'bookledgerpro';
// Legacy-/Default-Name des Einzel-Tresors. Bleibt unverändert (Regel #3) und ist
// die DB, auf die zeigt, solange kein anderer Mandant aktiviert wurde.
export const LEGACY_DB_NAME = `blpr_${DB_SUFFIX}`;
const DB_VERSION = 1;

// Mehrmandanten (M2): Die aktive Tresor-DB ist konfigurierbar. Jeder Mandant hat
// eine eigene DB (Name via domain/mandanten.js `dbNameFuer`). Beim Wechsel wird
// `setActiveDbName` aufgerufen; eine offene Verbindung wird dann geschlossen, damit
// der nächste `openDb()` die Ziel-DB öffnet. Default = Legacy-Tresor (kein Verhalten
// ändert sich, solange niemand wechselt).
let _activeDbName = LEGACY_DB_NAME;
let _db = null;           // offene IDBDatabase (zum Schließen beim Wechsel)

// Object-Stores:
//  kv       — kleine Schlüssel/Wert-Paare (Settings, verschlüsselter Meta-Blob)
//  records  — Buchhaltungs-Datensätze (Konten, Buchungen, …), Index nach "type"
//  files    — verschlüsselte Belege/Binärdaten
export const STORES = { KV: 'kv', RECORDS: 'records', FILES: 'files' };

let _dbPromise = null;

/** Name der aktuell aktiven Tresor-DB. */
export function getActiveDbName() { return _activeDbName; }

/**
 * Schließt eine offene DB-Verbindung und verwirft den Cache, sodass der nächste
 * `openDb()` neu (ggf. eine andere DB) öffnet. Beim Mandantenwechsel zwingend.
 */
export function closeDb() {
  if (_db) { try { _db.close(); } catch { /* egal */ } _db = null; }
  _dbPromise = null;
}

/**
 * Setzt die aktive Tresor-DB (pro Mandant). Ändert sich der Name, wird eine offene
 * Verbindung geschlossen. No-op bei leerem/gleichem Namen. Das DB-Suffix bleibt Teil
 * des Namens (Regel #3) — geprüft wird nur, dass es nicht versehentlich entfällt.
 */
export function setActiveDbName(name) {
  if (!name || name === _activeDbName) return;
  if (!name.endsWith(DB_SUFFIX)) throw new Error(`DB-Name ohne Suffix ${DB_SUFFIX}: ${name}`);
  closeDb();
  _activeDbName = name;
}

export function openDb() {
  if (_dbPromise) return _dbPromise;
  _dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(_activeDbName, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORES.KV)) {
        db.createObjectStore(STORES.KV);
      }
      if (!db.objectStoreNames.contains(STORES.RECORDS)) {
        const rs = db.createObjectStore(STORES.RECORDS, { keyPath: 'id' });
        rs.createIndex('type', 'type', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.FILES)) {
        db.createObjectStore(STORES.FILES, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => { _db = req.result; resolve(req.result); };
    req.onerror = () => reject(req.error);
    req.onblocked = () => console.warn('[db] open blocked — anderer Tab hält eine ältere Version');
  });
  return _dbPromise;
}

function tx(store, mode) {
  return openDb().then((db) => db.transaction(store, mode).objectStore(store));
}

function wrap(request) {
  return new Promise((resolve, reject) => {
    const transaction = request.transaction;
    let result;
    request.onsuccess = () => { result = request.result; };
    request.onerror = () => reject(request.error);
    transaction.addEventListener('complete', () => resolve(result), { once: true });
    transaction.addEventListener('abort', () => reject(transaction.error || new Error('Speichern abgebrochen')), { once: true });
  });
}

// ---- KV-Store ---------------------------------------------------------------

export async function kvGet(key) {
  return wrap((await tx(STORES.KV, 'readonly')).get(key));
}
export async function kvSet(key, value) {
  return wrap((await tx(STORES.KV, 'readwrite')).put(value, key));
}
export async function kvDel(key) {
  return wrap((await tx(STORES.KV, 'readwrite')).delete(key));
}

// ---- Records-Store (keyPath: id) -------------------------------------------

// Zeitpunkt der letzten Änderung an Buchungsdaten oder Dateien (nur im Speicher, kein zusätzliches Schreiben) — für die
// Sicherungsanzeige in der Leiste (Klaus 2026-10-29: nach dem Sichern grün, erst bei neuen Änderungen wieder rot).
let _geaendertAm = 0;
export function geaendertAm() { return _geaendertAm; }
const geaendert = () => { _geaendertAm = Date.now(); };

export async function recPut(record) {
  geaendert();
  if (!record || !record.id) throw new Error('recPut: id fehlt');
  return wrap((await tx(STORES.RECORDS, 'readwrite')).put(record));
}
export async function recGet(id) {
  return wrap((await tx(STORES.RECORDS, 'readonly')).get(id));
}
/** Nur die Kennungen (für „Einlesen ergänzt nur“, ohne alle Einträge zu laden). */
export async function recKeys() {
  return wrap((await tx(STORES.RECORDS, 'readonly')).getAllKeys());
}
export async function recDel(id) {
  geaendert();
  return wrap((await tx(STORES.RECORDS, 'readwrite')).delete(id));
}
/** Mehrere NEUE Einträge in einem Zug, ganz oder gar nicht: Steht eine ihrer Kennungen (oder eine aus `auchFrei`) schon da, wird nichts geschrieben. Zwei Fenster zugleich: eines gewinnt. */
export async function recNeuZusammen(records, auchFrei = [], expectedDb = getActiveDbName()) {
  const db = await openDb();
  if (db.name !== expectedDb || getActiveDbName() !== expectedDb) throw new Error('Der aktive Mandant hat gewechselt.');
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORES.RECORDS, 'readwrite'), store = transaction.objectStore(STORES.RECORDS), ids = [...new Set([...records.map((r) => r.id), ...auchFrei])];
    let belegt = false, offen = ids.length;
    transaction.oncomplete = () => { if (!belegt) geaendert(); resolve(!belegt); };
    transaction.onabort = () => reject(transaction.error || new Error('Speichern abgebrochen'));
    for (const id of ids) store.getKey(id).onsuccess = (e) => { if (e.target.result !== undefined) belegt = true; if (--offen === 0 && !belegt) for (const r of records) store.add(r); };
  });
}
export async function recAll(type) {
  const store = await tx(STORES.RECORDS, 'readonly');
  if (!type) return wrap(store.getAll());
  return wrap(store.index('type').getAll(type));
}

// ---- Files-Store ------------------------------------------------------------

export async function filePut(fileRecord, expectedDb) {
  geaendert();
  if (!fileRecord || !fileRecord.id) throw new Error('filePut: id fehlt');
  if (expectedDb) {
    const db = await openDb();
    if (db.name !== expectedDb || getActiveDbName() !== expectedDb) throw new Error('Der aktive Mandant hat gewechselt. Bitte erneut übernehmen.');
    return wrap(db.transaction(STORES.FILES, 'readwrite').objectStore(STORES.FILES).put(fileRecord));
  }
  return wrap((await tx(STORES.FILES, 'readwrite')).put(fileRecord));
}
/** Neuer Pro-Eingang darf eine gleichzeitig angelegte oder bereits verknüpfte Fassung nie überschreiben. */
export async function filePutWennNeu(record, expectedDb = getActiveDbName()) {
  const db = await openDb();
  if (db.name !== expectedDb || getActiveDbName() !== expectedDb) throw new Error('Der aktive Mandant hat gewechselt. Bitte erneut übernehmen.');
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORES.FILES, 'readwrite'), store = transaction.objectStore(STORES.FILES);
    const r = store.get(record.id); let result;
    transaction.oncomplete = () => { if (result.neu) geaendert(); resolve(result); };
    transaction.onabort = () => reject(transaction.error || new Error('Beleg konnte nicht gespeichert werden'));
    r.onsuccess = () => {
      if (r.result) result = { neu: false, record: r.result };
      else { store.add(record); result = { neu: true, record }; }
    };
  });
}
export async function fileGet(id) {
  return wrap((await tx(STORES.FILES, 'readonly')).get(id));
}
export async function fileKeys() {
  return wrap((await tx(STORES.FILES, 'readonly')).getAllKeys());
}
export async function fileDel(id) {
  geaendert();
  return wrap((await tx(STORES.FILES, 'readwrite')).delete(id));
}
export async function fileAllMeta() {
  // Belege können groß sein; für Listen nur Metadaten zurückgeben. Gelesen wird in kleinen Stücken: alle Bytes auf einmal
  // hielten bei hunderten Belegen die Oberfläche an und lagen zusammen im Speicher.
  // pruefDaten/kiDaten (verschlüsselter Prüfbericht und Vermerk) und originalDaten (das
  // verschlüsselte Originalfoto eines Scans) gehören wie data nicht in die Liste.
  // textDaten/vektorDaten (verschlüsselter Belegtext und seine Bedeutungs-Vektoren, Klaus 2026-10-26) ebenso.
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const store = db.transaction(STORES.FILES, 'readonly').objectStore(STORES.FILES), out = [];
    const naechste = (ab) => {
      const r = store.getAll(ab === null ? null : IDBKeyRange.lowerBound(ab, true), 16);
      r.onerror = () => reject(r.error);
      r.onsuccess = () => {
        const teil = r.result; for (const satz of teil) out.push(ohneInhalt(satz));
        if (teil.length < 16) resolve(out); else naechste(teil[teil.length - 1].id);
      };
    };
    naechste(null);
  });
}
// data, Prüfbericht, KI-Vermerk, Originalfoto, Belegtext, Vektoren und Positionen bleiben aus der Liste
const ohneInhalt = ({ data, pruefDaten, kiDaten, originalDaten, textDaten, vektorDaten, positionenDaten, ...meta }) => meta;
/** Einen Beleg in EINEM Zug lesen, ändern und schreiben: was andere gerade daran ändern, geht nicht verloren. fn setzt nur Eigenes; false = nicht schreiben. */
export async function fileAendern(id, fn, expectedDb = getActiveDbName()) {
  const db = await openDb();
  if (db.name !== expectedDb || getActiveDbName() !== expectedDb) throw new Error('Der aktive Mandant hat gewechselt.');
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORES.FILES, 'readwrite'), store = transaction.objectStore(STORES.FILES);
    let aus = null; const r = store.get(id);
    transaction.oncomplete = () => { if (aus) geaendert(); resolve(aus); };
    transaction.onabort = () => reject(transaction.error || new Error('Beleg konnte nicht gespeichert werden'));
    r.onsuccess = () => { if (r.result && fn(r.result) !== false) { aus = r.result; store.put(aus); } };
  });
}

/** Exportiert den Datenbestand (für Backup). Die Vektoren der Bedeutungssuche bleiben weg: Sie sind groß und hängen am Sprachmodell; jedes Gerät rechnet sie selbst
 *  aus dem Belegtext (Bauregel Sage docs/BAUREGEL_BEDEUTUNGSSUCHE.md § 2). */
const ohneVektoren = ({ vektorDaten, vektorAnzahl, vektorZerlegung, vektorModell, ...rest }) => rest;
export async function dumpAll() {
  const db = await openDb();
  const out = { kv: {}, records: [], files: [] };
  await Promise.all([
    new Promise((res) => {
      const s = db.transaction(STORES.KV, 'readonly').objectStore(STORES.KV);
      const cur = s.openCursor();
      cur.onsuccess = (e) => {
        const c = e.target.result;
        if (c) { out.kv[c.key] = c.value; c.continue(); } else res();
      };
    }),
    tx(STORES.RECORDS, 'readonly').then((s) => wrap(s.getAll())).then((r) => (out.records = r)),
    tx(STORES.FILES, 'readonly').then((s) => wrap(s.getAll())).then((f) => (out.files = f.map(ohneVektoren))),
  ]);
  return out;
}

/** Löscht ALLE Daten (für Reset / Test des Wiederherstellungs-Pfads). */
export async function wipeAll() {
  const db = await openDb();
  await Promise.all(
    [STORES.KV, STORES.RECORDS, STORES.FILES].map(
      (s) => wrap(db.transaction(s, 'readwrite').objectStore(s).clear())
    )
  );
}
