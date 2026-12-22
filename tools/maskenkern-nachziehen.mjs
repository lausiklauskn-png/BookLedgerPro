#!/usr/bin/env node
// tools/maskenkern-nachziehen.mjs — Maskenkern (Text vor einer KI verdecken) aus Workflow PDF Pro byte-gleich mit Pin nach
// src/vendor/maskenkern/ holen: die Vorbereitung (native/pro-copilot-vorbereiten.mjs) und die Maske mit dem, was sie einbindet
// (native/ki-kern/, dort gepinnt aus der Familienakte). Nie von Hand ändern; Lücken an die Quelle melden. Das gemeinsame
// SBKIM-Modul 25 liegt schon unter sbkim/ (Sage-Kanon) – hier wird nur geprüft, dass es dieselbe Fassung ist wie in der Quelle.
//   node tools/maskenkern-nachziehen.mjs --quelle ../workflow-pdf-pro --commit <hash>   (nachziehen)
//   node tools/maskenkern-nachziehen.mjs --pruefen                                      (nur Pins; Ausgabe 1 bei Abweichung)
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const WURZEL = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ZIEL = join(WURZEL, 'src/vendor/maskenkern');
const MODUL25 = 'sbkim/25_pseudonym.js';
// [Ziel unter src/vendor/maskenkern/, Pfad in Workflow PDF Pro]
export const DATEIEN = [
  ['pro-copilot-vorbereiten.mjs', 'native/pro-copilot-vorbereiten.mjs'],
  ['ki-kern/maske.mjs', 'native/ki-kern/maske.mjs'],
  ['ki-kern/ki-auftrag.mjs', 'native/ki-kern/ki-auftrag.mjs'],
  ['ki-kern/namensmuster.mjs', 'native/ki-kern/namensmuster.mjs'],
];
const sha = (b) => createHash('sha256').update(b).digest('hex');
const alle = (d, vor = '') => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? alle(join(d, n), vor + n + '/') : [vor + n]));

/** @returns {string[]} Abweichungen vom Pin (leer = byte-gleich) */
export function pruefen(ordner = ZIEL) {
  const pin = JSON.parse(readFileSync(join(ordner, 'HERKUNFT.json'), 'utf8'));
  const aus = [];
  for (const [ziel, pfad] of DATEIEN) {
    const p = pin.dateien[ziel];
    if (!p || p.pfad !== pfad) aus.push('nicht gepinnt: ' + ziel);
    else if (!existsSync(join(ordner, ziel)) || sha(readFileSync(join(ordner, ziel))) !== p.sha256) aus.push('weicht ab: ' + ziel);
  }
  for (const f of alle(ordner)) if (f !== 'HERKUNFT.json' && !pin.dateien[f]) aus.push('ohne Pin: ' + f);
  if (sha(readFileSync(join(WURZEL, MODUL25))) !== pin.modul25Sha256) aus.push('weicht ab: ' + MODUL25);
  return aus;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : undefined; };
  if (!process.argv.includes('--pruefen')) {
    const quelle = resolve(arg('--quelle') || '../workflow-pdf-pro');
    const git = (...a) => execFileSync('git', ['-C', quelle, ...a]);
    const commit = git('rev-parse', arg('--commit') || 'origin/main').toString().trim();
    const dateien = {};
    for (const [ziel, pfad] of DATEIEN) {
      const b = git('show', `${commit}:${pfad}`);
      mkdirSync(dirname(join(ZIEL, ziel)), { recursive: true });
      writeFileSync(join(ZIEL, ziel), b); dateien[ziel] = { pfad, sha256: sha(b) };
    }
    writeFileSync(join(ZIEL, 'HERKUNFT.json'), JSON.stringify({ quelle: 'lausiklauskn-png/Workflow-PDF-Pro', werkzeug: 'tools/maskenkern-nachziehen.mjs',
      regel: 'Nie von Hand ändern. Lücken an die Quelle melden; eigene Regeln stehen in src/ai/maske.js.', commit, modul25Sha256: sha(git('show', `${commit}:native/ki-kern/25_pseudonym.js`)), dateien }, null, 1) + '\n');
    console.log(`Maskenkern nachgezogen @ ${commit.slice(0, 7)}`);
  }
  const falsch = pruefen();
  console.log(falsch.length ? 'Maskenkern: ' + falsch.join(' | ') : 'Maskenkern passt zum Pin');
  process.exit(falsch.length ? 1 : 0);
}
