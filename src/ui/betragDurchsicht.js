// src/ui/betragDurchsicht.js — Karte „Beträge bitte prüfen“ über den Belegen (HS-WPP 28.12.2026).
//
// Bis 0.1.36 konnten Beträge ab 1.000 falsch gelesen werden. Jeder Beleg wird einmal ruhig neu gelesen (domain/betragPruefung.js). Gezeigt
// wird nur, was abweicht; geändert wird nichts von selbst. „Neu gelesene Positionen übernehmen“ betrifft nur die Liste am Beleg, nie eine Buchung.

import { el } from './dom.js';
import { t } from './i18n.js';
import { navigate } from '../state.js';
import { formatEuro } from '../domain/money.js';
import { kvGet, kvSet, getActiveDbName } from '../core/db.js';
import { getBelegText, getBelegPositionen, setBelegPositionen } from '../domain/documents.js';
import { listBuchungen } from '../domain/store.js';
import { listEingangsrechnungen } from '../domain/payables-store.js';
import { belegPositionen } from '../domain/belegPositionen.js';
import { betragBefund } from '../domain/betragPruefung.js';
import { belegVorschau } from './belegVorschau.js';

// Neuer Name mit 0.1.39: Der Leser findet jetzt auch verlesene Summen und Bargeld, darum wird jeder Beleg noch einmal durchgesehen.
const MERKER = 'betragDurchsicht-0.1.39', ZEIGEN = 20;
let _lauf = 0;

async function erledigt(id) {
  const m = new Set((await kvGet(MERKER)) || []);
  m.add(id); await kvSet(MERKER, [...m]);
}

/** Alle noch nicht durchgesehenen Belege neu lesen. Belege ohne Befund werden gemerkt und nicht noch einmal gelesen. */
async function suchen(belege, gilt) {
  const fertig = new Set((await kvGet(MERKER)) || []), offen = belege.filter((b) => (b.textZeichen || 0) > 0 && !fertig.has(b.id));
  if (!offen.length) return [];
  const [buchungen, verbindlichkeiten] = await Promise.all([listBuchungen(), listEingangsrechnungen()]);
  const funde = [], ohne = [];
  for (const b of offen) {
    await new Promise((r) => setTimeout(r, 0));
    if (!gilt()) return null;
    let text, positionen;
    try { text = await getBelegText(b.id); positionen = b.positionenAnzahl ? await getBelegPositionen(b.id) : null; } catch { continue; }   // nicht lesbar: beim nächsten Mal wieder
    const f = betragBefund(b, text, { positionen, buchungen, verbindlichkeiten });
    if (f) funde.push({ b, f }); else ohne.push(b.id);
  }
  if (!gilt()) return null;
  if (ohne.length) await kvSet(MERKER, [...new Set([...((await kvGet(MERKER)) || []), ...ohne])]);
  return funde;
}

const euro = (c) => c == null ? t('betrag.keiner') : formatEuro(c);

function eintrag({ b, f }, neu) {
  const satz = (text, art) => el('li', { class: 'small', 'data-betrag-art': art, text });
  const fertig = async (knopf) => { knopf.disabled = true; await erledigt(b.id); await neu(); };
  const zeilen = [
    ...f.buchungen.map((x) => satz(t(x.entwurf ? 'betrag.entwurf' : 'betrag.fest').replace('{alt}', euro(x.betrag)).replace('{neu}', euro(f.neu)), x.entwurf ? 'entwurf' : 'fest')),
    ...f.verbindlichkeiten.map((x) => satz(t('betrag.verbindlichkeit').replace('{nr}', x.rechnungsnr || '—').replace('{alt}', euro(x.betrag)).replace('{neu}', euro(f.neu)), 'verbindlichkeit')),
    f.positionen ? satz(t('betrag.positionen').replace('{alt}', euro(f.positionen.alt)).replace('{neu}', euro(f.positionen.neu)), 'positionen') : null,
    f.hinweis ? satz(f.hinweis, 'hinweis') : null,
  ].filter(Boolean);
  const name = b.name || '—', nurListe = !f.buchungen.length && !f.verbindlichkeiten.length;
  return el('div', { class: 'betrag-befund', 'data-betrag-befund': b.id }, [
    el('strong', { class: 'small', text: name }),
    el('ul', { class: 'hinweis-liste' }, zeilen),
    el('div', { class: 'btn-row' }, [
      el('button', { class: 'btn btn-sm', type: 'button', text: t('betrag.ansehen'), 'data-betrag-ansehen': '', onClick: () => belegVorschau(b) }),
      f.buchungen.length ? el('button', { class: 'btn btn-sm', type: 'button', text: t('betrag.zurBuchung'), 'data-betrag-buchung': '', onClick: () => navigate('journal') }) : null,
      f.positionen ? el('button', { class: 'btn btn-sm', type: 'button', text: t('betrag.uebernehmen'), 'data-betrag-uebernehmen': '', onClick: async (e) => {
        const k = e.currentTarget; k.disabled = true;
        await setBelegPositionen(b.id, belegPositionen(await getBelegText(b.id)));
        if (nurListe) await erledigt(b.id);
        navigate('documents');
      } }) : null,
      el('button', { class: 'btn btn-sm', type: 'button', text: t('betrag.gesehen'), 'data-betrag-gesehen': '', onClick: (e) => fertig(e.currentTarget) }),
    ].filter(Boolean)),
  ]);
}

/** Platz über der Belegliste; er füllt sich nur, wenn etwas anzusehen ist. */
export function betragDurchsicht(belege) {
  const platz = el('div', { 'data-betrag-durchsicht': '' }), nr = ++_lauf, db = getActiveDbName();
  const gilt = () => nr === _lauf && db === getActiveDbName();
  const malen = async () => {
    const funde = await suchen(belege, gilt);
    if (!funde) return;
    platz.dataset.fertig = String(funde.length);
    platz.replaceChildren(...(!funde.length ? [] : [el('div', { class: 'card', role: 'status', 'data-betrag-karte': String(funde.length) }, [
      el('h2', { class: 'card-title', text: t('betrag.titel').replace('{n}', String(funde.length)) }),
      el('p', { class: 'small', text: t('betrag.satz') }),
      ...funde.slice(0, ZEIGEN).map((x) => eintrag(x, malen)),
      funde.some((x) => x.f.buchungen.some((b) => !b.entwurf)) ? el('p', { class: 'small', 'data-betrag-fest': '', text: t('betrag.festWie') }) : null,
      funde.length > ZEIGEN ? el('p', { class: 'small', text: t('betrag.mehr').replace('{n}', String(funde.length - ZEIGEN)) }) : null,
    ].filter(Boolean))]));
  };
  setTimeout(() => malen().catch(() => {}), 0);
  return platz;
}
