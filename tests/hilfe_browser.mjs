// tests/hilfe_browser.mjs — Server und Browser für die Proben smoke_ki_maske, smoke_eingaben, smoke_pruefkern.
// BLP_WURZEL = andere Kopie (Gegenprobe). Rückgabe der Proben: 0 grün · 1 ROT · 2 nicht lauffähig (kein Grün).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, extname, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const WURZEL = resolve(process.env.BLP_WURZEL || join(dirname(fileURLToPath(import.meta.url)), '..'));
const TYP = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };

export async function probe(name, kopf, seite, lauf) {
  let gruen = 0, rot = 0;
  const ok = (n, wahr, info) => { if (wahr) { gruen++; console.log('  ✓ ' + n); } else { rot++; console.log('  ✗ ROT: ' + n + (info ? '  — ' + String(info).slice(0, 700) : '')); } };
  const require = createRequire(import.meta.url);
  let pw; try { pw = require('playwright-core'); } catch { try { pw = require('playwright'); } catch { console.log('nicht lauffähig: playwright(-core) fehlt'); process.exit(2); } }
  const html = `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="./assets/tokens.css"><link rel="stylesheet" href="./assets/app.css">${kopf}</head><body><div id="app"></div><script type="module">${seite}\nwindow.__bereit = true;</script></body></html>`;
  const server = createServer(async (req, res) => {
    const pfad = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (pfad === '/__probe.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(html); }
    const datei = join(WURZEL, pfad); if (!datei.startsWith(WURZEL)) { res.writeHead(403); return res.end(); }
    try { const b = await readFile(datei); res.writeHead(200, { 'content-type': TYP[extname(datei)] || 'application/octet-stream' }); res.end(b); } catch { res.writeHead(404); res.end(); }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const pfadC = ['/opt/pw-browsers/chromium', process.env.CHROMIUM].find((p) => p && existsSync(p));
  let browser; try { browser = await pw.chromium.launch({ ...(pfadC ? { executablePath: pfadC } : {}), args: ['--no-sandbox'] }); } catch (e) { console.log('nicht lauffähig: Chromium startet nicht — ' + e.message); server.close(); process.exit(2); }
  const fehler = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1300, height: 800 } });
    page.on('pageerror', (e) => fehler.push(e.message));
    await lauf({ page, ok, fehler, start: async () => { await page.goto(`http://127.0.0.1:${server.address().port}/__probe.html`); await page.waitForFunction(() => window.__bereit === true, null, { timeout: 20000 }); } });
    ok('keine Skriptfehler auf der Seite', fehler.length === 0, fehler.join(' | '));
  } catch (e) { rot++; console.log('  ✗ ROT: Probe gestolpert — ' + String((e && e.message) || e).slice(0, 500) + ' ' + fehler.join(' | ').slice(0, 300)); }
  await browser.close(); server.close();
  console.log(`\n— ${name}: ${gruen} grün, ${rot} ROT —`);
  process.exit(rot ? 1 : 0);
}
