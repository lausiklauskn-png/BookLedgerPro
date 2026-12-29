// src/domain/betragLeser.js — EIN Leser für Beträge in Belegtexten (Klaus/HS-WPP 28.12.2026). Rein, kein DOM.
//
// Vorher hatte jede Stelle ihr eigenes Muster; das der Positionen war ohne Anker und machte aus „1409,46“ → 409,46. Oft ist es die
// Texterkennung, die den Punkt verliert oder verwechselt (Klaus: „weil der Scan den Punkt nicht mitliest“). Grundsätze:
//   · nie eine abgeschnittene Zahl: davor und danach darf keine Ziffer und kein Trennzeichen mit Ziffer stehen,
//   · im Zweifel `sicher: false` mit Grund und der anderen Lesart, nie still raten,
//   · „2 409,46“ kann 2.409,46 oder 2 × 409,46 sein: entschieden wird nur mit einem Beleg dafür (Rechnung in der Zeile, klarer Betrag im Text, Summenwort),
//   · fehlt das Komma („140946 €“), gibt es keinen Betrag, nur `moeglich`,
//   · ein Summenwort ist kein Beweis: Kilowattstunden, Kundennummern und Fristen stehen auch hinter „Gesamt“ (unabhängige Prüfung 28.12.2026).
// Grundregel: Im Zweifel unsicher. Was 0.1.36 richtig las, wird nie zu einem anderen sicheren Betrag (`altBrutto`, tests/vergleich_betrag.mjs).

const L = '[ \\t\\u00a0\\u2007\\u2009\\u202f]', T = "[.'’‘´]", GANZ = `\\d{1,3}(?:${T}\\d{3})+|\\d+`;
const START = `(?<!\\d)(?<!\\d[.,'’‘´/])`, ENDE = '(?!\\d|[.,]\\d)';
const MUSTER = new RegExp(START + '(?:' + [
  `(?<a>${GANZ}),(?<ac>\\d{2})`,                                   // 1.409,46 · 1409,46 · 1'409,46
  '(?<b>\\d{1,3}(?:,\\d{3})+)\\.(?<bc>\\d{2})',                    // 1,409.46 (englisch)
  '(?<c>\\d{1,3}(?:[.,]\\d{3})+)[.,](?<cc>\\d{2})',                // 1,409,46 · 1.409.46 (Punkt und Komma verwechselt)
  `(?<d>\\d{1,3}(?:['’]\\d{3})+|\\d+)\\.(?<dc>\\d{2})`,            // 1409.46
  `(?:(?<![A-Za-zÄÖÜäöüß])|(?<=EUR))(?<e>\\d{1,3})(?<s>\\.?${L}|${L}\\.)(?<f>\\d{3}(?:(?:${T}|${L})\\d{3})*)(?:${L}?,${L}?|\\.)(?<fc>\\d{2})`, // 1 409,46 · 1. 409,46 · 1 409.46
  `(?<h>${GANZ})(?<hs>${L},${L}?|,${L})(?<hc>\\d{2})`,             // 1409 ,46 · 1409, 46
].join('|') + ')' + ENDE, 'g');
const OHNE_KOMMA = new RegExp(`${START}(?:(?<g>\\d{1,3}(?:\\.\\d{3})+)|(?<z>\\d{4,9}))(?<strich>,[-–—]{1,2})?(?!\\d|[.,'’]\\d)`, 'g');
const MIT_BUCHSTABEN = /(?:(?<=\.\.)|(?<![\p{L}\d.,]))(?=[\d.,]*[OolISBZG])(?=[OolISBZG.,]*\d)[\dOolISBZG][\d.OolISBZG]*,[\dOolISBZG]{2}(?![\p{L}\d])/gu;
const ALS_ZIFFER = { O: 0, o: 0, l: 1, I: 1, S: 5, B: 8, Z: 2, G: 6 };   // so verliest die Texterkennung
/** Andere Währung am Betrag: nie ein Euro-Betrag. */
const FREMDE = '(?:usd|chf|gbp|pln|czk|dkk|sek|nok|huf|ron|try|jpy|cny|us\\s?\\$|us-?\\s?dollar|dollar|[$£¥]|z\u0142|k\u010d|sfr\\.?|fr\\.)', FREMD_NACH = new RegExp(`^\\s?${FREMDE}(?!\\p{L})`, 'iu'), FREMD_VOR = new RegExp(`(?<!\\p{L})${FREMDE}\\s?[-−–]?\\s?$`, 'iu');
const WAEHRUNG_NACH = /^\s?(?:€|eur(?:o)?(?!\p{L}))/iu, WAEHRUNG_VOR = /(?:€|(?<!\p{L})eur(?:o)?)\s?[-−–]?\s?$/iu;
/** Wörter, hinter denen eine Summe steht (keine Menge davor). */
export const SUMMENWORT = /(gesamt|summe|rechnungsbetrag|zu\s*(?:zahlen|bezahlen|begleichen|entrichten)|zahlbetrag|brutto|endbetrag|endpreis|schlussbetrag|total|restbetrag|fälliger?\s+betrag|offener\s+(?:betrag|posten)|(?<!\p{L})(?:betrag|offen)(?=\s*(?:[:\d€*]|EUR|in\s|$)))/iu;
// Die Wörter bis 0.1.38: Der Leser von 0.1.36 rechnet damit gegen, sie bleiben, wie sie sind.
const SUMMENWORT_ALT = /(gesamt|summe|rechnungsbetrag|zu\s*zahlen|zahlbetrag|brutto|endbetrag|total)/i;
const ZWISCHEN = /zwischen[- ]?summe|(?<!\p{L})zw\.?[- ]?summe|sub[- ]?total|teilsumme|warenwert|(?:waren|artikel|positions|posten)[- ]?summe|übertrag(?!ung)|(?<!\p{L})vor\s+(?:abzug|abzügen|\p{L}*rabatt|\p{L}*nachlass|skonto|gutschein|coupon|steuer|mwst)/iu;
// „Vertragskonto“, „Betreuer“, „Dunstabzugshaube“ und „ohne Abzug“ sind kein Abzug
const ABZUG = /rabatt|nachlass|gutschein|coupon|voucher|(?<!\p{L})(?:bar|lieferanten)?skonto|leergut|pfand(?:rück|bon|gut)|(?<!\p{L})(?:treue|bonus)|(?<!ohne\s)(?<!ohne\sjeden\s)abzug(?!s\p{L})|abzgl|abzüglich|storno|retoure|ersparnis/iu, NACH_ABZUG = /(?<!\p{L})(?:nach|abzgl\.?|abzüglich|minus|inkl\.?|einschl\.?)\s+(?:\p{L}+\s+){0,2}\p{L}*(?:rabatt|nachlass|gutschein|coupon|skonto|abzug|abzüge|leergut)/iu;
const STEUERZEILE = /\d\s?%|mwst|(?<!\p{L})ust(?!\p{L}|\s?-?\s?id)|umsatzsteuer|mehrwertsteuer/iu, EINGERECHNET = /inkl|incl|einschl|enth/i, NETTOWORT = /(?<!\p{L})netto/iu;
/**
 * Was für eine Zeile ist das? Nur 'ende' nennt den Betrag des Belegs. „Zwischensumme 50,00“, „Gesamt vor Rabatt“, „Rabatt gesamt“, „Summe netto“ und
 * „B 7 % Netto 8,51 MwSt 0,60 Brutto 9,11“ tun es nicht (28.12.2026: die Zwischensumme galt als Rechnungsbetrag).
 * @returns {'ende'|'zwischen'|'abzug'|'steuer'|'netto'|''}
 */
export function zeilenart(zeile) {
  const z = String(zeile || ''), summe = SUMMENWORT.test(z);
  if (ZWISCHEN.test(z)) return 'zwischen';
  if (ABZUG.test(z) && !(summe && NACH_ABZUG.test(z))) return 'abzug';
  if (!summe) return STEUERZEILE.test(z) ? 'steuer' : NETTOWORT.test(z) ? 'netto' : '';
  if (STEUERZEILE.test(z) && !EINGERECHNET.test(z) && !NACH_ABZUG.test(z)) return 'steuer';
  return NETTOWORT.test(z) && !/brutto/i.test(z) ? 'netto' : 'ende';
}
/** Mit Karte bezahlt: dort steht noch einmal, was wirklich zu zahlen war. */
export const KARTE = /(?<!\p{L})(?:ec(?:[- ]?(?:karte|cash))?|girocard|visa|master\s?card|maestro|v[- ]?pay|amex|(?:kredit|debit)karte|kartenzahlung|paypal|(?:apple|google)\s?pay)(?!\p{L})/iu;
/** Steht am Betrag ein Minus („-10,00“, „5,00-“)? „12,-“ und „1-5“ sind keins. */
export const mitMinuszeichen = (f) => /(?:^|[\s:€])[-−–]\s?(?:€|EUR)?\s?$/i.test(f.zeilentext.slice(0, f.start)) || /^\s?(?:€|EUR)?\s?[-−–](?=\s|€|$)/i.test(f.zeilentext.slice(f.ende));
const BEZAHLT = /(?<!\p{L})(?:ec|bar|gegeben|bezahlt|zahlung|visa|mastercard|girocard|lastschrift|betrag)|karte(?!\p{L})/iu;
// Summenzeile, in der das Komma verlesen ist: „5.077 39“, „5077 39“, „5.077,,39“, „5.077:39“, „5.07739“. Nie ein Betrag, nur ein Hinweis (28.12.2026: sonst galt der größte Posten als sicher).
const KOMMA_VERLESEN = new RegExp(`${START}(?:(?<v>\\d{1,3}(?:[.,'’‘´]\\d{3})+|\\d{1,6})(?:${L}{1,2}|${L}?[.,:;·•*_'’´\`-]{1,3}${L}?)|(?<k>\\d{1,3}(?:\\.\\d{3})+))(?<vc>\\d{2})(?!\\d|[.,/-]\\s?\\d)`, 'g');
/** Bar gegeben und Rückgeld: das Gegebene ist nie der Rechnungsbetrag. */
export const GEGEBEN = /(?<!\p{L})(?:bar(?:geld|zahlung)?|gegeben|erhalten|cash)(?!\p{L})/iu, RUECKGELD = /rückgeld|rueckgeld|wechselgeld|herausgeld|(?<!\p{L})(?:zurück|change)(?!\p{L})/iu;
const NUMMERNWORT = /(?:(?<!\p{L})(?:pos|nr|no|art|artikel(?:nummer|-?nr)?|seite)\.?|#)\s*$/iu;

// Mengen, keine Beträge: „12,50 kg“, „2.350 kWh“
const EINHEIT = /^\s?(?:%|‰|(?:kg|km|kwh|mwh|wh|kw|kwp|m²|m³|m2|m3|qm|cbm|cm|mm|ml|cl|dl|liter|ltr\.?|stunden?|std\.?|min\.?|tage?|stk\.?|stück|mb|gb|tb|ps|punkte?|uhr)(?![\p{L}\d])|[glhmt](?=\s|$|[.,;)]))/iu;
// Einheit VOR der Zahl: „kWh 2.350,50“ ist eine Menge. Steht davor eine eigene Zahl („3 Stk 249,99“), gehört die Einheit dorthin und dies ist der Betrag.
// Verworfen wird nur Strom, alles andere bleibt mit Zweifel stehen, auch ein Preis „je kg“ (Nachprüfung 28.12.2026: „Gesamt 1 Stk 28,75“ verschwand, ein anderer Betrag galt als sicher).
const EINHEIT_VOR = /(?<!\p{L})(kwh|mwh|kg|km|m²|m³|m2|m3|qm|cbm|liter|ltr\.?|stück|stk\.?)\s*:?\s*$/iu, EIGENE_ZAHL = /\d[\s.]*$/, JE = /(?:(?<!\p{L})(?:je|pro|per|à)|\/)\s*$/iu, JAHR = /(?<!\d)(?:19|20)\d{2}\s*$/;
const einheitDavor = (vor) => { const m = EINHEIT_VOR.exec(vor); if (!m) return ''; const davor = vor.slice(0, m.index); return JE.test(davor) ? 'je ' + m[1] : !EIGENE_ZAHL.test(davor) || JAHR.test(davor) ? m[1] : ''; };
const FRIST = /(?<!\p{L})(?:bis|am|vom|zum|ab|seit|fällig|datum)\s*:?\s*$/iu;         // davor: der Tag eines Datums
const ziffern = (s) => String(s).replace(/\D/g, '');
const cents = (ganz, c) => Number(ziffern(ganz)) * 100 + Number(c);
/** Cent → „1.409,46“ */
export const betragText = (c) => `${c < 0 ? '-' : ''}${String(Math.floor(Math.abs(c) / 100)).replace(/\B(?=(\d{3})+$)/g, '.')},${String(Math.abs(c) % 100).padStart(2, '0')}`;

/**
 * Alle Beträge einer Zeile, von links nach rechts.
 * @returns {Array<{cent:number|null, start:number, ende:number, text:string, sicher:boolean, grund:string, andere?:number, moeglich?:number,
 *   menge?:number, punkt?:true, ganzeEuro?:true, waehrung:boolean, summe:boolean}>}
 *   lose = davor steht mit zwei Leerzeichen noch eine Zahl; verlesen = das Komma ist nicht zu lesen (cent null);
 *   punkt = „12.50“, kann auch Datum oder Uhrzeit sein; ganzeEuro = ohne Cent; schwach = Zahl mit Tausenderpunkt ohne Euro-Zeichen; stueck = nur der Rest einer verlesenen Zahl; moeglich = so viel wäre es mit Komma (cent ist dann null).
 */
export function betraegeInZeile(zeile) {
  const z = String(zeile || ''), aus = [];
  if (!/\d/.test(z)) return aus;
  const lage = (i, ende) => {
    const vor = z.slice(0, i), nach = z.slice(ende), davor = aus.length ? vor.slice(aus[aus.length - 1].ende) : vor;
    return { nach, vor, waehrung: WAEHRUNG_NACH.test(nach) || WAEHRUNG_VOR.test(vor), summe: SUMMENWORT.test(davor), schluss: /^\s*[-*]?\s*$/.test(nach) };
  };
  const zweifel = (f, grund) => { f.sicher = false; f.grund ||= grund; };
  for (const m of z.matchAll(MUSTER)) {
    const g = m.groups, start = m.index, ende = start + m[0].length, o = lage(start, ende);
    const einheit = o.waehrung ? '' : einheitDavor(o.vor);
    if (EINHEIT.test(o.nach) && !/^\s?[HT](?:\s|$)/.test(o.nach) || /^[km]wh$/i.test(einheit)) continue;      // Prozentsatz, Menge mit Einheit („H“ ist Haben)
    const f = { cent: 0, start, ende, text: m[0], sicher: true, grund: '', waehrung: o.waehrung, summe: o.summe };
    if (!o.waehrung && (FREMD_NACH.test(o.nach) || FREMD_VOR.test(o.vor))) { f.fremd = true; zweifel(f, `„${m[0]}“ ist in einer anderen Währung angegeben`); }
    if (einheit) zweifel(f, `vor „${m[0]}“ steht „${einheit}“, das ist vielleicht nicht der Endbetrag`);
    if (g.a) f.cent = cents(g.a, g.ac);
    else if (g.b) f.cent = cents(g.b, g.bc);
    else if (g.c) { f.cent = cents(g.c, g.cc); zweifel(f, `im Text steht „${m[0]}“, wohl Punkt und Komma verwechselt`); }
    else if (g.d) {
      // „28.12.“ und „15.01“ sind Tage, „12.30“ kann eine Uhrzeit sein: ohne Währung nur mit mehr als zwei Stellen ein Betrag
      if (!f.waehrung && ziffern(g.d).length < 3) { if (/^\./.test(o.nach) || FRIST.test(o.vor)) continue; f.punkt = true; }
      f.cent = cents(g.d, g.dc); if (f.punkt) zweifel(f, `„${m[0]}“ kann auch ein Datum oder eine Uhrzeit sein`);
    } else if (g.h) {
      if (!(o.waehrung || o.summe || (o.schluss && !/^,/.test(g.hs)))) continue;   // „Seite 12, 46 Stück“
      f.cent = cents(g.h, g.hc); zweifel(f, `im Text steht „${m[0]}“`);
    } else {
      const gross = cents(g.e + g.f, g.fc), klein = cents(g.f, g.fc), fest = /^[\u2007\u2009\u202f]$/.test(g.s);
      f.cent = gross; f.andere = klein; f.zahlDavor = Number(g.e); f.kleinAb = start + g.e.length + g.s.length;
      if (/^0/.test(g.e) || NUMMERNWORT.test(o.vor) || (g.s.length > 1 && FRIST.test(o.vor))) { f.cent = klein; f.start = f.kleinAb; delete f.andere; }  // „01 409,46“, „Pos. 1 409,46“, „bis 15. 409,46“
      else if (klein === 0) delete f.andere;                                    // „15 000,00“ kann nicht 15 × 0,00 sein
      else if (!fest) zweifel(f, `„${m[0]}“ kann ${betragText(gross)} oder ${g.e} × ${betragText(klein)} sein`);
    }
    // „8 82,79“, „3.6 72,58“: Der Leerraum kann mitten in der Zahl stehen. Vorgeschlagen wird der kleine Betrag wie bisher, sicher ist er erst mit einem Beleg dafür.
    const kopf = g.a && /(?:(?<=(?:^|\s)[-−–]|\.\.)|(?<![\p{L}\d.,\/'’−–-]))(\d{1,3}(?:\.\d{1,3})?)[ \u00a0]$/u.exec(o.vor);
    if (kopf && !/^0/.test(kopf[1]) && !NUMMERNWORT.test(o.vor.slice(0, kopf.index)) && !FRIST.test(o.vor.slice(0, kopf.index))) {
      f.andere = f.cent; f.cent = cents(kopf[1] + g.a, g.ac); f.zahlDavor = Number(kopf[1]); f.kleinAb = start; f.start = kopf.index; f.text = z.slice(kopf.index, ende); f.kurz = true;
      zweifel(f, `„${f.text}“ kann ${betragText(f.andere)} oder ${betragText(f.cent)} sein`);
      if (/^0\d/.test(g.a)) { f.stueck = true; f.grund = `im Text steht „${f.text}“, vielleicht ${betragText(f.cent)}`; delete f.andere; }   // „448 08,59“: „08,59“ allein schreibt niemand
    }
    // „Total 1274 3,48“: In einer Summenzeile gehört die lange Zahl davor vielleicht dazu.
    const lang = (o.summe || KARTE.test(o.vor)) && f.start === start && (/(?<![\p{L}\d.,\/'’−–-])(\d{4,}|\d{1,3}(?:\.\d{3})+)[ \u00a0]{1,2}$/u.exec(o.vor) || (/^\d{3}(?!\d)/.test(m[0]) && /(?<![\p{L}\d.,\/'’−–-])(\d{1,3}(?:[ \u00a0]{1,2}\d{3})*)[ \u00a0]{1,2}$/u.exec(o.vor)));
    // „Montage 829  350,23“: meist Menge und Preis, selten eine Zahl mit verlorenem Punkt. Gilt weiter, taugt aber nicht als Beweis für eine Lesart der Summe.
    if (!o.summe && f.start === start && /^\d{3}(?!\d)/.test(m[0]) && /(?<![\p{L}\d.,\/'’−–-])[1-9]\d{0,2}[ \u00a0]{2,3}$/u.test(o.vor)) f.lose = true;
    if (lang && !NUMMERNWORT.test(o.vor.slice(0, lang.index))) zweifel(f, `vor „${m[0]}“ steht noch „${lang[1]}“, vielleicht gehört beides zusammen`);
    // Hängt vorn oder hinten noch ein Stück Zahl („1.4O9,46“, „1..409,46“, „14 09,46“), ist der Betrag abgeschnitten.
    const klebt = /\S*$/.exec(z.slice(0, f.start))[0], text = z.slice(f.start, ende);
    // „5:927,62“, „715-649,79“: Vor einer Dreiergruppe ist das wohl der verlesene Punkt.
    const gruppe = /^\d{3}(?!\d)/.test(text) && (/(?<![\p{L}\d])\d{1,3}(?:[.,'’:;·*_-]\d{3})*[:;·*_−–-]$/u.test(klebt) || /(?<![\p{L}\d.,])\d{1,3}(?:\s?[.,:;·]\s?\d{3})+\s?[.,:;·]\s?$/u.test(z.slice(0, f.start)));   // „1 .008 .958,20“
    if (gruppe || (/\d/.test(klebt) && !/[x×*=:(+@]$/i.test(klebt) && !/\d[-−–]$/.test(klebt.replace(/^.*?(?=\d[-−–]$)/, '')) && !/^\S*,[-−–]+$/.test(klebt)) || (/^0\d/.test(text) && /\d\s$/.test(z.slice(0, f.start))) || /^[OolI]/.test(o.nach)) {
      f.stueck = true; zweifel(f, `der Betrag „${(klebt + text).slice(-20)}“ ist nicht sauber zu lesen`);
    }
    aus.push(f);
  }
  // Buchstaben in der Zahl („4.492,O5“): Texterkennung. Nie ein Betrag, nur ein Hinweis; ein Rest davon zählt nicht einzeln.
  for (const m of z.matchAll(MIT_BUCHSTABEN)) {
    const start = m.index, ende = start + m[0].length, zahl = Number(ziffern(m[0].replace(/[OolISBZG]/g, (b) => ALS_ZIFFER[b])));
    for (let k = aus.length - 1; k >= 0; k--) if (aus[k].start < ende && aus[k].ende > start) aus.splice(k, 1);
    aus.push({ cent: null, moeglich: zahl, start, ende, text: m[0], sicher: false, grund: `im Text steht „${m[0]}“, vielleicht ${betragText(zahl)}`, waehrung: false, summe: SUMMENWORT.test(z.slice(0, start)) });
  }
  for (const m of SUMMENWORT.test(z) ? z.matchAll(KOMMA_VERLESEN) : []) {
    const g = m.groups, start = m.index, ende = start + m[0].length, nach = z.slice(ende), vor = z.slice(0, start), geld = WAEHRUNG_NACH.test(nach) || WAEHRUNG_VOR.test(vor);
    if (aus.some((f) => start < f.ende && ende > f.start) || !SUMMENWORT.test(vor) || !(geld || /^\s*[-*|)]?\s*$/.test(nach)) || NUMMERNWORT.test(vor) || FRIST.test(vor) || EINHEIT.test(nach)) continue;
    const zahl = cents(g.v || g.k, g.vc); if (/^(?:19|20)\d{2}$/.test(g.v || '') && !geld) continue;
    aus.push({ cent: null, moeglich: zahl, start, ende, text: m[0], sicher: false, verlesen: true, grund: `im Text steht „${m[0]}“, vielleicht ${betragText(zahl)}`, waehrung: geld, summe: true });
  }
  for (const m of z.matchAll(OHNE_KOMMA)) {
    const g = m.groups, start = m.index, ende = start + m[0].length;
    if (aus.some((f) => start < f.ende && ende > f.start)) continue;
    const vor = z.slice(0, start), nach = z.slice(ende), geld = WAEHRUNG_NACH.test(nach) || WAEHRUNG_VOR.test(vor), summe = SUMMENWORT.test(vor), schluss = /^\s*$/.test(nach);
    if (EINHEIT.test(nach) || (!geld && einheitDavor(vor)) || (/\S$/.test(vor) && !/(?:€|eur|[:=(])$/i.test(vor))) continue;
    if (!g.strich && !geld && !(summe && schluss && !/^(?:19|20)\d{2}$/.test(m[0]))) continue;
    const f = { cent: null, start, ende, text: m[0], sicher: false, grund: '', waehrung: geld, summe }, zahl = Number(ziffern(g.g || g.z));
    // Ganze Euro sind nur mit Währung oder „,-“ ein Betrag. „Gesamtverbrauch 2.350“ ist keiner, „Gesamt 2.350“ nur ein Hinweis.
    if (g.strich || (g.g && geld)) { f.cent = zahl * 100; f.sicher = true; f.ganzeEuro = true; }
    else if (g.g) { f.schwach = true; f.moeglich = zahl * 100; f.grund = `im Text steht „${m[0]}“ ohne Cent und ohne Euro-Zeichen`; }
    else { f.moeglich = zahl; const wahl = [betragText(zahl), betragText(zahl * 100)]; if (m[0].length < 5) wahl.reverse(); f.grund = `im Text steht „${m[0]}“ ohne Komma, vielleicht ${wahl.join(' oder ')}`; }
    aus.push(f);
  }
  aus.sort((x, y) => x.start - y.start);
  // Rechnung in der Zeile: „2 409,46  818,92“ → 2 × 409,46
  for (const f of aus) if (f.andere != null && f.zahlDavor > 1 && aus.some((x) => x.start > f.start && (x.sicher || x.kurz) && [x.cent, x.andere].includes(f.andere * f.zahlDavor))) kleiner(f, true);
  return aus;
}
function kleiner(f, mitMenge) { f.belegt = true; f.cent = f.andere; f.start = f.kleinAb; f.sicher = true; f.grund = ''; if (mitMenge) f.menge = f.zahlDavor; delete f.andere; }
function groesser(f) { f.belegt = true; f.sicher = true; f.grund = ''; delete f.andere; }

/** Zahlen einer Zeile, die weder ein gelesener Betrag noch Datum, Jahr, Uhrzeit, Prozentsatz, Menge oder Nummer sind: vielleicht ein verlesener Betrag. */
export function restZahlen(zeile) {
  const z = String(zeile || ''), funde = betraegeInZeile(z), aus = [];
  for (const m of z.matchAll(/(?<![\p{L}\d-])(?<!\d[.,])\d(?:[\d.,:;'’‘´·OolISB]|[ \u00a0](?=\d))*/gu)) {
    const start = m.index, text = m[0].replace(/[.,:;\s]+$/, ''), ende = start + text.length, vor = z.slice(0, start), nach = z.slice(ende);
    if (ziffern(text).length < 3 || funde.some((f) => start < f.ende && ende > f.start) || EINHEIT.test(nach) || einheitDavor(vor) || NUMMERNWORT.test(vor) || /(?:nummer|konto|telefon|tel\.?)\s*:?\s*$/i.test(vor)) continue;
    if (/^(?:19|20)\d{2}$/.test(text) && !(/(?:summe|betrag|gesamt|zahlen|brutto|total)[^\p{L}\d]*$/iu.test(vor) && !nach.trim()) || /^\d{1,2}[.:]\d{1,2}(?:[.:]\d{2,4})?$/.test(text) && !WAEHRUNG_NACH.test(nach) || /^\s?[-–/]\s?\d/.test(nach)) continue;
    aus.push(text);
  }
  return aus;
}

/** Was bei einer unentschiedenen Lesart gezeigt wird: „1 409,46“ → 1.409,46, aber „8 82,79“ → 82,79 wie bisher. */
export const vorgeschlagen = (f) => (f.kurz && f.andere != null ? f.andere : f.cent);

/** Legt eine zweideutige Lesart fest (true = die Zahl davor war eine Menge oder Nummer). */
export function lesartFestlegen(f, klein) { if (f.andere != null) { if (klein) kleiner(f, true); else groesser(f); } }

/** Alle Beträge eines Textes mit Zeilennummer. Eine unsichere Lesart wird sicher, wenn derselbe Betrag noch einmal klar dasteht. */
export function betraegeImText(text) {
  const funde = String(text || '').split(/\r?\n/).flatMap((zeile, nr) => betraegeInZeile(zeile).map((f) => ({ ...f, zeile: nr, zeilentext: zeile })));
  // Als Beweis zählt nur eine Summen- oder Zahlungszeile, in der derselbe Betrag klar steht. Zwei gleiche Posten können Zufall sein.
  const inSumme = (f) => SUMMENWORT.test(f.zeilentext), fest = funde.filter((f) => f.sicher && f.cent != null && (!f.punkt || f.waehrung));
  const mitRueckgeld = RUECKGELD.test(String(text || '')), gegeben = (f) => mitRueckgeld && (GEGEBEN.test(f.zeilentext) || RUECKGELD.test(f.zeilentext));   // gegebenes Geld ist kein Beweis für die Summe
  const klar = new Set(fest.filter((f) => !gegeben(f) && (inSumme(f) || BEZAHLT.test(f.zeilentext))).map((f) => f.cent));
  for (const f of funde) {
    if (f.sicher || f.stueck || f.fremd) continue;      // der Rest einer verlesenen Zahl und eine andere Währung werden nie bestätigt
    if (f.cent == null) { if (klar.has(f.moeglich)) { f.cent = f.moeglich; f.sicher = true; f.grund = ''; } continue; }
    if (f.andere != null) { const g = klar.has(f.cent), k = klar.has(f.andere); if (g !== k) lesartFestlegen(f, k); }
    else if (klar.has(f.cent)) { f.sicher = true; f.grund = ''; }
  }
  // Ergeben alle Zeilen mit einer der beiden Lesarten genau die klare Summe, gilt diese Lesart
  const mitMinus = (f) => /[-−–]\s?$/.test(f.zeilentext.slice(0, f.start)) || /^\s?[-−–]/.test(f.zeilentext.slice(f.ende));   // dann rechnet belegPositionen.js mit Vorzeichen
  const summe = funde.find((f) => f.sicher && f.cent != null && !f.ganzeEuro && SUMMENWORT.test(f.zeilentext));
  if (summe && funde.some((f) => f.andere != null && f.zeile < summe.zeile)) {
    const je = new Map(); for (const f of funde) if (f.zeile < summe.zeile && f.cent != null && !f.ganzeEuro && !SUMMENWORT.test(f.zeilentext)) je.set(f.zeile, f);
    const zusammen = (klein) => [...je.values()].reduce((s, f) => s + (klein && f.andere != null ? f.andere : f.cent), 0), k = zusammen(true) === summe.cent && ![...je.values()].some((f) => f.andere === 0), g = zusammen(false) === summe.cent;
    if (k !== g && ![...je.values()].some((x) => x.lose || mitMinus(x))) for (const f of je.values()) if (f.andere != null) lesartFestlegen(f, k);
  }
  // Summenzeile: die Beträge der Zeilen davor (je Zeile der letzte) ergeben genau eine der beiden Lesarten
  for (const f of funde) {
    if (f.sicher || f.andere == null || !SUMMENWORT.test(f.zeilentext)) continue;
    const je = new Map(); for (const x of funde) if (x.zeile < f.zeile && x.sicher && x.cent != null && !x.ganzeEuro && !SUMMENWORT.test(x.zeilentext)) je.set(x.zeile, x.cent);
    const summe = [...je.values()].reduce((a, b) => a + b, 0);
    if (je.size && !funde.some((x) => x.zeile < f.zeile && (x.lose || mitMinus(x))) && (summe === f.cent || summe === f.andere)) lesartFestlegen(f, summe === f.andere);
  }
  return funde;
}

/** So las der Buchungsvorschlag bis 0.1.36: der größte Betrag mit Komma, in Summenzeilen zuerst. Nur zum Vergleichen. @returns {{cent:number, stellen:Array<{zeile:number,start:number,ende:number}>}|null} */
export function altBrutto(text) {
  const alle = [];
  String(text || '').split(/\r?\n/).forEach((zeile, nr) => {
    for (const m of zeile.matchAll(/\d{1,3}(?:\.\d{3})*,\d{2}|\d+,\d{2}/g)) { const cent = Number(ziffern(m[0])); if (cent > 0) alle.push({ cent, zeile: nr, start: m.index, ende: m.index + m[0].length, nach: zeile.slice(m.index + m[0].length), summe: SUMMENWORT_ALT.test(zeile) }); }
  });
  const summen = alle.filter((a) => a.summe), wahl = summen.length ? summen : alle;
  if (!wahl.length) return null;
  const cent = Math.max(...wahl.map((a) => a.cent));
  return { cent, stellen: wahl.filter((a) => a.cent === cent) };
}

const NETTO_ZEILE = /(?<!\p{L})netto/iu, STEUER_ZEILE = /mwst|(?<!\p{L})ust(?!\p{L}|\s?-?\s?id)|umsatzsteuer|mehrwertsteuer/iu, STEUER_NIE = /inkl|enthalten|einschl|ust-?\s?id|frei|ohne/i;
/**
 * Netto + Steuer aus dem Text, nur wenn beide eindeutig sind und zueinander passen (19 % oder 7 %).
 * @returns {{netto:number, steuer:number, brutto:number, lose?:true}|null}  lose = eine der beiden Zahlen ist vielleicht abgeschnitten: warnt, beweist aber nichts
 */
export function nettoUndSteuer(funde) {
  const letzter = (zeilen) => { const m = new Map(); for (const f of zeilen) if (f.cent != null && f.sicher) m.set(f.zeile, f.cent); return [...new Set(m.values())]; };
  const netto = letzter(funde.filter((f) => NETTO_ZEILE.test(f.zeilentext) && !STEUER_ZEILE.test(f.zeilentext) && !/brutto/i.test(f.zeilentext)));
  const steuer = letzter(funde.filter((f) => STEUER_ZEILE.test(f.zeilentext) && !STEUER_NIE.test(f.zeilentext) && !NETTO_ZEILE.test(f.zeilentext)));
  if (netto.length !== 1 || steuer.length !== 1) return null;
  const [n] = netto, [s] = steuer, lose = funde.some((f) => f.lose && (f.cent === n || f.cent === s) && (NETTO_ZEILE.test(f.zeilentext) || STEUER_ZEILE.test(f.zeilentext)));   // dann kein Beweis
  return [0.19, 0.07].some((q) => Math.abs(n * q - s) <= 2) ? { netto: n, steuer: s, brutto: n + s, ...(lose ? { lose } : {}) } : null;
}
