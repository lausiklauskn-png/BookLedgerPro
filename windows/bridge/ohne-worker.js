/* BookLedgerPro für Windows: kein Service Worker in der App (22.12.2026). Läuft als Erstes in jeder Seite des Hauptfensters – auch in einer Seite, die ein
   Worker aus einer älteren Fassung noch aus seinem Vorrat liefert. Alle Dateien liegen im Programm; ein Worker davor kam beim Start oft nicht an sie heran,
   und die App stand ohne Hülle da: kein Tresorordner, kein Speichern. Nach dem Wechsel von 0.1.28 blieb das bis zu fünf Starts lang so.
   Hier wird ein vorhandener Worker abgemeldet und die Seite EINMAL neu geladen, dann kommt sie direkt aus dem Programm. Buchungen, Belege und
   Einstellungen (IndexedDB, localStorage) fasst dieses Skript nicht an, nur den alten Vorrat der Programmdateien (blpr-shell-…).
   Fehlt die Hülle trotzdem, gleich aus welchem Grund, läuft die App nicht still weiter: klare Meldung, keine Eingaben. */
(() => {
  'use strict';
  if (window !== window.top || location.hostname !== 'tauri.localhost') return;
  const wachen = () => {
    if (!['/', '/index.html'].includes(location.pathname)) return;   // Impressum und Datenschutz haben keine Hülle
    document.addEventListener('DOMContentLoaded', () => {
      if (window.BLPNative) return;
      const d = document.createElement('div'); d.setAttribute('role', 'alertdialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('data-ohne-huelle', '');
      d.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;background:#f5f9f9;color:#172033;font:17px/1.45 system-ui,sans-serif;text-align:center';
      const satz = (text, stil) => { const p = document.createElement('p'); p.textContent = text; p.style.cssText = 'margin:0;max-width:34rem;' + stil; return p; };
      const knopf = document.createElement('button'); knopf.type = 'button'; knopf.textContent = 'Neu laden'; knopf.style.cssText = 'font:inherit;padding:8px 18px;border:0;border-radius:6px;background:#0f766e;color:#fff;cursor:pointer';
      knopf.addEventListener('click', () => location.reload());
      d.append(satz('BookLedgerPro ist nicht vollständig gestartet. Bitte beenden und neu starten.', 'font-weight:600'), satz('Deine Buchungen und Belege sind nicht betroffen.', ''), knopf, satz('BookLedgerPro did not start completely. Please close it and start it again.', 'font-size:14px;color:#526176'));
      document.body.inert = true; document.documentElement.append(d); knopf.focus();
    }, { once: true });
  };
  const sw = navigator.serviceWorker; if (!sw) { wachen(); return; }
  try { ServiceWorkerContainer.prototype.register = () => Promise.reject(new Error('In der Windows-App gibt es keinen Service Worker')); } catch { /* dann bleibt sw.js, das hier nichts übernimmt */ }
  const abmelden = async () => {
    const alle = await sw.getRegistrations();
    await Promise.all(alle.map((r) => r.unregister().catch(() => false)));
    // Auch ohne angemeldeten Worker nachsehen: der alte legt beim Abmelden manchmal noch etwas ab, das bliebe sonst für immer liegen
    for (const name of await caches.keys()) if (name.startsWith('blpr-shell-')) await caches.delete(name);
  };
  if (!sw.controller) { abmelden().catch(() => {}); wachen(); return; }
  const ZAEHLER = 'blp_ohne_worker'; let n = 9;
  try { n = Number(sessionStorage.getItem(ZAEHLER)) || 0; sessionStorage.setItem(ZAEHLER, String(n + 1)); } catch { /* ohne Zähler nicht neu laden: nie eine Schleife */ }
  if (n >= 3) { abmelden().catch(() => {}); wachen(); return; }
  window.stop();   // die Seite aus dem alten Vorrat läuft gar nicht erst an
  const neu = () => location.reload();
  Promise.race([abmelden(), new Promise((r) => setTimeout(r, 4000))]).then(neu, neu);
})();
