// tests/smoke_spracherkennung.mjs — Whisper auf dem Gerät und gemeinsame Ablage (Nachtsitzung 01.12.2026). Echter Browser, echter
// Tresor; GESTELLT: die Browser-Spracherkennung (beide Namen), transformers.js (ein Modul, das „Miete Büro Hamburg“ erkennt), das
// Android-Plugin „ModellAblage“ (Ordner im Arbeitsspeicher; Prüfsummen = Pin) und das Mikrofon (Chromium-Testgerät, Piepton).
// Misst: Gruppe in den Einstellungen (Wahl, Stufen, Ablage, Dieses Gerät), „Auf dem Gerät“ erst mit Stufe, Testfeld Google und Whisper
// nacheinander mit Karten, das Mikrofon eines Textfelds nimmt bei „Auf dem Gerät“ Whisper, „Modell … N s“ mit Punkten,
// Bedeutungsmodell aus der Ablage, Handy 360 px ohne Querlaufen, Kontrast der Schrift. Gegenproben: GEGENPROBE=… (siehe unten).
// Rückgabe 0 grün · 1 ROT · 2 nicht lauffähig.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, extname, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const WURZEL = resolve(process.env.BLP_WURZEL || join(dirname(fileURLToPath(import.meta.url)), '..'));   // BLP_WURZEL = andere Kopie (Gegenprobe)
const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright-core'); } catch { try { pw = require('playwright'); } catch { console.log('nicht lauffähig: playwright(-core) fehlt'); process.exit(2); } }
const CHROMIUM = [process.env.CHROMIUM, '/opt/pw-browsers/chromium-1194/chrome-linux/chrome', '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome'].find((p) => p && existsSync(p));
const GEGEN = process.env.GEGENPROBE || '';
let gruen = 0, rot = 0;
const ok = (name, cond, info) => { if (cond) { gruen++; console.log('  ✓ ' + name); } else { rot++; console.log('  ✗ ROT: ' + name + (info ? '  — ' + info : '')); } };

const { STUFEN, ladeGroesse } = await import('../src/vendor/sprachkern/spracherkennung.mjs');
const { BEDEUTUNG, STUFEN_ORDNER, WHISPER_KLEIN } = await import('../src/vendor/sprachkern/modellablage.mjs');
// Der gestellte Ordner: „Mittel“ und das Bedeutungsmodell liegen schon da (eine andere App hat sie geladen).
const ORDNER = {};
const lege = (wo, gross, klein) => { for (const [d, [sha, n]] of Object.entries(gross)) ORDNER[wo + '/' + d] = { groesse: n, sha }; for (const d of klein) ORDNER[wo + '/' + d] = { groesse: 10, sha: '' }; };
lege('Whisper-Sprachmodelle/' + STUFEN_ORDNER.mittel, STUFEN.mittel.dateien, WHISPER_KLEIN);
if (GEGEN !== 'bedeutung-fehlt') lege('Bedeutungsmodelle/' + BEDEUTUNG.modell, BEDEUTUNG.dateien, BEDEUTUNG.klein);

const PROBE = `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<link rel="stylesheet" href="./assets/tokens.css"><link rel="stylesheet" href="./assets/app.css"></head>
<body><div id="app"></div><script>
window.__erkannt = [];
window.SpeechRecognition = window.webkitSpeechRecognition = function () { const r = this; r.lang = ''; r.start = () => { window.__erkannt.push(r.lang); setTimeout(() => { r.onresult && r.onresult({ results: [[{ transcript: 'Google sagt Miete Büro' }]] }); r.onend && r.onend(); }, 30); }; r.stop = () => {}; };
const FS = ${JSON.stringify(ORDNER)};
window.__fs = FS; window.__ab = { gewaehlt: ${GEGEN === 'ohne-ablage' ? 'false' : 'true'}, rechte: 'granted', fragen: 0 };
window.Capacitor = { Plugins: { ModellAblage: {
  stand: async () => ({ gewaehlt: window.__ab.gewaehlt, ort: 'SD-Karte', binaer: true }),
  wahl: async () => { window.__ab.gewaehlt = true; return { ort: 'SD-Karte' }; },
  info: async ({ pfad }) => { const f = FS[pfad]; return { da: !!f, groesse: f ? f.groesse : 0 }; },
  pruefsumme: async ({ pfad }) => ({ sha256: (FS[pfad] || {}).sha || '' }),
  schreibeText: async ({ pfad, text }) => { FS[pfad] = { groesse: text.length, sha: '', text }; },
  loeschen: async ({ pfad }) => { for (const k of Object.keys(FS)) if (k === pfad || k.startsWith(pfad + '/')) delete FS[k]; return { geloescht: true }; },
  umbenennen: async () => ({ ok: false }),
  checkPermissions: async () => ({ mikrofon: window.__ab.rechte }),
  requestPermissions: async () => { window.__ab.fragen++; return { mikrofon: 'granted' }; },
} } };
</script><script type="module">
import { setupVault } from './src/core/vault.js';
import { hydrateSettings, getSettings, updateSettings, navigate } from './src/state.js';
import { renderShell } from './src/ui/shell.js';
import { spracherkennungStart } from './src/ui/spracherkennung.js';
import { loadEmbedder } from './src/sbkim/embed.js';
import { saveAiConfig } from './src/ai/aiConfig.js';
await setupVault('probe-passwort-123');
await hydrateSettings();
await updateSettings({ nutzungsmodus: 'selbststaendig', einrichtungFertig: true });
spracherkennungStart();
window.__p = { setAiConfig: saveAiConfig, getSettings, updateSettings, navigate, loadEmbedder, shell: () => renderShell(document.getElementById('app'), {}) };
window.__p.shell();
window.__bereit = true;
</script></body></html>`;
// Gestelltes transformers.js: merkt sich env und die Modelle, erkennt immer „Miete Büro Hamburg“ (Whisper) bzw. liefert 384 Zahlen (e5).
const TF = `export const env = { backends: { onnx: { wasm: {} } } };
export async function pipeline(art, modell, o) {
  (globalThis.__tf || (globalThis.__tf = [])).push({ art, modell, host: env.remoteHost, vorlage: env.remotePathTemplate, cache: env.useBrowserCache });
  if (art === 'feature-extraction') { const f = async () => ({ data: new Float32Array(384).fill(0.05) }); return f; }
  const f = async () => { await new Promise((r) => setTimeout(r, 700)); return { text: 'Miete Büro Hamburg' }; };   // wie ein echtes Modell nicht augenblicklich, sonst ist die Anzeige nie zu sehen
  f.dispose = async () => {}; return f;
}`;
const TYP = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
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
try { browser = await pw.chromium.launch({ ...(CHROMIUM ? { executablePath: CHROMIUM } : {}), args: ['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] }); }
catch (e) { console.log('nicht lauffähig: Chromium startet nicht — ' + e.message); server.close(); process.exit(2); }
const ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, permissions: ['microphone'] });
await ctx.route(/cdn\.jsdelivr\.net\/npm\/@(huggingface|xenova)\/transformers/, (r) => r.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: TF }));
await ctx.route(/localhost\/_modellablage\//, (r) => r.fulfill({ status: 404, body: '' }));
const page = await ctx.newPage();
const fehler = []; page.on('pageerror', (e) => fehler.push(e.message));
const warte = (fn, ms = 15000) => page.waitForFunction(fn, null, { timeout: ms }).catch(() => null);
try {
  await page.goto(`http://127.0.0.1:${server.address().port}/__probe.html`);
  await page.waitForFunction(() => window.__bereit === true, null, { timeout: 30000 });

  // A · Gruppe in den Einstellungen
  await page.evaluate(() => window.__p.navigate('settings'));
  await warte(() => document.querySelector('[data-spracherkennung] [data-sr-stufe="mittel"] [data-sr-nehmen], [data-spracherkennung] [data-sr-stufe="mittel"] [data-sr-in-gebrauch]'));
  const a = await page.evaluate(() => {
    const g = document.querySelector('[data-spracherkennung]'), q = (s) => g.querySelector(s);
    return { google: q('[data-sr-weg="google"]')?.getAttribute('aria-checked'), geraetFrei: !q('[data-sr-weg="geraet"]')?.disabled,
      stufen: [...g.querySelectorAll('[data-sr-stufe]')].map((z) => z.dataset.srStufe), mittel: q('[data-sr-stufe="mittel"]')?.textContent,
      kleinLaden: !!q('[data-sr-laden="klein"]'), ablage: q('[data-sr-ablage-zeile]')?.textContent, hinweis: q('[data-sr-ablage-hinweis]')?.textContent,
      geraet: q('[data-sr-geraet]')?.textContent, seite: document.documentElement.scrollWidth };
  });
  ok('Gruppe „Spracherkennung“: ab Werk Google', a.google === 'true', JSON.stringify(a));
  ok('Stufen Klein/Mittel/Groß; Mittel „empfohlen“, liegt im Ordner (von anderer App), Klein mit „Herunterladen“',
    a.stufen.join() === 'klein,mittel,gross' && /empfohlen/.test(a.mittel) && /vorhanden/.test(a.mittel) && a.kleinLaden, JSON.stringify(a));
  ok('„Auf dem Gerät“ wählbar, weil eine Stufe da ist', a.geraetFrei);
  ok('Ablage: „Whisper-Sprachmodelle“ auf SD-Karte, Hinweis zum Deinstallieren', /Whisper-Sprachmodelle/.test(a.ablage || '') && /Deinstallieren/.test(a.hinweis || ''), JSON.stringify(a));
  ok('„Dieses Gerät“ mit Speicher-Urteil', /Gerätespeicher/.test(a.geraet || ''), a.geraet);
  ok('Handy 360 px: kein Querlaufen in den Einstellungen', a.seite <= 360, String(a.seite));

  // B · Testfeld: Google, dann Whisper, je auf eigenen Tipp
  await page.click('[data-sr-test]');
  await warte(() => document.querySelector('[data-sr-testfeld]'));
  await page.click('[data-sr-test-los="google"]');
  await warte(() => /Google sagt/.test(document.querySelector('[data-sr-ergebnis="google"]')?.textContent || ''));
  const b1 = await page.evaluate(() => ({ g: document.querySelector('[data-sr-ergebnis="google"]')?.textContent, m: document.querySelector('[data-sr-ergebnis="mittel"]')?.textContent }));
  ok('Testfeld Google: Karte mit erkanntem Text und Trefferquote; Whisper noch nicht gesprochen', /Google sagt Miete Büro/.test(b1.g) && /Trefferquote\s*\d+ %/.test(b1.g) && /noch nicht gesprochen/.test(b1.m), JSON.stringify(b1));
  await page.click('[data-sr-test-los="geraet"]');
  await warte(() => document.querySelector('[data-sr-test-stopp]'));
  const hoert = await page.evaluate(() => document.querySelector('[data-sr-laeuft]')?.dataset.srLaeuft);
  ok('Whisper hört bis „Fertig“ (nichts automatisch)', hoert === 'hoert', hoert);
  await page.waitForTimeout(1500);
  await page.click('[data-sr-test-stopp]');
  await warte(() => /Miete Büro Hamburg/.test(document.querySelector('[data-sr-ergebnis="mittel"]')?.textContent || ''), 30000);
  const b2 = await page.evaluate(() => ({ m: document.querySelector('[data-sr-ergebnis="mittel"]')?.textContent, tf: (window.__tf || []).slice(-1)[0] }));
  ok('Testfeld Whisper: Karte Mittel mit Text, Dauer, Kerne, Platz, „Diese Stufe nehmen“', /Miete Büro Hamburg/.test(b2.m || '') && /Dauer\s*\d/.test(b2.m) && /Kerne/.test(b2.m) && /Platz\s*\d+ MB/.test(b2.m) && /Diese Stufe nehmen/.test(b2.m), JSON.stringify(b2));
  const ws = await page.evaluate(() => [...document.querySelectorAll('[data-sr-ergebnis]')].map((k) => k.dataset.srErgebnis).join());
  ok('Karten: Google zuerst, solange Google gewählt ist', ws.startsWith('google'), ws);
  await page.click('[data-sr-test-nehmen="mittel"]');
  const wahl = await page.evaluate(() => window.__p.getSettings().spracherkennung);
  ok('„Diese Stufe nehmen“ setzt Auf dem Gerät · Mittel', wahl && wahl.weg === 'geraet' && wahl.stufe === 'mittel', JSON.stringify(wahl));
  const seite2 = await page.evaluate(() => document.documentElement.scrollWidth);
  ok('Handy 360 px: Testfeld ohne Querlaufen', seite2 <= 360, String(seite2));

  // C · das Mikrofon eines Textfelds nimmt Whisper (Notiz in Buchungen)
  await page.evaluate(() => window.__p.navigate('journal'));
  await warte(() => document.querySelector('#content .mikro[data-mikro] [data-mikro-knopf]'));
  const vorher = await page.evaluate(() => window.__erkannt.length);
  await page.evaluate(() => { window.__ab.rechte = 'prompt'; });
  await page.click('#content .mikro[data-mikro] [data-mikro-knopf]');
  await page.waitForTimeout(1200);
  await page.click('#content .mikro[data-mikro] [data-mikro-knopf]');
  const punkte = await warte(() => document.querySelector('#content .mikro[data-mikro] .mikro-status.denkt .punkte'), 8000);
  const c = await page.evaluate(async () => {
    for (let i = 0; i < 60; i++) { const f = document.querySelector('#content .mikro[data-mikro]')?.previousElementSibling; if (f && /Miete Büro Hamburg/.test(f.value)) break; await new Promise((r) => setTimeout(r, 200)); }
    const f = document.querySelector('#content .mikro[data-mikro]')?.previousElementSibling;
    return { wert: f && f.value, fragen: window.__ab.fragen, status: document.querySelector('#content .mikro[data-mikro] .mikro-status')?.textContent };
  });
  ok('Mikrofon am Textfeld nimmt Whisper (Text kommt im Feld an)', /Miete Büro Hamburg/.test(c.wert || ''), JSON.stringify(c));
  ok('… und nicht Google', (await page.evaluate(() => window.__erkannt.length)) === vorher);
  ok('Mikrofon-Erlaubnis vorab über das Plugin gefragt', c.fragen >= 1, String(c.fragen));
  ok('„Modell lädt / erkennt … N s“ mit drei Punkten am Mikrofon', !!punkte);

  // C2 · Stopp, bevor das Mikrofon offen ist (22.12.2026): es geht nicht auf oder sofort wieder zu. Gestellt: 1,5 s bis zum Öffnen bzw. bis zur Erlaubnis.
  await page.evaluate(() => {
    const m = navigator.mediaDevices, o = m.getUserMedia.bind(m), x = window.__mik = { langsam: 0, erlaubnis: 0, auf: 0, zu: 0 }, warte = (n) => new Promise((r) => setTimeout(r, n));
    m.getUserMedia = async (c) => { await warte(x.langsam); const st = await o(c); x.auf++; for (const t of st.getTracks()) { const stop = t.stop.bind(t); t.stop = () => { x.zu++; stop(); }; } return st; };
    const P = window.Capacitor.Plugins.ModellAblage, e = P.checkPermissions; P.checkPermissions = async () => { await warte(x.erlaubnis); return e(); };
  });
  const K = '#content .mikro[data-mikro] [data-mikro-knopf]', knopfStand = () => page.evaluate((k) => ({ an: document.querySelector(k).classList.contains('mikro-an'), status: document.querySelector(k).parentElement.querySelector('.mikro-status').textContent, ...window.__mik }), K);
  const stellen = (langsam, erlaubnis = 0) => page.evaluate(([l, e]) => Object.assign(window.__mik, { langsam: l, erlaubnis: e, auf: 0, zu: 0 }), [langsam, erlaubnis]);
  await stellen(1500);
  await page.click(K); await page.waitForTimeout(600); const m1 = await knopfStand(); await page.click(K); await page.waitForTimeout(300); const m2 = await knopfStand(); await page.waitForTimeout(1800); const m3 = await knopfStand();
  ok('Diktat auf dem Gerät: bis das Mikrofon offen ist, steht „Mikrofon startet …“', m1.an && /Mikrofon startet/.test(m1.status), JSON.stringify(m1));
  ok('… Stopp davor beendet sofort, und das spät geöffnete Mikrofon geht gleich wieder zu', !m2.an && !m3.an && m3.auf === m3.zu, JSON.stringify([m2, m3]));
  await stellen(0, 1500);
  await page.click(K); await page.waitForTimeout(400); await page.click(K); const m4 = await knopfStand(); await page.waitForTimeout(1900); const m5 = await knopfStand();
  ok('Stopp während der Erlaubnis-Abfrage: das Mikrofon geht gar nicht mehr auf', !m4.an && !m5.an && m5.auf === 0, JSON.stringify([m4, m5]));
  await stellen(0);
  await page.evaluate((k) => { const f = document.querySelector(k).closest('.mikro').previousElementSibling; f.value = ''; }, K);
  await page.click(K); await page.waitForTimeout(1200); await page.click(K);
  await page.waitForFunction((k) => /Miete Büro Hamburg/.test(document.querySelector(k).closest('.mikro').previousElementSibling.value), K, { timeout: 12000 }).catch(() => null);
  const m6 = await page.evaluate((k) => ({ wert: document.querySelector(k).closest('.mikro').previousElementSibling.value, ...window.__mik }), K);
  ok('danach geht das Diktat ganz normal, das Mikrofon ist am Ende zu', /Miete Büro Hamburg/.test(m6.wert) && m6.auf === 1 && m6.zu === 1, JSON.stringify(m6));
  // Tipp auf Stopp, und genau dabei endet die Aufnahme von selbst (26.12.2026): danach darf nichts Neues zuhören, auch nicht Google. Gestellt: das Lesen der Einstellungen dauert 2,5 s.
  await stellen(0); await page.evaluate(async (k) => {
    document.querySelector(k).closest('.mikro').previousElementSibling.value = ''; await window.__p.setAiConfig({ speechPolicy: 'frei' });
    const P = AudioContext.prototype, neu = window.__neu = P.createScriptProcessor; P.createScriptProcessor = function (...a) { return window.__knoten = neu.apply(this, a); };
  }, K);
  const google = await page.evaluate(() => window.__erkannt.length); await page.click(K); await warte(() => !!(window.__knoten && window.__knoten.onaudioprocess)); await page.waitForTimeout(600);
  await page.evaluate((k) => {
    const s = window.crypto.subtle, d = window.__decrypt = s.decrypt; s.decrypt = async function (...a) { await new Promise((r) => setTimeout(r, 2500)); return d.apply(s, a); };
    document.querySelector(k).click(); window.__knoten.onaudioprocess({ inputBuffer: { getChannelData: () => new Float32Array(48000 * 31) } });
  }, K);
  await page.waitForTimeout(3600); const nachher = await page.evaluate(() => { delete window.crypto.subtle.decrypt; AudioContext.prototype.createScriptProcessor = window.__neu; return window.__erkannt.length; }), stand8 = await knopfStand();
  ok('Stopp genau in dem Augenblick, in dem die Aufnahme endet: Google hört danach nicht zu, das Mikrofon ist zu', nachher === google && !stand8.an && stand8.auf === 1 && stand8.zu === 1, JSON.stringify([google, nachher, stand8]));
  // Cloud-Aufnahme (EU): ein zweiter Tipp vor dem Öffnen startete eine zweite Aufnahme, das erste Mikrofon blieb an
  await page.evaluate(async () => { const s = window.__p.getSettings(); window.__weg = s.spracherkennung; await window.__p.updateSettings({ spracherkennung: { ...s.spracherkennung, weg: 'google' } }); await window.__p.setAiConfig({ speechPolicy: 'bindend' }); });
  await page.evaluate(() => window.__p.navigate('dashboard')); await page.evaluate(() => window.__p.navigate('journal')); await warte(() => document.querySelector('#content .mikro[data-mikro] [data-mikro-knopf]'));
  await stellen(1500);
  await page.click(K); await page.waitForTimeout(400); await page.click(K); const m7 = await knopfStand(); await page.waitForTimeout(2000); const m8 = await knopfStand();
  ok('Cloud-Aufnahme: Stopp vor dem Öffnen lässt kein Mikrofon an', !m7.an && !m8.an && m8.auf === 1 && m8.zu === 1, JSON.stringify([m7, m8]));
  await stellen(0); await page.click(K); await page.waitForTimeout(500); const m9 = await knopfStand(); await page.click(K); await page.waitForTimeout(600); const m10 = await knopfStand();
  ok('… und eine gewöhnliche Aufnahme beginnt und endet wie bisher', m9.an && m9.auf === 1 && !m10.an && m10.zu === 1, JSON.stringify([m9, m10]));
  await page.evaluate(async () => { await window.__p.setAiConfig({ speechPolicy: 'frei' }); await window.__p.updateSettings({ spracherkennung: window.__weg }); });
  // Testfeld
  await page.evaluate(() => window.__p.navigate('settings')); await warte(() => document.querySelector('[data-sr-test-los="geraet"], [data-sr-test]'));
  if (!(await page.$('[data-sr-test-los="geraet"]'))) await page.click('[data-sr-test]');
  await stellen(1500); await page.click('[data-sr-test-los="geraet"]'); await warte(() => document.querySelector('[data-sr-test-stopp]')); await page.click('[data-sr-test-stopp]');
  const m11 = await page.waitForFunction(() => !document.querySelector('[data-sr-test-stopp]') && document.querySelector('[data-sr-test-los="geraet"]'), null, { timeout: 1200 }).then(() => true, () => false);
  await page.waitForTimeout(1900); const m12 = await page.evaluate(() => ({ ...window.__mik }));
  ok('Testfeld: „Fertig“ vor dem Öffnen beendet sofort, kein Mikrofon bleibt an', m11 && m12.auf === m12.zu, JSON.stringify([m11, m12]));

  // D · Bedeutungsmodell aus der Ablage
  const d = await page.evaluate(async () => { const e = await window.__p.loadEmbedder({}); await e.embedQuery('Miete'); return (window.__tf || []).find((x) => x.art === 'feature-extraction'); });
  ok('Bedeutungsmodell (e5-small) liest aus KI-Modelle/Bedeutungsmodelle, ohne Browser-Zwischenspeicher',
    d && d.host === 'https://localhost/_modellablage/Bedeutungsmodelle/' && d.vorlage === '{model}/' && d.cache === false, JSON.stringify(d));

  // E · Kontrast der Schrift in der Gruppe (hell)
  await page.evaluate(() => window.__p.navigate('settings'));
  await warte(() => document.querySelector('[data-spracherkennung] [data-sr-stufe]'));
  const k = await page.evaluate(() => {
    const rgb = (s) => (s.match(/[\d.]+/g) || []).map(Number);
    const lum = ([r, g, b]) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const grund = (el) => { while (el) { const c = rgb(getComputedStyle(el).backgroundColor); if (c.length >= 3 && (c.length < 4 || c[3] > 0.5)) return c; el = el.parentElement; } return [255, 255, 255]; };
    let schlecht = [];
    for (const el of document.querySelectorAll('[data-spracherkennung] strong, [data-spracherkennung] small, [data-spracherkennung] button, [data-spracherkennung] .sr-marke')) {
      if (!el.textContent.trim() || el.disabled) continue;
      const a = lum(rgb(getComputedStyle(el).color)), b = lum(grund(el)); const q = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (q < 4.5) schlecht.push(el.textContent.trim().slice(0, 20) + ' ' + q.toFixed(2));
    }
    return schlecht;
  });
  ok('Kontrast ≥ 4,5:1 für jede Schrift der Gruppe', k.length === 0, k.join(' | '));
  ok('keine Skriptfehler auf der Seite', fehler.length === 0, fehler.join(' | '));
} catch (e) { rot++; console.log('  ✗ ROT: Probe abgestürzt — ' + (e && e.message)); }
finally { await browser.close(); server.close(); }
console.log(`\n${gruen} grün · ${rot} ROT`);
process.exit(rot ? 1 : 0);
