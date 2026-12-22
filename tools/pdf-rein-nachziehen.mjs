#!/usr/bin/env node
// tools/pdf-rein-nachziehen.mjs — Baustein „PDFs ohne Reste“ byte-gleich aus Workflow PDF Pro (native/pro-pdf-rein.js, Beschreibung dort docs/PDF-REIN.md)
// nach assets/pro-pdf-rein.js. Nie von Hand ändern, Lücken an die Quelle melden.
//   node tools/pdf-rein-nachziehen.mjs --quelle ../workflow-pdf-pro --commit <Hash>     (nachziehen, Stand = Commit)
//   node tools/pdf-rein-nachziehen.mjs --pruefen                                        (Rückgabe 1 bei Abweichung)
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const WURZEL = resolve(dirname(fileURLToPath(import.meta.url)), '..'), DATEI = 'assets/pro-pdf-rein.js', PIN = 'assets/pro-pdf-rein-herkunft.json';
const sha = (b) => createHash('sha256').update(b).digest('hex'), arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : undefined; };
export function pruefen(wurzel = WURZEL) { const p = JSON.parse(readFileSync(join(wurzel, PIN), 'utf8')), s = sha(readFileSync(join(wurzel, DATEI))); return s === p.sha256 && /^[0-9a-f]{40}$/.test(p.commit) ? [] : [`${DATEI}: ${s.slice(0, 12)} ≠ Pin ${String(p.sha256).slice(0, 12)}`]; }
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--pruefen')) { const f = pruefen(); console.log(f.length ? f.join('\n') : 'pro-pdf-rein.js gleich dem Pin'); process.exit(f.length ? 1 : 0); }
  const q = arg('--quelle'), c = arg('--commit'); if (!q || !c) { console.error('Aufruf: --quelle <Klon> --commit <Hash> oder --pruefen'); process.exit(2); }
  const git = (...a) => execFileSync('git', ['-C', q, ...a], { maxBuffer: 1 << 26 }), commit = git('rev-parse', c).toString().trim(), b = git('show', commit + ':native/pro-pdf-rein.js');
  writeFileSync(join(WURZEL, DATEI), b);
  writeFileSync(join(WURZEL, PIN), JSON.stringify({ quelle: 'lausiklauskn-png/Workflow-PDF-Pro', pfad: 'native/pro-pdf-rein.js', commit, fassung: Number((/FASSUNG = (\d+)/.exec(b) || [])[1]), sha256: sha(b) }, null, 2) + '\n');
  console.log('nachgezogen:', commit, sha(b));
}
