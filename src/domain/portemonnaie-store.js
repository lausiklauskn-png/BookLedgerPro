// src/domain/portemonnaie-store.js — Portemonnaie: Verbindung, Vermerke und Übernahme (Klaus 29.12.2026).
//  · Verbindung: der gemeinsame Kern (src/vendor/portemonnaiekern/) als weiteres Gerät, das nur zuhört. Ab Werk aus; ohne Verbindung geht nichts ins Netz.
//  · Auf dem Gerät liegt sie in einer eigenen Datenbank, verschlüsselt mit dem Schlüssel des Tresors, der lange Schlüssel zusätzlich hinter einem, den der Browser nie
//    herausgibt. Sie geht nie in die Sicherung (ein zweites Gerät verbindet sich selbst). Gesperrter Tresor = keine Verbindung, kein Abruf.
//  · Vermerke („schon übernommen“) sind gewöhnliche verschlüsselte Einträge (`portemonnaie`) und gehen mit in die Sicherung.
// Nichts aus dem Portemonnaie kommt von selbst in Buchungen, Suche, Auswertung, Export oder zu einer KI; kategorisiert wird nur auf dem Gerät.

import { abgleichBauen, ablageLoeschen, huelleSetzen, serverForm } from '../vendor/portemonnaiekern/portemonnaiekern.mjs';
import { NUR_ZUHOEREN, entwurfAusZeile, herausgenommen, mitZustand, portemonnaieLesen, schonGebucht, vermerkFuer } from './portemonnaie.js';
import { getActiveDbName } from '../core/db.js';
import { getSessionKey } from '../core/vault.js';
import { b64uToBytes, bytesToB64u, decryptWithKey, encryptWithKey, sha256B64u } from '../core/crypto.js';
import { accountIndex, listBuchungen, saveEntwurfEinmal } from './store.js';
import { encList } from './encstore.js';
import { umsatzExtraktion } from './bankimport.js';
import { categorize } from '../ai/categorize.js';
import { buildVorschlag } from '../ai/suggest.js';

huelleSetzen({
  kennung: getActiveDbName,
  async auf(roh) {
    const k = getSessionKey(); if (!roh || !k) return undefined;
    let d; try { d = JSON.parse(await decryptWithKey(k, roh.enc)); } catch { return undefined; }   // anderer Tresor eingespielt: nicht verbunden
    return { ...d, riegel: roh.riegel, schluessel: { iv: b64uToBytes(d.schluessel.iv), ct: b64uToBytes(d.schluessel.ct) }, fuer: getActiveDbName() };
  },
  async zu(a) {
    const k = getSessionKey(), { riegel, schluessel, fuer, ...rest } = a;
    if (!k) throw new Error('Tresor gesperrt');
    if (fuer && fuer !== getActiveDbName()) throw new Error('Der aktive Mandant hat gewechselt.');
    return { v: 1, riegel, enc: await encryptWithKey(k, JSON.stringify({ ...rest, schluessel: { iv: bytesToB64u(schluessel.iv), ct: bytesToB64u(new Uint8Array(schluessel.ct)) } })) };
  },
});
const kern = abgleichBauen(NUR_ZUHOEREN);
/** Nur was ein Zuhörer braucht: kein Anlegen, kein Einladen, kein „für alle beenden“. */
export const verbindung = {
  lage: () => kern.lage(), jetzt: () => kern.jetzt(), abbrechen: () => kern.abbrechen(), serverForm,
  mitCode: (eigen, name, server) => kern.verbinden(eigen, name, false, server),
  mitZiffern: (nummer, name, frage, server) => kern.beitreten(nummer, name, frage, false, server),
  abmelden: () => kern.beenden(false),
};
/** „Alle Daten löschen“ und gelöschte Test-Tresore: auch der Zugang zum Portemonnaie geht. */
export const verbindungVergessen = (dbName = getActiveDbName()) => ablageLoeschen(dbName);

export const VERMERK = 'portemonnaie', BUCHUNG_PRAEFIX = 'buchung:pm:';
/** Fest aus der Kennung gerechnet: Übernehmen zwei Geräte dieselbe Buchung, ist es nach dem Zusammenführen der Sicherungen dieselbe. Die Kennung selbst steht nirgends lesbar. */
const kurz = async (gid) => (await sha256B64u('portemonnaie|' + gid)).slice(0, 22);
export const vermerkId = async (gid) => `${VERMERK}:${await kurz(gid)}`;
export const buchungIdFuer = async (gid) => BUCHUNG_PRAEFIX + await kurz(gid);

/** Alles für die Ansicht; null = nicht verbunden. Nur lesend, ohne Netz. */
export async function portemonnaieStand(heute) {
  const heft = await kern.heft(); if (!heft) return null;
  const gelesen = portemonnaieLesen(heft, heute), [vermerke, buchungen] = await Promise.all([encList(VERMERK), listBuchungen()]);
  // Eine Übernahme ohne Vermerk (Sicherungen zweier Geräte, eines kannte nur eine Hälfte oder eine inzwischen aufgegangene Buchung) gehört trotzdem zu ihrer Zeile
  const bekannt = new Set(vermerke.map((v) => v.buchungId)), lose = new Set(buchungen.filter((b) => b.id.startsWith(BUCHUNG_PRAEFIX) && !bekannt.has(b.id)).map((b) => b.id)), verwaist = new Map();
  if (lose.size) for (const g of new Set(gelesen.zeilen.flatMap((z) => [...z.gids, ...z.auch]))) { const id = await buchungIdFuer(g); if (lose.has(id)) verwaist.set(g, id); }
  const zeilen = mitZustand(gelesen.zeilen, vermerke, buchungen, verwaist), eigene = new Set(zeilen.flatMap((z) => z.buchungen));
  for (const z of zeilen) z.gleich = z.gids.length && (!z.sperre || z.uebernommen) ? schonGebucht({ tage: [z.am, z.gebucht].filter(Boolean), cent: z.cent, bank: z.bank }, buchungen, eigene) : null;
  return { gelesen, zeilen, herausgenommen: herausgenommen(gelesen, vermerke, buchungen), buchungen };
}

/**
 * Übernimmt genau eine Zeile als Entwurf, nur auf Tipp. Alles wird frisch gelesen; geschrieben wird Entwurf und Vermerk in einem Zug.
 * @returns {Promise<{ok:true, buchung:object} | {ok:false, grund:'schon'|'gleich'|'weg'|string}>}
 */
export async function uebernehmen(gid, heute, { trotzdem = false } = {}) {
  const stand = await portemonnaieStand(heute), z = stand && stand.zeilen.find((x) => x.gids.includes(gid));
  if (!z) return { ok: false, grund: 'weg' };
  if (z.uebernommen) return { ok: false, grund: 'schon' };
  if (z.sperre) return { ok: false, grund: z.sperre };
  if (z.gleich && !trotzdem) return { ok: false, grund: 'gleich' };
  const e = entwurfAusZeile(z), id = await buchungIdFuer(z.gids[0]);
  let { zeilen, beschreibung } = e;
  if (e.art === 'umsatz') {
    const { getSettings } = await import('../state.js'), u = e.umsatz;
    const r = buildVorschlag(umsatzExtraktion(u), { ...categorize(u.zweck || u.gegen || ''), richtung: u.richtung }, await accountIndex(), { kleinunternehmer: getSettings().kleinunternehmer, gegenkonto: e.geldkonto });
    if (!r.ok) throw new Error(r.fehler);
    zeilen = r.vorschlag.zeilen; beschreibung = r.vorschlag.beschreibung;
  }
  const vermerke = await Promise.all(z.gids.map(async (g) => ({ id: await vermerkId(g), type: VERMERK, ...vermerkFuer(z, g, id) })));
  const buchung = await saveEntwurfEinmal({ id, datum: e.datum, beschreibung, begruendung: `Aus dem Portemonnaie (${z.ort})`, zeilen }, vermerke, await Promise.all(z.auch.map(vermerkId)));
  return buchung ? { ok: true, buchung } : { ok: false, grund: 'schon' };
}
