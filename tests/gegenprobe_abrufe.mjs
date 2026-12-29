// tests/gegenprobe_abrufe.mjs — Gegenprobe zu smoke_abrufe.mjs: je Fall eine Kopie mit einem Fehler, die Probe muss an der richtigen Zeile ROT werden.
// NUR_ANKER=1 prüft nur die Anker · NUR='Suchausdruck' · GLEICHZEITIG=3
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path'; import { tmpdir } from 'node:os'; import { fileURLToPath } from 'node:url'; import { spawn } from 'node:child_process';
const WURZEL = resolve(dirname(fileURLToPath(import.meta.url)), '..'), INIT = 'sbkim/sbkim-init.js', B = 'apps/blp-bruecke.js';
const UI = 'sbkim/23_rendezvous_ui.js', UIC = 'apps/calculate/modules/23_rendezvous_ui.js', M3 = 'sbkim/03_embedding.js';
const FRAGT = 'return fragen.call(E, MODELL_FRAGE).then(function (ja) { if (!ja)', OHNE = 'return danach(echt.call(E, { nurVomGeraet: false })).then(function () { if (false)', SIEHT_NACH = 'if (typeof emb.ladeVomGeraet === "function") return emb.ladeVomGeraet();';
// [Name, [[Datei, Anker, Ersatz], …], Teil, erwartete rote Zeile]. Seit 0.1.39 schützt oft auch das Modul selbst; dann fällt hier jede Sicherung weg.
const FAELLE = [
  ['„Antwort holen“ lädt das Modell (Stand c264b4f)', [[INIT, 'if (!E || E.__blpTor || typeof E.init !== "function") return;', 'return;'], [UI, SIEHT_NACH, '']], 'B', /B Netz aus: /],
  ['Netz aus, Modell da: das Programm kommt trotzdem', [[INIT, 'if (/^embedQuery/.test(name) && !netzAn())', 'if (false)'], [INIT, 'return netzAn() ? nachsehen.call(E) : Promise.resolve(false);', 'return nachsehen.call(E);']], 'B', /B Netz aus, Modell auf dem Gerät/],
  ['Einbetten nebenbei darf herunterladen', [[INIT, 'return (gestellt ? Promise.resolve() : vomGeraet()).then(function () { return fn', 'return Promise.resolve().then(function () { return fn'], [UI, SIEHT_NACH, 'if (emb) return true;']], 'B', /B Netz an, „Antwort holen“ als Erstes/],
  ['Knopf der Netz-Fenster lädt ohne Frage', [[INIT, FRAGT, OHNE]], 'B', /B Netz a|B das Verbinden/],
  ['„Passendes Konto finden“ lädt ohne Frage', [['src/ui/modellFrage.js', "if (wo !== 'da' && !window.confirm(", "if (false && !window.confirm("]], 'D', /D „Passendes Konto finden“/],
  ['„Konto vorschlagen“ sagt nach dem Nein nichts', [['src/ui/views/documents.js', "if (!embedder) { setStatus(t('modell.nicht')); return; }", "if (!embedder) return;"]], 'D', /D „Konto vorschlagen“/],
  ['„Jetzt prüfen“ fragt GitHub bei ausgeschaltetem Netz', [['src/ui/views/network.js', "if (!netzAn()) { out.replaceChildren();", "if (false) { out.replaceChildren();"]], 'A', /A Netz aus/],
  ['Apps: „Antwort holen“ lädt das Modell', [[B, 'set: function (E) { einbetten = modellTor(E); }', 'set: function (E) { einbetten = E; }'], [UIC, SIEHT_NACH, 'if (emb) return true;']], 'C', /im Mycel-Fenster/],
  ['Apps: vorhandenes Modell kommt noch einmal vom eigenen Server', [[B, 'echt.call(E, { nurVomGeraet: true })', 'echt.call(E, { nurVomGeraet: false })']], 'D', /D Modell aus der Belegsuche ist da/],
  ['Apps: eine Kopie zählt nur, wenn der Server antwortet (Stand 0.1.38)', [[B, 'function vomGeraet() { gestellt = true; return', 'function vomGeraet() { gestellt = true; return fetch(window.SBKIM_MODEL_ROOT + "config.json").then(function () {}), ']], 'D', /D Angebotsplaner: Kopie von family-projekt/],
  ['Zweiter Tipp verwirft das laufende Laden (Stand 921c02f)', [[M3, '!onlyDevice && !confirmed && pipePromise', '!onlyDevice && pipePromise']], 'F', /„Anderen antworten“ lädt: zweiter Tipp/],
  ['Zwei Tipps auf einmal fragen zweimal', [[M3, '    if (asking) return asking;\n', '']], 'F', /F zwei Tipps auf einmal/],
  ['Apps: zweiter Tipp fragt noch einmal', [[B, 'return vomGeraet().catch(function () {\n        return fragen', 'fragenVorher.call(window, MODELL_FRAGE); return vomGeraet().catch(function () {\n        return fragen']], 'F', /F Angebotsplaner: zweiter Tipp/],
  ['Angebotsplaner fragt zweimal', [[B, "zugestimmt = true; return ja;", 'return ja;']], 'D', /fragt genau einmal/],
];
let tot = 0; for (const [n, teile] of FAELLE) for (const [d, a] of teile) if (readFileSync(join(WURZEL, d), 'utf8').split(a).length !== 2) { tot++; console.log('  ✗ toter Anker: ' + n); }
console.log(`${FAELLE.length} Fälle · ${tot} tote Anker`); if (process.env.NUR_ANKER || tot) process.exit(tot ? 1 : 0);
const lauf = (w, teil) => new Promise((ja) => { const p = spawn(process.execPath, [join(WURZEL, 'tests/smoke_abrufe.mjs')], { env: { ...process.env, BLP_WURZEL: w, TEIL: teil } }); let aus = ''; p.stdout.on('data', (x) => { aus += x; }); p.stderr.on('data', (x) => { aus += x; }); const uhr = setTimeout(() => p.kill(), 420000); p.on('close', (s) => { clearTimeout(uhr); ja({ s, aus }); }); });
const liste = FAELLE.filter((f) => !process.env.NUR || new RegExp(process.env.NUR).test(f[0])); let gut = 0, durch = 0;
await Promise.all(Array.from({ length: Number(process.env.GLEICHZEITIG) || 3 }, async () => { for (let f; (f = liste.shift());) {
  const [n, teile, teil, soll] = f, d = mkdtempSync(join(tmpdir(), 'gp-abr-'));   // was fehlt, liefert der Server der Probe aus dem Original
  for (const o of ['src', 'sbkim', 'apps', 'index.html', 'version.json']) cpSync(join(WURZEL, o), join(d, o), { recursive: true });
  for (const [datei, a, neu] of teile) { const p = join(d, datei); writeFileSync(p, readFileSync(p, 'utf8').replace(a, () => neu)); } const r = await lauf(d, teil); rmSync(d, { recursive: true, force: true });
  const rote = r.aus.split('\n').filter((z) => z.includes('✗ ROT')).map((z) => z.trim().slice(0, 260));
  if (r.s === 1 && rote.some((z) => soll.test(z))) { gut++; console.log('  ✓ gefangen: ' + n); } else { durch++; console.log('  ✗ durchgerutscht: ' + n + ` (Rückgabe ${r.s})\n      ` + (rote.join('\n      ') || r.aus.slice(-300))); }
} }));
console.log(`\n${gut} gefangen · ${durch} durchgerutscht`); process.exitCode = durch ? 1 : 0;
