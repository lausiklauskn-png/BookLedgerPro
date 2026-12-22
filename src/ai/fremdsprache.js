// src/ai/fremdsprache.js — Ist ein Text überwiegend nicht deutsch? Reine Rechnung, kein Netz, kein DOM (22.12.2026).
//
// Die KI-Maske ist auf deutsche Texte ausgelegt: Anschriften, Geburtsdaten und Ausweisnummern in anderen Sprachen erkennt sie nicht sicher. Bis der
// gemeinsame Baustein dafür da ist, fragt kiTor.js bei solchen Texten vor dem Senden. Im Zweifel wird gefragt – eine Frage zu viel schadet nicht.
//
// Gezählt werden kleine, eindeutige Wörter (Funktionswörter und übliche Beschriftungen). Wörter, die auch auf deutschen Belegen stehen („Name“, „Total“,
// „Service“, „Online“, „Client“), fehlen in den Listen mit Absicht.
const DEUTSCH = 'und der die das den dem des ein eine einen einem einer für mit von vom zum zur bei auf aus nach nicht ist sind wird werden wurde haben hat sie ihr ihre ihren wir uns unser unsere als auch oder über unter bis am im rechnung rechnungsnummer rechnungsdatum quittung beleg betrag gesamtbetrag summe zwischensumme datum netto brutto mwst ust umsatzsteuer mehrwertsteuer kunde kundennummer lieferung lieferschein menge stück einzelpreis gesamtpreis miete strom gas wasser zahlung zahlbar überweisung überweisen konto kontonummer steuernummer straße telefon geburtsdatum geboren herr herrn frau firma vertrag gutschrift bezahlt erhalten danke vielen dank büromaterial versicherung beitrag gebühr'.split(' ');
const FREMD = {
  en: 'the of to and for with from your you our is are was this that please by on at bill invoice receipt received paid payment due amount date birth born phone address customer number passport street refund questions tenant dear find attached approved call account order quantity price tax shipping handling thank',
  fr: 'le la les du au aux et pour avec vous votre notre est sont nous facture reçu merci montant téléphone adresse né née naissance numéro client rue rembourser payé taxe prix quantité',
  es: 'el los las del y para con por su nuestro factura recibo importe fecha nacimiento teléfono dirección número calle cliente devolver gracias nacido nacida recibido precio cantidad',
  it: 'il lo gli della dei degli e per con suo nostro fattura ricevuta importo data nascita telefono indirizzo numero via cliente rimborsare grazie nato nata ricevuto prezzo quantità totale',
  pl: 'i w z na do od dla oraz proszę faktura pokwitowanie kwota data urodzenia telefon adres numer klienta nabywca sprzedawca razem otrzymano zwrócić ul zł',
  tr: 've için ile bir bu fatura makbuz tutar tarih tarihi doğum telefon adres müşteri alıcı satıcı toplam lütfen sokak cad mah ödendi',
  nl: 'het een van voor met en uw wij zijn niet factuur kwitantie bedrag datum geboren telefoon adres klant straat totaal betaling betaald graag',
};
const MENGE = (w) => new Set(w), D = MENGE(DEUTSCH), F = Object.values(FREMD).map((w) => MENGE(w.split(' ')));
/** Eindeutige Beschriftungen und Anreden: eine genügt, wenn höchstens ein deutsches Wort dabei ist (kurze Zeilen, Suchfragen; „rue des …“). */
const STARK = MENGE(('invoice receipt passport license licence ssn tenant dear mr mrs customer street avenue birth birthday refund landlord driver monsieur madame mademoiselle rue facture reçu naissance estimado estimada señor señora calle dni nif '
  + 'nacimiento pasaporte devolver rogamos gentile sig codice fiscale nascita fattura ricevuta rimborsare prega szanowny szanowna pesel dowód faktura urodzenia zwrócić kimlik fatura makbuz sokak cad mah sayın doğum factuur geachte geboortedatum').split(' '));
/** Buchstaben, die es im Deutschen nicht gibt. é, è, à und ç stehen auch in deutschen Texten (Café, Garçon) und zählen nicht. */
const EIGEN = /[łńśźżćęąğışőűřěůčšžțșăãõøåæíóúñ¿¡]/giu, LATEIN = /\p{Script=Latin}/u;

/** @returns {boolean} true = überwiegend nicht deutsch */
export function istFremdsprachig(text) {
  const t = String(text ?? '').replace(/\[\[[A-Z][A-Z0-9_]*_\d+\]\]/g, ' ').normalize('NFC');
  const buchstaben = t.match(/\p{L}/gu) || [];
  // Andere Schrift (kyrillisch, griechisch, arabisch …): ein kurzes Wort genügt, wenn es mehr als ein Zehntel ausmacht
  const andere = buchstaben.filter((b) => !LATEIN.test(b)).length;
  if (andere >= 2 && andere > buchstaben.length / 10) return true;
  const w = t.toLocaleLowerCase('de').match(/\p{L}+/gu) || [];
  const deutsch = w.filter((x) => D.has(x) || /(?:rechnung|gebühr|steuer|straße|versicherung|nummer|betrag|kosten)$/u.test(x)).length;
  const fremd = Math.max(...F.map((m) => w.filter((x) => m.has(x)).length));
  if (fremd >= 2 && fremd > deutsch) return true;
  if (deutsch < 2 && w.some((x) => STARK.has(x))) return true;
  return (t.match(EIGEN) || []).length >= 3 && deutsch < 2;
}
