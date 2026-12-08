// tests/smoke_sicherungsort.mjs — Datensicherung auf der Übersicht (Klaus' Gerätetest 08.12.: „Kann man hier den Ordner der Datensicherung ändern?“).
// Echter Browser, echter Tresor, Brücke BLPNative.tresor gestellt (Speicher Gerät + SD-Karte mit Tresor). Rückgabe: 0 grün · 1 ROT · 2 nicht lauffähig.
// Gegenprobe: BH_WURZEL=<Kopie> node tests/smoke_sicherungsort.mjs

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, extname, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const WURZEL = resolve(process.env.BH_WURZEL || join(dirname(fileURLToPath(import.meta.url)), '..'));
const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright-core'); } catch { try { pw = require('playwright'); } catch { console.log('nicht lauffähig: playwright(-core) fehlt'); process.exit(2); } }
const CHROMIUM = ['/opt/pw-browsers/chromium-1194/chrome-linux/chrome', process.env.CHROMIUM].find((p) => p && existsSync(p));

let gruen = 0, rot = 0;
const ok = (name, cond, info) => { if (cond) { gruen++; console.log('  ✓ ' + name); } else { rot++; console.log('  ✗ ROT: ' + name + (info ? '  — ' + info : '')); } };


const PROBE = `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="./assets/tokens.css"><link rel="stylesheet" href="./assets/app.css"></head>
<body><div id="app"><main id="content"></main></div>
<script type="module">
// Brücke wie native/blp-native.js: Speicher Gerät (primary) und SD-Karte 3039-3234 (dort liegt der Tresor).
const z = { baum: 'SD', pfad: 'Speicher 3039-3234/BLP Arbeitsordner/BookLedgerPro Backup' };
window.__log = [];
const zustand = () => z.baum ? { gewaehlt: true, erreichbar: true, pfad: z.pfad, gleicherDatentraeger: z.baum === 'SD' } : { gewaehlt: false };
window.BLPNative = { tresor: {
  speicher: async () => [{ id: 'primary', name: 'Gerät', extern: false, tresor: false }, { id: '3039-3234', name: 'SD-Karte', extern: true, tresor: true }],
  sicherungsOrt: async () => zustand(),
  sicherungsOrtWaehlen: async (id) => { window.__log.push(id); z.baum = id === 'primary' ? 'G' : 'SD'; z.pfad = id === 'primary' ? 'Gerät/BookLedgerPro Backup' : 'Speicher 3039-3234/BookLedgerPro Backup'; return zustand(); },
  sicherungSpeichern: async () => ({}),
} };
const params = new URL(location.href).searchParams;
if (params.get('leer')) z.baum = null;
const { setupVault } = await import('./src/core/vault.js');
const { hydrateSettings } = await import('./src/state.js');
const { datensicherungKarte, vorschlagSpeicher } = await import('./src/ui/datensicherung.js');
const { schlankBeobachten } = await import('./src/ui/schlank.js');
schlankBeobachten(document.body);
await setupVault('probe-passwort-123');
await hydrateSettings();
document.getElementById('content').appendChild(datensicherungKarte());
window.__vorschlag = vorschlagSpeicher;
window.__bereit = true;
</script></body></html>`;

const TYP = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.wasm': 'application/wasm' };
const server = createServer(async (req, res) => {
  const pfad = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (pfad === '/__probe.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(PROBE); }
  if (pfad === '/__leer.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end('<!doctype html><meta charset="utf-8"><body></body>'); }
  const datei = join(WURZEL, pfad);
  if (!datei.startsWith(WURZEL)) { res.writeHead(403); return res.end(); }
  try { const b = await readFile(datei); res.writeHead(200, { 'content-type': TYP[extname(datei)] || 'application/octet-stream' }); res.end(b); }
  catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASIS = `http://127.0.0.1:${server.address().port}`;
let browser;
try { browser = await pw.chromium.launch(CHROMIUM ? { executablePath: CHROMIUM, args: ['--no-sandbox'] } : { args: ['--no-sandbox'] }); }
catch (e) { console.log('nicht lauffähig: Chromium startet nicht — ' + e.message); server.close(); process.exit(2); }

const fehler = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 900 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => fehler.push(String(e.message || e)));
  await page.goto(`${BASIS}/__probe.html`);
  await page.waitForFunction(() => window.__bereit === true);
  await page.waitForSelector('[data-backup-karte-waehlen]');
  console.log('— A. Gleicher Datenträger wie der Tresor —');
  const ort = await page.textContent('[data-backup-karte-ort]');
  ok('Karte zeigt „Hierhin wird gesichert: SD-Karte/…“ (Name statt Kennung)', /Hierhin wird gesichert: SD-Karte\/BLP Arbeitsordner\/BookLedgerPro Backup/.test(ort), ort);
  ok('… und „gleicher Datenträger wie der Tresor“ in derselben Zeile', /gleicher Datenträger wie der Tresor/.test(ort) && !!(await page.$('[data-backup-karte-ort][data-backup-gleich]')));
  ok('Knopf heißt „Anderen Speicher wählen“', (await page.getAttribute('[data-backup-karte-waehlen]', 'data-backup-karte-waehlen')) === 'anders' && /Anderen Speicher wählen/.test(await page.textContent('[data-backup-karte-waehlen]')));
  ok('Speicher-Knöpfe erst nach dem Tipp', await page.$eval('[data-backup-karte-speicher]', (d) => d.hidden));
  await page.click('[data-backup-karte-waehlen]');
  const kn = await page.$$eval('[data-backup-karte-speicher] [data-backup-speicher-knopf]', (b) => b.map((x) => x.textContent));
  ok('je Speicher ein Knopf, der Tresor-Speicher markiert', kn.length === 2 && /Gerät/.test(kn[0]) && /SD-Karte.* · dort liegt der Tresor/.test(kn[1]), kn.join(' | '));
  const erkl = await page.evaluate(() => { const p = document.querySelector('[data-backup-erklaerung]'); return { da: !!p, sichtbar: p && p.offsetParent !== null, knopf: !!document.querySelector('.backup-card .erklaer-knopf') }; });
  ok('Erklärung nur hinter ⓘ', erkl.da && !erkl.sichtbar && erkl.knopf, JSON.stringify(erkl));
  await page.click('[data-backup-speicher-knopf="primary"]');
  await page.waitForFunction(() => /Hierhin wird gesichert: Gerät\/BookLedgerPro Backup/.test(document.querySelector('[data-backup-karte-ort]').textContent));
  ok('Wahl „Gerät“ geht an die Brücke, Ort neu, kein Hinweis mehr', (await page.evaluate(() => window.__log.join())) === 'primary'
    && !(await page.$('[data-backup-karte-ort][data-backup-gleich]')) && /^Speicher wählen$/.test((await page.textContent('[data-backup-karte-waehlen]')).trim()));
  ok('Speicher-Knöpfe nach der Wahl wieder zu', await page.$eval('[data-backup-karte-speicher]', (d) => d.hidden));
  console.log('— B. Erste Wahl bevorzugt einen Speicher ohne Tresor —');
  const v = await page.evaluate(() => [
    window.__vorschlag([{ id: 'primary', extern: false }, { id: 'sd', extern: true, tresor: true }])?.id,
    window.__vorschlag([{ id: 'primary', extern: false, tresor: true }, { id: 'sd', extern: true }, { id: 'usb', extern: true }])?.id,
    window.__vorschlag([{ id: 'sd', extern: true, tresor: true }])?.id,
    window.__vorschlag([]),
    window.__vorschlag([{ id: 'primary', extern: false }, { id: 'usb', extern: true }])?.id ]);
  ok('Vorschlag: Gerät statt Tresor-SD · erste SD ohne Tresor · nur Tresor-SD · keiner · USB vor Gerät', v[0] === 'primary' && v[1] === 'sd' && v[2] === 'sd' && v[3] === null && v[4] === 'usb', JSON.stringify(v));
  console.log('— C. Ohne Speicher, schmal (360 px, 200 %) —');
  const p2 = await (await browser.newContext({ viewport: { width: 360, height: 800 } })).newPage();
  p2.on('pageerror', (e) => fehler.push(String(e.message || e)));
  await p2.setViewportSize({ width: 360, height: 800 });
  await p2.goto(`${BASIS}/__probe.html?leer=1`);
  await p2.waitForFunction(() => window.__bereit === true);
  await p2.waitForSelector('[data-backup-karte-waehlen]');
  ok('ohne Wahl: „Noch kein Speicher gewählt“, Knopf „Speicher wählen“', /Noch kein Speicher gewählt/.test(await p2.textContent('[data-backup-karte-ort]')) && /Speicher wählen/.test(await p2.textContent('[data-backup-karte-waehlen]')));
  await p2.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  await p2.click('[data-backup-karte-waehlen]');
  const quer = await p2.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth }));
  ok('360 px / 200 %: nichts ragt über den Rand', quer.sw <= quer.iw, JSON.stringify(quer));
  console.log('— D. PWA (ohne Brücke): Karte wie bisher —');
  const p3 = await (await browser.newContext()).newPage();
  await p3.addInitScript(() => { Object.defineProperty(window, 'BLPNative', { set() {}, get() { return undefined; } }); });
  await p3.goto(`${BASIS}/__probe.html`);
  await p3.waitForFunction(() => window.__bereit === true);
  ok('PWA: kein Speicher-Knopf, alter Hinweis', !(await p3.$('[data-backup-karte-waehlen]')) && /sichere regelmäßig/.test(await p3.textContent('[data-backup-karte-ort]')));
  ok('keine Fehler auf der Seite', !fehler.length, fehler.join(' | '));
} catch (e) { ok('Probe lief durch', false, String(e.message || e)); }
finally { await browser.close(); server.close(); }
console.log(`\n— ${gruen} grün, ${rot} ROT —`);
process.exit(rot ? 1 : 0);
