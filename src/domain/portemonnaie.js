// src/domain/portemonnaie.js — das Portemonnaie der Privaten Akte oder Familienakte lesen (Klaus 29.12.2026: „es muss auch parallel laufen, also abgeglichen werden“).
// REINE LOGIK ohne Netz, DOM und Datenbank, geprüft in tests/run.mjs („Portemonnaie“). BookLedgerPro hört nur zu: Nichts hier ändert je ein Konto, eine Buchung oder ein
// Fach im Portemonnaie; gerechnet wird auf einer Kopie des Hefts. Aufbau des Hefts: k:<gid> Konto · z:<gid> Buchung · r: Regelmäßiges · b:weg · g: Geräte (Kern gleich-akte.ts).
// Beträge sind Cent mit Vorzeichen (+ rein, − raus), genau wie in der Quelle; hier wird nichts gerundet oder geraten.

import { BAR, erzeugen, istTag, monatsBlick, monatVon, offenAus, tageZwischen, wert, wurzel, zwillinge, mischen } from '../vendor/portemonnaiekern/portemonnaiekern.mjs';
import { baueMonatsdatei, monatsEntwuerfe, PM_BANK, PM_KASSE } from './portemonnaieImport.js';

/** Anschluss an den Kern (`Haushalt.abgleichen`): nur zusammenführen. Ein anderer Anschluss gibt Änderungen von hier hinaus – dieser hat keine. */
export const NUR_ZUHOEREN = {
  async abgleichen(heft, geraet, fern) {
    const h = structuredClone(heft || {}); let neu = 0;
    for (const f of fern || []) neu += mischen(h, f);
    return { heft: h, neu, anders: neu > 0, stand: 0 };
  },
};

const text = (v, n = 200) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
export const gidVon = (id) => String(id).slice(2);

/** Warum lässt sich eine Buchung (noch) nicht übernehmen? '' = sie lässt sich. Geschätztes und Vorgemerktes nie; was die App nicht sicher versteht, auch nicht. */
function sperreVon(v, lebt) {
  if (!Number.isSafeInteger(v.amountCents) || v.amountCents <= 0 || !istTag(v.am) || (v.richtung !== 'rein' && v.richtung !== 'raus')) return 'unlesbar';
  if (v.currency && v.currency !== 'EUR') return 'waehrung';
  if (v.stand === 'vorgemerkt' || v.stand === 'geschaetzt') return v.stand;
  if (v.stand && v.stand !== 'bestaetigt') return 'unlesbar';
  const andere = String(v.vielleicht || '');
  return andere.startsWith('z:') && lebt(andere) ? 'frage' : '';   // „Ist das derselbe Betrag?“ steht im Portemonnaie noch offen
}

/**
 * Liest das Heft. Zwei gleiche Meldungen, die das Portemonnaie gleich selbst zusammenlegt, sind hier schon eine (dieselbe Rechnung, auf einer Kopie).
 * @returns {{konten:Map<string,string>, zeilen:Array, alle:Array, weg:Map<string,object>}} `zeilen`: eine je Buchung, eine Abhebung (Konto und Bargeld) nur einmal; `alle`: für die Summen, wie im Portemonnaie
 */
export function portemonnaieLesen(heft, heute, jetzt = Date.now()) {
  const h = structuredClone(heft || {}); zwillinge(h, 'nur-anzeige', jetzt);
  const da = (id) => !!h[id] && !wert(h[id], '_weg'), dinge = (art) => Object.keys(h).filter((id) => id.startsWith(art + ':'));
  const konten = new Map(dinge('k').filter(da).map((id) => [gidVon(id), text(wert(h[id], 'kontoname') || wert(h[id], 'title'), 80) || 'Konto']));
  const aufgegangen = new Map(), weg = new Map();   // bleibende Kennung → die in ihr aufgegangenen; Herausgenommenes
  const echte = [];
  for (const id of dinge('z').sort()) {
    const v = offenAus(h[id]);
    if (v._weg) { const w = wurzel(h, id); if (w !== id && da(w)) aufgegangen.set(gidVon(w), [...(aufgegangen.get(gidVon(w)) || []), gidVon(id)]); else weg.set(gidVon(id), { titel: text(v.title), am: String(v.am || '') }); continue; }
    if (!v.portemonnaie && !(v.bank && konten.has(String(v.konto || '')))) continue;
    const bank = !v.portemonnaie, betrag = Number.isSafeInteger(v.amountCents) ? v.amountCents : 0;
    echte.push({ id, gid: gidVon(id), wo: bank ? String(v.konto) : BAR, bank, ort: bank ? konten.get(String(v.konto)) : 'Bargeld', am: String(v.am || String(v._seit || '').slice(0, 10)), cent: v.richtung === 'rein' ? betrag : -betrag,
      titel: text(v.title), gegen: text(v.gegen, 120), wofuer: text(v.wofuer, 120), stand: String(v.stand || ''), umbuchung: !!(bank ? v.zurKasse : v.vomKonto), paar: v.paar ? String(v.paar) : '', gebucht: istTag(v.gebucht) ? v.gebucht : '',
      regel: v.regel || undefined, fach: v.fach || undefined, angelegt: String(v._seit || ''), sperre: sperreVon(v, da) });
  }
  // Geschätztes aus „Regelmäßig“: steht mit da, damit die Summen dieselben sind wie im Portemonnaie; übernehmen lässt es sich nie
  const orte = new Set([BAR, ...konten.keys()]), regeln = dinge('r').filter(da).map((id) => ({ ...offenAus(h[id]), id: gidVon(id) })).filter((r) => orte.has(r.wo) && Number.isSafeInteger(r.cent) && istTag(r.ab));
  const geschaetzt = erzeugen(regeln, echte, new Set(Object.keys(offenAus(h['b:weg'] || {}))), heute).map((b) => ({ ...b, gid: '', bank: b.wo !== BAR, ort: b.wo === BAR ? 'Bargeld' : konten.get(b.wo), titel: text(b.titel), wofuer: '', umbuchung: false, sperre: 'geschaetzt' }));
  const zeilen = [...abhebungenZusammen(echte).map((z) => ({ ...z, auch: z.gids.flatMap((g) => aufgegangen.get(g) || []) })), ...geschaetzt.map((b) => ({ ...b, gids: [], auch: [] }))]
    .sort((a, b) => b.am.localeCompare(a.am) || b.angelegt.localeCompare(a.angelegt) || (a.gid < b.gid ? -1 : 1));
  return { konten, zeilen, alle: [...echte, ...geschaetzt], weg };
}

/** Eine Abhebung hat zwei Hälften (vom Konto, ins Bargeld): eine Zeile. Zusammen gehören sie über `paar`; fehlt es (alte Buchungen, Auszug), über Betrag, Richtung und höchstens drei Tage. */
function abhebungenZusammen(echte) {
  const frei = new Set(echte.filter((b) => b.umbuchung)), aus = echte.filter((b) => !b.umbuchung).map((b) => ({ ...b, gids: [b.gid], haelften: [b] }));
  const bar = [...frei].filter((b) => !b.bank), passt = (a, b) => b.bank && a.cent === -b.cent && a.cent !== 0;
  const eine = (a, b) => { frei.delete(a); frei.delete(b); const sperre = [a.sperre, b.sperre].filter(Boolean)[0] || (a.cent === -b.cent ? '' : 'unlesbar'); aus.push({ ...a, gids: [a.gid, b.gid], haelften: [a, b], sperre, gebucht: b.gebucht || b.am, ort: `${b.ort} → Bargeld`, ...(a.cent < 0 ? { ort: `Bargeld → ${b.ort}` } : {}) }); };
  for (const a of bar) if (a.paar) { const b = [...frei].find((x) => x.bank && x.paar === a.paar); if (b) eine(a, b); }
  for (const a of bar) if (frei.has(a)) { const b = [...frei].filter((x) => passt(a, x) && Math.abs(tageZwischen(a.am, x.am)) <= 3).sort((x, y) => Math.abs(tageZwischen(a.am, x.am)) - Math.abs(tageZwischen(a.am, y.am)) || (x.gid < y.gid ? -1 : 1))[0]; if (b) eine(a, b); }
  for (const b of frei) aus.push({ ...b, gids: [b.gid], haelften: [b] });
  return aus;
}

/** Eingenommen und ausgegeben im Monat, dieselbe Rechnung wie im Portemonnaie (ohne Abhebungen, mit Geschätztem). */
export function monatsSummen(gelesen, monat) { const b = monatsBlick(gelesen.alle, [], monat, () => undefined); return { ein: b.ein, aus: b.aus }; }

// ---------- Übernommen ----------
/** Was an einer Übernahme festgehalten wird (verschlüsselt, mit in der Sicherung). Ein Vermerk je Kennung; beide Hälften einer Abhebung zeigen auf dieselbe Buchung. */
export const vermerkFuer = (zeile, gid, buchungId, am = new Date().toISOString()) => ({ gid, buchungId, am: zeile.am, cent: zeile.cent, wo: zeile.bank ? 'bank' : 'bar', umbuchung: !!zeile.umbuchung, uebernommen: am });

/**
 * Was wurde aus den Zeilen? Ein Vermerk gilt auch für alles, worin die Kennung aufgegangen ist oder was in ihr aufging.
 * @param {Array} vermerke  @param {Array} buchungen aus dem Journal  @param {Map<string,string>} [verwaist] Kennung → Buchung ohne Vermerk (nach dem Zusammenführen zweier Sicherungen)
 * @returns {Array} Zeilen mit `uebernommen` ('' | 'entwurf' | 'fest' | 'storniert' | 'geloescht'), `geaendert`, `doppelt` (Kennungen der Buchungen), `seq`
 */
export function mitZustand(zeilen, vermerke, buchungen, verwaist = new Map()) {
  const je = new Map(vermerke.map((v) => [v.gid, v])), nach = new Map(buchungen.map((b) => [b.id, b]));
  return zeilen.map((z) => {
    const alle = [...z.gids, ...z.auch], v = alle.map((g) => je.get(g)).filter(Boolean), ids = [...new Set([...v.map((x) => x.buchungId), ...alle.map((g) => verwaist.get(g)).filter(Boolean)])];
    if (!ids.length) return { ...z, uebernommen: '', geaendert: null, doppelt: [], buchungen: [] };
    const da = ids.map((i) => nach.get(i)).filter(Boolean), gilt = da.filter((b) => b.status !== 'storniert'), b = gilt.find((x) => x.status === 'festgeschrieben') || gilt[0] || da[0];
    const anders = v.find((x) => x.cent !== z.cent || x.am !== z.am || x.wo !== (z.bank ? 'bank' : 'bar') || !!x.umbuchung !== !!z.umbuchung);
    return { ...z, uebernommen: !b ? 'geloescht' : b.status === 'festgeschrieben' ? 'fest' : b.status === 'storniert' ? 'storniert' : 'entwurf', seq: b ? b.seq : null, geaendert: anders && b ? { cent: anders.cent, am: anders.am } : null,
      doppelt: gilt.length > 1 ? gilt.map((x) => x.id) : [], buchungen: ids };
  });
}
/** Übernommen, aber im Portemonnaie inzwischen herausgenommen: bleibt gebucht, nur ein Hinweis. */
export function herausgenommen(gelesen, vermerke, buchungen) {
  const nach = new Map(buchungen.map((b) => [b.id, b])), schon = new Set(), lebend = new Set(gelesen.zeilen.flatMap((z) => [...z.gids, ...z.auch]));
  const nochDa = new Set(vermerke.filter((v) => lebend.has(v.gid)).map((v) => v.buchungId));
  return vermerke.filter((v) => gelesen.weg.has(v.gid) && nach.has(v.buchungId) && nach.get(v.buchungId).status !== 'storniert' && !nochDa.has(v.buchungId) && !schon.has(v.buchungId) && schon.add(v.buchungId))
    .map((v) => ({ gid: v.gid, gids: [v.gid], auch: [], am: v.am, cent: v.cent, titel: gelesen.weg.get(v.gid).titel, ort: v.wo === 'bank' ? 'Konto' : 'Bargeld', sperre: 'weg', uebernommen: nach.get(v.buchungId).status === 'entwurf' ? 'entwurf' : 'fest', seq: nach.get(v.buchungId).seq, geaendert: null, doppelt: [], buchungen: [v.buchungId] }));
}

const GELDKONTO = { bar: /^10\d\d$/, bank: /^1[12]\d\d$/ };
/**
 * Steht derselbe Betrag schon auf dem Geldkonto (Monatsdatei, Kontoauszug, von Hand)? Die Kennung steht dort nicht, also wird gefragt statt verdoppelt. Bargeld: derselbe Tag.
 * Bankkonto: bis zu fünf Tage Abstand, denn die Akte merkt sich den Buchungstag, der Auszug hier bucht auf die Wertstellung (0.1.41, Fund der unabhängigen Prüfung).
 * @param {{tage:string[], cent:number, bank:boolean}} was  @param {Set<string>} [ohne] Buchungen, die sicher zu einer anderen Buchung im Portemonnaie gehören
 */
export const BANK_TAGE = 5;
export function schonGebucht(was, buchungen, ohne = new Set()) {
  const seite = was.cent > 0 ? 'S' : 'H', betrag = Math.abs(was.cent), konto = was.bank ? GELDKONTO.bank : GELDKONTO.bar;
  const abstand = (b) => Math.min(...was.tage.filter(istTag).map((tag) => (istTag(b.datum) ? Math.abs(tageZwischen(tag, b.datum)) : Infinity)), Infinity), nah = (b) => abstand(b) <= (was.bank ? BANK_TAGE : 0);
  return buchungen.filter((b) => b.status !== 'storniert' && !b.stornoVon && !ohne.has(b.id) && nah(b) && (b.zeilen || []).some((z) => z.seite === seite && z.betrag === betrag && konto.test(String(z.konto))))
    .sort((a, b) => abstand(a) - abstand(b))[0] || null;
}

/** Eine Zeile auf dem vorhandenen Weg der Monatsdatei: genau ein Entwurf, die Abhebung als Umbuchung Kasse an Bank. */
export function entwurfAusZeile(zeile) {
  const posten = (b) => ({ id: b.gid, datum: b.am, cent: Math.abs(b.cent), richtung: b.cent > 0 ? 'ein' : 'aus', text: b.titel, gegen: b.gegen, wofuer: b.wofuer, ...(b.bank ? { zurKasse: b.umbuchung } : { vomKonto: b.umbuchung }) });
  const datei = baueMonatsdatei({ monat: monatVon(zeile.am), quelle: 'abgleich', faecher: zeile.haelften.map((b) => ({ fach: b.bank ? 'bank' : 'bargeld', name: b.ort, posten: [posten(b)] })) });
  const { entwuerfe } = monatsEntwuerfe(datei, { kasse: PM_KASSE, bank: PM_BANK });
  if (zeile.sperre || entwuerfe.length !== 1 || entwuerfe[0].posten.cent !== Math.abs(zeile.cent)) throw new Error('Diese Buchung lässt sich nicht übernehmen.');
  return entwuerfe[0];
}
