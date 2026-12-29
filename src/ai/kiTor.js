// src/ai/kiTor.js — die eine Tür zur Text-KI (22.12.2026). Jeder Text an Mistral geht durch vorbereiten(); senden (ai/mistral.js) nimmt nur an,
// was hier vorbereitet wurde. Geht beim Verdecken etwas schief (Stammdaten nicht lesbar, Baustein fehlt, eine Angabe bliebe lesbar), wird
// geworfen und nichts gesendet. Die Rechnung selbst steht in ai/maske.js (in Node geprüft); hier nur das Laden der Zutaten.
// Browser/IndexedDB.
import { nachrichtenVerdecken, teileVon, istFest, ki, glaetten, KiSperre } from './maske.js';
import { reidentify } from './pseudonym.js';
import { ladeAnker } from './anker.js';
import { istFremdsprachig } from './fremdsprache.js';

const ECHT = new WeakSet();
export const istVorbereitet = (v) => Boolean(v && ECHT.has(v));

// Texte, die überwiegend nicht deutsch sind, verdeckt die Maske noch nicht sicher (fremdsprache.js). Sie gehen nur nach einer ausdrücklichen Antwort hinaus.
// Ein Ja gilt für genau diesen Text bis zum Schließen der App (gemerkt wird nur die Prüfsumme, nie der Text); ein Nein gilt nur für diese Anfrage.
const FREMD = new WeakMap(), _erlaubt = new Set();
const summe = async (t) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, '0')).join('');
/** Vor dem Senden: fragt bei fremdsprachigen Angaben (Fenster fremdHalt). Wirft KiSperre, wenn die Antwort nicht „Trotzdem senden“ ist oder sich nicht fragen lässt. */
export async function fremdFreigabe(v) {
  const offen = [];
  for (const x of FREMD.get(v) || []) { const s = await summe(x.text); if (!_erlaubt.has(s)) offen.push({ s, verdeckt: x.verdeckt }); }
  if (!offen.length) return;
  let ja = false;
  try { ja = (await (await import('../ui/belegDialoge.js')).fremdHalt(offen.map((x) => x.verdeckt))) === true; } catch { ja = false; }
  if (!ja) throw new KiSperre(FREMD_SATZ);
  offen.forEach((x) => _erlaubt.add(x.s));
}
const FREMD_SATZ = 'Der Text ist überwiegend nicht deutsch und wurde nicht an die KI gesendet.';

async function modul25() {
  await import('../../sbkim/25_pseudonym.js');
  if (!globalThis.SbkimPseudonym) throw new KiSperre('Der Baustein zum Verdecken fehlt.');
  return globalThis.SbkimPseudonym;
}

/**
 * @param {{immer?:boolean}} [wahl]  immer = auch bei Datenschutz „Aus“ verdecken (Dokument zum Weitergeben, ui/schluesselabgleich.js)
 * @param {{role:string, content:string, teile?:object[]}[]} nachrichten  gebaut mit ki`…` (ai/maske.js); ohne teile gilt der ganze Text als Angabe
 * @returns {Promise<{nachrichten:object[], daten:string[], map:object[]}>} daten = die Angaben in Reihenfolge, so wie sie hinausgingen
 */
export async function vorbereiten(nachrichten, { immer = false } = {}) {
  const { getSettings } = await import('../state.js');
  let v;
  if (!immer && (getSettings() || {}).datenschutzModus === 'aus') {
    // Eigene Wahl in den Einstellungen („Aus“): der Text geht, wie er ist.
    const angaben = [];
    v = { nachrichten: nachrichten.map((n) => ({ role: n.role, content: teileVon(n).map((x) => { const t = x.max ? x.text.slice(0, x.max) : x.text; if (!istFest(x)) angaben.push(t); return t; }).join('') })), daten: angaben, map: [] };
  } else {
    const alles = nachrichten.flatMap(teileVon).filter((x) => !istFest(x)).map((x) => x.text).join('\n\n');
    let zutaten;
    try { zutaten = await Promise.all([modul25(), ladeAnker(glaetten(alles))]); }
    catch (e) { throw e instanceof KiSperre ? e : new KiSperre('Die Stammdaten zum Verdecken ließen sich nicht lesen.'); }
    // Ein unerwarteter Fehler kann den Text in seiner Meldung tragen (ein Suchausdruck nennt sein Muster): nach außen geht nur ein fester Satz.
    try { v = nachrichtenVerdecken(nachrichten, { P: zutaten[0], anker: zutaten[1] }); }
    catch (e) { throw e instanceof KiSperre ? e : new KiSperre('Der Text ließ sich nicht sicher verdecken.'); }
    // Jede Angabe für sich und alle zusammen: ein fremder Beleg unter deutschen fällt sonst nicht auf, lauter kurze Zeilen einzeln auch nicht.
    const angaben = nachrichten.flatMap(teileVon).filter((x) => !istFest(x)).map((x, i) => ({ text: x.text.trim(), verdeckt: v.daten[i], datei: x.art === 'datei' })).filter((x) => x.text);
    const fremd = angaben.filter((x) => !x.datei && istFremdsprachig(x.text));   // „Invoice-12.pdf“ allein fragt nicht: Dateinamen werden ohnehin bis auf Belegwörter verdeckt
    if (!fremd.length && istFremdsprachig(alles)) fremd.push({ text: alles.trim(), verdeckt: v.daten.join('\n') });
    if (fremd.length) FREMD.set(v, fremd);
  }
  ECHT.add(v); Object.freeze(v); Object.freeze(v.nachrichten); v.nachrichten.forEach(Object.freeze);
  return v;
}

/** Ein einzelner Text, wie er hinausginge (Vorschau, Konto-Vorschlag). @returns {Promise<{text:string, map:object[]}>} */
export async function verdeckeText(text, wahl) {
  const v = await vorbereiten([{ role: 'user', ...ki`${String(text ?? '')}` }], wahl);
  return { text: v.daten[0] ?? '', map: v.map };
}

/** Platzhalter der Antwort zurücksetzen, nur auf dem Gerät. json: Werte so einsetzen, dass die Antwort gültiges JSON bleibt. */
export function zurueck(antwort, v, { json = false } = {}) {
  return reidentify(antwort, json ? v.map.map((e) => ({ ...e, wert: JSON.stringify(String(e.wert)).slice(1, -1) })) : v.map);
}
