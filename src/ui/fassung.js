// src/ui/fassung.js — die Fassungsnummer der App (Klaus 10.12.2026: „steht nirgends“ – oben in der Kopfzeile und am Sperrbildschirm).
// Quelle ist zur Laufzeit ./version.json neben der Seite (dieselbe Datei, die das Update-Fähnchen nutzt; im App-Paket mitgeliefert),
// NIE eine feste Zahl im Code: so zeigt BookLedger Basic nach dem Nachziehen von selbst SEINE eigene Fassung. Fehlt die Datei
// (ältere Hülle, offline ohne Vorrat), nimmt die App die Nummer der Hülle (BLPNative.version), sonst bleibt die Anzeige leer.
import { appVersion } from './intro.js';

let _fassung = null;
/** Fassung als Text („0.1.28“) oder ''. abruf nur für Proben. */
export function fassungLesen(abruf = (u, o) => fetch(u, o)) {
  if (!_fassung) {
    _fassung = Promise.resolve()
      .then(() => abruf('./version.json', { cache: 'no-store' }))
      .then((r) => (r && r.ok ? r.json() : null))
      .then((j) => (j && typeof j.version === 'string' && /^\d+\.\d+\.\d+/.test(j.version) ? j.version : ''))
      .catch(() => '')
      .then((v) => v || appVersion())
      .then((v) => v || '')
      .then((v) => { if (!v) _fassung = null; return v; });
  }
  return _fassung;
}
