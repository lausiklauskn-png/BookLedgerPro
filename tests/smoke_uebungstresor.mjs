// tests/smoke_uebungstresor.mjs — „Übungs-Tresor“ statt „Test-Modus“ (Klaus 10.12.2026: das „☑“ sah aus wie „eingeschaltet“).
// Echter Browser, echte index.html, echter Tresor. Prüft: Sperrbildschirm ohne ☑/☐/🧪 und ohne Symbol im Link, Text „Übungs-Tresor öffnen“;
// Seite dahinter „Übungs-Tresore“ ohne Symbol, „+ Neuer Übungs-Tresor“; JEDES ⓘ sitzt in einer Überschrift (Bezug) und öffnet Text;
// im Übungs-Tresor „Übungs-Tresor – nicht dein echtes Buch“ und „Zurück zu den echten Daten“; neue Namen „Übung 1“.
// Rückgabe 0 grün · 1 ROT · 2 nicht lauffähig. Gegenprobe: tests/gegenprobe_uebungstresor.mjs (BLP_WURZEL = Wegwerf-Kopie).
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
const CHROMIUM = [process.env.CHROMIUM, '/opt/pw-browsers/chromium', '/opt/pw-browsers/chromium-1194/chrome-linux/chrome'].find((p) => p && existsSync(p));
if (!CHROMIUM) { console.log('nicht lauffähig: Chromium fehlt'); process.exit(2); }
let gruen = 0, rot = 0;
const ok = (name, cond, info) => { if (cond) { gruen++; console.log('  ✓ ' + name); } else { rot++; console.log('  ✗ ROT: ' + name + (info ? '  — ' + String(info).slice(0, 300) : '')); } };
const TYP = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm' };
const server = createServer(async (q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p === '/') p = '/index.html';
  const d = join(WURZEL, p); if (!d.startsWith(WURZEL)) { r.writeHead(403); return r.end(); }
  try { const b = await readFile(d); r.writeHead(200, { 'content-type': TYP[extname(d)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); }
});
await new Promise((ok2) => server.listen(0, '127.0.0.1', ok2));
let browser;
try { browser = await pw.chromium.launch({ executablePath: CHROMIUM, args: ['--no-sandbox'] }); }
catch (e) { console.log('nicht lauffähig: Chromium startet nicht — ' + e.message); server.close(); process.exit(2); }
const page = await browser.newPage({ viewport: { width: 1000, height: 900 } });
const fehler = []; page.on('pageerror', (e) => fehler.push(e.message));
page.on('dialog', (d) => d.accept());
await page.addInitScript(() => { try { localStorage.setItem('blpr_intro_skip', '1'); } catch { /* egal */ } });
const ruhe = (ms = 600) => page.waitForTimeout(ms);
// ⓘ-Prüfung: jedes ⓘ in der Karte sitzt in einer Überschrift und öffnet mindestens einen Satz mit Text
const infoPruefen = () => page.evaluate(async () => {
  const karte = document.querySelector('.lock-card'); const k = [...karte.querySelectorAll('.erklaer-knopf')];
  const out = [];
  for (const b of k) {
    const vorher = [...karte.querySelectorAll('p.muted')].filter((p) => !p.hidden).length;
    b.click(); await new Promise((r) => setTimeout(r, 50));
    const offen = [...karte.querySelectorAll('p.muted')].filter((p) => !p.hidden && (p.textContent || '').trim().length > 10);
    out.push({ inUeberschrift: !!b.closest('h1, h2, h3'), ueberschrift: (b.closest('h1, h2, h3')?.textContent || '').trim(), mehr: offen.length > vorher || offen.length > 0, texte: offen.map((p) => p.textContent.trim().slice(0, 40)) });
    b.click();
  }
  return out;
});
try {
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForSelector('form.lock-form', { timeout: 30000 });
  for (const x of await page.$$('form.lock-form input[type=password]:visible')) await x.fill('probe-passwort-123');
  await page.click('form.lock-form button[type=submit]'); await ruhe(3000);
  await page.reload(); await page.waitForSelector('.test-link', { timeout: 30000 }); await ruhe();
  // 1 Sperrbildschirm
  const s = await page.evaluate(() => { const l = document.querySelector('.test-link'); const karte = document.querySelector('.lock-card');
    return { text: l.textContent.trim(), svg: l.querySelectorAll('svg').length, klasse: l.className, karte: karte.innerText, kaestchen: /[☑☐✅🧪]/u.test(karte.innerText) || [...karte.querySelectorAll('use')].some((u) => /pruef|check/.test(u.getAttribute('href') || '')) }; });
  ok('Sperrbildschirm: Link „Übungs-Tresor öffnen“', s.text === 'Übungs-Tresor öffnen', s.text);
  ok('Sperrbildschirm: kein ☑/☐/🧪 und kein Haken-/Kästchen-Symbol', !s.kaestchen && s.svg === 0, JSON.stringify(s));
  ok('Sperrbildschirm: Link bleibt leise (btn-link)', /btn-link/.test(s.klasse));
  ok('Sperrbildschirm: kein „Test-Modus“ mehr', !/Test-Modus|Tests\b/.test(s.karte), s.karte.slice(0, 200));
  // 2 Seite dahinter
  await page.click('.test-link'); await page.waitForSelector('.lock-card h1', { timeout: 15000 }); await ruhe();
  const u = await page.evaluate(() => { const h = document.querySelector('.lock-card h1'); const karte = document.querySelector('.lock-card');
    return { h1: h.childNodes[0]?.textContent?.trim() || h.textContent.trim(), svgOhneInfo: [...h.querySelectorAll('svg')].filter((x) => !x.closest('.erklaer-knopf')).length, knopf: [...karte.querySelectorAll('button')].map((b) => b.textContent.trim()), karte: karte.innerText }; });
  ok('Seite: Überschrift „Übungs-Tresore“ ohne Häkchen', u.h1 === 'Übungs-Tresore' && u.svgOhneInfo === 0 && !/[☑☐🧪]/u.test(u.karte), JSON.stringify(u).slice(0, 200));
  ok('Seite: Knopf „+ Neuer Übungs-Tresor“', u.knopf.includes('+ Neuer Übungs-Tresor'), u.knopf.join(' | '));
  const info = await infoPruefen();
  ok('jedes ⓘ steht in der Überschrift (Bezug)', info.length >= 1 && info.every((i) => i.inUeberschrift), JSON.stringify(info));
  ok('jedes ⓘ öffnet Text (kein leeres ⓘ)', info.every((i) => i.mehr && i.texte.length), JSON.stringify(info));
  ok('genau ein ⓘ auf der Seite (keine ⓘ ohne Bezug)', info.length === 1, String(info.length));
  // 3 Übungs-Tresor anlegen → im Tresor der deutliche Hinweis
  await page.click('text=+ Neuer Übungs-Tresor'); await page.waitForSelector('form input[type=text]', { timeout: 15000 });
  const name = await page.inputValue('form input[type=text]');
  ok('neuer Name „Übung 1“', name === 'Übung 1', name);
  const infoNeu = await infoPruefen();
  ok('Seite „Neuen Übungs-Tresor anlegen“: jedes ⓘ in der Überschrift mit Text', infoNeu.every((i) => i.inUeberschrift && i.mehr), JSON.stringify(infoNeu));
  await page.click('form button[type=submit]'); await ruhe(2000);
  for (const x of await page.$$('form.lock-form input[type=password]:visible')) await x.fill('uebung-passwort-1');
  await page.click('form.lock-form button[type=submit]'); await ruhe(3500);
  const b = await page.evaluate(() => { const ban = document.querySelector('.banner-test'); return ban ? { text: ban.innerText, knopf: ban.querySelector('button')?.textContent.trim() } : null; });
  ok('im Übungs-Tresor: „Übungs-Tresor – nicht dein echtes Buch“', !!b && /Übungs-Tresor/.test(b.text) && /nicht dein echtes Buch/.test(b.text) && !/[☑☐🧪]/u.test(b.text), JSON.stringify(b));
  ok('im Übungs-Tresor: „Zurück zu den echten Daten“', !!b && b.knopf === 'Zurück zu den echten Daten', JSON.stringify(b));
  ok('keine Seitenfehler', fehler.length === 0, fehler.join(' | '));
} catch (e) { ok('Probe lief durch', false, e.stack || e.message); }
await browser.close(); server.close();
console.log(`\n— ${gruen} grün, ${rot} ROT —`);
process.exit(rot ? 1 : 0);
