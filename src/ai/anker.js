// src/ai/anker.js
// Datenschutz-Modi, Bau-Schritt 2 — ANKER-QUELLE.
// Sammelt die EXAKTEN, bekannten Identifikatoren der eigenen Stammdaten (Kunden,
// Mitarbeiter, Firmenprofil) als typisierte Anker für `pseudonym.tokenize()`. Diese
// Anker sind das, was die App sicher als personenbezogen/eigen kennt — der Gegenpart
// zur „Anker = exakter Identifikator"-Regel des reinen Logik-Moduls.
//
// `baueAnker()` ist reine, node-getestete Logik. `ladeAnker()` zieht die Quellen aus
// dem verschlüsselten Speicher + den Settings (Browser/IndexedDB — nicht headless-E2E).

import { ANKER_TYP } from './pseudonym.js';

// Sehr kurze Werte (Initialen, „AG") richten mehr Lärm als Schutz an → verwerfen.
const MIN_LEN = 3;

function add(liste, gesehen, wert, typ) {
  const w = String(wert == null ? '' : wert).trim();
  if (w.length < MIN_LEN) return;
  if (gesehen.has(w)) return;
  gesehen.add(w);
  liste.push({ wert: w, typ });
}

/**
 * Baut die typisierte Anker-Liste aus den Stammdaten (rein, testbar).
 * @param {{kunden?:Array, mitarbeiter?:Array, firma?:object}} quellen
 * @returns {{wert:string, typ:string}[]} entdoppelt, Kurz-/Leerwerte verworfen.
 */
export function baueAnker({ kunden = [], mitarbeiter = [], firma = {} } = {}) {
  const liste = [];
  const gesehen = new Set();
  // Eigene Firma zuerst (taucht z.B. in Ausgangsrechnungs-Text auf).
  add(liste, gesehen, firma.name, ANKER_TYP.FIRMA);
  add(liste, gesehen, firma.anschrift, ANKER_TYP.ADRESSE);
  add(liste, gesehen, firma.iban, ANKER_TYP.IBAN);
  add(liste, gesehen, firma.ustId, ANKER_TYP.USTID);
  add(liste, gesehen, firma.steuernummer, ANKER_TYP.STEUERNR);
  for (const k of kunden) {
    add(liste, gesehen, k.name, ANKER_TYP.PERSON);
    add(liste, gesehen, k.email, ANKER_TYP.EMAIL);
    add(liste, gesehen, k.adresse, ANKER_TYP.ADRESSE);
    add(liste, gesehen, k.ustId, ANKER_TYP.USTID);
    add(liste, gesehen, k.telefon, 'TELEFON');
  }
  for (const m of mitarbeiter) add(liste, gesehen, m.name, ANKER_TYP.PERSON);
  return liste;
}

// Von Hand eingetragen (Klaus 2026-10-14, wie „Weitere Namen" im Sende-Prüfer und in
// Workflow-Needs): ein Mensch weiß, dass „Müller" ein Name ist und „Müller-Thurgau" ein Wein.
// Zwei Listen in den Einstellungen, je ein Eintrag pro Zeile:
//   kiWeitereNamen  — wird IMMER verdeckt (auch wenn es in keinen Stammdaten steht)
//   kiNieVerdecken  — bleibt wörtlich stehen und schirmt die Namen darin ab
const HAND_MIN = 2;
export const HAND_TYP = 'NAME';

/** Zerlegt den Inhalt eines Eingabefelds in Einträge (Zeilen, auch „;"), getrimmt, entdoppelt. */
export function handListe(eingabe) {
  const roh = Array.isArray(eingabe) ? eingabe : String(eingabe == null ? '' : eingabe).split(/[\n;]+/);
  const out = [], gesehen = new Set();
  for (const z of roh) {
    const w = String(z == null ? '' : z).trim();
    if (w.length < HAND_MIN || gesehen.has(w)) continue;
    gesehen.add(w); out.push(w);
  }
  return out;
}

/**
 * Die Anker aus den beiden Hand-Listen (rein, testbar). Schutz-Einträge kommen ZUERST,
 * damit bei gleichem Wort „nie verdecken" gewinnt.
 * @param {{kiWeitereNamen?:string[]|string, kiNieVerdecken?:string[]|string}} settings
 * @returns {{wert:string, typ:string, schutz?:true}[]}
 */
export function handAnker(settings = {}) {
  const schutz = handListe(settings.kiNieVerdecken).map((wert) => ({ wert, typ: 'SCHUTZ', schutz: true }));
  const namen = handListe(settings.kiWeitereNamen).map((wert) => ({ wert, typ: HAND_TYP }));
  return [...schutz, ...namen];
}

/**
 * Lädt die Anker aus dem verschlüsselten Speicher (Kunden, Mitarbeiter) + dem
 * Firmenprofil (Settings). Browser/IndexedDB — NICHT headless-E2E getestet.
 * Wirft bei Fehlern: eine leere Liste hieße „nichts zu verdecken“ (ai/kiTor.js sendet dann nichts).
 *
 * Ist `text` gesetzt UND die Einstellung `nerPii` nicht ausdrücklich `false`, werden
 * zusätzlich im Text erkannte PII-Muster (E-Mail/IBAN/USt-IdNr/Steuernr./Telefon
 * Dritter, die NICHT in den Stammdaten stehen) als weitere Anker ergänzt — die
 * exakten Stammdaten-Anker behalten Vorrang (siehe `ner.kombiniereAnker`).
 *
 * Ist die Einstellung `briefkastenScopes === true`, werden die Stammdaten-Anker statt
 * flach über den **dreistufigen Briefkasten** (Mandant ⊃ Firma ⊃ Person, `ai/briefkasten.js`)
 * erzeugt → die Token tragen dann die Hierarchie (`[[FIRMA_2_IBAN_1]]`, `[[FIRMA_1_PERSON_1]]`).
 * Downstream bleibt alles gleich: es ist weiterhin eine `{wert,typ}[]`-Liste für `tokenize()`.
 * @param {string} [text] der vor dem KI-Versand zu maskierende Klartext.
 * @returns {Promise<{wert:string,typ:string}[]>}
 */
export async function ladeAnker(text) {
  const exakt = await stammAnker(), { getSettings } = await import('../state.js');
  if (!text) return exakt;
  const [ner, muster, liste] = await Promise.all([import('./ner.js'), import('./namensmuster.js'), import('../vendor/maskenliste/maske.mjs')]);
  return textAnkerMit(exakt, text, getSettings() || {}, { ...ner, ...muster, listeMitTrenner: liste.listeMitTrenner });
}

/** Nur das Gespeicherte: Hand-Listen, Kunden, Mitarbeiter, Firma. */
export async function stammAnker() {
  const [{ listKunden, listMitarbeiter }, { getSettings }] = await Promise.all([
    import('../domain/crm-store.js'),
    import('../state.js'),
  ]);
  // Kein Auffangen: fehlen die Stammdaten, darf nicht so getan werden, als gäbe es keine.
  const [kunden, mitarbeiter] = await Promise.all([listKunden(), listMitarbeiter()]);
  const settings = getSettings() || {};
  const firma = settings.firma || {};
  let exakt;
  if (settings.briefkastenScopes === true) {
    const [{ baueBriefkasten, briefkastenAnker }, mandant] = await Promise.all([
      import('./briefkasten.js'),
      aktiverMandantInfo(),
    ]);
    exakt = briefkastenAnker(baueBriefkasten({ mandant, firma, kunden, mitarbeiter }));
  } else {
    exakt = baueAnker({ kunden, mitarbeiter, firma });
  }
  // Die Hand-Listen vorn: „nie verdecken" schlägt einen gleichnamigen Stammdaten-Anker.
  exakt = [...handAnker(settings), ...exakt];
  return exakt;
}

/** Dazu, was der Text selbst verrät (rein; bausteine = ner.js + namensmuster.js + listeMitTrenner aus vendor/maskenliste). */
export function textAnkerMit(exakt, text, settings, { kombiniereAnker, musterAnker, listeMitTrenner, EXTERN_SCOPE }) {
  const scope = settings.briefkastenScopes === true ? EXTERN_SCOPE : undefined;
  let liste = exakt;
  // Im Briefkasten-Modus tragen die exakten Anker Hierarchie-Scopes → die Fremd-PII
  // wird unter dem externen Scope (EXTERN_*) gruppiert, damit sie sich sichtbar von
  // den bekannten Mandant-/Firmen-Entitäten abhebt. Im flachen Modus bleibt sie flach.
  if (settings.nerPii !== false) liste = kombiniereAnker(exakt, text, { scope });
  // Namen nach Muster (Klaus 2026-10-26, ai/namensmuster.js): Anrede, z. Hd./Ansprechpartner, Vor- + Nachname,
  // Firma mit Rechtsform. „Nie verdecken" schirmt ab; was schon exakt bekannt ist, bleibt beim exakten Anker.
  if (settings.namensmuster !== false) liste = [...liste, ...musterAnker(text, { schutz: handListe(settings.kiNieVerdecken), bekannt: liste.map((a) => a.wert), scope })];
  // Listen mit Überschrift („Name – Klasse“, „Nachname, Vorname | Betrag“): Namen, die kein Muster kennt, stehen unter der Personenspalte (0.1.39).
  const nie = new Set(handListe(settings.kiNieVerdecken).map((x) => x.toLocaleLowerCase('de')));
  if (settings.namensmuster !== false) liste = [...liste, ...listeMitTrenner(text).filter((x) => !nie.has(x.toLocaleLowerCase('de'))).map((wert) => ({ wert, typ: scope ? `${scope}_PERSON` : ANKER_TYP.PERSON, grund: 'liste' }))];
  return liste;
}

// Liest — best effort — den aktiven Mandanten (Name/ID) aus der unverschlüsselten
// Mandanten-Registry. Fehlt sie/schlägt fehl → `{}` (Briefkasten kommt ohne Mandant aus).
async function aktiverMandantInfo() {
  try {
    const [{ ladeRegistry }, { aktiverMandant }] = await Promise.all([
      import('../core/mandantenStore.js'),
      import('../domain/mandanten.js'),
    ]);
    const registry = await ladeRegistry();
    return aktiverMandant(registry) || {};
  } catch {
    return {};
  }
}
