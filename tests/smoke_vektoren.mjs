// tests/smoke_vektoren.mjs — Bedeutungssuche nach der Bauregel (Sage docs/BAUREGEL_BEDEUTUNGSSUCHE.md § 7, § 8): Vektoren überleben den Neustart, nachgelesen
// wird nur der Unterschied, „bereit“ steht nie da, wenn etwas fehlt. Echter Browser, echter Tresor, erfundene Belege; Sprachmodell gestellt, zählt die Aufrufe.
import { probe } from './hilfe_browser.mjs';

const KOPF = `<script>
window.__emb = { fragen: 0, abschnitte: 0, haengt: 0, wirft: null };
(function () {
  const B = [/krank|arbeitsunf|attest/i, /gehalt|lohn/i, /miete|wohnung/i, /diesel|tank/i, /druck|toner/i, /aufzug|wartung/i];
  const vec = (s) => { const v = new Array(384).fill(0); v[383] = .6; B.forEach((b, i) => { if (b.test(s)) v[i] = 1; }); const n = Math.hypot(...v); return v.map((x) => x / n); };
  const rechne = async (art, s) => { __emb[art]++; if (__emb.haengt > 0) { __emb.haengt--; return new Promise(() => {}); } if (__emb.wirft && __emb.wirft.test(s)) throw new Error('gestellt'); return vec(s); };
  window.__blpEmbedderStub = { embedQuery: (s) => rechne('fragen', s), embedPassage: (s) => rechne('abschnitte', s) };
})();
</script>`;
const SEITE = `
import { setupVault, unlockVault, vaultExists } from './src/core/vault.js';
import { hydrateSettings, getSettings, updateSettings, navigate } from './src/state.js';
import { renderShell } from './src/ui/shell.js';
import { saveBeleg, setBelegText, setBelegVektoren, listBelege, getBelegVektoren } from './src/domain/documents.js';
import { fileAendern, fileGet, filePut, dumpAll } from './src/core/db.js';
import { importSnapshot, buildBackupFromSnapshot } from './src/core/backup.js';
import * as M from './src/sbkim/embed.js';
import * as S from './src/domain/belegsuche.js';
M.FRISTEN.text = 300; M.FRISTEN.suche = 1500;
if (await vaultExists()) await unlockVault('probe-passwort-123'); else await setupVault('probe-passwort-123');
await hydrateSettings();
await updateSettings({ nutzungsmodus: 'selbststaendig', einrichtungFertig: true });
const neu = async (name, text) => { const b = await saveBeleg(new File([new TextEncoder().encode('%PDF-1.4 ' + name)], name, { type: 'application/pdf' })); await setBelegText(b.id, text); return b.id; };
const finden = async (name) => (await listBelege()).find((b) => b.name === name);
window.__p = { neu, finden, getSettings, updateSettings, navigate, listBelege, setBelegText, setBelegVektoren, getBelegVektoren, fileAendern, fileGet, filePut, dumpAll, importSnapshot, M, S };
renderShell(document.getElementById('app'), {});`;
const BELEGE = [['Gehalt.pdf', 'Abrechnung der Bezüge, Gehalt für März.'], ['Schein.pdf', 'Arbeitsunfähig seit dem zweiten März, Gemeinschaftspraxis Beispiel.'], ['Büro.pdf', 'Miete für das Büro im Oktober.'],
  ['Quittung.pdf', 'Diesel, 48 Liter, Station Beispiel.'], ['Druckerei.pdf', 'Toner und Papier, Lieferung Beispiel.'], ['Aufzug.pdf', 'Wartung der Anlage, Plakette erneuert.']];

await probe('Vektoren behalten und nachlesen', KOPF, SEITE, async ({ page, ok, start }) => {
  const stand = () => page.evaluate(() => window.__blpBedeutung || {}), zeile = () => page.textContent('[data-bedeutung-zustand]'), zahl = () => page.evaluate(() => __emb.abschnitte);
  const oeffnen = async () => { await page.evaluate(() => window.__p.navigate('dashboard')); await page.evaluate(() => { delete window.__blpBedeutung; window.__p.navigate('documents'); }); await page.waitForSelector('[data-belegsuche]'); await page.waitForTimeout(500); };
  const warten = (s) => page.waitForFunction((s) => s.includes((window.__blpBedeutung || {}).stand), s, { timeout: 12000 }).then(() => true, () => false);
  const einordnen = async (s = ['bereit', 'fehler', 'wartet']) => { await page.evaluate(() => { delete window.__blpBedeutung; }); await page.click('[data-einordnen]'); return warten(s); };
  const suchen = async (q) => { await page.evaluate(() => { delete window.__blpSuche; }); await page.fill('[data-belegsuche]', ''); await page.fill('[data-belegsuche]', q); await page.waitForFunction((q) => window.__blpSuche && window.__blpSuche.frage === q, q, { timeout: 12000 }); return page.evaluate(() => window.__blpSuche.treffer); };
  const id = (name) => page.evaluate(async (n) => (await window.__p.finden(n)).id, name);
  await start();
  await page.evaluate(async (l) => { for (const [n, t] of l) await window.__p.neu(n, t); await window.__p.updateSettings({ bedeutungssuche: 'an', bedeutungEinordnen: 'selbst' }); }, BELEGE);

  console.log(' 1 · Neustart und Unterschied');
  await oeffnen(); await einordnen(['bereit']);
  ok('eingeordnet: „bereit“ nennt die Zahl', (await stand()).stand === 'bereit' && /6 Belege/.test(await zeile()), await zeile());
  await page.reload(); await page.waitForFunction(() => window.__p); await oeffnen();
  ok('Neustart: 0 Einbettungen, kein Modell, „bereit · 6“', (await zahl()) === 0 && (await stand()).stand === 'bereit' && /6 Belege/.test(await zeile()) && !(await page.$('[data-einordnen]')), `${await zahl()} · ${await zeile()}`);
  await page.evaluate(async () => window.__p.setBelegText((await window.__p.finden('Büro.pdf')).id, 'Miete für das Büro im November.')); await oeffnen();
  let vor = await zahl(); await einordnen(['bereit']); ok('ein geänderter Beleg: genau eine Einbettung', (await zahl()) - vor === 1, String((await zahl()) - vor));
  await page.evaluate(() => window.__p.neu('Neu.pdf', 'Neue Wohnung, Miete.')); await oeffnen();
  vor = await zahl(); await einordnen(['bereit']); ok('ein neuer Beleg: genau eine Einbettung', (await zahl()) - vor === 1 && /7 Belege/.test(await zeile()), await zeile());

  console.log(' 2 · Anderes Sprachmodell, Bestand ohne Kennung');
  const buero = await id('Büro.pdf');
  ok('jeder Beleg trägt die Kennung des Modells', await page.evaluate(async () => (await window.__p.listBelege()).every((b) => b.vektorModell === window.__p.S.MODELL_KENNUNG)));
  await page.evaluate(async (i) => window.__p.fileAendern(i, (r) => { delete r.vektorModell; }), buero); await oeffnen();
  ok('Bestand ohne Kennung gilt als das heutige Modell', (await stand()).stand === 'bereit', await zeile());
  await page.evaluate(async (i) => window.__p.fileAendern(i, (r) => { r.vektorModell = 'anderes|dim384'; }), buero); await oeffnen();
  ok('Vektoren eines anderen Modells: gesagt, mit Zahl', /Neues Sprachmodell/.test(await zeile()) && /noch 1/.test(await zeile()), await zeile());
  let tr = await suchen('Unterkunft Wohnung bezahlen'); ok('… und nie mit dem heutigen verglichen', tr.some((x) => x.art === 'bedeutung') && !tr.some((x) => x.id === buero), JSON.stringify(tr.length));
  vor = await zahl(); await einordnen(['bereit']); ok('… ein Tipp rechnet nur diesen neu', (await zahl()) - vor === 1 && (await stand()).stand === 'bereit');

  console.log(' 3 · Beschädigte Vektoren');
  for (const [was, vec] of [['falsche Länge', [1, 0]], ['keine Zahl', [NaN, ...new Array(383).fill(0)]]]) {
    await page.evaluate(async ([i, v]) => window.__p.setBelegVektoren(i, [{ text: 'x', vec: v }], window.__p.S.ZERLEGUNG), [buero, vec]); await page.reload(); await page.waitForFunction(() => window.__p); await oeffnen();   // frisch vom Speicher
    ok(`${was}: verworfen`, (await page.evaluate((i) => window.__p.getBelegVektoren(i), buero)).length === 0);
    tr = await suchen('Unterkunft Wohnung bezahlen'); ok(`${was}: nicht benutzt, und die Zeile bietet das Einordnen an`, !tr.some((x) => x.id === buero) && !!(await page.$('[data-einordnen]')) && (await stand()).stand !== 'bereit', await zeile());
    vor = await zahl(); await einordnen(['bereit']); ok(`${was}: ein Tipp rechnet ihn neu`, (await zahl()) - vor === 1 && (await page.evaluate((i) => window.__p.getBelegVektoren(i), buero)).length === 1);
  }

  console.log(' 4 · Scheitern steht da');
  await page.evaluate(async () => { for (const b of await window.__p.listBelege()) await window.__p.fileAendern(b.id, (r) => { delete r.vektorDaten; delete r.vektorAnzahl; }); __emb.wirft = /Diesel/; }); await oeffnen(); await einordnen();
  ok('einer scheitert: Zahl und „Erneut versuchen“, kein „bereit“', /1 von 7/.test(await zeile()) && (await stand()).stand === 'wartet' && /Erneut versuchen/.test(await page.textContent('[data-einordnen]')), await zeile());
  ok('der gescheiterte ist nicht gespeichert, die anderen schon', await page.evaluate(async () => (await window.__p.listBelege()).filter((b) => !(b.vektorAnzahl > 0)).map((b) => b.name).join()) === 'Quittung.pdf');
  await page.evaluate(() => { __emb.wirft = null; }); vor = await zahl(); await einordnen(['bereit']); ok('„Erneut versuchen“ rechnet genau ihn, dann „bereit“', (await zahl()) - vor === 1 && (await stand()).stand === 'bereit');
  await page.evaluate(async () => { for (const b of await window.__p.listBelege()) await window.__p.fileAendern(b.id, (r) => { delete r.vektorDaten; delete r.vektorAnzahl; }); __emb.wirft = /./; }); await oeffnen(); await einordnen();
  ok('alle scheitern: Fehler, nie „bereit“', (await stand()).stand === 'fehler' && /7 von 7/.test(await zeile()), await zeile());

  console.log(' 5 · Das Modell hängt');
  await page.evaluate(() => { __emb.wirft = null; __emb.haengt = 1; }); let ging = await einordnen(['bereit', 'fehler']);
  ok('hängt es einmal: frisch geladen, alle Belege eingeordnet', ging && (await stand()).stand === 'bereit', await zeile());
  await page.evaluate(() => { __emb.haengt = 1; }); tr = await suchen('Attest vom Arzt'); ok('hängt es bei der Suche einmal: die Suche wiederholt sich selbst', tr.some((x) => x.art === 'bedeutung'));
  await page.evaluate(() => { __emb.haengt = 99; }); const t0 = Date.now(); tr = await suchen('Miete Büro');
  ok('hängt es weiter: die Suche endet, die Wort-Treffer stehen da, ein Satz sagt es', Date.now() - t0 < 6000 && tr.some((x) => x.art === 'wort') && /antwortet nicht/.test(await zeile()) && /Erneut versuchen/.test(await page.textContent('[data-einordnen]')), await zeile());
  await page.evaluate(() => { __emb.haengt = 0; }); tr = await suchen('Attest vom Arzt'); ok('… geht es wieder, sagt die Zeile auch das', tr.some((x) => x.art === 'bedeutung') && (await stand()).stand === 'bereit', await zeile());
  await page.evaluate(async () => { __emb.haengt = 99; const b = await window.__p.finden('Büro.pdf'); await window.__p.fileAendern(b.id, (r) => { delete r.vektorDaten; delete r.vektorAnzahl; }); }); await oeffnen(); ging = await einordnen(['bereit', 'fehler']);
  ok('hängt es beim Einordnen weiter: Schluss mit Meldung, kein endloses Warten', ging && (await stand()).stand === 'fehler' && /antwortet nicht/.test(await zeile()), await zeile());
  await page.evaluate(() => { __emb.haengt = 0; }); await einordnen(['bereit']); ok('danach geht es ohne Neustart weiter', (await stand()).stand === 'bereit', await zeile());
  const uhr = await page.evaluate(async () => { const { mitWachfrist } = window.__p.M; let da = 'visible'; Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => da });
    da = 'hidden'; let aus = ''; const p = mitWachfrist(200, () => new Promise(() => {})).catch((e) => { aus = e.code; }); await new Promise((r) => setTimeout(r, 700)); const verborgen = aus; da = 'visible'; await p; delete document.visibilityState; return [verborgen, aus]; });
  ok('ist die Seite verborgen, ruht die Uhr', uhr[0] === '' && uhr[1] === 'zeitueberschreitung', uhr.join('|'));

  console.log(' 6 · Speicher voll, Sicherung');
  await page.evaluate(async () => { const b = await window.__p.finden('Büro.pdf'); await window.__p.fileAendern(b.id, (r) => { delete r.vektorDaten; delete r.vektorAnzahl; });
    window.__put = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (v, ...x) { if (v && v.vektorDaten) { const t = this.transaction; Object.defineProperty(t, 'error', { value: new DOMException('voll', 'QuotaExceededError') }); t.abort(); return null; } return window.__put.call(this, v, ...x); }; });
  await oeffnen(); await einordnen(['bereit', 'fehler', 'wartet']); ok('Speicher voll: es geht aus dem Arbeitsspeicher weiter und steht da', (await stand()).stand === 'bereit' && /Speicher des Geräts ist voll/.test(await zeile()), await zeile());
  tr = await suchen('Unterkunft Wohnung bezahlen'); ok('… und der Beleg wird gefunden', tr.some((x) => x.id === buero && x.art === 'bedeutung'));
  await page.evaluate(() => { IDBObjectStore.prototype.put = window.__put; });
  const sich = await page.evaluate(async () => { const d = await window.__p.dumpAll(); return { n: d.files.length, text: d.files.every((f) => f.textDaten && f.data), vek: JSON.stringify(d.files.map((f) => Object.keys(f))).includes('vektor') }; });
  ok('in der Sicherung liegen Belege und Text, aber keine Vektoren', sich.n === 7 && sich.text && !sich.vek, JSON.stringify(sich));
  const offen = await page.evaluate(async () => { const raw = JSON.stringify((await window.__p.fileGet((await window.__p.finden('Aufzug.pdf')).id)), (k, v) => (v instanceof Uint8Array || v instanceof ArrayBuffer ? '[Bytes]' : v)); return raw; });
  ok('am Beleg steht nichts Lesbares aus Text oder Vektor', !/Plakette|"vec"/.test(offen), offen.slice(0, 200));

  console.log(' 7 · 2800 Belege');
  const ms = await page.evaluate(async () => { const v = await window.__p.fileGet((await window.__p.finden('Aufzug.pdf')).id); for (let i = 0; i < 2800; i += 200) await Promise.all(Array.from({ length: 200 }, (_, j) => window.__p.filePut({ ...v, id: 'viel-' + (i + j) })));
    const t = performance.now(); const l = await window.__p.listBelege(); const o = l.filter(window.__p.S.brauchtVektoren).length; return [Math.round(performance.now() - t), l.length, o]; });
  ok(`Abgleich über ${ms[1]} Belege: ${ms[0]} ms (< 1000), nichts zu rechnen`, ms[0] < 1000 && ms[1] >= 2800 && ms[2] <= 1, JSON.stringify(ms));
});
