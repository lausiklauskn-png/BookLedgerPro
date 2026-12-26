// tests/smoke_rechtliches.mjs — Impressum, Datenschutz, Haftung, Lizenz stehen in den Einstellungen, es gibt keine Fußzeile (Klaus 23.12.2026).
// Echte index.html mit echtem Service Worker und echtem Tresor bei 360 px: vor der Anmeldung eine kleine Zeile, danach in keiner Ansicht eine
// Fußzeile, der letzte Knopf jeder Seite steht frei, alles öffnet sich auch ohne Netz und ohne den Tresor zu sperren; Angebotsplaner und
// Bedarfsanalyse im Rahmen und im eigenen Fenster. ⚠ Kein echtes Gerät. BLP_WURZEL = andere Kopie (Gegenprobe), FOTOS = Ordner für Bilder.
// Rückgabe 0 grün · 1 ROT · 2 nicht lauffähig.
import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { existsSync } from 'node:fs';
import { join, extname, resolve, dirname } from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const HIER = join(dirname(fileURLToPath(import.meta.url)), '..'), W = resolve(process.env.BLP_WURZEL || HIER), require = createRequire(import.meta.url);
let pw; try { pw = require('playwright-core'); } catch { try { pw = require('playwright'); } catch { console.log('nicht lauffähig: playwright(-core) fehlt'); process.exit(2); } }
let gruen = 0, rot = 0; const ok = (n, w, i) => { if (w) { gruen++; console.log('  ✓ ' + n); } else { rot++; console.log('  ✗ ROT: ' + n + '  — ' + String(i ?? '').slice(0, 600)); } };
const TYP = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
let ohneNetz = false;   // setOffline erreicht je nach Playwright-Fassung den Service Worker nicht (CI 23.12.2026): dann antwortet auch der Server nicht
const server = createServer(async (q, r) => {
  if (ohneNetz) { q.socket.destroy(); return; }
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  let d = join(W, p); if (!d.startsWith(W)) { r.writeHead(403); return r.end(); }
  if (p.startsWith('/assets/discovery/') && !existsSync(d)) d = join(HIER, p);   // Wegwerf-Kopien lassen den großen Ordner weg; ohne ihn wird der Worker nie fertig
  try { const b = await readFile(d); r.writeHead(200, { 'content-type': TYP[extname(d)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); }
});
await new Promise((f) => server.listen(0, '127.0.0.1', f)); const url = `http://127.0.0.1:${server.address().port}/`;
const chrom = ['/opt/pw-browsers/chromium', process.env.CHROMIUM].find((p) => p && existsSync(p));
let browser; try { browser = await pw.chromium.launch({ ...(chrom ? { executablePath: chrom } : {}), args: ['--no-sandbox'] }); } catch (e) { console.log('nicht lauffähig: Chromium startet nicht — ' + e.message); process.exit(2); }

const ANSICHTEN = ['dashboard', 'journal', 'documents', 'accounts', 'reports', 'berichte', 'steuer', 'kassenbuch', 'payables', 'orders', 'angebote', 'customers', 'employees', 'lohn', 'anlagen', 'nachkalkulation', 'sbkimsuche', 'network', 'safebox', 'selbsttest', 'anleitung', 'legal', 'about', 'settings'];
const PW = 'probe-passwort-123';
const k = await browser.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true }); const p = await k.newPage(); p.on('dialog', (d) => d.accept());
// Lädt die Seite von selbst neu, soll die rote Zeile sagen, wann und wohin (CI 25.12.2026: einmal „Execution context was destroyed“, hier nicht nachzustellen)
const wechsel = []; let ansicht = 'Start'; p.on('framenavigated', (f) => { if (f === p.mainFrame()) wechsel.push(`${new Date().toISOString().slice(14, 23)} ${ansicht} → ${f.url()}`); }); p.on('crash', () => wechsel.push('Seite abgestürzt in ' + ansicht)); p.on('pageerror', (e) => wechsel.push('Fehler in ' + ansicht + ': ' + e.message));
const foto = async (n) => { if (process.env.FOTOS) await p.screenshot({ path: join(process.env.FOTOS, n + '.png') }); };
const ende = () => p.evaluate(async () => { for (let i = 0; i < 4; i++) { scrollTo(0, document.scrollingElement.scrollHeight); await new Promise((r) => setTimeout(r, 60)); } });
// Fußzeile = <footer> oder die alte Marke, ganz gleich wo
const fuss = (wo = p) => wo.evaluate(() => [...document.querySelectorAll('footer, .fp-badge-wrap, .app-fuss')].filter((x) => x.getBoundingClientRect().height).map((x) => x.className || x.tagName));
// Bedienbares, das am Seitenende unter Lampenleiste oder Mycel-Knopf liegt
const verdeckt = () => p.evaluate(() => {
  const L = '#sbkim-widget, #sbkim-rdv-btn', leisten = [...document.querySelectorAll(L)].map((x) => x.getBoundingClientRect()).filter((r) => r.height);
  const aus = leisten.length < 2 ? ['Leiste fehlt'] : [];
  for (const z of document.querySelectorAll('#app-root :is(button, a[href], input, select, textarea, summary)')) { const b = z.getBoundingClientRect(); if (!b.width || !b.height || z.closest('.app-nav')) continue;
    for (const l of leisten) if (Math.min(b.right, l.right) - Math.max(b.left, l.left) > 1 && Math.min(b.bottom, l.bottom) - Math.max(b.top, l.top) > 1) aus.push((z.textContent || z.type).trim().slice(0, 30)); }
  return aus;
});
const zeile = async (name) => {
  await p.waitForFunction(() => document.querySelector('#sbkim-widget')?.getBoundingClientRect().height && document.querySelector('#sbkim-rdv-btn')?.getBoundingClientRect().height, null, { timeout: 30000 }); await ende();
  const m = await p.evaluate(() => [...document.querySelectorAll('[data-recht-zeile] a')].map((a) => { const b = a.getBoundingClientRect(), t = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
    return { name: a.textContent, h: Math.round(b.height), schrift: parseFloat(getComputedStyle(a).fontSize), frei: t === a, drin: b.top >= 0 && b.bottom <= innerHeight, fest: getComputedStyle(a.parentElement).position }; }));
  ok(`${name}: klein „Impressum · Datenschutz“, Tippfläche mindestens 44 px, frei`, m.map((x) => x.name).join() === 'Impressum,Datenschutz' && m.every((x) => x.h >= 44 && x.schrift <= 13 && x.frei && x.drin && x.fest === 'static'), JSON.stringify(m));
  const f = await fuss(), v = await verdeckt(); ok(`${name}: keine Fußzeile, nichts verdeckt`, !f.length && !v.length, JSON.stringify([f, v]));
};
// Öffnen, lesen, schließen
const lesen = async (sel) => {
  await p.locator(sel).tap(); await p.waitForSelector('[data-rechtsseite]', { timeout: 5000 });
  const f = await (await p.$('[data-rechtsseite] iframe'))?.contentFrame();
  if (f) await f.waitForFunction(() => document.readyState === 'complete' && document.body.innerText.length > 200, null, { timeout: 8000 }).catch(() => {});
  else await p.waitForFunction(() => document.querySelector('.recht-text')?.textContent.length > 5, null, { timeout: 8000 }).catch(() => {});
  await p.waitForTimeout(120);
  return { rahmen: f, text: f ? await f.evaluate(() => document.body.innerText) : await p.locator('.recht-text').textContent() };
};
const zu = async (wie) => { if (wie === 'zurueck') await p.goBack().catch(() => {}); else if (wie === 'esc') await p.keyboard.press('Escape'); else await p.locator('[data-recht-zu]').tap(); await p.waitForTimeout(250); return (await p.locator('[data-rechtsseite]').count()) === 0; };

try {
  // A · vor der Anmeldung
  await p.goto(url); await p.getByRole('button', { name: 'Zur Anmeldung' }).waitFor(); await zeile('Deckblatt'); await foto('1-deckblatt');
  let l = await lesen('[data-recht=impressum]'); await foto('1b-impressum');
  ok('Deckblatt: Impressum öffnet sich im Rahmen, ohne Weg, der die App im Rahmen lädt', /Angaben gemäß § 5 DDG/.test(l.text) && !/← BookLedgerPro/.test(l.text), l.text.slice(0, 200));
  ok('… mit der Zurück-Taste wieder zu, das Deckblatt steht noch', await zu('zurueck') && await p.getByRole('button', { name: 'Zur Anmeldung' }).count() === 1);
  await p.getByRole('button', { name: 'Zur Anmeldung' }).tap(); await p.waitForSelector('form.lock-form'); await zeile('Ersteinrichtung'); await foto('2-ersteinrichtung');
  for (const x of await p.$$('form.lock-form input[type=password]:visible')) await x.fill(PW);
  l = await lesen('[data-recht=datenschutz]'); ok('Ersteinrichtung: Datenschutz öffnet sich, die Eingabe bleibt stehen', /Was diese App nicht tut/.test(l.text) && await zu() && await p.locator('form.lock-form input[type=password]').first().inputValue() === PW);
  await p.click('form.lock-form button[type=submit]'); await p.waitForFunction(() => /Shamir/.test(document.body.innerText), null, { timeout: 60000 });
  for (let i = 0; i < 120 && !(await p.evaluate(async () => !!(await caches.match('./src/ui/shell.js')))); i++) await p.waitForTimeout(500);
  await p.goto(url); await p.getByRole('button', { name: 'Zur Anmeldung' }).tap(); await p.waitForSelector('form.lock-form'); await zeile('Anmeldung'); await foto('3-anmeldung');
  await p.fill('form.lock-form input[type=password]', PW); await p.click('form.lock-form button[type=submit]'); await p.waitForSelector('.app-header', { timeout: 60000 }); await p.waitForTimeout(800);

  // B · jede Ansicht: keine Fußzeile, letzter Knopf frei
  const mitFuss = {}, unten = {}, zeilen = {};
  for (const a of ANSICHTEN) {
    ansicht = a; await p.evaluate(async (x) => { (await import('./src/state.js')).navigate(x); }, a); await p.waitForTimeout(350); await ende();
    const f = await fuss(), v = await verdeckt(); if (f.length) mitFuss[a] = f; if (v.length) unten[a] = v; if (await p.locator('[data-recht-zeile]').count()) zeilen[a] = 1;
    if (a === 'dashboard') await foto('4-uebersicht');
  }
  ok(`${ANSICHTEN.length} Ansichten bei 360 px: keine Fußzeile`, !Object.keys(mitFuss).length && !Object.keys(zeilen).length, JSON.stringify([mitFuss, zeilen]));
  ok('… und am Seitenende liegt nichts Bedienbares unter Lampenleiste oder Mycel-Knopf', !Object.keys(unten).length, JSON.stringify(unten));

  // C · Einstellungen, ohne Netz
  await foto('5-einstellungen'); await k.setOffline(true); ohneNetz = true; server.closeAllConnections?.();
  const da = await p.evaluate(() => { const s = document.querySelector('[data-einstellungen] [data-rechtliches]'); return { namen: [...(s?.querySelectorAll('[data-recht]') || [])].map((x) => x.textContent.replace(/\u00ad/g, '')), markt: s?.querySelector('[data-marktplatz]')?.href, urheber: /© 2026/.test(s?.innerText || ''), danach: [...document.querySelectorAll('[data-einstellungen] > *')].slice([...document.querySelectorAll('[data-einstellungen] > *')].indexOf(s) + 1).map((x) => x.id) }; });
  ok('Einstellungen, ganz unten: Impressum, Datenschutz, Haftungsausschluss, Lizenz, Sicherheit, „Mehr Werkzeuge“, Copyright', da.namen.join() === 'Impressum,Datenschutz,Haftungsausschluss,Lizenz,Sicherheit' && da.markt === 'https://family-projekt.de/' && da.urheber && da.danach.every((x) => /^installieren/.test(x)), JSON.stringify(da));
  const ERWARTET = { impressum: /Angaben gemäß § 5 DDG/, datenschutz: /Was diese App nicht tut/, haftung: /Haftungsausschluss/, lizenz: /Nutzungslizenz/, sicherheit: /Mycel/ }, SCHLUSS = ['knopf', 'zurueck', 'esc', 'knopf', 'zurueck']; let i = 0;
  for (const [art, muster] of Object.entries(ERWARTET)) {
    l = await lesen(`[data-rechtliches] [data-recht=${art}]`);
    if (art === 'lizenz') await foto('5b-lizenz');
    const obenauf = art !== 'haftung' || await l.rahmen.evaluate(() => { const y = document.getElementById('haftungsausschluss').getBoundingClientRect().top; return y >= -2 && y < innerHeight / 2; });
    const schwebt = await p.evaluate(() => [...document.querySelectorAll('#sbkim-widget, #sbkim-rdv-btn')].some((x) => getComputedStyle(x).visibility !== 'hidden'));
    const zuJa = await zu(SCHLUSS[i++]);
    ok(`ohne Netz: „${art}“ öffnet sich, nichts schwebt darüber, danach steht die App offen da`, muster.test(l.text) && obenauf && !schwebt && zuJa && await p.locator('[data-einstellungen]').count() === 1, JSON.stringify([l.text.slice(0, 80), obenauf, schwebt, zuJa]));
  }
  // Verweis innerhalb des Rahmens: bleibt im Rahmen, ein Tipp auf „Zurück“ genügt
  l = await lesen('[data-rechtliches] [data-recht=datenschutz]'); await l.rahmen.locator('main a[href="impressum.html"]').first().tap(); await p.waitForTimeout(500);
  const f2 = await (await p.$('[data-rechtsseite] iframe')).contentFrame();
  ok('Datenschutz → Impressum bleibt im Rahmen, einmal Zurück schließt', /Angaben gemäß/.test(await f2.evaluate(() => document.body.innerText)) && /Impressum/.test(await p.locator('.verbund-titel').textContent()) && await zu('zurueck') && await p.locator('[data-einstellungen]').count() === 1);
  await k.setOffline(false); ohneNetz = false;

  // D · Angebotsplaner und Bedarfsanalyse
  for (const a of ['calculate', 'needs']) {
    await p.evaluate(async (x) => { (await import('./src/state.js')).navigate(x); }, a); await p.waitForTimeout(2500);
    const r = p.frames().find((x) => x.url().includes(`/apps/${a}/`));
    await r.evaluate(() => { document.querySelector('[data-reiter="einstellungen"]:not(#inhalt)').click(); }); await p.waitForTimeout(500);
    const m = await r.evaluate(async () => { const e = document.scrollingElement; for (let i = 0; i < 4; i++) { e.scrollTop = e.scrollHeight; await new Promise((f) => setTimeout(f, 60)); }
      const s = document.querySelector('#inhalt [data-blp-recht]'); return { links: [...(s?.querySelectorAll('a') || [])].map((x) => x.getAttribute('href')), letztes: s === [...document.querySelectorAll('#inhalt > *')].filter((x) => !/^installieren/.test(x.id)).pop() }; });
    const f = await fuss(r); await foto('6-' + a);
    ok(`${a} im Rahmen: keine Fußzeile, Impressum und Datenschutz unten in den Einstellungen`, !f.length && m.links.join() === 'impressum.html,datenschutz.html' && m.letztes, JSON.stringify([f, m]));
    const frei = () => p.evaluate((x) => { const rahmen = [...document.querySelectorAll('.app-frame')].find((q) => q.src.includes(x)), o = rahmen.getBoundingClientRect(), my = document.querySelector('#sbkim-rdv-btn').getBoundingClientRect(), le = document.querySelector('#sbkim-widget').getBoundingClientRect();
      return [...rahmen.contentDocument.querySelectorAll('[data-blp-recht] a')].every((z) => { const b = z.getBoundingClientRect(); return b.height && [my, le].every((q) => o.top + b.bottom <= q.top + 1 || o.left + b.right <= q.left || o.left + b.left >= q.right); }); }, a);
    ok(`${a} im Rahmen: die letzten Knöpfe liegen nicht unter dem Mycel-Knopf`, await frei());
    await p.locator('[data-apps-vollbild]').tap(); await p.waitForTimeout(700); await r.evaluate(async () => { const e = document.scrollingElement; for (let i = 0; i < 4; i++) { e.scrollTop = e.scrollHeight; await new Promise((f) => setTimeout(f, 60)); } });
    await foto('7-vollbild-' + a); const v = await frei(); await p.locator('[data-apps-vollbild]').tap(); await p.waitForTimeout(700);
    ok(`${a} im Vollbild: ebenso frei, kein Installieren-Knopf der App`, v && !(await r.evaluate(() => [...document.querySelectorAll('[id^=installieren]')].some((x) => x.getBoundingClientRect().height))));
    await r.evaluate(() => { document.querySelector('[data-reiter]:not(#inhalt):not([data-reiter="einstellungen"])').click(); document.querySelector('[data-reiter="einstellungen"]:not(#inhalt)').click(); }); await p.waitForTimeout(200);
    ok(`${a}: nach dem Wechsel der Reiter wieder genau einmal da`, await r.evaluate(() => document.querySelectorAll('[data-blp-recht]').length) === 1);
    const q = await k.newPage(); await q.goto(url + `apps/${a}/index.html`); await q.waitForTimeout(1500); await q.evaluate(() => { document.querySelector('[data-reiter="einstellungen"]:not(#inhalt)').click(); }); await q.waitForTimeout(300);
    const eigen = [await fuss(q), await q.evaluate(() => document.querySelectorAll('[data-blp-recht] a').length)];
    await q.locator('[data-blp-recht] a').first().click().catch(() => {}); await q.waitForLoadState();
    ok(`${a} im eigenen Fenster: ebenso, das Impressum öffnet sich`, !eigen[0].length && eigen[1] === 2 && /Haftungsausschluss/.test(await q.evaluate(() => document.body.innerText)), JSON.stringify(eigen)); await q.close();
  }
} catch (e) { ok('Ablauf ohne Abbruch', false, e.stack + '\n    Seitenwechsel: ' + wechsel.join(' · ')); await foto('abbruch'); }
await browser.close(); server.close(); server.closeAllConnections?.();
console.log(`\n${rot ? 'ROT' : 'GRÜN'} — ${gruen} grün, ${rot} rot`); process.exit(rot ? 1 : 0);
