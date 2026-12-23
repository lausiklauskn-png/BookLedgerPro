// tests/smoke_genau_haengt.mjs — „Genau“ antwortet nie: am Ende muss trotzdem Text dastehen (22.12.2026, Fund aus dem Datei-Organizer).
// Dort brach eine eigene Frist um recognize() ab, bevor „Genau“ nach 120 s selbst aufgab; „Schnell“ sprang nicht ein, die Seite blieb leer.
// Echter Browser, echtes Tesseract, die Modelle von „Genau“ kommen absichtlich nie an. Wege: Stapel prüfen (zwei gescannte Seiten) und Scanner.
// „Foto aufnehmen“ liest auf dem Gerät keinen Text (nur Blattkanten), dort gibt es keine Frist.
// Fristen ab 60 s laufen in der Probe 30-mal so schnell (alle gleich, das Verhältnis bleibt); ECHT=1 wartet die vollen 120 s.
// Geprüft wird, dass alle Zeilen da sind, nicht jede Ziffer: wie genau „Schnell“ liest, hängt an der Schriftart des Rechners (CI: 123,50 statt 128,50) und ist Sache von smoke_lesekern.
// Rückgabe 0 grün · 1 ROT · 2 nicht lauffähig. BLP_WURZEL = andere Kopie (Gegenprobe).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, extname, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const WURZEL = resolve(process.env.BLP_WURZEL || join(dirname(fileURLToPath(import.meta.url)), '..')), ECHT = process.env.ECHT === '1', require = createRequire(import.meta.url);
let pw; try { pw = require('playwright-core'); } catch { try { pw = require('playwright'); } catch { console.log('nicht lauffähig: playwright(-core) fehlt'); process.exit(2); } }
const CHROMIUM = [process.env.CHROMIUM, '/opt/pw-browsers/chromium'].find((p) => p && existsSync(p));
let gruen = 0, rot = 0; const ok = (name, cond, info) => { if (cond) { gruen++; console.log('  ✓ ' + name); } else { rot++; console.log('  ✗ ROT: ' + name + (info ? '  — ' + String(info).slice(0, 400) : '')); } };
const PROBE = `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<script src="./assets/lesekern/seite-putzen.js" defer></script><script src="./assets/lesekern/paddle-leser.js" defer></script><script src="./assets/lesekern-anschluss.js" defer></script>
</head><body><div id="app"></div><script type="module">
import { setupVault } from './src/core/vault.js'; import { hydrateSettings, updateSettings, navigate } from './src/state.js'; import { renderShell } from './src/ui/shell.js'; import { listBelege, getBelegText } from './src/domain/documents.js';
await setupVault('probe-passwort-123'); await hydrateSettings(); await updateSettings({ nutzungsmodus: 'selbststaendig', einrichtungFertig: true }); renderShell(document.getElementById('app'), {});
window.__p = { navigate, listBelege, getBelegText, L: await import('./src/ui/stapelLesen.js') }; window.__bereit = true;
</script></body></html>`;
const TYP = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.png': 'image/png' };
let haengt = 0; const offen = new Set();
const server = createServer(async (req, res) => {
  const pfad = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (pfad === '/__probe.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(PROBE); }
  if (/lesekern\/modelle\//.test(pfad)) { haengt++; offen.add(res); return; }   // kommt nie an
  const datei = join(WURZEL, pfad); if (!datei.startsWith(WURZEL)) { res.writeHead(403); return res.end(); }
  try { const b = await readFile(datei); res.writeHead(200, { 'content-type': TYP[extname(datei)] || 'application/octet-stream' }); res.end(b); } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
let browser; try { browser = await pw.chromium.launch({ ...(CHROMIUM ? { executablePath: CHROMIUM } : {}), args: ['--no-sandbox'] }); } catch (e) { console.log('nicht lauffähig: Chromium startet nicht — ' + e.message); server.close(); process.exit(2); }
const GEDULD = ECHT ? 300000 : 150000;
async function seite() {
  const p = await (await browser.newContext({ viewport: { width: 1100, height: 900 } })).newPage(); p.on('dialog', (d) => d.accept());
  await p.addInitScript((echt) => {
    localStorage.setItem('blpr_texterkennung_v1', 'genau'); window.__fristen = [];
    const uhr = window.setTimeout; window.setTimeout = (f, ms, ...a) => { if (ms >= 60000) window.__fristen.push(ms); return uhr(f, !echt && ms >= 60000 ? ms / 30 : ms, ...a); };
  }, ECHT);
  await p.goto(`http://127.0.0.1:${server.address().port}/__probe.html`); await p.waitForFunction(() => window.__bereit === true, null, { timeout: 30000 });
  await p.evaluate(() => { window.__blatt = (zeilen) => { const c = document.createElement('canvas'); c.width = 1240; c.height = 1754; const x = c.getContext('2d'); x.fillStyle = '#fbf8ef'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#111'; x.font = '40px sans-serif'; zeilen.forEach((z, i) => x.fillText(z, 120, 200 + i * 70)); return c; }; });
  return p;
}
async function stapel() {
  const p = await seite(), r = await p.evaluate(async () => {
    await new Promise((g, n) => { const s = document.createElement('script'); s.src = './assets/wfpdf/pdf-lib.min.js'; s.onload = g; s.onerror = n; document.head.appendChild(s); });
    const d = await window.PDFLib.PDFDocument.create();
    for (const z of [['Rechnung Nr. 4711', 'Betrag 128,50 EUR', 'Musterstadt'], ['Lieferschein 8150', 'Druckerpapier 5 Pakete', 'Musterstadt']]) { const png = await d.embedPng(window.__blatt(z).toDataURL('image/png')); d.addPage([595.28, 841.89]).drawImage(png, { x: 0, y: 0, width: 595.28, height: 841.89 }); }
    const t = performance.now(), zeit = []; let fehler = '', a = null;
    try { a = await window.__p.L.stapelLesen(new File([await d.save()], 'haengt.pdf', { type: 'application/pdf' }), () => zeit.push(Math.round(performance.now() - t))); } catch (e) { fehler = String(e && e.message || e); }
    return { fehler, texte: (a?.seiten || []).map((s) => (s.zeilen || []).map((z) => z.text).join(' ')), ms: Math.round(performance.now() - t), stand: { ...window.WFPLesekern.stand, letzte: undefined }, fristen: window.__fristen };
  });
  ok('Stapel: „Genau“ hing wirklich und gab selbst auf', r.stand.ausgefallen === true && /Zeit abgelaufen/.test(r.stand.ersatzGrund || '') && r.fristen.length === 1, JSON.stringify(r));
  ok('Stapel: beide Seiten haben am Ende Text', !r.fehler && ['Rechnung', 'Betrag', 'Musterstadt'].every((w) => r.texte[0].includes(w)) && ['Lieferschein', 'Druckerpapier', 'Musterstadt'].every((w) => r.texte[1].includes(w)), JSON.stringify(r));
  ok('Stapel: nur die erste Seite wartete (eine Frist, danach gleich „Schnell“)', r.stand.ersatz === 1 && r.stand.geputzt >= 2, JSON.stringify(r)); console.log('    Stapel fertig nach ' + (r.ms / 1000).toFixed(1) + ' s');
}
async function scanner() {
  const p = await seite(); await p.evaluate(() => window.__p.navigate('documents')); await p.click('[data-scan-start]', { timeout: 30000 });
  await p.waitForFunction(() => window.WFP && window.WFP.Scanner && document.querySelector('.scan'), null, { timeout: 60000 });
  await p.evaluate(async () => { const c = document.createElement('canvas'); c.width = 1500; c.height = 2000; const x = c.getContext('2d'); x.fillStyle = '#2b2a2e'; x.fillRect(0, 0, 1500, 2000); x.drawImage(window.__blatt(['Rechnung Nr. 4711', 'Betrag 128,50 EUR', 'Musterstadt']), 130, 120);
    await window.WFP.Scanner.hinzu([new File([await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.92))], 'foto.jpg', { type: 'image/jpeg' })]); });
  await p.waitForFunction(() => { const s = window.WFP.Scanner.zustand().seiten; return s.length === 1 && s[0].ecken && s[0].erkennung; }, null, { timeout: 90000 });
  const t = Date.now(); await p.click('.scan [data-fertig]'); await p.waitForTimeout(500); const frage = await p.$('.scan-dlg [data-j]'); if (frage) await frage.click();
  await p.waitForFunction(() => window.__blpImport && window.__blpImport.quelle === 'scanner', null, { timeout: GEDULD }).catch(() => null);
  const r = await p.evaluate(async () => { const b = (await window.__p.listBelege())[0]; return { text: b ? await window.__p.getBelegText(b.id) : '', stand: { ...window.WFPLesekern.stand, letzte: undefined }, fristen: window.__fristen }; });
  ok('Scanner: „Genau“ hing wirklich und gab selbst auf', r.stand.ausgefallen === true && /Zeit abgelaufen/.test(r.stand.ersatzGrund || ''), JSON.stringify(r));
  ok('Scanner: der abgelegte Beleg hat Text', ['Rechnung', 'Betrag', 'Musterstadt'].every((w) => r.text.includes(w)), JSON.stringify(r)); console.log('    Scanner fertig nach ' + ((Date.now() - t) / 1000).toFixed(1) + ' s');
}
try { await Promise.all([stapel(), scanner()]); ok('die Modelle von „Genau“ wurden angefragt und kamen nie an', haengt >= 2, String(haengt)); }
catch (e) { rot++; console.log('  ✗ ROT: Probe gestolpert — ' + (e && e.message || e)); }
for (const r of offen) r.destroy(); await browser.close(); server.close(); server.closeAllConnections?.();
console.log(`\n— „Genau“ hängt: ${gruen} grün, ${rot} ROT —`); process.exit(rot ? 1 : 0);
