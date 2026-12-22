// tests/hilfe_app.mjs — Proben, die auch in BookLedger Basic laufen (PWA-Kopie ohne native/, android/, windows/).
// Ausgelassen wird nur, was in einem dieser drei Ordner liegt, und nur, wenn der ganze Ordner fehlt. Fehlt in BookLedgerPro eine einzelne Datei,
// bleibt die Probe rot. Jede Auslassung wird genannt und nicht grün gezählt.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
export function nurInDerApp(wurzel, pfad) {
  const ordner = String(pfad).split('/')[0];
  return ['native', 'android', 'windows'].includes(ordner) && !existsSync(join(wurzel, ordner));
}
export const auslassen = (was) => console.log(`  (nur in der Pro-App, hier ausgelassen, nicht grün gezählt: ${was})`);
