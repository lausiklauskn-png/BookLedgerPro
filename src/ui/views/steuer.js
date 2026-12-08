// src/ui/views/steuer.js — „Steuer <Jahr>“ (Klaus 2026-12-08, ROADMAP 7.4): die Steuermappe der Familienakte je Jahr.
// Dieselben Kategorien wie die Mappe (Alltagswort groß, Fachbegriff klein), Summen, Belege aufklappbar, Ausfüllhilfe
// Anlage N · Werbungskosten. Nichts wird gebucht, keine Doppik-Sprache, keine Steuerberechnung, nichts an ELSTER.
// Erklärsätze stehen nur hinter ⓘ (schlank.js nimmt lange p.muted in Kästen dorthin).

import { el, mount } from '../dom.js';
import { t } from '../i18n.js';
import { formatEuro } from '../../domain/money.js';
import { pickFile, readFileText } from '../../core/files.js';
import { getSettings, updateSettings } from '../../state.js';
import { listSteuermappen, getSteuermappe, steuermappeEinlesen } from '../../domain/steuermappe-store.js';
import { KATEGORIEN, summen, wirksamePosten, ausfuellhilfeN, belegZuPosten } from '../../domain/steuermappe.js';
import { listBelege } from '../../domain/documents.js';
import { belegVorschau } from '../belegVorschau.js';

let _host = null;
let _jahr = null;
let _meldung = null;          // {text, fehler?} — überlebt das Neuzeichnen
const _auf = new Set();       // aufgeklappte Kategorien

/**
 * Nimmt eine Steuermappe an (Text), ergänzt den Jahresdatensatz und merkt das Jahr in den Einstellungen
 * (`steuerJahre`, macht die Ansicht auch außerhalb des Modus Privat sichtbar). Wirft bei falscher Datei.
 */
export async function steuermappeAnnehmen(text, opts = {}) {
  const r = await steuermappeEinlesen(text, opts);
  if (!r.ok) throw new Error(r.fehler.map((c) => t('steuer.fehler.' + c)).join(' · '));
  const jahre = new Set(getSettings().steuerJahre || []);
  if (!jahre.has(r.jahr)) { jahre.add(r.jahr); await updateSettings({ steuerJahre: [...jahre].sort((a, b) => b - a) }, { still: true }); }
  _jahr = r.jahr;
  _meldung = { text: ergebnisText(r) };
  return r;
}

const QUELLEN = { familienakte: 'Familienakte', 'private-akte': 'Private Akte' };
export function quelleName(q) { return QUELLEN[q] || q || ''; }
const quellenVon = (mappe) => (mappe.quellen && mappe.quellen.length ? mappe.quellen : (mappe.quelle ? [mappe.quelle] : []));
export function ergebnisText(r) {
  return t('steuer.eingelesen').replace('{jahr}', String(r.jahr) + (r.quelle ? ' (' + quelleName(r.quelle) + ')' : '')).replace('{neu}', String(r.neu))
    .replace('{geaendert}', String(r.geaendert)).replace('{gleich}', String(r.gleich));
}

export async function mountSteuer(host) {
  _host = host;
  await zeichnen();
  // App: Steuermappen aus dem Tresor-Eingang von selbst abholen (Familienakte, später Private Akte); danach neu zeichnen.
  if (typeof window !== 'undefined' && window.BLPNative && window.BLPNative.tresor) {
    const n = await (await import('./tresorordner.js')).steuermappenAbholen();
    if (n && _host === host) await zeichnen();
  }
}

async function einlesen() {
  const file = await pickFile('application/json,.json', null);
  if (!file) return;
  try { await steuermappeAnnehmen(await readFileText(file)); }
  catch (e) { _meldung = { text: String(e.message || e), fehler: true }; }
  await zeichnen();
}

function personName(mappe, id) {
  const p = (mappe.personen || []).find((x) => x.id === id);
  if (!p) return id || '';
  return p.name || (p.rolle === 'steuerpflichtig' ? t('steuer.ich') : p.rolle) || p.id;
}

async function zeichnen() {
  if (!_host) return;
  const mappen = await listSteuermappen();
  if (_jahr == null || !mappen.some((m) => m.jahr === _jahr)) _jahr = mappen.length ? mappen[0].jahr : null;
  const mappe = _jahr != null ? await getSteuermappe(_jahr) : null;
  const titel = t('steuer.titel').replace('{jahr}', _jahr != null ? String(_jahr) : '');
  const einlesenKnopf = el('button', { class: mappe ? 'btn btn-sm' : 'btn btn-primary', type: 'button', 'data-steuer-einlesen': '', text: t('steuer.einlesen'), onClick: einlesen });
  const kopf = [einlesenKnopf];
  if (mappen.length > 1) {
    kopf.unshift(el('select', { 'data-steuer-jahr': '', 'aria-label': t('steuer.jahr'), onChange: (e) => { _jahr = Number(e.target.value); _auf.clear(); zeichnen(); } },
      mappen.map((m) => el('option', { value: String(m.jahr), text: String(m.jahr), selected: m.jahr === _jahr }))));
  }
  const teile = [
    el('h1', { text: titel, ...(mappe && mappe.quelle ? { title: quelleName(mappe.quelle), 'data-steuer-quelle': mappe.quelle } : {}) }),
    el('div', { class: 'btn-row' }, kopf),
  ];
  if (_meldung) teile.push(el('p', { class: _meldung.fehler ? 'form-error' : 'muted small', 'data-steuer-meldung': '', text: _meldung.text }));
  if (!mappe) {
    teile.push(el('div', { class: 'card', 'data-steuer-leer': '' }, [
      el('h2', { class: 'card-title', text: t('steuer.leerTitel') }),
      el('p', { class: 'muted small', text: t('steuer.leerText') }),
    ]));
    return void mount(_host, el('section', { class: 'view', 'data-steuer': '' }, teile));
  }
  let belege = [];
  try { belege = await listBelege(); } catch { belege = []; }
  teile.push(kategorienKarte(mappe, belege), ausfuellhilfeKarte(mappe));
  mount(_host, el('section', { class: 'view', 'data-steuer': String(mappe.jahr) }, teile));
}

function kategorienKarte(mappe, belege) {
  const s = summen(mappe);
  const posten = wirksamePosten(mappe);
  const kacheln = [];
  for (const k of KATEGORIEN) {
    const sum = s.kategorien[k.key];
    if (!sum) continue;
    const auf = _auf.has(k.key);
    const betrag = sum.ausCent ? formatEuro(sum.ausCent) : (sum.einCent ? formatEuro(sum.einCent) : '–');
    const kopf = el('button', { class: 'steuer-kat-kopf', type: 'button', 'aria-expanded': String(auf), 'data-steuer-kat': k.key,
      onClick: () => { if (_auf.has(k.key)) _auf.delete(k.key); else _auf.add(k.key); zeichnen(); } }, [
      el('span', { class: 'steuer-kat-name' }, [el('b', { text: k.wort }), el('small', { class: 'muted', text: k.fach })]),
      el('span', { class: 'steuer-kat-zahl' }, [el('b', { 'data-steuer-summe': k.key, text: betrag }), el('small', { class: 'muted', text: t('steuer.belege').replace('{n}', String(sum.anzahl)) })]),
    ]);
    const kachel = el('div', { class: 'steuer-kat' + (auf ? ' auf' : '') }, [kopf]);
    if (auf) kachel.appendChild(el('div', { class: 'steuer-liste', 'data-steuer-liste': k.key },
      posten.filter((p) => p.kategorie === k.key).map((p) => postenZeile(mappe, p, belege))));
    kacheln.push(kachel);
  }
  return el('div', { class: 'card', 'data-steuer-kategorien': '' }, [
    el('h2', { class: 'card-title', 'data-steuer-herkunft': quellenVon(mappe).join(' '), text: t('steuer.kategorien') + (quellenVon(mappe).length ? ' · ' + quellenVon(mappe).map(quelleName).join(' + ') : '') }),
    el('p', { class: 'muted small', text: t('steuer.kategorienHint') }),
    el('div', { class: 'steuer-kats' }, kacheln),
  ]);
}

function postenZeile(mappe, p, belege) {
  const b = belegZuPosten(p, belege);
  const text = p.text || p.absender || (p.beleg && p.beleg.name) || '';
  const zeile = el('div', { class: 'steuer-zeile', 'data-steuer-posten': p.id, title: [p.absender, p.text, p.quelle ? quelleName(p.quelle) : ''].filter(Boolean).join(' · ') }, [
    el('span', { class: 'steuer-d muted', text: p.datum.slice(8, 10) + '.' + p.datum.slice(5, 7) + '.' }),
    el('span', { class: 'steuer-t', text }),
    p.person ? el('span', { class: 'steuer-p', text: personName(mappe, p.person) }) : null,
    p.quelle && quellenVon(mappe).length > 1 ? el('span', { class: 'steuer-p', 'data-steuer-posten-herkunft': p.quelle, text: quelleName(p.quelle) }) : null,
    el('span', { class: 'steuer-b', text: (p.richtung === 'ein' ? '+ ' : '') + (p.elster && !p.cent ? t('steuer.elster') : formatEuro(p.cent)) }),
  ].filter(Boolean));
  if (b) {
    zeile.classList.add('mit-beleg');
    zeile.setAttribute('data-steuer-beleg', b.id);
    zeile.setAttribute('role', 'button');
    zeile.tabIndex = 0;
    const oeffnen = () => belegVorschau(b);
    zeile.addEventListener('click', oeffnen);
    zeile.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); oeffnen(); } });
  }
  return zeile;
}

function ausfuellhilfeKarte(mappe) {
  const h = ausfuellhilfeN(mappe);
  const zeilen = h.zeilen.map((z) => el('div', { class: 'steuer-feld', 'data-steuer-feld': z.key }, [
    el('span', { class: 'steuer-t', text: z.feld }),
    el('span', { class: 'steuer-b', text: formatEuro(z.cent) }),
  ]));
  if (h.zeilen.length) {
    zeilen.push(el('div', { class: 'steuer-feld steuer-summe', 'data-steuer-wk-summe': '' }, [
      el('span', { class: 'steuer-t', text: t('steuer.wkSumme') }), el('span', { class: 'steuer-b', text: formatEuro(h.gesamtCent) })]));
  } else zeilen.push(el('p', { class: 'muted small', text: t('steuer.wkLeer') }));
  if (h.pauschbetragCent != null) {
    zeilen.push(el('div', { class: 'steuer-feld', 'data-steuer-pausch': h.ueberPauschbetrag ? 'drueber' : 'drunter' }, [
      el('span', { class: 'steuer-t', text: t('steuer.pausch').replace('{jahr}', String(mappe.jahr)) }),
      el('span', { class: 'steuer-b muted', text: formatEuro(h.pauschbetragCent) })]));
  }
  return el('div', { class: 'card', 'data-steuer-hilfe': 'N' }, [
    el('h2', { class: 'card-title', text: t('steuer.hilfeN') }),
    el('p', { class: 'muted small', text: t('steuer.hilfeNHint') }),
    ...zeilen,
  ]);
}
