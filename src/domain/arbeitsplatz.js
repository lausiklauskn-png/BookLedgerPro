// src/domain/arbeitsplatz.js
// „Ein Arbeitsplatz, zwei Fragen“ (Klaus 2026-12-03, Plan in Privat-Brain-Pro docs/PLAN_2026-12-03_EIN-ARBEITSPLATZ-ZWEI-FRAGEN.md).
// REINE LOGIK ohne DOM/IndexedDB, node-geprüft in tests/run.mjs („Ein Arbeitsplatz“).
//
// Regel: Ein Gerät, ein Arbeitsplatz. Jede Kopie auf einem anderen Datenträger. Von Gerät zu Gerät über das Backup.
// Der Nutzer wählt nur den Speicher, nie einen Ordner:
//   · „Wo arbeitest du?“  → Pro-Tresor `Family_Projekt_de/`, darin der eigene Unterordner `BookLedgerPro/` (Sicherungen,
//                            Beleg-Originale). Die Buchhaltung selbst liegt verschlüsselt im Speicher der App.
//   · „Wohin sicherst du?“ → fester Backup-Ordner `BookLedgerPro Backup/` auf einem ANDEREN Datenträger.
// Jede App sichert und liest nur ihr eigenes Backup. Einlesen ergänzt nur: gleiche Kennung = derselbe Eintrag, der Eintrag auf
// dem Gerät bleibt; nichts wird überschrieben.

/** Fester Name des gemeinsamen Pro-Tresors (wie Workflow PDF Pro `ProVaultPlugin.HAUPTORDNER`). Erkannt wird ein Tresor weiter am
 *  Inhalt (`tresorordner.json`), also auch ältere unter anderem Namen. */
export const HAUPTORDNER = 'Family_Projekt_de';
/** Eigener Unterordner im Tresor (Tresor-Paket: `BookLedgerPro/`). */
export const APP_ORDNER = 'BookLedgerPro';
/** Fester Backup-Ordner dieser App. Jede App hat ihren eigenen. */
export const BACKUP_ORDNER = 'BookLedgerPro Backup';

/** Der Ordner, in dem gesichert wird: der gewählte selbst, wenn er schon der Backup-Ordner ist, sonst `BACKUP_ORDNER` darin. */
export function backupOrdnerPfad(gewaehlterName) {
  return String(gewaehlterName || '').trim() === BACKUP_ORDNER ? '' : BACKUP_ORDNER;
}

/** Freier Dateiname: „Name.ext“, sonst „Name (2).ext“ … – Vorhandenes wird nie überschrieben. `vorhanden` = Set oder Array. */
export function freierName(vorhanden, name) {
  const da = vorhanden instanceof Set ? vorhanden : new Set(vorhanden || []);
  const n = String(name || 'Sicherung');
  // „.blpr.json“ als eine Endung behandeln, damit „… (2).blpr.json“ entsteht.
  const m = n.match(/^(.*?)((?:\.blpr)?\.[^.]+)$/);
  const basis = m && m[1] ? m[1] : n, endung = m && m[1] ? m[2] : '';
  for (let i = 1; i < 1000; i++) {
    const k = i === 1 ? n : `${basis} (${i})${endung}`;
    if (!da.has(k)) return k;
  }
  throw new Error('SICHERUNG_NAME_BELEGT');
}

/** Datenträger einer Android-Dokumentkennung („primary:…“, „1A2B-3C4D:…“); leer, wenn unbekannt. */
export function datentraeger(kennung) {
  const s = String(kennung || ''), i = s.indexOf(':');
  return i > 0 ? s.slice(0, i) : '';
}
/** Liegt die Sicherung auf demselben Datenträger wie der Arbeitsplatz? Unbekannt zählt nicht als gleich. */
export function gleicherDatentraeger(sicherung, arbeitsplatz) {
  const a = datentraeger(sicherung), b = datentraeger(arbeitsplatz);
  return !!a && a === b;
}

/**
 * Einlesen ohne Doppelungen (Plan § Doppelungen): jeder Eintrag hat eine feste, beim Anlegen vergebene Kennung (`id`,
 * Belege zusätzlich ihren Inhalt). Gleiche Kennung = derselbe Eintrag; der Eintrag auf dem Gerät bleibt unverändert
 * (GoBD: eine festgeschriebene oder stornierte Buchung darf nicht von einer älteren Fassung aus einem Backup ersetzt werden).
 * @param {{vorhandeneRecords?:Iterable<string>, vorhandeneFiles?:Iterable<string>, snapshot:object}} a
 * @returns {{records:object[], files:object[], uebersprungen:{records:number, files:number}}}
 */
export function ergaenzungsPlan({ vorhandeneRecords = [], vorhandeneFiles = [], snapshot } = {}) {
  const { records = [], files = [] } = (snapshot && snapshot.data) || {};
  const rDa = new Set(vorhandeneRecords), fDa = new Set(vorhandeneFiles);
  const neuR = [], neuF = [];
  let uR = 0, uF = 0;
  // Auch innerhalb eines Backups zählt jede Kennung nur einmal (die erste).
  for (const r of records) { if (!r || !r.id || rDa.has(r.id)) { uR++; continue; } rDa.add(r.id); neuR.push(r); }
  for (const f of files) { if (!f || !f.id || fDa.has(f.id)) { uF++; continue; } fDa.add(f.id); neuF.push(f); }
  return { records: neuR, files: neuF, uebersprungen: { records: uR, files: uF } };
}
