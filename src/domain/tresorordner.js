// src/domain/tresorordner.js
// Gemeinsamer Tresorordner der Pro-Apps (Schritt C/C2, Klaus 2026-10-27) — REINE LOGIK ohne DOM/IndexedDB/Brücke.
// Die Ordnerschicht selbst ist nativ (de.familyprojekt.tresor, Quelle Workflow PDF Pro); hier steht nur, was die
// Web-App darüber wissen muss: Fächer, Format der automatischen Sicherung, wann sie fällig ist, Suche über die
// Inhaltsverzeichnisse (Wortsuche wie bei den Belegen).

import { normalisieren, suchFrage, frageTreffer, vorbereitet, ausschnitt } from './belegsuche.js';
import { htmlZuText } from './mailEml.js';

/** Fächer in der Reihenfolge der Anzeige; `eigen` = BookLedgerPro schreibt, `eingang` = Übergabefach an BookLedgerPro. */
// Alle neun Fächer (Fach.java, Stand 01.11.2026); `app` = welche App dort schreibt (für „gefunden in …“, Klaus 2026-11-09).
export const FAECHER = Object.freeze([
  { fach: 'bookledgerpro', ordner: 'BookLedgerPro', eigen: true, app: 'BookLedgerPro' },
  { fach: 'eingang-bookledgerpro', ordner: 'Eingang-BookLedgerPro', eingang: true, app: 'BookLedgerPro' },
  { fach: 'private-brain', ordner: 'Private Brain', app: 'Private Brain Pro' },
  { fach: 'workflow-pdf-pro', ordner: 'Workflow PDF Pro', app: 'Workflow PDF Pro' },
  { fach: 'eingang-workflowpdf', ordner: 'Eingang-WorkflowPDF', app: 'Workflow PDF Pro' },
  { fach: 'familienakte', ordner: 'Familienakte', app: 'Meine Familienakte' },
  { fach: 'eingang-familienakte', ordner: 'Eingang-Familienakte', app: 'Meine Familienakte' },
  { fach: 'private-brain-v3', ordner: 'Private Brain V3', app: 'Private Brain V3' },
  { fach: 'eingang-private-brain', ordner: 'Eingang-Private-Brain', app: 'Private Brain Pro' },
]);

export const SICHERUNG_MAGIC = 'BLPR-TRESORORDNER-SICHERUNG';
export const SICHERUNG_ORDNER = 'Sicherung';
export const BELEG_ORDNER = 'Belege';
/** Automatische Sicherung höchstens alle 10 Minuten, und nur wenn sich etwas geändert hat. */
export const SICHERUNG_ABSTAND_MS = 10 * 60 * 1000;

/**
 * Inhalt der automatischen Sicherung: der Rohbestand der App (`dumpAll()`), wie er in der IndexedDB liegt.
 * Die Buchungen darin sind schon mit dem Tresor-Schlüssel der App verschlüsselt; das Fach verschlüsselt die Datei
 * ein zweites Mal (PBV1). Zum Wiederherstellen braucht es also das Ordner-Passwort UND das App-Passwort (oder Shamir).
 */
export function sicherungInhalt(dump, { erstellt = new Date(), app = 'BookLedgerPro' } = {}) {
  if (!dump || typeof dump !== 'object') throw new Error('Sicherung: kein Bestand');
  return JSON.stringify({ magic: SICHERUNG_MAGIC, format: 1, erstellt: erstellt.toISOString(), app, data: {
    kv: dump.kv || {}, records: dump.records || [], files: dump.files || [],
  } });
}

/** Liest eine Sicherung aus dem Fach; wirft bei fremdem oder beschädigtem Inhalt. Ergebnis passt zu importSnapshot. */
export function sicherungLesen(text) {
  let o;
  try { o = JSON.parse(text); } catch { throw new Error('Sicherung beschädigt'); }
  if (!o || o.magic !== SICHERUNG_MAGIC || o.format !== 1 || !o.data || typeof o.data !== 'object') throw new Error('Keine BookLedgerPro-Sicherung aus dem Tresorordner');
  const { kv, records, files } = o.data;
  if (typeof kv !== 'object' || !Array.isArray(records) || !Array.isArray(files)) throw new Error('Sicherung beschädigt');
  return o;
}

/** Sortierbarer Name mit Zeitstempel. */
export function sicherungName(date = new Date()) {
  return `bookledgerpro-tresorordner-${date.toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;
}

/** Kurzer, unverfänglicher Auszug fürs Inhaltsverzeichnis (keine Buchungsinhalte). */
export function sicherungAuszug(dump) {
  const r = (dump && dump.records || []).length, f = (dump && dump.files || []).length;
  return `Datensicherung BookLedgerPro · ${r} Datensätze · ${f} Belege`;
}

/** Schlüssel, die sich durch die Sicherung selbst ändern — sie dürfen den Fingerabdruck nicht bewegen. */
export const FLUECHTIG = Object.freeze(['lastBackupAt']);

/** Text, aus dem der Fingerabdruck des Bestands gerechnet wird (ohne flüchtige Merker). */
export function fingerabdruckText(dump) {
  const kv = {};
  for (const [k, v] of Object.entries((dump && dump.kv) || {})) if (!FLUECHTIG.includes(k)) kv[k] = v;
  return JSON.stringify({ kv, records: (dump && dump.records) || [], files: (dump && dump.files) || [] });
}

/** Fällig, wenn sich der Bestand geändert hat und die letzte Sicherung lange genug her ist (oder es keine gab). */
export function sicherungFaellig({ jetzt, letzteZeit = 0, letzterFingerabdruck = '', fingerabdruck, abstand = SICHERUNG_ABSTAND_MS, sofort = false } = {}) {
  if (!fingerabdruck) return false;
  if (fingerabdruck === letzterFingerabdruck) return false;
  if (sofort || !letzteZeit) return true;
  return jetzt - letzteZeit >= abstand;
}

export function istSicherung(e) { return !!(e && e.verschluesselung === 'fpt1' && String(e.verweis || '').startsWith(SICHERUNG_ORDNER + '/')); }

/** Kann BookLedgerPro die Datei öffnen? Nur im gemeinsamen Format; App-eigene Dateien (z. B. Private Brain) nicht. */
export function oeffenbar(e) { return !!(e && e.verschluesselung === 'fpt1'); }

/** Text, über den gesucht wird. */
export function eintragSuchtext(e) {
  return [e && e.name, e && e.auszug, e && e.art].filter(Boolean).join(' · ');
}

/**
 * Wortsuche über die Einträge aller Fächer (UND über alle Wörter, Beiwerk und Alltagswörter wie bei den Belegen).
 * @param {{fach:string, eintraege:object[]}[]} faecher
 * @returns {{fach:string, eintrag:object, ausschnitt:string}[]} neueste zuerst
 */
export function eintraegeSuchen(faecher, frage) {
  const f0 = suchFrage(frage), leer = !f0.woerter.length && !f0.gruppen.length;
  const aus = [];
  for (const f of faecher || []) for (const e of f.eintraege || []) {
    if (imPapierkorb(e)) continue;
    const text = eintragSuchtext(e), treffer = leer ? null : frageTreffer(vorbereitet(e.name, text), f0);
    if (leer || treffer) aus.push({ fach: f.fach, eintrag: e, ausschnitt: leer ? (e.auszug || '') : ausschnitt(text, f0.fund), stufe: treffer ? treffer.stufe : 0 });
  }
  // nach Alltagswörtern: das Papier selbst vor einem, das es nur erwähnt; sonst neueste zuerst
  return aus.sort((a, b) => (f0.gruppen.length ? b.stufe - a.stufe : 0) || (b.eintrag.datum || 0) - (a.eintrag.datum || 0));
}

/** Für die Bedeutungssuche: ein Text je Eintrag (Name + Auszug), normalisiert gekürzt. */
export function bedeutungsText(e) { return normalisieren(eintragSuchtext(e)).slice(0, 600); }

/** Alle elf Fach-Ordner des gemeinsamen Tresors (Fach.java im Paket de.familyprojekt.tresor, Stand Workflow PDF Pro 0ea20ad, 08.12.2026:
 *  dazu Eingang-Private-Akte und das gemeinsame Fach Maske-Profile). */
export const FACH_ORDNER = Object.freeze(['Private Brain', 'Workflow PDF Pro', 'BookLedgerPro', 'Familienakte', 'Private Brain V3',
  'Eingang-BookLedgerPro', 'Eingang-WorkflowPDF', 'Eingang-Familienakte', 'Eingang-Private-Brain', 'Eingang-Private-Akte', 'Maske-Profile']);
/** Der Verwaltungsordner im Tresor (Schlüsselplätze, Verzeichnis, Marken) — nie selbst wählen. */
export const VERWALTUNG_ORDNER = 'Tresorordner';

/** Falsch gewählter Ordner (gemeinsamer Plan 2026-11-03)? Nach dem letzten Teil des Pfads:
 *  'verwaltung' (der Unterordner „Tresorordner“), 'fach' (ein App-/Eingangsordner im Tresor), sonst ''. */
export function ordnerArt(pfad) {
  const name = String(pfad || '').split('/').filter(Boolean).pop() || '';
  const n = name.trim().toLowerCase();
  if (!n) return '';
  if (n === VERWALTUNG_ORDNER.toLowerCase()) return 'verwaltung';
  return FACH_ORDNER.some((f) => f.toLowerCase() === n) ? 'fach' : '';
}

/** Klartext für Fehlercodes der Brücke. */
export function fehlerText(code) {
  const c = String(code && code.message || code || '');
  const k = Object.keys(FEHLER).find((x) => c.includes(x));
  return k ? FEHLER[k] : 'Das ging nicht (' + (c || 'unbekannt') + ').';
}
const FEHLER = {
  TRESOR_UEBERGABE_FREMD: 'Die Übergabe gehört zu einem anderen Tresor. Bitte den zugehörigen Ordner öffnen.',
  TRESOR_UEBERGABE_PRUEFSUMME: 'Die Originaldatei stimmt nicht mit der Übergabe überein. Der Eingang wurde nicht bestätigt.',
  TRESOR_UEBERGABE_KONFLIKT: 'Diese Übergabekennung bezeichnet bereits eine andere Fassung. Bitte die Datei neu weitergeben.',
  TRESOR_UEBERGABE_UNGUELTIG: 'Die Übergabe ist unvollständig oder unzulässig. Bitte erneut aus der Quell-App weitergeben.',
  TRESOR_DATEI_ZU_GROSS: 'Für eine Pro-Übergabe sind höchstens 20 MiB je Datei möglich.',
  TRESOR_UMGEZOGEN: 'Dieser Tresor wurde verschoben. Bitte seinen neuen Ort verbinden.',
  TRESOR_PASSWORT_FALSCH: 'Das Passwort stimmt nicht. Es wurde nichts verändert.',
  TRESOR_PASSWORT_KURZ: 'Das Passwort braucht mindestens 10 Zeichen.',
  TRESOR_PASSWORT_UNGLEICH: 'Die beiden Passwörter sind nicht gleich.',
  TRESOR_DA: 'In diesem Ordner liegt schon ein Tresorordner. Bitte entsperren statt neu anlegen.',
  TRESOR_ORDNER_UNTERORDNER: 'Das ist ein Ordner im Tresor (ein Fach, ein Eingang oder „Tresorordner“). Bitte den Speicher (SD-Karte, Gerät) wählen. Es wurde nichts verändert.',
  TRESOR_ORDNER_MEHRERE: 'In diesem Speicher liegen mehrere Tresore. Bitte direkt den gewünschten Tresor-Ordner wählen. Es wurde nichts verändert.',
  TRESOR_NAME_UNGUELTIG: 'Dieser Ordnername geht nicht (keine Zeichen wie / \\ : * ? " < > |, nicht der Name eines Fachs). Es wurde nichts angelegt.',
  TRESOR_NAME_BELEGT: 'Ein Ordner mit diesem Namen liegt dort schon und hat Inhalt. Bitte einen anderen Namen wählen.',
  TRESOR_ORDNER_IST_FACH: 'Das ist der Ordner einer App (z. B. „Private Brain“). Bitte den Ordner darüber wählen.',
  TRESOR_KEIN_ORDNER: 'Noch kein Ordner gewählt.',
  TRESOR_GESPERRT: 'Der Tresorordner ist gesperrt.',
  TRESOR_ORDNER_NICHT_ERREICHBAR: 'Der Ordner ist gerade nicht erreichbar (SD-Karte, Freigabe?).',
  TRESOR_BESCHAEDIGT: 'Eine Datei im Tresorordner ist beschädigt oder wurde verändert. Nichts wurde überschrieben.',
  TRESOR_ERSATZ_INCOMPLETE: 'Es braucht mindestens drei Teile des Ersatzschlüssels.',
  TRESOR_ERSATZ_TYPO: 'Ein Teil des Ersatzschlüssels hat einen Tippfehler.',
  TRESOR_ERSATZ_UNBEKANNT: 'Diese Teile gehören nicht zu diesem Tresorordner (oder zu einem älteren Satz).',
  TRESOR_ERSATZ_MIXED: 'Die Teile stammen aus verschiedenen Sätzen.',
  TRESOR_ERSATZ_DUPLICATE: 'Ein Teil wurde doppelt eingegeben.',
  TRESOR_FACH_SCHLUESSEL_FEHLT: 'Im Tresor fehlt die Schlüsseldatei eines Fachs, in dem schon etwas liegt. Es wurde nichts geschrieben. Bitte die Datei fach-….json im Ordner „Tresorordner“ aus einer Kopie des Tresors zurückholen.',
  TRESOR_FACH_SCHLUESSEL_ANDERS: 'Die Schlüsseldatei eines Fachs im Tresor wurde ausgetauscht. Es wurde nichts geschrieben. Bitte den Tresor sperren und neu öffnen.',
  TRESOR_FACH_FREMD: 'In dieses Fach schreibt nur seine App. BookLedgerPro liest es nur.',
  TRESOR_NUR_IN_DER_APP: 'Diese Datei öffnet nur ihre eigene App.',
  TRESOR_EINTRAG_FEHLT: 'Diese Datei ist nicht mehr im Tresorordner (in ihrer App gelöscht). Die Liste ist neu geladen.',
};

// ---- Tresorordner-Ansicht 1 → 2 → 4 → 3 (Klaus 2026-10-28) ----------------------------------------------------------

/** Kann BookLedgerPro diesen Eintrag als Beleg übernehmen? Gemeinsames Format, keine eigene Sicherung, nicht aus dem eigenen Fach. */
export function uebernehmbar(fach, e) { return !!(fach && fach.fach !== 'bookledgerpro' && oeffenbar(e) && !istSicherung(e)); }

/** 1 · „Neu im Tresorordner“: übernehmbare Einträge ohne Marke „übernommen“, neueste zuerst. */
export function neueEintraege(faecher) {
  const aus = [];
  for (const f of faecher || []) for (const e of f.eintraege || []) if (uebernehmbar(f, e) && !imPapierkorb(e) && !(f.marken && f.marken.has(e.id))) aus.push({ fach: f.fach, eintrag: e });
  return aus.sort((a, b) => (b.eintrag.datum || 0) - (a.eintrag.datum || 0));
}

/** 2 · Einträge eines Fachs nach Unterordner (erstes Stück des Verweises, z. B. „Mails“, „Belege“), Ordner alphabetisch,
 *  Einträge darin neueste zuerst. Einträge ohne Unterordner stehen in der Gruppe '' (vorn). */
export function unterordnerGruppen(eintraege) {
  const m = new Map();
  for (const e of eintraege || []) {
    const v = String((e && e.verweis) || ''), i = v.indexOf('/');
    const ordner = i > 0 ? v.slice(0, i) : '';
    if (!m.has(ordner)) m.set(ordner, []);
    m.get(ordner).push(e);
  }
  return [...m.entries()].sort((a, b) => (a[0] === '' ? -1 : b[0] === '' ? 1 : a[0].localeCompare(b[0], 'de')))
    .map(([ordner, liste]) => ({ ordner, eintraege: liste.sort((a, b) => (b.datum || 0) - (a.datum || 0)) }));
}

/** Die anderen Pro-Apps, die BookLedgerPro starten darf (Schlüssel = Kennung im Tresorordner). */
export const PRO_APPS = Object.freeze({ 'private-brain': 'Private Brain Pro', 'workflow-pdf-pro': 'Workflow PDF Pro' });

/** 3 · In welcher App öffnet sich ein Eintrag, den BookLedgerPro nicht lesen kann? Schreiber zuerst, sonst das Fach. */
export function appFuer(fach, e) {
  const k = (e && PRO_APPS[e.schreiber]) ? e.schreiber : (fach && PRO_APPS[fach.fach]) ? fach.fach : null;
  return k ? { app: k, name: PRO_APPS[k] } : null;
}

// ---- Papierkorb in fremden Fächern (Bausitzung J, Klaus' Gerätetest 09.12.2026) -------------------------------------------
// Private Brain legt gelöschte Mails 7 Tage in einen Papierkorb im eigenen Fach und löscht danach endgültig (Sitzung I dort).
// BookLedgerPro zeigt den Papierkorb nicht in der normalen Liste, nicht in „Neu“, nicht in der Suche und nicht in „Überall
// suchen“ – höchstens eingeklappt „Papierkorb · n“. Erkannt am Verweis: ein Pfadstück heißt „Papierkorb“ (Groß/klein egal).
export const PAPIERKORB_ORDNER = 'Papierkorb';
export function imPapierkorb(e) {
  return String((e && e.verweis) || '').split('/').slice(0, -1).some((s) => s.trim().toLowerCase() === 'papierkorb');
}
/** Antwort von verzeichnis() aufteilen: { …, eintraege: ohne Papierkorb, papierkorb: [...] }. */
export function papierkorbTrennen(r) {
  const alle = (r && Array.isArray(r.eintraege)) ? r.eintraege : [];
  return { ...(r || {}), eintraege: alle.filter((e) => !imPapierkorb(e)), papierkorb: alle.filter(imPapierkorb) };
}

// ---- Mails im Tresorordner (Bausitzung J, 2026-12-09) ------------------------------------------------------------------------
/** Ist der Eintrag eine Mail (.eml)? */
export function istMailEintrag(e) {
  return !!e && (String(e.art || '').toLowerCase() === 'message/rfc822' || /\.eml$/i.test(String(e.name || '')));
}

/** Größe für die Anzeige („12 KB“, „1,4 MB“). */
export function groesseText(n) {
  n = Number(n) || 0;
  return n >= 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
}

/** Kopf + Text + Anhänge einer gelesenen Mail (parseEml) für die Ansicht; ohne Datei (Zeile „app“) nur Name, Datum, Kurzfassung. */
export function mailAnsicht(e, m) {
  if (m) {
    const k = m.kopf || {};
    return { ganz: true, betreff: k.betreff || String((e && e.name) || '').replace(/\.eml$/i, ''), von: k.von || '', an: k.an || '', datum: k.datum || '',
      messageId: k.messageId || '', text: (m.text || '').trim() || htmlZuText(m.html || ''),
      anhaenge: (m.anhaenge || []).filter((a) => !a.inline).map((a) => ({ name: a.name, typ: a.typ, groesse: (a.bytes && a.bytes.length) || 0 })) };
  }
  return { ganz: false, betreff: String((e && e.name) || '').replace(/\.eml$/i, ''), von: '', an: '', datum: e && e.datum ? new Date(e.datum).toISOString() : '',
    messageId: '', text: String((e && e.auszug) || ''), anhaenge: [] };
}

/** Bausitzung J, Punkt 3: Auftrag für „In ‹App› öffnen“ – geht als String-Extra fp_oeffnen an die andere App, damit sie an der
 *  richtigen Mail aufgeht. Vertrag (Hauptsitzung): {"art":"mail","datei":"<Name .eml im Fach>","messageId":"<Message-ID-Kopf>"};
 *  dazu id und verweis des Eintrags, damit Private Brain die Mail auch ohne Message-ID findet (heutige Zeilen haben keine).
 *  Kein Mail-Eintrag → '' (nur starten). */
export function oeffnenAuftrag(e, messageId = '') {
  if (!istMailEintrag(e)) return '';
  return JSON.stringify({ art: 'mail', datei: String(e.name || ''), messageId: String(messageId || ''), id: String(e.id || ''), verweis: String(e.verweis || '') });
}
