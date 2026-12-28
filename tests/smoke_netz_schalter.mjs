// tests/smoke_netz_schalter.mjs — was BookLedgerPro wirklich ins Netz gibt (0.1.37, 28.12.2026). Zwei Browser, echte Kanon-Module (01–23), echter Tresor;
// das Relais steht hier in der Probe und schreibt jede Sendung mit. Gestellt sind nur das Relais und das Sprachmodell (Wort-Hash, 384 Stellen).
//   A Öffnen (echte index.html, Angebotsplaner, Bedarfsanalyse): keine Verbindung, auch nicht über die Knöpfe des Mycel-Fensters
//   B eingeschaltet, öffentlich: nur die Beschreibung der App; Fragen nach einem Beleg bringen auf beiden Fragewegen (Modul 23 und 05) nichts daraus
//   C eigenes Netz: Antwort mit Zeile und Wert, verschlüsselt, ohne Vektor aus einem Beleg; der offene Frageweg (05) schweigt auch dann; Tresor gesperrt = keine Antwort
//   D Netzwechsel, auch mitten in einer Antwort: hört auf, sagt es, nichts geht im Klartext hinaus · Ausschalten schließt und bleibt aus
//   E Bestand: gespeichertes eigenes Netz bleibt an, sonst aus
// BLP_WURZEL = andere Kopie (Gegenprobe). Rückgabe: 0 grün · 1 ROT · 2 nicht lauffähig.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, extname, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const WURZEL = resolve(process.env.BLP_WURZEL || join(dirname(fileURLToPath(import.meta.url)), '..'));
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright-core'); } catch { try { pw = require('playwright'); } catch { console.log('nicht lauffähig: playwright(-core) fehlt'); process.exit(2); } }
let gruen = 0, rot = 0;
const ok = (n, wahr, info) => { if (wahr) { gruen++; console.log('  ✓ ' + n); } else { rot++; console.log('  ✗ ROT: ' + n + (info ? '  — ' + String(info).slice(0, 600) : '')); } };
const warte = (ms) => new Promise((r) => setTimeout(r, ms));
const bis = async (f, ms = 12000) => { const ende = Date.now() + ms; for (;;) { const w = await f(); if (w || Date.now() > ende) return w; await warte(100); } };

const STAPEL = ['sbkim/01_storage.js', 'sbkim/20_schluessel_safe.js', 'sbkim/02_spore.js', 'sbkim/03_embedding.js', 'sbkim/04_match.js', 'assets/pruefer-mail.js', 'sbkim/05_anastomose.js', 'sbkim/07_apoptose.js', 'sbkim/15_membran.js', 'sbkim/16_siegel.js', 'sbkim/17_floating_widget.js', 'sbkim/05b_nostr_relay.js', 'sbkim/21_spracheingabe.js', 'sbkim/23_rendezvous.js', 'sbkim/23_rendezvous_ui.js', 'sbkim/siegel-inhalt.js', 'sbkim/sbkim-init.js'];
const SEITE = `<!doctype html><html lang="de"><head><meta charset="utf-8"><link rel="stylesheet" href="./assets/tokens.css"><link rel="stylesheet" href="./assets/app.css"><link rel="stylesheet" href="./assets/sbkim-blp.css"></head><body><div id="app-root"></div>
<script>window.SBKIM_DB_SUFFIX="bookledgerpro-sbkim";</script><script type="module">
import { setupVault, unlockVault, vaultExists, lockVault } from './src/core/vault.js';
import { hydrateSettings, updateSettings, navigate } from './src/state.js';
import { ensureAccountsSeeded } from './src/domain/store.js';
import { renderShell } from './src/ui/shell.js';
import { saveBeleg, setBelegText } from './src/domain/documents.js';
import * as N from './src/sbkim/netz.js';
const neu = !(await vaultExists()); await (neu ? setupVault : unlockVault)('probe-passwort-123'); await hydrateSettings(); await updateSettings({ alleEinstellungen: true, nutzungsmodus: 'berater' }); await ensureAccountsSeeded();
renderShell(document.getElementById('app-root'), { onLock: () => {} });
if (neu) { const b = await saveBeleg(new File([new TextEncoder().encode('%PDF-1.4 probe')], 'Zeltverleih-Quarnbek.pdf', { type: 'application/pdf' })); await setBelegText(b.id, 'Rechnung Zeltverleih Quarnbek, Festzelt mit Theke Birkenholz, 1.409,46 EUR'); }
for (const f of ${JSON.stringify(STAPEL)}) await new Promise((ja, no) => { const s = document.createElement('script'); if (/05b/.test(f)) s.type = 'module'; s.src = './' + f; s.onload = ja; s.onerror = no; document.body.append(s);
  if (/03_/.test(f)) s.addEventListener('load', () => {
    // Gestelltes Sprachmodell; __passagen = jeder eingebettete Text mit seinem Vektor
    const vec = (t) => { const v = new Float32Array(384); for (const w of String(t).toLowerCase().normalize('NFKD').replace(/[\\u0300-\\u036f]/g, '').match(/[a-z0-9]{3,}/g) || ['leer']) { let h = 7; for (const c of w) h = (h * 31 + c.charCodeAt(0)) >>> 0; v[h % 384] += 1; } const n = Math.hypot(...v) || 1; return v.map((x) => x / n); };
    window.__passagen = []; window.__denk = 0;
    const passage = async (t) => { const v = vec(t); window.__passagen.push({ t: String(t), v }); return v; };
    window.__init = []; window.__ohneModell = false;
    window.SbkimEmbedding = { init: async (o) => { window.__init.push(o && o.nurVomGeraet); if (o && o.nurVomGeraet === false) window.__ohneModell = false; if (window.__ohneModell) throw Object.assign(new Error('Modell fehlt'), { code: 'modell_nicht_auf_dem_geraet' }); }, isReady: () => true, ladeVomGeraet: async () => !window.__ohneModell, ladeMitJa: async (satz) => { if (!window.__ohneModell) return true; if (!window.confirm(satz)) return false; window.__init.push(false); window.__ohneModell = false; return true; }, embedPassage: passage, embedQuery: async (t) => { window.__fragen = (window.__fragen || 0) + 1; await new Promise((r) => setTimeout(r, window.__denk)); return vec(t); },
      embedPassageBatch: (l) => Promise.all(l.map(passage)), embedQueryBatch: async (l) => l.map(vec), embedContentVector: async (l) => { const v = await passage(l.join(' ')); return { vector: v, count: l.length, source: 'content' }; } };
  }); });
// Was vor dem Verschlüsseln im Umschlag steht (nur mitgelesen)
window.__umschlag = []; { const s = crypto.subtle, echt = s.encrypt.bind(s); s.encrypt = (a, k, d) => { try { const t = new TextDecoder().decode(d); if (/"kind":"sbkim-/.test(t)) window.__umschlag.push(t); } catch {} return echt(a, k, d); }; }
window.__p = { navigate, N, lockVault, unlockVault }; window.__bereit = true;
</script></body></html>`;

const TYP = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.wasm': 'application/wasm' };
const server = createServer(async (req, res) => {
  const pfad = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (pfad === '/__probe.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(SEITE); }
  const datei = join(WURZEL, pfad); if (!datei.startsWith(WURZEL)) { res.writeHead(403); return res.end(); }
  try { const b = await readFile(datei); res.writeHead(200, { 'content-type': TYP[extname(datei)] || 'application/octet-stream' }); res.end(b); } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASIS = `http://127.0.0.1:${server.address().port}/`;
const pfadC = ['/opt/pw-browsers/chromium', process.env.CHROMIUM].find((p) => p && existsSync(p));
let browser; try { browser = await pw.chromium.launch({ ...(pfadC ? { executablePath: pfadC } : {}), args: ['--no-sandbox'] }); } catch (e) { console.log('nicht lauffähig: Chromium startet nicht — ' + e.message); server.close(); process.exit(2); }

// Das Relais: verteilt wie ein Nostr-Relais und schreibt mit, wer sich verbindet und was gesendet wird.
const log = [], gespeichert = [], offen = new Set();
const passt = (f, e) => (!f.kinds || f.kinds.includes(e.kind)) && (!f.since || e.created_at >= f.since) && Object.entries(f).every(([k, v]) => !k.startsWith('#') || e.tags.some((t) => t[0] === k.slice(1) && v.includes(t[1])));
const verbinde = (wer) => (ws) => {
  const c = { wer, ws, abos: new Map(), zu: false }; offen.add(c); log.push({ wer, art: 'auf', url: ws.url() });
  ws.onMessage((m) => {
    const d = JSON.parse(m); log.push({ wer, art: d[0], roh: m, e: d[0] === 'EVENT' ? d[1] : null });
    if (d[0] === 'REQ') { c.abos.set(d[1], d[2]); for (const e of gespeichert) if (passt(d[2], e)) ws.send(JSON.stringify(['EVENT', d[1], e])); ws.send(JSON.stringify(['EOSE', d[1]])); }
    if (d[0] === 'CLOSE') c.abos.delete(d[1]);
    if (d[0] === 'EVENT') { gespeichert.push(d[1]); ws.send(JSON.stringify(['OK', d[1].id, true, ''])); for (const x of offen) for (const [id, f] of x.abos) if (passt(f, d[1])) x.ws.send(JSON.stringify(['EVENT', id, d[1]])); }
  });
  ws.onClose(() => { offen.delete(c); log.push({ wer, art: 'zu' }); ws.close().catch(() => {}); });
};
const fehler = [], draussen = [];
const kontext = async (wer, vorher) => {
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 850 }, serviceWorkers: 'block' });
  await ctx.routeWebSocket(/.*/, verbinde(wer)); await ctx.route((u) => u.hostname !== '127.0.0.1', (r) => { draussen.push(r.request().url()); return r.abort(); });
  if (vorher) await ctx.addInitScript(vorher);
  const page = await ctx.newPage(); page.on('pageerror', (e) => fehler.push(wer + ': ' + e.message)); page.on('dialog', (d) => d.accept()); return page;
};
const laden = async (page) => { await page.goto(BASIS + '__probe.html'); await page.waitForFunction(() => window.__bereit === true, null, { timeout: 30000 }); };
const sockets = (wer, ab = 0) => log.slice(ab).filter((x) => x.wer === wer && x.art === 'auf').length;
const gesendet = (wer, ab = 0) => log.slice(ab).filter((x) => x.wer === wer && x.e).map((x) => x.e);
const GEHEIM = /Quarnbek|Zeltverleih|Birkenholz|1\.?409,46|beleg:/;
const schluss = async () => { await browser.close(); server.close(); console.log(`\n— Netz-Schalter: ${gruen} grün, ${rot} ROT —`); process.exit(rot ? 1 : 0); };
try {
  // A — Öffnen
  for (const [name, pfad, da] of [['BookLedgerPro (echte Startseite)', 'index.html', () => window.SbkimRendezvous && window.SbkimNostrRelay && document.getElementById('sbkim-rdv-btn')],
    ['Angebotsplaner', 'apps/calculate/index.html', () => window.WC_KNOTEN_BEREIT], ['Bedarfsanalyse', 'apps/needs/index.html', () => window.WN_KNOTEN_BEREIT]]) {
    const p = await kontext('start'), ab = log.length; await p.goto(BASIS + pfad); const bereit = await p.waitForFunction(da, null, { timeout: 40000 }).then(() => true, () => false);
    await warte(3500);
    ok(`A Öffnen: ${name} verbindet sich nicht`, bereit && sockets('start', ab) === 0, JSON.stringify({ bereit, sockets: sockets('start', ab) }));
    await p.context().close();
  }
  const a = await kontext('A'); await laden(a);
  let ab = log.length;
  const zu = await a.evaluate(async () => {
    const r = window.SbkimRendezvous, aus = {}, f = async (n, p) => { try { const x = await p(); aus[n] = x && x.ok === false || (x && x.outcome && x.outcome !== 'answered') ? 'nein: ' + (x.reason || x.outcome) : 'ging'; } catch (e) { aus[n] = 'nein: ' + e.message; } };
    await f('verbinden', () => r.connectAndAnnounce({})); await f('anmelden', () => r.announce()); await f('raum', () => r.discover({ listenMs: 200 })); await f('fragen', () => r.askNode('x'.repeat(20), 'Probe', { timeoutMs: 300 }));
    await f('abholen', () => r.fetchAnswers(['q1'])); await f('antworten', () => r.enableAnswering({})); await f('frage05', () => window.SbkimAnastomose.queryNostr('x'.repeat(20), 'Probe', { timeoutMs: 300 })); await f('lauschen05', () => window.SbkimAnastomose.listenNostr()); return aus;
  });
  await warte(500);
  ok('A ausgeschaltet: kein Weg der Netz-Bausteine verbindet, jeder nennt den Grund', sockets('A', ab) === 0 && Object.keys(zu).length === 8 && Object.values(zu).every((x) => /Netz ist aus/.test(x)), JSON.stringify(zu));

  // Legt ein Baustein eine Ablage an, scheiterte wer genau dann las (Modul 01, „Re-Open mit Version“); beim ersten Verbinden entstand so manchmal keine Kennung.
  const lesen = await a.evaluate(async () => { const S = window.SbkimStorage, aus = [];
    for (let i = 0; i < 4; i++) { const anlage = S.ensureStore('sbkim_probe_' + i), lese = [1, 15, 35, 55].map((ms) => new Promise((r) => setTimeout(r, ms)).then(() => S.get('sbkim_keys', 'x')).then(() => 'gelesen', (e) => e.message.slice(0, 70))); aus.push(await anlage.then(() => 'angelegt', (e) => e.message.slice(0, 70)), ...await Promise.all(lese)); }
    await S.put('sbkim_probe_3', 'k', 7); aus.push(await S.get('sbkim_probe_3', 'k')); return aus; });
  ok('A Speicher des Netzes: Lesen, während eine Ablage angelegt wird, wartet, statt zu scheitern', lesen.length === 21 && lesen.at(-1) === 7 && lesen.slice(0, 20).every((x) => x === 'gelesen' || x === 'angelegt'), JSON.stringify([...new Set(lesen)]));

  // Zwei Bausteine legten gleichzeitig je einen Schlüssel an: Visitenkarte und Schlüssel passten nicht zusammen, jede Unterschrift war falsch.
  const k = await kontext('K'); await laden(k);
  const paare = await k.evaluate(async () => { const S = window.SbkimSpore, meta = { domain: 'probe', endpoint: 'https://probe.example.invalid/', nodeType: 'hybrid', nodeName: 'Probe' }, aus = [];
    for (let i = 0; i < 4; i++) { const slot = 'probe' + i, [x, karte, y] = await Promise.all([S.getOrCreateIdentity(slot), S.generateOwnSpore(meta, slot), S.getOrCreateIdentity(slot)]), o = { frage: i };
      aus.push(x.nodeId === karte.id && y.nodeId === karte.id && await S.verifyDetached(o, await S.signDetached(o, slot), karte.publicKey)); } return aus; });
  ok('A Kennung gleichzeitig angelegt: ein Schlüssel, und die Unterschrift passt zur Visitenkarte', paare.length === 4 && paare.every((x) => x === true), JSON.stringify(paare));
  const kaputt = await k.evaluate(async () => { const S = window.SbkimSpore, St = window.SbkimStorage; await S.generateOwnSpore({ domain: 'probe', endpoint: 'https://probe.example.invalid/', nodeType: 'hybrid', nodeName: 'Probe' }); await St.put('sbkim_keys', 'main', { ...await St.get('sbkim_keys', 'probe0'), keyId: 'main' }); S.resetIdentityCache(); return (await St.get('sbkim_spore', 'main')).sporeJson.id !== await S.getNodeId(); });   // roh gelesen: getOwnSpore() richtet es schon
  await laden(k);
  const heil = await bis(() => k.evaluate(async () => { const S = window.SbkimSpore, karte = await S.getOwnSpore(), o = { frage: 1 }; return karte && karte.nodeName === 'Probe' && karte.id === await S.getNodeId() && await S.verifyDetached(o, await S.signDetached(o), karte.publicKey); }));
  ok('A schon zerrissene Kennung: beim nächsten Öffnen passen Visitenkarte und Schlüssel wieder zusammen', kaputt === true && heil === true, JSON.stringify({ kaputt, heil })); await k.context().close();

  // B — öffentlich
  await a.evaluate(() => window.__p.navigate('network')); await a.waitForSelector('[data-net-an]'); await a.click('[data-net-an]');
  ok('B Schalter an: jetzt verbunden, mit dem Relais ab Werk', await bis(() => [...offen].some((c) => c.wer === 'A')) && log.some((x) => x.wer === 'A' && x.art === 'auf' && x.url.startsWith('wss://relay.family-projekt.de')));
  ab = log.length; await laden(a);
  ok('B gemerkt: beim nächsten Öffnen verbindet es sich wieder', await bis(() => sockets('A', ab) > 0));
  ok('B angemeldet', (await a.evaluate(() => window.SbkimRendezvous.connectAndAnnounce({}))).ok === true);
  const beschreibung = await a.evaluate(() => window.__passagen.map((x) => x.t));
  const karten = gesendet('A').map((e) => JSON.parse(e.content)).filter((x) => x.kind === 'sbkim-presence');
  ok('B öffentlich hinaus geht nur die Visitenkarte: Beschreibung und Stichworte der App, ein Vektor aus den Standard-Konten', karten.length > 0 && karten.every((k) => k.nodeName === 'BookLedgerPro' && /^Offline-first, verschlüsselte Buchhaltung/.test(k.spore.domainDescription) && k.spore.domainVector.length === 384)
    && beschreibung.length === 1 && /^Kasse Bank Forderungen/.test(beschreibung[0]) && !GEHEIM.test(JSON.stringify(log)), JSON.stringify(beschreibung).slice(0, 200));
  await a.evaluate(() => window.__p.navigate('network')); await a.waitForSelector('[data-net-antworten]');
  const oeff = await a.evaluate(async () => { const r = await window.__p.N.antwortenAn({ belege: [{ id: 'x', name: 'Zeltverleih-Quarnbek.pdf' }] }), direkt = await window.SbkimRendezvous.enableAnswering({}); return { gesperrt: document.querySelector('[data-net-antworten]').disabled, app: r.ok, direkt: direkt.ok, satz: direkt.reason }; });
  ok('B öffentlich lässt sich „Anderen antworten“ nicht einschalten, weder in der App noch über das Mycel-Fenster', oeff.gesperrt && !oeff.app && !oeff.direkt && /eigenen Netz/.test(oeff.satz), JSON.stringify(oeff));

  // Sprachmodell noch nicht auf dem Gerät: das erste Verbinden fragt, bevor es 118 MB lädt
  const f = await kontext('F', () => { try { localStorage.setItem('blpr_netz', 'an'); } catch {} }); await laden(f);
  const frag = await f.evaluate(async () => { const r = window.SbkimRendezvous, aus = {}; window.__ohneModell = true; window.__fragte = []; let ja = false; window.confirm = (t) => { window.__fragte.push(t); return ja; };
    aus.nein = (await r.connectAndAnnounce({})).ok; aus.geladenNein = window.__init.includes(false); aus.satz = window.__fragte.join(); ja = true; aus.ja = (await r.connectAndAnnounce({})).ok; aus.geladenJa = window.__init.includes(false); aus.vorher = window.__init.indexOf(true) >= 0 && window.__init.indexOf(true) < window.__init.indexOf(false); return aus; });
  ok('B erstes Verbinden ohne Sprachmodell: fragt mit Größe, ein Nein lädt nichts, ein Ja verbindet', !frag.nein && !frag.geladenNein && /118 MB/.test(frag.satz) && frag.ja && frag.geladenJa && frag.vorher, JSON.stringify(frag));
  await f.context().close();

  const b = await kontext('B', () => { try { localStorage.setItem('blpr_netz', 'an'); } catch {} }); await laden(b); const bDa = await b.evaluate(() => window.SbkimRendezvous.connectAndAnnounce({}));
  ok('B zweites Gerät angemeldet', bDa.ok === true, JSON.stringify(bDa).slice(0, 400));
  const idA = await a.evaluate(async () => (await window.SbkimSpore.getOwnSpore()).id);
  const frage23 = (ms = 2500) => b.evaluate(({ id, ms }) => window.SbkimRendezvous.askNode(id, 'Zeltverleih Quarnbek', { timeoutMs: ms }), { id: idA, ms });
  const frage05 = (text = 'Zeltverleih Quarnbek') => b.evaluate(({ id, text }) => window.SbkimAnastomose.queryNostr(id, text, { timeoutMs: 6000 }).catch((e) => ({ fehler: e.message })), { id: idA, text });
  // Modul 05 antwortet seit Sage 7f84ad6 nur mit ausdrücklicher Erlaubnis, BLP gibt keine: Die Frage kommt an (A hört zu), es bleibt still.
  const still = (r, seit) => !!r.fehler && log.slice(seit).some((x) => x.wer === 'B' && x.e && x.e.tags.some((t) => t[1] === 'sbkim-query')) && [...offen].some((c) => c.wer === 'A' && [...c.abos.values()].some((f) => (f['#t'] || []).includes('sbkim-query')))
    && !gesendet('A', seit).some((e) => e.tags.some((t) => t[1] === 'sbkim-query-reply'));
  ab = log.length; const o23 = await frage23(), o05 = await frage05();
  ok('B öffentliche Frage nach dem Beleg: auf beiden Fragewegen keine Antwort', !(o23.results || []).length && still(o05, ab) && !gesendet('A').some((e) => GEHEIM.test(e.content)), JSON.stringify({ o23, o05 }));

  // C — eigenes Netz (gleicher Code, dasselbe Relais: so käme eine offene Frage auch an)
  const NETZ = { name: 'Probe', relay: 'wss://relay.family-projekt.de', code: 'PROBEPROBE2026AB', auto: true };
  for (const p of [a, b]) await p.evaluate(async (n) => { const r = window.SbkimRendezvous, s = r.saveNetwork(n); await r.applyNetwork(s.setting); }, NETZ);
  await a.evaluate(() => window.__p.navigate('network')); await bis(() => a.evaluate(() => { const s = document.querySelector('[data-net-ausschnitt]'); return s && !s.disabled; }));
  await a.click('[data-net-ausschnitt]'); await warte(300); await a.click('[data-net-antworten]');
  ok('C eigenes Netz: „Anderen antworten“ läuft', await bis(() => a.evaluate(() => window.__p.N.netzStand().antwortet)));
  const init = await a.evaluate(async () => { const n = window.__init.length; await window.__p.N.korpusNeuBauen(); return { vorher: window.__init.slice(0, n), neubau: window.__init.slice(n) }; });
  ok('C geladen werden darf nur beim Einschalten; Neubau und Fragen rechnen nur mit dem Modell auf dem Gerät', init.vorher.includes(false) && init.vorher.at(-1) === true && init.neubau.length > 0 && init.neubau.every((x) => x === true), JSON.stringify(init));
  await b.evaluate(() => window.SbkimRendezvous.connectAndAnnounce({}));
  ab = log.length; const e23 = await frage23(12000);
  ok('C Frage im eigenen Netz: Titel, Datum und Ausschnitt kommen an, bestätigt', e23.ok && e23.bestaetigt && e23.results.length === 1 && /^Beleg · Zeltverleih-Quarnbek · .* — .*Quarnbek/.test(e23.results[0].label), JSON.stringify(e23));
  ok('C jede Zeile trägt nur Text und Wert (keine Belegkennung)', (e23.results || []).length > 0 && e23.results.every((x) => Object.keys(x).join() === 'label,score'), JSON.stringify(e23.results));
  const inhalt = await a.evaluate(() => {   // alles, was A in Umschläge gesteckt hat
    const belege = window.__passagen.filter((x) => /Quarnbek/.test(x.t)), aus = { umschlaege: window.__umschlag.length, belegVektoren: belege.length, treffer: 0, listen: 0 };
    const geh = (o, pfad) => { if (Array.isArray(o) && o.length > 20 && o.every((x) => typeof x === 'number')) { if (!/\.spore\.domainVector$/.test(pfad)) aus.listen++; if (belege.some((b) => o.every((x, i) => Math.abs(x - b.v[i]) < 1e-4))) aus.treffer++; } else if (o && typeof o === 'object') for (const k in o) geh(o[k], pfad + '.' + k); };
    window.__umschlag.forEach((t) => geh(JSON.parse(t), '')); return aus;
  });
  ok('C am Gesendeten geprüft: kein Vektor aus einem Beleg, nur der Vektor der App-Beschreibung', inhalt.umschlaege >= 2 && inhalt.belegVektoren > 0 && inhalt.treffer === 0 && inhalt.listen === 0, JSON.stringify(inhalt));
  ok('C auf der Leitung ist alles verschlüsselt', gesendet('A', ab).length > 0 && gesendet('A', ab).every((e) => { const o = JSON.parse(e.content); return o.v === 1 && Object.keys(o).sort().join() === 'ct,iv,v'; }) && !GEHEIM.test(JSON.stringify(log.filter((x) => x.wer === 'A'))));
  // Dieser Weg nimmt nur sehr nahe Vektoren: gefragt wird mit genau dem Text, den A eingebettet hat (Selbst-Riegel: im Bestand fände er ihn).
  const nah = await a.evaluate(() => window.__passagen.find((x) => /Quarnbek/.test(x.t)).t);
  const faende = await a.evaluate(async (t) => { const v = window.__passagen.find((x) => x.t === t).v; return (await window.SbkimMatch.queryLocal(t, 5, { corpus: [{ label: 'Probe', text: t, passageVec: v }] })).length; }, nah);
  ab = log.length; const c05 = await frage05(nah), geteilt = await a.evaluate(() => window.SbkimMatch._meta.localCorpusRegistered);
  ok('C der offene Frageweg (Modul 05) schweigt auch jetzt, und der Belegbestand liegt nicht im gemeinsamen Bestand von Modul 04', faende === 1 && still(c05, ab) && geteilt === false, JSON.stringify({ c05, geteilt }));
  await a.evaluate(() => window.__p.lockVault()); const gesperrt = await frage23(2500); await a.evaluate(() => window.__p.unlockVault('probe-passwort-123')); const wieder = await frage23(12000);
  ok('C Tresor gesperrt: keine Antwort; entsperrt antwortet es wieder', !gesperrt.ok && !(gesperrt.results || []).length && wieder.ok && wieder.results.length === 1, JSON.stringify({ gesperrt, wieder }));

  // D — Wechsel mitten in der Antwort (setNetwork allein: der Schalter bleibt an, nur Filter und Tor schützen)
  ab = log.length; await a.evaluate(() => { window.__denk = 700; window.__fragen = 0; });
  const unterwegs = frage23(3000); const kam = await bis(() => a.evaluate(() => window.__fragen > 0)); await a.evaluate(() => window.SbkimRendezvous.setNetwork({})); const w = await unterwegs; await warte(400); await a.evaluate(() => { window.__denk = 0; });
  ok('D Netz mitten in der Antwort gewechselt: keine Antwort, nichts aus dem eigenen Netz im Klartext auf der Leitung', kam && !w.ok && gesendet('A', ab).every((e) => !e.tags.some((t) => /^sbkim-netz/.test(t[1])) || JSON.parse(e.content).v === 1) && !GEHEIM.test(JSON.stringify(gesendet('A', ab))), JSON.stringify({ kam, w }));
  const satz = await bis(() => a.evaluate(() => { const s = document.querySelector('[data-net-antwort-status]')?.textContent || ''; return /ist jetzt aus/.test(s) && !document.querySelector('[data-net-antworten]').checked && !window.__p.N.netzStand().antwortet; }));
  ok('D das Antworten hat aufgehört, die Seite sagt es', satz);
  await a.evaluate(async (n) => { const r = window.SbkimRendezvous; await r.applyNetwork(n); }, NETZ);
  await a.evaluate(() => { const r = window.SbkimRendezvous; r.clearNetwork(); return r.applyNetwork(null); });
  ok('D eigenes Netz entfernt: Netz aus und getrennt, statt still im öffentlichen zu lauschen', await bis(() => ![...offen].some((c) => c.wer === 'A')) && await a.evaluate(() => !window.BLP_NETZ.an()));
  await a.evaluate(() => window.BLP_NETZ.schalten(true)); await bis(() => [...offen].some((c) => c.wer === 'A'));
  ab = log.length; const d05 = await frage05(nah);
  ok('D nach dem Ausschalten des Antwortens liegt kein Belegbestand mehr offen', still(d05, ab) && await a.evaluate(() => window.SbkimMatch._meta.localCorpusRegistered === false), JSON.stringify(d05));
  await a.evaluate(() => window.__p.navigate('network')); await bis(() => a.evaluate(() => document.querySelector('[data-net-an]')?.checked)); await a.click('[data-net-an]');
  ok('D ausgeschaltet: getrennt', await bis(() => ![...offen].some((c) => c.wer === 'A')));
  ab = log.length; await laden(a); await warte(3500);
  ok('D bleibt aus: beim nächsten Öffnen keine Verbindung', sockets('A', ab) === 0);

  // E — Bestand
  const e = await kontext('E', () => { try { if (!localStorage.getItem('blpr_netz')) localStorage.setItem('sbkim_netz_bookledgerpro-sbkim', JSON.stringify({ v: 1, name: 'Büro', relay: 'wss://relay.example.invalid', code: 'PROBEPROBE2026AB', auto: true })); } catch {} }); await laden(e);
  ok('E Bestand: Wer ein eigenes Netz eingerichtet hat, behält es an, nur mit dem eigenen Relais', await bis(() => sockets('E') > 0) && log.filter((x) => x.wer === 'E' && x.art === 'auf').every((x) => x.url.startsWith('wss://relay.example.invalid')) && await e.evaluate(() => window.BLP_NETZ.an()));
  await e.evaluate(() => window.BLP_NETZ.schalten(false)); ab = log.length; await laden(e); await warte(3500);
  ok('E von Hand ausgeschaltet bleibt aus, auch mit gespeichertem eigenem Netz', sockets('E', ab) === 0);
  ok('Außer an das Relais ging nichts hinaus', draussen.filter((u) => !/version\.json/.test(u)).length === 0, draussen.join(' | '));
  // Den abgewiesenen Ruf an Modul 05 aus Teil A meldet der Kanon zusätzlich als unbehandelt; genau dieser eine Satz ist erwartet.
  const echt = fehler.filter((f) => !/^A: Nostr-Query-Subscribe fehlgeschlagen: Das Netz ist aus\./.test(f));
  ok('Keine Seitenfehler', echt.length === 0, echt.join(' | '));
} catch (e) { ok('Probe läuft durch', false, (e && e.stack) || e); }
await schluss();
