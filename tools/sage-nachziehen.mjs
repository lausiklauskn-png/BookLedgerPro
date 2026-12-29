#!/usr/bin/env node
// tools/sage-nachziehen.mjs — die gemeinsamen SBKIM-Module byte-gleich aus Sage-Protokol holen, an alle drei Stellen (Hauptfenster, Angebotsplaner,
// Bedarfsanalyse), mit Pin in sbkim/HERKUNFT.json (28.12.2026). Nie von Hand ändern; Fehler gehören in Sage-Protokol src/modules/.
//   node tools/sage-nachziehen.mjs --quelle ../Sage-Protokol --commit <Hash>
//   node tools/sage-nachziehen.mjs --pruefen          (CI: jede Kopie gleich dem Pin)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const WURZEL = resolve(dirname(fileURLToPath(import.meta.url)), '..'), PIN = join(WURZEL, 'sbkim/HERKUNFT.json');
// Modul → [Vorlage in diesem Repo, …Kopien in den eingebetteten Apps]. 16b lädt nur die Apps; die Vorlage liegt darum außerhalb des App-Pakets.
const in2 = (n) => [`apps/calculate/modules/${n}`, `apps/needs/modules/${n}`], vendor = (n) => [`apps/calculate/vendor/sbkim/${n}`, `apps/needs/modules/${n}`];
export const MODULE = {
  '01_storage.js': ['sbkim/01_storage.js', ...in2('01_storage.js')],
  '02_spore.js': ['sbkim/02_spore.js', ...in2('02_spore.js')],
  '03_embedding.js': ['sbkim/03_embedding.js', ...vendor('03_embedding.js')],
  '04_match.js': ['sbkim/04_match.js', ...vendor('04_match.js')],
  '05_anastomose.js': ['sbkim/05_anastomose.js', ...in2('05_anastomose.js')],
  '05b_nostr_relay.js': ['sbkim/05b_nostr_relay.js', ...in2('05b_nostr_relay.js')],
  '16b_andock_wizard.js': ['tools/sage/16b_andock_wizard.js', ...in2('16b_andock_wizard.js')],
  '23_rendezvous.js': ['sbkim/23_rendezvous.js', ...in2('23_rendezvous.js')],
  '23_rendezvous_ui.js': ['sbkim/23_rendezvous_ui.js', ...in2('23_rendezvous_ui.js')],
};
/** Vorlage für eine App-Datei (`modules/01_storage.js` …) oder null; tools/apps-nachziehen.mjs setzt sie beim Kopieren ein. */
export function vorlage(app, rel) {
  for (const orte of Object.values(MODULE)) if (orte.slice(1).includes(`apps/${app}/${rel}`)) return orte[0];
  return null;
}
export const ABWEICHUNG = 'Modul wie in sbkim/ (byte-gleich aus Sage, Pin sbkim/HERKUNFT.json)';
const sha = (b) => createHash('sha256').update(b).digest('hex');

export function pruefen(wurzel = WURZEL) {
  const pin = JSON.parse(readFileSync(join(wurzel, 'sbkim/HERKUNFT.json'), 'utf8')), falsch = [];
  for (const [n, orte] of Object.entries(MODULE)) for (const o of orte) {
    const p = join(wurzel, o);
    if (!pin.dateien[n] || !existsSync(p) || sha(readFileSync(p)) !== pin.dateien[n]) falsch.push(o);
  }
  return falsch;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (n) => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] : null; };
  if (process.argv.includes('--pruefen')) {
    const falsch = pruefen();
    console.log(falsch.length ? 'Nicht gleich dem Pin: ' + falsch.join(', ') : `Sage-Module gleich dem Pin (${Object.keys(MODULE).length} Module, drei Stellen).`);
    process.exit(falsch.length ? 1 : 0);
  }
  const quelle = arg('--quelle'), commit = arg('--commit');
  if (!quelle || !commit) { console.error('Aufruf: --quelle <Klon von Sage-Protokol> --commit <Hash>  |  --pruefen'); process.exit(2); }
  const git = (...a) => execFileSync('git', ['-C', resolve(quelle), ...a], { maxBuffer: 1 << 26 });
  const voll = git('rev-parse', commit + '^{commit}').toString().trim();
  const pin = { hinweis: 'Byte-gleich aus Sage-Protokol src/modules/. Nur über tools/sage-nachziehen.mjs, nie von Hand.', repo: 'lausiklauskn-png/Sage-Protokol', commit: voll, dateien: {} };
  const hPfad = join(WURZEL, 'apps/HERKUNFT.json'), h = JSON.parse(readFileSync(hPfad, 'utf8'));
  for (const [n, orte] of Object.entries(MODULE)) {
    const roh = git('show', `${voll}:src/modules/${n}`); pin.dateien[n] = sha(roh);
    for (const o of orte) {
      writeFileSync(join(WURZEL, o), roh);
      const m = /^apps\/([a-z]+)\/(.+)$/.exec(o); if (!m) continue;
      const e = h.apps[m[1]], original = (e.abweichungen[m[2]] && e.abweichungen[m[2]].quelle) || e.dateien[m[2]];
      e.dateien[m[2]] = pin.dateien[n];
      if (original === pin.dateien[n]) delete e.abweichungen[m[2]]; else e.abweichungen[m[2]] = { quelle: original, aenderungen: [ABWEICHUNG] };
    }
  }
  writeFileSync(PIN, JSON.stringify(pin, null, 2) + '\n'); writeFileSync(hPfad, JSON.stringify(h, null, 2) + '\n');
  console.log(`${Object.keys(MODULE).length} Module aus Sage-Protokol ${voll.slice(0, 7)} an drei Stellen gelegt.`);
}
