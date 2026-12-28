import { proMerkmale, proBelegKennung, proHash } from "./proUebergabe.js";
// src/domain/documents.js
// Verschlüsselter Beleg-Store. Belege (Bild/PDF) liegen AES-GCM-verschlüsselt im
// IndexedDB-files-Store; Metadaten unverschlüsselt für Listenanzeige. Verknüpfung
// zu Buchungen über buchungId.

import { filePut, filePutWennNeu, fileAendern, fileGet, fileDel, fileAllMeta, getActiveDbName } from '../core/db.js';
import { encryptBytesWithKey, decryptBytesWithKey } from '../core/crypto.js';
import { getSessionKey } from '../core/vault.js';
import { readFileBytes } from '../core/files.js';
import { MODELL_KENNUNG } from './belegsuche.js';
import { vektorGut } from '../sbkim/embed.js';

function key() {
  const k = getSessionKey();
  if (!k) throw new Error('Tresor gesperrt');
  return k;
}

// Pro-Umbau 14 A2: nach jeder Änderung an Belegen (neu, Text, Verknüpfung, gelöscht) ein Ereignis — das Mycel baut damit seinen
// Antwort-Korpus von selbst neu (src/sbkim/netz.js, entprellt). Ohne Fenster (Node-Proben) still.
export const BELEGE_GEAENDERT = 'blp-belege-geaendert';
function geaendert(id) {
  try { if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') window.dispatchEvent(new CustomEvent(BELEGE_GEAENDERT, { detail: { id } })); } catch { /* fail-soft */ }
}

function neueId() {
  return 'beleg:' + Date.now().toString(36) + ':' + Math.random().toString(36).slice(2, 8);
}

function proKontextPruefen(kontext) {
  if (kontext && (kontext.key !== getSessionKey() || kontext.db !== getActiveDbName())) throw new Error('Tresor oder Mandant hat gewechselt. Bitte erneut übernehmen.');
}
async function proVorhanden(vorhanden, uebergabe, kontext) {
  proKontextPruefen(kontext);
  if (!vorhanden.proUebergabe || JSON.stringify(vorhanden.proUebergabe) !== JSON.stringify(uebergabe)) throw new Error('Diese Übergabekennung bezeichnet einen anderen Beleg.');
  const original = await decryptBytesWithKey(kontext.key, vorhanden.originalDaten || vorhanden.data);
  if (await proHash(original) !== uebergabe.sha256) throw new Error('Der bereits gespeicherte Originalbeleg stimmt nicht.');
  proKontextPruefen(kontext);
  const { data: _d, originalDaten: _o, textDaten: _t, vektorDaten: _v, pruefDaten: _p, kiDaten: _k, positionenDaten: _q, ...meta } = vorhanden;
  return meta;
}

/** Speichert eine Datei verschlüsselt als Beleg, gibt die Metadaten zurück.
 *  `opt.typ` ersetzt einen fehlenden Dateityp (aus einem Ordner kommt oft '').
 *  `opt.original` (File) ist das Originalfoto eines Scans (Klaus 2026-10-14: „Scan + Original
 *  behalten", GoBD): es liegt UNVERÄNDERT und verschlüsselt am selben Beleg (`originalDaten`),
 *  `opt.scan` = {sicher, grund, weg} sagt, wie der Scan entstand.
 *  Geprüft wird NICHT beim Ablegen (Klaus 2026-10-14: prüfen erst auf Knopfdruck). */
export async function saveBeleg(file, opt = {}) {
  const kontext = opt.uebergabe ? opt.proKontext || { db: getActiveDbName(), key: key() } : null;
  proKontextPruefen(kontext);
  const bytes = await readFileBytes(file);
  const uebergabe = opt.uebergabe ? await proMerkmale(opt.original || file, opt.uebergabe, { namePruefen: false }) : null;
  const proId = uebergabe ? await proBelegKennung(uebergabe) : null;
  if (proId) {
    const vorhanden = await fileGet(proId);
    if (vorhanden) return proVorhanden(vorhanden, uebergabe, kontext);
  }
  proKontextPruefen(kontext);
  const data = await encryptBytesWithKey(kontext ? kontext.key : key(), bytes);   // { v, iv, ct }
  const rec = {
    id: proId || neueId(),
    ...(uebergabe ? { proUebergabe: uebergabe } : {}),
    name: file.name || 'Beleg',
    mediaType: file.type || opt.typ || 'application/octet-stream',
    size: bytes.length,
    createdAt: new Date().toISOString(),
    buchungId: null,
    data, // verschlüsselt — von fileAllMeta() ausgeblendet
  };
  // Herkunft (Klaus 2026-10-26): 'workflow-pdf' = eigener Scan aus Workflow PDF (Marke im PDF-Kopf) → keine
  // Datei-Prüfung nötig; 'teilen' = kam über Androids Teilen-Liste. Unverschlüsselt, denn die Liste braucht es.
  if (opt.herkunft) rec.herkunft = String(opt.herkunft);
  if (opt.quelle) rec.quelle = String(opt.quelle);
  // Aus einer geteilten Mail (Klaus 2026-10-26): Absender, Betreff, Datum und die Mail-Beleg-Kennung — unverschlüsselt,
  // weil die Liste sie zeigt (wie der Name); der Mailtext selbst liegt verschlüsselt am Mail-Beleg (textDaten).
  if (opt.mail && typeof opt.mail === 'object') {
    rec.mail = { von: String(opt.mail.von || '').slice(0, 120), betreff: String(opt.mail.betreff || '').slice(0, 160),
      datum: String(opt.mail.datum || '').slice(0, 10), anhaenge: Number(opt.mail.anhaenge) || 0, mailId: String(opt.mail.mailId || '') };
  }
  // Zurück aus Workflow PDF (Klaus 2026-10-26, Rundlauf): das unterschriebene Angebots-PDF trägt die Marke — Kennung und
  // Nummer des Angebots stehen offen am Beleg, damit die Liste „zu Angebot …" zeigen kann.
  if (opt.angebot && typeof opt.angebot === 'object') {
    rec.angebot = { id: String(opt.angebot.id || '').slice(0, 80), nummer: String(opt.angebot.nummer || '').slice(0, 40) };
  }
  // Aus „Stapel prüfen“ (09.12.2026): Name des Stapels und welcher Teil – offen, damit die Liste die Herkunft zeigt und
  // „Zurückholen“ die Teile eines Stapels findet. Inhalt (Text, Betrag, Lieferant) bleibt verschlüsselt.
  if (opt.stapel && typeof opt.stapel === 'object') {
    rec.stapel = { name: String(opt.stapel.name || '').slice(0, 160), teil: Number(opt.stapel.teil) || 1, von: Number(opt.stapel.von) || 1, lauf: String(opt.stapel.lauf || '').slice(0, 40), ...(opt.stapel.rest ? { rest: String(opt.stapel.rest).slice(0, 40) } : {}) };
  }
  if (opt.original) {
    const ob = await readFileBytes(opt.original);
    rec.originalDaten = await encryptBytesWithKey(kontext ? kontext.key : key(), ob);   // verschlüsselt — von fileAllMeta() ausgeblendet
    rec.original = { name: opt.original.name || 'Foto', mediaType: opt.original.type || opt.originalTyp || 'application/octet-stream', size: ob.length };
    if (opt.scan) rec.scan = { sicher: !!opt.scan.sicher, grund: String(opt.scan.grund || ''), weg: String(opt.scan.weg || '') };
  }
  if (proId) {
    proKontextPruefen(kontext);
    const gespeichert = await filePutWennNeu(rec, kontext.db);
    if (!gespeichert.neu) return proVorhanden(gespeichert.record, uebergabe, kontext);
  } else await filePut(rec);
  const { data: _, ...meta } = rec;
  geaendert(rec.id);
  return meta;
}

// ---- Erkannter Text und Bedeutungs-Vektoren am Beleg (Klaus 2026-10-26, Plan A1) -------------------------
// Der Text aus Textebene/OCR wird VERSCHLÜSSELT am Beleg gespeichert (textDaten, wie originalDaten); unverschlüsselt
// bleiben nur Zählwerte (textZeichen, textStand), damit die Liste weiß, was durchsuchbar ist. Die Vektoren der
// Abschnitte (e5-small, 384 Zahlen) liegen ebenso verschlüsselt (vektorDaten) mit Zerlegungs-Kennung und Anzahl.
const enc = new TextEncoder(), dec = new TextDecoder();

/** Speichert den erkannten Text verschlüsselt am Beleg; leerer Text löscht ihn. @returns Metadaten */
export async function setBelegText(id, text, proKontext) {
  proKontextPruefen(proKontext);
  const rec = await fileGet(id);
  if (!rec) throw new Error('Beleg nicht gefunden');
  const s = String(text == null ? '' : text).trim();
  if (s) {
    rec.textDaten = await encryptBytesWithKey(proKontext ? proKontext.key : key(), enc.encode(s));
    rec.textZeichen = s.length;
    rec.textStand = new Date().toISOString();
  } else { delete rec.textDaten; rec.textZeichen = 0; delete rec.textStand; }
  // Neuer Text → alte Vektoren gelten nicht mehr.
  delete rec.vektorDaten; delete rec.vektorAnzahl; delete rec.vektorZerlegung; delete rec.vektorModell;
  proKontextPruefen(proKontext);
  await filePut(rec, proKontext?.db);
  const { data: _d, textDaten: _t, vektorDaten: _v, originalDaten: _o, pruefDaten: _p, kiDaten: _k, ...meta } = rec;
  geaendert(id);
  return meta;
}

/** Positionen einer Rechnung (domain/belegPositionen.js) verschlüsselt am Beleg; offen nur Anzahl und „stimmt". */
export async function setBelegPositionen(id, ergebnis, proKontext) {
  proKontextPruefen(proKontext);
  const rec = await fileGet(id);
  if (!rec) throw new Error('Beleg nicht gefunden');
  const e = ergebnis && Array.isArray(ergebnis.positionen) ? ergebnis : null;
  if (e && e.positionen.length) {
    rec.positionenDaten = await encryptBytesWithKey(proKontext ? proKontext.key : key(), enc.encode(JSON.stringify(e)));
    rec.positionenAnzahl = e.positionen.length;
    rec.positionenStimmt = e.stimmt == null ? null : !!e.stimmt;
  } else { delete rec.positionenDaten; rec.positionenAnzahl = 0; delete rec.positionenStimmt; }
  proKontextPruefen(proKontext);
  await filePut(rec, proKontext?.db);
  const { data: _d, textDaten: _t, vektorDaten: _v, originalDaten: _o, pruefDaten: _p, kiDaten: _k, positionenDaten: _q, ...meta } = rec;
  return meta;
}
/** Liest die Positionen (entschlüsselt) oder null. */
export async function getBelegPositionen(id) {
  const rec = await fileGet(id);
  if (!rec || !rec.positionenDaten) return null;
  try { return JSON.parse(dec.decode(await decryptBytesWithKey(key(), rec.positionenDaten))); } catch { return null; }
}

/** Liest den erkannten Text (entschlüsselt) oder ''. */
export async function getBelegText(id) {
  const rec = await fileGet(id);
  if (!rec || !rec.textDaten) return '';
  return dec.decode(await decryptBytesWithKey(key(), rec.textDaten));
}

/** Speichert die Abschnitts-Vektoren verschlüsselt. stuecke = [{text, vec:number[]}], zerlegung = Kennung der Zerlegung. */
export async function setBelegVektoren(id, stuecke, zerlegung, textStand) {
  const db = getActiveDbName();
  const liste = (stuecke || []).map((s) => ({ text: String(s.text || ''), vec: Array.from(s.vec || []).map((x) => Math.round(x * 1e5) / 1e5) }));
  const vektorDaten = await encryptBytesWithKey(key(), enc.encode(JSON.stringify(liste)));
  // In einem Zug: läuft das Einordnen still nebenher, darf es nichts zurücknehmen, was am Beleg gerade geändert wurde. Hat sich der Text geändert, gelten diese Vektoren nicht mehr.
  let veraltet = false;
  const rec = await fileAendern(id, (r) => {
    if (textStand !== undefined && r.textStand !== textStand) { veraltet = true; return false; }
    r.vektorDaten = vektorDaten; r.vektorAnzahl = liste.length; r.vektorZerlegung = String(zerlegung || ''); r.vektorModell = MODELL_KENNUNG;
  }, db);
  if (!rec) throw new Error(veraltet ? 'Der Belegtext hat sich inzwischen geändert' : 'Beleg nicht gefunden');
  return { id, vektorAnzahl: liste.length, vektorZerlegung: rec.vektorZerlegung, vektorModell: rec.vektorModell };
}

/** Liest die Abschnitts-Vektoren (entschlüsselt) oder []. Beschädigtes (falsche Länge, keine Zahl) wird verworfen, nie benutzt. */
export async function getBelegVektoren(id) {
  const rec = await fileGet(id);
  if (!rec || !rec.vektorDaten) return [];
  try { const l = JSON.parse(dec.decode(await decryptBytesWithKey(key(), rec.vektorDaten))); return Array.isArray(l) && l.every((s) => s && vektorGut(s.vec)) ? l : []; } catch { return []; }
}

/** Listet Beleg-Metadaten (ohne die verschlüsselten Inhalte). */
export async function listBelege() {
  const metas = await fileAllMeta();
  metas.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  return metas;
}

/** Entschlüsselt und liefert die Roh-Bytes eines Belegs. */
export async function getBelegBytes(id) {
  const rec = await fileGet(id);
  if (!rec) return null;
  return decryptBytesWithKey(key(), rec.data);
}

/** Das Originalfoto eines Scans (entschlüsselt) oder null. */
export async function getOriginalBytes(id) {
  const rec = await fileGet(id);
  if (!rec || !rec.originalDaten) return null;
  return decryptBytesWithKey(key(), rec.originalDaten);
}

export async function linkBeleg(belegId, buchungId) {
  const rec = await fileGet(belegId);
  if (!rec) throw new Error('Beleg nicht gefunden');
  rec.buchungId = buchungId;
  await filePut(rec);
  geaendert(belegId);
}

export async function deleteBeleg(id) {
  await fileDel(id);
  geaendert(id);
}

// GoBD-Aufbewahrung: reine Helfer in aufbewahrung.js (ohne Speicher-Abhängigkeit), hier re-exportiert.
export { AUFBEWAHRUNG_JAHRE, aufbewahrungBis, istAufbewahrungspflichtig, darfBelegLoeschen } from './aufbewahrung.js';

/** Wandelt Bytes in Standard-Base64 (für die Vision-API). */
export function bytesToBase64(bytes) {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}
