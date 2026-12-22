// src/ai/appMaske.js — dieselbe KI-Maske für die eingebettete App Workflow Calculate (22.12.2026).
// Calculate schickt „Anfrage mit KI lesen“ und „Zuordnung mit KI“ selbst an die KI und verdeckte bisher nur mit Modul 25 und seinem eigenen Kundenstamm.
// Hier läuft vorher die Maske von BookLedgerPro mit allen Stammdaten; danach verdeckt Calculate wie gewohnt Beträge, Daten und Nummern.
// Der Aufruf kommt aus dem Rahmen (apps/blp-bruecke.js, gleicher Ursprung) und muss sofort antworten: darum werden die Stammdaten vorher geladen.
// Fehlt etwas, kommt ein Satz zurück und es geht nichts hinaus.
import { nachrichtenVerdecken, daten, ki, KiSperre } from './maske.js';
import { istFremdsprachig } from './fremdsprache.js';
import { istStopp, istSachwort } from './namensmuster.js';

const OHNE = ' Es geht nichts hinaus.';
/** Rein: stand = { P, stamm, settings, textAnker } · @returns {{text:string, map:object, fremd:boolean}|{fehler:string}} Platzhalter ⟦B_NAME-1⟧: eigene Reihe neben ⟦NAME-1⟧ von Calculate */
export function appTextVerdecken(stand, text, namen = [], waren = []) {
  if (!stand) return { fehler: 'Die Stammdaten zum Verdecken sind noch nicht geladen.' + OHNE + ' Bitte gleich noch einmal öffnen.' };
  if (stand.fehler) return { fehler: 'Die Stammdaten zum Verdecken ließen sich nicht lesen.' + OHNE };
  try {
    const roh = String(text ?? ''), eigene = [...new Set(namen.map((n) => String(n ?? '').trim()).filter((n) => n.length >= 3))].map((wert) => ({ wert, typ: 'NAME' }));
    // „Anfrage Aufkleber“ sieht aus wie Vor- und Nachname. Lesbar bleibt so etwas nur, wenn alle Wörter Ware oder gewöhnliche Belegwörter sind – „Swantje Banner“ nicht.
    const ware = new Set([...waren.map((w) => w.toLowerCase()), 'anfrage', 'angebot', 'bestellung', 'preisanfrage']), istWare = (w) => { const k = w.toLowerCase(); return istStopp(w) || istSachwort(w) || ware.has(k) || ware.has(k.replace(/(?:en|e|n|s)$/, '')); };
    const anker = stand.textAnker([...stand.stamm, ...eigene], roh, stand.settings).filter((a) => !(a.grund === 'zweiWoerter' && a.wert.split(/[\s-]+/).every(istWare)));
    const v = nachrichtenVerdecken([{ role: 'user', ...ki`${daten(roh)}` }], { P: stand.P, anker });
    const map = {}, wert = new Map(v.map.map((e) => [e.token, e.wert]));
    const aus = v.daten[0].replace(/\[\[([A-Z][A-Z0-9_]*)_(\d+)\]\]/g, (tok, typ, n) => { if (!wert.has(tok)) return tok; const neu = `⟦B_${typ}-${n}⟧`; map[neu] = wert.get(tok); return neu; });
    return { text: aus, map, fremd: istFremdsprachig(roh) };
  } catch (e) { return { fehler: (e instanceof KiSperre ? e.message : 'Der Text ließ sich nicht sicher verdecken.') + OHNE }; }   // eine fremde Meldung könnte den Text nennen
}

let _stand = null, _zuletzt = null;
/** Stammdaten (neu) laden und den Zugang für den Rahmen bereitstellen. Beim Sperren lädt die Seite neu, damit ist beides weg. */
export async function appMaskeLaden() {
  window.BLP_APP_MASKE = (text, namen, waren) => {
    if (_stand?.aus) return { aus: true };   // eigene Wahl in den Einstellungen: Datenschutz „Aus“
    const k = JSON.stringify([text, namen, waren]); if (_zuletzt?.k !== k || _zuletzt.stand !== _stand) _zuletzt = { k, stand: _stand, r: appTextVerdecken(_stand, text, namen, waren) };   // Calculate fragt bei jedem Zeichnen
    return _zuletzt.r;
  };
  try {
    const [{ stammAnker, textAnkerMit }, { getSettings }, ner, muster] = await Promise.all([import('./anker.js'), import('../state.js'), import('./ner.js'), import('./namensmuster.js'), import('../../sbkim/25_pseudonym.js')]);
    const settings = getSettings() || {};
    if (settings.datenschutzModus === 'aus') { _stand = { aus: true }; return; }
    if (!globalThis.SbkimPseudonym) throw new Error('Modul 25 fehlt');
    _stand = { P: globalThis.SbkimPseudonym, stamm: await stammAnker(), settings, textAnker: (exakt, text, s) => textAnkerMit(exakt, text, s, { ...ner, ...muster }) };
  } catch { _stand = { fehler: true }; }
}
