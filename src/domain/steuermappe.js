// src/domain/steuermappe.js
// „Steuermappe <Jahr>“ (Fassung 1, Klaus 2026-12-08): die Familienakte sammelt die Steuerbelege eines Jahres und gibt
// die Mappe als `steuermappe-<jahr>.json` an BookLedgerPro (Datei oder Pro-Tresor-Fach `eingang-bookledgerpro` mit
// `bezug: "steuermappe-<jahr>"`). BookLedgerPro legt sie als JAHRESDATENSATZ ab, rechnet je Kategorie/Anlage zusammen
// und zeigt eine Ausfüllhilfe. Keine Buchung, keine Soll/Haben-Sprache, keine Steuerberechnung, nichts an ELSTER.
// Reine Funktionen — kein Netz, kein DOM. Plan: Meine-Familienakte docs/PLAN_2026-12-08_STEUERMAPPE.md.
//
// Format (Auszug): { "art":"steuermappe","fassung":1,"quelle":"familienakte","jahr":2025,"erstellt":"…",
//   "personen":[{"id":"p1","rolle":"steuerpflichtig","name"?:"…"}],
//   "posten":[{"id":"…","datum":"2025-03-14","cent":12900,"richtung":"aus","steuerart":"werbungskosten","anlage":"N",
//     "unterart":"arbeitsmittel","person":"p1","absender":"…","text":"…","ersetzt"?:"<id>",
//     "beleg":{"dokumentId":"…","name":"….pdf","sha256":"…"}}], "summen":[…], "anlagen":{…} }
// Cent sind positiv. Gleiche `id` = derselbe Posten; eine Korrektur ist ein neuer Posten mit `ersetzt`.
// `summen` der Mappe werden nur zum Gegenrechnen gelesen — gezählt wird aus den Posten.

export const SM_ART = 'steuermappe';
export const SM_FASSUNG = 1;
export const SM_BEZUG = /^steuermappe-(\d{4})$/;

const istTag = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ''));
const kurz = (s, n = 200) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
const schluessel = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '');

// ---- Kategorien: dieselben wie die Steuermappe (Alltagswort groß, Fachbegriff klein) ----------------------------------
// `namen` = Schreibweisen für `steuerart`, die als diese Kategorie gelten (Vorschau-Kürzel und Fachbegriffe).
export const KATEGORIEN = Object.freeze([
  { key: 'lohn', wort: 'Lohn & Gehalt', fach: 'Anlage N', anlage: 'N', namen: ['lohn', 'gehalt', 'arbeitslohn', 'lohnsteuerbescheinigung', 'n'] },
  { key: 'arbeit', wort: 'Arbeit & Pendeln', fach: 'Werbungskosten · Anlage N', anlage: 'N', namen: ['arbeit', 'werbungskosten', 'pendeln', 'wk'] },
  { key: 'vorsorge', wort: 'Versicherungen & Vorsorge', fach: 'Sonderausgaben · Vorsorgeaufwand', anlage: 'Vorsorgeaufwand', namen: ['vers', 'versicherung', 'versicherungen', 'vorsorge', 'vorsorgeaufwand'] },
  { key: 'kinder', wort: 'Kinder', fach: 'Anlage Kind', anlage: 'Kind', namen: ['kinder', 'kind', 'kinderbetreuung'] },
  { key: 'haus', wort: 'Haus & Handwerker', fach: '§ 35a · haushaltsnahe Dienste', anlage: 'Haushaltsnahe Aufwendungen', namen: ['haus', 'handwerker', 'haushaltsnah', 'haushaltsnahe', '35a', 'haushaltsnaheaufwendungen'] },
  { key: 'gesundheit', wort: 'Gesundheit', fach: 'Außergewöhnliche Belastungen', anlage: 'Außergewöhnliche Belastungen', namen: ['gesund', 'gesundheit', 'krankheit', 'krankheitskosten', 'agb', 'aussergewoehnlichebelastungen'] },
  { key: 'spenden', wort: 'Spenden & Beiträge', fach: 'Sonderausgaben', anlage: 'Sonderausgaben', namen: ['spenden', 'spende', 'beitraege', 'sonderausgaben', 'zuwendungen'] },
  { key: 'geld', wort: 'Geldanlage', fach: 'Anlage KAP', anlage: 'KAP', namen: ['geld', 'geldanlage', 'kapital', 'kapitalertraege', 'kap'] },
  { key: 'vermietung', wort: 'Vermietung', fach: 'Anlage V', anlage: 'V', namen: ['vermietung', 'miete', 'v'] },
  { key: 'finanzamt', wort: 'Briefe vom Finanzamt', fach: 'Bescheide, Schreiben', anlage: '', namen: ['finanzamt', 'bescheid', 'briefe'] },
  { key: 'sonstiges', wort: 'Noch nicht eingeordnet', fach: 'ohne Kategorie', anlage: '', namen: [] },
]);
const KAT_NACH_NAME = new Map(KATEGORIEN.flatMap((k) => k.namen.map((n) => [n, k.key])));

/** Kategorie-Schlüssel für einen Posten (steuerart, sonst anlage); unbekannt → 'sonstiges'. */
export function kategorieVon(p) {
  const s = schluessel(p && p.steuerart);
  if (KAT_NACH_NAME.has(s)) return KAT_NACH_NAME.get(s);
  const a = schluessel(p && p.anlage);
  if (a === 'kap') return 'geld';
  if (a === 'v') return 'vermietung';
  if (a === 'kind') return 'kinder';
  return 'sonstiges';
}

// ---- Ausfüllhilfe Anlage N · Werbungskosten -------------------------------------------------------------------------
// Feldnamen wie in den Formularen; Zeilennummern wechseln von Jahr zu Jahr und werden darum NICHT genannt.
export const WERBUNGSKOSTEN_FELDER = Object.freeze([
  { key: 'wege', feld: 'Wege zwischen Wohnung und erster Tätigkeitsstätte', namen: ['wege', 'pendeln', 'fahrtkosten', 'entfernung', 'entfernungspauschale', 'fahrt', 'fahrten', 'monatskarte', 'jobticket'] },
  { key: 'arbeitsmittel', feld: 'Arbeitsmittel', namen: ['arbeitsmittel', 'fachliteratur', 'fachbuch', 'arbeitskleidung', 'computer', 'werkzeug', 'bueromaterial'] },
  { key: 'homeoffice', feld: 'Tagespauschale / häusliches Arbeitszimmer', namen: ['homeoffice', 'arbeitszimmer', 'tagespauschale', 'homeofficepauschale'] },
  { key: 'fortbildung', feld: 'Fortbildungskosten', namen: ['fortbildung', 'weiterbildung', 'fortbildungskosten', 'kurs', 'seminar'] },
  { key: 'verband', feld: 'Beiträge zu Berufsverbänden', namen: ['verband', 'berufsverband', 'gewerkschaft', 'berufsverbaende'] },
  { key: 'reise', feld: 'Reisekosten bei beruflich veranlassten Auswärtstätigkeiten', namen: ['reise', 'reisekosten', 'dienstreise', 'auswaertstaetigkeit'] },
  { key: 'doppelt', feld: 'Doppelte Haushaltsführung', namen: ['doppelt', 'doppeltehaushaltsfuehrung', 'zweitwohnung'] },
  { key: 'weitere', feld: 'Weitere Werbungskosten', namen: [] },
]);
const WK_NACH_NAME = new Map(WERBUNGSKOSTEN_FELDER.flatMap((f) => f.namen.map((n) => [n, f.key])));
export function werbungskostenFeld(p) { return WK_NACH_NAME.get(schluessel(p && p.unterart)) || 'weitere'; }

// Arbeitnehmer-Pauschbetrag je Jahr (Cent). Nur belegte Jahre — fehlt ein Jahr, nennt die Ansicht keinen Betrag.
// Quelle: § 9a Satz 1 Nr. 1 Buchst. a EStG (2022: 1.200 €, ab 2023: 1.230 €). Neue Jahre hier eintragen, nicht im Code verstreut.
export const PAUSCHBETRAG_ARBEITNEHMER = Object.freeze({ 2022: 120000, 2023: 123000, 2024: 123000, 2025: 123000 });

// ---- Erkennen und Lesen --------------------------------------------------------------------------------------------

/** Erkennt die Steuermappe an Text oder Objekt (ohne zu werfen). */
export function istSteuermappe(eingabe) {
  try {
    const o = typeof eingabe === 'string' ? JSON.parse(String(eingabe).replace(/^﻿/, '')) : eingabe;
    return !!o && o.art === SM_ART;
  } catch { return false; }
}

/** Jahr aus einem Übergabe-Bezug `steuermappe-<jahr>` (sonst null). */
export function jahrAusBezug(bezug) {
  const m = SM_BEZUG.exec(String(bezug || ''));
  return m ? Number(m[1]) : null;
}

function belegBauen(b) {
  if (!b || typeof b !== 'object') return null;
  const o = {};
  if (b.dokumentId) o.dokumentId = kurz(b.dokumentId, 200);
  if (b.name) o.name = kurz(b.name, 255);
  if (/^[a-f0-9]{64}$/.test(String(b.sha256 || ''))) o.sha256 = b.sha256;
  return Object.keys(o).length ? o : null;
}

function postenBauen(p) {
  const o = {
    id: kurz(p.id, 160), datum: p.datum, cent: p.cent, richtung: p.richtung === 'ein' ? 'ein' : 'aus',
    steuerart: kurz(p.steuerart, 60), anlage: kurz(p.anlage, 40), unterart: kurz(p.unterart, 60),
    person: kurz(p.person, 40), absender: kurz(p.absender, 120), text: kurz(p.text),
  };
  if (p.ersetzt) o.ersetzt = kurz(p.ersetzt, 160);
  if (p.elster === true) o.elster = true;           // „kommt über ELSTER“ (z. B. Lohnsteuerbescheinigung)
  const b = belegBauen(p.beleg);
  if (b) o.beleg = b;
  o.kategorie = kategorieVon(o);
  return o;
}

/**
 * Liest und prüft eine Steuermappe.
 * @returns {{ok:boolean, fehler:string[], warnungen:Array<{code:string,[k:string]:any}>, jahr:number|null, quelle:string,
 *   erstellt:string, personen:Array, posten:Array}}
 */
export function leseSteuermappe(eingabe, { jahr: erwartet = null } = {}) {
  let o;
  try { o = typeof eingabe === 'string' ? JSON.parse(String(eingabe).replace(/^﻿/, '')) : eingabe; }
  catch { return { ok: false, fehler: ['kein-json'], warnungen: [], jahr: null, quelle: '', erstellt: '', personen: [], posten: [] }; }
  const fehler = [], warnungen = [];
  if (!o || o.art !== SM_ART) fehler.push('falsche-art');
  else if (o.fassung !== SM_FASSUNG) fehler.push('fassung-unbekannt');
  const jahr = o && Number.isInteger(o.jahr) && o.jahr >= 2000 && o.jahr <= 2100 ? o.jahr : null;
  if (o && o.art === SM_ART && jahr == null) fehler.push('jahr-ungueltig');
  if (jahr != null && erwartet != null && jahr !== erwartet) fehler.push('jahr-passt-nicht');
  if (fehler.length) return { ok: false, fehler, warnungen, jahr, quelle: '', erstellt: '', personen: [], posten: [] };
  const personen = (Array.isArray(o.personen) ? o.personen : []).filter((p) => p && p.id)
    .map((p) => ({ id: kurz(p.id, 40), rolle: kurz(p.rolle, 40), ...(p.name ? { name: kurz(p.name, 80) } : {}) }));
  const posten = [], ids = new Set();
  for (const p of Array.isArray(o.posten) ? o.posten : []) {
    if (!p || !p.id || !istTag(p.datum) || !Number.isInteger(p.cent) || p.cent < 0 || (p.richtung !== 'ein' && p.richtung !== 'aus')) {
      warnungen.push({ code: 'posten-unvollstaendig', id: p && p.id }); continue;
    }
    if (ids.has(String(p.id))) { warnungen.push({ code: 'posten-doppelt', id: p.id }); continue; }
    ids.add(String(p.id));
    const q = postenBauen(p);
    if (q.datum.slice(0, 4) !== String(jahr)) warnungen.push({ code: 'posten-anderes-jahr', id: q.id, datum: q.datum });
    if (q.kategorie === 'sonstiges') warnungen.push({ code: 'kategorie-unbekannt', id: q.id, steuerart: q.steuerart });
    posten.push(q);
  }
  // Gegenrechnung mit den mitgelieferten Summen (je Steuerart), nur als Hinweis.
  const eigen = summen({ posten });
  for (const s of Array.isArray(o.summen) ? o.summen : []) {
    if (!s || !Number.isInteger(s.cent)) continue;
    const k = kategorieVon(s);
    const da = eigen.kategorien[k] ? eigen.kategorien[k].ausCent - eigen.kategorien[k].einCent : 0;
    const gesamt = eigen.kategorien[k] ? eigen.kategorien[k].ausCent + eigen.kategorien[k].einCent : 0;
    if (s.cent !== Math.abs(da) && s.cent !== gesamt) warnungen.push({ code: 'summe-differenz', kategorie: k, differenzCent: s.cent - Math.abs(da) });
  }
  if (!posten.length) warnungen.push({ code: 'keine-posten' });
  return { ok: true, fehler: [], warnungen, jahr, quelle: kurz(o.quelle, 40), erstellt: kurz(o.erstellt, 40), personen, posten };
}

// ---- Jahresdatensatz: ergänzen statt doppelt ------------------------------------------------------------------------

/**
 * Ergänzt den gespeicherten Jahresdatensatz um eine gelesene Mappe. Gleiche `id` = derselbe Posten (die neue Fassung
 * gilt, wenn sie sich unterscheidet); neue Posten kommen dazu; nichts fällt weg. Zweimal einlesen ändert nichts.
 * @returns {{datensatz:object, neu:number, geaendert:number, gleich:number}}
 */
export function mappeErgaenzen(alt, gelesen) {
  const jahr = gelesen.jahr;
  const bisher = alt && alt.jahr === jahr ? alt : null;
  const nachId = new Map((bisher ? bisher.posten : []).map((p) => [p.id, p]));
  let neu = 0, geaendert = 0, gleich = 0;
  // Herkunft je Posten (Klaus 08.12.: Familienakte UND Private Akte liefern dasselbe Jahr; je Jahr EINE Ansicht, Posten mit Herkunft).
  const quelle = gelesen.quelle || '';
  for (const roh of gelesen.posten) {
    const p = quelle && !roh.quelle ? { ...roh, quelle } : roh;
    const da = nachId.get(p.id);
    if (!da) { neu++; nachId.set(p.id, p); continue; }
    if (JSON.stringify(da) === JSON.stringify(p)) { gleich++; continue; }
    geaendert++; nachId.set(p.id, p);
  }
  const personen = new Map((bisher ? bisher.personen : []).map((p) => [p.id, p]));
  for (const p of gelesen.personen) personen.set(p.id, p);
  const posten = [...nachId.values()].sort((a, b) => (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : (a.id < b.id ? -1 : 1)));
  const datensatz = {
    id: `steuermappe:${jahr}`, type: 'steuermappe', jahr, quelle: gelesen.quelle || (bisher && bisher.quelle) || '',
    quellen: [...new Set([...((bisher && bisher.quellen) || (bisher && bisher.quelle ? [bisher.quelle] : [])), ...(gelesen.quelle ? [gelesen.quelle] : [])])],
    erstellt: gelesen.erstellt || (bisher && bisher.erstellt) || '', personen: [...personen.values()], posten,
    eingelesen: [...(bisher ? bisher.eingelesen || [] : []), { erstellt: gelesen.erstellt || '', neu, geaendert, gleich }].slice(-20),
  };
  return { datensatz, neu, geaendert, gleich };
}

/** Posten, die gelten: ohne die durch eine Korrektur (`ersetzt`) abgelösten. */
export function wirksamePosten(mappe) {
  const posten = (mappe && mappe.posten) || [];
  const abgeloest = new Set(posten.filter((p) => p.ersetzt).map((p) => p.ersetzt));
  return posten.filter((p) => !abgeloest.has(p.id));
}

/**
 * Summen je Kategorie (und je Werbungskosten-Feld). Nur wirksame Posten; Rückflüsse (richtung "ein", z. B. Erstattung)
 * stehen getrennt und werden NICHT verrechnet — die Ansicht zeigt beides, gerechnet wird keine Steuer.
 */
export function summen(mappe) {
  const kategorien = {};
  const werbungskosten = {};
  for (const p of wirksamePosten(mappe)) {
    const k = p.kategorie || kategorieVon(p);
    const s = kategorien[k] || (kategorien[k] = { ausCent: 0, einCent: 0, anzahl: 0 });
    s.anzahl++;
    if (p.richtung === 'ein') s.einCent += p.cent; else s.ausCent += p.cent;
    if (k === 'arbeit' && p.richtung === 'aus') {
      const f = werbungskostenFeld(p);
      const w = werbungskosten[f] || (werbungskosten[f] = { cent: 0, anzahl: 0 });
      w.cent += p.cent; w.anzahl++;
    }
  }
  return { kategorien, werbungskosten };
}

/**
 * Zeilen der Ausfüllhilfe „Anlage N · Werbungskosten“: Feldname, Summe, Anzahl Belege — nur Felder mit Posten.
 * Dazu der Vergleich mit dem Arbeitnehmer-Pauschbetrag des Jahres, falls hinterlegt (kein Rat, nur die Zahl).
 */
export function ausfuellhilfeN(mappe) {
  const s = summen(mappe);
  const zeilen = WERBUNGSKOSTEN_FELDER.filter((f) => s.werbungskosten[f.key])
    .map((f) => ({ key: f.key, feld: f.feld, cent: s.werbungskosten[f.key].cent, anzahl: s.werbungskosten[f.key].anzahl }));
  const gesamtCent = zeilen.reduce((n, z) => n + z.cent, 0);
  const pausch = PAUSCHBETRAG_ARBEITNEHMER[mappe && mappe.jahr];
  return { zeilen, gesamtCent, pauschbetragCent: pausch == null ? null : pausch, ueberPauschbetrag: pausch == null ? null : gesamtCent > pausch };
}

/**
 * Findet zu einem Posten die Belege in BookLedgerPro: über `dokumentId` (Übergabe der Familienakte) oder `sha256`.
 * @param {object} posten
 * @param {Array<{id:string, proUebergabe?:{dokumentId?:string, sha256?:string}, sha256?:string}>} belege
 */
export function belegZuPosten(posten, belege) {
  const b = posten && posten.beleg;
  if (!b) return null;
  for (const x of belege || []) {
    const u = x.proUebergabe || {};
    if (b.dokumentId && u.dokumentId === b.dokumentId) return x;
    if (b.sha256 && (u.sha256 === b.sha256 || x.sha256 === b.sha256)) return x;
  }
  return null;
}
