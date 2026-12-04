// src/core/backup.js
// Verschlüsseltes Backup-Bundle (adaptiert aus Mein-Tresor Export/Import).
// Pages-spore.json ist KEIN Backup (Browser-Lehre 2) — DIES ist der echte Schutz
// vor IndexedDB-Verlust. Onboarding erzwingt den ersten Export.

import { encryptWithPassword, decryptWithPassword, decryptWithKey } from './crypto.js';
import { dumpAll, kvSet, recPut, filePut, recKeys, fileKeys } from './db.js';
import { getSessionKey } from './vault.js';
import { downloadText, supportsDirectoryPicker, ensureRwPermission, writeTextToDirectory } from './files.js';
import { markBackupDone } from './durability.js';
import { ladeBackupOrdner } from './backupOrdner.js';
import { backupZiel, backupDateiname, normalizeBackupStrategie } from '../domain/backupStrategie.js';
import { BACKUP_ORDNER, backupOrdnerPfad, freierName, ergaenzungsPlan } from '../domain/arbeitsplatz.js';

const MAGIC = 'BLPR-BACKUP';
const FORMAT_VERSION = 1;

/**
 * Baut den passwortverschlüsselten Backup-Text aus einem gegebenen Snapshot
 * (Form wie `dumpAll()` → `{ kv, records, files }`). Reine Funktion ohne DB-Zugriff,
 * damit der Backup→Restore-Roundtrip node-/browser-testbar bleibt.
 * @returns {Promise<string>} JSON-Text (verschlüsselt) zum Download.
 */
export async function buildBackupFromSnapshot(snapshot, password) {
  const payload = JSON.stringify({
    magic: MAGIC,
    format: FORMAT_VERSION,
    createdAt: new Date().toISOString(),
    app: 'BookLedgerPro',
    data: snapshot,
  });
  const sealed = await encryptWithPassword(password, payload);
  return JSON.stringify({ magic: MAGIC, format: FORMAT_VERSION, sealed }, null, 2);
}

/**
 * Baut ein passwortverschlüsseltes Backup des gesamten Datenbestands.
 * @returns {Promise<string>} JSON-Text (verschlüsselt) zum Download.
 */
export async function buildBackup(password) {
  return buildBackupFromSnapshot(await dumpAll(), password);
}

/** Baut das Backup und löst direkt einen Download aus; markiert Backup als erledigt. */
export async function exportBackupFile(password) {
  const text = await buildBackup(password);
  downloadText(backupDateiname(), text, 'application/json');
  await markBackupDone();
}

/**
 * Strategie-bewusster Backup-Export (Schritt 3). Schreibt entweder in den gemerkten
 * Zielordner (File System Access) oder löst einen Download aus — die Wahl trifft die
 * reine `backupZiel`-Logik; bei fehlender API/ohne Ordner/abgelehnter Berechtigung
 * IMMER konservativer Download-Fallback (Pflicht #1: nie blockieren).
 * @returns {Promise<{ziel:'ordner'|'download', name:string, ordner?:string}>}
 */
export async function exportBackupSmart(password, strategie) {
  const text = await buildBackup(password);
  const name = backupDateiname();

  // „Wohin sicherst du?“ in der App (Klaus 2026-12-03): nur den Speicher wählen, die Hülle legt den festen Ordner
  // „BookLedgerPro Backup“ an und schreibt dort, nie überschrieben, nachgelesen. Ältere Hülle/Windows ohne diesen Weg → wie bisher.
  const nativ = typeof window !== 'undefined' && window.BLPNative && window.BLPNative.tresor;
  if (nativ && typeof nativ.sicherungSpeichern === 'function') {
    const ort = await nativ.sicherungsOrt().catch(() => null);
    if (ort && ort.gewaehlt) {
      const r = await nativ.sicherungSpeichern(new Blob([text], { type: 'application/json' }), name);
      await markBackupDone();
      return { ziel: 'ordner', name: r.name || name, ordner: r.pfad || BACKUP_ORDNER, gleicherDatentraeger: !!r.gleicherDatentraeger };
    }
  }

  const handle = normalizeBackupStrategie(strategie) === 'ordner' ? await ladeBackupOrdner() : null;
  const ziel = backupZiel({
    strategie,
    ordnerApiVerfuegbar: supportsDirectoryPicker(),
    hatOrdner: !!handle,
  });

  if (ziel === 'ordner' && handle) {
    if (await ensureRwPermission(handle)) {
      // Fester Ordner „BookLedgerPro Backup“ im gewählten Ort; vorhandene Sicherungen werden nie überschrieben.
      const unter = backupOrdnerPfad(handle.name);
      const dir = unter ? await handle.getDirectoryHandle(unter, { create: true }) : handle;
      const frei = freierName(await dateienIn(dir), name);
      await writeTextToDirectory(dir, frei, text);
      await markBackupDone();
      return { ziel: 'ordner', name: frei, ordner: unter ? `${handle.name}/${unter}` : handle.name };
    }
    // Schreibrecht abgelehnt → Download-Fallback statt stiller Fehlschlag.
  }

  downloadText(name, text, 'application/json');
  await markBackupDone();
  return { ziel: 'download', name };
}

async function dateienIn(dir) {
  const namen = new Set();
  try { if (typeof dir.keys === 'function') for await (const n of dir.keys()) namen.add(n); } catch { /* unbekannt → nur die eigene Prüfung unten */ }
  return namen;
}

/**
 * Liest & entschlüsselt ein Backup. Gibt das Snapshot-Objekt zurück
 * (ohne es zu importieren — der Aufrufer entscheidet über Merge/Replace).
 */
export async function readBackup(password, fileText) {
  let outer;
  try { outer = JSON.parse(fileText); }
  catch { throw new Error('Datei ist kein gültiges JSON'); }
  if (outer.magic !== MAGIC || !outer.sealed) throw new Error('Keine BookLedgerPro-Sicherung');

  let inner;
  try { inner = await decryptWithPassword(password, outer.sealed); }
  catch { throw new Error('Falsches Passwort oder beschädigte Datei'); }

  const parsed = JSON.parse(inner);
  if (parsed.magic !== MAGIC) throw new Error('Sicherung beschädigt');
  return parsed;
}

/**
 * Importiert einen Snapshot in die lokale DB.
 * @param mode 'replace' überschreibt (Einstellungen und Einträge, „Einspielen (ersetzen)“);
 *             'merge' ERGÄNZT NUR (Klaus 2026-12-03, „Ein Arbeitsplatz“): gleiche Kennung = derselbe Eintrag, der Eintrag auf dem
 *             Gerät bleibt unverändert; nur fehlende Einträge kommen dazu. Zweimal einlesen ändert nichts.
 * @returns {{records:number, files:number, uebersprungen?:{records:number, files:number}}}
 */
export async function importSnapshot(snapshot, mode = 'merge') {
  const { kv = {}, records = [], files = [] } = snapshot.data || {};
  if (mode === 'replace') {
    for (const [k, v] of Object.entries(kv)) await kvSet(k, v);
    for (const r of records) await recPut(r);
    for (const f of files) await filePut(f);
    meldeBelege(files.length);
    return { records: records.length, files: files.length };
  }
  // Ergänzen: Einstellungen/Identität bleiben (wie bisher). Einträge eines ANDEREN Tresors (anderer Datenschlüssel) wären
  // hier unlesbar – dann nichts schreiben, sondern beim Namen nennen.
  await pruefeGleicherSchluessel(records);
  const plan = ergaenzungsPlan({ vorhandeneRecords: await recKeys(), vorhandeneFiles: await fileKeys(), snapshot });
  for (const r of plan.records) await recPut(r);
  for (const f of plan.files) await filePut(f);
  meldeBelege(plan.files.length);
  return { records: plan.records.length, files: plan.files.length, uebersprungen: plan.uebersprungen };
}

function meldeBelege(n) {
  // Pro-Umbau 14 A2: eingespielte Belege → das Mycel baut seinen Antwort-Korpus neu (src/sbkim/netz.js).
  try { if (n && typeof window !== 'undefined' && window.dispatchEvent) window.dispatchEvent(new CustomEvent('blp-belege-geaendert', { detail: { id: null } })); } catch { /* fail-soft */ }
}

/** Ein verschlüsselter Eintrag aus dem Backup muss sich mit dem Schlüssel dieses Tresors lesen lassen (Stichprobe ≤ 3). */
async function pruefeGleicherSchluessel(records) {
  const key = getSessionKey();
  const probe = records.filter((r) => r && r.enc).slice(0, 3);
  if (!key || !probe.length) return;
  for (const r of probe) {
    try { await decryptWithKey(key, r.enc); return; } catch { /* nächster */ }
  }
  throw new Error(BACKUP_FREMDER_TRESOR);
}
export const BACKUP_FREMDER_TRESOR = 'Diese Sicherung stammt aus einem anderen Tresor. Ergänzen geht nur mit einer Sicherung dieses Tresors – es wurde nichts eingelesen.';

// ---- Backup→Restore-Roundtrip-Selbsttest (rein, ohne IndexedDB) -------------
// Datendurabilität ist Pflicht-Feature #1: die Rettung muss BEWIESEN sein, nicht
// behauptet (CLAUDE.md Regel #2). Die folgenden Funktionen arbeiten auf einem
// Snapshot-Objekt (Form wie `dumpAll()`) und prüfen den vollständigen Weg
// Snapshot → verschlüsseltes Backup → entschlüsseln → Probespeicher-Import →
// byte-genauer Vergleich mit dem Original. Vollständig node-/browser-testbar.

const _enc = new TextEncoder();

function bytesEqual(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/** Bringt einen Snapshot auf eine feste Feld-Reihenfolge (kv/records/files). */
function normSnapshot(s) {
  const x = s || {};
  return { kv: x.kv || {}, records: x.records || [], files: x.files || [] };
}

/** Kanonische Byte-Repräsentation eines Snapshots (Grundlage des byte-genauen Vergleichs). */
export function snapshotBytes(snapshot) {
  return _enc.encode(JSON.stringify(normSnapshot(snapshot)));
}

/**
 * Importiert einen gelesenen Backup-Snapshot in einen In-Memory-Probespeicher und
 * liefert ihn wieder als Snapshot zurück. Spiegelt `importSnapshot('replace')` +
 * `dumpAll()` ohne IndexedDB: kv vollständig (replace), records/files id-basiert
 * (letzter gewinnt), Reihenfolge erhalten.
 */
export function importProbe(parsed) {
  const { kv = {}, records = [], files = [] } = (parsed && parsed.data) || {};
  const store = { kv: {}, records: new Map(), files: new Map() };
  for (const [k, v] of Object.entries(kv)) store.kv[k] = v;
  for (const r of records) store.records.set(r.id, r);
  for (const f of files) store.files.set(f.id, f);
  return { kv: store.kv, records: [...store.records.values()], files: [...store.files.values()] };
}

/**
 * Backup→Restore-Roundtrip-Selbsttest (rein, kein IndexedDB).
 * Baut aus dem Snapshot ein verschlüsseltes Backup, liest/entschlüsselt es, importiert
 * es in einen Probespeicher und vergleicht **byte-genau** mit dem Original.
 * @returns {Promise<{ok:boolean, gleich:boolean, bytesOriginal:number, bytesWieder:number, fehler?:string}>}
 */
export async function backupRoundtripSelbsttest(snapshot, password = 'roundtrip-selbsttest-pw') {
  try {
    const text = await buildBackupFromSnapshot(snapshot, password);
    const parsed = await readBackup(password, text);
    const wieder = importProbe(parsed);
    const a = snapshotBytes(snapshot);
    const b = snapshotBytes(wieder);
    const gleich = bytesEqual(a, b);
    return { ok: gleich, gleich, bytesOriginal: a.length, bytesWieder: b.length };
  } catch (e) {
    return { ok: false, gleich: false, bytesOriginal: 0, bytesWieder: 0, fehler: String((e && e.message) || e) };
  }
}

export const BACKUP_INFO = { MAGIC, FORMAT_VERSION };
