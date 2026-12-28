// tests/smoke_frage_auswahl.mjs — „Frage an die Belege“ nach der neuen Rangfolge (25.12.2026): was geht hinaus? Gleich geblieben sein müssen Höchstzahl (5),
// Verdecktes je Beleg und die Vorschau vor dem Senden; geändert ist nur, WELCHE Belege zuerst kommen. Echter Browser, Mistral gestellt, erfundene Angaben.
// BLP_WURZEL=<Kopie von main> VERGLEICH=1 misst den alten Stand (gibt nur die Zahlen aus); VERDECKT unten stammt von main e88f736 (0.1.34).
import { probe } from './hilfe_browser.mjs';
const KLAR = ['Lehmann', 'Quarnbek', 'Tönning', 'DE89370400440532013000', 'Lindenweg', 'Petersen', 'Hansen', 'levke@'];
const VERDECKT = { 'Scan_0042.pdf': 3, 'Attest Sport.pdf': 3, 'Gehaltsabrechnung.pdf': 4, 'Befund A.pdf': 3, 'Befund B.pdf': 3, 'Befund C.pdf': 3, 'Befund D.pdf': 4, 'Lohnzettel Aushilfe.pdf': 3 };
const KOPF = `<script>window.__ms = 0; (function () { const B = [/krank(?!enkasse)|arbeitsunf|attest/i, /gehalt|lohn/i, /arzt|praxis|befund/i];
  const vec = (s) => { const v = new Array(384).fill(0); v[15] = 2.2; B.forEach((b, i) => { if (b.test(s)) v[i] = 1; }); let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; v[6 + h % 9] = .1; const n = Math.hypot(...v); return v.map((x) => x / n); };
  window.__blpEmbedderStub = { embedQuery: async (s) => { if (__ms) await new Promise((r) => setTimeout(r, __ms)); return vec(s); }, embedPassage: async (s) => vec(s) }; })();</script>`;
const SEITE = `
import { setupVault } from './src/core/vault.js';
import { saveAiConfig } from './src/ai/aiConfig.js';
import { hydrateSettings, updateSettings, navigate } from './src/state.js';
import { renderShell } from './src/ui/shell.js';
import { saveBeleg, setBelegText, listBelege } from './src/domain/documents.js';
import { saveKunde } from './src/domain/crm-store.js';
await setupVault('probe-passwort-123'); await saveAiConfig({ mistralKey: 'probe-mistral' }); await hydrateSettings();
await updateSettings({ nutzungsmodus: 'selbststaendig', einrichtungFertig: true, datenschutzModus: 'pseudonym', bedeutungssuche: 'an' });
await saveKunde({ name: 'Levke Quarnbek', email: 'levke@muster.example', iban: 'DE89370400440532013000' });
for (const [n, t] of [
  ['Scan_0042.pdf', 'Arbeitsunfähigkeitsbescheinigung, Erstbescheinigung\\nHerr Peter Lehmann, Lindenweg 4a, 20415 Tönning\\narbeitsunfähig seit 02.03.2026'],
  ['Gehaltsabrechnung.pdf', 'Gehaltsabrechnung März 2026\\nHerr Peter Lehmann, Lindenweg 4a, 20415 Tönning\\nIBAN DE89370400440532013000\\nFehlzeit laut Krankschreibung: 5 Tage'],
  ['Befund A.pdf', 'Befund der Praxis, Frau Levke Quarnbek\\nZuzahlung 10,00 EUR'], ['Befund B.pdf', 'Befund der Praxis, Frau Maren Petersen\\nZuzahlung 12,00 EUR'],
  ['Befund C.pdf', 'Befund der Praxis, Herr Oke Hansen\\nZuzahlung 14,00 EUR'], ['Befund D.pdf', 'Befund der Praxis, Frau Levke Quarnbek, levke@muster.example\\nZuzahlung 16,00 EUR'],
  ['Lohnzettel Aushilfe.pdf', 'Lohn für die Aushilfe, Herr Oke Hansen\\n120,00 EUR'], ['Attest Sport.pdf', 'Attest für den Sportverein, Frau Maren Petersen\\n25,00 EUR'],
]) { const b = await saveBeleg(new File([new TextEncoder().encode('%PDF-1.4 ' + n)], n, { type: 'application/pdf' })); await setBelegText(b.id, t); }
window.__p = { navigate, listBelege }; renderShell(document.getElementById('app'), {});`;

await probe('Frage an die Belege, Auswahl', KOPF, SEITE, async ({ page, ok, start }) => {
  const gesendet = []; await page.route('**/api.mistral.ai/**', (r) => { gesendet.push(r.request().postData() || ''); return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ choices: [{ message: { content: 'Siehe [1].' } }] }) }); });
  await start(); await page.evaluate(() => window.__p.navigate('documents')); await page.waitForSelector('[data-einordnen]'); await page.click('[data-einordnen]');
  await page.waitForFunction(() => window.__blpBedeutung.stand === 'bereit', null, { timeout: 20000 }); await page.waitForFunction(() => !document.querySelector('[data-frage-belege]').hidden);
  const fragen = async (q, warten = true) => {
    await page.fill('[data-belegsuche]', q); if (warten) await page.waitForFunction((q) => window.__blpSuche && window.__blpSuche.frage === q, q);
    const vor = gesendet.length; await page.click('[data-frage-belege]'); await page.waitForSelector('[data-frage-senden]', { timeout: 20000 });
    const vorschau = await page.$$eval('[data-frage-vorschau] details', (l) => l.map((d) => d.textContent)), stumm = gesendet.length === vor;
    await page.click('[data-frage-senden]'); await page.waitForSelector('[data-frage-text]', { timeout: 15000 });
    const x = await page.evaluate(async () => { const n = new Map((await window.__p.listBelege()).map((b) => [b.id, b.name])); return window.__blpFrage.belege.map((b) => [n.get(b.id), b.verdeckt]); });
    return { belege: x, vorschau, stumm, anfragen: gesendet.length - vor, text: gesendet[vor] || '' };
  };
  const alle = {}, laeufe = [];
  for (const q of ['Krankschreibung', 'Befund', 'EUR', 'ärztliches Attest']) { const e = await fragen(q); laeufe.push([q, e]); for (const [n, z] of e.belege) (alle[n] = alle[n] || new Set()).add(z); }
  if (process.env.VERGLEICH) { for (const [q, e] of laeufe) console.log(q + ': ' + e.belege.map((x) => x.join(' ')).join(' | ')); console.log(JSON.stringify(Object.fromEntries(Object.entries(alle).map(([n, z]) => [n, [...z]])))); return; }
  for (const [q, e] of laeufe) {
    ok(`„${q}“: höchstens 5 Belege, Vorschau zeigt genau sie, vorher nichts gesendet, dann genau eine Anfrage`, e.belege.length >= 1 && e.belege.length <= 5 && e.vorschau.length === e.belege.length && e.stumm && e.anfragen === 1, JSON.stringify(e.belege));
    ok(`„${q}“: kein Klarname, keine Anschrift, keine IBAN in Vorschau oder Anfrage`, !KLAR.some((k) => e.text.includes(k) || e.vorschau.join().includes(k)), KLAR.filter((k) => e.text.includes(k)).join());
  }
  ok('je Beleg ist gleich viel verdeckt wie in 0.1.34', Object.entries(alle).every(([n, z]) => z.size === 1 && [...z][0] === VERDECKT[n]), JSON.stringify(Object.fromEntries(Object.entries(alle).map(([n, z]) => [n, [...z]]))));
  ok('„Krankschreibung“: die Bescheinigung ist als Erste dabei', laeufe[0][1].belege[0][0] === 'Scan_0042.pdf', JSON.stringify(laeufe[0][1].belege));
  // Getippt und sofort gefragt, während die Bedeutung noch rechnet: nie die Belege der vorigen Suche
  await fragen('Lohnzettel'); await page.evaluate(() => { window.__ms = 1200; }); const e = await fragen('Sportverein', false);
  ok('sofort gefragt: die Belege gehören zur neuen Frage', e.belege[0][0] === 'Attest Sport.pdf' && /Frage: Sportverein/.test(e.text), JSON.stringify(e.belege));
});
