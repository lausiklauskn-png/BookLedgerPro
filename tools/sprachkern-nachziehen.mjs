#!/usr/bin/env node
// tools/sprachkern-nachziehen.mjs — Sprach-Kern (Whisper auf dem Gerät, gemeinsame Ablage der KI-Modelle) aus Mein Rezeptbuch
// (kern/oberflaeche/) byte-gleich mit Pin nach src/vendor/sprachkern/ holen. Nie von Hand ändern; eine Quelle für alle Pro-Apps.
//   node tools/sprachkern-nachziehen.mjs --quelle ../Mein-Rezeptbuch [--stand <commit>]   (nachziehen)
//   node tools/sprachkern-nachziehen.mjs --pruefen                                         (nur Pins prüfen; Ausgabe 1 bei Abweichung)
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const WURZEL = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ZIEL = join(WURZEL, 'src/vendor/sprachkern');
const DATEIEN = ['sprache.mjs', 'spracherkennung.mjs', 'modellablage.mjs'];
const sha = (b) => createHash('sha256').update(b).digest('hex');
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : undefined; };

if (process.argv.includes('--pruefen')) {
  const pin = JSON.parse(readFileSync(join(ZIEL, 'HERKUNFT.json'), 'utf8'));
  const falsch = DATEIEN.filter((f) => !existsSync(join(ZIEL, f)) || sha(readFileSync(join(ZIEL, f))) !== pin.dateien[f]);
  console.log(falsch.length ? 'Sprach-Kern weicht vom Pin ab: ' + falsch.join(', ') : `Sprach-Kern passt zum Pin (${pin.commit.slice(0, 7)})`);
  process.exit(falsch.length ? 1 : 0);
}
const quelle = resolve(arg('--quelle') || '../Mein-Rezeptbuch');
const stand = arg('--stand') || 'origin/main';
const commit = execFileSync('git', ['-C', quelle, 'rev-parse', stand], { encoding: 'utf8' }).trim();
mkdirSync(ZIEL, { recursive: true });
const dateien = {};
for (const f of DATEIEN) {
  const b = execFileSync('git', ['-C', quelle, 'show', `${commit}:kern/oberflaeche/${f}`]);
  writeFileSync(join(ZIEL, f), b); dateien[f] = sha(b);
}
writeFileSync(join(ZIEL, 'HERKUNFT.json'), JSON.stringify({ quelle: 'lausiklauskn-png/Mein-Rezeptbuch kern/oberflaeche/', werkzeug: 'tools/sprachkern-nachziehen.mjs', commit, dateien }, null, 1) + '\n');
console.log(`Sprach-Kern nachgezogen @ ${commit.slice(0, 7)}: ${DATEIEN.join(', ')}`);
