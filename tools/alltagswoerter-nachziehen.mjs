#!/usr/bin/env node
// tools/alltagswoerter-nachziehen.mjs — Alltagswörter der Suche („Krankschreibung“ = „Arbeitsunfähigkeitsbescheinigung“) aus der Familienakte holen.
// Eine Quelle für alle Pro-Apps: lib/alltagswoerter.ts dort. Hier liegt sie byte-gleich (alltagswoerter.ts) und daneben ohne Typen (alltagswoerter.js,
// node:module stripTypeScriptTypes). Nie von Hand ändern, keine eigene Liste.
//   node tools/alltagswoerter-nachziehen.mjs --quelle ../Meine-Familienakte [--commit <sha>]      (nachziehen; Vorgabe HEAD)
//   node tools/alltagswoerter-nachziehen.mjs --pruefen                                             (nur Pins prüfen; Ausgabe 1 bei Abweichung)
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const WURZEL = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ZIEL = join(WURZEL, 'src/vendor/alltagswoerter');
const PFAD = 'lib/alltagswoerter.ts', DATEIEN = ['alltagswoerter.ts', 'alltagswoerter.js'];
const sha = (b) => createHash('sha256').update(b).digest('hex');
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : undefined; };

if (process.argv.includes('--pruefen')) {
  const pin = JSON.parse(readFileSync(join(ZIEL, 'HERKUNFT.json'), 'utf8'));
  const falsch = DATEIEN.filter((f) => !existsSync(join(ZIEL, f)) || sha(readFileSync(join(ZIEL, f))) !== pin.dateien[f]);
  console.log(falsch.length ? 'Alltagswörter weichen vom Pin ab: ' + falsch.join(', ') : `Alltagswörter passen zum Pin (${pin.commit.slice(0, 7)})`);
  process.exit(falsch.length ? 1 : 0);
}
const { stripTypeScriptTypes } = await import('node:module');   // erst hier: das Prüfen läuft auch mit Node 20, das Nachziehen braucht Node 22
const quelle = resolve(arg('--quelle') || '../Meine-Familienakte');
const git = (...a) => execFileSync('git', ['-C', quelle, ...a]);
const commit = git('rev-parse', (arg('--commit') || 'HEAD') + '^{commit}').toString().trim();
const ts = git('show', `${commit}:${PFAD}`);
if (/^\s*import\s/m.test(ts.toString())) { console.error('Die Quelle hat Importe bekommen – erst ansehen.'); process.exit(1); }
const js = Buffer.from(stripTypeScriptTypes(ts.toString('utf8')).replace(/[ \t]+$/gm, ''));
mkdirSync(ZIEL, { recursive: true });
writeFileSync(join(ZIEL, DATEIEN[0]), ts); writeFileSync(join(ZIEL, DATEIEN[1]), js);
writeFileSync(join(ZIEL, 'HERKUNFT.json'), JSON.stringify({ quelle: 'Meine-Familienakte ' + PFAD, werkzeug: 'tools/alltagswoerter-nachziehen.mjs', commit,
  dateien: { [DATEIEN[0]]: sha(ts), [DATEIEN[1]]: sha(js) } }, null, 1) + '\n');
console.log(`Alltagswörter nachgezogen @ ${commit.slice(0, 7)}`);
