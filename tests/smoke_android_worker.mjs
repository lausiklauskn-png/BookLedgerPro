// tests/smoke_android_worker.mjs — kein Service Worker in der Android-App (23.12.2026): native/blp-native.js meldet nichts Neues an, meldet einen alten ab, lädt
// dann einmal neu und räumt nur den alten Programm-Vorrat weg; Buchungen, Einstellungen, Geteiltes und Modelle bleiben. Im Browser ohne Hülle (PWA, Basic) läuft der
// Worker wie bisher. Echter Browser, Hülle gestellt. ⚠ Keine echte Android-WebView. BLP_WURZEL = andere Kopie (Gegenprobe).
import { createServer } from 'node:http'; import { readFileSync, existsSync, mkdtempSync } from 'node:fs'; import { join, resolve, dirname } from 'node:path'; import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module'; import { nurInDerApp, auslassen } from './hilfe_app.mjs';
const W = resolve(process.env.BLP_WURZEL || join(dirname(fileURLToPath(import.meta.url)), '..')), require = createRequire(import.meta.url);
if (nurInDerApp(W, 'native/blp-native.js')) { auslassen('die ganze Probe (Android-App)'); process.exit(0); }
let pw; try { pw = require('playwright-core'); } catch { try { pw = require('playwright'); } catch { console.log('nicht lauffähig: playwright(-core) fehlt'); process.exit(2); } }
let gruen = 0, rot = 0; const ok = (n, w, i) => { if (w) { gruen++; console.log('  ✓ ' + n); } else { rot++; console.log('  ✗ ROT: ' + n + '  — ' + String(i ?? '').slice(0, 500)); } };
const nativ = readFileSync(join(W, 'native/blp-native.js'), 'utf8');
const worker = readFileSync(join(W, 'sw.js'), 'utf8').replace(/const CORE_ASSETS = \[[\s\S]*?\n\];/, "const CORE_ASSETS = ['./', './index.html', './stand.js'];");
let huelle = false, stand = 'alt', seiten = 0;
// Anmeldezeile genau wie in index.html
const anmelden = readFileSync(join(W, 'index.html'), 'utf8').match(/<script>if \('serviceWorker' in navigator\)[^\n]*<\/script>/)[0];
const server = createServer((q, a) => {
  const p = new URL(q.url, 'http://x').pathname; const gib = (t, b) => { a.writeHead(200, { 'content-type': t, 'cache-control': 'no-store' }); a.end(b); };
  if (p === '/' || p === '/index.html') { seiten++; return gib('text/html', '<!doctype html><html><head><meta charset="utf-8">' + (huelle ? '<script>window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: {} };</script><script src="./native/blp-native.js"></script>' : '') + anmelden + '</head><body><script src="./stand.js"></script><script>window.__fertig = true;</script></body></html>'); }
  if (p === '/sw.js') return gib('text/javascript', worker);
  if (p === '/stand.js') return gib('text/javascript', `window.__stand = ${JSON.stringify(stand)};`);
  if (p === '/native/blp-native.js') return gib('text/javascript', nativ);
  a.writeHead(404); a.end();
});
await new Promise((r) => server.listen(0, '127.0.0.1', r)); const U = `http://localhost:${server.address().port}/`, profil = mkdtempSync(join(tmpdir(), 'blp-aw-'));
const chrom = ['/opt/pw-browsers/chromium', process.env.CHROMIUM].find((p) => p && existsSync(p));
const start = async () => { const k = await pw.chromium.launchPersistentContext(profil, { ...(chrom ? { executablePath: chrom } : {}), args: ['--no-sandbox'] }); return [k, k.pages()[0] || await k.newPage()]; };
const oeffnen = async (p) => { await p.goto(U).catch(() => {}); await p.waitForFunction(() => window.__fertig, null, { timeout: 15000 }); await p.waitForTimeout(900); await p.waitForFunction(() => window.__fertig, null, { timeout: 15000 }); };
const zustand = (p) => p.evaluate(async () => ({ stand: window.__stand, nativ: document.documentElement.dataset.nativ || '', controller: !!navigator.serviceWorker.controller, angemeldet: (await navigator.serviceWorker.getRegistrations()).length, vorraete: (await caches.keys()).sort().join(), mark: localStorage.getItem('mark'),
  buchung: await new Promise((r) => { const o = indexedDB.open('bookledgerpro-probe', 1); o.onupgradeneeded = () => o.result.createObjectStore('b'); o.onsuccess = () => { const t = o.result.transaction('b').objectStore('b').get(1); t.onsuccess = () => { o.result.close(); r(t.result || null); }; }; o.onerror = () => r('Fehler'); }) }));
try {
  let [k, p] = await start(); await p.goto(U); await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 15000 });
  await p.evaluate(async () => { localStorage.setItem('mark', 'bleibt'); for (const v of ['blpr-geteilt', 'blpr-lesekern-probe', 'transformers-cache']) await (await caches.open(v)).put('/x', new Response(v)); await new Promise((r) => { const o = indexedDB.open('bookledgerpro-probe', 1); o.onupgradeneeded = () => o.result.createObjectStore('b'); o.onsuccess = () => { const t = o.result.transaction('b', 'readwrite'); t.objectStore('b').put('Buchung 42', 1); t.oncomplete = () => { o.result.close(); r(); }; }; }); });
  let z = await zustand(p); ok('ohne Hülle (PWA, Basic): der Worker läuft wie bisher', z.controller && z.angemeldet === 1 && /blpr-shell-/.test(z.vorraete), JSON.stringify(z)); await k.close();
  huelle = true; stand = 'neu'; seiten = 0; [k, p] = await start(); await oeffnen(p); z = await zustand(p);
  ok('App mit altem Worker: abgemeldet, Seite kommt neu aus dem Paket, keine alten Dateien', z.nativ === 'android' && z.stand === 'neu' && !z.controller && z.angemeldet === 0, JSON.stringify(z));
  ok('Buchung und Einstellungen unverändert, Geteiltes und Modelle bleiben, nur der Programm-Vorrat ist weg', z.buchung === 'Buchung 42' && z.mark === 'bleibt' && z.vorraete === 'blpr-geteilt,blpr-lesekern-probe,transformers-cache', JSON.stringify(z));
  const vorher = seiten; await p.waitForTimeout(1000); ok('genau einmal neu geladen, keine Schleife', seiten === vorher && seiten === 2, seiten + ' ' + vorher); await k.close();
  seiten = 0; [k, p] = await start(); await oeffnen(p); z = await zustand(p); ok('nächster Start: kein Worker, nicht neu geladen', !z.controller && z.angemeldet === 0 && seiten === 1 && z.buchung === 'Buchung 42', seiten + ' ' + JSON.stringify(z)); await k.close();
  // Das Abmelden scheitert (gestellt): höchstens einmal neu laden, die Seite läuft trotzdem; nichts lädt später von selbst neu
  huelle = false; [k, p] = await start(); await p.goto(U); await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 15000 }); await k.close();
  for (const [art, was] of [['wird abgelehnt', () => Promise.reject(new Error('gestellt'))], ['meldet „nein“', () => Promise.resolve(false)], ['antwortet nie', () => new Promise(() => {})]]) {
    huelle = true; seiten = 0; [k, p] = await start(); await k.addInitScript(`ServiceWorkerRegistration.prototype.unregister = ${was};`); await p.goto(U).catch(() => {}); await p.waitForTimeout(6000); await p.waitForFunction(() => window.__fertig, null, { timeout: 15000 });
    const zuerst = seiten; await p.waitForTimeout(3000); z = await zustand(p); ok(`Abmelden ${art}: höchstens einmal neu geladen, danach Ruhe, die Seite läuft`, zuerst <= 2 && seiten === zuerst && z.nativ === 'android' && z.buchung === 'Buchung 42', zuerst + ' ' + seiten + ' ' + JSON.stringify(z));
    await p.evaluate(() => { window.__eingabe = 'da'; }); await p.waitForTimeout(1500); ok(`Abmelden ${art}: eine Eingabe danach bleibt stehen`, await p.evaluate(() => window.__eingabe === 'da')); await k.close();
  }
} catch (e) { rot++; console.log('  ✗ ROT: Probe gestolpert — ' + String(e.message).slice(0, 600)); }
server.close(); console.log(`\n— Android ohne Worker: ${gruen} grün, ${rot} ROT —`); process.exit(rot ? 1 : 0);
