// src/ui/tresorBefund.js — unlesbares Inhaltsverzeichnis im gemeinsamen Pro-Tresor (26.12.2026; Vorlage Workflow PDF Pro native/native-tresor-befund.js).
// Endete eine App mitten im Schreiben oder ist die Datei beschädigt, nimmt der Tresor den Stand davor (Java, TresorOrdner.standLesen) und legt einen
// Hinweis in jede Antwort (tresorHinweise). Hier wird er gezeigt, nie still: jede Antwort der Brücke läuft durch melden() (native/blp-native.js).
// Das Fenster kommt je Gerät einmal für jeden Stand; gilt der einer anderen App noch, steht eine ruhige Zeile da (zeile()), bis sie neu geschrieben hat.
// Von selbst fragt diese Datei nie nach. „Dateien ohne Eintrag“ werden nur genannt; noch einmal senden lässt sich, was im eigenen Ausgang steht.
// Gelöscht wird nie etwas. Nur in der App (window.BLPNative.tresor); im Browser und in BookLedger Basic ruft sie niemand.
import { el } from './dom.js';
import { t } from './i18n.js';
import { fehlerText } from '../domain/tresorordner.js';
import { getBelegBytes } from '../domain/documents.js';
import { proAusgaenge, proNochmalSenden } from '../core/proVerbund.js';

const MERK = 'blpr_tresor_befund_v1';
const APPS = { 'workflow-pdf-pro': 'Workflow PDF Pro', familienakte: 'Familienakte', 'private-brain': 'Private Brain Pro', 'private-brain-v3': 'Private Brain V3', bookledgerpro: 'BookLedgerPro', 'private-akte': 'Private Akte', 'datei-organizer': 'Datei-Organizer' };
const bruecke = () => (typeof window !== 'undefined' && window.BLPNative && window.BLPNative.tresor) || null;
const text = (key, h) => t(key).split('{ordner}').join(h.ordner || h.fach || '').split('{app}').join(APPS[h.schreiber] || h.schreiber || '');
const gesehen = () => { try { const l = JSON.parse(localStorage.getItem(MERK)); return Array.isArray(l) ? l : []; } catch { return []; } };

let kennung = null, offen = [], fenster = null;   // offen: was noch gilt, für die ruhige Zeile
const gezeigt = new Set();                        // im offenen Fenster oder eben geschlossen

function fensterOeffnen() {
  if (fenster && fenster.overlay.isConnected) return fenster;
  const texte = el('div', { 'data-befund-texte': '' }), liste = el('div', { 'data-befund-liste': '' }), note = el('p', { class: 'small', role: 'status', 'data-befund-note': '' });
  const zu = () => {
    const neu = [...texte.querySelectorAll('[data-schluessel]')].map((x) => x.dataset.schluessel);
    if (neu.length) try { localStorage.setItem(MERK, JSON.stringify([...new Set([...gesehen(), ...neu])].slice(-200))); } catch { /* ohne Merker noch einmal */ }
    overlay.remove(); document.removeEventListener('keydown', esc); fenster = null;
  };
  const esc = (e) => { if (e.key === 'Escape') zu(); };
  const suche = bruecke()?.ohneEintrag ? el('button', { class: 'btn', type: 'button', 'data-befund-suchen': '', text: t('befund.suchen'), onClick: () => suchen() }) : null;
  const overlay = el('div', { class: 'modal-overlay', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('befund.titel') }, [
    el('div', { class: 'modal modal-weit', 'data-tresor-befund': '' }, [el('h2', { text: t('befund.titel') }), texte, liste, note,
      el('div', { class: 'btn-row' }, [suche, el('button', { class: 'btn btn-primary', type: 'button', 'data-befund-zu': '', text: t('befund.schliessen'), onClick: zu })].filter(Boolean))]),
  ]);
  document.addEventListener('keydown', esc);
  document.body.appendChild(overlay);
  fenster = { overlay, texte, liste, note, suche };
  return fenster;
}

async function suchen() {
  const { liste, note, suche } = fensterOeffnen(), b = bruecke();
  if (!b?.ohneEintrag) return;
  if (suche) suche.disabled = true;
  note.textContent = t('befund.sucht'); liste.replaceChildren();
  try {
    const z = await b.zustand();
    if (!z.offen) throw new Error('TRESOR_GESPERRT');
    const items = (await b.ohneEintrag(z.kennung))?.items || [];
    const ausgang = items.length ? await proAusgaenge(z.kennung) : [];
    note.textContent = t(items.length ? 'befund.liste' : 'befund.keine');
    const ul = el('ul', { class: 'tresor-liste' });
    for (const m of items) {
      const id = String(m.verweis || '').split('/')[1] || m.id, unlesbar = m.lesbar === false;
      const auftrag = ausgang.find((x) => x.vertrag.id === id && x.vertrag.ziel === m.ziel && x.stand !== 'im-eingang');
      const zusatz = unlesbar ? ' · ' + t('befund.unlesbar') : m.quittiert ? ' · ' + t('befund.quittiert') : auftrag ? '' : ' · ' + t('befund.unklar');
      const li = el('li', { class: 'small', 'data-befund-datei': id }, [el('span', { text: `${m.ordner} · ${auftrag ? auftrag.vertrag.name : id} · ${Math.max(1, Math.round((m.groesse || 0) / 1024))} KB${zusatz}` })]);
      if (auftrag && !unlesbar) {
        const k = el('button', { class: 'btn btn-sm', type: 'button', 'data-befund-senden': id, text: t('befund.senden'), onClick: async () => {
          k.disabled = true;
          try { await proNochmalSenden(b, auftrag, await getBelegBytes(auftrag.vertrag.dokumentId)); k.replaceWith(el('span', { text: t('befund.gesendet') })); }
          catch (e) { k.disabled = false; note.textContent = fehlerText(e); }
        } });
        li.append(' ', k);
      }
      ul.appendChild(li);
    }
    if (items.length) liste.appendChild(ul);
  } catch (e) { note.textContent = fehlerText(e); }
  finally { if (suche) suche.disabled = false; }
}

function zeigen(alle) {
  const neu = alle.filter((h) => h?.schluessel && !gezeigt.has(h.schluessel) && !gesehen().includes(h.schluessel));
  if (!neu.length) return;
  const { texte } = fensterOeffnen();
  texte.querySelector('[data-befund-stand]')?.remove();
  for (const h of neu) {
    gezeigt.add(h.schluessel);
    texte.appendChild(el('p', { 'data-befund-hinweis': h.art, 'data-schluessel': h.schluessel, text: text(h.art === 'veraendert' ? 'befund.veraendert' : 'befund.abgeschnitten', h) }));
  }
  texte.appendChild(el('p', { 'data-befund-stand': '', text: t('befund.stand') }));
}

function zeileFuellen(box) {
  box.replaceChildren(...offen.map((h) => el('p', { class: 'small', text: text('befund.zeile', h) })));
  box.hidden = !offen.length;
}
/** Platz für die ruhige Zeile; füllt sich mit jeder Antwort neu. */
export function zeile() { const b = el('div', { 'data-tresor-zeile': '', role: 'status' }); zeileFuellen(b); return b; }
/** „Dateien ohne Eintrag suchen“ als Knopf; null, wenn die Hülle es nicht kann. */
export function suchKnopf() {
  return bruecke()?.ohneEintrag ? el('button', { class: 'btn', type: 'button', 'data-befund-oeffnen': '', text: t('befund.suchen'), onClick: () => { fensterOeffnen(); suchen(); } }) : null;
}

/** Jede Antwort der Tresor-Brücke geht hier durch (native/blp-native.js). */
export function melden(r) {
  if (!r || typeof r !== 'object') return;
  if (r.offen === false || (r.offen === true && r.kennung !== kennung)) gezeigt.clear();   // neu geöffnet oder ein anderer Tresor
  if (r.offen === true) kennung = r.kennung;
  const hat = Array.isArray(r.tresorHinweise);
  // Fehlt der Teil in einer Antwort des offenen Tresors, gilt nichts mehr. Andere Antworten sagen darüber nichts.
  if (hat || typeof r.offen === 'boolean') {
    offen = r.offen === false ? [] : (r.tresorHinweise || []).filter((h) => h?.schluessel && !h.beiseite && h.schreiber !== 'bookledgerpro');
    for (const box of document.querySelectorAll('[data-tresor-zeile]')) zeileFuellen(box);
  }
  if (hat) zeigen(r.tresorHinweise);
}
