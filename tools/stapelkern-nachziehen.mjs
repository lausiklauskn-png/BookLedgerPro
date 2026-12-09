#!/usr/bin/env node
// tools/stapelkern-nachziehen.mjs — Stapel-Kern der Familienakte (lib/stapel-kern/erkennung.ts und lesbar.ts, beide ohne Importe)
// als JavaScript nach src/vendor/stapelkern/ holen. Übersetzt wird NUR durch Entfernen der Typen (Node: module.stripTypeScriptTypes,
// Art „strip“ = Typen durch Leerraum ersetzt, sonst kein Zeichen geändert). Nie von Hand ändern; Quelle ist die Familienakte.
//   node tools/stapelkern-nachziehen.mjs --quelle ../meine-familienakte --commit <Hash>    (nachziehen, Stand = Commit)
//   node tools/stapelkern-nachziehen.mjs --pruefen                                         (prüft Ergebnis-SHA; Rückgabe 1 bei Abweichung)
// Pin: src/vendor/stapelkern/stapel-herkunft.json – je Datei Quell-SHA-256 (der .ts im Commit) und Ergebnis-SHA-256 (der .js hier).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import * as nodeModule from 'node:module';

export const WURZEL = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const ZIEL_REL = 'src/vendor/stapelkern';
export const DATEIEN = ['erkennung', 'lesbar'];
const sha = (b) => createHash('sha256').update(b).digest('hex');
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : undefined; };
const KOPF = (name, commit) => `// ERZEUGT – nicht von Hand ändern. Quelle: lausiklauskn-png/Meine-Familienakte lib/stapel-kern/${name}.ts @ ${commit}\n`
  + `// übersetzt mit tools/stapelkern-nachziehen.mjs (nur Typen entfernt). Pin: stapel-herkunft.json.\n`;

/** Übersetzung: Kopfzeilen + die .ts ohne Typen. Rein (für die Probe). */
export function uebersetzen(ts, name, commit) {
  // erst Node 22.13+ kennt stripTypeScriptTypes; --pruefen braucht es nicht (CI läuft auch mit Node 20)
  if (typeof nodeModule.stripTypeScriptTypes !== 'function') throw new Error('Zum Übersetzen Node ≥ 22.13 nötig (module.stripTypeScriptTypes).');
  return KOPF(name, commit) + nodeModule.stripTypeScriptTypes(ts, { mode: 'strip' });
}

export function pruefen(wurzel = WURZEL) {
  const ziel = join(wurzel, ZIEL_REL), f = [];
  if (!existsSync(join(ziel, 'stapel-herkunft.json'))) return ['Pin fehlt'];
  const pin = JSON.parse(readFileSync(join(ziel, 'stapel-herkunft.json'), 'utf8'));
  for (const d of DATEIEN) {
    const p = join(ziel, d + '.js');
    if (!existsSync(p)) { f.push(d + '.js fehlt'); continue; }
    if (sha(readFileSync(p)) !== pin.dateien[d + '.js']?.ergebnisSha256) f.push(d + '.js: Ergebnis-SHA weicht vom Pin ab');
  }
  return f;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--pruefen')) {
    const f = pruefen();
    if (f.length) { console.error('Stapel-Kern weicht vom Pin ab:\n  ' + f.join('\n  ')); process.exit(1); }
    const pin = JSON.parse(readFileSync(join(WURZEL, ZIEL_REL, 'stapel-herkunft.json'), 'utf8'));
    console.log(`Stapel-Kern passt zum Pin (${pin.commit.slice(0, 7)}${pin.zweig ? ', Zweig ' + pin.zweig : ''})`);
    process.exit(0);
  }
  const quelle = resolve(arg('--quelle') || '../meine-familienakte');
  const commit = execFileSync('git', ['-C', quelle, 'rev-parse', arg('--commit') || 'HEAD'], { encoding: 'utf8' }).trim();
  const ziel = join(WURZEL, ZIEL_REL); mkdirSync(ziel, { recursive: true });
  const dateien = {};
  for (const d of DATEIEN) {
    const ts = execFileSync('git', ['-C', quelle, 'show', `${commit}:lib/stapel-kern/${d}.ts`], { encoding: 'utf8' });
    const js = uebersetzen(ts, d, commit);
    writeFileSync(join(ziel, d + '.js'), js);
    dateien[d + '.js'] = { quelle: `lib/stapel-kern/${d}.ts`, quellSha256: sha(Buffer.from(ts, 'utf8')), ergebnisSha256: sha(Buffer.from(js, 'utf8')) };
  }
  const pin = {
    _: 'Stapel-Kern der Familienakte, nur Typen entfernt (node:module stripTypeScriptTypes, mode strip). Nie von Hand ändern; nachziehen mit tools/stapelkern-nachziehen.mjs.',
    quelle: 'lausiklauskn-png/Meine-Familienakte', commit, zweig: arg('--zweig') || null, werkzeug: `node ${process.version} stripTypeScriptTypes(strip)`, dateien,
  };
  writeFileSync(join(ziel, 'stapel-herkunft.json'), JSON.stringify(pin, null, 2) + '\n');
  console.log(`Stapel-Kern nachgezogen: ${commit.slice(0, 7)} – ` + Object.entries(dateien).map(([k, v]) => `${k} ${v.ergebnisSha256.slice(0, 12)}`).join(', '));
}
