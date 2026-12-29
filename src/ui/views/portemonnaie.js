// src/ui/views/portemonnaie.js — „Portemonnaie“ (Klaus 29.12.2026): das Haushaltsbuch aus Privater Akte oder Familienakte mitlesen, einzelne Buchungen auf Tipp übernehmen.
// Getrennt von der Buchführung: Was hier steht, ist noch nichts davon. Ab Werk aus; ohne Verbindung geht auch beim Öffnen nichts ins Netz.
// Vorn nur Monat, zwei Summen und die Liste; Verbinden und Abmelden hinter dem Zahnrad, Erklärungen hinter ⓘ (schlank.js nimmt lange p.muted in Kästen dorthin).

import { el, mount } from '../dom.js';
import { getLang, t } from '../i18n.js';
import { icon } from '../icons.js';
import { formatEuro } from '../../domain/money.js';
import { navigate } from '../../state.js';
import { getGeraetename } from '../geraetename.js';
import { portemonnaieStand, uebernehmen, verbindung } from '../../domain/portemonnaie-store.js';
import { monatsSummen } from '../../domain/portemonnaie.js';
import { monatPlus, monatVon, zugangLesen } from '../../vendor/portemonnaiekern/portemonnaiekern.mjs';

const FAMILIE = 'blpr_family_server', TAKT_MS = 60000, RUHE_MS = 10000;
let _host = null, _monat = '', _menue = false, _laeuft = false, _fertig = null, _uhr = 0, _zuletzt = 0, _hoert = false, _nr = 0;
let _stand = null, _lage = null;                         // zuletzt gelesen: Haken und Blättern zeichnen nur neu, sie lesen nichts
let _schritt = null;                                     // {art:'code'|'ziffern'|'warten'|'pruefen'|'abmelden', fehler?, zahl?, antwort?}
const _haken = new Set(), _meldung = new Map(), _form = {};   // _meldung: Kennung → {art:'gleich'|'text', text}

const zwei = (n) => String(n).padStart(2, '0');
/** Heute nach der Uhr des Geräts, wie im Portemonnaie. */
const heute = (d = new Date()) => `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`;
const monatName = (m) => new Intl.DateTimeFormat(getLang() === 'en' ? 'en-GB' : 'de-DE', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${m}-15T12:00:00Z`));
const tagText = (tag) => (/^\d{4}-\d\d-\d\d$/.test(tag) ? `${tag.slice(8)}.${tag.slice(5, 7)}.` : '–');
const zeitText = (ms) => { const d = new Date(ms), z = `${d.getHours()}:${zwei(d.getMinutes())}`; return heute(d) === heute() ? z : `${zwei(d.getDate())}.${zwei(d.getMonth() + 1)}. ${z}`; };
const geld = (cent) => (cent > 0 ? '+' : cent < 0 ? '−' : '') + formatEuro(Math.abs(cent));
const familie = () => { try { return localStorage.getItem(FAMILIE) === '1'; } catch { return false; } };

// Die Sätze des Kerns sind deutsch; hier stehen sie in der Sprache der App.
const SAETZE = [[/nicht zu erreichen/, 'netz'], [/zuerst ein Update/, 'weg'], [/Zu viele Versuche/, 'gesperrt'], [/liegt dieser Abgleich nicht mehr/, 'fach'], [/erkennt dieses Gerät nicht/, 'token'], [/Zahl gilt nicht|Zahl ist abgelaufen/, 'raum'],
  [/ausgelastet/, 'belegt'], [/kein Platz mehr/, 'voll'], [/hat das nicht angenommen/, 'abgelehnt'], [/Name oder Code stimmt nicht/, 'falsch'], [/länger als eine Woche/, 'leer'], [/nicht ganz zu holen/, 'halb'], [/neuere Fassung/, 'neuer'],
  [/schon verbunden/, 'schon'], [/deinen Namen eingeben/, 'name'], [/mindestens zehn Zeichen/, 'schwach'], [/vier Ziffern/, 'ziffern'], [/kam keine Antwort/, 'keine'], [/nicht sicher/, 'unsicher'], [/wurde abgebrochen/, 'abgebrochen'], [/schreibt gerade/, 'streit'], [/gestört/, 'gestoert']];
const satz = (e) => { const s = String((e && e.message) || e || ''), x = SAETZE.find(([re]) => re.test(s)); return x ? t('pmo.s.' + x[1]) : s; };

export async function mountPortemonnaie(host) {
  _host = host; _fertig = null; if (!_monat) _monat = monatVon(heute());
  hoeren(); await zeichnen(); void abgleichen();
}
const offen = () => !!_host && _host.isConnected && !!_host.querySelector('[data-pmo]');

/** Einmal anmelden: Zurückkehren, wieder Netz, jede Minute – nur solange die Ansicht offen und verbunden ist. */
function hoeren() {
  clearInterval(_uhr); _uhr = setInterval(() => { if (!offen()) { clearInterval(_uhr); return; } if (!document.hidden) void abgleichen(); }, TAKT_MS);
  if (_hoert) return; _hoert = true;
  window.addEventListener('blpr:portemonnaie', () => { if (offen() && (!_schritt || _schritt.art === 'warten')) void zeichnen(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && offen()) void abgleichen(); });
  window.addEventListener('online', () => { if (offen()) void abgleichen(); });
}
async function abgleichen(gleich = false) {
  if (!gleich && Date.now() - _zuletzt < RUHE_MS) return;
  try { if (!(await verbindung.lage()).an) return; _zuletzt = Date.now(); await verbindung.jetzt(); } catch { /* gesperrt oder ohne Netz: beim nächsten Mal */ }
}

/** Neu lesen (vom Gerät, ohne Netz) und zeichnen. */
async function zeichnen() {
  const host = _host, nr = ++_nr; if (!host) return;
  const lage = await verbindung.lage(), stand = lage.an ? await portemonnaieStand(heute()) : null;
  if (host !== _host || nr !== _nr) return;
  _lage = lage; _stand = stand; malen();
}
function malen() {
  const host = _host, lage = _lage, stand = _stand; if (!host || !lage) return;
  const teile = [el('h1', { text: t('nav.portemonnaie') })];
  if (!stand) teile.push(verbindenKarte(lage));
  else {
    teile.push(kopf(lage)); if (_menue) teile.push(verbundenKarte(lage));
    teile.push(...liste(stand));
  }
  const alt = document.activeElement, feld = alt && host.contains(alt) && (alt.name ? `[name="${alt.name}"]` : alt.dataset.pmoHaken ? `[data-pmo-haken="${alt.dataset.pmoHaken}"]` : alt.dataset.pmoMonat ? `[data-pmo-monat="${alt.dataset.pmoMonat}"]` : '');
  mount(host, el('section', { class: 'view pmo', 'data-pmo': lage.an ? 'an' : 'aus' }, teile));
  if (feld) host.querySelector(feld)?.focus({ preventScroll: true });   // Tastatur: weiter an derselben Stelle
}

function kopf(lage) {
  const blaettern = (n) => () => { _monat = monatPlus(_monat, n); _fertig = null; _haken.clear(); _meldung.clear(); malen(); };
  return el('div', { class: 'pmo-kopf' }, [
    el('button', { class: 'btn btn-ghost btn-sm btn-icon pmo-menue' + (lage.fehler ? ' pmo-stoert' : ''), type: 'button', 'data-pmo-menue': '', 'aria-expanded': String(_menue), 'aria-label': t('pmo.menue') + (lage.fehler ? ': ' + satz(lage.fehler) : ''), title: t('pmo.menue'), onClick: () => { _menue = !_menue; _schritt = null; malen(); } }, [icon('pb-settings')]),
    el('button', { class: 'btn btn-ghost btn-sm btn-icon', type: 'button', 'data-pmo-monat': '-1', 'aria-label': t('pmo.vor'), title: t('pmo.vor'), onClick: blaettern(-1) }, [icon('blp-pfeil', 'pmo-zurueck')]),
    el('b', { 'data-pmo-monatsname': _monat, text: monatName(_monat) }),
    el('button', { class: 'btn btn-ghost btn-sm btn-icon', type: 'button', 'data-pmo-monat': '1', 'aria-label': t('pmo.nach'), title: t('pmo.nach'), onClick: blaettern(1) }, [icon('blp-pfeil')]),
  ]);
}

// ---------- Liste ----------
function liste(stand) {
  const s = monatsSummen(stand.gelesen, _monat), zeilen = [...stand.zeilen.filter((z) => monatVon(z.am) === _monat), ...stand.herausgenommen.filter((z) => monatVon(z.am) === _monat)].sort((a, b) => b.am.localeCompare(a.am));
  const doppelt = stand.zeilen.filter((z) => z.doppelt.length), aus = [];
  if (doppelt.length) aus.push(el('p', { class: 'hint-error small pmo-oben', role: 'status', 'data-pmo-doppelt': String(doppelt.length), text: t('pmo.doppeltOben').replace('{n}', String(doppelt.length)).replace('{monat}', monatName(monatVon(doppelt[0].am))) }));
  const karte = el('div', { class: 'card pmo-karte' }, [
    el('p', { class: 'small muted pmo-nur', 'data-pmo-nur': '', text: t('pmo.nurAnsicht') }),
    el('div', { class: 'pmo-summen' }, [
      el('span', {}, [el('small', { class: 'muted', text: t('pmo.ein') }), el('b', { 'data-pmo-ein': String(s.ein), text: formatEuro(s.ein) })]),
      el('span', {}, [el('small', { class: 'muted', text: t('pmo.aus') }), el('b', { 'data-pmo-aus': String(s.aus), text: formatEuro(s.aus) })]),
    ]),
    zeilen.length ? el('div', { class: 'pmo-liste' }, zeilen.map(zeile)) : el('p', { class: 'small pmo-leer', text: t('pmo.leer') }),
  ]);
  aus.push(karte);
  const n = _haken.size;
  if (_fertig || n || _laeuft) {
    aus.push(el('div', { class: 'pmo-fuss', 'data-kein-schlank': '' }, [
      n || _laeuft ? el('button', { class: 'btn btn-primary btn-sm', type: 'button', 'data-pmo-uebernehmen': '', disabled: _laeuft || !n, text: t('pmo.uebernehmen').replace('{n}', String(n)), onClick: () => void uebernehmenAlle([..._haken]) }) : null,
      _fertig ? el('span', { class: 'small', role: 'status', 'data-pmo-fertig': String(_fertig.n), text: _fertig.n === 1 ? t('pmo.fertigEin') : _fertig.n ? t('pmo.fertig').replace('{n}', String(_fertig.n)) : t('pmo.nichts') }) : null,
      _fertig && _fertig.n ? el('button', { class: 'btn btn-sm', type: 'button', 'data-pmo-ansehen': '', text: t('pmo.ansehen'), onClick: () => navigate('journal') }) : null,
    ]));
  }
  return aus;
}

function hinweisVon(z) {
  const m = _meldung.get(z.gid), betrag = z.geaendert && formatEuro(Math.abs(z.geaendert.cent)), was = (b) => `${tagText(b.datum)} ${b.beschreibung || ''}`.trim() + (b.seq ? ` (Nr. ${b.seq})` : '');
  if (z.doppelt.length) return ['doppelt', t('pmo.doppelt')];
  if (z.sperre === 'weg') return ['weg', t(z.uebernommen === 'entwurf' ? 'pmo.wegEntwurf' : 'pmo.wegFest')];
  if (z.geaendert && z.uebernommen !== 'storniert') return ['geaendert', t(z.uebernommen === 'entwurf' ? 'pmo.geaendertEntwurf' : 'pmo.geaendertFest').replace('{betrag}', betrag).replace('{tag}', tagText(z.geaendert.am))];
  if (z.gleich && (z.uebernommen === 'entwurf' || z.uebernommen === 'fest')) return ['vielleicht', t('pmo.vielleichtDoppelt').replace('{was}', was(z.gleich))];
  if (m && m.art === 'gleich' && z.gleich && !z.uebernommen) return ['gleich', t('pmo.gleich').replace('{was}', was(z.gleich))];
  return m && m.text ? ['meldung', m.text] : null;
}

function zeile(z) {
  const frei = !z.sperre && !z.uebernommen, hinweis = z.gid ? hinweisVon(z) : null;
  const marke = z.uebernommen ? t('pmo.st.' + z.uebernommen).replace('{nr}', String(z.seq ?? '')) : z.sperre ? t('pmo.sp.' + z.sperre) : '', dazu = z.uebernommen && z.sperre === 'weg' ? t('pmo.sp.weg') : '';
  const haken = frei ? el('input', { type: 'checkbox', 'data-pmo-haken': z.gid, 'aria-label': `${tagText(z.am)} ${z.titel} ${geld(z.cent)}`, disabled: _laeuft, onChange: (e) => { if (e.target.checked) _haken.add(z.gid); else _haken.delete(z.gid); _fertig = null; malen(); } }) : null;
  if (haken) haken.checked = _haken.has(z.gid);
  const kopfTeil = el(frei ? 'label' : 'div', { class: 'pmo-zeile-kopf' }, [
    el('span', { class: 'pmo-haken' }, [haken || (z.uebernommen && z.uebernommen !== 'geloescht' ? icon('blp-pruef') : null)]),
    el('span', { class: 'pmo-tag muted', text: tagText(z.am) }),
    el('span', { class: 'pmo-text' }, [el('span', { class: 'pmo-titel', title: z.titel, text: z.titel || '—' }),
      el('small', { class: 'muted' }, [String(z.ort).replace('Bargeld', t('pmo.bar')), z.wofuer, marke, dazu].filter(Boolean).join(' · '))]),
    el('span', { class: 'pmo-betrag', text: z.sperre === 'unlesbar' ? '?' : geld(z.cent) }),
  ]);
  return el('div', { class: 'pmo-zeile' + (z.uebernommen ? ' pmo-da' : '') + (z.sperre ? ' pmo-zu' : ''), 'data-pmo-zeile': z.gid || z.id, 'data-pmo-zustand': z.uebernommen || z.sperre || 'frei' }, [kopfTeil,
    hinweis ? el('div', { class: 'pmo-hinweis small', 'data-pmo-hinweis': hinweis[0] }, [el('span', { text: hinweis[1] }),
      hinweis[0] === 'gleich' ? el('button', { class: 'btn btn-sm', type: 'button', 'data-pmo-trotzdem': z.gid, disabled: _laeuft, text: t('pmo.trotzdem'), onClick: () => void uebernehmenAlle([z.gid], true) }) : null]) : null]);
}

/** Nacheinander, jede für sich ganz oder gar nicht. Was es an dem Tag schon gibt, wird nicht still verdoppelt: Es bleibt stehen und fragt. */
async function uebernehmenAlle(gids, trotzdem = false) {
  if (_laeuft) return;
  _laeuft = true; _fertig = null; let n = 0; await zeichnen();
  for (const gid of gids) {
    try {
      const r = await uebernehmen(gid, heute(), { trotzdem }); _haken.delete(gid); _meldung.delete(gid);
      if (r.ok) n++; else _meldung.set(gid, r.grund === 'gleich' ? { art: 'gleich' } : { art: 'text', text: ['weg', 'schon'].includes(r.grund) ? t('pmo.f.' + r.grund) : '' });
    } catch (e) { _haken.delete(gid); _meldung.set(gid, { art: 'text', text: String((e && e.message) || e) }); }
  }
  _laeuft = false; _fertig = { n }; await zeichnen();
}

// ---------- Verbinden ----------
const feld = (name, wort, mehr = {}) => el('label', { class: 'field' }, [el('span', { text: wort }), el('input', { type: 'text', name, value: _form[name] || '', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', onInput: (e) => { _form[name] = e.target.value; }, ...mehr })]);
const geraetVorgabe = () => ['BookLedgerPro', getGeraetename()].filter(Boolean).join(' · ').slice(0, 40);
const abbrechen = () => el('button', { class: 'btn btn-sm', type: 'button', 'data-pmo-zu': '', text: t('pmo.abbrechen'), onClick: () => { verbindung.abbrechen(); _schritt?.antwort?.(false); _schritt = null; void zeichnen(); } });

/** Wie in den Akten steht der Server von Family-Projekt nicht offen da (Klaus 29.12.2026): drei Sekunden auf die Überschrift. Nur eine Ordnung der Oberfläche, kein Schutz. */
function titelMitDruck() {
  const h = el('h2', { class: 'card-title', 'data-pmo-druck': '', text: t('pmo.start') }); let uhr = 0; const aus = () => clearTimeout(uhr);
  h.addEventListener('pointerdown', () => { aus(); uhr = setTimeout(() => { const an = !familie(); try { if (an) localStorage.setItem(FAMILIE, '1'); else localStorage.removeItem(FAMILIE); } catch { /* dann nur jetzt nicht */ } _schritt = { art: 'code', ..._schritt, gemeldet: t(an ? 'pmo.serverGewaehlt' : 'pmo.serverEigen'), fehler: '' }; void zeichnen(); }, 3000); });
  for (const w of ['pointerup', 'pointercancel', 'pointerleave']) h.addEventListener(w, aus);
  h.addEventListener('contextmenu', (e) => e.preventDefault());
  return h;
}

function verbindenKarte(lage) {
  const s = _schritt, teile = [titelMitDruck()], karte = (...x) => el('div', { class: 'card pmo-verbinden', 'data-pmo-schritt': s ? s.art : 'start' }, [...teile, ...x]);
  if (!s || s.art === 'abmelden') {
    return karte(el('p', { class: 'muted small', text: t('pmo.startInfo') }), lage.fehler === 'beendet' || _beendet ? el('p', { class: 'small', role: 'status', 'data-pmo-beendet': '', text: t('pmo.beendet') }) : null,
      el('div', { class: 'btn-row' }, [el('button', { class: 'btn btn-primary btn-sm', type: 'button', 'data-pmo-verbinden': '', text: t('pmo.verbinden'), onClick: () => { _beendet = false; _schritt = { art: 'code' }; void zeichnen(); } })]));
  }
  if (s.art === 'warten') return karte(el('p', { class: 'small', role: 'status', text: t('pmo.warten') }), el('div', { class: 'btn-row' }, [abbrechen()]));
  if (s.art === 'pruefen') return karte(el('p', { class: 'small', text: t('pmo.gleicheZahl') }), el('p', { class: 'pmo-zahl', 'data-pmo-pruefzahl': s.zahl, text: s.zahl }),
    el('div', { class: 'btn-row' }, [el('button', { class: 'btn btn-primary btn-sm', type: 'button', 'data-pmo-ja': '', text: t('pmo.ja'), onClick: () => s.antwort(true) }), el('button', { class: 'btn btn-sm', type: 'button', 'data-pmo-nein': '', text: t('pmo.nein'), onClick: () => s.antwort(false) })]));
  const code = s.art === 'code'; if (!_form.geraet) _form.geraet = geraetVorgabe();
  return karte(el('p', { class: 'muted small', text: t(code ? 'pmo.codeInfo' : 'pmo.ziffernInfo') }),
    el('form', { class: 'pmo-form', 'data-pmo-form': s.art, onSubmit: (e) => { e.preventDefault(); void verbinden(); } }, [
      familie() ? el('p', { class: 'small', 'data-pmo-familie': '', text: t('pmo.serverFamilie') }) : feld('server', t('pmo.server'), { inputmode: 'url', placeholder: 'https://' }),
      ...(code ? [feld('person', t('pmo.name'), { maxlength: '60' }), feld('code', t('pmo.code'))] : [feld('ziffern', t('pmo.ziffern'), { inputmode: 'numeric', maxlength: '4', placeholder: '0000' })]),
      feld('geraet', t('pmo.geraet'), { maxlength: '40' }),
      s.fehler ? el('p', { class: 'form-error', role: 'alert', 'data-pmo-fehler': '', text: s.fehler }) : s.gemeldet ? el('p', { class: 'small', role: 'status', text: s.gemeldet }) : null,
      el('div', { class: 'btn-row' }, [el('button', { class: 'btn btn-primary btn-sm', type: 'submit', text: t('pmo.verbinden') }), abbrechen(),
        el('button', { class: 'btn btn-ghost btn-sm', type: 'button', 'data-pmo-anders': '', text: t(code ? 'pmo.mitZiffern' : 'pmo.mitCode'), onClick: () => { _schritt = { art: code ? 'ziffern' : 'code' }; void zeichnen(); } })]),
    ]));
}
let _beendet = false;
if (typeof window !== 'undefined') window.addEventListener('blpr:portemonnaie', (e) => { if (e.detail && e.detail.fehler === 'beendet') { _beendet = true; _menue = false; } });

async function verbinden() {
  const art = _schritt.art, server = familie() ? '' : verbindung.serverForm(_form.server || '') || (zugangLesen(_form.server || '') || {}).server || null, name = (_form.geraet || '').trim() || geraetVorgabe();
  if (server === null) { _schritt = { art, fehler: t('pmo.f.server') }; return void zeichnen(); }
  const lauf = _schritt = { art: 'warten' }; await zeichnen();
  const frage = (zahl) => new Promise((ja) => { if (_schritt !== lauf) return ja(false); _schritt = { art: 'pruefen', zahl, antwort: (ok) => { if (_schritt?.art === 'pruefen') _schritt = ok ? lauf : null; void zeichnen(); ja(ok); } }; void zeichnen(); });
  try {
    const l = art === 'code' ? await verbindung.mitCode({ person: _form.person || '', code: _form.code || '' }, name, server) : await verbindung.mitZiffern((_form.ziffern || '').trim(), name, frage, server);
    if (l && l.an && _schritt !== lauf) { await verbindung.abmelden().catch(() => {}); return void zeichnen(); }   // währenddessen abgebrochen: dann gilt das Abbrechen
    _schritt = null;
    if (l && l.an) { for (const k of Object.keys(_form)) delete _form[k]; _menue = false; }   // Name und Code bleiben nirgends stehen
  } catch (e) { if (_schritt === lauf || _schritt?.art === 'pruefen') _schritt = { art, fehler: satz(e) }; }
  await zeichnen();
}

function verbundenKarte(lage) {
  const haus = lage.haus ? t('pmo.quelle.' + lage.haus) : '';
  const stand = lage.fehler ? satz(lage.fehler) + (lage.zuletzt ? ' ' + t('pmo.zuletzt').replace('{zeit}', zeitText(lage.zuletzt)) : '') : lage.zuletzt ? t('pmo.abgeglichen').replace('{zeit}', zeitText(lage.zuletzt)) : '';
  if (_schritt?.art === 'abmelden') return el('div', { class: 'card', 'data-pmo-schritt': 'abmelden' }, [el('p', { class: 'small', text: t('pmo.abmeldenFrage') }), el('div', { class: 'btn-row' }, [
    el('button', { class: 'btn btn-danger btn-sm', type: 'button', 'data-pmo-abmelden-ja': '', text: t('pmo.abmelden'), onClick: async (e) => { e.currentTarget.disabled = true; _schritt = null; _menue = false; _haken.clear(); _meldung.clear(); _fertig = null; try { await verbindung.abmelden(); } catch { /* steht in der Lage */ } await zeichnen(); } }), abbrechen()])]);
  return el('div', { class: 'card', 'data-pmo-schritt': 'verbunden' }, [
    el('h2', { class: 'card-title', text: t('pmo.verbunden') + (haus ? ' · ' + haus : '') }),
    el('p', { class: 'muted small', text: t('pmo.verbundenInfo') }), el('p', { class: 'muted small', text: t('pmo.uebernehmenInfo') }),
    el('p', { class: 'small', 'data-pmo-geraete': '', text: lage.geraete.join(', ') }),
    stand ? el('p', { class: lage.fehler ? 'form-error small' : 'small', role: 'status', 'data-pmo-stand': lage.fehler ? 'fehler' : 'gut', text: stand }) : null,
    el('div', { class: 'btn-row' }, [el('button', { class: 'btn btn-sm', type: 'button', 'data-pmo-jetzt': '', text: t('pmo.jetzt'), onClick: () => void abgleichen(true).then(zeichnen) }),
      el('button', { class: 'btn btn-sm', type: 'button', 'data-pmo-abmelden': '', text: t('pmo.abmelden'), onClick: () => { _schritt = { art: 'abmelden' }; void zeichnen(); } })]),
  ]);
}
