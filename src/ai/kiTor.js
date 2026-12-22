// src/ai/kiTor.js — die eine Tür zur Text-KI (22.12.2026). Jeder Text an Mistral geht durch vorbereiten(); senden (ai/mistral.js) nimmt nur an,
// was hier vorbereitet wurde. Geht beim Verdecken etwas schief (Stammdaten nicht lesbar, Baustein fehlt, eine Angabe bliebe lesbar), wird
// geworfen und nichts gesendet. Die Rechnung selbst steht in ai/maske.js (in Node geprüft); hier nur das Laden der Zutaten.
// Browser/IndexedDB.
import { nachrichtenVerdecken, teileVon, istFest, ki, glaetten, KiSperre } from './maske.js';
import { reidentify } from './pseudonym.js';
import { ladeAnker } from './anker.js';

const ECHT = new WeakSet();
export const istVorbereitet = (v) => Boolean(v && ECHT.has(v));

async function modul25() {
  await import('../../sbkim/25_pseudonym.js');
  if (!globalThis.SbkimPseudonym) throw new KiSperre('Der Baustein zum Verdecken fehlt.');
  return globalThis.SbkimPseudonym;
}

/**
 * @param {{role:string, content:string, teile?:object[]}[]} nachrichten  gebaut mit ki`…` (ai/maske.js); ohne teile gilt der ganze Text als Angabe
 * @returns {Promise<{nachrichten:object[], daten:string[], map:object[]}>} daten = die Angaben in Reihenfolge, so wie sie hinausgingen
 */
export async function vorbereiten(nachrichten) {
  const { getSettings } = await import('../state.js');
  let v;
  if ((getSettings() || {}).datenschutzModus === 'aus') {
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
  }
  ECHT.add(v); Object.freeze(v); Object.freeze(v.nachrichten); v.nachrichten.forEach(Object.freeze);
  return v;
}

/** Ein einzelner Text, wie er hinausginge (Vorschau, Konto-Vorschlag). @returns {Promise<{text:string, map:object[]}>} */
export async function verdeckeText(text) {
  const v = await vorbereiten([{ role: 'user', ...ki`${String(text ?? '')}` }]);
  return { text: v.daten[0] ?? '', map: v.map };
}

/** Platzhalter der Antwort zurücksetzen, nur auf dem Gerät. json: Werte so einsetzen, dass die Antwort gültiges JSON bleibt. */
export function zurueck(antwort, v, { json = false } = {}) {
  return reidentify(antwort, json ? v.map.map((e) => ({ ...e, wert: JSON.stringify(String(e.wert)).slice(1, -1) })) : v.map);
}
