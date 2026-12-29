#!/usr/bin/env node
// tools/maskenliste-nachziehen.mjs — die Listen-Erkennung der Maske (lib/maske.ts, listeMitTrenner: „Name – Klasse / … – 3a“) aus der Familienakte, der einen
// Quelle der Maske, nach src/vendor/maskenliste/ holen (28.12.2026). Übersetzt wird nur durch Entfernen der Typen und „.ts“ → „.mjs“ in den Importen.
// Benutzt wird nur diese eine Funktion (src/ai/anker.js); den ganzen Kern bekommt BookLedgerPro weiter über src/vendor/maskenkern/. Nie von Hand ändern.
//   node tools/maskenliste-nachziehen.mjs --quelle ../meine-familienakte --commit <Hash>  |  --pruefen
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto'; import { join, dirname, resolve } from 'node:path'; import { fileURLToPath } from 'node:url'; import { execFileSync } from 'node:child_process'; import * as nodeModule from 'node:module';

const WURZEL = resolve(dirname(fileURLToPath(import.meta.url)), '..'), REL = 'src/vendor/maskenliste', ZIEL = join(WURZEL, REL);
export const DATEIEN = ['maske', 'ki-auftrag', 'namensmuster'];
const sha = (b) => createHash('sha256').update(b).digest('hex');
/** @returns {string[]} Abweichungen vom Pin */
export function pruefen(ordner = ZIEL) {
  const pin = JSON.parse(readFileSync(join(ordner, 'HERKUNFT.json'), 'utf8'));
  return DATEIEN.map((n) => n + '.mjs').filter((n) => !existsSync(join(ordner, n)) || sha(readFileSync(join(ordner, n))) !== pin.dateien[n]?.ergebnisSha256);
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : undefined; };
  if (!process.argv.includes('--pruefen')) {
    if (typeof nodeModule.stripTypeScriptTypes !== 'function') throw new Error('Zum Übersetzen Node ≥ 22.13 nötig.');
    const git = (...a) => execFileSync('git', ['-C', resolve(arg('--quelle') || '../meine-familienakte'), ...a], { maxBuffer: 1 << 26 });
    const commit = git('rev-parse', arg('--commit') + '^{commit}').toString().trim(), dateien = {}; mkdirSync(ZIEL, { recursive: true });
    for (const n of DATEIEN) {
      const ts = git('show', `${commit}:lib/${n}.ts`), js = nodeModule.stripTypeScriptTypes(ts.toString('utf8'), { mode: 'strip' }).replace(/(from\s+"\.\/[^"]+)\.ts"/g, '$1.mjs"');
      writeFileSync(join(ZIEL, n + '.mjs'), js); dateien[n + '.mjs'] = { pfad: `lib/${n}.ts`, quelleSha256: sha(ts), ergebnisSha256: sha(Buffer.from(js, 'utf8')) };
    }
    writeFileSync(join(ZIEL, 'HERKUNFT.json'), JSON.stringify({ regel: 'Nie von Hand ändern. Fehler an die Quelle melden (Familienakte lib/maske.ts).', quelle: 'lausiklauskn-png/Meine-Familienakte', werkzeug: 'tools/maskenliste-nachziehen.mjs', benutzt: 'listeMitTrenner', commit, dateien }, null, 1) + '\n');
  }
  const f = pruefen(); console.log(f.length ? 'Maskenliste weicht ab: ' + f.join(', ') : 'Maskenliste passt zum Pin'); process.exit(f.length ? 1 : 0);
}
