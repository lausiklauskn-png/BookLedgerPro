// tests/smoke_apps.mjs — Eingebettete Apps Workflow Calculate / Workflow Needs (Klaus 2026-10-26): echter Browser, echter
// Tresor, die byte-1:1-Kopien unter apps/ im <iframe> (gleicher Ursprung). Misst: Menü (Bild-Symbole, keine BLP-Angebote),
// App läuft eingebettet (WC/WN, Brücke aktiv, kein eigener Service Worker, Installieren-Knopf weg), Thema kommt an
// (hell/dunkel + Farbe, Akzent gemessen), Übergabe „An BookLedgerPro" ohne Sprung (Calculate-Haken → BLP-Angebotsformular
// vorbefüllt), Offline-Vorrat, Vollbild. Rückgabe 0 grün · 1 ROT · 2 nicht lauffähig.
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
try {
  await page.goto(`http://127.0.0.1:${server.address().port}/__probe.html`);
  await page.waitForFunction(() => window.__bereit === true, null, { timeout: 30000 });
  await warte(() => document.querySelector('.nav-item[data-nav="calculate"]'));
  ok('Menü: Angebotsplaner und Bedarfsanalyse mit dem Original-Bild der App, in der Gruppe Verkauf; BLP-Angebote nicht mehr im Menü', await page.evaluate(() => {
    const c = document.querySelector('.nav-item[data-nav="calculate"]'), n = document.querySelector('.nav-item[data-nav="needs"]');
    return !!c && !!n && !!c.querySelector('img.ic-img[src*="apps/calculate/icons/icon-192.png"]') && !!n.querySelector('img.ic-img[src*="apps/needs/icons/icon-192.png"]') && !document.querySelector('.nav-item[data-nav="angebote"]') && c.closest('.nav-gruppe').querySelector('.nav-gruppe-titel').textContent === 'Verkauf';
  }));
  // Calculate öffnen
  await page.click('.nav-item[data-nav="calculate"]');
  await warte(() => document.querySelector('iframe[data-app-frame="calculate"]'));
  const fc = async () => { for (let i = 0; i < 100; i++) { const f = page.frames().find((x) => /\/apps\/calculate\//.test(x.url())); if (f) return f; await page.waitForTimeout(100); } return null; };
  const frame = await fc();
  ok('Rahmen zeigt apps/calculate/index.html (gleicher Ursprung)', !!frame);
  await frame.waitForFunction(() => window.WC && window.WC.angebot && document.documentElement.getAttribute('data-blp-eingebettet') === '1', null, { timeout: 30000 }).catch(() => null);
  ok('Calculate läuft im Rahmen (WC.angebot), Brücke aktiv (data-blp-eingebettet)', await frame.evaluate(() => !!(window.WC && window.WC.angebot) && document.documentElement.getAttribute('data-blp-eingebettet') === '1' && window.__wcSprungAbfangen === true));
  ok('Rahmen-Leiste: Bild, Name „Workflow Calculate", Vollbild, Eigenes Fenster, Offline bereitlegen; „alte Angebote" ohne alte Daten versteckt', await page.evaluate(() => { const l = document.querySelector('.app-leiste'); return !!l && l.textContent.includes('Workflow Calculate') && !!l.querySelector('img.app-bild') && !!l.querySelector('[data-apps-vollbild]') && !!l.querySelector('[data-apps-fenster][target="_blank"]') && !!l.querySelector('[data-apps-offline]') && l.querySelector('[data-apps-alte-angebote]').hidden; }));
  ok('kein eigener Service Worker der App, keine Anmeldung im HTML', await frame.evaluate(() => !navigator.serviceWorker.controller && !document.documentElement.outerHTML.includes('serviceWorker.register')));
  // Thema: hell/blau → BLP-Blau (Klaus 2026-10-28: „Die Farbthemen sollen vom BookLedgerPro übernommen werden“); dann petrol/dunkel
  await frame.waitForFunction(() => document.documentElement.getAttribute('data-blp-farbe') === 'blau', null, { timeout: 10000 }).catch(() => null);
  const hell = await frame.evaluate(() => ({ theme: document.documentElement.getAttribute('data-theme'), farbe: document.documentElement.getAttribute('data-blp-farbe'), accent: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() }));
  ok('Thema kommt an: hell + blau → App hell, Akzent = BLP-Blau (#2563eb)', hell.theme === 'light' && hell.farbe === 'blau' && hell.accent.toLowerCase() === '#2563eb', JSON.stringify(hell));
  await frame.evaluate(() => { window.__marke = 'bleibt'; });
  await page.evaluate(() => window.__p.updateSettings({ theme: 'dark', themeFarbe: 'petrol' }));
  await frame.waitForFunction(() => document.documentElement.getAttribute('data-blp-farbe') === 'petrol' && !document.documentElement.hasAttribute('data-theme'), null, { timeout: 10000 }).catch(() => null);
  const dunkel = await frame.evaluate(() => ({ theme: document.documentElement.getAttribute('data-theme'), farbe: document.documentElement.getAttribute('data-blp-farbe'), accent: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() }));
  ok('Thema wechselt mit: dunkel + petrol → App dunkel, Petrol-Akzent aus blp-thema.css', dunkel.theme === null && dunkel.farbe === 'petrol' && dunkel.accent.toLowerCase() === '#2dd4bf', JSON.stringify(dunkel));
  ok('die App lädt beim Neuzeichnen der Shell NICHT neu (dauerhaftes Fenster außerhalb der Shell)', await frame.evaluate(() => window.__marke === 'bleibt') && await page.evaluate(() => document.querySelectorAll('#blp-app-frames iframe[data-app-frame="calculate"]').length === 1 && document.querySelectorAll('#content iframe').length === 0));
  await page.waitForTimeout(500);
  const lage = await page.evaluate(() => { const p = document.querySelector('[data-app-platz="calculate"]').getBoundingClientRect(), f = document.querySelector('iframe[data-app-frame="calculate"]').getBoundingClientRect(); return { p: [p.left, p.top, p.width, p.height].map(Math.round), f: [f.left, f.top, f.width, f.height].map(Math.round), d: getComputedStyle(document.querySelector('iframe[data-app-frame="calculate"]')).display }; });
  ok('das Fenster liegt genau über dem Platzhalter der Ansicht', lage.d === 'block' && lage.p.every((v, i) => Math.abs(v - lage.f[i]) <= 1) && lage.f[3] > 300, JSON.stringify(lage));
  // 23.12.2026: kein Knopf ohne Text und Bild (der Hell/Dunkel-Knopf verlor sein Zeichen, ein versteckter Knopf wurde leer angezeigt)
  const LEER = () => [...document.querySelectorAll('button, a.btn')].filter((b) => b.getBoundingClientRect().width && !b.textContent.trim() && ![...b.querySelectorAll('svg, img')].some((s) => s.getBoundingClientRect().width > 4)).map((b) => b.id || b.outerHTML.slice(0, 120));
  const leer = [...await page.evaluate(LEER), ...await frame.evaluate(LEER)]; ok('Angebotsplaner: kein leerer Knopf, weder im Rahmen noch in der App', leer.length === 0, leer.join(' | '));
  const inst = await frame.evaluate(() => { const b = document.getElementById('installieren'); return b ? getComputedStyle(b).display : 'fehlt'; });
  ok('Installieren-Knopf der App im Rahmen ausgeblendet (oder nicht gebaut)', inst === 'none' || inst === 'fehlt', inst);
  // KI-Maske (22.12.2026): was Calculate an die KI schickt, geht vorher durch die Maske von BookLedgerPro. Alle Angaben erfunden.
  const mail = 'Von: jorin@beispiel-post.test\nBetreff: Anfrage Aufkleber\n\nHallo,\nbitte 500 Aufkleber 10 x 5 cm für den Verein. Abholen wird Swantje Achterkirch.\nLieferung an: Tjark Mooskamp, Lindenweg 5, 24103 Kiel\nKundennummer: KD-4711\nKosten höchstens 600 €.\n\nViele Grüße\nJorin Dornbach';
  const PERSOENLICH = /Swantje|Achterkirch|Tjark|Mooskamp|Lindenweg|24103|Jorin|Dornbach|4711|jorin@/i;
  await warte(() => typeof window.BLP_APP_MASKE === 'function' && !window.BLP_APP_MASKE('Probe', []).fehler);
  const kiFeld = async (f, text) => {
    await f.evaluate(() => { window.__gesendet = []; window.__wcKiFetch = (u, o) => { window.__gesendet.push(o.body); return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ content: [{ type: 'text', text: '{"positionen":[],"unklar":[]}' }] }) }); }; });
    if (!await f.locator('#anfrage-text').count()) { await f.click('button[data-reiter="angebote"]'); await f.click('#anfrage-knopf'); }
    await f.fill('#anfrage-text', text); await f.click('#anfrage-lesen');
    if (!await f.locator('details[data-ki-anfrage][open]').count()) await f.click('details[data-ki-anfrage] > summary');
    await f.waitForTimeout(300);
    return f.evaluate(() => ({ text: document.querySelector('[data-ki-verdeckt]')?.textContent ?? '', hinweis: document.querySelector('details[data-ki-anfrage] .hinweis.bad')?.textContent ?? '', halt: !!document.querySelector('[data-ki-halt]') }));
  };
  const kiSenden = async (f) => {   // der Schlüssel ist erfunden; die Gegenseite ist gestellt (__wcKiFetch)
    if (await f.locator('details[data-ki-anfrage] #ki-schluessel').count()) { await f.fill('#ki-schluessel', 'sk-ant-' + 'api03-' + 'x'.repeat(95)); await f.click('#ki-schluessel-setzen'); await f.waitForTimeout(200); }
    if (await f.locator('#ki-anfrage-los').count()) await f.click('#ki-anfrage-los');
    await f.waitForTimeout(300); return f.evaluate(() => window.__gesendet.slice());
  };
  const kv = await kiFeld(frame, mail);
  ok('Calculate „Mit KI lesen“: Kunde aus BookLedgerPro, Empfänger, Anschrift, Absender und Kundennummer sind verdeckt, Menge und Ware lesbar', kv.text.includes('Betreff: Anfrage Aufkleber') && kv.text.includes('500 Aufkleber 10 x 5 cm') && !PERSOENLICH.test(kv.text) && !/600/.test(kv.text) && !kv.halt, JSON.stringify(kv));
  const raus = await kiSenden(frame);
  ok('… und genau das geht hinaus (eine Anfrage, nichts Persönliches)', raus.length === 1 && raus[0].includes('500 Aufkleber') && !PERSOENLICH.test(raus[0]), JSON.stringify(raus).slice(0, 400));
  // Rückweg (23.12.2026, Fund aus Workflow PDF Pro): was die KI in „unklar“ oder in einer verworfenen Zeile nennt, steht mit den echten Angaben da, nicht als Platzhalter
  const post = async (text) => { await kiFeld(frame, text); await frame.evaluate(() => { window.__wcKiFetch = (u, o) => { window.__gesendet.push(o.body); const t = JSON.parse(o.body).messages[0].content, wo = (/Anschrift: (⟦[^⟧]+⟧)/.exec(t) || [])[1] || 'FEHLT', wer = (/Abholen wird (⟦[^⟧]+⟧)/.exec(t) || [])[1] || 'FEHLT';
    return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ content: [{ type: 'text', text: JSON.stringify({ positionen: [{ vorlage: 'gibt-es-nicht', menge: 500, zitat: 'Abholen wird ' + wer }], unklar: ['Liefern an ' + wo + '?', 'x'.repeat(5)] }) }] }) }); }; });
    await kiSenden(frame); await frame.waitForSelector('[data-ki-anfrage-ergebnis]', { timeout: 5000 }).catch(() => null); return frame.evaluate(() => document.querySelector('[data-ki-anfrage-ergebnis]')?.textContent ?? ''); };
  for (const n of [1, 2]) { const e = await post(`bitte 500 Aufkleber, Anfrage ${n}\nAnschrift: Lindenweg 4a, 20415 Tönning\nAbholen wird Swantje Achterkirch.`);
    ok(`Antwort der KI, ${n}. Anfrage: Anschrift und Name stehen echt da, kein Platzhalter`, e.includes('Liefern an Lindenweg 4a, 20415 Tönning?') && e.includes('Swantje Achterkirch') && !/[⟦⟧]|\[\[/.test(e), e); }
  // Übernommene Position: das Zitat steht mit den echten Angaben in der Meldung, und im Speicher der App liegt nirgends ein Platzhalter
  await kiFeld(frame, 'Betreff: Anfrage Aufkleber\n\nbitte 500 Aufkleber an Swantje Achterkirch, Lindenweg 4a, 20415 Tönning');
  await frame.evaluate(() => { window.__wcKiFetch = (u, o) => { const t = JSON.parse(o.body).messages[0].content, v = JSON.parse(/Produktvorlagen:\n(\[.*\])\n/.exec(t)[1]), zeile = /bitte 500 Aufkleber an .*/.exec(t)[0]; window.__zitat = zeile;
    return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ content: [{ type: 'text', text: JSON.stringify({ positionen: [{ vorlage: v[0].id, menge: 500, zitat: zeile }], unklar: ['Liefern an ' + zeile.slice(24) + '?'] }) }] }) }); }; });
  await kiSenden(frame); await frame.waitForSelector('[data-ki-anfrage-ergebnis="1"]', { timeout: 5000 }).catch(() => null); const zitat = await frame.evaluate(() => window.__zitat || '');
  await frame.click('#anfrage-ohne-basis, #anfrage-erzeugen'); await frame.waitForTimeout(600);
  const lager = await frame.evaluate(async () => { const aus = []; for (const d of await indexedDB.databases()) { const db = await new Promise((r) => { const o = indexedDB.open(d.name); o.onsuccess = () => r(o.result); o.onerror = () => r(null); }); if (!db) continue; for (const s of db.objectStoreNames) aus.push(d.name + '/' + s + ' ' + JSON.stringify(await new Promise((r) => { const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => r(q.result); q.onerror = () => r('?'); }))); db.close(); }
    return { db: aus.filter((x) => /^WorkflowCalculate/.test(x)).join('\n'), ls: JSON.stringify({ ...localStorage }), seite: document.body.innerText }; });
  ok('übernommene KI-Position: hinaus ging nur der Platzhalter, die Meldung zeigt die echte Anschrift', /⟦B_\w+-\d+⟧/.test(zitat) && !PERSOENLICH.test(zitat) && lager.seite.includes('Swantje Achterkirch, Lindenweg 4a') && !/⟦/.test(lager.seite), zitat + ' | ' + (/.{0,80}⟦.{0,80}/.exec(lager.seite) || [lager.seite.slice(0, 300)])[0]);
  ok('… und gespeichert ist das neue Angebot ohne jeden Platzhalter', /"menge":500/.test(lager.db) && /Aus Anfrage/.test(lager.db) && !/⟦|\[\[[A-Z]/.test(lager.db + lager.ls), (/.{0,80}(?:⟦|\[\[[A-Z]).{0,80}/.exec(lager.db + lager.ls) || ['kein Platzhalter, aber Angebot fehlt'])[0]);
  const kat = await frame.evaluate(() => { const g = []; const f = (u, o) => { g.push(o.body); return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ content: [] }) }); };
    const K = WC.kiAnfrage, k = { vorlagen: [{ id: 'v1', name: 'Schild Mooskamp', titelVorgabe: 'Schild Swantje Achterkirch' }, { id: 'v2', name: 'Banner Frontlit' }], materialien: [], verfahren: [] };
    return K.rufen('x', K.anfrage('500 Banner', k), f).then(() => ({ body: g[0], alt: k.vorlagen[0].name, info: WC.recherche.auftragsText(WC.recherche.auftragsInfo({ name: 'Schild Swantje Achterkirch', slots: [] }, { menge: 2 }, k)) })); });
  ok('Vorlagennamen in der Anfrage und die Preis-Recherche ohne Kunden, Ware lesbar, der Katalog selbst unverändert', kat.body.includes('Banner Frontlit') && kat.body.includes('Schild') && !/Mooskamp|Swantje|Achterkirch/.test(kat.body + kat.info) && kat.alt === 'Schild Mooskamp' && kat.info.includes('Schild'), JSON.stringify(kat).slice(-300));
  const rueck = await frame.evaluate(() => { const v = WC.kiAnfrage.vorbereiten('x', { betreff: '', text: 'Abholen wird Swantje Achterkirch.', absender: { name: '' }, kunde: null }, [], {}); return { text: v.text, zurueck: SbkimPseudonym.rehydrate(v.text, v.map) }; });
  ok('Platzhalter werden auf dem Gerät zurückgesetzt', /⟦B_\w+-1⟧/.test(rueck.text) && rueck.zurueck === 'Abholen wird Swantje Achterkirch.', JSON.stringify(rueck));
  const auch = await frame.evaluate(() => { const an = { betreff: '', text: '12 Schilder, Farbe wie bei quittentor, Rückfragen an Li oder Linie 4.', absender: { name: '' }, kunde: null }, v = (o) => WC.kiAnfrage.vorbereiten('x', an, [], o), a = v({}), b = v({ auch: 'quittentor' }), c = v({ auch: 'quittentor, Li' }); return { ohne: a.text, mit: b.text, zurueck: SbkimPseudonym.rehydrate(b.text, b.map) === an.text, kurz: c.text, leck: b.leck || c.fehler || '' }; });
  ok('„Diese Angaben auch verdecken“ wirkt auch hier, mit Rückweg (0.1.40)', /quittentor/.test(auch.ohne) && !/quittentor/.test(auch.mit) && /12 Schilder, Farbe wie bei ⟦/.test(auch.mit) && auch.zurueck && !auch.leck && !/quittentor|an Li /.test(auch.kurz), JSON.stringify(auch));
  const fremd = await kiFeld(frame, 'Hello, please send 500 stickers to our office. The invoice should be addressed to the company and delivered with the order next week.');
  ok('fremdsprachige Anfrage hält einmal an', fremd.halt, JSON.stringify(fremd));
  await page.evaluate(() => { window.__maske = window.BLP_APP_MASKE; delete window.BLP_APP_MASKE; });
  const ohneM = await kiFeld(frame, mail);
  ok('ohne die Maske von BookLedgerPro geht nichts hinaus, mit Satz', !ohneM.text && /Es geht nichts hinaus/.test(ohneM.hinweis) && !(await kiSenden(frame)).length, JSON.stringify(ohneM));
  await page.evaluate(() => { window.BLP_APP_MASKE = window.__maske; });
  const eigen = await browser.newPage(); await eigen.goto(`http://127.0.0.1:${server.address().port}/apps/calculate/index.html`); await eigen.waitForFunction(() => window.WC && window.WC.kiAnfrage);
  const ei = await kiFeld(eigen.mainFrame(), mail);
  ok('im eigenen Fenster (ohne Stammdaten) geht nichts hinaus, mit Satz', !ei.text && /im eigenen fenster/i.test(ei.hinweis) && !(await kiSenden(eigen.mainFrame())).length, JSON.stringify(ei)); await eigen.close();
  // Übergabe ohne Sprung: Calculates Haken → BLP-Angebotsformular
  const nutz = b64u({ v: 1, quelle: 'workflow-calculate', modus: 'angebot', titel: 'Banner 2 m', kundeName: 'Muster GmbH', auftragNr: '', angebotsNr: 'AN-2026-0001', positionen: [{ beschreibung: 'Banner', menge: 2, einzelpreisCent: 5000, ustSatz: 19 }] });
  await frame.evaluate((u) => { window.__wcSprung = u; }, 'https://lausiklauskn-png.github.io/BookLedgerPro/?uebernahme=' + nutz);
  await warte(() => window.__p.getRoute() === 'angebote' && window.__blpAppsUebernahme && window.__blpAppsUebernahme.ok === true);
  await warte(() => document.querySelector('#content') && ([...document.querySelectorAll('#content input')].some((i) => i.value === 'Banner 2 m') || document.querySelector('#content').textContent.includes('Banner 2 m')));
  ok('„An BookLedgerPro" in Calculate bleibt im Rahmen (kein Sprung) und öffnet BLPs Angebotsformular vorbefüllt', await page.evaluate(() => window.__p.getRoute() === 'angebote' && window.__blpAppsUebernahme && window.__blpAppsUebernahme.app === 'calculate' && getComputedStyle(document.querySelector('iframe[data-app-frame="calculate"]')).display === 'none' && ([...document.querySelectorAll('#content input')].some((i) => i.value === 'Banner 2 m') || document.querySelector('#content').textContent.includes('Banner 2 m'))), JSON.stringify(await page.evaluate(() => ({ route: window.__p.getRoute(), ueb: window.__blpAppsUebernahme || null, inhalt: document.querySelector('#content').textContent.slice(0, 160) }))) + ' | Haken: ' + JSON.stringify(await frame.evaluate(() => { const d = Object.getOwnPropertyDescriptor(window, '__wcSprung'); return { set: !!(d && d.set), abfangen: window.__wcSprungAbfangen }; })));
  ok('die Seite selbst blieb BookLedgerPro (keine Navigation nach github.io)', page.url().includes('127.0.0.1'));
  // Needs
  await page.evaluate(() => window.__p.navigate('needs'));
  await warte(() => document.querySelector('iframe[data-app-frame="needs"]'));
  const fn = async () => { for (let i = 0; i < 100; i++) { const f = page.frames().find((x) => /\/apps\/needs\//.test(x.url())); if (f) return f; await page.waitForTimeout(100); } return null; };
  const frameN = await fn();
  await frameN.waitForFunction(() => window.WN && window.WN.bedarf && document.documentElement.getAttribute('data-blp-farbe') === 'petrol', null, { timeout: 30000 }).catch(() => null);
  ok('Needs läuft im Rahmen (WN.bedarf), Brücke aktiv, Thema petrol/dunkel angekommen', await frameN.evaluate(() => !!(window.WN && window.WN.bedarf) && document.documentElement.getAttribute('data-blp-eingebettet') === '1' && document.documentElement.getAttribute('data-blp-farbe') === 'petrol'), JSON.stringify(await frameN.evaluate(() => ({ wn: !!window.WN, bedarf: !!(window.WN && window.WN.bedarf), ein: document.documentElement.getAttribute('data-blp-eingebettet'), farbe: document.documentElement.getAttribute('data-blp-farbe') }))));
  { const l = [...await page.evaluate(LEER), ...await frameN.evaluate(LEER)]; ok('Bedarfsanalyse: kein leerer Knopf', l.length === 0, l.join(' | ')); }
  ok('Needs behält Bilder/Emojis und Namen (erkennbar)', await frameN.evaluate(() => document.body.textContent.includes('Workflow Bedarfsanalyse') && !!document.querySelector('img[src*="icon-192"]')));
  ok('Seitenwechsel: Calculate-Fenster bleibt geladen (nur verborgen), Needs-Fenster sichtbar', await page.evaluate(() => getComputedStyle(document.querySelector('iframe[data-app-frame="calculate"]')).display === 'none' && getComputedStyle(document.querySelector('iframe[data-app-frame="needs"]')).display === 'block') && await frame.evaluate(() => window.__marke === 'bleibt'));
  // D22: Übergabe aus Needs über denselben Haken; der Calculate-Entwurf („Banner 2 m") ist noch offen → Positionen werden ANGEHÄNGT
  const nutzN = b64u({ v: 1, quelle: 'workflow-needs', modus: 'angebot', titel: 'Kundenportal', kundeName: 'Muster GmbH', auftragNr: '', angebotsNr: 'AN-2026-0007', positionen: [{ beschreibung: 'Kundenkonto mit Anmeldung', menge: 1, einzelpreisCent: 120000, ustSatz: 19 }, { beschreibung: 'Bestellübersicht', menge: 1, einzelpreisCent: 80000, ustSatz: 19 }] });
  await page.evaluate(() => { window.__blpAppsUebernahme = null; });
  await frameN.evaluate((u) => { window.__wnSprung = u; }, 'https://lausiklauskn-png.github.io/BookLedgerPro/?uebernahme=' + nutzN);
  await warte(() => window.__p.getRoute() === 'angebote' && window.__blpAppsUebernahme && window.__blpAppsUebernahme.app === 'needs' && window.__blpAppsUebernahme.ok === true);
  await warte(() => document.querySelector('#content') && document.querySelector('#content').textContent.includes('Bestellübersicht'));
  const anh = await page.evaluate(() => { const c = document.querySelector('#content'); const txt = c.textContent; return { banner: /angehängt/.test(txt) && /2 Position/.test(txt), alt: txt.includes('Banner'), neu: txt.includes('Kundenkonto mit Anmeldung') && txt.includes('Bestellübersicht'), knopf: !!c.querySelector('[data-uebernahme-neu]'), titel: [...c.querySelectorAll('input')].some((i) => i.value === 'Banner 2 m') }; });
  ok('„An BookLedgerPro" in Needs bleibt im Rahmen und hängt die Positionen an den offenen Calculate-Entwurf an (Banner bleibt, Titel bleibt, Banner sagt es)', anh.banner && anh.alt && anh.neu && anh.knopf && anh.titel, JSON.stringify(anh));
  await page.click('[data-uebernahme-neu]');
  await warte(() => document.querySelector('#content') && !document.querySelector('#content').textContent.includes('Banner') && document.querySelector('#content').textContent.includes('Bestellübersicht'));
  ok('„Stattdessen als neuen Entwurf": nur die Needs-Positionen, Titel „Kundenportal", kein Banner mehr', await page.evaluate(() => { const c = document.querySelector('#content'); return !c.textContent.includes('Banner') && c.textContent.includes('Kundenkonto mit Anmeldung') && [...c.querySelectorAll('input')].some((i) => i.value === 'Kundenportal') && !c.querySelector('[data-uebernahme-neu]'); }));
  ok('die Seite blieb BookLedgerPro', page.url().includes('127.0.0.1'));
  await page.evaluate(() => window.__p.navigate('needs'));
  await warte(() => document.querySelector('iframe[data-app-frame="needs"]') && getComputedStyle(document.querySelector('iframe[data-app-frame="needs"]')).display !== 'none');
  // Offline bereitlegen (Vorrat blpr-apps-2)
  await page.click('[data-apps-offline]');
  await warte(() => /Offline bereit: \d+ Dateien/.test(document.querySelector('[data-apps-offline-stand]').textContent), null, 60000);
  const vorrat = await page.evaluate(async () => { const hat = await caches.has('blpr-apps-2'); const n = hat ? (await (await caches.open('blpr-apps-2')).keys()).length : 0; return { hat, n, text: document.querySelector('[data-apps-offline-stand]').textContent }; });
  // Zahl aus HERKUNFT.json, nicht festgenagelt (Needs wuchs am 2026-11-15 von 6x auf 82 Dateien)
  const needsZahl = Object.keys(JSON.parse(await readFile(join(WURZEL, 'apps/HERKUNFT.json'), 'utf8')).apps.needs.dateien).length;
  ok('„Offline bereitlegen" legt alle Needs-Dateien in den Vorrat blpr-apps-2 (aus HERKUNFT.json: ' + needsZahl + ')', vorrat.hat && needsZahl > 50 && vorrat.n >= needsZahl && vorrat.text.includes('Offline bereit: ' + needsZahl + ' Dateien'), JSON.stringify(vorrat));
  // Vollbild
  await page.click('[data-apps-vollbild]');
  ok('Vollbild: Rahmen liegt über der ganzen Seite, das Fenster folgt', await page.evaluate(() => { const r = document.querySelector('.app-rahmen'); const b = r.getBoundingClientRect(); const f = document.querySelector('iframe[data-app-frame="needs"]').getBoundingClientRect(); return r.classList.contains('vollbild') && Math.round(b.width) === window.innerWidth && Math.round(b.height) === window.innerHeight && f.width > window.innerWidth - 20 && f.height > window.innerHeight * 0.8; }));
  await page.click('[data-apps-vollbild]');
  ok('… und zurück', await page.evaluate(() => !document.querySelector('.app-rahmen').classList.contains('vollbild')));
  ok('keine Skriptfehler auf der Seite', fehler.length === 0, fehler.join(' | ').slice(0, 300));
} catch (e) {
  rot++; console.log('  ✗ ROT: Probe gestolpert — ' + (e && e.message || e) + '\n  Seitenfehler: ' + fehler.join(' | ').slice(0, 600));
} finally {
  await browser.close(); server.close();
}
console.log(`\n${gruen} grün · ${rot} ROT`);
process.exit(rot ? 1 : 0);
