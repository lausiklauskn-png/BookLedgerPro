// tests/smoke_abrufe.mjs — leeres Gerät, jeder Abruf nach draußen wird mitgeschrieben (28.12.2026: „Antwort holen“ und „Passendes Konto finden“ holten
// das Sprachmodell, 118 MB, ungefragt). Echte index.html, echter Tresor, erfundene Belege, Suche nach Bedeutung eingeschaltet, kein Schlüssel hinterlegt.
//   A  Netz aus: jeder sichtbare Knopf in jeder Ansicht, jede Rückfrage mit Nein beantwortet → nichts geht hinaus
//   B  Mycel-Fenster und Siegel: jeder Knopf, Netz aus → nichts; Netz an → nur das Relais
//   C  Angebotsplaner und Bedarfsanalyse: jeder Reiter, jeder Knopf, jedes Netz-Fenster → nichts ohne Ja (Relais nur dort, wo verbunden wird)
//   E  die übrigen Seiten, die BookLedgerPro mitbringt: Öffnen holt nichts
//   D  die Wege nach Bedeutung einzeln: Nein lädt nichts, erst ein Ja mit Größenangabe lädt
//   F  das bestätigte Laden dauert: ein zweiter Tipp, „Anderen antworten“ und eine Suche dazwischen warten darauf, statt es zu verwerfen (langsames, gestelltes Modell)
// TEIL=ABCDEF einzelne Teile · BLP_WURZEL = andere Kopie (Gegenprobe) · Rückgabe 0 grün · 1 ROT · 2 nicht lauffähig. ⚠ Kein echtes Gerät, kein echtes Relais.
import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { existsSync, readdirSync } from 'node:fs';
import { join, extname, resolve, dirname } from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const HIER = join(dirname(fileURLToPath(import.meta.url)), '..'), W = resolve(process.env.BLP_WURZEL || HIER), require = createRequire(import.meta.url), da = (t) => (process.env.TEIL || 'ABCDEF').includes(t);
let pw; try { pw = require('playwright-core'); } catch { try { pw = require('playwright'); } catch { console.log('nicht lauffähig: playwright(-core) fehlt'); process.exit(2); } }
let gruen = 0, rot = 0; const ok = (n, w, i) => { if (w) { gruen++; console.log('  ✓ ' + n); } else { rot++; console.log('  ✗ ROT: ' + n + '  — ' + String(i ?? '').slice(0, 900)); } };
const TYP = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  let d = join(W, p); if (!d.startsWith(W)) { r.writeHead(403); return r.end(); } if (!existsSync(d)) d = join(HIER, p);
  try { const b = await readFile(d); r.writeHead(200, { 'content-type': TYP[extname(d)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); }
});
await new Promise((f) => server.listen(0, '127.0.0.1', f)); const url = `http://127.0.0.1:${server.address().port}/`;
const chrom = ['/opt/pw-browsers/chromium', process.env.CHROMIUM].find((p) => p && existsSync(p));
let browser; try { browser = await pw.chromium.launch({ ...(chrom ? { executablePath: chrom } : {}), args: ['--no-sandbox'] }); } catch (e) { console.log('nicht lauffähig: Chromium startet nicht — ' + e.message); process.exit(2); }
const warte = (ms) => new Promise((r) => setTimeout(r, ms));

/** Ein leeres Gerät: draussen = jeder Abruf (mit dem Knopf, der davor kam), relais = jede Verbindung, fragen = jede Rückfrage. Alles nach draußen wird abgebrochen. */
async function geraet() {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block', acceptDownloads: true });
  const g = { ctx, knopf: 'Start', draussen: [], relais: [], fragen: [], ja: false, knoepfe: 0 };
  await ctx.route((u) => /^https?:$/.test(u.protocol) && u.hostname !== '127.0.0.1', (r) => { g.draussen.push(g.knopf + ' → ' + r.request().url().slice(0, 110)); return r.abort(); });
  await ctx.routeWebSocket(/.*/, (ws) => { g.relais.push(g.knopf + ' → ' + ws.url()); ws.onMessage((m) => { try { const d = JSON.parse(m); if (d[0] === 'REQ') ws.send(JSON.stringify(['EOSE', d[1]])); if (d[0] === 'EVENT') ws.send(JSON.stringify(['OK', d[1].id, true, ''])); } catch { /* egal */ } }); });
  ctx.on('page', (p) => { p.on('dialog', async (d) => { g.fragen.push(g.knopf + ' → ' + d.message()); await (g.ja ? d.accept() : d.dismiss()).catch(() => {}); }); if (g.page && p !== g.page) setTimeout(() => p.close().catch(() => {}), 1500); });
  g.page = await ctx.newPage(); return g;
}
const PW = 'probe-passwort-123';
/** Öffnet die echte Startseite und entsperrt; beim ersten Mal mit erfundenen Belegen. */
async function app(g) {
  const p = g.page; await p.goto(url); await p.waitForFunction(() => window.SbkimEmbedding && window.SbkimEmbedding.__blpTor !== undefined || document.getElementById('sbkim-rdv-btn'), null, { timeout: 40000 }).catch(() => {});
  await p.waitForFunction(() => document.getElementById('sbkim-rdv-btn'), null, { timeout: 40000 });
  await p.evaluate(async (pw) => {
    const V = await import('/src/core/vault.js'), S = await import('/src/state.js'), D = await import('/src/domain/documents.js'), St = await import('/src/domain/store.js'), Sh = await import('/src/ui/shell.js');
    const neu = !(await V.vaultExists()); await (neu ? V.setupVault : V.unlockVault)(pw); await S.hydrateSettings();
    await S.updateSettings({ alleEinstellungen: true, nutzungsmodus: 'berater', einrichtungFertig: true, bedeutungssuche: 'an' }); await St.ensureAccountsSeeded();
    if (neu) for (const [n, t] of [['Diesel.pdf', 'Rechnung Diesel 48 Liter, 72,30 EUR'], ['Miete.pdf', 'Miete Büro Oktober, 890,00 EUR']]) { const b = await D.saveBeleg(new File([new TextEncoder().encode('%PDF-1.4 ' + n)], n, { type: 'application/pdf' })); await D.setBelegText(b.id, t); }
    window.__p = { navigate: S.navigate, NAV: Sh.NAV_KEYS, S }; Sh.renderShell(document.getElementById('app-root'), { onLock: () => {} });
  }, PW);
}
// Sperren, Neuladen und Wechsel der Buchhaltung beenden nur die Runde; Dateien und Kamera öffnen Fenster des Systems
const AUSLASSEN = /sperren|abmelden|neu laden$|zur anmeldung|löschen|tests? öffnen|zurücksetzen|An BookLedgerPro/i;   // „An BookLedgerPro“ verlässt im eigenen Fenster die Seite (im Rahmen fängt es die Brücke ab)
/** Drückt jeden sichtbaren Knopf unter `wo` einmal; `stellen` stellt davor jedes Mal den Ausgang her. Felder für Text werden vorher gefüllt. */
async function alleKnoepfe(g, f, name, wo, stellen, takt = 90) {
  const zahl = async () => f().evaluate((wo) => [...document.querySelectorAll(wo)].flatMap((w) => [...w.querySelectorAll('button, [role=button], [role=switch], summary, input[type=checkbox]')]).length, wo);
  // Teile einer Ansicht erscheinen später (Belege, Einstellungen): erst drücken, wenn die Zahl der Knöpfe steht. Auf einem langsamen Rechner blieben sonst welche ungedrückt.
  const steht = async () => { await stellen(); let vor = -1, gleich = 0; for (let k = 0; k < 50 && gleich < 3; k++) { const n = await zahl().catch(() => -1); gleich = n === vor ? gleich + 1 : 0; vor = n; await warte(25); } return vor; };
  for (let i = 0, n = await steht(); i < Math.min(n, 140); i++) {
    if (i) await steht();
    const was = await f().evaluate(([wo, i, raus]) => {
      const alle = [...document.querySelectorAll(wo)].flatMap((w) => [...w.querySelectorAll('button, [role=button], [role=switch], summary, input[type=checkbox]')]), b = alle[i]; if (!b || !b.getClientRects().length || b.disabled || b.matches('[data-net-an]')) return '';   // „Netz verwenden“ ist Teil B
      const text = (b.textContent || b.title || b.getAttribute('aria-label') || b.type || '').trim().replace(/\s+/g, ' ').slice(0, 50); if (new RegExp(raus, 'i').test(text + ' ' + (b.title || ''))) return '';
      for (const w of document.querySelectorAll(wo)) for (const x of w.querySelectorAll('input:not([type]), input[type=text], input[type=search], textarea')) if (!x.value && x.getClientRects().length) { x.value = 'Diesel'; x.dispatchEvent(new Event('input', { bubbles: true })); }
      window.__knopf = b; return text || '(ohne Namen)'; }, [wo, i, AUSLASSEN.source]).catch(() => '');
    if (!was) continue;
    g.knopf = name + ' · ' + was; g.knoepfe++;
    await f().evaluate(([wo, i]) => { const b = window.__knopf && window.__knopf.isConnected ? window.__knopf : [...document.querySelectorAll(wo)].flatMap((w) => [...w.querySelectorAll('button, [role=button], [role=switch], summary, input[type=checkbox]')])[i]; b && b.click(); }, [wo, i]).catch(() => {});
    await warte(takt);
  }
}
const eindeutig = (l) => [...new Set(l)].join(' | ');

try {
  if (da('A')) {
    const g = await geraet(); await app(g); g.draussen.length && ok('A Öffnen holt nichts', false, eindeutig(g.draussen));
    const ansichten = (await g.page.evaluate(() => window.__p.NAV)).filter((x) => !['calculate', 'needs'].includes(x));
    for (const v of ansichten) {
      const stellen = async () => {
        if (!(await g.page.evaluate(() => !!window.__p).catch(() => false))) { await warte(300); await app(g); }
        await g.page.evaluate((v) => { document.querySelectorAll('.modal-overlay, .overlay, dialog[open], [data-rechtsseite]').forEach((x) => x.remove()); window.__p.navigate('dashboard'); window.__p.navigate(v); }, v).catch(() => {}); await warte(70);
      };
      await alleKnoepfe(g, () => g.page, v, '#app-root .content', stellen);
    }
    ok(`A Netz aus, ${ansichten.length} Ansichten, ${g.knoepfe} Knöpfe, jede Rückfrage mit Nein: kein Abruf nach draußen, keine Verbindung`, ansichten.length > 20 && g.knoepfe > 150 && !g.draussen.length && !g.relais.length, `${ansichten.length}/${g.knoepfe} ` + eindeutig([...g.draussen, ...g.relais]));
    await g.ctx.close();
  }
  /** Legt eine (leere) Kopie des Sprachmodells hin, wie die Belegsuche sie hinterlässt. */
  const kopieHin = (p, basis = 'https://huggingface.co/Xenova/multilingual-e5-small/resolve/main/') => p.evaluate(async (basis) => { const c = await caches.open('transformers-cache'); for (const d of ['config.json', 'tokenizer.json', 'tokenizer_config.json', 'onnx/model_quantized.onnx']) await c.put(basis + d, new Response('{}')); }, basis);
  const antwortHolen = (p) => p.evaluate(() => { document.getElementById('sbkim-rdv-q').value = 'Diesel ' + Date.now(); [...document.querySelectorAll('#sbkim-rdv-panel button')].find((b) => /Antwort holen/.test(b.textContent)).click(); });
  const fenster = async (p) => { await p.evaluate(() => { const b = document.getElementById('sbkim-rdv-btn'), x = document.getElementById('sbkim-rdv-panel'); document.querySelectorAll('dialog[open]').forEach((d) => d.close()); if (!x || !x.getClientRects().length) b.click(); }).catch(() => {}); await warte(60); };
  const siegel = async (p) => { await p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); const m = window.SbkimSiegel._meta; if (!m.modalOpen) (document.getElementById(m.badgeId) || document.querySelector(m.badgeSelector || m.defaultSelector)).click(); }).catch(() => {}); await warte(60); };
  /** Alle Knöpfe des Mycel-Fensters, dann alle des Siegel-Fensters samt dem Werkzeug „Eigene Identität & Spore“. */
  const netzFenster = async (g, name) => {
    const n = g.knoepfe; await alleKnoepfe(g, () => g.page, name + ' Mycel', '#sbkim-rdv-panel', () => fenster(g.page), 160); const m = g.knoepfe - n;
    await alleKnoepfe(g, () => g.page, name + ' Siegel', '#sbkim-siegel-modal', () => siegel(g.page), 160); return [m, g.knoepfe - n - m];
  };
  if (da('B')) {
    const g = await geraet(); await app(g); const aus = await netzFenster(g, 'aus');
    ok(`B Netz aus: ${aus[0]} Knöpfe im Mycel-Fenster, ${aus[1]} im Siegel: kein Abruf, keine Verbindung`, aus[0] >= 12 && aus[1] >= 5 && !g.draussen.length && !g.relais.length, aus + ' ' + eindeutig([...g.draussen, ...g.relais]));
    // Liegt das Modell auf dem Gerät, holte „Antwort holen“ trotz ausgeschaltetem Netz noch das Programm dazu
    await kopieHin(g.page); await fenster(g.page); g.knopf = 'aus, Modell da · Antwort holen'; await antwortHolen(g.page); await warte(900);
    ok('B Netz aus, Modell auf dem Gerät: auch dann holt „Antwort holen“ nichts', !g.draussen.length && !g.relais.length, eindeutig([...g.draussen, ...g.relais])); await g.page.evaluate(() => caches.delete('transformers-cache'));
    await g.page.evaluate(() => window.BLP_NETZ.schalten(true)); await app(g); await warte(400); g.draussen.length = 0; g.fragen.length = 0;
    await fenster(g.page); g.knopf = 'an, frisch geöffnet · Antwort holen'; await antwortHolen(g.page); await warte(900);
    ok('B Netz an, „Antwort holen“ als Erstes nach dem Öffnen: nur das Relais, kein Modell, keine Frage danach', !g.draussen.length && !g.fragen.length && g.relais.some((x) => x.startsWith(g.knopf) || /wss:/.test(x)), eindeutig([...g.draussen, ...g.fragen, ...g.relais])); const an = await netzFenster(g, 'an');
    ok(`B Netz an, dieselben Knöpfe: nur das Relais, sonst kein Abruf`, an[0] >= 12 && !g.draussen.length && g.relais.length > 0 && g.relais.every((x) => x.includes('wss://relay.family-projekt.de')), an + ' ' + eindeutig([...g.draussen, ...g.relais]));
    ok('B das Verbinden ohne Sprachmodell fragt vorher und nennt die Größe', g.fragen.some((x) => /118 MB/.test(x)), eindeutig(g.fragen).slice(0, 500));
    await g.ctx.close();
  }
  if (da('C')) for (const [ordner, name, bereit] of [['calculate', 'Angebotsplaner', () => window.WC_KNOTEN_BEREIT], ['needs', 'Bedarfsanalyse', () => window.WN_KNOTEN_BEREIT]]) {
    const g = await geraet(), oeffnen = async () => { await g.page.goto(url + 'apps/' + ordner + '/index.html'); await g.page.waitForFunction(bereit, null, { timeout: 40000 }); };
    await oeffnen(); await warte(1200); ok(`C ${name}: beim Öffnen kein Abruf, keine Verbindung`, !g.draussen.length && !g.relais.length, eindeutig([...g.draussen, ...g.relais]));
    const reiter = await g.page.$$eval('#reiter [data-reiter]', (l) => l.map((x) => x.dataset.reiter));
    for (const r of reiter) await alleKnoepfe(g, () => g.page, `${name} ${r}`, '#inhalt', async () => { if (!g.page.url().includes('/apps/' + ordner)) await oeffnen(); await g.page.evaluate((r) => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); document.querySelector(`#reiter [data-reiter="${r}"]`)?.click(); }, r).catch(() => {}); await warte(40); }, 60);
    ok(`C ${name}: ${reiter.length} Reiter, ${g.knoepfe} Knöpfe, jede Rückfrage mit Nein: kein Abruf, keine Verbindung`, reiter.length >= 4 && g.knoepfe > 25 && !g.draussen.length && !g.relais.length, `${reiter.length}/${g.knoepfe} ` + eindeutig([...g.draussen, ...g.relais]));
    await oeffnen(); const n = await netzFenster(g, name);
    ok(`C ${name}: ${n[0]} Knöpfe im Mycel-Fenster, ${n[1]} im Siegel: höchstens das Relais, kein Abruf`, n[0] >= 12 && n[1] >= 5 && !g.draussen.length && g.relais.every((x) => x.includes('wss://relay.family-projekt.de')), n + ' ' + eindeutig([...g.draussen, ...g.relais.filter((x) => !x.includes('wss://relay.family-projekt.de'))]));
    await g.ctx.close();
  }
  if (da('E')) {
    const g = await geraet(), seiten = [...readdirSync(W).filter((x) => /\.html$/.test(x) && x !== 'index.html'), ...readdirSync(join(W, 'sbkim')).filter((x) => /\.html$/.test(x)).map((x) => 'sbkim/' + x), 'assets/discovery/discovery.html'].filter((x) => existsSync(join(HIER, x)));
    for (const s of seiten) { g.knopf = s; await g.page.goto(url + s).catch(() => {}); await warte(1500); }
    ok(`E ${seiten.length} weitere Seiten geöffnet: kein Abruf, keine Verbindung`, seiten.length >= 4 && !g.draussen.length && !g.relais.length, seiten.join(',') + ' ' + eindeutig([...g.draussen, ...g.relais])); await g.ctx.close();
  }
  if (da('D')) {
    const MODELL = /family-projekt\.de\/models|jsdelivr|huggingface/, g = await geraet(), p = g.page; await app(g);
    const einzeln = async (name, tun, satz) => {
      g.draussen.length = 0; g.fragen.length = 0; g.ja = false; g.knopf = name; await tun(); await warte(700); const nein = [...g.draussen], fragen = [...g.fragen], text = satz ? await satz() : 'nicht geladen';
      g.ja = true; await tun(); await warte(900); const ja = [...g.draussen]; g.ja = false;
      ok(`D ${name}: fragt mit Größe, ein Nein holt nichts und steht da, erst ein Ja lädt`, !nein.length && fragen.length === 1 && /1\d\d MB/.test(fragen[0]) && /nicht geladen/.test(text) && ja.some((x) => MODELL.test(x)), JSON.stringify({ nein, fragen, text, ja }).slice(0, 700));
    };
    await p.evaluate(() => window.__p.navigate('accounts')); await p.click('text=Passendes Konto finden'); await p.fill('[data-kf-frage]', 'Tanken');
    await einzeln('„Passendes Konto finden“ nach Bedeutung', () => p.click('[data-kf-bedeutung]'), () => p.textContent('[data-kf-status]'));
    await app(g); await p.evaluate(() => window.__p.navigate('documents')); await p.click('text=Text erfassen'); await p.waitForTimeout(200);
    await p.evaluate(() => { const x = [...document.querySelectorAll('textarea')].find((t) => t.getClientRects().length); x.value = 'Tankstelle Beispiel, Diesel 48 Liter, Gesamt 72,30 EUR inkl. 19 % MwSt, 12.10.2026'; x.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.evaluate(() => { [...document.querySelectorAll('button')].find((b) => b.getClientRects().length && /^(Analysieren|Auswerten|Text auswerten)/.test(b.textContent.trim())).click(); }); await p.waitForSelector('.richter-block', { state: 'attached', timeout: 15000 });
    await p.evaluate(() => { document.querySelector('.richter-block').open = true; });
    await einzeln('„Konto vorschlagen“ am Beleg', () => p.click('.richter-block .btn'), () => p.textContent('.richter-block'));
    // Nur die Kopie aus der Belegsuche (Hugging Face) ist da: die Apps nehmen sie, statt vom eigenen Server neu zu laden
    const h = await geraet(); await h.page.goto(url + 'apps/calculate/index.html'); await h.page.waitForFunction(() => window.WC_KNOTEN_BEREIT, null, { timeout: 40000 });
    await kopieHin(h.page); const nimmt = await h.page.evaluate(() => { return window.SbkimEmbedding.embedQuery('Probe').then(() => 'ging', (e) => e.message); }).catch((e) => e.message); await warte(500);
    ok('D Modell aus der Belegsuche ist da: der Angebotsplaner nimmt es ohne Frage und lädt es nicht noch einmal', !h.fragen.length && !h.draussen.some((x) => /family-projekt|huggingface/.test(x)) && h.draussen.some((x) => /jsdelivr/.test(x)), nimmt + ' ' + eindeutig([...h.draussen, ...h.fragen]));
    await h.ctx.close();
    // Die Kopie von family-projekt.de ist da, der Server antwortet nicht (hier wird jeder Abruf abgebrochen): Sie zählt trotzdem (0.1.39)
    for (const [ordner, name, bereit] of [['calculate', 'Angebotsplaner', () => window.WC_KNOTEN_BEREIT], ['needs', 'Bedarfsanalyse', () => window.WN_KNOTEN_BEREIT]]) {
      const k = await geraet(); await k.page.goto(url + 'apps/' + ordner + '/index.html'); await k.page.waitForFunction(bereit, null, { timeout: 40000 }); await kopieHin(k.page, 'https://family-projekt.de/models/Xenova/multilingual-e5-small/');
      const da = await k.page.evaluate(() => window.SbkimEmbedding.embedQuery('Probe').then(() => 'ging', (e) => e.message)).catch((e) => e.message); await warte(500);
      ok(`D ${name}: Kopie von family-projekt.de ohne Server: wird genommen, ohne Frage und ohne Abruf des Modells`, !k.fragen.length && !k.draussen.some((x) => /family-projekt|huggingface/.test(x)) && k.draussen.some((x) => /jsdelivr/.test(x)), da + ' ' + eindeutig([...k.draussen, ...k.fragen])); await k.ctx.close();
    }
    const c = await geraet(); await c.page.goto(url + 'apps/calculate/index.html'); await c.page.waitForFunction(() => window.WC_KNOTEN_BEREIT, null, { timeout: 40000 });
    await c.page.fill('#inhalt input', 'Schild').catch(() => {}); c.ja = true; c.knopf = 'Angebotsplaner nach Bedeutung'; await c.page.click('#bed-an', { timeout: 8000 }); await warte(1500);
    ok('D Angebotsplaner „nach Bedeutung“: fragt genau einmal, das Ja gilt', c.fragen.length === 1 && c.draussen.some((x) => MODELL.test(x)), eindeutig([...c.fragen, ...c.draussen])); await c.ctx.close(); await g.ctx.close();
  }
  if (da('F')) for (const [name, pfad, bereit, ja] of [['BookLedgerPro', '', null], ['BookLedgerPro, „Anderen antworten“ lädt', '', null, true], ['Angebotsplaner', 'apps/calculate/index.html', () => window.WC_KNOTEN_BEREIT], ['Bedarfsanalyse', 'apps/needs/index.html', () => window.WN_KNOTEN_BEREIT]]) {
    const g = await geraet(), modell = []; g.ja = true;
    const PROGRAMM = `export const env = {}; export async function pipeline(a, m) { const r = await fetch('https://huggingface.co/' + m + '/resolve/main/onnx/model_quantized.onnx'); if (!r.ok) throw new Error('kein Modell');
      return async (t) => ({ data: new Float32Array(384 * (Array.isArray(t) ? t.length : 1)).fill(1 / Math.sqrt(384)) }); }`, frei = { 'access-control-allow-origin': '*' };
    await g.ctx.route(/jsdelivr/, (x) => x.fulfill({ status: 200, contentType: 'text/javascript', headers: frei, body: PROGRAMM }));
    await g.ctx.route(/model_quantized\.onnx/, async (x) => { modell.push(x.request().url()); await warte(2500); await x.fulfill({ status: 200, headers: frei, body: 'x' }).catch(() => {}); });
    if (pfad) { await g.page.goto(url + pfad); await g.page.waitForFunction(bereit, null, { timeout: 40000 }); } else await app(g);
    const erster = g.page.evaluate((ja) => window.SbkimEmbedding.init(ja ? { nurVomGeraet: false } : undefined).then(() => 'ging', (e) => 'nein: ' + e.message), ja);   // ja: Die Zustimmung kam schon in der App
    for (let i = 0; i < 80 && !modell.length; i++) await warte(50);
    const laeuft = modell.length === 1, danach = await g.page.evaluate(async () => { const E = window.SbkimEmbedding, f = (p) => p.then((x) => (x && x.length === 384 ? 'Vektor' : 'ging'), (e) => 'nein: ' + e.message);
      return Promise.all([f(E.init()), f(E.init({ nurVomGeraet: false })), f(E.init({ nurVomGeraet: true })), f(E.embedPassage('Probe'))]); }), aus = [await erster, ...danach];
    ok(`F ${name}: zweiter Tipp während des Ladens: ${ja ? 'keine' : 'eine'} Frage, ein Abruf, alle warten auf dasselbe Laden`, laeuft && aus.join() === 'ging,ging,ging,ging,Vektor' && g.fragen.length === (ja ? 0 : 1) && modell.length === 1, JSON.stringify({ laeuft, aus, fragen: g.fragen.length, abrufe: modell.length }));
    if (!pfad && !ja) {   // zwei Tipps, bevor die Rückfrage da ist; danach gilt wieder „nur vom Gerät“
      const h = await geraet(); h.ja = true; let n = 0; await h.ctx.route(/jsdelivr/, (x) => x.fulfill({ status: 200, contentType: 'text/javascript', headers: frei, body: PROGRAMM })); await h.ctx.route(/model_quantized\.onnx/, async (x) => { n++; await warte(800); await x.fulfill({ status: 503, headers: frei, body: '' }).catch(() => {}); }); await app(h);
      const zwei = await h.page.evaluate(() => Promise.all([0, 1].map(() => window.SbkimEmbedding.init().then(() => 'ging', () => 'nein')))), vorher = n, fragen = h.fragen.length;
      const still = await h.page.evaluate(() => window.SbkimEmbedding.embedPassage('Probe').then(() => 'ging', () => 'nein')); await warte(400);
      ok('F zwei Tipps auf einmal: eine Frage; scheitert das Laden, lädt danach nichts von selbst', fragen === 1 && zwei.join() === 'nein,nein' && vorher > 0 && still === 'nein' && n === vorher && h.fragen.length === 1, JSON.stringify({ zwei, fragen, vorher, n, still })); await h.ctx.close();
    }
    await g.ctx.close();
  }
} catch (e) { ok('Probe läuft durch', false, (e && e.stack) || e); }
await browser.close(); server.close(); console.log(`\n— Abrufe nach draußen: ${gruen} grün, ${rot} ROT —`); process.exit(rot ? 1 : 0);
