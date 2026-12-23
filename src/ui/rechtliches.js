// src/ui/rechtliches.js — Impressum, Datenschutz, Haftungsausschluss, Lizenz, Sicherheit (Klaus 23.12.2026: „in den
// Einstellungen, nicht in einer Fußzeile“, Platz am Handy). Zwei Stellen, sonst nirgends:
//   · rechtlichesAbschnitt() ganz unten in den Einstellungen – alles, dazu „Mehr Werkzeuge …“ und das Copyright
//   · rechtlicheZeile() auf Deckblatt, Anmeldung und Ersteinrichtung – klein „Impressum · Datenschutz“, im Fluss unter dem Knopf
// Geöffnet wird in einem Rahmen über der App (wie discoveryKarte.js), nie als Wechsel der Seite: der würde den Tresor sperren.
// Die Seiten liegen in der App (Vorrat in sw.js, LAUFZEIT_DATEIEN in tools/native/prepare-web.mjs), es braucht kein Netz.
import { el } from './dom.js';
import { t } from './i18n.js';

/** Alle Angaben; `seite` = eigene HTML-Seite, `text` = reine Textdatei. */
export const RECHTSSEITEN = Object.freeze({
  impressum: { seite: './impressum.html' },
  datenschutz: { seite: './datenschutz.html' },
  haftung: { seite: './impressum.html#haftungsausschluss' },
  lizenz: { text: './LICENSE' },
  sicherheit: { seite: './sicherheit.html' },
});
export const MARKTPLATZ = 'https://family-projekt.de';

let _offen = null;

/** Seite im Rahmen: Kopf- und Fußzeile der Seite weg (ihr „← BookLedgerPro“ lüde die App in den Rahmen), Verweise auf
 *  Nachbarseiten bleiben im Rahmen und legen keinen Verlaufseintrag an, Esc schließt auch von innen. */
function einrichten(rahmen, titel, zu) {
  let d = null;
  try { d = rahmen.contentDocument; } catch { /* fremde Seite: unberührt */ }
  if (!d || !d.body) return;
  d.querySelectorAll('body > header, body > footer, #backLink').forEach((x) => { x.style.display = 'none'; });
  const name = d.querySelector('h1');
  if (name && rahmen.dataset.gewechselt) titel.textContent = name.textContent.trim();
  d.addEventListener('keydown', (e) => { if (e.key === 'Escape') zu(); });
  d.addEventListener('click', (e) => {
    const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a || a.target === '_blank' || new URL(a.href).origin !== location.origin || a.getAttribute('href').startsWith('#')) return;
    e.preventDefault();
    if (Object.values(RECHTSSEITEN).some((s) => s.seite && new URL(s.seite, location.href).pathname === new URL(a.href).pathname)) {
      rahmen.dataset.gewechselt = '1';
      rahmen.contentWindow.location.replace(a.href);
    } else zu();   // zurück zur App: Rahmen schließen
  });
  const marke = rahmen.contentWindow.location.hash.slice(1);
  if (marke) { const z = d.getElementById(marke); if (z) z.scrollIntoView(); }
}

/** Öffnet eine Angabe im Rahmen über der App. Ein zweiter Aufruf bei offenem Rahmen tut nichts. */
export function rechtsseiteOeffnen(art) {
  const ziel = RECHTSSEITEN[art];
  if (!ziel || _offen) return _offen;
  const vorher = document.activeElement;
  let ueberVerlauf = false;
  const zu = (vonZurueck = false) => {
    if (!_offen) return;
    _offen = null;
    overlay.remove();
    document.removeEventListener('keydown', esc);
    window.removeEventListener('popstate', zurueck);
    if (vonZurueck !== true && ueberVerlauf && history.state && history.state.blpRecht) history.back();
    if (vorher && vorher.isConnected) vorher.focus();
  };
  const esc = (e) => { if (e.key === 'Escape') zu(); };
  const zurueck = () => { if (!(history.state && history.state.blpRecht)) zu(true); };
  const titel = el('strong', { class: 'verbund-titel', text: t('recht.' + art) });
  const schliessen = el('button', { class: 'btn btn-sm btn-primary', type: 'button', 'data-recht-zu': '', text: t('discovery.schliessen'), onClick: () => zu() });
  let inhalt;
  if (ziel.text) {
    inhalt = el('pre', { class: 'recht-text', tabindex: '0' });
    fetch(ziel.text).then((r) => (r.ok ? r.text() : Promise.reject(new Error('HTTP ' + r.status))))
      .then((x) => { inhalt.textContent = x; }).catch(() => { inhalt.textContent = t('recht.fehlt'); });
  } else {
    inhalt = el('iframe', { class: 'verbund-rahmen', src: ziel.seite, title: t('recht.' + art) });
    inhalt.addEventListener('load', () => einrichten(inhalt, titel, zu));
  }
  const overlay = el('div', { class: 'verbund-overlay', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('recht.' + art), 'data-rechtsseite': art },
    [el('div', { class: 'verbund-kopf' }, [titel, schliessen]), inhalt]);
  document.body.appendChild(overlay);
  document.addEventListener('keydown', esc);
  try {
    history.pushState({ ...(history.state || {}), blpRecht: true }, '', location.href);
    ueberVerlauf = true;
    window.addEventListener('popstate', zurueck);
  } catch { /* ohne Verlauf: Schließen und Esc genügen */ }
  _offen = { schliessen: () => zu(), overlay };
  schliessen.focus();
  return _offen;
}

/** Ein echter Verweis (eigenes Fenster geht), der einfache Tipp öffnet den Rahmen. */
function verweis(art, klasse) {
  const z = RECHTSSEITEN[art];
  return el('a', {
    class: klasse, href: z.seite || z.text, 'data-recht': art, text: t('recht.' + art),
    onClick: (e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); rechtsseiteOeffnen(art); },
  });
}

/** Deckblatt, Anmeldung, Ersteinrichtung: eine kleine Zeile, kein Balken. */
export function rechtlicheZeile() {
  return el('p', { class: 'recht-zeile', 'data-recht-zeile': '' }, [
    verweis('impressum', 'recht-link'), el('span', { 'aria-hidden': 'true', text: '·' }), verweis('datenschutz', 'recht-link'),
  ]);
}

/** Einstellungen, ganz unten. */
export function rechtlichesAbschnitt() {
  return el('div', { class: 'setting', 'data-rechtliches': '' }, [
    el('div', { class: 'setting-label', text: t('recht.titel') }),
    el('div', { class: 'btn-row' }, Object.keys(RECHTSSEITEN).map((art) => verweis(art, 'btn btn-sm'))),
    el('p', { class: 'small' }, [el('a', { href: MARKTPLATZ, target: '_blank', rel: 'noopener', 'data-marktplatz': '', text: t('recht.werkzeuge') })]),
    el('p', { class: 'muted small', text: t('recht.copyright') }),
  ]);
}
