// tests/smoke_lesekern_vorrat.mjs — Vorrat des Lesekerns heißt nach dem Inhalt, nicht nach dem Commit (23.12.2026): kommt eine neue Fassung mit denselben Dateien,
// lädt „Genau“ die 27,6 MB nicht noch einmal. Echter Browser, echter Worker (sw.js, nur die Vorratsliste gekürzt), kleine gestellte Dateien statt der Modelle.
// Geprüft wird der Wechsel von einem alten Worker (Vorrat mit Commit im Namen) auf den neuen. BLP_WURZEL = andere Kopie (Gegenprobe).
import { createServer } from 'node:http'; import { readFileSync, existsSync } from 'node:fs'; import { join, resolve, dirname } from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const W = resolve(process.env.BLP_WURZEL || join(dirname(fileURLToPath(import.meta.url)), '..')), require = createRequire(import.meta.url);
let pw; try { pw = require('playwright-core'); } catch { try { pw = require('playwright'); } catch { console.log('nicht lauffähig: playwright(-core) fehlt'); process.exit(2); } }
let gruen = 0, rot = 0; const ok = (n, w, i) => { if (w) { gruen++; console.log('  ✓ ' + n); } else { rot++; console.log('  ✗ ROT: ' + n + '  — ' + String(i ?? '').slice(0, 500)); } };
const neu = readFileSync(join(W, 'sw.js'), 'utf8').replace(/const CORE_ASSETS = \[[\s\S]*?\n\];/, "const CORE_ASSETS = ['./', './index.html'];");
const name = /const LESEKERN_VORRAT = '([^']+)'/.exec(neu)[1], praefix = name.replace(/[^-]+$/, ''), schale = /const CACHE_VERSION = '([^']+)'/.exec(neu)[1];
// alter Worker: Vorrat mit dem Commit im Namen, eigene Fassung, kein Umzug
const alterWorker = (commit, v) => neu.replace(`const LESEKERN_VORRAT = '${name}'`, `const LESEKERN_VORRAT = '${praefix}${commit}'`).replace(/const LESEKERN_VORHER = \[[^\]]*\]/, 'const LESEKERN_VORHER = []').replace(`const CACHE_VERSION = '${schale}'`, `const CACHE_VERSION = '${v}'`);
const DATEIEN = ['paddle-leser.js', 'modelle/a.onnx', 'onnxruntime/b.wasm']; let worker = '', geholt = [], ohneNetz = false;
const server = createServer((q, a) => {
  const p = new URL(q.url, 'http://x').pathname; const gib = (t, b) => { a.writeHead(200, { 'content-type': t, 'cache-control': 'no-store' }); a.end(b); };
  if (p === '/' || p === '/index.html') return gib('text/html', '<!doctype html><meta charset="utf-8"><title>Probe</title>');
  if (p === '/sw.js') return gib('text/javascript', worker);
  if (p.startsWith('/assets/lesekern/') && !ohneNetz) { geholt.push(p.slice(17)); return gib('application/octet-stream', 'Inhalt von ' + p); }
  a.writeHead(404); a.end();
});
await new Promise((r) => server.listen(0, '127.0.0.1', r)); const U = `http://localhost:${server.address().port}/`, chrom = ['/opt/pw-browsers/chromium', process.env.CHROMIUM].find((p) => p && existsSync(p));
const browser = await pw.chromium.launch({ ...(chrom ? { executablePath: chrom } : {}), args: ['--no-sandbox'] });
const anmelden = (p) => p.evaluate(async () => { const r = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }); await r.update().catch(() => {}); const w = r.installing || r.waiting; if (w) { if (w.state === 'installed') w.postMessage({ type: 'SKIP_WAITING' }); await new Promise((f) => { const pruefe = () => { if (w.state === 'installed') w.postMessage({ type: 'SKIP_WAITING' }); if (w.state === 'activated' || w.state === 'redundant') f(); }; w.addEventListener('statechange', pruefe); pruefe(); setTimeout(f, 8000); }); } });
const lies = (p) => p.evaluate(async (l) => { const aus = []; for (const d of l) aus.push(await fetch('./assets/lesekern/' + d).then(async (r) => (r.ok ? await r.text() : 'Fehler ' + r.status))); return aus; }, DATEIEN);
const lager = (p) => p.evaluate(async () => (await caches.keys()).filter((k) => /lesekern/.test(k)).sort());
async function wechsel(commit, { nur = DATEIEN.length, weg = false } = {}) {
  const k = await browser.newContext(), p = await k.newPage(); ohneNetz = false; worker = alterWorker(commit, 'v1'); await p.goto(U); await anmelden(p); await p.reload(); await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 15000 });
  await p.evaluate(async (l) => { for (const d of l) await fetch('./assets/lesekern/' + d).then((r) => r.text()); }, DATEIEN.slice(0, nur)); const vorher = await lager(p);
  worker = neu; geholt = []; ohneNetz = weg; await anmelden(p); await p.reload(); await p.waitForTimeout(300); const texte = await lies(p), nachher = await lager(p); await k.close(); return { vorher, nachher, texte, geholt: geholt.slice() };
}
const richtig = (z) => z.texte.every((t, i) => t === 'Inhalt von /assets/lesekern/' + DATEIEN[i]);
try {
  const gleiche = [.../const LESEKERN_VORHER = \[([^\]]*)\]/.exec(neu)[1].matchAll(/'[^']*-([^'-]+)'/g)].map((m) => m[1]);
  for (const c of gleiche) { const z = await wechsel(c); ok(`Vorrat „${c}“ mit gleichem Inhalt: nichts neu geladen, Dateien richtig, nur der neue Name bleibt`, z.vorher.join() === praefix + c && !z.geholt.length && richtig(z) && z.nachher.join() === name, JSON.stringify(z)); }
  if (gleiche.length) {
    let z = await wechsel(gleiche[0], { nur: 1 }); ok('halb gefüllter Vorrat: nur das Fehlende wird geholt', z.geholt.join() === DATEIEN.slice(1).join() && richtig(z), JSON.stringify(z));
    z = await wechsel(gleiche[0], { weg: true }); ok('ohne Netz liest „Genau“ nach dem Wechsel weiter aus dem Vorrat', richtig(z), JSON.stringify(z)); }
  const z = await wechsel('0000000'); ok('Vorrat mit anderem Inhalt: wird nicht übernommen, alles kommt neu, der alte ist weg', z.geholt.join() === DATEIEN.join() && richtig(z) && z.nachher.join() === name, JSON.stringify(z));
} catch (e) { rot++; console.log('  ✗ ROT: Probe gestolpert — ' + String(e.message).slice(0, 600)); }
await browser.close(); server.close(); console.log(`— Vorrat des Lesekerns: ${gruen} grün, ${rot} ROT —`); process.exit(rot ? 1 : 0);
