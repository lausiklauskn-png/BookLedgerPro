// tests/smoke_windows_worker.mjs — Wechsel von einer alten Windows-Fassung (22.12.2026): ein alter Service Worker bedient die Seite noch. Das Startskript
// windows/bridge/ohne-worker.js meldet ihn ab und lädt einmal neu; Buchungsdaten bleiben. Echter Browser unter https://tauri.localhost, der Rechner ist
// gestellt (eigener Server mit selbst erzeugtem Zertifikat). ⚠ Das echte WebView2 prüft nur windows.yml.
import { createServer } from 'node:https'; import { readFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs'; import { readFile } from 'node:fs/promises'; import { execFileSync } from 'node:child_process';
import { join, extname, resolve, dirname } from 'node:path'; import { tmpdir } from 'node:os'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
import { nurInDerApp, auslassen } from './hilfe_app.mjs';
const W = resolve(dirname(fileURLToPath(import.meta.url)), '..'), require = createRequire(import.meta.url);
if (nurInDerApp(W, 'windows/bridge/ohne-worker.js')) { auslassen('die ganze Probe (Windows-App)'); process.exit(0); }
let pw; try { pw = require('playwright-core'); } catch { try { pw = require('playwright'); } catch { console.log('nicht lauffähig: playwright(-core) fehlt'); process.exit(2); } }
let gruen = 0, rot = 0; const ok = (n, w, i) => { if (w) { gruen++; console.log('  ✓ ' + n); } else { rot++; console.log('  ✗ ROT: ' + n + '  — ' + String(i ?? '').slice(0, 500)); } };
const tmp = mkdtempSync(join(tmpdir(), 'blp-ww-'));
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=tauri.localhost', '-keyout', join(tmp, 'k'), '-out', join(tmp, 'c')], { stdio: 'ignore' });
const skript = readFileSync(process.env.BLP_OHNE_WORKER || join(W, 'windows/bridge/ohne-worker.js'), 'utf8');
// der Worker, wie ihn 0.1.28 hatte: ohne die Ausnahme für die Windows-App; der Vorrat bleibt klein, damit die Probe kurz ist
const alterWorker = readFileSync(join(W, 'sw.js'), 'utf8').replace("self.location.hostname === 'tauri.localhost'", 'false').replace(/const CORE_ASSETS = \[[\s\S]*?\n\];/, "const CORE_ASSETS = ['./', './index.html'];");
const SEITE = '<!doctype html><html><head><meta charset="utf-8"><script src="./native/blp-native.js"></script></head><body><p id="da">Seite</p><input id="feld"><script>window.__fertig = true; navigator.serviceWorker.register("./sw.js").catch((e) => { window.__abgelehnt = e.message; });</script></body></html>';
let huelleGeht = true, seiten = 0;
const server = createServer({ key: readFileSync(join(tmp, 'k')), cert: readFileSync(join(tmp, 'c')) }, async (q, a) => {
  const p = new URL(q.url, 'https://x').pathname; const gib = (t, b) => { a.writeHead(200, { 'content-type': t, 'cache-control': 'no-store' }); a.end(b); };
  if (p === '/' || p === '/index.html') { seiten++; return gib('text/html', SEITE); }
  if (p === '/sw.js') return gib('text/javascript', alterWorker);
  if (p === '/native/blp-native.js') return huelleGeht ? gib('text/javascript', 'window.BLPNative = { plattform: "windows" };') : q.socket.destroy();
  a.writeHead(404); a.end();
});
await new Promise((r) => server.listen(0, '127.0.0.1', r)); const port = server.address().port;
const chrom = [process.env.CHROMIUM, '/opt/pw-browsers/chromium'].find((p) => p && existsSync(p));
const start = () => pw.chromium.launchPersistentContext(join(tmp, 'profil'), { ...(chrom ? { executablePath: chrom } : {}), ignoreHTTPSErrors: true, args: ['--no-sandbox', '--ignore-certificate-errors', `--host-resolver-rules=MAP tauri.localhost:443 127.0.0.1:${port}`] });
const zustand = (p) => p.evaluate(async () => ({ huelle: typeof window.BLPNative, fertig: !!window.__fertig, controller: !!navigator.serviceWorker.controller, angemeldet: (await navigator.serviceWorker.getRegistrations()).length, vorraete: await caches.keys(), abgelehnt: window.__abgelehnt || '', mark: localStorage.getItem('mark'),
  buchung: await new Promise((r) => { const o = indexedDB.open('bookledgerpro', 1); o.onupgradeneeded = () => o.result.createObjectStore('b'); o.onsuccess = () => { const t = o.result.transaction('b').objectStore('b').get(1); t.onsuccess = () => { o.result.close(); r(t.result || null); }; }; o.onerror = () => r('Fehler'); }) }));
const U = 'https://tauri.localhost/';
try {
  // alte Fassung: Worker angemeldet, Buchung gespeichert
  let k = await start(), p = k.pages()[0] || await k.newPage(); await p.goto(U); await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 15000 });
  await p.evaluate(async () => { localStorage.setItem('mark', 'bleibt'); for (const v of ['blpr-geteilt', 'blpr-lesekern-probe', 'transformers-cache']) await (await caches.open(v)).put('/x', new Response(v)); await new Promise((r) => { const o = indexedDB.open('bookledgerpro', 1); o.onupgradeneeded = () => o.result.createObjectStore('b'); o.onsuccess = () => { const t = o.result.transaction('b', 'readwrite'); t.objectStore('b').put('Buchung 42', 1); t.oncomplete = () => { o.result.close(); r(); }; }; }); });
  await p.evaluate(async () => { const n = (await caches.keys()).find((x) => x.startsWith('blpr-shell-')); await (await caches.open(n)).delete('https://tauri.localhost/native/blp-native.js'); }); await k.close();
  // alter Stand, zweiter Start: der Worker kommt nicht an die Hülle heran
  huelleGeht = false; k = await start(); p = k.pages()[0] || await k.newPage(); await p.goto(U); await p.waitForTimeout(500); let z = await zustand(p);
  ok('Fehlerbild nachgestellt: Seite da, Hülle fehlt, alter Worker bedient', z.fertig && z.huelle === 'undefined' && z.controller, JSON.stringify(z)); await k.close();
  // neuer Stand mit dem Startskript. Nur das Programm selbst liefert die Hülle – also erst, wenn die Seite nicht mehr über den Worker kommt
  huelleGeht = true; seiten = 0; k = await start(); await k.addInitScript(skript); p = k.pages()[0] || await k.newPage(); await p.goto(U).catch(() => {}); await p.waitForFunction(() => window.__fertig, null, { timeout: 15000 }); await p.waitForTimeout(400); z = await zustand(p);
  ok('erster Start danach: Hülle da, kein Worker mehr, nichts Neues angemeldet', z.huelle === 'object' && !z.controller && z.angemeldet === 0 && /keinen Service Worker/.test(z.abgelehnt), JSON.stringify(z));
  ok('Hülle und Seite kamen nicht über einen Worker', await p.evaluate(() => performance.getEntriesByType('navigation')[0].workerStart === 0 && performance.getEntriesByType('resource').filter((e) => e.name.includes('/native/')).every((e) => e.workerStart === 0 && e.responseStatus === 200)));
  ok('Buchung und Einstellungen unverändert, Geteiltes und Modelle bleiben, nur der alte Programm-Vorrat ist weg', z.buchung === 'Buchung 42' && z.mark === 'bleibt' && z.vorraete.slice().sort().join() === 'blpr-geteilt,blpr-lesekern-probe,transformers-cache', JSON.stringify(z));
  const vorher = seiten; await p.waitForTimeout(1200); ok('keine Schleife beim Neuladen', seiten === vorher && await p.evaluate(() => Number(sessionStorage.getItem('blp_ohne_worker'))) === 1, seiten + ' ' + vorher); await k.close();
  k = await start(); await k.addInitScript(skript); p = k.pages()[0] || await k.newPage(); await p.goto(U); await p.waitForTimeout(500); z = await zustand(p);
  ok('mit Hülle: keine Meldung, Eingaben gehen', await p.evaluate(() => !document.querySelector('[data-ohne-huelle]') && !document.body.inert));
  await p.evaluate(async () => { await (await caches.open('blpr-shell-v300')).put('/rest', new Response('rest')); });
  ok('nächster Start: sofort sauber, ohne Neuladen', z.huelle === 'object' && !z.controller && z.angemeldet === 0 && await p.evaluate(() => sessionStorage.getItem('blp_ohne_worker')) === null, JSON.stringify(z)); await k.close();
  k = await start(); await k.addInitScript(skript); p = k.pages()[0] || await k.newPage(); await p.goto(U); await p.waitForTimeout(600); z = await zustand(p);
  ok('liegen gebliebener Programm-Vorrat ist beim nächsten Start weg, auch ohne angemeldeten Worker; Geteiltes und Modelle bleiben', z.vorraete.slice().sort().join() === 'blpr-geteilt,blpr-lesekern-probe,transformers-cache' && z.buchung === 'Buchung 42', JSON.stringify(z)); await k.close();
  // Hülle fehlt ganz ohne Worker (unbekannte Ursache): nicht still weiterlaufen
  huelleGeht = false; k = await start(); await k.addInitScript(skript); p = k.pages()[0] || await k.newPage(); await p.goto(U); await p.waitForSelector('[data-ohne-huelle]', { timeout: 5000 }).catch(() => {});
  const meldung = await p.evaluate(() => (document.querySelector('[data-ohne-huelle]') || {}).textContent || ''); await p.mouse.click(200, 60).catch(() => {}); await p.evaluate(() => document.getElementById('feld').focus()); await p.keyboard.type('abc');
  ok('ohne Hülle: klare Meldung, keine Eingabe möglich', /nicht vollständig gestartet\. Bitte beenden und neu starten\./.test(meldung) && await p.evaluate(() => document.getElementById('feld').value === '' && document.body.inert), meldung);
  huelleGeht = true; await p.click('[data-ohne-huelle] button').catch(() => {}); await p.waitForTimeout(600);
  ok('„Neu laden“ hilft, sobald die Hülle wieder da ist', await p.evaluate(() => !!window.BLPNative && !document.querySelector('[data-ohne-huelle]'))); await k.close();
} catch (e) { rot++; console.log('  ✗ ROT: Probe gestolpert — ' + e.message.slice(0, 600)); }
server.close(); rmSync(tmp, { recursive: true, force: true });
console.log(`\n— Windows ohne Worker: ${gruen} grün, ${rot} ROT —`); process.exit(rot ? 1 : 0);
