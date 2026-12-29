// tests/smoke_ki_wege.mjs — Wege, auf denen Text für eine KI entsteht, ohne dass BookLedgerPro selbst sendet (28.12.2026). Alle Namen sind erfunden.
//   A  Bauauftrag der Bedarfsanalyse (Datei für eine KI-Sitzung): verdeckte bisher nur Kundenfelder und „Weitere Namen“
//   B  Einstellungen → „Pseudonymisieren“ (Dokument zum Weitergeben): kannte nur Stammdaten und Muster
// Beide laufen jetzt durch dieselbe Maske wie jede Anfrage an die KI. Rückgabe 0 grün · 1 ROT · 2 nicht lauffähig.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, extname, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const WURZEL = resolve(process.env.BLP_WURZEL || join(dirname(fileURLToPath(import.meta.url)), '..'));
const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright-core'); } catch { try { pw = require('playwright'); } catch { console.log('nicht lauffähig: playwright(-core) fehlt'); process.exit(2); } }
const CHROMIUM = ['/opt/pw-browsers/chromium-1194/chrome-linux/chrome', process.env.CHROMIUM].find((p) => p && existsSync(p));
let gruen = 0, rot = 0;
const ok = (name, cond, info) => { if (cond) { gruen++; console.log('  ✓ ' + name); } else { rot++; console.log('  ✗ ROT: ' + name + (info ? '  — ' + info : '')); } };

const PROBE = `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<link rel="stylesheet" href="./assets/tokens.css"><link rel="stylesheet" href="./assets/app.css"></head>
<body><div id="app"></div><script type="module">
import { setupVault } from './src/core/vault.js';
import { hydrateSettings, getSettings, updateSettings, navigate, getRoute } from './src/state.js';
import { renderShell } from './src/ui/shell.js';
await setupVault('probe-passwort-123');
await hydrateSettings();
await (await import('./src/domain/crm-store.js')).saveKunde({ name: 'Swantje Achterkirch' });
await updateSettings({ nutzungsmodus: 'selbststaendig', einrichtungFertig: true, theme: 'light', themeFarbe: 'blau' });
window.__p = { getSettings, updateSettings, navigate, getRoute, shell: () => renderShell(document.getElementById('app'), {}) };
window.__p.shell();
window.__bereit = true;
</script></body></html>`;
const TYP = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
const server = createServer(async (req, res) => {
  const pfad = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (pfad === '/__probe.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(PROBE); }
  const datei = join(WURZEL, pfad);
  if (!datei.startsWith(WURZEL)) { res.writeHead(403); return res.end(); }
  try { const b = await readFile(datei); res.writeHead(200, { 'content-type': TYP[extname(datei)] || 'application/octet-stream' }); res.end(b); }
  catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
let browser;
try { browser = await pw.chromium.launch({ executablePath: CHROMIUM, args: ['--no-sandbox'] }); }
catch (e) { console.log('nicht lauffähig: Chromium startet nicht — ' + e.message); server.close(); process.exit(2); }
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const fehler = []; page.on('pageerror', (e) => fehler.push(e.message));
const warte = (fn, arg, ms = 15000) => page.waitForFunction(fn, arg, { timeout: ms }).catch(() => null);
const b64u = (o) => Buffer.from(JSON.stringify(o)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const NAMEN = /Quendelin|Zoraya|Achterkirch|Swantje|Osterloh|Henrik|Lindenweg|24103|Demirkök|Ayşe|Mooskamp/;
try {
  const basis = `http://127.0.0.1:${server.address().port}`;
  await page.goto(basis + '/__probe.html'); await page.waitForFunction(() => window.__bereit === true, null, { timeout: 30000 });
  // A · Bauauftrag
  await warte(() => document.querySelector('.nav-item[data-nav="needs"]')); await page.click('.nav-item[data-nav="needs"]');
  let f = null; for (let i = 0; i < 100 && !f; i++) { f = page.frames().find((x) => /\/apps\/needs\//.test(x.url())); await page.waitForTimeout(100); }
  await f.waitForFunction(() => window.WN && WN.bauauftrag && WN.fassungen, null, { timeout: 30000 });
  await warte(() => typeof window.BLP_APP_MASKE === 'function' && !window.BLP_APP_MASKE('Probe', []).fehler);
  if (await f.evaluate(() => !!document.querySelector('script[src*="maske-laden"]'))) await f.waitForFunction(() => typeof WN.maske === 'function', null, { timeout: 30000 });   // die Maske der App ist ein Modul und kommt nach den anderen Skripten
  const bauen = (fr) => fr.evaluate(() => {
    const v = WN.fassungen.neuerVorgang(1, {}, '2026-12-28'), a = v.fassungen[0], F = WN.KUNDENFELDER.map((x) => x.id);
    v.titel = 'Belege per Foto erfassen'; v.kunde[F[0]] = 'Werkstatt Mooskamp'; if (F.includes('ansprechpartner')) v.kunde.ansprechpartner = 'Frau Ayşe Demirkök';
    WN.bedarf.eintragNeu(v, a.protokoll, 6, 'Rechnungen schreiben und versenden, klärt Frau Zoraya Quendelin', { prio: 'muss' });
    WN.bedarf.eintragNeu(v, a.protokoll, 6, 'Zoraya Quendelin prüft 12 Belege am 03.12.2026 für 450,00 €', {});
    WN.bedarf.eintragNeu(v, a.protokoll, 4, 'Name – Klasse\nHenrik Osterloh – 3a', {});
    WN.bedarf.eintragNeu(v, a.protokoll, 18, 'Abholen in Lindenweg 5, 24103 Kiel, dort ist Swantje Achterkirch', { wer: 'Werkstatt Mooskamp' });
    const los = () => WN.bauauftrag.erzeuge(v, null, a, { stunden: true, euro: false, datum: '2026-12-28' }, window.SbkimPseudonym, { bausteine: WN.BAUSTEINE, faktoren: WN.FAKTOREN, markt: WN.MARKT });
    const r = los(); if (!r.ok) return { fehler: r.fund || r.grund };
    v.zuordnung = r.zuordnung; const zwei = los(), auf = WN.bauauftrag.aufdecken(r.md, v, window.SbkimPseudonym), ein = WN.bauauftrag.einlesen(r.md, window.SbkimPseudonym);
    const stand = ein.ok ? WN.bauauftrag.standAnwenden(ein.stand, a, v, window.SbkimPseudonym) : null;
    return { md: r.md, gleich: zwei.ok && zwei.md === r.md, fund: zwei.fund, auf: auf.text, unbekannt: auf.unbekannt, stand: stand && JSON.stringify(stand.fassung.protokoll), map: r.zuordnung };
  });
  const b = await bauen(f), md = b.md || '';
  ok('Bauauftrag: kein Name, keine Anschrift lesbar, auch nicht im Freitext und in einer Liste', md.length > 500 && !NAMEN.test(md), b.fehler || (NAMEN.exec(md) || [''])[0] + ' · ' + (md.match(/.*(?:Quendelin|Osterloh|Achterkirch|Lindenweg).*/) || [''])[0]);
  ok('… der Auftrag selbst bleibt lesbar: Aufgabe, Zahl und die Platzhalter der App unverändert', /Rechnungen schreiben und versenden/.test(md) && /12 Belege am ⟦DATUM-1⟧ für ⟦BETRAG-1⟧/.test(md) && md.includes('⟦KUNDE-1⟧') && !/‹/.test(md), md.slice(0, 1500));
  ok('… derselbe Mensch hat überall denselben Platzhalter, auch beim nächsten Mal', b.gleich && Object.values(b.map || {}).filter((x) => x === 'Zoraya Quendelin').length === 1, b.fund || JSON.stringify(b.map));
  ok('… auf dem Gerät kommt alles zurück, aus der Datei und aus der Antwort', !!b.auf && b.auf.includes('klärt Frau Zoraya Quendelin') && b.auf.includes('Lindenweg 5, 24103 Kiel') && b.auf.includes('12 Belege am 03.12.2026 für 450,00 €') && !b.unbekannt.length && /Swantje Achterkirch/.test(b.stand || ''), JSON.stringify(b.unbekannt));
  // Datenschutz „Aus“ gilt nicht für eine Datei zum Weitergeben, und der Kopf „verdeckt: ja“ stimmt (Prüfung von 0.1.39)
  const modus = async (m) => { await page.evaluate(async (x) => { await window.__p.updateSettings({ datenschutzModus: x }); await (await import('./src/ai/appMaske.js')).appMaskeLaden(); }, m); };
  await modus('aus'); const au = await bauen(f), am = au.md || '';
  ok('Bauauftrag bei Datenschutz „Aus“: genauso verdeckt, der Kopf stimmt', am === md && !NAMEN.test(am) && /verdeckt["*: ]+ja/i.test(am), au.fehler || (NAMEN.exec(am) || [am.slice(0, 600)])[0]);
  ok('… und der Angebotsplaner bekommt bei „Aus“ weiter die eigene Wahl', await page.evaluate(() => window.BLP_APP_MASKE('Frau Zoraya Quendelin', []).aus === true && window.BLP_APP_NAME('Schild Mooskamp', [], []) === 'Schild Mooskamp'));
  await modus('an');
  await page.evaluate(() => { window.__maske = window.BLP_APP_MASKE; delete window.BLP_APP_MASKE; });
  const ohne = await bauen(f); ok('ohne die Maske entsteht kein Bauauftrag', !ohne.md && /noch nicht bereit/.test(ohne.fehler || ''), JSON.stringify(ohne).slice(0, 200));
  await page.evaluate(() => { window.BLP_APP_MASKE = window.__maske; });
  const eigen = await browser.newPage(); await eigen.goto(basis + '/apps/needs/index.html'); await eigen.waitForFunction(() => window.WN && WN.bauauftrag);
  const ei = await bauen(eigen.mainFrame()); ok('im eigenen Fenster (ohne Stammdaten) entsteht keiner, mit Satz', !ei.md && /eigenen Fenster/.test(ei.fehler || ''), JSON.stringify(ei).slice(0, 200));
  // … und beim Tipp auf den echten Knopf steht da, warum und was zu tun ist
  await eigen.setViewportSize({ width: 360, height: 780 });
  await eigen.evaluate(() => { const k = [...document.querySelectorAll('button')].find((x) => /Neuer Vorgang|Vorgang anlegen/i.test(x.textContent)); k && k.click(); }); await eigen.waitForTimeout(400);
  await eigen.evaluate(() => { const k = [...document.querySelectorAll('nav button, button[data-reiter]')].find((x) => /Fassungen/i.test(x.textContent)); k && k.click(); }); await eigen.waitForTimeout(400);
  const saetze = []; for (const id of ['#md-speichern', '#md-kopieren', '#md-teilen']) { await eigen.click(id, { timeout: 5000 }).catch((e) => saetze.push('KEIN KNOPF ' + e.message.slice(0, 80))); await eigen.waitForTimeout(200); saetze.push(await eigen.evaluate(() => document.querySelector('[data-meldung]')?.innerText ?? '')); }
  ok('… jeder der drei Knöpfe sagt, warum und was zu tun ist', saetze.every((x) => /^Es ist kein Bauauftrag entstanden\. Im eigenen Fenster .*Bitte in BookLedgerPro unter Verkauf → Bedarfsanalyse öffnen\.$/.test(x)), JSON.stringify(saetze)); await eigen.close();
  // B · Pseudonymisieren
  await page.evaluate(() => window.__p.navigate('settings')); const feld = page.locator('.setting textarea.mono').first(); await feld.waitFor({ state: 'attached', timeout: 15000 });
  const auf = async () => { await page.evaluate(() => { for (let x = document.querySelector('.setting textarea.mono'); x; x = x.parentElement) if (x.tagName === 'DETAILS') x.open = true; }); await feld.waitFor({ timeout: 5000 }); };
  const kasten = page.locator('div.setting', { has: page.locator('textarea.mono') }).last(), text = 'Kontoinhaber: Zoraya Quendelin\nNachname, Vorname – Klasse\nOsterloh, Henrik – 3a\nAbholen wird Swantje Achterkirch, Lindenweg 5, 24103 Kiel.\nBetrag 450,00 € am 03.12.2026';
  const dokument = async (t) => {
    await page.waitForTimeout(300); await auf(); await feld.fill(t); await kasten.locator('button.btn-primary').click(); await page.waitForTimeout(1500);
    const dl = kasten.locator('.btn-row').nth(1).locator('button'); if (await dl.nth(0).isDisabled()) return { satz: await kasten.locator('.btn-row').first().innerText() };
    const holen = async (k) => { const [d] = await Promise.all([page.waitForEvent('download'), k.click()]); return readFile(await d.path(), 'utf8'); };
    return { doc: await holen(dl.nth(0)), key: await holen(dl.nth(1)), satz: await kasten.locator('.btn-row').first().innerText() };
  };
  const d = await dokument(text);
  ok('Pseudonymisieren: kein Name lesbar, auch hinter „Kontoinhaber“ und in der Liste; Betrag und Datum schon', !!d.doc && !NAMEN.test(d.doc) && /450,00 € am 03\.12\.2026/.test(d.doc), d.doc || d.satz);
  const zurueck = await page.evaluate(async ({ doc, key }) => { const A = await import('./src/ai/schluesselabgleich.js'); return A.gleicheAb(doc, A.parseSchluessel(key).schluessel).text; }, { doc: d.doc || '', key: d.key || '{}' });
  ok('… mit der Schlüssel-Datei kommt der Text zurück', zurueck === text, zurueck);
  await page.evaluate(() => window.__p.updateSettings({ datenschutzModus: 'aus' }));
  const aus = await dokument(text + '\nzweite Fassung'); ok('… auch wenn der Datenschutz vor der KI ausgeschaltet ist', !!aus.doc && !NAMEN.test(aus.doc), aus.doc || aus.satz);
  await page.evaluate(() => window.__p.updateSettings({ datenschutzModus: 'an' }));
  const en = await dokument('Hello, please send the invoice to our office. It should be addressed to Zoraya Quendelin and delivered with the order next week.');
  ok('… fremdsprachiger Text: der Hinweis steht dabei', /nicht deutsch/.test(en.satz || ''), en.satz);
  ok('keine Fehler in der Seite', fehler.length === 0, fehler.join(' | '));
} catch (e) { ok('Ablauf', false, e.stack); }
await browser.close(); server.close();
console.log(`\n— ${gruen} grün, ${rot} ROT —`); process.exit(rot ? 1 : 0);
