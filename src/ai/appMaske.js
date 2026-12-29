// src/ai/appMaske.js — dieselbe KI-Maske für die eingebettete App Workflow Calculate (22.12.2026).
// Calculate schickt „Anfrage mit KI lesen“ und „Zuordnung mit KI“ selbst an die KI und verdeckte bisher nur mit Modul 25 und seinem eigenen Kundenstamm.
// Hier läuft vorher die Maske von BookLedgerPro mit allen Stammdaten; danach verdeckt Calculate wie gewohnt Beträge, Daten und Nummern.
// Der Aufruf kommt aus dem Rahmen (apps/blp-bruecke.js, gleicher Ursprung) und muss sofort antworten: darum werden die Stammdaten vorher geladen.
// Fehlt etwas, kommt ein Satz zurück und es geht nichts hinaus.
import { nachrichtenVerdecken, daten, ki, KiSperre } from './maske.js';
import { istFremdsprachig } from './fremdsprache.js';
import { istStopp, istSachwort } from './namensmuster.js';
import { istWarenwort } from './waren.js';

const OHNE = ' Es geht nichts hinaus.';
// „Anfrage Aufkleber“ sieht aus wie Vor- und Nachname. Lesbar bleibt so etwas nur, wenn alle Wörter Ware oder gewöhnliche Belegwörter sind; steht Ware vorn
// („Schild Mooskamp“), gilt nur der Rest als Name.
const BESTELLWORT = new Set(['anfrage', 'angebot', 'bestellung', 'preisanfrage', 'zeile']);
const wareVon = (waren) => { const w = new Set(waren.map((x) => x.toLowerCase())); return (x) => { const k = x.toLowerCase(); return istWarenwort(x) || w.has(k) || w.has(k.replace(/(?:en|e|n|s)$/, '')); }; };
function appAnker(stand, roh, eigene, waren) {
  const ware = wareVon(waren), bekannt = (w) => istStopp(w) || istSachwort(w) || BESTELLWORT.has(w.toLowerCase()) || ware(w);
  return stand.textAnker([...stand.stamm, ...eigene], roh, stand.settings).flatMap((a) => {
    if (a.grund !== 'zweiWoerter') return [a];
    let w = a.wert.split(/\s+/); while (w.length && (bekannt(w[0]) || w[0].split('-').every(bekannt))) w = w.slice(1);
    return w.length ? [{ ...a, wert: a.wert.slice(a.wert.length - w.join(' ').length) }] : [];
  });
}
const eigeneAnker = (namen) => [...new Set(namen.map((n) => String(n ?? '').trim()).filter((n) => n.length >= 3))].map((wert) => ({ wert, typ: 'NAME' }));

/** Name einer Vorlage, wie er hinausgeht: ohne Personen und Kunden („Schild Mooskamp“ → „Schild“). Leer, wenn nichts übrig bleibt oder etwas fehlt. */
export function appNameOhnePersonen(stand, name, namen = [], waren = []) {
  const ware = wareVon(waren), r = appTextVerdecken(stand, name, namen, waren);
  if (typeof r.text !== 'string') return String(name ?? '').split(/\s+/).filter(ware).join(' ');   // ohne Maske nur bekannte Warenwörter
  return r.text.replace(/⟦B_\w+-\d+⟧/g, ' ').replace(/\s+/g, ' ').replace(/^[ ,;·–/-]+|[ ,;·–/-]+$/g, '');
}

/** Rein: stand = { P, stamm, settings, textAnker } · @returns {{text:string, map:object, fremd:boolean}|{fehler:string}} Platzhalter ⟦B_NAME-1⟧: eigene Reihe neben ⟦NAME-1⟧ von Calculate */
export function appTextVerdecken(stand, text, namen = [], waren = []) {
  if (!stand) return { fehler: 'Die Stammdaten zum Verdecken sind noch nicht geladen.' + OHNE + ' Bitte gleich noch einmal öffnen.' };
  if (stand.fehler) return { fehler: 'Die Stammdaten zum Verdecken ließen sich nicht lesen.' + OHNE };
  try {
    const roh = String(text ?? ''), eigene = eigeneAnker(namen);
    const anker = appAnker(stand, roh, eigene, waren);
    const v = nachrichtenVerdecken([{ role: 'user', ...ki`${daten(roh)}` }], { P: stand.P, anker });
    const map = {}, wert = new Map(v.map.map((e) => [e.token, e.wert]));
    const aus = v.daten[0].replace(/\[\[([A-Z][A-Z0-9_]*)_(\d+)\]\]/g, (tok, typ, n) => { if (!wert.has(tok)) return tok; const neu = `⟦B_${typ}-${n}⟧`; map[neu] = wert.get(tok); return neu; });
    return { text: aus, map, fremd: istFremdsprachig(roh) };
  } catch (e) { return { fehler: (e instanceof KiSperre ? e.message : 'Der Text ließ sich nicht sicher verdecken.') + OHNE }; }   // eine fremde Meldung könnte den Text nennen
}

let _stand = null, _zuletzt = null;
/** Stammdaten (neu) laden und den Zugang für den Rahmen bereitstellen. Beim Sperren lädt die Seite neu, damit ist beides weg. */
export async function appMaskeLaden() {
  // immer: für Texte, die jemand selbst weitergibt (Bauauftrag). Dort gilt „Aus“ nicht, wie bei „Pseudonymisieren“.
  window.BLP_APP_MASKE = (text, namen, waren, immer = false) => {
    if (_stand?.aus && !immer) return { aus: true };   // eigene Wahl in den Einstellungen: Datenschutz „Aus“
    const k = JSON.stringify([text, namen, waren]); if (_zuletzt?.k !== k || _zuletzt.stand !== _stand) _zuletzt = { k, stand: _stand, r: appTextVerdecken(_stand, text, namen, waren) };   // Calculate fragt bei jedem Zeichnen
    return _zuletzt.r;
  };
  const kurz = new Map(); let kurzStand = null;
  // Namen von Vorlagen und Materialien: Calculate legt sie der Anfrage und der Preis-Recherche bei
  window.BLP_APP_NAME = (name, namen, waren) => {
    if (_stand?.aus) return String(name ?? '');
    if (kurzStand !== _stand) { kurz.clear(); kurzStand = _stand; }
    const k = JSON.stringify([name, namen]); if (!kurz.has(k)) kurz.set(k, appNameOhnePersonen(_stand, name, namen, waren));
    return kurz.get(k);
  };
  let aus = false;
  try {
    const [{ stammAnker, textAnkerMit }, { getSettings }, ner, muster, , { listeMitTrenner }] = await Promise.all([import('./anker.js'), import('../state.js'), import('./ner.js'), import('./namensmuster.js'), import('../../sbkim/25_pseudonym.js'), import('../vendor/maskenliste/maske.mjs')]);
    const settings = getSettings() || {};
    aus = settings.datenschutzModus === 'aus';
    if (!globalThis.SbkimPseudonym) throw new Error('Modul 25 fehlt');
    _stand = { aus, P: globalThis.SbkimPseudonym, stamm: await stammAnker(), settings, textAnker: (exakt, text, s) => textAnkerMit(exakt, text, s, { ...ner, ...muster, listeMitTrenner }) };
  } catch { _stand = { aus, fehler: true }; }
}
