// tests/gegenprobe_lesekern.mjs — Gegenprobe zur Herkunftsprobe des Lesekerns (tools/lesekern-nachziehen.mjs --pruefen) und des
// Stapel-Kerns (tools/stapelkern-nachziehen.mjs --pruefen): in einer Wegwerf-Kopie wird je Fall etwas verändert – die Probe MUSS rot werden.
// Läuft in der CI (ci.yml). Rückgabe 0 = jede Veränderung gefangen und das Original grün, 1 sonst.
import { mkdtempSync, cpSync, readFileSync, writeFileSync, rmSync, mkdirSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pruefen } from '../tools/lesekern-nachziehen.mjs';
import { pruefen as stapelPruefen } from '../tools/stapelkern-nachziehen.mjs';

const WURZEL = join(dirname(fileURLToPath(import.meta.url)), '..');
let rot = 0;
const fall = (name, gefangen) => { console.log((gefangen ? '  ✓ gefangen: ' : '  ✗ NICHT gefangen: ') + name); if (!gefangen) rot++; };
function kopie() {
  const t = mkdtempSync(join(tmpdir(), 'blp-lesekern-gp-'));
  mkdirSync(join(t, 'assets'), { recursive: true }); mkdirSync(join(t, 'src/vendor'), { recursive: true });
  cpSync(join(WURZEL, 'assets/lesekern'), join(t, 'assets/lesekern'), { recursive: true });
  cpSync(join(WURZEL, 'assets/lesekern-herkunft.json'), join(t, 'assets/lesekern-herkunft.json'));
  cpSync(join(WURZEL, 'src/vendor/stapelkern'), join(t, 'src/vendor/stapelkern'), { recursive: true });
  return t;
}
const byteKippen = (p, an = 200) => { const b = readFileSync(p); b[an] ^= 1; writeFileSync(p, b); };

const o = kopie();
const ohne = pruefen(o).length === 0 && stapelPruefen(o).length === 0;
console.log((ohne ? '  ✓' : '  ✗') + ' unveränderte Kopie ist grün'); if (!ohne) rot++;
rmSync(o, { recursive: true, force: true });
const faelle = [
  ['ein Byte in seite-putzen.js', (t) => byteKippen(join(t, 'assets/lesekern/seite-putzen.js')), pruefen],
  ['ein Byte in paddle-leser.js', (t) => byteKippen(join(t, 'assets/lesekern/paddle-leser.js')), pruefen],
  ['ein Byte im Zeilen-Modell (.onnx)', (t) => byteKippen(join(t, 'assets/lesekern/modelle/paddle-det-v4-mobil.onnx'), 4000), pruefen],
  ['ein Byte in onnxruntime (.wasm)', (t) => byteKippen(join(t, 'assets/lesekern/onnxruntime/ort-wasm-simd-threaded.wasm'), 9000), pruefen],
  ['Datei fehlt (Zeichenliste)', (t) => unlinkSync(join(t, 'assets/lesekern/modelle/paddle-latin-dict.txt')), pruefen],
  ['fremde Datei dazu', (t) => writeFileSync(join(t, 'assets/lesekern/extra.js'), 'x'), pruefen],
  ['HERKUNFT.json der Quelle verändert', (t) => byteKippen(join(t, 'assets/lesekern/HERKUNFT.json'), 30), pruefen],
  ['ein Byte im übersetzten Stapel-Kern (erkennung.js)', (t) => byteKippen(join(t, 'src/vendor/stapelkern/erkennung.js'), 900), stapelPruefen],
  ['ein Byte in lesbar.js', (t) => byteKippen(join(t, 'src/vendor/stapelkern/lesbar.js'), 900), stapelPruefen],
];
for (const [name, tun, probe] of faelle) {
  const t = kopie();
  try { tun(t); fall(name, probe(t).length > 0); } finally { rmSync(t, { recursive: true, force: true }); }
}
console.log(rot ? `— ${rot} nicht gefangen —` : `— alle ${faelle.length} Veränderungen gefangen —`);
process.exit(rot ? 1 : 0);
