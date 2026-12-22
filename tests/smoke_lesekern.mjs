// tests/smoke_lesekern.mjs — gemeinsamer Lesekern „Seiten putzen“ + PaddleOCR („Genau“) in BookLedgerPro (09.12.2026), echter Browser,
// ECHTES Tesseract (vendor/tesseract, deu) und ECHTES PaddleOCR (assets/lesekern, onnxruntime-web) – nichts im Netz.
// Vorlage: Workflow PDF Pro tools/native/test-lesekern.mjs (B, C, D). Erfundene, schräge Seite mit gelbem Papier, Schatten, grünem Muster.
//  A  Schnell: geputzt + PSM 3 liest weniger falsch als ungeputzt + PSM 6 (wie die App vorher las); gespeichertes Bild unverändert;
//     Kästen auf dem Original; Wortebene (woerter/unsicher); Prüfkern (pruefer-anhang.js) bleibt ungeputzt.
//  B  Genau: PaddleOCR liest (1 Faden, nicht isoliert), Ersatz Tesseract bei Fehler; Einstellungen → Texterkennung (Wahl gemerkt, Lizenzzeile).
//  C  Windows-Lage: COOP/COEP auf allen Antworten (wie tauri.conf.json) → isoliert, mehrere Fäden, „Genau“ ab Werk, Rahmen
//     (Angebotsplaner, Verbund-Karte) und fremdes Bild ohne CORP laden, Blob-Worker/WASM nicht blockiert.
// Rückgabe 0 grün · 1 ROT · 2 nicht lauffähig.
import { nurInDerApp, auslassen } from './hilfe_app.mjs';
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
let gruen = 0, rot = 0;
const ok = (name, cond, info) => { if (cond) { gruen++; console.log('  ✓ ' + name); } else { rot++; console.log('  ✗ ROT: ' + name + (info ? '  — ' + String(info).slice(0, 300) : '')); } };

const PROBE = `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<link rel="stylesheet" href="./assets/tokens.css"><link rel="stylesheet" href="./assets/app.css">
<script src="./assets/lesekern/seite-putzen.js" defer></script><script src="./assets/lesekern/paddle-leser.js" defer></script><script src="./assets/lesekern-anschluss.js" defer></script>
</head><body><div id="app"></div><script type="module">
import { setupVault } from './src/core/vault.js';
import { hydrateSettings, updateSettings, navigate } from './src/state.js';
import { renderShell } from './src/ui/shell.js';
await setupVault('probe-passwort-123'); await hydrateSettings();
await updateSettings({ nutzungsmodus: 'selbststaendig', einrichtungFertig: true });
renderShell(document.getElementById('app'), {});
window.__p = { navigate }; window.__bereit = true;
</script></body></html>`;
const SEITE = `(() => { const W = 1654, H = 2339, GRAD = 1.5, zeilen = [];
  const woerter = ['Musterstadt', 'Rechnung', 'Lieferschein', 'Kassenzeichen', 'Fälligkeit', 'Betrag', 'Gutschrift', 'Quartal', 'Zahlung', 'Konto', 'Bearbeiter', 'Rückfragen'];
  for (let i = 0; i < 26; i++) zeilen.push('Zeile ' + (i + 1) + ' ' + woerter[i % 12] + ' Erfunden ' + (1000 + i * 37) + ' Euro am ' + String(i % 28 + 1).padStart(2, '0') + '.10.2026');
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#f4ecbc'); g.addColorStop(1, '#bdb07a'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.save(); x.translate(W / 2, H / 2); x.rotate(GRAD * Math.PI / 180); x.translate(-W / 2, -H / 2);
  x.strokeStyle = 'rgba(40,170,60,0.45)'; x.lineWidth = 3; for (let k = -H; k < W + H; k += 22) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k - H, H); x.stroke(); x.beginPath(); x.moveTo(k - H, 0); x.lineTo(k, H); x.stroke(); }
  x.fillStyle = '#1d1d1d'; x.font = '34px sans-serif';
  const soll = zeilen.map((t, i) => ({ t, mx: 150 + x.measureText(t).width / 2, my: 260 + i * 72 - 12 }));
  zeilen.forEach((t, i) => x.fillText(t, 150, 260 + i * 72)); x.restore();
  const a = GRAD * Math.PI / 180, dreh = p => [W / 2 + (p.mx - W / 2) * Math.cos(a) - (p.my - H / 2) * Math.sin(a), H / 2 + (p.mx - W / 2) * Math.sin(a) + (p.my - H / 2) * Math.cos(a)];
  const pix = () => { const d = x.getImageData(0, 0, W, H).data; let h = 0; for (let i = 0; i < d.length; i += 7) h = (h * 31 + d[i]) >>> 0; return h; };
  return { c, x, W, H, zeilen, soll, dreh, pix }; })()`;
const HELFER = `window.__lev = (s, t) => { let p = Array.from({ length: t.length + 1 }, (_, j) => j); for (let i = 1; i <= s.length; i++) { const q = [i]; for (let j = 1; j <= t.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (s[i - 1] === t[j - 1] ? 0 : 1)); p = q; } return p[t.length]; };
window.__zeilen = (e) => { const li = []; for (const b of e.data.blocks || []) for (const p of b.paragraphs || []) for (const l of p.lines || []) li.push(l); return li; };
window.__opt = () => { const abs = (u) => new URL(u, location.href).href; return { workerPath: abs('vendor/tesseract/worker.min.js'), corePath: abs('vendor/tesseract/'), langPath: abs('vendor/tesseract/lang'), gzip: false, cacheMethod: 'none' }; };
window.__tess = async () => { if (!window.Tesseract) await new Promise((ok, nein) => { const s = document.createElement('script'); s.src = 'vendor/tesseract/tesseract.min.js'; s.onload = ok; s.onerror = nein; document.head.appendChild(s); }); };`;
const TYP = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.png': 'image/png' };
function server(isoliert) {
  const kopf = isoliert ? JSON.parse(readFileSync(join(WURZEL, 'windows/src-tauri/tauri.conf.json'), 'utf8')).app.security.headers : {};
  const s = createServer(async (req, res) => {
    // WebView2: ein Worker, den ein Worker startet, bekommt keine Datei der App (gemessen in Workflow PDF Pro am Windows-Rechner der CI, 22.12.2026)
    if (isoliert && /\.mjs$/.test(req.url) && req.headers['sec-fetch-dest'] === 'worker') { s.innere = (s.innere || 0) + 1; return res.destroy(); }
    const pfad = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    for (const [k, v] of Object.entries(kopf || {})) res.setHeader(k, v); // wie Tauri: auf JEDER Antwort
    if (pfad === '/__probe.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(PROBE); }
    const datei = join(WURZEL, pfad);
    if (!datei.startsWith(WURZEL)) { res.writeHead(403); return res.end(); }
    try { const b = await readFile(datei); res.writeHead(200, { 'content-type': TYP[extname(datei)] || 'application/octet-stream' }); res.end(b); } catch { res.writeHead(404); res.end(); }
  });
  return new Promise((r) => s.listen(0, 'localhost', () => r(s)));
}
const fremd = createServer((req, res) => { res.setHeader('Content-Type', 'image/png'); res.end(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')); });
await new Promise((r) => fremd.listen(0, '127.0.0.1', r));
let browser;
try { browser = await pw.chromium.launch({ executablePath: CHROMIUM, args: ['--no-sandbox'] }); }
catch (e) { console.log('nicht lauffähig: Chromium startet nicht — ' + e.message); fremd.close(); process.exit(2); }
async function seite(srv, breite = 1100, windows = false) {
  const page = await browser.newPage({ viewport: { width: breite, height: 900 } });
  if (windows) await page.addInitScript(() => { window.BLPNative = { plattform: 'windows' }; }); // Windows-Hülle gestellt (nur die Plattform)
  const fehler = []; page.on('pageerror', (e) => fehler.push(e.message));
  const blockiert = []; page.on('console', (m) => { if (/ERR_BLOCKED|worker-src|Cross-Origin|COEP|Content Security/i.test(m.text())) blockiert.push(m.text().slice(0, 160)); });
  await page.goto(`http://localhost:${srv.address().port}/__probe.html`);
  await page.waitForFunction(() => window.__bereit === true && window.WFPLesekern, null, { timeout: 30000 });
  await page.evaluate(HELFER);
  return { page, fehler, blockiert };
}
const s1 = await server(false);
try {
  // ---------- A: Schnell (Tesseract) ----------
  const { page, fehler } = await seite(s1);
  ok('ohne Isolation: „Schnell“ ab Werk, Tesseract erst bei Bedarf geladen', await page.evaluate(() => window.WFPLesekern.vorgabe === 'schnell' && window.WFPLesekern.wahl() === 'schnell' && window.Tesseract === undefined));
  const a = await page.evaluate(async (SEITE) => {
    await window.__tess(); const P = eval(SEITE), wahr = P.zeilen.join(' '), vorher = P.pix();
    const w = await window.Tesseract.createWorker('deu', 1, window.__opt());
    const lesen = async () => { const e = await w.recognize(P.c, {}, { blocks: true, text: true }); const li = window.__zeilen(e); const text = li.map((l) => l.text.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' '); return { e, li, cer: window.__lev(wahr, text) / wahr.length }; };
    const an = await lesen();
    const ab = []; for (const l of an.li) { const m = /Zeile (\d+)/.exec(l.text); if (!m || !P.soll[m[1] - 1]) continue; const [sx, sy] = P.dreh(P.soll[m[1] - 1]); ab.push({ n: +m[1], d: Math.hypot((l.bbox.x0 + l.bbox.x1) / 2 - sx, (l.bbox.y0 + l.bbox.y1) / 2 - sy) }); }
    const wort = { n: (an.e.data.woerter || []).length, schwelle: an.e.data.unsicherSchwelle, leser: an.e.data.leser, teil: (an.e.data.unsicher || []).every((u) => u.sicher < an.e.data.unsicherSchwelle) };
    const stand = JSON.parse(JSON.stringify(window.WFPLesekern.stand));
    localStorage.setItem('blpr_seite_putzen_v1', 'aus'); // Gegenprobe: wie die App vorher las (ungeputzt, PSM-Vorgabe 6)
    const aus = await lesen(); localStorage.removeItem('blpr_seite_putzen_v1');
    await w.terminate();
    // Prüfkern: Arbeitskraft aus assets/pruefer-anhang.js bleibt ohne Hülle (Schutzfunktion unverändert)
    await new Promise((fertig) => { window.__pkFertig = fertig; const s = document.createElement('script');
      s.textContent = `(async()=>{const w=await window.Tesseract.createWorker(['deu'],1,window.__opt());const c=document.createElement('canvas');c.width=400;c.height=120;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,400,120);x.fillStyle='#000';x.font='40px sans-serif';x.fillText('Probe Text',20,70);const r=await w.recognize(c,{},{blocks:true,text:true});window.__pk={huelle:!!w.__seitePutzen,text:r.data.text};await w.terminate();window.__pkFertig();})();\n//# sourceURL=${location.origin}/assets/pruefer-anhang.js`;
      document.head.appendChild(s); });
    return { an: an.cer, aus: aus.cer, vorher, nachher: P.pix(), ab, wort, stand, pk: window.__pk, standNach: JSON.parse(JSON.stringify(window.WFPLesekern.stand)) };
  }, SEITE);
  console.log(`  Zeichenfehler: geputzt + PSM 3 ${(a.an * 100).toFixed(1)} % · ungeputzt + PSM 6 ${(a.aus * 100).toFixed(1)} %; Winkel ${a.stand.letzte?.winkel?.toFixed(2)}°`);
  ok('Putzen wirkt: geputzt + PSM 3 weniger Zeichenfehler als ungeputzt + PSM 6', a.an < a.aus && a.an < 0.15, `${a.an} / ${a.aus}`);
  ok('gespeichertes Bild bleibt Pixel für Pixel unverändert', a.vorher === a.nachher);
  ok('Schräglage 1,5° erkannt und geradegezogen, gerechnet im Worker', a.stand.letzte?.gedreht && Math.abs(Math.abs(a.stand.letzte.winkel) - 1.5) < 0.1 && a.stand.letzte.imHintergrund === true, JSON.stringify(a.stand.letzte));
  ok('Kästen auf dem Original (Zeilen unten < 8 px daneben)', a.ab.filter((z) => z.n >= 20).length >= 3 && a.ab.filter((z) => z.n >= 20).every((z) => z.d < 8), JSON.stringify(a.ab.slice(-4)));
  ok('Wortebene: Wörter mit Sicherheit, unsichere unter der Schwelle (Tesseract 0,63)', a.wort.n >= 150 && a.wort.schwelle === 0.63 && a.wort.leser === 'tesseract' && a.wort.teil, JSON.stringify(a.wort));
  ok('Prüfkern (pruefer-anhang.js) ausgelassen: ohne Hülle, ungeputzt, liest', a.pk && a.pk.huelle === false && /Probe/.test(a.pk.text) && a.standNach.ausgelassen === 1 && a.standNach.geputzt === a.stand.geputzt, JSON.stringify(a.pk));

  // ---------- B: Genau (PaddleOCR), 1 Faden ----------
  const b = await page.evaluate(async (SEITE) => {
    const P = eval(SEITE), wahr = P.zeilen.join(' ');
    window.WFPLesekern.waehlen('genau');
    const w = await window.Tesseract.createWorker('deu', 1, window.__opt());
    const t0 = performance.now(); const e = await w.recognize(P.c, {}, { blocks: true, text: true }); const ms = performance.now() - t0;
    const text = window.__zeilen(e).map((l) => l.text).join(' '); const letzte = { ...window.WFPLesekern.stand.letzte };
    const echt = window.WFPPaddleLeser.lesen; let versuche = 0; window.WFPPaddleLeser.lesen = () => { versuche++; return Promise.reject(new Error('Probe: Modell fehlt')); };
    const e2 = await w.recognize(P.c, {}, { blocks: true, text: true }); const ersatz = { ...window.WFPLesekern.stand.letzte };
    const e3 = await w.recognize(P.c, {}, { blocks: true, text: true }); const danach = { versuche, wahl: window.WFPLesekern.wahl(), leser: window.WFPLesekern.stand.letzte.leser, ersatz: window.WFPLesekern.stand.letzte.ersatz || null, liest: /Zeile/.test(e3.data.text) }; window.WFPPaddleLeser.lesen = echt;
    await w.terminate(); window.WFPLesekern.waehlen('schnell');
    return { ms, cer: window.__lev(wahr, text) / wahr.length, letzte, ersatz, danach, ersatzText: e2.data.text.slice(0, 40), schwelle: e.data.unsicherSchwelle, threads: window.WFPPaddleLeser.letzte()?.threads };
  }, SEITE);
  console.log(`  PaddleOCR ${(b.ms / 1000).toFixed(1)} s (Fäden ${b.threads}), Zeichenfehler ${(b.cer * 100).toFixed(1)} %`);
  ok('Genau: PaddleOCR liest die geputzte Seite genauer als Tesseract', b.letzte.leser === 'paddle' && !b.letzte.ersatz && b.cer < 0.03 && b.cer <= a.an, `${b.cer} · ${JSON.stringify(b.letzte)}`);
  ok('Genau: Schwelle unsicherer Wörter 0,52 (PaddleOCR)', b.schwelle === 0.52);
  ok('Genau scheitert → Tesseract liest dieselbe Seite (Ersatz)', b.ersatz.leser === 'tesseract' && /Probe: Modell fehlt/.test(b.ersatz.ersatz || '') && /Zeile/.test(b.ersatzText), JSON.stringify(b.ersatz));
  ok('nach einem Fehlschlag wird „Genau“ bis zum Neustart nicht mehr versucht, die Wahl bleibt gemerkt', b.danach.versuche === 1 && b.danach.leser === 'tesseract' && !b.danach.ersatz && b.danach.wahl === 'genau' && b.danach.liest, JSON.stringify(b.danach));
  // Einstellungen: Texterkennung (360 px)
  await page.setViewportSize({ width: 360, height: 800 });
  await page.evaluate(() => window.__p.navigate('settings'));
  await page.waitForSelector('[data-texterkennung]', { timeout: 15000 }).catch(() => null);
  const e = await page.evaluate(() => { const k = document.querySelector('[data-texterkennung]'); return k && { text: k.textContent, breit: document.documentElement.scrollWidth, knoepfe: [...k.querySelectorAll('.seg')].map((x) => x.textContent + (x.classList.contains('active') ? '*' : '')) }; });
  ok('Einstellungen → Texterkennung: Genau/Schnell, „ab Werk“, Lizenzzeile, kein Querlaufen bei 360 px', e && /Genau \(PaddleOCR\)/.test(e.text) && /Schnell \(Tesseract\)/.test(e.text) && /Apache-2\.0/.test(e.text) && /ONNX Runtime Web \(MIT\)/.test(e.text) && e.knoepfe.some((x) => /ab Werk\*$/.test(x)) && e.breit <= 360, JSON.stringify(e));
  await page.click('[data-texterkennung] .seg:first-child');
  ok('Wahl „Genau“ wird gemerkt', await page.evaluate(() => localStorage.getItem('blpr_texterkennung_v1') === 'genau' && window.WFPLesekern.wahl() === 'genau'));
  ok('die Einstellungen sagen sichtbar, dass bis zum Neustart „Schnell“ liest', await page.evaluate(() => { const p = document.querySelector('[data-ocr-ausfall]'); return !!p && p.getClientRects().length > 0 && /Bis zum Neustart liest „Schnell“/.test(p.textContent) && document.documentElement.scrollWidth <= 360; }));
  await page.click('[data-texterkennung] .seg:nth-child(2)'); ok('bei „Schnell“ kein Hinweis', await page.evaluate(() => !document.querySelector('[data-ocr-ausfall]')));
  ok('keine Seitenfehler (A/B)', fehler.length === 0, fehler.join(' | '));
  await page.close();

  // ---------- C: Windows-Lage (COOP/COEP auf allen Antworten) ----------
  if (nurInDerApp(WURZEL, 'windows/src-tauri/tauri.conf.json')) auslassen('Teil C, Windows-Lage'); else {
  const s2 = await server(true);
  const { page: p3 } = await seite(s2); // isolierte PWA: trotzdem „Schnell“ (Klaus: Genau ab Werk nur unter Windows)
  ok('isolierte PWA (kein Windows): „Schnell“ ab Werk', await p3.evaluate(() => self.crossOriginIsolated && window.WFPLesekern.vorgabe === 'schnell')); await p3.close();
  const { page: p2, fehler: f2, blockiert } = await seite(s2, 1100, true);
  const c = await p2.evaluate(async ({ fremdUrl }) => {
    const bild = await new Promise((ok) => { const i = new Image(); i.onload = () => ok('geladen'); i.onerror = () => ok('blockiert'); i.src = fremdUrl; });
    const rahmen = async (src) => { const f = document.createElement('iframe'); f.src = src; document.body.append(f); const r = await new Promise((ok) => { f.onload = () => { try { ok(!!f.contentDocument?.body?.innerHTML.length); } catch { ok(false); } }; setTimeout(() => ok(false), 8000); }); f.remove(); return r; };
    const calc = await rahmen('apps/calculate/index.html'), verbund = null;
    await window.__tess();
    const w = await window.Tesseract.createWorker('deu', 1, window.__opt());
    const cv = document.createElement('canvas'); cv.width = 1654; cv.height = 1200; const x = cv.getContext('2d'); x.fillStyle = '#f4ecbc'; x.fillRect(0, 0, cv.width, cv.height);
    x.fillStyle = '#1d1d1d'; x.font = '34px sans-serif'; for (let i = 0; i < 10; i++) x.fillText('Zeile ' + (i + 1) + ' Erfundene Unterlage Betrag ' + (100 + i) + ' Euro', 150, 120 + i * 90);
    const e = await w.recognize(cv, {}, { blocks: true, text: true }); await w.terminate();
    return { isoliert: self.crossOriginIsolated, mehrfaden: window.WFPPaddleLeser.mehrfaden(), vorgabe: window.WFPLesekern.vorgabe, leser: window.WFPLesekern.stand.letzte?.leser, ersatz: window.WFPLesekern.stand.letzte?.ersatz || null, threads: window.WFPPaddleLeser.letzte()?.threads, text: e.data.text.slice(0, 40), bild, calc, verbund };
  }, { fremdUrl: 'http://127.0.0.1:' + fremd.address().port + '/bild.png' });
  console.log('  Windows-Lage:', JSON.stringify(c));
  ok('isoliert (COOP/COEP wie tauri.conf.json), mehrere Fäden möglich', c.isoliert === true && c.mehrfaden === true);
  ok('Windows: isoliert + mehrere Kerne → „Genau“ ab Werk; PaddleOCR liest mit mehreren Fäden', c.vorgabe === 'genau' && c.leser === 'paddle' && c.threads > 1, JSON.stringify(c));
  ok('Windows: die Rechenfäden holen ihre Datei nicht selbst (die WebView2 liefert sie ihnen nicht)', !s2.innere, s2.innere);
  ok('Rahmen Angebotsplaner lädt in der isolierten Seite', c.calc === true);
  ok('fremdes Bild ohne CORP lädt (credentialless)', c.bild === 'geladen');
  ok('keine Blockade durch Isolation (Worker, blob:, Cross-Origin)', blockiert.length === 0, blockiert.join(' | '));
  ok('keine Seitenfehler (C)', f2.length === 0, f2.join(' | '));
  s2.close();
  }
} catch (e) { ok('Probe lief durch', false, e.stack || e.message); }
await browser.close(); s1.close(); fremd.close();
console.log(`\n— ${gruen} grün, ${rot} ROT —`);
process.exit(rot ? 1 : 0);
