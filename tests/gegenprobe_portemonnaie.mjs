// tests/gegenprobe_portemonnaie.mjs — Gegenprobe zu smoke_portemonnaie.mjs: je Fall eine Kopie mit einem Fehler, die Probe muss an der genannten Stelle ROT werden; eine unveränderte Kopie muss grün sein.
// NUR_ANKER=1 prüft nur die Anker · NUR='Suchausdruck' · GLEICHZEITIG=3
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'; import { join, dirname, resolve } from 'node:path'; import { tmpdir } from 'node:os'; import { fileURLToPath } from 'node:url'; import { spawn } from 'node:child_process';

const WURZEL = resolve(dirname(fileURLToPath(import.meta.url)), '..'), REIN = 'src/domain/portemonnaie.js', STORE = 'src/domain/portemonnaie-store.js', SICHT = 'src/ui/views/portemonnaie.js', KERN = 'src/vendor/portemonnaiekern/portemonnaiekern.mjs', BUCH = 'src/domain/store.js', DB = 'src/core/db.js', DOKU = 'src/ui/views/documents.js';
const FAELLE = [
  { name: 'ein Abruf schon beim Öffnen, ohne Verbindung', datei: SICHT, erwartet: /A ab Werk aus/, alt: 'hoeren(); await zeichnen();', neu: "fetch('http://127.0.0.1:9/').catch(() => {}); hoeren(); await zeichnen();" },
  { name: 'Vorzeichen vertauscht', datei: REIN, erwartet: /B jede Buchung einmal/, alt: "cent: v.richtung === 'rein' ? betrag : -betrag", neu: "cent: v.richtung === 'rein' ? -betrag : betrag" },
  { name: 'die Abhebung steht zweimal da', datei: REIN, erwartet: /B jede Buchung einmal/, alt: '  const bar = [...frei].filter((b) => !b.bank),', neu: '  const bar = [],' },
  { name: 'Geschätztes lässt sich anhaken', datei: REIN, erwartet: /B Geschätztes steht da/, alt: "umbuchung: false, sperre: 'geschaetzt' }", neu: "umbuchung: false, sperre: '' }" },
  { name: 'Vorgemerktes lässt sich übernehmen', datei: REIN, erwartet: /E Vorgemerktes geht/, alt: "if (v.stand === 'vorgemerkt' || v.stand === 'geschaetzt') return v.stand;", neu: "if (v.stand === 'vorgemerkt') return '';" },
  { name: 'hinaus geht mehr als der Gerätename', datei: KERN, erwartet: /B in der Akte ist nur ein Gerätename/, alt: '[[kernName, { ...a.kern, [ich]:', neu: "[[kernName, { ...a.kern, 'b:kopf': { start: ['2026-01-01', Date.now(), 'x'] }, [ich]:" },
  { name: 'BookLedgerPro legt das ganze Buch hin', datei: KERN, teil: 'I', erwartet: /B BookLedgerPro hat genau einen Teil|I Server leer/, alt: 'a.kern ? [[kernName, { ...a.kern, [ich]: { ...a.kern[ich], ...a.heft[ich] } }]] : [];', neu: 'await Promise.all(Object.entries(teileVon(a.heft)).map(async ([teil, h]) => [await teilName(b, teil), h]));' },
  { name: 'das Heft liegt lesbar auf dem Gerät', datei: STORE, erwartet: /B auf dem Gerät/, alt: 'return { v: 1, riegel, enc:', neu: 'return { v: 1, klar: rest, riegel, enc:' },
  { name: 'das Heft kommt in den Bestand und damit in die Sicherung', datei: STORE, erwartet: /C die Sicherung enthält nichts/, alt: 'if (!heft) return null;', neu: "if (!heft) return null; await (await import('./encstore.js')).encPut({ id: 'heft', type: 'heft', heft });" },
  { name: 'kein Vermerk: nach dem Löschen des Entwurfs wieder zu haben', datei: BUCH, erwartet: /E Entwurf gelöscht/, alt: 'for (const v of vermerke) saetze.push', neu: 'for (const v of []) saetze.push' },
  { name: 'zwei Tipps zugleich schreiben zweimal', datei: DB, erwartet: /E zwei Fenster zugleich/, alt: 'if (e.target.result !== undefined) belegt = true; if (--offen === 0 && !belegt) for (const r of records) store.add(r);', neu: 'if (--offen === 0) for (const r of records) store.put(r);' },
  { name: 'zufällige Kennung: zwei Geräte buchen doppelt', datei: STORE, teil: 'H', erwartet: /H zusammengeführt|E alte Sicherung/, alt: 'BUCHUNG_PRAEFIX + await kurz(gid);', neu: "BUCHUNG_PRAEFIX + await kurz(gid) + Math.random().toString(36).slice(2, 6);" },
  { name: 'zweimal Übernommenes bleibt still stehen', datei: REIN, teil: 'H', erwartet: /H die zwei gleichen/, alt: 'doppelt: gilt.length > 1 ?', neu: 'doppelt: gilt.length > 9 ?' },
  { name: 'kein Hinweis, wenn sich die Quelle ändert', datei: REIN, teil: 'F', erwartet: /F im Portemonnaie geändert/, alt: 'const anders = v.find((x) => x.cent !== z.cent ||', neu: 'const anders = v.find((x) => false && x.cent !== z.cent ||' },
  { name: 'Herausgenommenes verschwindet ohne Hinweis', datei: REIN, teil: 'F', erwartet: /F herausgenommen/, alt: 'return vermerke.filter((v) => gelesen.weg.has(v.gid) &&', neu: 'return vermerke.filter((v) => false && gelesen.weg.has(v.gid) &&' },
  { name: 'in einer anderen aufgegangen: noch einmal zu haben', datei: REIN, teil: 'F', erwartet: /F aufgegangen/, alt: 'const alle = [...z.gids, ...z.auch], v', neu: 'const alle = [...z.gids], v' },
  { name: 'was über die Monatsdatei kam, wird still verdoppelt', datei: STORE, teil: 'G', erwartet: /G kam sie schon/, alt: 'if (z.gleich && !trotzdem)', neu: 'if (false)' },
  { name: 'Buchungstag und Wertstellung: still verdoppelt', datei: REIN, teil: 'L', erwartet: /L Buchungstag und Wertstellung/, alt: 'BANK_TAGE = 5;', neu: 'BANK_TAGE = 0;' },
  { name: 'der Auszug warnt nicht vor schon Übernommenem', datei: DOKU, teil: 'L', erwartet: /L CSV danach/, alt: 'for (const u of umsaetze) schonDaZeigen(out.appendChild(umsatzRow(u, posten)), journal,', neu: 'for (const u of umsaetze) void (out.appendChild(umsatzRow(u, posten)), journal,' },
  { name: 'die Monatsdatei warnt nicht vor schon Übernommenem', datei: DOKU, teil: 'G', erwartet: /G andersherum/, alt: 'if (b) reihe.insertBefore(', neu: 'if (false) reihe.insertBefore(' },
  { name: 'nur der Vermerk der einen Hälfte einer Abhebung', datei: STORE, teil: 'G', erwartet: /G auch über die Hälfte/, teile: [{ datei: STORE, alt: 'await Promise.all(z.gids.map(async (g) =>', neu: 'await Promise.all(z.gids.slice(0, 1).map(async (g) =>' }, { datei: STORE, alt: "x.gids.includes(gid));", neu: "x.gids.includes(gid)); if (z && gid === z.gids[1]) return { ok: false, grund: 'frei' };" }] },
  { name: 'Abmelden lässt den Namen in der Akte stehen', datei: KERN, teil: 'I', erwartet: /I abgemeldet/, alt: '_weg: [1, Date.now(), a.geraet] }; const r = await ruf(', neu: '_weg: [null, Date.now(), a.geraet] }; const r = await ruf(' },
  { name: 'der eigene Code der Familienakte wird nicht versucht', datei: KERN, teil: 'K', erwartet: /K Familienakte: mit eigenem Code|gestolpert/, alt: ', ["familienakte", "familienakte|eigener-code"]];', neu: '];' },
  { name: 'der Code bleibt im Browser liegen', datei: SICHT, teil: 'K', erwartet: /K Private Akte: Name und Code liegen/, alt: 'for (const k of Object.keys(_form)) delete _form[k];', neu: "localStorage.setItem('blpr_code', _form.code || '');" },
  { name: 'Abbrechen verbindet trotzdem', datei: SICHT, teil: 'K', erwartet: /K während des Verbindens abgebrochen/, alt: 'if (l && l.an && _schritt !== lauf) {', neu: 'if (false) {' },
  { name: 'die Tür wird aufgehoben und neu hingelegt', datei: KERN, teil: 'K', erwartet: /K Private Akte: die Tür legt/, alt: 'vorrat: fern, leeren, haus, ...(hier ? { server: hier } : {}) }); return jetzt();', neu: 'vorrat: fern, leeren, haus, ...(hier ? { server: hier } : {}) }); await tuerLegen(await tuerSchluessel(eigen.person, c, HAEUSER[0][1]), unhex(d.geheim)); return jetzt();' },
];
const teile = (f) => f.teile || [{ datei: f.datei, alt: f.alt, neu: f.neu }];
let tot = 0;
for (const f of FAELLE) for (const t of teile(f)) if (readFileSync(join(WURZEL, t.datei), 'utf8').split(t.alt).length !== 2) { tot++; console.log('  ✗ toter Anker: ' + f.name + ' · ' + t.datei); }
console.log(`${FAELLE.length} Fälle · ${tot} tote Anker`);
if (process.env.NUR_ANKER || tot) process.exit(tot ? 1 : 0);
const lauf = (w, teil) => new Promise((ja) => { const p = spawn(process.execPath, [join(WURZEL, 'tests/smoke_portemonnaie.mjs')], { env: { ...process.env, BLP_WURZEL: w, FOTOS: '', TEIL: teil } }); let aus = ''; p.stdout.on('data', (d) => { aus += d; }); p.stderr.on('data', (d) => { aus += d; });
  const uhr = setTimeout(() => p.kill(), 240000); p.on('close', (status) => { clearTimeout(uhr); ja({ status, aus }); }); });
let gefangen = 0, durch = 0;
const wahl = [{ name: 'Kontrolle: unverändert', kontrolle: true }, ...FAELLE].filter((f) => !process.env.NUR || new RegExp(process.env.NUR).test(f.name)), liste = [...wahl];
await Promise.all(Array.from({ length: Number(process.env.GLEICHZEITIG) || 3 }, async () => {
  for (let f; (f = liste.shift());) {
    const d = mkdtempSync(join(tmpdir(), 'gp-pmo-')); for (const o of ['src', 'sbkim', 'assets', 'vendor', 'tests/portemonnaie', 'index.html', 'version.json', 'manifest.webmanifest']) cpSync(join(WURZEL, o), join(d, o), { recursive: true, filter: (p) => !/assets\/(discovery|lesekern)/.test(p) });
    if (!f.kontrolle) for (const t of teile(f)) { const p = join(d, t.datei); writeFileSync(p, readFileSync(p, 'utf8').replace(t.alt, () => t.neu)); }
    const r = await lauf(d, f.kontrolle ? '' : f.teil || '-'); rmSync(d, { recursive: true, force: true });
    const rotZeilen = r.aus.split('\n').filter((z) => z.includes('✗ ROT')).map((z) => z.trim().slice(0, 220));
    if (f.kontrolle ? r.status === 0 : r.status === 1 && rotZeilen.some((z) => f.erwartet.test(z))) { gefangen++; console.log(f.kontrolle ? '  ✓ Kontrolle grün' : '  ✓ gefangen: ' + f.name); }
    else { durch++; console.log('  ✗ durchgerutscht: ' + f.name + ' (Rückgabe ' + r.status + ')\n      ' + (rotZeilen.join('\n      ') || r.aus.slice(-600))); }
  }
}));
console.log(`\n${gefangen} von ${wahl.length} wie erwartet · ${durch} durchgerutscht`); process.exitCode = durch ? 1 : 0;
