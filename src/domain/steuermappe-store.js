// src/domain/steuermappe-store.js
// Jahresdatensatz der Steuermappe (Klaus 2026-12-08), verschlüsselt wie Buchungen (encstore): ein Datensatz je Jahr,
// `steuermappe:<jahr>`. Einlesen ERGÄNZT (gleiche Posten-id = derselbe Posten, siehe mappeErgaenzen); nichts wird gebucht.

import { encPut, encGet, encList } from './encstore.js';
import { leseSteuermappe, mappeErgaenzen } from './steuermappe.js';

export async function listSteuermappen() {
  return (await encList('steuermappe')).sort((a, b) => b.jahr - a.jahr);
}
export async function getSteuermappe(jahr) { return encGet(`steuermappe:${jahr}`); }

/**
 * Liest eine Steuermappe (Text oder Objekt) und ergänzt den Jahresdatensatz.
 * @returns {Promise<{ok:boolean, fehler:string[], warnungen:Array, jahr:number|null, neu?:number, geaendert?:number, gleich?:number}>}
 */
export async function steuermappeEinlesen(eingabe, opts = {}) {
  const g = leseSteuermappe(eingabe, opts);
  if (!g.ok) return g;
  const alt = await getSteuermappe(g.jahr);
  const r = mappeErgaenzen(alt, g);
  if (r.neu || r.geaendert || !alt) await encPut(r.datensatz);
  return { ok: true, fehler: [], warnungen: g.warnungen, jahr: g.jahr, quelle: g.quelle, neu: r.neu, geaendert: r.geaendert, gleich: r.gleich };
}
