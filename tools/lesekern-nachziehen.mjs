#!/usr/bin/env node
// tools/lesekern-nachziehen.mjs — gemeinsamer Lesekern „Seiten putzen“ + PaddleOCR („Genau“) aus Workflow PDF Pro
// (native/lesekern/, Pin dort: HERKUNFT.json, Werkzeug tools/native/lesekern-pins.mjs) als GANZEN Ordner byte-gleich nach
// assets/lesekern/ holen. Nie in der Kopie ändern – nur in Workflow PDF Pro, dann hier nachziehen.
//   node tools/lesekern-nachziehen.mjs --quelle ../workflow-pdf-pro [--commit <Hash>]   (nachziehen, Stand = Commit, nicht Arbeitsbaum)
//   node tools/lesekern-nachziehen.mjs --pruefen                                         (nur prüfen; Rückgabe 1 bei Abweichung)
// Unser Pin: assets/lesekern-herkunft.json (Quelle, Commit, SHA-256 je Datei). Der Ordner selbst bleibt byte-gleich mit der Quelle,
// darum liegt der Pin daneben. --pruefen vergleicht jede Datei mit unserem Pin UND mit den Prüfsummen in der HERKUNFT.json der Quelle.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, rmSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

export const WURZEL = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const ZIEL_REL = 'assets/lesekern';
export const PIN_REL = 'assets/lesekern-herkunft.json';
const sha = (b) => createHash('sha256').update(b).digest('hex');
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : undefined; };

/** Kennung des Inhalts (Pfad und Prüfsumme jeder Datei). Nach ihr heißt der Vorrat in sw.js: gleiche Dateien aus einem neuen Commit laden nicht noch einmal 27 MB (23.12.2026). */
export const inhaltKennung = (dateien) => sha(Object.keys(dateien).sort().map((r) => `${r} ${dateien[r].sha256}\n`).join('')).slice(0, 12);

/** Alle Dateien eines Ordners (relativ, sortiert). */
export function dateienIn(ordner) {
  const out = [];
  (function gehe(rel) {
    for (const n of readdirSync(join(ordner, rel)).sort()) {
      const r = rel ? rel + '/' + n : n;
      if (statSync(join(ordner, r)).isDirectory()) gehe(r); else out.push(r);
    }
  })('');
  return out;
}

/** Prüft den Ordner gegen unseren Pin und die HERKUNFT.json der Quelle. Rein bis auf das Lesen; gibt die Fehler zurück. */
export function pruefen(wurzel = WURZEL) {
  const ziel = join(wurzel, ZIEL_REL), fehler = [];
  if (!existsSync(join(wurzel, PIN_REL))) return ['Pin fehlt: ' + PIN_REL];
  const pin = JSON.parse(readFileSync(join(wurzel, PIN_REL), 'utf8'));
  const da = existsSync(ziel) ? dateienIn(ziel) : [];
  for (const r of da) {
    const s = sha(readFileSync(join(ziel, r)));
    if (!pin.dateien[r]) fehler.push(`${r}: nicht gepinnt`);
    else if (pin.dateien[r].sha256 !== s) fehler.push(`${r}: geändert (${s.slice(0, 12)} ≠ Pin ${pin.dateien[r].sha256.slice(0, 12)})`);
  }
  for (const r of Object.keys(pin.dateien)) if (!da.includes(r)) fehler.push(`${r}: fehlt`);
  if (pin.inhalt !== inhaltKennung(pin.dateien)) fehler.push('inhalt: passt nicht zu den Prüfsummen');
  // zweite Sicherung: die Prüfsummen der Quelle selbst (HERKUNFT.json → dateien, seite-putzen.js → sha256)
  if (da.includes('HERKUNFT.json')) {
    const h = JSON.parse(readFileSync(join(ziel, 'HERKUNFT.json'), 'utf8'));
    for (const [r, d] of Object.entries(h.dateien || {})) {
      if (!da.includes(r)) continue;
      if (sha(readFileSync(join(ziel, r))) !== d.sha256) fehler.push(`${r}: passt nicht zur HERKUNFT.json der Quelle`);
    }
    if (da.includes(h.datei) && sha(readFileSync(join(ziel, h.datei))) !== h.sha256) fehler.push(`${h.datei}: passt nicht zum sha256 der Quelle`);
    if (pin.herkunftSha256 !== sha(readFileSync(join(ziel, 'HERKUNFT.json')))) fehler.push('HERKUNFT.json: passt nicht zu herkunftSha256');
  }
  return fehler;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--pruefen')) {
    const f = pruefen();
    if (f.length) { console.error('Lesekern weicht vom Pin ab:\n  ' + f.join('\n  ')); process.exit(1); }
    const pin = JSON.parse(readFileSync(join(WURZEL, PIN_REL), 'utf8'));
    console.log(`Lesekern passt zum Pin (${pin.quelle} @ ${pin.commit.slice(0, 7)}, ${Object.keys(pin.dateien).length} Dateien)`);
    process.exit(0);
  }
  const quelle = resolve(arg('--quelle') || '../workflow-pdf-pro');
  const commit = execFileSync('git', ['-C', quelle, 'rev-parse', arg('--commit') || 'HEAD'], { encoding: 'utf8' }).trim();
  const ziel = join(WURZEL, ZIEL_REL);
  rmSync(ziel, { recursive: true, force: true });
  const liste = execFileSync('git', ['-C', quelle, 'ls-tree', '-r', '--name-only', commit, 'native/lesekern/'], { encoding: 'utf8' }).split('\n').filter(Boolean);
  const dateien = {};
  for (const p of liste) {
    const b = execFileSync('git', ['-C', quelle, 'show', `${commit}:${p}`], { maxBuffer: 64 * 1024 * 1024 });
    const r = p.slice('native/lesekern/'.length);
    mkdirSync(dirname(join(ziel, r)), { recursive: true });
    writeFileSync(join(ziel, r), b);
    dateien[r] = { sha256: sha(b), bytes: b.length };
  }
  const pin = {
    _: 'Pin des gemeinsamen Lesekerns in BookLedgerPro. Ordner assets/lesekern/ = native/lesekern/ aus Workflow PDF Pro, byte-gleich, nie von Hand ändern. Nachziehen: node tools/lesekern-nachziehen.mjs --quelle ../workflow-pdf-pro --commit <Hash>; prüfen: --pruefen (CI, tests/run.mjs).',
    quelle: 'lausiklauskn-png/Workflow-PDF-Pro', pfad: 'native/lesekern/', commit,
    inhalt: inhaltKennung(dateien),
    herkunftSha256: dateien['HERKUNFT.json'].sha256,
    bytesGesamt: Object.values(dateien).reduce((s, d) => s + d.bytes, 0),
    dateien,
  };
  writeFileSync(join(WURZEL, PIN_REL), JSON.stringify(pin, null, 2) + '\n');
  const f = pruefen();
  if (f.length) { console.error(f.join('\n')); process.exit(1); }
  console.log(`Lesekern nachgezogen: ${commit.slice(0, 7)}, ${Object.keys(dateien).length} Dateien, ${(pin.bytesGesamt / 1e6).toFixed(1)} MB, Vorrat in sw.js: …lesekern-${pin.inhalt}`);
}
