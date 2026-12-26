// tests/smoke_modell_ablage.mjs — „nicht erreichbar“ ist nicht „fehlt“ (26.12.2026): das Bedeutungsmodell liegt in der gemeinsamen Ablage „KI-Modelle“ auf der Karte.
// Echter Browser, echter Tresor; GESTELLT: das Android-Plugin „ModellAblage“ (antwortet wie das echte: Karte weg = „Datei nicht da“, leere Prüfsumme), transformers.js.
// A erkannt (eine andere Pro-App hat es dorthin gelegt) · B Karte abgezogen: nichts geladen, „Nachsehen“ · C Karte wieder drin · D Freigabe weg · E Karte wackelt: nie löschen
// F Modell wirklich weg: „Modell laden“ · G „Auf dem Gerät“ bleibt gewählt · H neue Fassung (echter Worker): Modell im Speicher der App bleibt.
// BLP_WURZEL = andere Kopie (gegenprobe_suche_wahl.mjs). Rückgabe 0 grün · 1 ROT · 2 nicht lauffähig.
import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { existsSync } from 'node:fs';
import { join, extname, resolve, dirname } from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const WURZEL = resolve(process.env.BLP_WURZEL || join(dirname(fileURLToPath(import.meta.url)), '..')), require = createRequire(import.meta.url);
let pw; try { pw = require('playwright-core'); } catch { try { pw = require('playwright'); } catch { console.log('nicht lauffähig: playwright(-core) fehlt'); process.exit(2); } }
const CHROMIUM = ['/opt/pw-browsers/chromium', process.env.CHROMIUM].find((p) => p && existsSync(p));
let gruen = 0, rot = 0; const ok = (n, w, i) => { if (w) { gruen++; console.log('  ✓ ' + n); } else { rot++; console.log('  ✗ ROT: ' + n + '  — ' + String(i ?? '').slice(0, 400)); } };
const { BEDEUTUNG, STUFEN_ORDNER } = await import('../src/vendor/sprachkern/modellablage.mjs'), { STUFEN } = await import('../src/vendor/sprachkern/spracherkennung.mjs');
const GROSS = Object.fromEntries([...Object.entries(BEDEUTUNG.dateien).map(([d, x]) => ['Bedeutungsmodelle/' + BEDEUTUNG.modell + '/' + d, x]), ...Object.entries(STUFEN.mittel.dateien).map(([d, x]) => ['Whisper-Sprachmodelle/' + STUFEN_ORDNER.mittel + '/' + d, x])]);
const PROBE = `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<link rel="stylesheet" href="./assets/tokens.css"><link rel="stylesheet" href="./assets/app.css"></head><body><div id="app"></div><script>
const W_ORDNER = ${JSON.stringify(STUFEN_ORDNER.mittel)}, GROSS = ${JSON.stringify(GROSS)}, K = window.__karte = { da: true, modell: true, frei: true, wackelt: false }; window.__geloescht = [];
const hat = (p) => K.da && K.frei && (/^(Bedeutungsmodelle|Whisper-Sprachmodelle)$/.test(p) || (K.modell && p.startsWith('Bedeutungsmodelle/')) || (K.whisper && p.startsWith('Whisper-Sprachmodelle/' + W_ORDNER)));
window.__google = 0; window.SpeechRecognition = window.webkitSpeechRecognition = function () { const r = this; r.start = () => { window.__google++; setTimeout(() => { r.onresult && r.onresult({ results: [[{ transcript: 'gesprochen' }]] }); r.onend && r.onend(); }, 30); }; r.stop = () => {}; };
window.__mik = 0; { const m = navigator.mediaDevices, o = m.getUserMedia.bind(m); m.getUserMedia = async (c) => { window.__mik++; return o(c); }; }
window.Capacitor = { Plugins: { ModellAblage: {
  stand: async () => ({ gewaehlt: K.frei, ort: 'SD-Karte', binaer: true }), wahl: async () => ({ ort: 'SD-Karte' }),
  info: async ({ pfad }) => ({ da: hat(pfad), groesse: hat(pfad) ? (GROSS[pfad] || [0, 10])[1] : 0 }),
  pruefsumme: async ({ pfad }) => ({ sha256: K.wackelt || !hat(pfad) ? '' : (GROSS[pfad] || [''])[0] }),
  schreibeText: async () => {}, umbenennen: async () => ({ ok: false }), loeschen: async ({ pfad }) => { window.__geloescht.push(pfad); return { geloescht: true }; },
  checkPermissions: async () => ({ mikrofon: 'granted' }) } } };
</script><script type="module">
import { setupVault } from './src/core/vault.js'; import { hydrateSettings, getSettings, updateSettings, navigate } from './src/state.js'; import { renderShell } from './src/ui/shell.js';
import { saveBeleg, setBelegText } from './src/domain/documents.js'; import { spracherkennungStart, stand } from './src/ui/spracherkennung.js'; import { modellStand } from './src/sbkim/embed.js';
await setupVault('probe-passwort-123'); await hydrateSettings();
await updateSettings({ nutzungsmodus: 'selbststaendig', einrichtungFertig: true, bedeutungssuche: 'an', spracherkennung: { weg: 'geraet', stufe: 'mittel', jeSprache: {} } });
const b = await saveBeleg(new File([new TextEncoder().encode('%PDF-1.4 probe')], 'Miete.pdf', { type: 'application/pdf' })); await setBelegText(b.id, 'Büromiete Oktober 2026, 890,00 EUR, Muster GmbH, Musterstadt');
window.__p = { stand, modellStand, getSettings, navigate }; renderShell(document.getElementById('app'), {}); window.__los = () => spracherkennungStart(); window.__bereit = true;
</script></body></html>`;
const TF = `export const env = { backends: { onnx: { wasm: {} } } };
export async function pipeline(art, modell) { (globalThis.__tf || (globalThis.__tf = [])).push(env.remoteHost || 'netz'); return async () => ({ data: new Float32Array(384).fill(0.05) }); }`;
const TYP = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
let fassung = 1;
const server = createServer(async (q, a) => {
  const pfad = decodeURIComponent(new URL(q.url, 'http://x').pathname), gib = (t, b) => { a.writeHead(200, { 'content-type': t, 'cache-control': 'no-store' }); a.end(b); };
  if (pfad === '/__probe.html') return gib('text/html', PROBE);
  if (pfad === '/leer.html') return gib('text/html', '<!doctype html><title>Probe</title>');
  try { let b = await readFile(join(WURZEL, pfad)); if (pfad === '/sw.js') b = String(b).replace(/const CORE_ASSETS = \[[\s\S]*?\n\];/, "const CORE_ASSETS = ['./leer.html'];").replace(/const CACHE_VERSION = '[^']+'/, `const CACHE_VERSION = 'p${fassung}'`); gib(TYP[extname(pfad)] || 'application/octet-stream', b); }
  catch { a.writeHead(404); a.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r)); const U = `http://localhost:${server.address().port}/`;
let browser; try { browser = await pw.chromium.launch({ ...(CHROMIUM ? { executablePath: CHROMIUM } : {}), args: ['--no-sandbox'] }); } catch (e) { console.log('nicht lauffähig: ' + e.message); server.close(); process.exit(2); }
const fehler = [];
/* Eine frische App mit dieser Karte; merk = das Modell lag zuletzt in der Ablage */
async function app(karte = {}, { merk = false, breite = 360 } = {}) {
  const ctx = await browser.newContext({ viewport: { width: breite, height: 780 }, serviceWorkers: 'block' }), p = await ctx.newPage(); p.on('pageerror', (e) => fehler.push(e.message));
  await ctx.route(/cdn\.jsdelivr\.net\/npm\/@xenova\/transformers/, (r) => r.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: TF }));
  await ctx.route(/huggingface\.co/, (r) => r.abort());
  await p.goto(U + '__probe.html'); await p.waitForFunction(() => window.__bereit, null, { timeout: 30000 });
  await p.evaluate(([k, merk]) => { Object.assign(window.__karte, k); if (merk) localStorage.setItem('blpr_bedeutung_ablage', '1'); window.__los(); }, [karte, merk]); await p.evaluate(() => window.__p.stand());
  const warte = (fn, arg) => p.waitForFunction(fn, arg, { timeout: 8000 }).then(() => true, () => false);
  const suchen = async (w) => { if (!await p.$('[data-belegsuche]')) { await p.evaluate(() => window.__p.navigate('documents')); await warte(() => document.querySelector('[data-belegsuche]')); } await p.fill('[data-belegsuche]', w); await warte((w) => window.__blpSuche && window.__blpSuche.frage === w, w); await p.waitForTimeout(300); };
  return { p, warte, suchen, zeile: () => p.evaluate(() => document.querySelector('[data-bedeutung-zustand]')?.textContent || ''), tf: () => p.evaluate(() => window.__tf || []), lage: () => p.evaluate(() => window.__p.modellStand()), zu: () => ctx.close() };
}
try {
  let a = await app(); await a.suchen('Mietkosten'); let tf = await a.tf();
  ok('A Modell liegt schon in der Ablage: wird erkannt und von dort gelesen, kein Tipp nötig', tf.length === 1 && /_modellablage\/Bedeutungsmodelle/.test(tf[0]) && await a.p.evaluate(() => localStorage.getItem('blpr_bedeutung_ablage')) === '1', JSON.stringify(tf)); await a.zu();

  a = await app({ da: false }, { merk: true }); await a.suchen('Mietkosten'); const da = await a.warte(() => document.querySelector('[data-ablage-nachsehen]'));
  ok('B Karte abgezogen: die Zeile sagt „nicht erreichbar“, nichts wird geladen', da && /gerade nicht erreichbar/.test(await a.zeile()) && !(await a.tf()).length, JSON.stringify([await a.zeile(), await a.tf()]));
  const maße = await a.p.evaluate(() => ({ quer: document.documentElement.scrollWidth - innerWidth, k: [...document.querySelectorAll('[data-ablage-nachsehen],[data-modell-neu]')].map((b) => { const r = b.getBoundingClientRect(); return r.height >= 24 && r.left >= 0 && r.right <= innerWidth; }) }));
  ok('B … beide Knöpfe im Bild bei 360 px, kein Querlaufen', maße.quer <= 0 && maße.k.length === 2 && maße.k.every(Boolean), JSON.stringify(maße));
  if (process.env.FOTOS) { await a.p.locator('[data-ablage-nachsehen]').scrollIntoViewIfNeeded(); await a.p.screenshot({ path: join(process.env.FOTOS, 'blp-ablage-weg-360.png') }); }
  await a.p.click('[data-ablage-nachsehen]').catch(() => {}); await a.warte(() => /immer noch nicht/.test(document.querySelector('[data-bedeutung-zustand]')?.textContent || ''));
  ok('B … „Nachsehen“ lädt nichts und sagt, dass sie immer noch nicht da ist', /immer noch nicht/.test(await a.zeile()) && !(await a.tf()).length && await a.p.evaluate(() => localStorage.getItem('blpr_bedeutung_ablage')) === '1', await a.zeile());
  ok('G „Auf dem Gerät“ bleibt gewählt, obwohl die Stufe auf der Karte gerade nicht zu sehen ist', await a.p.evaluate(() => window.__p.getSettings().spracherkennung.weg) === 'geraet');
  await a.p.evaluate(() => { window.__karte.da = true; document.dispatchEvent(new Event('visibilitychange')); });
  ok('C Karte wieder drin, App kommt nach vorn: die Suche läuft weiter, aus der Ablage', await a.warte(() => (window.__tf || []).length === 1 && !document.querySelector('[data-ablage-nachsehen]')) && /_modellablage/.test((await a.tf())[0]), JSON.stringify(await a.tf())); await a.zu();

  a = await app({ da: false }, { merk: true }); await a.suchen('Mietkosten'); await a.warte(() => document.querySelector('[data-modell-neu]')); await a.p.click('[data-modell-neu]').catch(() => {});
  ok('B … „Neu laden“ ist der ausdrückliche Weg ins Netz', await a.warte(() => (window.__tf || []).length === 1) && (await a.tf())[0] === 'netz', JSON.stringify(await a.tf())); await a.zu();

  a = await app({ frei: false }, { merk: true }); ok('D Ordner nicht mehr freigegeben, Modell lag dort: nicht erreichbar', await a.lage() === 'zu', await a.lage()); await a.zu();
  a = await app({ frei: false }); ok('D … nie eine Ablage gewählt: das Modell fehlt', await a.lage() === 'fehlt', await a.lage()); await a.zu();
  a = await app({ wackelt: true }, { merk: true }); const w = await a.lage(); ok('E Karte wackelt beim Prüfen: nicht erreichbar, und das gute Modell wird nicht gelöscht', w === 'zu' && !(await a.p.evaluate(() => window.__geloescht)).length, w + ' ' + JSON.stringify(await a.p.evaluate(() => window.__geloescht))); await a.zu();
  a = await app({ modell: false }, { merk: true }); await a.suchen('Mietkosten'); await a.warte(() => document.querySelector('[data-einordnen]'));
  ok('F Ordner da, Modell wirklich gelöscht: „Modell laden“, nichts von selbst', /nicht mehr auf dem Gerät/.test(await a.zeile()) && !(await a.tf()).length && await a.p.evaluate(() => localStorage.getItem('blpr_bedeutung_ablage')) === null, await a.zeile()); await a.zu();

  // M · Mikrofon: „Auf dem Gerät“ gewählt, aber kein Modell da. Nie von selbst über Google.
  const K = '#content .mikro[data-mikro] [data-mikro-knopf]', S = '#content .mikro[data-mikro] .mikro-status';
  const zumFeld = async (a) => { await a.p.evaluate(() => window.__p.navigate('journal')); await a.p.waitForSelector(K); }, lage = (a) => a.p.evaluate(([s]) => ({ google: window.__google, mik: window.__mik, status: document.querySelector(s).textContent, knoepfe: [...document.querySelectorAll(s + ' button')].map((b) => b.textContent), weg: window.__p.getSettings().spracherkennung.weg, wert: document.querySelector(s).closest('.mikro').previousElementSibling.value }), [S]);
  for (const [art, karte, satz] of [['Karte abgezogen', { da: false }, /gerade nicht erreichbar/], ['Modell gelöscht', { modell: false }, /kein Modell da/]]) {
    a = await app(karte); await zumFeld(a); await a.p.click(K); await a.warte((s) => document.querySelector(s + ' [data-mikro-nachsehen]'), S); await a.p.waitForTimeout(300); let m = await lage(a);
    ok('M ' + art + ': nichts aufgenommen, nichts an Google, ein klarer Satz mit zwei Knöpfen', m.google === 0 && m.mik === 0 && satz.test(m.status) && m.knoepfe.join() === 'Nachsehen,Diesmal Google', JSON.stringify(m));
    const bild = await a.p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { l: r.left, r: r.right, quer: document.documentElement.scrollWidth - innerWidth, k: [...document.querySelectorAll(s + ' button')].every((b) => { const q = b.getBoundingClientRect(); return q.height >= 24 && q.left >= 0 && q.right <= innerWidth; }) }; }, S);
    ok('M … Satz und Knöpfe ganz im Bild bei 360 px', bild.l >= 0 && bild.r <= 360 && bild.quer <= 0 && bild.k, JSON.stringify(bild)); if (process.env.FOTOS) await a.p.screenshot({ path: join(process.env.FOTOS, 'blp-mikro-' + (karte.da === false ? 'karte' : 'modell') + '-360.png') });
    await a.p.click(S + ' [data-mikro-diesmal]'); await a.warte((s) => /gesprochen/.test(document.querySelector(s).closest('.mikro').previousElementSibling.value), S); m = await lage(a);
    ok('M … „Diesmal Google“: genau eine Aufnahme, die Wahl bleibt', m.google === 1 && /gesprochen/.test(m.wert) && m.weg === 'geraet', JSON.stringify(m));
    await a.p.click(K); await a.warte((s) => document.querySelector(s + ' [data-mikro-nachsehen]'), S); m = await lage(a); ok('M … danach wieder nichts von selbst', m.google === 1 && m.knoepfe.length === 2, JSON.stringify(m));
    await a.p.click(S + ' [data-mikro-nachsehen]'); await a.p.waitForTimeout(400); const n = await lage(a); await a.p.evaluate(() => Object.assign(window.__karte, { da: true, modell: true, whisper: true })); await a.p.click(S + ' [data-mikro-nachsehen]'); await a.warte((s) => /Modell ist da/.test(document.querySelector(s).textContent), S); m = await lage(a);
    ok('M … „Nachsehen“ nimmt nichts auf und findet das Modell, sobald es da ist', n.knoepfe.length === 2 && /Modell ist da/.test(m.status) && m.google === 1 && m.mik === 0, JSON.stringify([n, m]));
    await a.p.evaluate(() => window.__p.navigate('settings')); await a.zu();
  }
  a = await app({ modell: false }); await a.p.evaluate(() => window.__p.navigate('settings')); await a.warte(() => document.querySelector('[data-sr-kein-modell]'));
  const es = await a.p.evaluate(() => ({ an: document.querySelector('[data-sr-weg="geraet"]').getAttribute('aria-checked'), satz: document.querySelector('[data-sr-kein-modell]')?.textContent, hilfe: document.querySelector('[data-sr-hilfe]').textContent }));
  ok('M Einstellungen: „Auf dem Gerät“ bleibt gewählt und sagt, dass nichts aufgenommen wird', es.an === 'true' && /nimmt das Mikrofon nichts auf/.test(es.satz || '') && !/nimmt das Mikrofon wieder Google/.test(es.hilfe), JSON.stringify(es)); await a.zu();

  // H · Echter Worker, zwei Fassungen: das Modell im Speicher der App überlebt
  const ctx = await browser.newContext(), p = await ctx.newPage(); await p.goto(U + 'leer.html'); const MODELL = 'https://huggingface.co/Xenova/multilingual-e5-small/resolve/main/onnx/model_quantized.onnx';
  const namen = () => p.evaluate(() => caches.keys()), warteName = async (n) => { for (let i = 0; i < 100; i++) { if ((await namen()).includes(n)) return true; await p.waitForTimeout(100); } return false; };
  const anmelden = () => p.evaluate(async () => { const r = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }); await r.update().catch(() => {}); for (let i = 0; i < 50 && (r.installing || r.waiting); i++) { if (r.waiting) r.waiting.postMessage({ type: 'SKIP_WAITING' }); await new Promise((g) => setTimeout(g, 100)); } });
  await p.evaluate(async (m) => (await caches.open('transformers-cache')).put(m, new Response('erfundenes Modell')), MODELL); await anmelden(); const eins = await warteName('blpr-shell-p1');
  fassung = 2; await anmelden(); const zwei = await warteName('blpr-shell-p2'); for (let i = 0; i < 50 && (await namen()).includes('blpr-shell-p1'); i++) await p.waitForTimeout(100);
  const n = await namen(), text = await p.evaluate(async (m) => (await (await caches.open('transformers-cache')).match(m))?.text(), MODELL);
  ok('H Neue Fassung: alte Schale weg, das Modell bleibt', eins && zwei && !n.includes('blpr-shell-p1') && text === 'erfundenes Modell', JSON.stringify([n, text])); await ctx.close();
  ok('keine Skriptfehler auf der Seite', !fehler.length, fehler.join(' | '));
} catch (e) { rot++; console.log('  ✗ ROT: Probe gestolpert — ' + String(e.message).slice(0, 600)); }
await browser.close(); server.close(); console.log(`— Modell in der Ablage: ${gruen} grün, ${rot} ROT —`); process.exit(rot ? 1 : 0);
