#!/usr/bin/env node
// tools/ci/pruefsummen-vergleichen.mjs — Prüfsummenliste der Android-Bau-Pakete gegenprüfen (22.12.2026, Lauf „pruefsummen“ in android.yml).
// Aufruf: node tools/ci/pruefsummen-vergleichen.mjs <ohne-spiegel.xml> <mit-spiegel.xml>
// Die erste Liste entstand ohne den Spiegel. Gradle lässt darin manche Eltern- und BOM-Dateien aus, wenn sie schon im Vorrat liegen; der Bau mit
// leerem Vorrat ergänzt sie. Regeln: 1. was schon in der ersten Liste steht, muss in der zweiten GENAU gleich stehen, mit einer einzigen Prüfsumme.
// 2. Jede ergänzte Datei wird beim Original (Maven Central, sonst Google) geladen und muss dieselbe Prüfsumme haben. Sonst Rückgabe 1.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

export const QUELLEN = ['https://repo.maven.apache.org/maven2/', 'https://dl.google.com/dl/android/maven2/'];
/** Liste → Map „gruppe:name:version/datei“ → Menge aller zugelassenen SHA-256 (auch <also-trust>). */
export function lesen(xml) {
  const aus = new Map();
  for (const k of xml.matchAll(/<component group="([^"]+)" name="([^"]+)" version="([^"]+)">([\s\S]*?)<\/component>/g))
    for (const a of k[4].matchAll(/<artifact name="([^"]+)">([\s\S]*?)<\/artifact>/g))
      aus.set(`${k[1]}:${k[2]}:${k[3]}/${a[1]}`, new Set([...a[2].matchAll(/<(?:sha256|also-trust) value="([0-9a-f]{64})"/g)].map((m) => m[1])));
  return aus;
}
export function vergleichen(ohne, mit) {
  const fehler = [], neu = [];
  for (const [k, s] of mit) { if (s.size !== 1) fehler.push(`${k}: ${s.size} Prüfsummen statt einer`); if (!ohne.has(k)) neu.push(k); }
  for (const [k, s] of ohne) { const t = mit.get(k); if (!t || [...s].join() !== [...t].join()) fehler.push(`${k}: weicht ab`); }
  return { fehler, neu };
}
export const pfad = (k) => { const [gav, datei] = k.split('/'), [g, n, v] = gav.split(':'); return `${g.replaceAll('.', '/')}/${n}/${v}/${datei}`; };
const warten = (s) => new Promise((r) => setTimeout(r, s * 1000));
export async function original(k, { holen = fetch, pause = Number(process.env.WIEDERHOLUNG_PAUSE || 90) } = {}) {
  for (const q of QUELLEN) for (let v = 1; ; v++) {
    const r = await holen(q + pfad(k));
    if (r.ok) return createHash('sha256').update(Buffer.from(await r.arrayBuffer())).digest('hex');
    if (r.status === 404) break;
    if (v === 3) throw new Error(`${k}: ${q} antwortet mit ${r.status}`);
    await warten(pause * v);
  }
  throw new Error(`${k}: bei keiner Original-Quelle gefunden`);
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const [a, b] = process.argv.slice(2, 4).map((p) => lesen(readFileSync(p, 'utf8')));
  if (a.size < 100) { console.error(`Die erste Liste hat nur ${a.size} Dateien.`); process.exit(1); }
  const { fehler, neu } = vergleichen(a, b);
  for (const k of neu) try { const s = await original(k); if (!b.get(k).has(s)) fehler.push(`${k}: Original hat ${s}`); else console.log(`ergänzt, Original gleich: ${k}`); } catch (e) { fehler.push(e.message); }
  for (const f of fehler) console.error('::error::' + f);
  console.log(`${a.size} Dateien ohne Spiegel, ${neu.length} ergänzt, ${fehler.length} Abweichungen`);
  process.exit(fehler.length ? 1 : 0);
}
