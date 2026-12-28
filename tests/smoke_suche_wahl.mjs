// tests/smoke_suche_wahl.mjs — Belegsuche nach Wörtern UND Bedeutung, „Selbst einordnen“ oder „Automatisch einordnen“ (Klaus 2026-12-25).
// Echter Browser, echter Tresor, erfundene Belege. Sprachmodell gestellt (kleine Begriffstafel, zählt die Aufrufe); MODELL=<Ordner> rechnet mit dem echten
// Modell der App (dort modell/Xenova/multilingual-e5-small/… und tf/transformers.min.js + ort-wasm*.wasm) – nur Teil E.
// TEIL=ABCD fährt nur diese Teile (F, Modell nicht mehr da, läuft allein: TEIL=F), FOTOS=1 legt Bilder nach docs/design/suche-2026-12-25/. BLP_WURZEL = andere Kopie (Gegenprobe).
import { probe } from './hilfe_browser.mjs';
import { readFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join, basename, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const MODELL = process.env.MODELL || '', TEIL = process.env.TEIL || (MODELL ? 'E' : 'ABCD'), da = (t) => TEIL.includes(t);
const FOTO = join(dirname(fileURLToPath(import.meta.url)), '../docs/design/suche-2026-12-25');

const KOPF = `<script>
window.__emb = { fragen: 0, abschnitte: 0, ms: 0 };
(function () { if (${!!MODELL}) return;
  const B = [/krank(?!enkasse)|arbeitsunf|attest/i, /gehalt|lohn|brutto/i, /miete|wohnung/i, /diesel|tank/i, /druck|toner/i, /aufzug|wartung/i];
  const vec = (s) => { const v = new Array(384).fill(0); v[383] = 2.2; B.forEach((b, i) => { if (b.test(s)) v[i] = 1; }); let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; v[6 + h % 9] = .3; const n = Math.hypot(...v); return v.map((x) => x / n); };
  const warte = () => __emb.ms ? new Promise((r) => setTimeout(r, __emb.ms)) : null;
  window.__blpEmbedderStub = { embedQuery: async (s) => { __emb.fragen++; await warte(); return vec(s); }, embedPassage: async (s) => { __emb.abschnitte++; await warte(); return vec(s); } };
})();
</script>`;
const SEITE = `
import { setupVault } from './src/core/vault.js';
import { hydrateSettings, getSettings, updateSettings, navigate } from './src/state.js';
import { renderShell } from './src/ui/shell.js';
import { saveBeleg, setBelegText, listBelege } from './src/domain/documents.js';
import { setLang } from './src/ui/i18n.js';
await setupVault('probe-passwort-123'); await hydrateSettings();
await updateSettings({ nutzungsmodus: 'selbststaendig', einrichtungFertig: true });
const neu = async (name, text) => { const b = await saveBeleg(new File([new TextEncoder().encode('%PDF-1.4 ' + name)], name, { type: 'application/pdf' })); await setBelegText(b.id, text); return b.id; };
window.__p = { neu, getSettings, updateSettings, navigate, listBelege, setLang, async grund() {
  for (const [n, t] of [
    ['Gehaltsabrechnung März 2026.pdf', 'Muster GmbH, Abrechnung der Bruttobezüge für März 2026. Grundgehalt 3.100,00 EUR, Steuerklasse 1. Fehlzeit laut Krankschreibung: 5 Tage, Entgeltfortzahlung 100 Prozent.'],
    ['Scan_0042.pdf', 'Arbeitsunfähigkeitsbescheinigung, Erstbescheinigung, Ausfertigung für Versicherte. Arbeitsunfähig seit 02.03.2026, voraussichtlich bis einschließlich 06.03.2026. Festgestellt am 02.03.2026, Gemeinschaftspraxis Beispiel.'],
    ['Büromiete Oktober.pdf', 'Rechnung Nr. 17 vom 03.09.2026. Miete für das Büro im Oktober 2026, 890,00 EUR.'],
    ['Tankquittung.pdf', 'Tankstelle Beispiel, Diesel 48,2 l, 72,30 EUR, 12.10.2026.'],
    ['Druckerei Beispiel.pdf', 'Rechnung über 500 Visitenkarten, beidseitig bedruckt, 64,90 EUR.'],
    ['Wartung Aufzug.pdf', 'Wartung der Aufzugsanlage, Prüfplakette erneuert, 212,00 EUR.'] ]) await neu(n, t);
} , shell: () => renderShell(document.getElementById('app'), {}) };
window.__p.shell();`;

await probe('Belegsuche mit Wahl', KOPF, SEITE, async ({ page, ok, start }) => {
  const namen = () => page.$$eval('[data-suche-treffer] li button', (l) => l.map((e) => e.textContent));
  const suchen = async (q) => { await page.fill('[data-belegsuche]', q); await page.waitForFunction((q) => window.__blpSuche && window.__blpSuche.frage === q, q, { timeout: 40000 }); return namen(); };
  const zustand = () => page.textContent('[data-bedeutung-zustand]'), an = async (art) => { await page.evaluate((a) => window.__p.updateSettings({ bedeutungssuche: 'an', bedeutungEinordnen: a }), art); };
  const oeffnen = async () => { await page.evaluate(() => window.__p.navigate('dashboard')); await page.evaluate(() => window.__p.navigate('documents')); await page.waitForSelector('[data-belegsuche]'); };
  const offen = () => page.evaluate(async () => (await window.__p.listBelege()).filter((b) => !(b.vektorAnzahl > 0)).length);
  const foto = async (n) => { if (!process.env.FOTOS) return; await mkdir(FOTO, { recursive: true }); for (const [w, h] of [[360, 740], [1280, 800]]) { await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(400); await page.evaluate(() => document.querySelector('[data-belegsuche-karte]').scrollIntoView({ block: 'start' })); await page.evaluate(() => window.scrollBy(0, -110)); await page.screenshot({ path: join(FOTO, `${n}-${w}.png`) }); } await page.setViewportSize({ width: 1300, height: 800 }); };
  const AU = 'Scan_0042.pdf', GEHALT = 'Gehaltsabrechnung März 2026.pdf';
  if (da('E')) {   // echtes Modell: vor dem ersten Laden der Seite umleiten
    const server = createServer(async (q, r) => { r.setHeader('Access-Control-Allow-Origin', '*'); try { const d = join(MODELL, decodeURIComponent(new URL(q.url, 'http://x').pathname)), b = await readFile(d); r.setHeader('Content-Type', /\.js$/.test(d) ? 'text/javascript' : /\.wasm$/.test(d) ? 'application/wasm' : /\.json$/.test(d) ? 'application/json' : 'application/octet-stream'); r.end(b); } catch { r.statusCode = 404; r.end(); } });
    await new Promise((r) => server.listen(0, '127.0.0.1', r)); server.unref(); const basis = 'http://127.0.0.1:' + server.address().port;
    await page.route(/https:\/\/(cdn\.jsdelivr\.net|huggingface\.co)\//, (r) => { const u = new URL(r.request().url()); return r.fulfill({ status: 302, headers: { 'access-control-allow-origin': '*', location: basis + (u.hostname === 'cdn.jsdelivr.net' ? '/tf/' + (u.pathname.includes('/dist/') ? basename(u.pathname) : 'transformers.min.js') : '/modell' + u.pathname.replace('/resolve/main', '')) } }); });
  }
  const netz = [];
  if (da('F')) {   // Speicher des Browsers geräumt: kein Modell da
    await page.addInitScript(() => Object.defineProperty(window, '__blpEmbedderStub', { value: undefined, writable: false }));
    await page.route(/https:\/\//, (r) => { netz.push(r.request().url()); return r.abort(); });
  }
  await start(); await page.evaluate(() => window.__p.grund()); await oeffnen();

  if (da('A')) {
    console.log(' A · Bedeutung aus: Alltagswörter, Rangfolge, Angebot');
    for (const q of ['ich suche meine Krankschreibungen', 'Krankschreibung', 'gelber Schein', 'krankgeschrieben']) { const l = await suchen(q); ok(`„${q}“: die Arbeitsunfähigkeitsbescheinigung steht oben, die Gehaltsabrechnung höchstens dahinter`, l[0] === AU && l.length <= 2, l.join(' | ')); }
    ok('solange aus: unter den Treffern das Angebot, genau eines, und nichts wurde geladen', (await page.$$('[data-bedeutung-angebot]')).length === 1 && (await page.evaluate(() => __emb.fragen + __emb.abschnitte)) === 0);
    await suchen('72,30'); ok('bei einer reinen Nummer kein Angebot', (await page.$$('[data-bedeutung-angebot]')).length === 0);
    await suchen('Zebrastreifen'); ok('nichts gefunden: gesagt, mit Angebot', !!(await page.$('[data-suche-leer]')) && (await page.$$('[data-bedeutung-angebot]')).length === 1);
    await suchen('ich suche meine Krankschreibungen'); await foto('angebot');
    const frage = page.waitForEvent('dialog'); const tipp = page.click('[data-bedeutung-angebot]'); const d = await frage; ok('das Angebot fragt vor dem Laden (118 MB)', /118 MB/.test(d.message())); await d.dismiss(); await tipp;
    ok('Nein → bleibt aus, nichts geladen', (await page.evaluate(() => window.__p.getSettings().bedeutungssuche)) === 'aus' && (await page.evaluate(() => __emb.abschnitte)) === 0);
  }
  if (da('B')) {
    console.log(' B · Selbst einordnen (ab Werk)');
    ok('ab Werk „selbst“', (await page.evaluate(() => window.__p.getSettings().bedeutungEinordnen)) === 'selbst');
    await an('selbst'); await oeffnen(); await page.waitForTimeout(600);
    ok('beim Öffnen startet nichts, die Zeile zählt, der Knopf steht da', (await page.evaluate(() => __emb.abschnitte)) === 0 && /6 Beleg/.test(await zustand()) && !!(await page.$('[data-einordnen]')), await zustand());
    ok('die Wahl zeigt „Selbst einordnen“ als gewählt', (await page.$eval('[data-einordnen-art="selbst"]', (e) => e.getAttribute('aria-checked'))) === 'true' && (await page.$eval('[data-einordnen-art="auto"]', (e) => e.getAttribute('aria-checked'))) === 'false');
    await page.click('[data-einordnen]'); await page.waitForFunction(() => window.__blpBedeutung.stand === 'bereit', null, { timeout: 15000 });
    ok('ein Tipp ordnet alle ein', (await offen()) === 0 && !(await page.$('[data-einordnen]')));
    await page.evaluate(() => window.__p.neu('Neu.pdf', 'Toner für den Drucker, 39,90 EUR.')); await oeffnen(); await page.waitForTimeout(700);
    ok('ein neuer Beleg wartet wieder auf den Tipp', (await offen()) === 1 && /1 Beleg/.test(await zustand()) && !!(await page.$('[data-einordnen]')), await zustand());
    await foto('selbst');
    // Allein über die Bedeutung (ohne Wortliste): das gesuchte Wort steht nirgends, Alltagswort ist es keines
    let l = await suchen('ärztliches Attest'); ok('„ärztliches Attest“ (kein Alltagswort der Liste): die Bescheinigung steht oben, nach Bedeutung', l[0] === AU && (await page.$eval('[data-suche-treffer] li', (e) => e.dataset.art)) === 'bedeutung', l.join(' | '));
    l = await suchen('Krankschreibung'); ok('mit Bedeutung: Bescheinigung oben, kein Beleg doppelt', l[0] === AU && new Set(l).size === l.length, l.join(' | '));
  }
  if (da('C')) {
    console.log(' C · Automatisch einordnen');
    await an('selbst'); await oeffnen(); await page.click('[data-einordnen-art="auto"]');
    ok('Tipp auf „Automatisch einordnen“ wird gemerkt', await page.waitForFunction(() => window.__p.getSettings().bedeutungEinordnen === 'auto', null, { timeout: 5000 }).then(() => true, () => false));
    await page.waitForSelector('[data-einordnen-art="auto"][aria-checked="true"]');   // ab hier steht die neue Ansicht
    let knopf = 0, balken = 0, alle = false; for (let i = 0; i < 100 && !alle; i++) { knopf += (await page.$$('[data-einordnen]')).length; balken += (await page.$$('[data-bedeutung-balken], [data-bedeutung-zustand] .drehkreis-klein')).length; alle = !(await offen()); await page.waitForTimeout(100); }
    ok('die vorhandenen Belege kommen still dazu, ohne „Einordnen“ und ohne Balken', alle && !knopf && !balken, JSON.stringify([alle, knopf, balken]));
    await page.evaluate(() => window.__p.neu('Neu auto.pdf', 'Toner für den Drucker, 39,90 EUR.')); await oeffnen();
    let weg = false; for (let i = 0; i < 80 && !weg; i++) { weg = !(await offen()); await page.waitForTimeout(100); }
    ok('ein neuer Beleg kommt von selbst dazu', weg, await zustand());
    // Beim Tippen ruht es
    await page.evaluate(async () => { for (let i = 0; i < 40; i++) await window.__p.neu('Post ' + i + '.pdf', 'Brief ' + i + ' über Wartung am Aufzug.'); });
    await oeffnen(); await page.press('body', 'Shift'); await page.waitForTimeout(150);   // erst ab der ersten Taste zählen
    const vor = await page.evaluate(() => __emb.abschnitte), rest = await offen(); for (let i = 0; i < 12; i++) { await page.press('body', 'Shift'); await page.waitForTimeout(100); }
    const beim = await page.evaluate(() => __emb.abschnitte); ok('solange jemand tippt, ruht es', beim === vor && rest > 0, `${vor} → ${beim}, offen ${rest}`);
    weg = false; for (let i = 0; i < 80 && !weg; i++) { weg = !(await offen()); await page.waitForTimeout(100); } ok('danach geht es weiter', weg);
    // Ändert jemand den Beleg, während er still eingeordnet wird, geht nichts verloren
    const verl = await page.evaluate(async () => { const { fileAendern, fileGet } = await import('./src/core/db.js'), { setBelegVektoren } = await import('./src/domain/documents.js'); const id = (await window.__p.listBelege())[0].id;
      const p = setBelegVektoren(id, [{ text: 'x', vec: [1, 0] }], 'z1'); await fileAendern(id, (r) => { r.notizProbe = 'da'; }); await p; const r = await fileGet(id); return [r.notizProbe, r.vektorAnzahl]; });
    ok('eine Änderung am Beleg während des Einordnens bleibt', verl.join() === 'da,1', verl.join());
    await foto('automatisch');
    await page.click('[data-einordnen-art="selbst"]'); await page.waitForTimeout(300); await page.evaluate(() => window.__p.neu('Spät.pdf', 'Noch ein Brief.')); await oeffnen(); await page.waitForTimeout(700);
    ok('zurück auf „Selbst“: der nächste neue Beleg wartet', (await offen()) === 1);
  }
  if (da('D')) {
    console.log(' D · 500 Belege, Bedienbarkeit, nichts springt unter dem Finger');
    await page.evaluate(async () => { const t = 'Rundschreiben an alle Bewohner im Musterweg. Der Aufzug wird gewartet, bitte die Treppe benutzen. '.repeat(80); for (let i = 0; i < 500; i++) await window.__p.neu('Schreiben ' + i + '.pdf', 'Schreiben Nummer ' + i + '. ' + t); });
    await an('selbst'); await oeffnen(); await page.click('[data-einordnen]'); await page.waitForFunction(() => window.__blpBedeutung.stand === 'bereit', null, { timeout: 90000 });
    await page.evaluate(() => { window.__lang = []; window.__po = new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lang.push(Math.round(e.duration)); }); window.__po.observe({ type: 'longtask' }); });
    // Rechner auf ein Viertel gedrosselt, wie ein älteres Tablet
    const cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const t0 = Date.now(); const l = await suchen('ich suche meine Krankschreibungen'); const erst = Date.now() - t0;
    await suchen('Krankschreibung'); const t1 = Date.now(); await suchen('Aufzug Musterweg'); const warm = Date.now() - t1; await page.waitForTimeout(200); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    const lang = Math.max(0, ...(await page.evaluate(() => window.__lang)));
    ok(`506 Belege, Rechner auf ein Viertel gedrosselt: Bescheinigung oben; längster Block ${lang} ms (< 200), erste Suche ${erst} ms, weitere ${warm} ms`, l[0] === AU && lang < 200, l.slice(0, 3).join(' | '));
    const z1 = (await namen()).length; await page.click('[data-suche-weitere]'); ok('viele Treffer: erst 40 Zeilen, ein Tipp zeigt die nächsten', z1 === 40 && (await namen()).length === 80, String(z1));
    // Finger auf der Liste: Reihe bleibt, bis er weg ist
    await suchen('72,30');   // reine Nummer: keine Bedeutung, ruhiger Ausgangsstand
    await page.evaluate(() => { __emb.ms = 1500; delete window.__blpSuche; }); await page.fill('[data-belegsuche]', 'Prozent'); await page.waitForSelector('[data-suche-sucht]', { timeout: 8000 });
    const vorher = await namen(); await page.hover('[data-suche-treffer] li .suche-stelle'); await page.mouse.down(); const ab = await page.evaluate(() => __emb.fragen); await page.waitForTimeout(2600);
    const unten = await namen(), noch = await page.evaluate(() => !window.__blpSuche); await page.mouse.up(); await page.waitForFunction(() => window.__blpSuche, null, { timeout: 5000 });
    ok('erst stehen die Wort-Treffer da; mit dem Finger auf der Liste ändert sich nichts, danach kommt die Bedeutung dazu', vorher.length > 0 && ab > 0 && vorher.join() === unten.join() && noch && (await namen()).length > vorher.length, JSON.stringify([vorher, unten, noch, (await namen()).slice(0, 4)]));
  }
  if (da('F')) {
    console.log(' F · eingeschaltet, aber das Modell ist nicht mehr auf dem Gerät');
    await an('auto'); await oeffnen(); await page.waitForTimeout(900); const l = await suchen('Krankschreibung');
    ok('weder Öffnen noch Suchen holt etwas aus dem Netz', netz.length === 0, netz.join(' | '));
    ok('die Wort-Treffer stehen trotzdem da, die Zeile sagt es und bietet das Laden an', l[0] === AU && /nicht mehr auf dem Gerät/.test(await zustand()) && /118 MB/.test(await page.textContent('[data-einordnen]')), await zustand());
    await an('selbst'); await oeffnen(); await page.click('[data-einordnen]'); await page.waitForTimeout(700);
    ok('„Einordnen“ ohne Modell lädt nicht, sondern bietet erst „Modell laden (118 MB)“ an', netz.length === 0 && /118 MB/.test(await page.textContent('[data-einordnen]')), netz.length + ' · ' + await zustand());
    await page.click('[data-einordnen]'); await page.waitForTimeout(500); ok('erst der Tipp lädt', netz.length > 0);
  }
  if (da('E')) {
    console.log(' E · echtes Modell der App');
    page.on('dialog', (d) => d.accept()); await page.click('[data-bedeutung-schalter]');
    await page.waitForFunction(() => window.__blpBedeutung && ['bereit', 'fehler'].includes(window.__blpBedeutung.stand), null, { timeout: 60000 }); ok('Modell geladen, Belege eingeordnet', (await offen()) === 0, await zustand());
    for (const q of ['ich suche meine Krankschreibungen', 'Krankschreibung', 'ärztliches Attest', 'wo ist der Mietbeleg fürs Büro', 'Tanken']) { const l = await suchen(q); console.log('   „' + q + '“ → ' + l.slice(0, 4).join(' | ')); if (/Krankschreib/.test(q)) ok('Bescheinigung oben: ' + q, l[0] === AU, l.join(' | ')); }
    console.log('   längste Blöcke: ', await page.evaluate(async () => { const a = []; const o = new PerformanceObserver((l) => l.getEntries().forEach((e) => a.push(Math.round(e.duration)))); o.observe({ type: 'longtask' }); for (let i = 0; i < 4; i++) await window.__p.neu('Lang ' + i + '.pdf', 'Ein Satz über die Wartung der Anlage im Musterweg und die Kosten. '.repeat(12)); await window.__p.updateSettings({ bedeutungEinordnen: 'auto' }); window.__p.navigate('dashboard'); window.__p.navigate('documents'); for (let i = 0; i < 100; i++) { await new Promise((r) => setTimeout(r, 200)); if ((await window.__p.listBelege()).every((b) => b.vektorAnzahl > 0)) break; } return a.sort((x, y) => y - x).slice(0, 5).join(', ') + ' ms'; }));
  }
});
