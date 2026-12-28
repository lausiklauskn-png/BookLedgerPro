// src/domain/betragLeser.js — EIN Leser für Beträge in Belegtexten (Klaus/HS-WPP 28.12.2026). Rein, kein DOM.
//
// Vorher hatte jede Stelle ihr eigenes Muster; das der Positionen war ohne Anker und machte aus „1409,46“ → 409,46. Oft ist es die
// Texterkennung, die den Punkt verliert oder verwechselt (Klaus: „weil der Scan den Punkt nicht mitliest“). Grundsätze:
//   · nie eine abgeschnittene Zahl: davor und danach darf keine Ziffer und kein Trennzeichen mit Ziffer stehen,
//   · im Zweifel `sicher: false` mit Grund und der anderen Lesart, nie still raten,
//   · „2 409,46“ kann 2.409,46 oder 2 × 409,46 sein: entschieden wird nur mit einem Beleg dafür (Rechnung in der Zeile, klarer Betrag im Text, Summenwort),
//   · fehlt das Komma („140946 €“), gibt es keinen Betrag, nur `moeglich`.

const L = '[ \\t\\u00a0\\u2007\\u2009\\u202f]', T = "[.'’‘´]", GANZ = `\\d{1,3}(?:${T}\\d{3})+|\\d+`;
const START = `(?<!\\d)(?<!\\d[.,'’‘´])`, ENDE = '(?!\\d|[.,]\\d)';
const MUSTER = new RegExp(START + '(?:' + [
  `(?<a>${GANZ}),(?<ac>\\d{2})`,                                   // 1.409,46 · 1409,46 · 1'409,46
  '(?<b>\\d{1,3}(?:,\\d{3})+)\\.(?<bc>\\d{2})',                    // 1,409.46 (englisch)
  '(?<c>\\d{1,3}(?:[.,]\\d{3})+)[.,](?<cc>\\d{2})',                // 1,409,46 · 1.409.46 (Punkt und Komma verwechselt)
  `(?<d>\\d{1,3}(?:['’]\\d{3})+|\\d+)\\.(?<dc>\\d{2})`,            // 1409.46
  `(?<e>\\d{1,3})(?<s>\\.?${L}|${L}\\.)(?<f>\\d{3}(?:(?:${T}|${L})\\d{3})*)(?:${L}?,${L}?)(?<fc>\\d{2})`, // 1 409,46 · 1. 409,46
  `(?<h>${GANZ})(?<hs>${L},${L}?|,${L})(?<hc>\\d{2})`,             // 1409 ,46 · 1409, 46
].join('|') + ')' + ENDE, 'g');
const OHNE_KOMMA = new RegExp(`${START}(?:(?<g>\\d{1,3}(?:\\.\\d{3})+)|(?<z>\\d{4,9}))(?<strich>,[-–—]{1,2})?(?!\\d|[.,'’]\\d)`, 'g');
const WAEHRUNG_NACH = /^\s?(?:€|eur(?:o)?(?!\p{L}))/iu, WAEHRUNG_VOR = /(?:€|(?<!\p{L})eur(?:o)?)\s?[-−–]?\s?$/iu;
/** Wörter, hinter denen eine Summe steht (keine Menge davor). */
export const SUMMENWORT = /(gesamt|summe|rechnungsbetrag|zu\s*zahlen|zahlbetrag|brutto|endbetrag|total)/i;
const NUMMERNWORT = /(?:(?<!\p{L})(?:pos|nr|no|art|artikel(?:nummer|-?nr)?|seite)\.?|#)\s*$/iu;

const ziffern = (s) => String(s).replace(/\D/g, '');
const cents = (ganz, c) => Number(ziffern(ganz)) * 100 + Number(c);
/** Cent → „1.409,46“ */
export const betragText = (c) => `${c < 0 ? '-' : ''}${String(Math.floor(Math.abs(c) / 100)).replace(/\B(?=(\d{3})+$)/g, '.')},${String(Math.abs(c) % 100).padStart(2, '0')}`;

/**
 * Alle Beträge einer Zeile, von links nach rechts.
 * @returns {Array<{cent:number|null, start:number, ende:number, text:string, sicher:boolean, grund:string, andere?:number, moeglich?:number,
 *   menge?:number, punkt?:true, ganzeEuro?:true, waehrung:boolean, summe:boolean}>}
 *   punkt = „12.50“, kann auch Datum oder Uhrzeit sein; ganzeEuro = ohne Cent; moeglich = so viel wäre es mit Komma (cent ist dann null).
 */
export function betraegeInZeile(zeile) {
  const z = String(zeile || ''), aus = [];
  if (!/\d/.test(z)) return aus;
  const lage = (i, ende) => {
    const vor = z.slice(0, i), nach = z.slice(ende), davor = aus.length ? vor.slice(aus[aus.length - 1].ende) : vor;
    return { nach, vor, waehrung: WAEHRUNG_NACH.test(nach) || WAEHRUNG_VOR.test(vor), summe: SUMMENWORT.test(davor), schluss: /^\s*[-*]?\s*$/.test(nach) };
  };
  for (const m of z.matchAll(MUSTER)) {
    const g = m.groups, start = m.index, ende = start + m[0].length, o = lage(start, ende);
    if (/^\s?%/.test(o.nach)) continue;                              // Prozentsatz
    const f = { cent: 0, start, ende, text: m[0], sicher: true, grund: '', waehrung: o.waehrung, summe: o.summe };
    if (g.a) f.cent = cents(g.a, g.ac);
    else if (g.b) f.cent = cents(g.b, g.bc);
    else if (g.c) { f.cent = cents(g.c, g.cc); f.sicher = false; f.grund = `im Text steht „${m[0]}“, wohl Punkt und Komma verwechselt`; }
    else if (g.d) { f.cent = cents(g.d, g.dc); f.punkt = true; }
    else if (g.h) {
      if (!(o.waehrung || o.summe || (o.schluss && !/^,/.test(g.hs)))) continue;   // „Seite 12, 46 Stück“
      f.cent = cents(g.h, g.hc);
    } else {
      const gross = cents(g.e + g.f, g.fc), klein = cents(g.f, g.fc), fest = /^[\u00a0\u2007\u2009\u202f]$/.test(g.s);
      f.cent = gross; f.andere = klein; f.zahlDavor = Number(g.e); f.kleinAb = start + g.e.length + g.s.length;
      if (/^0/.test(g.e) || NUMMERNWORT.test(o.vor)) { f.cent = klein; f.start = f.kleinAb; delete f.andere; }  // „01 409,46“, „Pos. 1 409,46“
      else if (!fest && !o.summe) { f.sicher = false; f.grund = `„${m[0]}“ kann ${betragText(gross)} oder ${g.e} × ${betragText(klein)} sein`; }
    }
    aus.push(f);
  }
  for (const m of z.matchAll(OHNE_KOMMA)) {
    const g = m.groups, start = m.index, ende = start + m[0].length;
    if (aus.some((f) => start < f.ende && ende > f.start)) continue;
    const vor = z.slice(0, start), nach = z.slice(ende), geld = WAEHRUNG_NACH.test(nach) || WAEHRUNG_VOR.test(vor), summe = SUMMENWORT.test(vor), schluss = /^\s*$/.test(nach);
    if (!g.strich && !geld && !(summe && schluss && !/^(?:19|20)\d{2}$/.test(m[0]))) continue;
    const f = { cent: null, start, ende, text: m[0], sicher: false, grund: '', waehrung: geld, summe };
    if (g.strich || g.g) { f.cent = Number(ziffern(g.g || g.z)) * 100; f.sicher = true; f.ganzeEuro = true; }   // „1.409 €“, „1409,-“
    else { f.moeglich = Number(g.z); f.grund = `im Text steht „${m[0]}“ ohne Komma, vielleicht ${betragText(f.moeglich)}`; }
    aus.push(f);
  }
  aus.sort((x, y) => x.start - y.start);
  // Rechnung in der Zeile: „2 409,46  818,92“ → 2 × 409,46
  for (const f of aus) if (f.andere != null && aus.some((x) => x !== f && x.sicher && x.cent === f.andere * f.zahlDavor)) kleiner(f, true);
  return aus;
}
function kleiner(f, mitMenge) { f.cent = f.andere; f.start = f.kleinAb; f.sicher = true; f.grund = ''; if (mitMenge) f.menge = f.zahlDavor; delete f.andere; }
function groesser(f) { f.sicher = true; f.grund = ''; delete f.andere; }

/** Legt eine zweideutige Lesart fest (true = die Zahl davor war eine Menge oder Nummer). */
export function lesartFestlegen(f, klein) { if (f.andere != null) { if (klein) kleiner(f, true); else groesser(f); } }

/** Alle Beträge eines Textes mit Zeilennummer. Eine unsichere Lesart wird sicher, wenn derselbe Betrag noch einmal klar dasteht. */
export function betraegeImText(text) {
  const funde = String(text || '').split(/\r?\n/).flatMap((zeile, nr) => betraegeInZeile(zeile).map((f) => ({ ...f, zeile: nr, zeilentext: zeile })));
  const klar = new Set(funde.filter((f) => f.sicher && f.cent != null && (!f.punkt || f.waehrung)).map((f) => f.cent));
  for (const f of funde) {
    if (f.sicher) continue;
    if (f.cent == null) { if (klar.has(f.moeglich)) { f.cent = f.moeglich; f.sicher = true; f.grund = ''; } continue; }
    if (f.andere != null) { const g = klar.has(f.cent), k = klar.has(f.andere); if (g !== k) lesartFestlegen(f, k); }
    else if (klar.has(f.cent)) { f.sicher = true; f.grund = ''; }
  }
  return funde;
}

const NETTO_ZEILE = /(?<!\p{L})netto/iu, STEUER_ZEILE = /mwst|(?<!\p{L})ust(?!\p{L}|\s?-?\s?id)|umsatzsteuer|mehrwertsteuer/iu, STEUER_NIE = /inkl|enthalten|einschl|ust-?\s?id|frei|ohne/i;
/**
 * Netto + Steuer aus dem Text, nur wenn beide eindeutig sind und zueinander passen (19 % oder 7 %).
 * @returns {{netto:number, steuer:number, brutto:number}|null}
 */
export function nettoUndSteuer(funde) {
  const letzter = (zeilen) => { const m = new Map(); for (const f of zeilen) if (f.cent != null && f.sicher) m.set(f.zeile, f.cent); return [...new Set(m.values())]; };
  const netto = letzter(funde.filter((f) => NETTO_ZEILE.test(f.zeilentext) && !STEUER_ZEILE.test(f.zeilentext) && !/brutto/i.test(f.zeilentext)));
  const steuer = letzter(funde.filter((f) => STEUER_ZEILE.test(f.zeilentext) && !STEUER_NIE.test(f.zeilentext) && !NETTO_ZEILE.test(f.zeilentext)));
  if (netto.length !== 1 || steuer.length !== 1) return null;
  const [n] = netto, [s] = steuer;
  return [0.19, 0.07].some((q) => Math.abs(n * q - s) <= 2) ? { netto: n, steuer: s, brutto: n + s } : null;
}
