// tests/smoke_testmodus.mjs — Test-Modus ohne ☑, genau ein ⓘ an „Tests“, Fassung sichtbar (Klaus 10.12.2026, 0.1.28).
// Echter Browser, echte index.html, echter Tresor. Prüft: (1) Sperrbildschirm ohne ☑/☐/🧪 und ohne Haken-/Kästchen-Symbol, solange kein Test
// aktiv ist, Link heißt weiter „Test-Modus“; (2) Seite „Tests“: genau EIN ⓘ, es steht an der Überschrift und öffnet den zusammengefassten Satz;
// (3) Fassung am Sperrbildschirm = version.json; (4) Fassung oben in der Kopfzeile = version.json; (5) Tipp darauf fragt nach Updates
// (version.json wird neu abgerufen). Rückgabe 0 grün · 1 ROT · 2 nicht lauffähig. Gegenprobe: tests/gegenprobe_testmodus.mjs.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { join, extname, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const WURZEL = resolve(process.env.BLP_WURZEL || join(dirname(fileURLToPath(import.meta.url)), '..'));
const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright-core'); } catch { try { pw = require('playwright'); } catch { console.log('nicht lauffähig: playwright(-core) fehlt'); process.exit(2); } }
const CHROMIUM = [process.env.CHROMIUM, '/opt/pw-browsers/chromium', '/opt/pw-browsers/chromium-1194/chrome-linux/chrome'].find((p) => p && existsSync(p));
if (!CHROMIUM) { console.log('nicht lauffähig: Chromium fehlt'); process.exit(2); }
const FASSUNG = JSON.parse(readFileSync(join(WURZEL, 'version.json'), 'utf8')).version;
let gruen = 0, rot = 0;
const ok = (name, cond, info) => { if (cond) { gruen++; console.log('  ✓ ' + name); } else { rot++; console.log('  ✗ ROT: ' + name + (info ? '  — ' + String(info).slice(0, 300) : '')); } };
const TYP = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm' };
let versionAbrufe = 0;
const server = createServer(async (q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p === '/') p = '/index.html';
  if (p === '/version.json') versionAbrufe++;
  const d = join(WURZEL, p); if (!d.startsWith(WURZEL)) { r.writeHead(403); return r.end(); }
  try { const b = await readFile(d); r.writeHead(200, { 'content-type': TYP[extname(d)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); }
});
await new Promise((fertig) => server.listen(0, '127.0.0.1', fertig));
let browser;
try { browser = await pw.chromium.launch({ executablePath: CHROMIUM, args: ['--no-sandbox'] }); }
catch (e) { console.log('nicht lauffähig: Chromium startet nicht — ' + e.message); server.close(); process.exit(2); }
const page = await browser.newPage({ viewport: { width: 1000, height: 900 } });
const fehler = []; page.on('pageerror', (e) => fehler.push(e.message));
page.on('dialog', (d) => d.accept());
await page.addInitScript(() => { try { localStorage.setItem('blpr_intro_skip', '1'); } catch { /* egal */ } });
const ruhe = (ms = 600) => page.waitForTimeout(ms);
try {
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForSelector('form.lock-form', { timeout: 30000 });
  for (const x of await page.$$('form.lock-form input[type=password]:visible')) await x.fill('probe-passwort-123');
  await page.click('form.lock-form button[type=submit]'); await ruhe(3000);
  await page.reload(); await page.waitForSelector('.test-link', { timeout: 30000 }); await ruhe(1200);
  // (1) Sperrbildschirm
  const s = await page.evaluate(() => { const l = document.querySelector('.test-link'); const karte = document.querySelector('.lock-card');
    const symbole = [...karte.querySelectorAll('use')].map((u) => u.getAttribute('href') || u.getAttribute('xlink:href') || '');
    return { text: l.textContent.trim(), svg: l.querySelectorAll('svg').length, zeichen: /[☑☐✅✔🧪]/u.test(karte.innerText), haken: symbole.filter((h) => /pruef|check/.test(h)),
      fassung: document.querySelector('[data-lock-fassung]')?.dataset.fassung || '', fassungText: document.querySelector('[data-lock-fassung]')?.textContent || '' }; });
  ok('Sperrbildschirm: Link heißt weiter „Test-Modus“', s.text === 'Test-Modus', s.text);
  ok('Sperrbildschirm: kein ☑ (kein Haken-/Kästchen-Zeichen oder -Symbol), solange kein Test aktiv ist', !s.zeichen && s.svg === 0 && s.haken.length === 0, JSON.stringify(s));
  ok('Sperrbildschirm: Fassung unter dem Namen = version.json', s.fassung === FASSUNG && s.fassungText.includes(FASSUNG), `${s.fassungText} / ${FASSUNG}`);
  // (2) Seite „Tests“
  await page.click('.test-link'); await page.waitForSelector('.lock-card h1', { timeout: 15000 }); await ruhe();
  const u = await page.evaluate(async () => {
    const karte = document.querySelector('.lock-card'), h = karte.querySelector('h1'), k = [...karte.querySelectorAll('.erklaer-knopf')];
    const saetze = () => [...karte.querySelectorAll('p.muted:not([data-lock-fassung])')].filter((p) => !p.hidden && p.offsetParent !== null);
    const sichtbarVorher = saetze().length;
    k[0]?.click(); await new Promise((r) => setTimeout(r, 80));
    const offen = saetze().map((p) => p.textContent.trim());
    return { titel: (h.childNodes[0]?.textContent || '').trim(), anzahl: k.length, anH1: k.every((b) => b.closest('h1') === h), sichtbarVorher, offen,
      zeichen: /[☑☐✅✔🧪]/u.test(h.textContent), knoepfe: [...karte.querySelectorAll('button')].map((b) => b.textContent.trim()) };
  });
  ok('Seite „Tests“: Überschrift „Tests“ ohne Haken', u.titel === 'Tests' && !u.zeichen, JSON.stringify(u).slice(0, 200));
  ok('Seite „Tests“: genau EIN ⓘ, und es steht an der Überschrift', u.anzahl === 1 && u.anH1, JSON.stringify(u).slice(0, 300));
  ok('ⓘ öffnet die Zusammenfassung (Einleitung, „noch keine Tests“, Hinweis); vorher kein Satz sichtbar', u.sichtbarVorher === 0 && u.offen.length === 1 && /gefahrlos/.test(u.offen[0]) && /Noch keiner da/.test(u.offen[0]) && /keine Sicherung/.test(u.offen[0]), JSON.stringify(u));
  ok('Knopf heißt weiter „+ Neuer Test“', u.knoepfe.includes('+ Neuer Test'), u.knoepfe.join(' | '));
  // (4)+(5) nach dem Entsperren: Fassung in der Kopfzeile, Tipp fragt nach Updates
  await page.click('text=Zurück'); await page.waitForSelector('#pwd', { timeout: 15000 });
  await page.fill('#pwd', 'probe-passwort-123'); await page.click('form.lock-form button[type=submit]');
  await page.waitForSelector('[data-kopf-version]:not([hidden])', { timeout: 30000 }).catch(() => null);
  const k = await page.evaluate(() => { const b = document.querySelector('[data-kopf-version]'); const kopf = document.querySelector('.app-header');
    return b ? { text: b.textContent.trim(), fassung: b.dataset.fassung, imKopf: !!(kopf && kopf.contains(b)), sichtbar: !b.hidden } : null; });
  ok('Kopfzeile: Fassung oben neben dem Namen = version.json', !!k && k.imKopf && k.sichtbar && k.text === 'v' + FASSUNG && k.fassung === FASSUNG, JSON.stringify(k));
  const vorher = versionAbrufe;
  await page.click('[data-kopf-version]'); await ruhe(800);
  const g = await page.evaluate(() => document.querySelector('[data-kopf-version]')?.dataset.geprueft || '');
  ok('Tipp auf die Fassung fragt nach Updates (version.json neu abgerufen, Antwort „aktuell“)', versionAbrufe > vorher && g === 'aktuell', `${vorher}→${versionAbrufe} ${g}`);
  ok('keine Seitenfehler', fehler.length === 0, fehler.join(' | '));
} catch (e) { ok('Probe lief durch', false, e.stack || e.message); }
await browser.close(); server.close();
console.log(`\n— ${gruen} grün, ${rot} ROT —`);
process.exit(rot ? 1 : 0);
