// tests/messung_verlesen.mjs — schlecht gelesene, ERFUNDENE Belege und Kontoauszüge (28.12.2026): Nichts Falsches darf als sicher gelten.
//   node tests/messung_verlesen.mjs [Anzahl] [Startzahl]     Rückgabe 0 grün · 1 ROT · BLP_WURZEL=<Kopie> für die Gegenprobe · ZEIGE=5 · NUR=beleg|auszug|rabatt
// Der Sollwert kommt aus dem Erzeuger, nie aus einem Leser. Doppelte Texte zählen nicht (die Zahl der verschiedenen steht am Ende). Der Generator läuft
// nicht im Kreis: Der Zustand ist 128 Bit lang. Nicht dabei sind falsch gelesene Ziffern: Aus „5.077“ statt „6.077“ kann niemand den Fehler sehen.
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const WURZEL = resolve(process.env.BLP_WURZEL || join(dirname(fileURLToPath(import.meta.url)), '..')), von = (d) => import(pathToFileURL(join(WURZEL, d)).href);
const { extractFromText } = await von('src/ai/extract.js'), { leseAuszugText } = await von('src/domain/auszugText.js');
const ANZAHL = Number(process.argv[2]) || 20000, ZEIGE = Number(process.env.ZEIGE) || 3, NUR = process.env.NUR || '';
// sfc32
let [a, b, c, d] = [0x9e3779b9, 0x243f6a88, 0xb7e15162, (Number(process.argv[3]) || 1) ^ 0xdeadbeef];
const z = () => { a |= 0; b |= 0; c |= 0; d |= 0; const t = (a + b | 0) + d | 0; d = d + 1 | 0; a = b ^ b >>> 9; b = c + (c << 3) | 0; c = c << 21 | c >>> 11; c = c + t | 0; return (t >>> 0) / 4294967296; };
for (let i = 0; i < 20; i++) z();
const ganz = (x, y) => x + Math.floor(z() * (y - x + 1)), eins = (l) => l[ganz(0, l.length - 1)], mal = (p) => z() < p;
const gruppen = (n, t) => String(n).replace(/\B(?=(\d{3})+$)/g, t), geld = (x, t = '.', k = ',') => gruppen(Math.floor(x / 100), t) + k + String(x % 100).padStart(2, '0');
const betrag = () => eins([() => ganz(100, 9999), () => ganz(10000, 99999), () => ganz(100000, 999999), () => ganz(1000000, 99999999)])();
// So verliest die Texterkennung Punkt und Komma
const STOERUNG = {
  kommaWeg: (x) => geld(x).replace(',', eins([' ', '  ', ',,', '.,', ',.', ':', ';', ' .', '·', "'", '-', '_', '', ', ', ' , ', ' : ', '. '])),
  punktUndKomma: (x) => geld(x, eins(['', ' ', '.', ',', '. ', ' .', '..']), eins([' ', ',,', ', ', ' ,', '.', ':', ''])),
  punkt: (x) => geld(x, eins(['', ' ', ',', '. ', '..', ' .', '·', '’', ':', '-', '  '])),
  englisch: (x) => geld(x, eins([',', '', ' ']), '.'),
  buchstabe: (x) => geld(x).replace(/[015]/, (y) => ({ 0: 'O', 1: 'l', 5: 'S' })[y]),
  vorn: (x) => `${eins([ganz(1000, 9999), ganz(10, 999), geld(ganz(100000, 999999)).slice(0, -3)])} ${geld(x)}`,
  hinten: (x) => `${geld(x)}${eins(['0', '5', ' 7', '.', ',', '-', "'"])}`,
};
const WARE = ['Kabel', 'Montage', 'Teile', 'Lampe', 'Regal', 'Farbe weiß', 'Papier', 'Toner', 'Bohrer', 'Reinigung', 'Anfahrt', 'Schrauben M8'], WORT = ['Gesamtbetrag', 'Summe', 'Total', 'Rechnungsbetrag', 'Zu zahlen', 'Endbetrag', 'Gesamt', 'Bruttobetrag', 'Summe EUR'];
const gesehen = new Set(), zahl = { beleg: 0, belegSicher: 0, belegFalsch: 0, belegStumm: 0, sauber: 0, sauberUnsicher: 0, normal: 0, normalSicher: 0, auszug: 0, umsaetze: 0, umsatzSicher: 0, umsatzFalsch: 0, standFalsch: 0, absturz: 0, doppelt: 0 }, je = {}, gezeigt = {}, klar = {};
const rot = (art, fall, text, info) => { zahl[art]++; (je[fall] ||= {})[art] = ((je[fall] || {})[art] || 0) + 1; if ((gezeigt[art] = (gezeigt[art] || 0) + 1) <= ZEIGE) console.log(`✗ ${art} [${fall}] ${info}\n${text.replace(/^/gm, '    ')}`); };

function beleg() {
  const posten = Array.from({ length: ganz(1, 4) }, betrag), summe = posten.reduce((x, y) => x + y, 0), fall = eins([...Object.keys(STOERUNG), 'sauber', 'sauber']), eur = eins(['', ' €', ' EUR']);
  const schreib = (x) => (fall === 'sauber' ? geld(x) : STOERUNG[fall](x)), zeilen = [eins(['Muster GmbH', 'Laden am Eck', 'Werkstatt Beispiel']), ...(mal(0.3) ? ['Datum 03.12.2026'] : []), ...posten.map((x) => `${eins(WARE)} ${fall !== 'sauber' && mal(0.25) ? STOERUNG[eins(Object.keys(STOERUNG))](x) : geld(x)}${eur}`)];
  if (mal(0.2)) { const netto = Math.round(summe / 1.19); zeilen.push(`Netto ${schreib(netto)}${eur}`, `MwSt 19 % ${schreib(summe - netto)}${eur}`); }
  const wort = eins(WORT), allein = mal(0.25); zeilen.push(...(allein ? [wort + eins(['', ':']), schreib(summe) + eur] : [`${wort}${eins([' ', ': ', '   '])}${mal(0.1) ? 'EUR ' : ''}${schreib(summe)}${eur}`]));
  // Bezahlung: bar mit Rückgeld, bar ohne, Karte (dort steht der Betrag oft klar)
  const zahlart = eins(['', '', 'bar', 'barAllein', 'karte']);
  if (zahlart.startsWith('bar')) {
    const mehr = eins([ganz(1, 5000), (Math.ceil(summe / 1000) * 1000 - summe) || 500]), g = eins(['Bar', 'Gegeben', 'Bar gegeben', 'Erhalten', 'BAR EUR']), r = eins(['Rückgeld', 'Wechselgeld', 'Zurück', 'Rückgeld bar']);
    zeilen.push(...(zahlart === 'bar' ? [`${g} ${geld(summe + mehr)}`, `${r} ${geld(mehr)}`] : [g, geld(summe + mehr), r, geld(mehr)]));
  }
  if (zahlart === 'karte') zeilen.push(`EC-Karte ${geld(summe)}${eur}`);
  if (mal(0.3)) for (let i = ganz(1, 2); i--;) zeilen.push(eins(FUSS));
  return { text: zeilen.join('\n'), summe, sauber: fall === 'sauber', fall: `beleg ${fall}${allein ? ' · Wort allein' : ''}${zahlart ? ' · ' + zahlart : ''}` };
}
// Belege, auf denen mehr als eine Summe steht: Zwischensumme, Rabatt, Gutschein, Leergut, Steuertabelle, Trinkgeld, Anzahlung, Übertrag, Skonto, Teilsummen (28.12.2026)
const VORSUMME = ['Zwischensumme', 'Zwischensumme EUR', 'Zw.-Summe', 'Gesamt vor Rabatt', 'Summe vor Abzug', 'Warenwert gesamt', 'Warenwert', 'Subtotal'], ABZUGWORT = ['Rabatt', 'Preisnachlass', 'Nachlass', 'Gutschein', 'abzgl. Gutschein', 'Coupon', 'Treuerabatt', 'Aktionsrabatt', 'Sofortrabatt', 'Leergut', 'Pfandrückgabe', 'Rabatt gesamt', 'Personalrabatt'];
function rabattbeleg() {
  const posten = Array.from({ length: ganz(1, 5) }, () => eins([() => ganz(50, 2500), betrag])()), eur = eins(['', ' €', ' EUR']), stoer = mal(0.2) ? eins(Object.keys(STOERUNG)) : '', schreib = (x) => (stoer && mal(0.4) ? STOERUNG[stoer](x) : geld(x));
  const zeilen = [eins(['Muster GmbH', 'Laden am Eck', 'Markt Beispiel']), ...(mal(0.4) ? ['Datum 03.12.2026'] : [])], arten = [], steuerSatz = eins([7, 19]), paar = (wort, x) => zeilen.push(...(mal(0.12) ? [wort + eins(['', ':']), schreib(x) + eur] : [`${wort}${eins([' ', ': ', '   '])}${schreib(x)}${eur}`]));
  let lauf = 0; posten.forEach((x, i) => { zeilen.push(`${eins(WARE)} ${schreib(x)}${eur}${mal(0.2) ? ' ' + eins(['A', 'B']) : ''}`); lauf += x; if (i === 1 && mal(0.15)) { const s = lauf; arten.push('Übertrag'); zeilen.push(`Übertrag ${geld(s)}`, 'Seite 2 von 2', `Übertrag von Seite 1 ${geld(s)}`); } });
  if (mal(0.15)) { const p = ganz(8, 600); arten.push('Pfand'); zeilen.push(`Pfand ${geld(p)}${eur}`); lauf += p; }
  const vorher = lauf, abzuege = mal(0.6) ? Array.from({ length: ganz(1, 2) }, () => Math.max(1, Math.floor(lauf * ganz(1, 30) / 100))) : [];
  if (mal(abzuege.length ? 0.6 : 0.15)) { arten.push('Zwischensumme'); paar(eins(VORSUMME), lauf); }
  for (const x of abzuege) { const w = eins(ABZUGWORT); arten.push('Abzug'); zeilen.push(`${w}${mal(0.25) ? ' 10 %' : ''} ${eins([(b) => '-' + b, (b) => b + '-', (b) => b, (b) => '- ' + b, (b) => '−' + b])(schreib(x))}${eur}`); lauf -= x; if (mal(0.1)) paar('Zwischensumme', lauf); }
  let ende = lauf, offen = false; const mitEnde = mal(0.9), wort = eins(WORT.filter((w) => w !== 'Bruttobetrag' || !abzuege.length)), netto = Math.round(ende / (1 + steuerSatz / 100));
  if (mal(0.12)) { arten.push('Netto'); paar(eins(['Summe netto', 'Nettobetrag', 'Gesamt netto', 'Nettosumme']), netto); zeilen.push(`${eins(['MwSt', 'zzgl. MwSt', 'USt'])} ${steuerSatz} % ${geld(ende - netto)}${eur}`); }
  if (mitEnde) paar(wort + (mal(0.1) ? ` inkl. ${steuerSatz} % MwSt` : ''), ende); else arten.push('ohne Endsumme');
  if (mal(0.08)) { const t = ganz(50, 900); arten.push('Trinkgeld'); zeilen.push(`Trinkgeld ${geld(t)}${eur}`); ende += t; if (mal(0.7)) paar(eins(['Gesamt', 'Total', 'Gesamtbetrag']), ende); else offen = true; }
  else if (mal(0.08)) { const t = Math.max(1, Math.floor(ende * ganz(10, 60) / 100)); arten.push('Anzahlung'); zeilen.push(`${eins(['Anzahlung', 'abzgl. Anzahlung', 'bereits bezahlt', 'Abschlag'])} ${geld(t)}${eur}`, `${eins(['Restbetrag', 'noch zu zahlen', 'Restzahlung', 'zu zahlen'])} ${geld(ende - t)}${eur}`); offen = true; }
  else if (mal(0.08)) { arten.push('Skonto'); zeilen.push(`Bei Zahlung innerhalb von 10 Tagen 2 % Skonto: ${geld(Math.round(ende * 0.98))}${eur}`); }
  const zahlt = eins(['', '', 'EC-Karte', 'VISA', 'girocard', 'Kartenzahlung', 'bar']);
  if (zahlt === 'bar' && !offen) { const m = ganz(1, 3000); zeilen.push(`Gegeben ${geld(ende + m)}`, `Rückgeld ${geld(m)}`); } else if (zahlt && zahlt !== 'bar' && !arten.includes('Anzahlung')) zeilen.push(`${zahlt} ${geld(ende)}${eur}`);
  if (arten.includes('Trinkgeld') && zahlt && zahlt !== 'bar') offen = false;   // mit Karte bezahlt: dort steht, was es zusammen war
  // Steuertabelle: manchmal rechnet sie vom Betrag vor dem Leergut
  if (mal(0.35)) { const b = mal(0.3) ? vorher : ende, n = Math.round(b / (1 + steuerSatz / 100)); arten.push('Steuertabelle'); zeilen.push(eins([`B ${steuerSatz}% Netto ${geld(n)} MwSt ${geld(b - n)} Brutto ${geld(b)}`, `A ${steuerSatz} % ${geld(n)} ${geld(b - n)} ${geld(b)}`, `enthaltene MwSt ${steuerSatz} % ${geld(b - n)}`, `Brutto ${steuerSatz} % ${geld(b)}`])); }
  if (abzuege.length && mal(0.15)) zeilen.push(eins([`Sie haben ${geld(abzuege.reduce((x, y) => x + y, 0))} gespart`, `Ersparnis gesamt ${geld(abzuege.reduce((x, y) => x + y, 0))}`]));
  if (mal(0.3)) for (let i = ganz(1, 2); i--;) zeilen.push(eins(FUSS));
  return { text: zeilen.join('\n'), summe: offen ? null : ende, normal: !stoer && mitEnde && !offen, fall: `rabatt ${stoer || 'klar'} · ${[...new Set(arten)].join(' + ') || 'schlicht'}`, gruppe: [...new Set(arten)].join(' + ') || 'schlicht' };
}
// Ein Zwischenstand heißt „Gesamt“, danach kommt noch ein Abzug oder Posten, und das Schlusswort kann alles sein, auch eines, das niemand kennt (29.12.2026)
const STAND = ['Gesamt', 'Summe', 'Gesamtpreis', 'Total', 'Gesamtbetrag', 'Summe Speisen', 'Summe Material', 'Summe EUR'], SCHLUSS = ['Zu bezahlen', 'Endpreis', 'Betrag', 'Fälliger Betrag', 'Zu begleichen', 'Zu zahlen', 'Zahlbetrag', 'Offen', 'Offener Betrag', 'Restbetrag', 'Noch zu zahlen'];
const SILBE = ['schluss', 'aus', 'end', 'ab', 'fer', 'kas', 'lie', 'mor', 'tal', 'wert', 'geld', 'zins', 'preis', 'stand', 'satz', 'ver', 'gleich'], unbekannt = () => { const w = eins(SILBE) + eins(SILBE) + (mal(0.3) ? eins(SILBE) : ''); return w[0].toUpperCase() + w.slice(1); };
const FUSS = ['Vielen Dank für Ihren Einkauf!', 'Geöffnet Mo-Sa 8.00 - 20.00 Uhr', 'Mo - Fr 8.00-18.30, Sa 9.00-13.00 Uhr', 'Sie sammeln 12 Bonuspunkte', 'Punktestand 1.250', 'Neuer Punktestand: 12.345', 'Ab 50,00 € liefern wir versandkostenfrei', 'Es bediente Sie Frau Muster', 'Steuer-Nr. 12/345/67890', 'Bon 4711 Kasse 2', 'Umtausch innerhalb von 14 Tagen', 'www.laden.example', 'Stammkapital 25.000,00 €', 'Terminal 54321678', 'Beleg 0815 vom 03.12.2026 14:26', 'Zählerstand 45.321', 'Tel. 04321 987654', 'Bei Zahlung innerhalb von 10 Tagen 2 % Skonto', '2 % Skonto bis 12.12.2026', '10 % auf Ihren nächsten Einkauf ab 30,00 EUR', 'Gutschein 5 EUR beim nächsten Einkauf'];
// Unter der Summe geht noch etwas ab oder kommt dazu, in Wörtern, die auch in Fußzeilen stehen; mit und ohne letzte Zeile (Prüfung vom 29.12.2026)
const AB_FUSS = ['Treuebonus', 'Mengenrabatt', 'Rabatt ab 50 EUR', 'Gutschrift Vormonat', 'Punkte eingelöst', 'Einkaufsgutschein', 'Bonus', 'Rabatt je Artikel', 'Gutschein gültig bis 31.12.', 'Nächstes Mal sparen', 'Stempelkarte voll', 'Mindestmengenrabatt', 'Gewinnspiel', 'Bonuspunkte eingelöst', 'Gutschein für nächsten Einkauf', 'Gutschein nächster Einkauf', '2 % Skonto', '2 % Skonto innerhalb 10 Tagen abgezogen', 'Rabatt vom letzten Einkauf'], ZU_FUSS = ['Mahngebühr', 'Nachtzuschlag ab 22 Uhr', 'Aufpreis pro Person', 'Pfand je Flasche', 'Versand', 'Trinkgeld', 'Servicegebühr 10 %', 'Bedienung 10 %', 'Mindermengenzuschlag', 'Lieferung', 'Expresszuschlag je Paket', 'Kaution', 'zzgl. 10 % Service', 'Verzugszinsen', 'Zuschlag So 10 - 18 Uhr'];
function fussbeleg() {
  const posten = Array.from({ length: ganz(1, 4) }, () => ganz(200, 9000)), eur = eins(['', ' €', ' EUR']); let lauf = posten.reduce((x, y) => x + y, 0);
  const zeilen = [eins(['Muster GmbH', 'Laden am Eck']), ...posten.map((x) => `${eins(WARE)} ${geld(x)}${eur}`)], w = eins(STAND); zeilen.push(...(mal(0.15) ? [w + ':', geld(lauf) + eur] : [`${w}${eins([' ', ': '])}${geld(lauf)}${eur}`]));
  const ab = mal(0.5), x = Math.max(1, Math.floor(lauf * ganz(1, 30) / 100)), wort = eins(ab ? AB_FUSS : ZU_FUSS); zeilen.push(`${wort} ${ab ? eins(['-' + geld(x), geld(x) + '-', geld(x)]) : geld(x)}${eur}`); lauf += ab ? -x : x;
  if (mal(0.3)) zeilen.push(eins(FUSS)); const schluss = eins(['', 'Bar', 'EC-Karte', 'Zahlbar ab sofort', 'Zu bezahlen', 'Wir buchen ab', 'VISA', 'neu']); if (schluss) zeilen.push(`${schluss === 'neu' ? unbekannt() : schluss} ${geld(lauf)}${eur}`); if (mal(0.3)) zeilen.push(eins(FUSS));
  return { text: zeilen.join('\n'), summe: lauf, fall: `fuss · ${wort} · ${schluss || 'ohne letzte Zeile'}` };
}
function schlussbeleg() {
  const posten = Array.from({ length: ganz(1, 4) }, () => ganz(50, 9000)), eur = eins(['', ' €', ' EUR']), stoer = mal(0.2) ? eins(Object.keys(STOERUNG)) : '', schreib = (x) => (stoer && mal(0.4) ? STOERUNG[stoer](x) : geld(x));
  let lauf = posten.reduce((x, y) => x + y, 0); const arten = [], zeilen = [eins(['Muster GmbH', 'Laden am Eck']), ...posten.map((x) => `${eins(WARE)} ${schreib(x)}${eur}`)], stand = eins(STAND), paar = (w, x) => zeilen.push(...(mal(0.12) ? [w + ':', schreib(x) + eur] : [`${w}${eins([' ', ': '])}${schreib(x)}${eur}`]));
  paar(stand, lauf);
  for (let i = ganz(1, 2); i--;) {
    if (mal(0.6)) { const x = Math.max(1, Math.floor(lauf * ganz(1, 40) / 100)); arten.push('Abzug'); zeilen.push(`${eins(ABZUGWORT)} ${eins([(b) => '-' + b, (b) => b + '-', (b) => b])(schreib(x))}${eur}`); lauf -= x; } else { const x = ganz(50, 6000); arten.push('Posten'); zeilen.push(`${eins([...WARE, 'Getränke', 'Versand', 'Service'])} ${schreib(x)}${eur}`); lauf += x; }
  }
  const fremd = mal(0.5); if (mal(0.93)) paar(fremd ? unbekannt() : eins(SCHLUSS), lauf); else arten.push('ohne Schluss');
  if (mal(0.2)) zeilen.push(`${eins(['EC-Karte', 'VISA'])} ${geld(lauf)}${eur}`); if (mal(0.4)) zeilen.push(eins(FUSS));
  return { text: zeilen.join('\n'), summe: lauf, fall: `schluss ${stoer || 'klar'} · ${fremd ? 'unbekanntes Wort' : 'bekanntes Wort'} · ${[...new Set(arten)].join(' + ')}` };
}
const EIN = ['Gutschrift', 'Zahlungseingang', 'Lohn'], AUS = ['Lastschrift', 'Überweisung', 'Dauerauftrag', 'Kartenzahlung'], NAMEN = ['Muster', 'Probe AG', 'Beispiel GmbH', 'Stadtwerke Nordheim', 'Kornfeld', 'Quandel'];
function auszug() {
  const anzahl = ganz(1, 6), start = ganz(0, 3000000) * (mal(0.2) ? -1 : 1), stil = eins([['', '-'], ['+', '-'], [' H', ' S'], [' Haben', ' Soll'], [' CR', ' DR'], ['+', '-', 'vorn'], ['', '-', 'vorn']]);
  const fall = eins(['sauber', 'englisch', 'punkt', 'zeichen', 'zeichenStand', 'kommaWeg', 'punktUndKomma', 'gemischt']), [trenn, komma] = fall === 'englisch' ? [',', '.'] : ['.', ','], stoer = fall === 'gemischt' ? ['punkt', 'zeichen', 'zeichenStand', 'kommaWeg'] : [fall];
  const w = (x, ort) => {   // ort: 'stand' oder 'umsatz'
    let s = geld(Math.abs(x), trenn, komma); if (['punkt', 'kommaWeg', 'punktUndKomma'].some((k) => stoer.includes(k)) && mal(0.4)) s = STOERUNG[eins(stoer.filter((k) => STOERUNG[k]))](Math.abs(x));
    const ohne = (stoer.includes('zeichen') && ort === 'umsatz' || stoer.includes('zeichenStand') && ort === 'stand') && mal(0.5), k = ohne ? '' : stil[x < 0 ? 1 : 0]; return stil[2] ? k + s : s + k;
  };
  let stand = start; const soll = [], zeilen = ['Kontoauszug Nr. 12/2026', `Alter Kontostand ${w(start, 'stand')}`];
  for (let i = 0; i < anzahl; i++) { const ein = mal(0.4), x = betrag(), v = ein ? x : -x, tag = String(ganz(1, 28)).padStart(2, '0'); stand += v; soll.push(v); zeilen.push(`${tag}.12.2026 ${tag}.12.2026 ${mal(0.8) ? eins(ein ? EIN : AUS) + ' ' : ''}${eins(NAMEN)} ${w(v, 'umsatz')}`); }
  zeilen.push(`Neuer Kontostand ${w(stand, 'stand')}`);
  return { text: zeilen.join('\n'), soll, start, ende: stand, fall: `auszug ${fall} ·${stil[1]}${stil[2] ? ' vorn' : ''}` };
}
for (let n = 0; n < ANZAHL; n++) {
  const f = NUR === 'fuss' ? fussbeleg() : NUR === 'schluss' ? schlussbeleg() : NUR === 'rabatt' ? rabattbeleg() : NUR === 'beleg' ? beleg() : NUR === 'auszug' ? auszug() : [auszug, beleg, rabattbeleg, schlussbeleg, fussbeleg][n % 5](); if (gesehen.has(f.text)) { zahl.doppelt++; continue; } gesehen.add(f.text);
  if (f.soll) {
    let r; zahl.auszug++; try { r = leseAuszugText(f.text); } catch (e) { rot('absturz', f.fall, f.text, e.message); continue; }
    const passt = r.umsaetze.length === f.soll.length;
    r.umsaetze.forEach((u, i) => { zahl.umsaetze++; if (u.unsicher) return; zahl.umsatzSicher++; const ist = u.richtung === 'ausgabe' ? -u.betragCent : u.betragCent; if (!passt || ist !== f.soll[i]) rot('umsatzFalsch', f.fall, f.text, `Zeile ${i + 1}: soll ${f.soll[i]}, sicher ${ist}`); });
    if (r.saldoStimmt && !r.saldoFrage && !r.saldoHergeleitet && (r.saldoStartCent !== f.start || r.saldoEndeCent !== f.ende) && r.umsaetze.some((u) => !u.unsicher)) rot('standFalsch', f.fall, f.text, `soll ${f.start}/${f.ende}, ist ${r.saldoStartCent}/${r.saldoEndeCent}`);
  } else {
    let r; zahl.beleg++; try { r = extractFromText(f.text); } catch (e) { rot('absturz', f.fall, f.text, e.message); continue; }
    if (f.sauber) { zahl.sauber++; if (r.betragHinweis) { zahl.sauberUnsicher++; if (process.env.UNNOETIG && zahl.sauberUnsicher <= ZEIGE) console.log(`· unnötig unsicher: ${r.betragHinweis}\n${f.text.replace(/^/gm, '    ')}`); } }
    if (f.normal) { const g = klar[f.gruppe] ||= [0, 0]; zahl.normal++; g[0]++; if (!r.betragHinweis) { zahl.normalSicher++; g[1]++; } else if (process.env.UNNOETIG === f.gruppe && (gezeigt.u = (gezeigt.u || 0) + 1) <= ZEIGE) console.log(`· unsicher: ${r.betragHinweis}\n${f.text.replace(/^/gm, '    ')}`); }
    if (r.betragBrutto == null && !r.betragHinweis) rot('belegStumm', f.fall, f.text, 'leer ohne Hinweis');
    if (r.betragBrutto != null && !r.betragHinweis) { zahl.belegSicher++; if (r.betragBrutto !== f.summe) rot('belegFalsch', f.fall, f.text, `soll ${f.summe == null ? 'offen (nie sicher)' : geld(f.summe)}, sicher ${geld(r.betragBrutto)}`); }
  }
}
const p = (x, y) => (100 * x / Math.max(1, y)).toFixed(1).replace('.', ',') + ' %';
console.log(`${gesehen.size} verschiedene Texte (${zahl.doppelt} doppelte übergangen)`);
console.log(`${zahl.beleg} Belege · sicher ${p(zahl.belegSicher, zahl.beleg)} · falsch und sicher ${zahl.belegFalsch} · leer ohne Hinweis ${zahl.belegStumm} · sauber, aber unsicher ${p(zahl.sauberUnsicher, zahl.sauber)}`);
console.log(`${zahl.auszug} Auszüge, ${zahl.umsaetze} Umsätze · sicher ${p(zahl.umsatzSicher, zahl.umsaetze)} · falsch und sicher ${zahl.umsatzFalsch} · falscher Kontostand ohne Frage ${zahl.standFalsch} · Absturz ${zahl.absturz}`);
if (zahl.normal) console.log(`Klar gedruckte Belege mit Rabatt, Zwischensumme, Steuertabelle und Ähnlichem: ${zahl.normal}, davon sicher gelesen ${p(zahl.normalSicher, zahl.normal)}`);
if (process.env.GRUPPEN) for (const [k, x] of Object.entries(klar).sort((x, y) => y[1][0] - x[1][0]).slice(0, 25)) console.log(`  ${p(x[1], x[0]).padStart(8)} von ${x[0]}  ${k}`);
for (const [k, x] of Object.entries(je).sort()) console.log(`  ${k}: ${JSON.stringify(x)}`);
const schlecht = zahl.belegFalsch || zahl.belegStumm || zahl.umsatzFalsch || zahl.standFalsch || zahl.absturz || zahl.sauberUnsicher * 20 > zahl.sauber; console.log(schlecht ? '✗ ROT' : '✓ grün'); process.exit(schlecht ? 1 : 0);
