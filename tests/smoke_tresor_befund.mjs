// tests/smoke_tresor_befund.mjs — unlesbares Inhaltsverzeichnis im Pro-Tresor wird gezeigt, nie still (26.12.2026, Pflicht-Probe des Tresor-Pakets).
//   node tests/smoke_tresor_befund.mjs        (Chromium + playwright(-core) aus der Umgebung)
// Echt: Web-App-Module, App-Tresor (IndexedDB), native/blp-native.js, src/ui/tresorBefund.js, Ausgang und Beleg. GESTELLT: die Brücke BlpTresor mit einem
// halben neuesten Stand. Dass Java wirklich heilt, den Hinweis in jede Antwort legt und beim erneuten Senden nichts verdoppelt, prüfen
// windows/engine/tests/EngineTests.java (halberStand) und im Emulator NativeTresorBefundTest. Nur erfundene Daten. 0 grün · 1 ROT · 2 nicht lauffähig.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, extname, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const WURZEL = resolve(process.env.BLP_WURZEL || join(dirname(fileURLToPath(import.meta.url)), '..'));
if (!existsSync(join(WURZEL, 'native/blp-native.js'))) { console.log('übersprungen: nur in der Pro-App (kein native/blp-native.js)'); process.exit(0); }
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright-core'); } catch { try { pw = require('playwright'); } catch { console.log('nicht lauffähig: playwright(-core) fehlt'); process.exit(2); } }
const CHROMIUM = [process.env.CHROMIUM, '/opt/pw-browsers/chromium'].find((p) => p && existsSync(p));
let gruen = 0, rot = 0;
const ok = (name, cond, info) => { if (cond) { gruen++; console.log('  ✓ ' + name); } else { rot++; console.log('  ✗ ROT: ' + name + (info ? '  — ' + info : '')); } };

const BRUECKE = `(function () {
  const h = (schreiber, art, stand, mehr) => ({ schluessel: 'eingang-bookledgerpro|' + schreiber + '|' + stand, fach: 'eingang-bookledgerpro', ordner: 'Eingang-BookLedgerPro', schreiber, art, revision: 2, ...mehr });
  const B = window.__b = { log: [], hinweise: [], h, offen: true, ohne: [], gesendet: [], wirf: null };
  const mit = (r) => (B.offen && B.hinweise.length ? { ...r, tresorHinweise: B.hinweise } : r);
  const zustand = () => mit({ uebergaben: true, gewaehlt: true, vorhanden: true, erreichbar: true, offen: B.offen, kennung: 'erfundener-tresor', ordner: 'Family_Projekt_de', pfad: 'Family_Projekt_de', speicher: 'karte', faecher: [], fachProblem: B.fachProblem || '', ersatz: { vorhanden: true, angelegt: 1 } });
  const a = {
    zustand, entsperren: () => { B.offen = true; return zustand(); }, sperren: () => { B.offen = false; return zustand(); },
    verzeichnis: () => mit({ eintraege: [], marken: [] }), markieren: () => mit({}), lesenOeffnen: () => mit({ ticket: 'l', groesse: 1, name: 'a.txt', art: 'text/plain' }), lesenTeil: () => mit({ data: 'eA==', fertig: true }),
    passwortAendern: () => mit({ geaendert: true }), ersatzErstellen: () => mit({ teile: ['FPT1-1'], n: 5, k: 3 }), uebergabeStand: () => mit({ bestaetigt: false }),
    uebergabeBeschreibung: () => mit({ id: 'x' }), uebergabeQuittieren: () => mit({ stand: 'im-eingang' }), ohneEintrag: () => mit({ items: B.ohne }),
    ablegenBeginnen: (o) => { B.auftrag = o; return mit({ ticket: 't' }); }, ablegenTeil: () => mit({ groesse: 1 }), ablegenAbbrechen: () => mit({}),
    ablegenFertig: () => { const u = B.auftrag.uebergabe; B.gesendet.push(u ? u.id : ''); if (u) B.ohne = B.ohne.filter((x) => !x.verweis.includes(u.id)); return mit({ id: 'e-alt', schreiber: 'bookledgerpro', name: B.auftrag.name, art: B.auftrag.art, groesse: u ? u.groesse : 1, sha256: u ? u.sha256 : '' }); },
  };
  const T = {}; for (const [n, f] of Object.entries(a)) T[n] = async (o) => { B.log.push(n); if (B.wirf === n) throw new Error(B.grund || 'TRESOR_UEBERGABE_KONFLIKT'); return f(o || {}); };
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: { BlpTresor: T } };
})();`;
const SEITE = `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="./assets/tokens.css"><link rel="stylesheet" href="./assets/app.css"></head>
<body><div id="app"></div><script>${BRUECKE}</script><script src="./native/blp-native.js"></script><script type="module">
import { setupVault } from './src/core/vault.js'; import { hydrateSettings, updateSettings, navigate } from './src/state.js';
import { saveBeleg } from './src/domain/documents.js'; import { proSenden, proAusgaenge } from './src/core/proVerbund.js'; import { mountTresorordner } from './src/ui/views/tresorordner.js'; import { renderShell } from './src/ui/shell.js';
window.__auf = async () => { await setupVault('probe-passwort-123'); await hydrateSettings(); await updateSettings({ nutzungsmodus: 'selbststaendig', einrichtungFertig: true }); };
window.__p = { saveBeleg, proSenden, proAusgaenge, ansicht: () => mountTresorordner(document.getElementById('app')), einstellungen: () => { renderShell(document.getElementById('app'), { onLock: () => {} }); navigate('settings'); } };
window.__bereit = true;
</script></body></html>`;
const TYP = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const server = createServer(async (q, r) => {
  const pfad = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (pfad === '/__p.html') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(SEITE); }
  try { const b = await readFile(join(WURZEL, pfad)); r.writeHead(200, { 'content-type': TYP[extname(pfad)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASIS = `http://127.0.0.1:${server.address().port}/__p.html`;
const browser = await pw.chromium.launch({ ...(CHROMIUM ? { executablePath: CHROMIUM } : {}), args: ['--no-sandbox'] });
const schluss = async () => { await browser.close().catch(() => {}); server.close(); console.log(`\n${gruen} grün · ${rot} ROT`); process.exit(rot ? 1 : 0); };
process.on('unhandledRejection', async (e) => { ok('Probe lief durch', false, String((e && e.message) || e).slice(0, 300)); await schluss(); });
const FENSTER = '[data-tresor-befund]', fehler = [];
const neueSeite = async (ctx) => { const p = await ctx.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', (e) => fehler.push(e.message)); p.on('dialog', (d) => d.accept()); await p.goto(BASIS); await p.waitForFunction(() => window.__bereit === true); return p; };
const da = (p, sel) => p.waitForSelector(sel, { timeout: 4000 }).then(() => true, () => false);
const texte = (p) => p.locator('[data-befund-hinweis]').allTextContents();

console.log('— A. Der Hinweis erscheint, einmal je Stand —');
const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, locale: 'de-DE' });
let page = await neueSeite(ctx);
await page.evaluate(() => { __b.log = []; return BLPNative.tresor.verzeichnis('eingang-bookledgerpro'); });
await page.waitForTimeout(300);
ok('ohne Hinweis kein Fenster', await page.locator(FENSTER).count() === 0);
await page.evaluate(() => { __b.hinweise = [__b.h('familienakte', 'abgeschnitten', 'v-1'), __b.h('bookledgerpro', 'veraendert', 'v-2', { beiseite: true })]; __b.log = []; return BLPNative.tresor.verzeichnis('eingang-bookledgerpro'); });
ok('halber neuester Stand: das Fenster erscheint, auch vor der Anmeldung in der App', await da(page, FENSTER));
const t1 = await texte(page);
ok('es nennt Fach, App und Art, je Stand ein Satz', t1.length === 2 && /„Eingang-BookLedgerPro“, geschrieben von Familienakte: .* abgeschnitten/.test(t1[0]) && /geschrieben von BookLedgerPro: .* verändert oder ist beschädigt/.test(t1[1]), t1.join(' | '));
ok('und sagt, dass der Stand davor gilt und nichts gelöscht wurde', /Benutzt wird der Stand davor.*nichts gelöscht/.test(await page.locator(FENSTER).textContent()));
ok('es stellt keine eigene Anfrage an den Tresor', await page.evaluate(() => __b.log.join()) === 'verzeichnis', await page.evaluate(() => __b.log.join()));
ok('passt bei 360 px', await page.evaluate((s) => { const d = document.querySelector(s); return d.scrollWidth <= d.clientWidth + 1 && document.documentElement.scrollWidth <= 361; }, FENSTER));
await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
ok('passt bei 200 % Schrift', await page.evaluate((s) => [...document.querySelectorAll(s + ' *')].every((n) => n.getBoundingClientRect().right <= 361) , FENSTER));
await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
ok('solange es offen ist, gilt es nicht als gesehen', await page.evaluate(() => localStorage.getItem('blpr_tresor_befund_v1')) === null);
await page.click('[data-befund-zu]');
await page.evaluate(() => BLPNative.tresor.zustand()); await page.waitForTimeout(250);
ok('geschlossen: derselbe Stand kommt nicht wieder', await page.locator(FENSTER).count() === 0);
await page.close(); page = await neueSeite(ctx);
await page.evaluate(() => { __b.hinweise = [__b.h('familienakte', 'abgeschnitten', 'v-1')]; return BLPNative.tresor.zustand(); }); await page.waitForTimeout(250);
ok('auch nach einem Neustart nicht', await page.locator(FENSTER).count() === 0);
await page.evaluate(() => { __b.hinweise = [__b.h('familienakte', 'abgeschnitten', 'v-9')]; return BLPNative.tresor.zustand(); });
ok('ein neuer unlesbarer Stand derselben App zeigt es wieder, nur für ihn', await da(page, FENSTER) && (await texte(page)).length === 1);
await page.click('[data-befund-zu]');

// Ein neuer Hinweis im selben Augenblick wie „Schließen“ darf nicht ins eben geschlossene Fenster fallen und ungesehen als gesehen gelten (Fund aus Workflow PDF Pro).
await page.evaluate(() => { __b.hinweise = [__b.h('familienakte', 'abgeschnitten', 'v-10')]; return BLPNative.tresor.zustand(); }); await da(page, FENSTER);
await page.evaluate(async () => { const m = await import('./src/ui/tresorBefund.js'); document.querySelector('[data-befund-zu]').click(); m.melden({ tresorHinweise: [__b.h('familienakte', 'abgeschnitten', 'v-11')] }); });
await page.waitForTimeout(250);
ok('neuer Hinweis genau beim Schließen: eigenes Fenster, nicht ungesehen gemerkt', await page.locator(FENSTER).count() === 1 && (await texte(page)).length === 1 && await page.evaluate(() => !localStorage.getItem('blpr_tresor_befund_v1').includes('v-11')));
if (await page.locator(FENSTER).count()) await page.click('[data-befund-zu]');

console.log('— B. Kein Aufrufer kann ihn verwerfen: jede Antwort zählt —');
const RUFE = { entsperren: 'entsperren(false)', markieren: "markieren('f','i')", lesen: "lesen('f','i')", passwortAendern: 'passwortAendern()', ersatzErstellen: 'ersatzErstellen()', uebergabeStand: "uebergabeStand('k','familienakte','e')", uebergabeBeschreibung: "uebergabeBeschreibung('k','e')", uebergabeQuittieren: "uebergabeQuittieren('k','e','s')", ablegen: "ablegen('bookledgerpro','',new Blob(['x']),'x.txt')" };
const stumm = [];
for (const [n, ruf] of Object.entries(RUFE)) {
  await page.evaluate(([name, r]) => { __b.hinweise = [__b.h('private-brain', 'abgeschnitten', 'v-' + name)]; return new Function('return BLPNative.tresor.' + r)(); }, [n, ruf]);
  if (await da(page, FENSTER)) await page.click('[data-befund-zu]'); else stumm.push(n);
}
ok('neun weitere Wege zeigen ihn', !stumm.length, 'stumm: ' + stumm.join());

console.log('— C. Ruhige Zeile, solange die andere App nicht neu geschrieben hat —');
await page.evaluate(() => { __b.hinweise = []; return window.__auf(); });
await page.evaluate(() => { __b.hinweise = [__b.h('familienakte', 'abgeschnitten', 'v-1'), __b.h('bookledgerpro', 'abgeschnitten', 'v-2', { beiseite: true })]; localStorage.setItem('blpr_tresor_befund_v1', JSON.stringify(__b.hinweise.map((h) => h.schluessel))); return window.__p.ansicht(); });
const zeile = page.locator('[data-tresor-zeile] p');
await page.waitForFunction(() => document.querySelector('[data-tresor-zeile] p'), null, { timeout: 4000 }).catch(() => {});
ok('Tresorordner: eine Zeile nennt die andere App, der eigene beiseitegelegte Stand braucht keine', await zeile.count() === 1 && /Bitte Familienakte aktualisieren, öffnen/.test(await zeile.first().textContent()), String(await zeile.count()));
ok('dabei kein Fenster', await page.locator(FENSTER).count() === 0);
await page.evaluate(() => window.__p.einstellungen());
await page.waitForSelector('[data-ta-tresor] [data-tresor-zeile] p', { timeout: 6000 }).catch(() => {});
ok('Einstellungen → Tresor & Ablage zeigt sie auch', await page.locator('[data-ta-tresor] [data-tresor-zeile] p').count() === 1);
await page.evaluate(() => { __b.hinweise = []; return BLPNative.tresor.zustand(); }); await page.waitForTimeout(250);
ok('hat die andere App neu geschrieben, ist sie weg', await zeile.count() === 0);

console.log('— C2. Schlüsseldatei des eigenen Fachs fehlt —');
await page.evaluate(() => { __b.fachProblem = 'TRESOR_FACH_SCHLUESSEL_FEHLT'; return window.__p.ansicht(); });
ok('der Tresorordner bleibt offen und nennt den Grund mit Handgriff', await da(page, '[data-tresor-problem="fach-schluessel"]') && /fach-….json.*Kopie des Tresors zurückholen/.test(await page.locator('[data-tresor-problem="fach-schluessel"]').textContent()) && await page.locator('[data-tresor-offen]').count() === 1);
await page.evaluate(() => { __b.wirf = 'ablegenBeginnen'; __b.grund = 'TRESOR_FACH_SCHLUESSEL_ANDERS'; return BLPNative.tresor.sichern(); });
ok('scheitert die Sicherung daran, steht der Grund als Satz da, kein Code', await page.waitForFunction(() => [...document.querySelectorAll('[data-nativ-hinweis]')].some((x) => /ausgetauscht.*sperren und neu öffnen/.test(x.textContent) && !/TRESOR_/.test(x.textContent)), null, { timeout: 4000 }).then(() => true, () => false));
ok('der Satz am Rand fängt keinen Tipp ab, was darunter liegt, bleibt bedienbar', await page.evaluate(() => {
  const h = [...document.querySelectorAll('[data-nativ-hinweis]')].pop(); if (!h) return false;
  const r = h.getBoundingClientRect(), ziel = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return r.width > 0 && !!ziel && !h.contains(ziel);
}));
await page.evaluate(() => { __b.fachProblem = ''; __b.wirf = null; __b.grund = null; });

console.log('— D. Dateien ohne Eintrag: nur nennen, eigene noch einmal senden —');
const eigene = await page.evaluate(async () => {
  const datei = new File([new TextEncoder().encode('%PDF-1.4 erfunden')], 'Rechnung-Muster.pdf', { type: 'application/pdf' });
  const b = await window.__p.saveBeleg(datei); await window.__p.proSenden(BLPNative.tresor, datei, b.id, 'familienakte');
  const id = (await window.__p.proAusgaenge('erfundener-tresor'))[0].vertrag.id;
  const f = (n, m) => ({ verweis: 'Uebergaben/' + n + '/a.fpt', id: 'a', ziel: 'familienakte', ordner: 'Eingang-Familienakte', groesse: 2048, lesbar: true, quittiert: false, ...m });
  __b.ohne = [f(id), f('fremd-7'), f('brief-8', { quittiert: true }), f('brief-9', { lesbar: false })]; __b.gesendet = [];
  await window.__p.ansicht(); return id;
});
ok('der Knopf steht bei den eigenen Übergaben', await da(page, '[data-befund-oeffnen]'));
await page.click('[data-befund-oeffnen]'); await da(page, '[data-befund-datei]');
const dateien = await page.locator('[data-befund-datei]').allTextContents();
ok('alle vier werden genannt: eigene, fremde, schon übernommene, unlesbare', dateien.length === 4 && /Rechnung-Muster\.pdf/.test(dateien[0]) && /Herkunft unklar/.test(dateien[1]) && /schon übernommen/.test(dateien[2]) && /nicht lesbar/.test(dateien[3]), dateien.join(' | '));
ok('nur die eigene hat „Noch einmal senden“, ohne Tipp geht nichts', await page.locator('[data-befund-senden]').count() === 1 && await page.evaluate(() => __b.gesendet.length) === 0);
await page.evaluate(() => { __b.wirf = 'ablegenFertig'; }); await page.click('[data-befund-senden]');
await page.waitForFunction(() => /andere Fassung/.test(document.querySelector('[data-befund-note]')?.textContent || ''), null, { timeout: 4000 }).catch(() => {});
ok('ein Fehler steht da, der Knopf bleibt', /andere Fassung/.test(await page.locator('[data-befund-note]').textContent()) && await page.locator('[data-befund-senden]').isEnabled());
await page.evaluate(() => { __b.wirf = null; }); await page.click('[data-befund-senden]');
await page.waitForFunction(() => /Wieder eingetragen/.test(document.querySelector('[data-tresor-befund]')?.textContent || ''), null, { timeout: 4000 }).catch(() => {});
ok('noch einmal gesendet: dieselbe Kennung, genau einmal, ein Eintrag im Ausgang', await page.evaluate(async (id) => __b.gesendet.join() === id && (await window.__p.proAusgaenge('erfundener-tresor')).length === 1, eigene), await page.evaluate(() => __b.gesendet.join()));
await page.click('[data-befund-zu]');

console.log('— E. Lädt das Fenster nicht, bleibt der Hinweis trotzdem nicht aus —');
{
  const c2 = await browser.newContext(), p2 = await c2.newPage(); await p2.route('**/src/ui/tresorBefund.js', (r) => r.fulfill({ status: 404, body: '' }));
  await p2.goto(BASIS); await p2.waitForFunction(() => window.BLPNative);
  await p2.evaluate(() => { __b.hinweise = [__b.h('familienakte', 'abgeschnitten', 'v-1')]; return BLPNative.tresor.zustand(); });
  ok('ein Satz am Rand sagt es', await da(p2, '[data-nativ-hinweis]') && /unlesbar/.test(await p2.locator('[data-nativ-hinweis]').first().textContent()));
  await c2.close();
}
ok('keine Skriptfehler', fehler.length === 0, fehler.join(' | '));
await schluss();
