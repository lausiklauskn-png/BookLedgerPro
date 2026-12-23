// tests/smoke_leiste.mjs — die SBKIM-Leiste verdeckt vor der Anmeldung nichts (23.12.2026; beim Nachstellen gefunden: der erste Tipp auf „Zur Anmeldung“
// ging in 4 von 42 Starts in die Leiste, die kurz nach dem Start darüber erschien). Echte index.html, echter Tresor. Gemessen wird in JEDEM Bild ab dem
// ersten Knopf, ob Lampenleiste oder Mycel-Knopf etwas Bedienbares überdecken, dazu ein Tipp sofort nach dem Start.
// ⚠ Kein echtes Gerät. BLP_WURZEL = andere Kopie (Gegenprobe). Rückgabe 0 grün · 1 ROT · 2 nicht lauffähig.
import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { existsSync } from 'node:fs';
import { join, extname, resolve, dirname } from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const W = resolve(process.env.BLP_WURZEL || join(dirname(fileURLToPath(import.meta.url)), '..')), require = createRequire(import.meta.url);
let pw; try { pw = require('playwright-core'); } catch { try { pw = require('playwright'); } catch { console.log('nicht lauffähig: playwright(-core) fehlt'); process.exit(2); } }
let gruen = 0, rot = 0; const ok = (n, w, i) => { if (w) { gruen++; console.log('  ✓ ' + n); } else { rot++; console.log('  ✗ ROT: ' + n + '  — ' + String(i ?? '').slice(0, 500)); } };
const TYP = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.wasm': 'application/wasm' };
const server = createServer(async (q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p === '/') p = '/index.html';
  const d = join(W, p); if (!d.startsWith(W)) { r.writeHead(403); return r.end(); }
  try { const b = await readFile(d); r.writeHead(200, { 'content-type': TYP[extname(d)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); }
});
await new Promise((f) => server.listen(0, '127.0.0.1', f)); const url = `http://127.0.0.1:${server.address().port}/`;
const chrom = ['/opt/pw-browsers/chromium', process.env.CHROMIUM].find((p) => p && existsSync(p));
let browser; try { browser = await pw.chromium.launch({ ...(chrom ? { executablePath: chrom } : {}), args: ['--no-sandbox'] }); } catch (e) { console.log('nicht lauffähig: Chromium startet nicht — ' + e.message); process.exit(2); }

// Läuft vor der Seite: misst in jedem Bild (und merkt, was in der Leiste und was am Knopf ankommt)
const MESSER = () => {
  const L = '#sbkim-widget, #sbkim-rdv-btn'; window.__m = { bilder: 0, leiste: 0, verdeckt: [], klicks: [] };
  addEventListener('click', (e) => window.__m.klicks.push(e.target.closest?.(L) ? 'Leiste' : (e.target.textContent || '').trim().slice(0, 30)), true);
  window.__messen = () => {
    const leisten = [...document.querySelectorAll(L)].map((x) => x.getBoundingClientRect()).filter((r) => r.width && r.height);
    if (!document.querySelector('#app-root button')) return;
    const ziele = [...document.querySelectorAll('body :is(button, a[href], input, select, textarea, label, summary)')].filter((z) => !z.closest(L));
    window.__m.bilder++; if (leisten.length) window.__m.leiste++;
    for (const z of ziele) { const b = z.getBoundingClientRect(); if (!b.width || !b.height) continue;
      for (const l of leisten) if (Math.min(b.right, l.right) - Math.max(b.left, l.left) > 1 && Math.min(b.bottom, l.bottom) - Math.max(b.top, l.top) > 1) window.__m.verdeckt.push((z.textContent || z.type || '').trim().slice(0, 30)); }
  };
  const bild = () => { if (document.documentElement.hasAttribute('data-vor-anmeldung') || !document.querySelector('.app-header')) window.__messen(); requestAnimationFrame(bild); }; requestAnimationFrame(bild);
};
const LAGEN = [['Handy 360', { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true }], ['Tablet hoch', { viewport: { width: 800, height: 1280 }, hasTouch: true, isMobile: true }], ['Windows-Fenster', { viewport: { width: 1280, height: 720 } }]];
// ganz durchrollen: an jeder Stelle darf nichts verdeckt sein
const rollen = (p) => p.evaluate(async () => { const e = document.scrollingElement; for (let y = 0; y <= e.scrollHeight; y += 60) { scrollTo(0, y); await new Promise((r) => requestAnimationFrame(r)); window.__messen(); } const m = window.__m; return { bilder: m.bilder, leiste: m.leiste, verdeckt: [...new Set(m.verdeckt)] }; });
const leisteDa = (p) => p.waitForFunction(() => document.querySelector('#sbkim-widget')?.getBoundingClientRect().height && document.querySelector('#sbkim-rdv-btn')?.getBoundingClientRect().height, null, { timeout: 30000 });
const breit = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
try {
  for (const [name, o] of LAGEN) {
    const k = await browser.newContext(o); await k.addInitScript(MESSER); let p = await k.newPage(); p.on('dialog', (d) => d.accept());
    const tippen = async (l) => (o.hasTouch ? l.tap({ force: true, noWaitAfter: true }) : l.click({ force: true, noWaitAfter: true }));
    // 1 · sofort nach dem Start tippen
    let daneben = 0; const RUNDEN = 6;
    for (let i = 0; i < RUNDEN; i++) {
      await p.goto(url, { waitUntil: 'commit' }); const knopf = p.getByRole('button', { name: 'Zur Anmeldung' }); await knopf.waitFor({ timeout: 30000 });
      await p.waitForTimeout(i * 60); await tippen(knopf); await p.waitForSelector('form.lock-form', { timeout: 6000 }).catch(() => {});
      if (!(await p.locator('form.lock-form').count()) || (await p.evaluate(() => window.__m.klicks.includes('Leiste')))) daneben++;
    }
    ok(`${name}: ${RUNDEN} Starts, ein Tipp gleich auf „Zur Anmeldung“ führt immer zur Anmeldung`, daneben === 0, daneben + ' daneben');
    // 2 · Deckblatt: in jedem Bild, auch beim Erscheinen, und an jeder Rollstelle
    await p.goto(url); await p.getByRole('button', { name: 'Zur Anmeldung' }).scrollIntoViewIfNeeded(); await p.evaluate(() => scrollTo(0, document.scrollingElement.scrollHeight)); await leisteDa(p); await p.waitForTimeout(800);
    let m = await rollen(p); ok(`${name}: Deckblatt – Leiste und Mycel-Knopf sind da und verdecken nichts, auch nicht beim Erscheinen (${m.bilder} Bilder)`, m.leiste > 5 && m.verdeckt.length === 0, JSON.stringify(m));
    ok(`${name}: Deckblatt läuft nicht über den Rand`, await breit(p));
    // 3 · Anmeldung (Ersteinrichtung), danach Tresor anlegen
    await p.evaluate(() => { window.__m.verdeckt = []; }); await p.getByRole('button', { name: 'Zur Anmeldung' }).click(); await p.waitForSelector('form.lock-form'); await p.waitForTimeout(300);
    m = await rollen(p); ok(`${name}: Ersteinrichtung – nichts verdeckt`, m.leiste > 0 && m.verdeckt.length === 0 && await breit(p), JSON.stringify(m));
    for (const x of await p.$$('form.lock-form input[type=password]:visible')) await x.fill('probe-passwort-123');
    await p.click('form.lock-form button[type=submit]'); await p.waitForFunction(() => /Shamir/.test(document.body.innerText), null, { timeout: 60000 });
    m = await rollen(p); ok(`${name}: Schlüssel-Sicherung – nichts verdeckt`, m.verdeckt.length === 0, JSON.stringify(m));
    // 4 · nächster Start: Entsperren, mit einer Lage mitten im Bild, die der Nutzer in der App gewählt hat
    await p.evaluate(() => { for (const x of Object.keys(localStorage)) if (x.startsWith('sbkim_widget_position')) localStorage.removeItem(x); });
    await p.goto(url); await p.getByRole('button', { name: 'Zur Anmeldung' }).click(); await p.waitForSelector('form.lock-form'); await leisteDa(p); await p.waitForTimeout(300);
    m = await rollen(p); ok(`${name}: Entsperren – nichts verdeckt`, m.leiste > 0 && m.verdeckt.length === 0 && await breit(p), JSON.stringify(m));
    // 5 · nach dem Entsperren schwebt die Leiste wieder
    // Nach unten gerollt, und die Seite ist vom ersten Bild an hoch: bis zur Fußzeile (0.1.33) war sie das von selbst, jetzt ist das erste Bild nach dem Entsperren kurz leer
    // und der Browser rollt allein zurück. Darauf darf es nicht ankommen, darum gibt die Probe die Höhe vor.
    const hoch = await p.addStyleTag({ content: 'body { min-height: 3000px !important; }' });
    await p.fill('form.lock-form input[type=password]', 'probe-passwort-123'); await p.evaluate(() => scrollTo(0, 400)); const gerollt = await p.evaluate(() => Math.round(scrollY));
    await p.evaluate(() => document.querySelector('form.lock-form button[type=submit]').click()); await p.waitForSelector('.app-header', { timeout: 60000 }); await p.waitForTimeout(600);
    const s = await p.evaluate(() => ({ oben: Math.round(scrollY), marke: document.documentElement.hasAttribute('data-vor-anmeldung'), leiste: getComputedStyle(document.querySelector('#sbkim-widget')).position, body: getComputedStyle(document.body).display }));
    ok(`${name}: nach dem Entsperren schwebt die Leiste wie bisher, die Seite beginnt oben`, !s.marke && s.leiste === 'fixed' && s.body === 'block' && gerollt > 50 && s.oben === 0, JSON.stringify([gerollt, s]));
    await hoch.evaluate((x) => x.remove());
    if (process.env.FOTOS) await p.screenshot({ path: join(process.env.FOTOS, name.replace(/\W/g, '-') + '-app.png') });
    // 6 · frei in die Mitte gezogen, neu gestartet: vor der Anmeldung trotzdem nichts verdeckt, danach wieder an der gewählten Stelle
    await p.evaluate(async () => { const w = document.querySelector('#sbkim-widget'), b = w.getBoundingClientRect(), y0 = b.top + b.height / 2;
      const ev = (typ, x, y) => w.dispatchEvent(new PointerEvent(typ, { bubbles: true, pointerId: 7, clientX: x, clientY: y }));
      ev('pointerdown', b.left + 4, y0); for (let s = 1; s <= 10; s++) ev('pointermove', b.left + 4 + (24 - b.left) * s / 10, y0 + (400 - y0) * s / 10); ev('pointerup', 28, 400); await new Promise((r) => setTimeout(r, 300)); });
    const lage = () => p.evaluate(() => Math.round(document.querySelector('#sbkim-widget').getBoundingClientRect().top)); const vorher = await lage();
    await p.goto(url); await p.getByRole('button', { name: 'Zur Anmeldung' }).waitFor(); await leisteDa(p); await p.waitForTimeout(500);
    m = await rollen(p); ok(`${name}: Leiste frei gezogen – vor der Anmeldung verdeckt sie nichts`, vorher > 250 && vorher < 550 && m.verdeckt.length === 0, vorher + ' ' + JSON.stringify(m));
    if (process.env.FOTOS) { await p.screenshot({ path: join(process.env.FOTOS, name.replace(/\W/g, '-') + '-deckblatt.png') }); }
    await p.getByRole('button', { name: 'Zur Anmeldung' }).click(); await p.waitForSelector('form.lock-form');
    if (process.env.FOTOS) { await p.waitForTimeout(500); await p.evaluate(() => scrollTo(0, 0)); await p.screenshot({ path: join(process.env.FOTOS, name.replace(/\W/g, '-') + '-anmeldung.png') }); }
    await p.fill('form.lock-form input[type=password]', 'probe-passwort-123'); await p.click('form.lock-form button[type=submit]'); await p.waitForSelector('.app-header', { timeout: 60000 }); await p.waitForTimeout(600);
    ok(`${name}: danach steht sie wieder an der gewählten Stelle`, Math.abs(await lage() - vorher) < 4, vorher + ' → ' + await lage()); await k.close();
  }
} catch (e) { rot++; console.log('  ✗ ROT: Probe gestolpert — ' + String(e.message).slice(0, 700)); }
await browser.close(); server.close(); console.log(`\n— Leiste vor der Anmeldung: ${gruen} grün, ${rot} ROT —`); process.exit(rot ? 1 : 0);
