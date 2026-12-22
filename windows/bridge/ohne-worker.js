/* BookLedgerPro für Windows: kein Service Worker in der App (22.12.2026). Läuft als Erstes in jeder Seite des Hauptfensters – auch in einer Seite, die ein
   Worker aus einer älteren Fassung noch aus seinem Vorrat liefert. Alle Dateien liegen im Programm; ein Worker davor kam beim Start oft nicht an sie heran,
   und die App stand ohne Hülle da: kein Tresorordner, kein Speichern. Nach dem Wechsel von 0.1.28 blieb das bis zu fünf Starts lang so.
   Hier wird ein vorhandener Worker abgemeldet und die Seite EINMAL neu geladen, dann kommt sie direkt aus dem Programm. Buchungen, Belege und
   Einstellungen (IndexedDB, localStorage) fasst dieses Skript nicht an, nur den alten Vorrat der Programmdateien (blpr-shell-…). */
(() => {
  'use strict';
  if (window !== window.top || location.hostname !== 'tauri.localhost') return;
  const sw = navigator.serviceWorker; if (!sw) return;
  try { ServiceWorkerContainer.prototype.register = () => Promise.reject(new Error('In der Windows-App gibt es keinen Service Worker')); } catch { /* dann bleibt sw.js, das hier nichts übernimmt */ }
  const abmelden = async () => {
    const alle = await sw.getRegistrations(); if (!alle.length) return;
    await Promise.all(alle.map((r) => r.unregister().catch(() => false)));
    for (const name of await caches.keys()) if (name.startsWith('blpr-shell-')) await caches.delete(name);
  };
  if (!sw.controller) { abmelden().catch(() => {}); return; }
  const ZAEHLER = 'blp_ohne_worker'; let n = 9;
  try { n = Number(sessionStorage.getItem(ZAEHLER)) || 0; sessionStorage.setItem(ZAEHLER, String(n + 1)); } catch { /* ohne Zähler nicht neu laden: nie eine Schleife */ }
  if (n >= 3) { abmelden().catch(() => {}); return; }
  window.stop();   // die Seite aus dem alten Vorrat läuft gar nicht erst an
  const neu = () => location.reload();
  Promise.race([abmelden(), new Promise((r) => setTimeout(r, 4000))]).then(neu, neu);
})();
