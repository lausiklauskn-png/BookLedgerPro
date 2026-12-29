// tests/smoke_portemonnaie.mjs — das Portemonnaie der Privaten Akte oder Familienakte mitlesen und Buchungen übernehmen (Klaus 29.12.2026).
// Echt: BookLedgerPro (Hülle, Tresor, Ansicht, Sicherung), der Briefkasten des Servers (tests/briefkasten/, byte-gleich) und der Kern der Privaten Akte ohne die
// Abweichungen von BookLedgerPro (tests/portemonnaie/pa-kern.mjs). GESTELLT: das Register der Akte (ein einfaches Buch im Speicher). Alles erfunden, nie der echte Server.
// Rückgabe: 0 grün · 1 ROT · 2 nicht lauffähig. FOTOS=<Ordner> legt Bilder ab. BLP_WURZEL=<Kopie> für die Gegenprobe, TEIL=A,B … nur diese Teile (A und B laufen immer).
import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import { existsSync } from 'node:fs';
import { join, extname, dirname, resolve } from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
import { briefkastenStarten } from './briefkasten/server.mjs';

const WURZEL = resolve(process.env.BLP_WURZEL || join(dirname(fileURLToPath(import.meta.url)), '..')), ZUGANG = '7K4M-P2QX-9TRB', FOTOS = process.env.FOTOS || '', NUR = (process.env.TEIL || '').split(',').filter(Boolean), dran = (t) => !NUR.length || NUR.includes(t);
const require = createRequire(import.meta.url); let pw;
try { pw = require('playwright-core'); } catch { try { pw = require('playwright'); } catch { console.log('nicht lauffähig: playwright(-core) fehlt'); process.exit(2); } }
let gruen = 0, rot = 0;
const ok = (n, wahr, info) => { if (wahr) { gruen++; console.log('  ✓ ' + n); } else { rot++; console.log('  ✗ ROT: ' + n + (info !== undefined ? '  — ' + String(typeof info === 'string' ? info : JSON.stringify(info)).slice(0, 600) : '')); } };
const gleich = (n, a, b) => ok(n, JSON.stringify(a) === JSON.stringify(b), `${JSON.stringify(a)} statt ${JSON.stringify(b)}`);

const APP = `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="./assets/tokens.css"><link rel="stylesheet" href="./assets/app.css"><link rel="stylesheet" href="./assets/sbkim-blp.css"></head>
<body><div id="app-root"></div><script type="module">
import { setupVault, unlockVault, vaultExists, lockVault, getSessionKey } from './src/core/vault.js';
import { hydrateSettings, updateSettings, navigate } from './src/state.js';
import * as store from './src/domain/store.js';
import { renderShell } from './src/ui/shell.js';
import * as backup from './src/core/backup.js';
import * as db from './src/core/db.js';
import * as pm from './src/domain/portemonnaie-store.js';
import { encList } from './src/domain/encstore.js';
const P = 'probe-passwort-123';
if (await vaultExists()) await unlockVault(P); else await setupVault(P);
await hydrateSettings(); await store.ensureAccountsSeeded(); await updateSettings({ nutzungsmodus: 'selbststaendig' });
renderShell(document.getElementById('app-root'), { onLock: () => {} });
window.B = { store, backup, db, pm, encList, navigate, updateSettings, lockVault, getSessionKey, P, heute: () => { const d = new Date(), z = (n) => String(n).padStart(2, '0'); return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); } };
window.__bereit = true;
</script></body></html>`;
/** Das andere Gerät: der Kern der Akte, dahinter ein einfaches Buch (Ding → Felder). `buch` ist, was die Akte im Register hätte. */
const AKTE = (haus) => `<!doctype html><meta charset="utf-8"><body><script type="module">
import { abgleichBauen, merken, mischen, zwillinge, offenAus, fest } from './tests/portemonnaie/pa-kern.mjs?haus=${haus}';
const buch = window.buch = {};
const haushalt = { async abgleichen(heft, geraet, fern) {
  const h = structuredClone(heft), jetzt = Date.now(), vor = fest(buch); merken(h, structuredClone(buch), geraet, () => jetzt); for (const f of fern) mischen(h, f); zwillinge(h, geraet, jetzt);
  for (const id of Object.keys(h)) if (!id.startsWith('g:')) buch[id] = offenAus(h[id]); window.heft = h; return { heft: h, neu: 0, anders: fest(buch) !== vor, stand: 0 }; } };
const G = window.G = abgleichBauen(haushalt); let nr = 0;
window.konto = (gid, name) => { buch['k:' + gid] = { title: name, bankkonto: true, kontoname: name, _seit: '2026-01-01T00:00:00.000Z', _geraet: 'akte' }; };
window.zahlung = (o) => { const { geraet = 'akte', ...e } = o, gid = o.gid || '202612-00000000-0000-4000-8000-' + String(++nr).padStart(12, '0'); delete e.gid;
  buch['z:' + gid] = { currency: 'EUR', richtung: 'raus', gegen: '', wofuer: '', ...(e.konto ? { bank: true } : { portemonnaie: true }), _quelle: 'Portemonnaie', _seit: new Date().toISOString(), _geraet: geraet, ...e }; return gid; };
window.bereit = true;
</script>`;
const TYP = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.wasm': 'application/wasm' };
const server = createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'), pfad = decodeURIComponent(u.pathname);
  if (pfad === '/__app.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(APP); }
  if (pfad === '/__akte.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(AKTE(u.searchParams.get('haus') || 'pa')); }
  const datei = join(WURZEL, pfad); if (!datei.startsWith(WURZEL)) { res.writeHead(403); return res.end(); }
  try { let b = await readFile(datei);
    // Die Familienakte leitet ihren eigenen Code anders ab (dort tools/portemonnaie-nachziehen.mjs, ERSETZEN)
    if (u.searchParams.get('haus') === 'fa') { const t = b.toString('utf8'), n = t.split('`${FORMAT}|eigener-code`').length - 1; if (n !== 1) throw new Error('eigener-code'); b = Buffer.from(t.replace('`${FORMAT}|eigener-code`', '"familienakte|eigener-code"')); }
    res.writeHead(200, { 'content-type': TYP[extname(datei)] || 'application/octet-stream' }); res.end(b); } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r)); const BASIS = `http://127.0.0.1:${server.address().port}`;
const S = await briefkastenStarten({ herkunft: BASIS, zugang: ZUGANG });
const chrom = ['/opt/pw-browsers/chromium', process.env.CHROMIUM].find((p) => p && existsSync(p)); let browser;
try { browser = await pw.chromium.launch({ ...(chrom ? { executablePath: chrom } : {}), args: ['--no-sandbox'] }); } catch (e) { console.log('nicht lauffähig: Chromium startet nicht — ' + e.message); server.close(); S.zu(); process.exit(2); }

const fehler = [], fremd = [];
const seite = async (pfad, w = 1180, h = 820, mehr = {}) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', locale: 'de-DE', ...(FOTOS ? { deviceScaleFactor: 2 } : {}), ...mehr }), p = await ctx.newPage(); p.setDefaultTimeout(20000);
  p.puts = []; p.netz = [];
  p.on('pageerror', (e) => fehler.push(pfad + ': ' + e.message));
  p.on('request', (q) => { const u = q.url(); if (/^(data|blob):/.test(u) || u.startsWith(BASIS)) return; p.netz.push(`${q.method()} ${u}`); if (u.startsWith(S.adresse)) { if (q.method() !== 'GET') p.puts.push(`${q.method()} ${new URL(u).pathname}`); } else { fremd.push(u); } });
  await p.goto(BASIS + pfad); await p.waitForFunction(() => window.__bereit || window.bereit); return p;
};
const akteNeu = async (haus = 'pa') => seite('/__akte.html?haus=' + haus);
const bis = async (p, fn, arg, frist = 20000) => { const ende = Date.now() + frist; for (;;) { if (await p.evaluate(fn, arg)) return true; if (Date.now() > ende) return false; await p.waitForTimeout(80); } };
const heute = await (async () => { const d = new Date(), z = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; })(), monat = heute.slice(0, 7), tag = (n) => `${monat}-${String(n).padStart(2, '0')}`;
const foto = async (p, name) => { if (FOTOS) await p.screenshot({ path: join(FOTOS, name + '.png') }); };
const auf = async (p) => { await p.evaluate(() => B.navigate('portemonnaie')); await p.waitForSelector('[data-pmo]'); };
const zeilen = (p) => p.evaluate(() => [...document.querySelectorAll('[data-pmo-zeile]')].map((z) => [z.querySelector('.pmo-titel').textContent, z.querySelector('.pmo-betrag').textContent, z.dataset.pmoZustand]));
const holen = async (p, a) => { if (a) { const f = await a.evaluate(async () => (await G.jetzt()).fehler); if (f) throw new Error('Akte: ' + f); } await p.evaluate(async () => { await B.pm.verbindung.jetzt(); }); await p.waitForTimeout(150); };
const journal = (p) => p.evaluate(async () => (await B.store.listBuchungen()).map((b) => ({ id: b.id, datum: b.datum, status: b.status, betrag: b.zeilen.filter((z) => z.seite === 'S').reduce((s, z) => s + z.betrag, 0), zeilen: b.zeilen.map((z) => `${z.seite} ${z.konto} ${z.betrag}`), text: b.beschreibung })));
const nehmen = async (p, ...gids) => { for (const g of gids) await p.check(`[data-pmo-haken="${g}"]`); await p.click('[data-pmo-uebernehmen]'); await p.waitForSelector('[data-pmo-fertig]'); return Number(await p.getAttribute('[data-pmo-fertig]', 'data-pmo-fertig')); };
const sicherung = (p) => p.evaluate(async () => B.backup.buildBackup(B.P)), einlesen = (p, text, art) => p.evaluate(async ([t, a]) => B.backup.importSnapshot(await B.backup.readBackup(B.P, t), a), [text, art]);
/** Verbinden mit vier Ziffern: beide Prüfzahlen müssen gleich sein. */
const mitZiffern = async (p, a) => {
  await a.evaluate(() => { window.ein = G.einladen((n) => { window.nummer = n; }, async (z) => { window.zahlA = z; while (window.antwortA === undefined) await new Promise((r) => setTimeout(r, 50)); return window.antwortA; }); window.nummer = window.zahlA = ''; window.antwortA = undefined; });
  await bis(a, () => !!window.nummer); const nummer = await a.evaluate(() => window.nummer);
  await auf(p); await p.click('[data-pmo-verbinden]'); await p.click('[data-pmo-form=code] [data-pmo-anders]'); await p.waitForSelector('[data-pmo-form=ziffern]');
  await p.fill('[name=server]', S.adresse); await p.fill('[name=ziffern]', nummer); await foto(p, 'verbinden'); await p.click('[data-pmo-form] [type=submit]'); await p.waitForSelector('[data-pmo-pruefzahl]'); await bis(a, () => !!window.zahlA);
  const zahlen = [await p.getAttribute('[data-pmo-pruefzahl]', 'data-pmo-pruefzahl'), await a.evaluate(() => window.zahlA)];
  await a.evaluate(() => { window.antwortA = true; }); await p.click('[data-pmo-ja]'); await p.waitForSelector('[data-pmo="an"]'); await a.evaluate(() => window.ein); return zahlen;
};
const breit = (p) => p.evaluate(() => { const vw = document.documentElement.clientWidth, l = []; if (document.documentElement.scrollWidth > vw + 1) l.push('Seite ' + document.documentElement.scrollWidth); for (const e of document.querySelectorAll('[data-pmo] *')) { const r = e.getBoundingClientRect(); if (r.width && r.right > vw + 1) l.push(e.className + ' ' + Math.round(r.right)); } return l; });

let absturz = null;
try {
  const A = await akteNeu(), P = await seite('/__app.html');
  // ---------- A: ab Werk aus ----------
  await P.evaluate(() => B.navigate('dashboard')); await auf(P); await P.click('[data-pmo-verbinden]'); await P.waitForSelector('[data-pmo-form=code]'); await P.evaluate(async () => { await B.pm.verbindung.jetzt(); await B.pm.verbindung.lage(); dispatchEvent(new Event('online')); document.dispatchEvent(new Event('visibilitychange')); }); await P.waitForTimeout(600);
  gleich('A ab Werk aus: Ansicht öffnen, Formular ansehen, Zurückkehren – kein einziger Abruf', [P.netz, S.log], [[], []]);
  await P.click('[data-pmo-form] [type=submit]'); ok('A ohne Server kein Versuch, ein klarer Satz', /Adresse deines Servers/.test(await P.innerText('[data-pmo-fehler]')) && !S.log.length);
  { const druck = async () => { const r = await (await P.$('[data-pmo-druck]')).boundingBox(); await P.mouse.move(r.x + 40, r.y + r.height / 2); await P.mouse.down(); await P.waitForTimeout(3200); await P.mouse.up(); await P.waitForTimeout(150); };
    await druck(); const an = await P.$('[data-pmo-familie]') !== null && await P.$('[name=server]') === null; await druck(); ok('A drei Sekunden auf die Überschrift: Server von Family-Projekt, noch einmal: eigener Server; ohne Abruf', an && await P.$('[name=server]') !== null && !P.netz.length); }
  await P.click('[data-pmo-zu]');

  // ---------- B: verbinden mit vier Ziffern, die Liste ----------
  const g = await A.evaluate(([zugang, server, T]) => { konto('K1', 'Girokonto Muster'); const g = {};
    g.kiosk = zahlung({ title: 'Kiosk Beispiel', amountCents: 420, am: T[1] }); g.papier = zahlung({ title: 'Papierladen Muster', amountCents: 1999, am: T[2], konto: 'K1', gegen: 'Papierladen Muster', wofuer: 'Büromaterial', stand: 'bestaetigt' });
    g.gehalt = zahlung({ title: 'Gutschrift Beispiel', amountCents: 123456, richtung: 'rein', am: T[2], konto: 'K1', stand: 'bestaetigt' }); g.vor = zahlung({ title: 'Tanke Muster', amountCents: 5001, am: T[3], konto: 'K1', stand: 'vorgemerkt' });
    g.ab1 = zahlung({ title: 'Geld abgehoben', amountCents: 10000, richtung: 'rein', am: T[1], vomKonto: true, paar: 'p1' }); g.ab2 = zahlung({ title: 'Geldautomat', amountCents: 10000, am: T[1], konto: 'K1', zurKasse: true, paar: 'p1', stand: 'bestaetigt' });
    buch['r:miete'] = { name: 'Miete Beispiel', cent: -60000, takt: 1, tag: 1, wo: 'K1', ab: '2026-01-15' }; buch['b:kopf'] = { start: null, reihe: [] };
    return G.beginnen(zugang, 'Tablet der Akte', undefined, server).then((l) => { if (!l.an) throw new Error(l.fehler); return g; }); }, [ZUGANG, S.adresse, [1, 1, 2, 3].map(tag)]);
  const paVorher = await A.evaluate(() => JSON.stringify(window.heft));
  const z = await mitZiffern(P, A); ok('B vier Ziffern: beide Geräte zeigen dieselbe Prüfzahl', /^\d{4}$/.test(z[0]) && z[0] === z[1], z);
  await holen(P, A); await bis(P, () => document.querySelectorAll('[data-pmo-zeile]').length >= 5);
  const miete = Number(heute.slice(8)) >= 1; const l1 = await zeilen(P);
  gleich('B jede Buchung einmal, Beträge und Vorzeichen wie in der Quelle, die Abhebung eine Zeile', l1.filter((x) => x[0] !== 'Miete Beispiel').sort(), [['Geld abgehoben', '+100,00 €', 'frei'], ['Gutschrift Beispiel', '+1.234,56 €', 'frei'], ['Kiosk Beispiel', '−4,20 €', 'frei'], ['Papierladen Muster', '−19,99 €', 'frei'], ['Tanke Muster', '−50,01 €', 'vorgemerkt']]);
  gleich('B Geschätztes steht da wie im Portemonnaie, ohne Haken', [l1.filter((x) => x[0] === 'Miete Beispiel'), await P.$$eval('[data-pmo-zustand=geschaetzt] input, [data-pmo-zustand=vorgemerkt] input', (l) => l.length)], [miete ? [['Miete Beispiel', '−600,00 €', 'geschaetzt']] : [], 0]);
  gleich('B Summen ohne Abhebung, mit Geschätztem (wie im Portemonnaie)', await P.evaluate(() => [document.querySelector('[data-pmo-ein]').dataset.pmoEin, document.querySelector('[data-pmo-aus]').dataset.pmoAus]), ['123456', String(420 + 1999 + 5001 + (miete ? 60000 : 0))]);
  // hinaus geht nur der Gerätename
  const paNachher = await A.evaluate((vor) => { const alt = JSON.parse(vor), neu = window.heft, ids = Object.keys(neu).filter((i) => JSON.stringify(neu[i]) !== JSON.stringify(alt[i])); return [ids.map((i) => i.slice(0, 2)), ids.flatMap((i) => Object.keys(neu[i])).sort(), Object.values(neu).filter((d) => d.name && d.name[0] === 'BookLedgerPro').length]; }, paVorher);
  gleich('B in der Akte ist nur ein Gerätename dazugekommen, sonst ist jedes Feld gleich', paNachher, [['g:'], ['_weg', 'name'], 1]);
  gleich('B BookLedgerPro hat genau einen Teil hingelegt', P.puts.filter((x) => x.startsWith('PUT') && x.includes('/teil/')).length, 1);
  ok('B auf dem Server steht nichts lesbar', !/Kiosk|Papierladen|Muster|BookLedgerPro|amountCents|Tablet/.test(S.bytes()));
  const roh = await P.evaluate(async () => { const d = await new Promise((r) => { const q = indexedDB.open('blpr_portemonnaie_bookledgerpro'); q.onsuccess = () => r(q.result); }); const v = await new Promise((r) => { const q = d.transaction('a').objectStore('a').getAll(); q.onsuccess = () => r(q.result); }); d.close(); return [v.length, Object.keys(v[0]).sort().join(), v[0].riegel.extractable, JSON.stringify(v)]; });
  ok('B auf dem Gerät: alles verschlüsselt, der Riegel lässt sich nicht herausholen', roh[0] === 1 && roh[1] === 'enc,riegel,v' && roh[2] === false && !/Kiosk|Muster|schluessel|geraet|heft/.test(roh[3]), roh.slice(0, 3));
  await P.setViewportSize({ width: 1180, height: 820 }); gleich('B 1180 px: nichts läuft hinaus', await breit(P), []); await foto(P, 'liste-1180');
  await P.setViewportSize({ width: 360, height: 760 }); await P.waitForTimeout(200); gleich('B 360 px: nichts läuft hinaus', await breit(P), []); await P.setViewportSize({ width: 1180, height: 820 });

  // ---------- C: Privates kommt nie von selbst ----------
  gleich('C ansehen legt nichts an: keine Buchung, kein Vermerk', await P.evaluate(async () => [(await B.store.listBuchungen()).length, (await B.encList('portemonnaie')).length]), [0, 0]);
  const vollesBackup = await P.evaluate(async () => { const d = await B.db.dumpAll(), k = B.getSessionKey(), { decryptWithKey } = await import('./src/core/crypto.js'), aus = []; const geh = async (v) => { if (v && typeof v === 'object') { if (v.iv && v.ct) { try { aus.push(await decryptWithKey(k, v)); } catch { /* anderer Schlüssel */ } } else for (const x of Object.values(v)) await geh(x); } else aus.push(String(v)); }; await geh(d); return aus.join('\n'); });
  ok('C die Sicherung enthält nichts aus dem Portemonnaie und keinen Zugang', vollesBackup.length > 100 && !/Kiosk|Papierladen|Gutschrift Beispiel|Girokonto Muster|geheim|riegel/.test(vollesBackup));

  // ---------- D: neu, geändert, gelöscht kommt an ----------
  if (dran('D')) {
    const n = await A.evaluate((T) => zahlung({ title: 'Neu vom Handy', amountCents: 777, am: T }), tag(4)); await holen(P, A); await bis(P, () => /Neu vom Handy/.test(document.querySelector('.pmo-liste').textContent)); ok('D eine neue Buchung kommt an', (await zeilen(P)).some((x) => x[0] === 'Neu vom Handy' && x[1] === '−7,77 €'));
    await A.evaluate((i) => { buch['z:' + i].amountCents = 778; }, n); await holen(P, A); ok('D geändert kommt an', await bis(P, () => /−7,78 €/.test(document.querySelector('.pmo-liste').textContent)));
    await A.evaluate((i) => { buch['z:' + i]._weg = 1; buch['z:' + i]._hand = 'weg'; }, n); await holen(P, A); ok('D gelöscht ist weg', await bis(P, () => !/Neu vom Handy/.test(document.querySelector('.pmo-liste').textContent)));
    const vor = P.puts.length; await holen(P, A); await holen(P, A); gleich('D ist hier nichts neu, legt BookLedgerPro nichts hin', P.puts.length, vor);
  }

  // ---------- E: übernehmen, genau einmal ----------
  gleich('E zwei angehakt, zwei Entwürfe', await nehmen(P, g.kiosk, g.papier), 2); await foto(P, 'uebernommen-1180');
  await P.setViewportSize({ width: 360, height: 760 }); await P.waitForTimeout(200); await foto(P, 'liste-360'); gleich('E 360 px mit Meldung: nichts läuft hinaus', await breit(P), []); await P.setViewportSize({ width: 1180, height: 820 });
  let j = await journal(P); gleich('E Entwürfe auf dem richtigen Geldkonto, auf den Cent', j.map((b) => [b.datum, b.status, b.betrag, b.zeilen.at(-1).startsWith('H') || b.zeilen.some((x) => x === `H ${b.betrag === 420 ? 1000 : 1200} ${b.betrag}`)]).sort(), [[tag(1), 'entwurf', 420, true], [tag(2), 'entwurf', 1999, true]].sort());
  ok('E Kasse 1000 für Bargeld, Bank 1200 fürs Konto', j.find((b) => b.betrag === 420).zeilen.includes('H 1000 420') && j.find((b) => b.betrag === 1999).zeilen.includes('H 1200 1999'), j);
  ok('E danach kein Haken mehr, Zustand „Entwurf“', await P.evaluate((i) => !document.querySelector(`[data-pmo-haken="${i}"]`) && document.querySelector(`[data-pmo-zeile="${i}"]`).dataset.pmoZustand === 'entwurf', g.kiosk));
  gleich('E derselbe Weg noch einmal, auch zugleich: nichts', await P.evaluate(async (i) => { const r = await Promise.all([1, 2, 3].map(() => B.pm.uebernehmen(i, B.heute(), { trotzdem: true }))); return [r.map((x) => x.grund), (await B.store.listBuchungen()).length]; }, g.kiosk), [['schon', 'schon', 'schon'], 2]);
  gleich('E zwei Fenster zugleich: eines gewinnt', await P.evaluate(async (i) => { const r = await Promise.all([1, 2, 3].map(() => B.pm.uebernehmen(i, B.heute(), { trotzdem: true }))); return [r.filter((x) => x.ok).length, (await B.store.listBuchungen()).filter((b) => b.zeilen.some((z) => z.betrag === 123456 && z.konto === '1200')).length]; }, g.gehalt), [1, 1]);
  gleich('E Vorgemerktes geht auch auf Umwegen nicht', await P.evaluate(async (i) => (await B.pm.uebernehmen(i, B.heute(), { trotzdem: true })).grund, g.vor), 'vorgemerkt');
  const alt = await sicherung(P);
  await P.evaluate(async () => { const b = (await B.store.listBuchungen()).find((x) => x.zeilen.some((z) => z.betrag === 420)); await B.store.deleteEntwurf(b.id); }); await auf(P); await P.evaluate(() => B.navigate('dashboard')); await auf(P);
  ok('E Entwurf gelöscht: „Entwurf gelöscht“, kein neuer Haken', await bis(P, (i) => { const x = document.querySelector(`[data-pmo-zeile="${i}"]`); return x && x.dataset.pmoZustand === 'geloescht' && !x.querySelector('input'); }, g.kiosk));
  gleich('E auch unmittelbar nicht noch einmal', await P.evaluate(async (i) => (await B.pm.uebernehmen(i, B.heute(), { trotzdem: true })).grund, g.kiosk), 'schon');
  const nochmal = (i) => P.evaluate(async (x) => (await B.pm.uebernehmen(x, B.heute(), { trotzdem: true })).grund, i), zahl = async (c) => (await journal(P)).filter((b) => b.zeilen.some((x) => x.endsWith(' ' + c))).length;
  await einlesen(P, alt, 'merge'); gleich('E alte Sicherung ergänzt: der Entwurf ist wieder da, einmal, und bleibt übernommen', [await zahl(420), await nochmal(g.kiosk)], [1, 'schon']);
  await einlesen(P, alt, 'merge'); await einlesen(P, alt, 'replace'); gleich('E noch einmal, auch ersetzend: weiter einmal', [await zahl(420), await zahl(1999), await nochmal(g.kiosk), await nochmal(g.papier)], [1, 1, 'schon', 'schon']);

  // ---------- F: Festgeschriebenes bleibt, nur Hinweise ----------
  if (dran('F')) {
    await P.evaluate(async () => { const b = (await B.store.listBuchungen()).find((x) => x.zeilen.some((z) => z.betrag === 1999)); await B.store.festschreiben(b.id); }); const fest = (await journal(P)).find((b) => b.betrag === 1999);
    await A.evaluate((i) => { buch['z:' + i].amountCents = 2999; }, g.papier); await holen(P, A);
    ok('F im Portemonnaie geändert: Hinweis mit altem Betrag und „Storno“', await bis(P, (i) => { const h = document.querySelector(`[data-pmo-zeile="${i}"] [data-pmo-hinweis=geaendert]`); return h && /19,99 €/.test(h.textContent) && /Storno/.test(h.textContent); }, g.papier));
    gleich('F die Buchung selbst ist unberührt, die Kette stimmt', [(await journal(P)).find((b) => b.id === fest.id), await P.evaluate(async () => (await B.store.verifyAuditChain()).ok)], [fest, true]);
    await A.evaluate((i) => { buch['z:' + i]._weg = 1; buch['z:' + i]._hand = 'weg'; }, g.papier); await holen(P, A);
    ok('F herausgenommen: bleibt gebucht, steht mit Hinweis da', await bis(P, (i) => { const h = document.querySelector(`[data-pmo-zeile="${i}"] [data-pmo-hinweis=weg]`); return h && /Storno/.test(h.textContent); }, g.papier)); gleich('F und weiter unberührt', (await journal(P)).find((b) => b.id === fest.id), fest);
    // zusammengelegt: die übernommene geht in einer anderen auf (die kleinere Kennung bleibt)
    const [x, y] = await A.evaluate((T) => [zahlung({ gid: '202612-aaaaaaaa', title: 'Markt eins', amountCents: 311, am: T }), zahlung({ gid: '202612-bbbbbbbb', title: 'Markt zwei', amountCents: 311, am: T, geraet: 'anderes' })], tag(5)); await holen(P, A); await bis(P, (i) => !!document.querySelector(`[data-pmo-haken="${i}"]`), y);
    gleich('F eine von zweien übernommen', await nehmen(P, y), 1); await A.evaluate(([a, b]) => { buch['z:' + b]._weg = 1; buch['z:' + b]._in = 'z:' + a; buch['z:' + b]._hand = 'ja'; }, [x, y]); await holen(P, A);
    ok('F aufgegangen in der anderen: die gilt als übernommen und lässt sich nicht noch einmal nehmen', await bis(P, (i) => document.querySelector(`[data-pmo-zeile="${i}"]`)?.dataset.pmoZustand === 'entwurf', x) && await nochmal(x) === 'schon' && await zahl(311) === 1);
  }

  // ---------- G: Barabhebung und Monatsdatei ----------
  if (dran('G')) {
    gleich('G Abhebung: eine Umbuchung Kasse an Bank', await nehmen(P, g.ab1), 1); gleich('G … genau einmal', (await journal(P)).filter((b) => b.zeilen.some((x) => x.endsWith(' 10000'))).map((b) => b.zeilen), [['S 1000 10000', 'H 1200 10000']]); gleich('G auch über die Hälfte am Konto nicht noch einmal', await nochmal(g.ab2), 'schon');
    const [m1, m2] = await A.evaluate((T) => [zahlung({ title: 'Schreibwaren Beispiel', amountCents: 1234, am: T }), zahlung({ title: 'Schreibwaren Beispiel', amountCents: 1235, am: T })], tag(6)); await holen(P, A);
    const datei = (cent, text) => JSON.stringify({ art: 'portemonnaie-monat', fassung: 1, quelle: 'private-akte', monat, erstellt: heute + 'T08:00:00Z', faecher: [{ fach: 'bargeld', name: 'Bargeld', anfangCent: 5000, endeCent: 5000 - cent, posten: [{ id: 'ZAHLUNG-0007', datum: tag(6), cent, richtung: 'aus', text }] }] });
    const monatsdatei = async (text) => { await P.evaluate(() => B.navigate('documents')); await P.waitForSelector('[data-werkzeug="bank"]'); await P.waitForTimeout(300); const w = P.waitForEvent('filechooser'); await P.click(await P.$('[data-werkzeug-fenster="bank"]') ? '[data-werkzeug-fenster="bank"] [data-werkzeug-datei]' : '[data-werkzeug="bank"]'); await (await w).setFiles({ name: `portemonnaie-${monat}.json`, mimeType: 'application/json', buffer: Buffer.from(text) }); await P.waitForSelector('[data-pm-liste] .bank-row'); await P.waitForTimeout(500); };
    await monatsdatei(datei(1234, 'Schreibwaren Beispiel')); gleich('G Monatsdatei ohne Doppeltes: keine Warnung', await P.$$eval('[data-pm-schon]', (l) => l.length), 0);
    await P.click('[data-pm-liste] .bank-row button'); await P.waitForSelector('.vorschlag .btn-primary'); await P.click('.vorschlag .btn-primary'); await bis(P, async () => (await B.store.listBuchungen()).some((b) => b.zeilen.some((z) => z.betrag === 1234)));
    await auf(P); await bis(P, (i) => !!document.querySelector(`[data-pmo-haken="${i}"]`), m1); gleich('G kam sie schon über die Monatsdatei: nicht still verdoppelt', [await nehmen(P, m1), await zahl(1234)], [0, 1]);
    ok('G sondern gefragt, mit „Trotzdem übernehmen“', await P.evaluate((i) => /Schreibwaren Beispiel/.test(document.querySelector(`[data-pmo-zeile="${i}"] [data-pmo-hinweis=gleich]`)?.textContent || '') && !!document.querySelector(`[data-pmo-trotzdem="${i}"]`), m1)); await foto(P, 'frage-1180');
    gleich('G anderer Betrag am selben Tag: keine Frage', await nehmen(P, m2), 1); await P.click(`[data-pmo-trotzdem="${m1}"]`); await bis(P, async () => (await B.store.listBuchungen()).filter((b) => b.zeilen.some((z) => z.betrag === 1234)).length === 2); gleich('G auf den zweiten, ausdrücklichen Tipp kommt sie', await zahl(1234), 2);
    await monatsdatei(datei(1235, 'Schreibwaren Beispiel')); ok('G andersherum: Die Monatsdatei warnt vor schon Übernommenem', await P.$$eval('[data-pm-schon]', (l) => l.length === 1 && /Schreibwaren/.test(l[0].textContent)));
    await auf(P);
  }

  // ---------- L: Kontoauszug und Portemonnaie nennen verschiedene Tage (Buchungstag, Wertstellung) ----------
  if (dran('L')) {
    const T = (n) => `${tag(n).slice(8)}.${tag(n).slice(5, 7)}.${tag(n).slice(0, 4)}`, geld = (c) => (c / 100).toFixed(2).replace('.', ',');
    const csv = (reihen) => 'Buchungstag;Wertstellung;Buchungstext;Verwendungszweck;Betrag\n' + reihen.map(([b, w, wer, c]) => `${T(b)};${T(w)};Lastschrift;${wer};-${geld(c)}`).join('\n') + '\n';
    const text = (reihen) => `Kontoauszug Nr. 12\nBuchungstag Wertstellung Vorgang Betrag\nAlter Kontostand vom ${T(1)} 1000,00 H\n${reihen.map(([b, w, wer, c]) => `${T(b)} ${T(w)} Lastschrift ${wer} ${geld(c)} S`).join('\n')}\nNeuer Kontostand vom ${T(9)} ${geld(100000 - reihen.reduce((s, x) => s + x[3], 0))} H\n`;
    const lies = async (name, inhalt) => { await P.evaluate(() => B.navigate('journal')); await P.waitForTimeout(150); await P.evaluate(() => B.navigate('documents')); await P.waitForSelector('[data-werkzeug="bank"]'); await P.waitForTimeout(300); const w = P.waitForEvent('filechooser'); await P.click(await P.$('[data-werkzeug-fenster="bank"]') ? '[data-werkzeug-fenster="bank"] [data-werkzeug-datei]' : '[data-werkzeug="bank"]'); await (await w).setFiles({ name, mimeType: 'text/plain', buffer: Buffer.from(inhalt) });
      if (/csv$/.test(name)) { await P.waitForSelector('[data-csv-einlesen]'); await P.click('[data-csv-einlesen]'); } await P.waitForSelector('.bank-row'); await P.waitForTimeout(500); return P.$$eval('.bank-row', (l) => l.map((x) => [x.innerText.match(/[\d.]+,\d\d/g)?.find((y) => y) || '', !!x.querySelector('[data-pm-schon]')])); };
    // Erst der Auszug (bucht auf die Wertstellung), dann das Portemonnaie (kennt den Buchungstag)
    await lies('umsaetze.csv', csv([[7, 4, 'Bueromaterial Beispiel', 4321]])); await P.click('.bank-row button'); await P.waitForSelector('.vorschlag .btn-primary'); await P.click('.vorschlag .btn-primary'); await bis(P, async () => (await B.store.listBuchungen()).some((b) => b.zeilen.some((z) => z.betrag === 4321)));
    gleich('L der Auszug bucht auf die Wertstellung', (await journal(P)).filter((b) => b.betrag === 4321).map((b) => b.datum), [tag(4)]);
    const [l1, l2, l3, l4] = await A.evaluate((t) => [zahlung({ title: 'Bueromaterial Beispiel', amountCents: 4321, am: t[7], konto: 'K1', stand: 'bestaetigt' }), zahlung({ title: 'Tanke Beispiel', amountCents: 5432, am: t[7], konto: 'K1', stand: 'bestaetigt' }), zahlung({ title: 'Werkzeug Beispiel', amountCents: 6543, am: t[7], konto: 'K1', stand: 'bestaetigt' }), zahlung({ title: 'Kiosk bar', amountCents: 4321, am: t[7] })], Object.fromEntries([7].map((n) => [n, tag(n)])));
    await holen(P, A); await auf(P); await bis(P, (i) => !!document.querySelector(`[data-pmo-haken="${i}"]`), l4); gleich('L Buchungstag und Wertstellung verschieden: gefragt, nicht verdoppelt', [await nehmen(P, l1), await zahl(4321)], [0, 1]);
    ok('L … und es steht da, welche Buchung es ist', await P.evaluate((i) => /Bueromaterial/.test(document.querySelector(`[data-pmo-zeile="${i}"] [data-pmo-hinweis=gleich]`)?.textContent || ''), l1)); gleich('L bar bezahlt, gleicher Betrag: keine Frage', await nehmen(P, l4), 1);
    // Andersherum: erst übernommen, dann kommt der Auszug
    gleich('L zwei übernommen', await nehmen(P, l2, l3), 2);
    gleich('L CSV danach: die zwei schon übernommenen Zeilen fragen, die dritte nicht', await lies('umsaetze.csv', csv([[7, 4, 'Tanke Beispiel', 5432], [7, 3, 'Werkzeug Beispiel', 6543], [7, 4, 'Neu Beispiel', 7654]])), [['54,32', true], ['65,43', true], ['76,54', false]]);
    await P.evaluate(() => localStorage.setItem('blpr_vorschau_auszugText', 'an')); gleich('L Auszug als Text danach: dasselbe', await lies('auszug.txt', text([[7, 4, 'Tanke Beispiel', 5432], [7, 3, 'Werkzeug Beispiel', 6543], [7, 4, 'Neu Beispiel', 7654]])), [['54,32', true], ['65,43', true], ['76,54', false]]); await foto(P, 'auszug-1180'); await auf(P);
    ok('L über der Liste steht, dass das noch keine Buchführung ist', /keine Buchführung/.test(await P.innerText('[data-pmo-nur]')));
  }

  // ---------- H: zwei BookLedgerPro-Geräte ----------
  if (dran('H')) {
    const [d1, d2, d3, d4] = await A.evaluate((T) => [zahlung({ title: 'Beide nehmen', amountCents: 611, am: T }), zahlung({ gid: '202612-cccccccc', title: 'Doppelt eins', amountCents: 622, am: T }), zahlung({ gid: '202612-dddddddd', title: 'Doppelt zwei', amountCents: 622, am: T, geraet: 'anderes' }), zahlung({ title: 'Nur eines', amountCents: 633, am: T })], tag(7));
    const Q = await seite('/__app.html', 1000, 800); await einlesen(Q, await sicherung(P), 'replace'); await Q.reload(); await Q.waitForFunction(() => window.__bereit); await auf(Q);
    ok('H Sicherung auf dem zweiten Gerät: das Portemonnaie ist dort nicht verbunden', await Q.$('[data-pmo-verbinden]') !== null && !Q.netz.length);
    await A.evaluate(() => G.jetzt()); await mitZiffern(Q, A); await holen(P, A); await holen(Q); for (const p of [P, Q]) await bis(p, (i) => !!document.querySelector(`[data-pmo-haken="${i}"]`), d4);
    gleich('H das zweite Gerät kennt Übernommenes aus der Sicherung', await Q.evaluate(async (i) => (await B.pm.uebernehmen(i, B.heute(), { trotzdem: true })).grund, g.kiosk), 'schon');
    gleich('H beide übernehmen dieselbe, dazu jeder eine von zwei gleichen', [await nehmen(P, d1, d2), await nehmen(Q, d1, d3)], [2, 2]);
    await einlesen(P, await sicherung(Q), 'merge'); gleich('H zusammengeführt: dieselbe steht einmal da', await zahl(611), 1);
    await A.evaluate(([a, b]) => { buch['z:' + b]._weg = 1; buch['z:' + b]._in = 'z:' + a; buch['z:' + b]._hand = 'ja'; }, [d2, d3]); await holen(P, A);
    ok('H die zwei gleichen waren eine: „Zweimal übernommen“ steht oben und an der Zeile', await bis(P, (i) => document.querySelector('[data-pmo-doppelt="1"]') && document.querySelector(`[data-pmo-zeile="${i}"] [data-pmo-hinweis=doppelt]`), d2), await zeilen(P)); gleich('H und keine der beiden Buchungen ist still verschwunden', await zahl(622), 2); await foto(P, 'doppelt-1180');
    await Q.evaluate(() => B.pm.verbindung.abmelden()); await A.evaluate(() => G.jetzt()); await Q.context().close();
  }

  // ---------- I: was der Server vergisst oder beendet ----------
  if (dran('I')) {
    S.verfallen(); let vor = P.puts.length; await P.evaluate(() => B.pm.verbindung.jetzt()); gleich('I Server leer (sieben Tage vorbei): BookLedgerPro legt nichts hin, die Liste bleibt', [P.puts.length - vor, (await zeilen(P)).length > 3], [0, true]);
    await A.evaluate(() => G.jetzt()); const buchVor = await A.evaluate(() => JSON.stringify(window.buch)); await holen(P, A); await P.click('[data-pmo-menue]'); await P.waitForSelector('[data-pmo-schritt=verbunden]'); ok('I Einstellungen nennen die Geräte', /Tablet der Akte/.test(await P.innerText('[data-pmo-geraete]')) && /BookLedgerPro/.test(await P.innerText('[data-pmo-geraete]'))); await foto(P, 'einstellungen-1180');
    await P.click('[data-pmo-abmelden]'); await P.click('[data-pmo-abmelden-ja]'); await P.waitForSelector('[data-pmo="aus"]'); await A.evaluate(() => G.jetzt());
    gleich('I abgemeldet: das Gerät ist in der Akte weg, ihr Buch unverändert, das Übernommene hier noch da', [(await A.evaluate(async () => (await G.lage()).geraete)).join(), await A.evaluate(() => JSON.stringify(window.buch)) === buchVor, (await journal(P)).length > 3], ['Tablet der Akte (dieses)', true, true]);
    vor = P.netz.length; await P.evaluate(async () => { await B.pm.verbindung.jetzt(); dispatchEvent(new Event('online')); }); await P.waitForTimeout(300); gleich('I danach wieder kein Abruf', P.netz.length, vor);
  }

  // ---------- K: eigener Code, aus beiden Akten ----------
  if (dran('K')) for (const [haus, name] of [['pa', 'Private Akte'], ['fa', 'Familienakte']]) {
    const X = await akteNeu(haus), R = await seite('/__app.html', 360, 760, { hasTouch: true }), wort = 'Apfelbaum-7-' + haus;
    await X.evaluate(async ([zugang, server, T, code]) => { zahlung({ title: 'Nur hier', amountCents: 101, am: T }); await G.beginnen(zugang, 'Handy', { person: 'Mara Muster', code }, server); }, [ZUGANG, S.adresse, tag(1), wort]);
    await auf(R); await R.click('[data-pmo-verbinden]'); await R.fill('[name=server]', S.adresse); await R.fill('[name=person]', 'mara  muster'); await R.fill('[name=code]', wort + 'x'); await R.click('[type=submit]'); await R.waitForSelector('[data-pmo-fehler]');
    ok(`K ${name}: falscher Code, klarer Satz, nicht verbunden, Getipptes bleibt`, /stimmt nicht/.test(await R.innerText('[data-pmo-fehler]')) && await R.inputValue('[name=code]') === wort + 'x' && !(await R.evaluate(async () => (await B.pm.verbindung.lage()).an))); gleich(`K ${name}: 360 px, Formular läuft nicht hinaus`, await breit(R), []); if (haus === 'pa') await foto(R, 'code-360');
    if (haus === 'pa') { await R.fill('[name=code]', wort); await R.click('[type=submit]'); await R.click('[data-pmo-zu]'); await R.waitForTimeout(6000); ok('K während des Verbindens abgebrochen: nicht verbunden', !(await R.evaluate(async () => (await B.pm.verbindung.lage()).an)) && await R.$('[data-pmo="aus"]') !== null); await R.click('[data-pmo-verbinden]'); await R.waitForSelector('[name=code]'); }
    await R.fill('[name=code]', wort.toUpperCase()); await R.click('[type=submit]'); await R.waitForSelector('[data-pmo="an"]'); await bis(R, () => /Nur hier/.test(document.querySelector('.pmo-liste')?.textContent || ''));
    gleich(`K ${name}: mit eigenem Code verbunden, ohne zu fragen, welche Akte es ist`, await R.evaluate(async () => (await B.pm.verbindung.lage()).haus), haus === 'pa' ? 'private-akte' : 'familienakte');
    ok(`K ${name}: Name und Code liegen danach nirgends`, await R.evaluate(async (w) => { const alles = []; for (const d of await indexedDB.databases()) { const db = await new Promise((r) => { const q = indexedDB.open(d.name); q.onsuccess = () => r(q.result); }); for (const s of db.objectStoreNames) alles.push(JSON.stringify(await new Promise((r) => { const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => r(q.result); }))); db.close(); } alles.push(JSON.stringify(localStorage), JSON.stringify(sessionStorage)); return alles.length > 3 && !new RegExp(w + '|mara', 'i').test(alles.join()); }, wort));
    ok(`K ${name}: die Tür legt BookLedgerPro nie neu hin`, !R.puts.some((x) => /^(PUT|POST|DELETE).*\/tuer/.test(x)), R.puts);
    await X.evaluate(() => G.beenden(true)); await R.evaluate(() => B.pm.verbindung.jetzt()); ok(`K ${name}: in der Akte für alle beendet: hier ein Satz, keine Reste`, await bis(R, () => !!document.querySelector('[data-pmo-beendet]')) && !(await R.evaluate(async () => (await B.pm.verbindung.lage()).an)));
    await R.evaluate(() => B.lockVault()); const n = R.netz.length; await R.evaluate(() => B.pm.verbindung.jetzt()); gleich(`K ${name}: gesperrt kein Abruf`, R.netz.length, n); await X.context().close(); await R.context().close();
  }
  gleich('kein Abruf an eine fremde Adresse, auch keine KI', fremd, []);
  gleich('keine Skriptfehler', fehler, []);
} catch (e) { absturz = e; rot++; console.log('  ✗ ROT: Probe gestolpert — ' + String((e && e.stack) || e).slice(0, 900) + ' ' + fehler.join(' | ').slice(0, 400)); }
await browser.close(); server.close(); S.zu();
console.log(`\n— Portemonnaie: ${gruen} grün, ${rot} ROT —`); process.exit(rot ? 1 : 0);
