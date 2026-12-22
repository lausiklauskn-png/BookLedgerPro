// tests/smoke_ki_maske.mjs — was geht WIRKLICH an die Text-KI? Echter Browser, echter Tresor, Anfragen abgefangen (nichts verlässt den
// Rechner), nur erfundene Angaben. Alle Textwege: Kontierung, Begründung, Frage an die Belege, Überall suchen, Konto-Vorschlag des Richters,
// Steuer-Erklärung. Dazu: im Zweifel wird nichts gesendet.
import { probe } from './hilfe_browser.mjs';
const SEITE = `
import { setupVault } from './src/core/vault.js';
import { saveAiConfig } from './src/ai/aiConfig.js';
import { hydrateSettings, updateSettings, navigate } from './src/state.js';
import { renderShell } from './src/ui/shell.js';
import { saveBeleg, setBelegText } from './src/domain/documents.js';
import { saveKunde } from './src/domain/crm-store.js';
import { categorize, sendeVorbereitet, chat, erklaereSteuer } from './src/ai/mistral.js';
import { belegKontierung } from './src/ai/belegRichter.js';
import { SKR03_SEED } from './src/domain/accounts.js';
import { prueferMail } from './src/domain/belegPruefung.js';
import { kvSet } from './src/core/db.js';
await setupVault('probe-passwort-123'); await saveAiConfig({ mistralKey: 'probe' }); await hydrateSettings();
await updateSettings({ nutzungsmodus: 'selbststaendig', einrichtungFertig: true });
await saveKunde({ name: 'Mara Mustermann', email: 'mara@muster.example', adresse: 'Ärmelweg 14, 12345 Musterstadt', telefon: '0171 2345678' });
const b1 = await saveBeleg(new File([new TextEncoder().encode('%PDF-1.4 a')], 'Rechnung_Mara_Mustermann.pdf', { type: 'application/pdf' }));
await setBelegText(b1.id, 'Miete Oktober 890,00 EUR\\nMARA MUSTERMANN\\nGeburtsdatum: 03.04.1980');
const b2 = await saveBeleg(new File([new TextEncoder().encode('%PDF-1.4 b')], 'Brief_Lena_Kowalzik.pdf', { type: 'application/pdf' }));
await setBelegText(b2.id, 'Miete Stellplatz 20,00 EUR\\nMieter: Lena Kowalzik\\nBeispielgasse 7\\n54321 Neustadt');
const idx = Object.fromEntries(SKR03_SEED.map((k) => [k.nummer, k]));
window.__p = { navigate, updateSettings, idx, categorize, sendeVorbereitet, chat, erklaereSteuer, prueferMail, konten: SKR03_SEED,
  richter: (t, vendor) => { const v = async () => Array.from({ length: 384 }, (_, i) => (i ? 0 : 1)); return belegKontierung(t, { vendor }, SKR03_SEED, { embedQuery: v, embedPassage: v, apiKey: 'x', provider: 'mistral', queryLabel: vendor }); } };
renderShell(document.getElementById('app'), {});`;
const GEHEIM = ['Mustermann', 'MUSTERMANN', 'Kowalzik', 'mara@', 'rmelweg', '12345', 'Musterstadt', 'Beispielgasse', '54321', 'Neustadt', '2345678', '1980', '10001', '3704', '778812'];
const lesbar = (t) => GEHEIM.filter((w) => t.includes(w));

await probe('KI-Maske', '', SEITE, async ({ page, ok, start }) => {
  const raus = []; let antwort = '{"konto":"4980","richtung":"ausgabe"}', kaputt = false;
  await page.route(/api\.mistral\.ai/, (r) => { raus.push(r.request().postData() || ''); return kaputt ? r.abort() : r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ choices: [{ message: { content: typeof antwort === 'function' ? antwort() : antwort } }] }) }); });
  const nutzer = () => raus.map((x) => JSON.parse(x).messages.map((m) => m.content).join('\n')).join('\n---\n');
  await start();
  await page.evaluate(() => window.__p.prueferMail());

  console.log('\nA · Kontierung');
  const kat = await page.evaluate((t) => window.__p.categorize(t, window.__p.idx), 'Rechnung an MARA MUSTERMANN\nKundennummer: KD-778812\nIBAN de89 3704 0044 0532 0130 00\nBeispielgasse 7\n54321 Neustadt\nBüromaterial 11,90 EUR am 03.09.2026');
  ok('eine Anfrage, keine Angabe lesbar', raus.length === 1 && lesbar(nutzer()).length === 0, lesbar(nutzer()).join() + nutzer().slice(-400));
  ok('Betrag, Datum, Ware und der Kontenrahmen stehen drin', /Büromaterial 11,90 EUR am 03\.09\.2026/.test(nutzer()) && /4980 [^;]+\(aufwand\)/.test(nutzer()));
  ok('Ergebnis kommt an und nennt, dass gesendet wurde', kat.quelle === 'mistral' && kat.gesendet === true, JSON.stringify(kat));

  console.log('\nB · Begründung (echter Knopf in „Neue Buchung“)');
  raus.length = 0; antwort = () => 'Honorar für ' + (/\[\[[A-Z]+_\d+\]\]/.exec(nutzer().split('Beschreibung:')[1] || '') || ['nichts'])[0];
  await page.evaluate(() => window.__p.navigate('journal'));
  const text = page.getByPlaceholder(await page.evaluate(async () => (await import('./src/ui/i18n.js')).t('journal.desc'))).first();
  await text.waitFor({ timeout: 10000 }); await text.fill('Honorar Lena Kowalzik, Personenkonto 10001');
  await page.getByRole('button', { name: /Begründung.*KI|KI.*Begründung/ }).first().click();
  await page.waitForFunction(() => [...document.querySelectorAll('#content textarea')].some((x) => /^Honorar für/.test(x.value)), null, { timeout: 10000 }).catch(() => {});
  ok('Beschreibung und Personenkonto verdeckt', raus.length === 1 && /Beschreibung: Honorar \[\[/.test(nutzer()) && lesbar(nutzer()).length === 0, lesbar(nutzer()).join() + nutzer().slice(0, 900));
  ok('die Antwort zeigt den Namen wieder', await page.evaluate(() => [...document.querySelectorAll('#content textarea')].some((x) => x.value.includes('Lena Kowalzik'))), JSON.stringify([typeof antwort === 'function' && antwort(), await page.evaluate(() => [...document.querySelectorAll('#content textarea')].map((x) => x.value))]));

  for (const rest of ['Honorar für [[PERSON_77]] laut § 4 EStG', 'Honorar für [PERSON_1], betrieblich']) {
    raus.length = 0; antwort = rest;
    const b = await page.evaluate(async () => (await import('./src/ai/berater.js')).begruendeBuchung({ beschreibung: 'Bürobedarf', konto: '4930' }));
    ok(`Platzhalter bleibt übrig („${rest.slice(12, 26)}“): Begründung vom Gerät`, raus.length === 1 && b.quelle === 'on-device' && b.text.length > 10 && !/PERSON/.test(b.text), JSON.stringify(b));
  }

  console.log('\nC · Frage an die Belege');
  raus.length = 0; antwort = 'Mieter ist [[NAME_1]] [1].';
  await page.evaluate(() => window.__p.navigate('documents'));
  await page.waitForSelector('[data-frage-belege]:not([hidden])', { timeout: 10000 });
  await page.fill('[data-belegsuche]', 'miete'); await page.waitForFunction(() => window.__blpSuche && window.__blpSuche.frage === 'miete');
  await page.click('[data-frage-belege]'); await page.waitForSelector('[data-frage-senden]');
  const vorschau = await page.$eval('[data-frage-vorschau]', (e) => e.textContent);
  ok('Vorschau zeigt schon den verdeckten Stand samt Dateinamen', lesbar(vorschau).length === 0 && raus.length === 0, lesbar(vorschau).join());
  await page.click('[data-frage-senden]'); await page.waitForSelector('[data-frage-text]');
  ok('Frage, Dateinamen und Texte verdeckt', raus.length === 1 && lesbar(nutzer()).length === 0, lesbar(nutzer()).join() + nutzer().slice(-500));
  ok('Beträge bleiben lesbar', /890,00 EUR/.test(nutzer()) && /20,00 EUR/.test(nutzer()));
  const gesendet = JSON.parse(raus[0]).messages[1].content; const karten = await page.$$eval('[data-frage-vorschau] pre', (l) => l.map((x) => x.textContent));
  ok('gesendet wurde genau, was die Vorschau zeigte', karten.length === 2 && karten.every((x) => gesendet.includes(x)));
  raus.length = 0; await page.fill('[data-belegsuche]', 'Kowalzik'); await page.waitForFunction(() => window.__blpSuche && window.__blpSuche.frage === 'Kowalzik');
  await page.click('[data-frage-belege]'); await page.waitForSelector('[data-frage-senden]'); await page.click('[data-frage-senden]'); await page.waitForSelector('[data-frage-text]');
  ok('ein Name in der getippten Frage ist verdeckt', raus.length === 1 && lesbar(nutzer()).length === 0, nutzer().slice(-400));

  console.log('\nD · Überall suchen mit KI-Schalter');
  raus.length = 0; antwort = '{"verdicts":[{"id":1,"passt":true,"score":0.9,"begruendung":"passt"}]}';
  await page.evaluate(() => window.__p.navigate('sbkimsuche')); await page.waitForSelector('[data-ue-frage]');
  await page.fill('[data-ue-frage]', 'Mustermann'); await page.press('[data-ue-frage]', 'Enter');
  await page.waitForSelector('[data-ue-ki-schalter]', { timeout: 10000 });
  await page.evaluate(() => { const c = document.querySelector('[data-ue-ki-schalter]'); c.checked = true; c.dispatchEvent(new Event('change')); });
  await page.waitForFunction(() => document.querySelector('[data-ue-ki="passt"]'), null, { timeout: 10000 }).catch(() => {});
  ok('Suchwort, Kunde und Belegausschnitt verdeckt', raus.length === 1 && lesbar(nutzer()).length === 0, lesbar(nutzer()).join() + nutzer().slice(-500));
  ok('der Treffer steht mit echtem Namen in der Liste', await page.evaluate(() => /Mustermann/.test([...document.querySelectorAll('[data-ue-ki="passt"]')].map((x) => x.textContent).join())));

  console.log('\nE · Konto-Vorschlag des Richters');
  raus.length = 0; const r = await page.evaluate((t) => window.__p.richter(t, 'Kowalzik Handel'), 'Kowalzik Handel\nMara Mustermann\nBeispielgasse 7\n54321 Neustadt\nBüromaterial Druckerpapier 11,90 EUR');
  ok('die Anfrage trägt Ware, aber keine Angabe', raus.length === 1 && lesbar(nutzer()).length === 0 && /Büromaterial Druckerpapier/.test(nutzer()), r.mode + ' ' + (r.reason || '') + nutzer().slice(0, 900));

  console.log('\nF · Steuer-Erklärung: Summen bleiben, wie sie sind');
  raus.length = 0; antwort = 'ok'; await page.evaluate(() => window.__p.erklaereSteuer('USt-VA: Umsätze 19% (Kz81) 12.345,00 €; Zahllast (Kz83) 1.980,00 €.'));
  ok('Summen unverändert gesendet', raus.length === 1 && nutzer().includes('(Kz81) 12.345,00 €; Zahllast (Kz83) 1.980,00 €.'), nutzer().slice(-200));

  console.log('\nF2 · Fremdsprachiger Text: erst fragen');
  antwort = '{"konto":"4980","richtung":"ausgabe"}'; raus.length = 0;
  const EN = 'INVOICE\nBill to: Eleanor Whitcombe\n14 Maple Street\nLondon\nOffice supplies, total due 119.00 EUR';
  const starte = (t) => page.evaluate((x) => { window.__k = null; window.__p.categorize(x, window.__p.idx).then((r) => { window.__k = r; }); }, t), fertig = async () => { await page.waitForFunction(() => window.__k, null, { timeout: 10000 }); return page.evaluate(() => window.__k); };
  const halt = page.locator('[data-fremd-halt]');
  await starte(EN); await halt.waitFor({ timeout: 10000 });
  ok('das Fenster kommt, bevor etwas gesendet ist, und zeigt den verdeckten Text', raus.length === 0 && /Office supplies/.test(await page.locator('[data-fremd-text]').textContent()) && !/Whitcombe/.test(await page.locator('[data-fremd-text]').textContent()));
  await page.click('[data-fremd-nein]'); const nein = await fertig();
  ok('„Nicht senden“: nichts gesendet, das Gerät entscheidet', raus.length === 0 && nein.quelle === 'heuristik' && nein.gesendet === false, JSON.stringify(nein));
  await starte(EN); await halt.waitFor({ timeout: 10000 }); await page.keyboard.press('Escape'); const esc = await fertig();
  ok('Esc ist ein Nein', raus.length === 0 && esc.gesendet === false && await halt.count() === 0);
  await starte(EN); await halt.waitFor({ timeout: 10000 }); await page.click('[data-fremd-ja]'); const ja = await fertig();
  ok('„Trotzdem senden“: eine Anfrage, Bekanntes bleibt verdeckt', raus.length === 1 && ja.gesendet === true && !/Whitcombe/.test(nutzer()), nutzer().slice(-300));
  await starte(EN); await fertig();
  ok('derselbe Text wird nicht zweimal gefragt, ein anderer schon', raus.length === 2 && await halt.count() === 0);
  await starte('Квитанция\nПолучено от Арсений Вымышленский\nСумма 45,00 EUR'); await halt.waitFor({ timeout: 10000 }); await page.click('[data-fremd-nein]'); await fertig();
  ok('kyrillisch: gefragt, nichts gesendet', raus.length === 2);
  const direkt = page.evaluate((t) => window.__p.chat([{ role: 'user', content: t }]).then(() => 'gesendet', (e) => e.name + ': ' + e.message), 'Please pay the invoice of Oliver Fairbanks');
  await halt.waitFor({ timeout: 10000 }); await page.click('[data-fremd-nein]');
  ok('auch jeder andere Weg (chat) fragt; die Meldung nennt den Text nicht', /^KiSperre: Der Text ist überwiegend nicht deutsch/.test(await direkt) && !/Fairbanks/.test(await direkt) && raus.length === 2, await direkt);
  await starte('Rechnung Büromaterial 11,90 EUR'); await fertig();
  ok('deutscher Text geht ohne Rückfrage', raus.length === 3 && await halt.count() === 0);

  console.log('\nG · Im Zweifel nichts senden');
  raus.length = 0;
  ok('nicht Vorbereitetes nimmt die Sendestelle nicht an', await page.evaluate(() => window.__p.sendeVorbereitet({ nachrichten: [{ role: 'user', content: 'x' }], daten: [], map: [] }).then(() => false, () => true)) && raus.length === 0);
  // Stammdaten nicht lesbar: ein beschädigter Kundeneintrag
  await page.evaluate(async () => { const o = IDBObjectStore.prototype.getAll, i = IDBIndex.prototype.getAll; IDBObjectStore.prototype.getAll = function () { throw new Error('Probe: Speicher nicht lesbar'); }; IDBIndex.prototype.getAll = IDBObjectStore.prototype.getAll; window.__zurueck = () => { IDBObjectStore.prototype.getAll = o; IDBIndex.prototype.getAll = i; }; });
  const k2 = await page.evaluate(() => window.__p.categorize('Büromaterial 11,90 EUR', window.__p.idx));
  const wirft = await page.evaluate(() => window.__p.chat([{ role: 'user', content: 'Hallo' }]).then(() => '', (e) => e.name + ': ' + e.message));
  ok('Stammdaten nicht lesbar: nichts gesendet, das Gerät entscheidet selbst', raus.length === 0 && k2.quelle === 'heuristik' && k2.gesendet === false && /KiSperre/.test(wirft), JSON.stringify(k2) + wirft);
  await page.evaluate(() => window.__zurueck());
  // Ein unerwarteter Fehler beim Verdecken trägt den Text in seiner Meldung: nichts geht hinaus, und weder Meldung noch Konsole nennen ihn
  const konsole = []; const horcher = (m) => konsole.push(m.text()); page.on('console', horcher);
  const laut = await page.evaluate(async () => {
    const P = window.SbkimPseudonym, alt = P.pseudonymize; window.SbkimPseudonym = { ...P, pseudonymize: (t) => { throw new SyntaxError('Invalid regular expression: ' + t); } };
    try { return await window.__p.chat([{ role: 'user', content: 'Zahlung an Lena Kowalzik 20,00 EUR' }]).then(() => 'gesendet', (e) => [e.name, e.message, e.stack, String(e.cause || '')].join(' | ')); }
    finally { window.SbkimPseudonym = P; void alt; }
  });
  page.off('console', horcher);
  ok('unerwarteter Fehler beim Verdecken: nichts gesendet, fester Satz ohne den Text', raus.length === 0 && /^KiSperre \| Der Text ließ sich nicht sicher verdecken\./.test(laut) && !/Kowalzik|Zahlung/.test(laut + konsole.join()), laut.slice(0, 300) + konsole.join());
  ok('danach geht es wieder', (await page.evaluate(() => window.__p.categorize('Büromaterial 11,90 EUR', window.__p.idx))).gesendet === true && raus.length === 1);
});
