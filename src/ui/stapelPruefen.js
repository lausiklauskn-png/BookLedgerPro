// src/ui/stapelPruefen.js — „Stapel prüfen“ in BookLedgerPro (Auftrag 09.12.2026 über die Hauptsitzung; Vorlage Familienakte
// app/stapel-pruefen.tsx + stapel-hintergrund.ts, Bausitzung L). Verbindliche Reihenfolge (Klaus):
//   PDF herein → Seiten putzen → Texterkennung (PaddleOCR, Ersatz Tesseract) → Stapel trennen → Vorschläge
//   – ALLES BIS HIER automatisch im Hintergrund, ohne Extra-Klicks, Seite für Seite, Fortschritt sichtbar, weiterarbeiten möglich,
//   Meldung „n Belege bereit zum Prüfen“ – ERST DANN bestätigt der Mensch Schnitte und Einordnung → ablegen + Fälligkeiten.
// Start per Tipp (PDF/Ordner wählen) bzw. beim Öffnen des Fensters für neue PDFs im Tresor-Eingang. KEINE Daueraufsicht über Ordner.
// Nichts wird ohne Bestätigung geschnitten oder abgelegt: zerlegt (pdf-lib) und gespeichert wird erst bei „Ablegen“.
import { el } from './dom.js';
import { pdfLeser } from './pdfLeser.js';
import { pickFiles } from '../core/files.js';
import { stapelLesen, stapelAbbrechen, stapelTeilen, stapelVergessen, stapelSeiteZeichnen, stapelKorrigieren, stapelAlleRichtig, stapelSchluessel, stapelAnalyseVergessen, teilText } from './stapelLesen.js';
import { teileAusSchnitten, belegVorschlag, belegUnsicher, belegTeilName, centText, textCent, BELEGARTEN, lesbarName, nameSaeubern, eindeutigerName, lesbareKopie, verbindlichkeitAusKarte } from '../domain/stapel.js';
import { saveBeleg, setBelegText, deleteBeleg, listBelege } from '../domain/documents.js';
import { saveEingangsrechnung, deleteEingangsrechnung } from '../domain/payables-store.js';
import { pdfLibLaden } from '../core/scanPdf.js';

export const STAPEL_BEREIT = 'blp-stapel-bereit';
export const STAPEL_HILFE = 'Stapel prüfen\n• 1 Wählen: ein PDF vom Scanner (auch mehrere), einen ganzen Ordner (alle PDFs darin, auch 30 und mehr) oder PDFs aus dem Eingang des Tresors. Gelesen wird sofort, ohne weiteren Tipp.\n• Im Hintergrund: Seiten putzen, Texterkennung, Trennen und Vorschläge laufen von selbst – Seite für Seite, mit Fortschritt („Seite 37 von 120 · Datei 4 von 31“). Du kannst das Fenster schließen und weiterarbeiten; am Handy läuft es mit einer Meldung in der Leiste weiter, auch wenn der Bildschirm ausgeht. „Abbrechen“ hält an – gelesene Seiten bleiben gemerkt, beim nächsten Mal geht es dort weiter. Ist alles bereit, kommt „n Belege bereit zum Prüfen“.\n• 2 Trennen: Mit Trennblatt (sicher): „Trennblatt drucken“, einseitig ausdrucken und beim Scannen zwischen zwei Belege legen – BookLedgerPro erkennt es am QR-Code (dasselbe Blatt wie in der Familienakte), schneidet dort und lässt das Blatt weg. Ohne Trennblatt schlägt die App Schnitte vor („Seite 1 von 2“, Anrede, Anschrift, Datum, Betreff, Gruß) – das kann irren, bitte prüfen. Ein Tipp zwischen zwei Seiten setzt oder entfernt einen Schnitt; durchgezogen = Trennblatt, gestrichelt = Vorschlag; „nächste unsichere“ springt zum nächsten Vorschlag.\n• Seiten weglassen: der Mülleimer an einer Seite lässt sie weg (Rückgängig daneben). Leere und fast leere Seiten, Trennblätter und doppelt eingezogene Seiten sind schon grau vorgeschlagen. Die Original-Datei bleibt unverändert. Drehen (↻) dreht die Seite auch in der Ablage.\n• Unsichere Wörter: was die Texterkennung nicht sicher lesen konnte, ist gelb unterstrichen. Tippen öffnet das Wort: ändern und ✓, oder nur ✓ (stimmt), × schließt. „nächstes“ springt weiter. Korrekturen gelten für Suche, Vorschlag und den gespeicherten Text des Belegs; das Bild bleibt.\n• 3 Einordnen: je Beleg ein Vorschlag – Name, Datum, Betrag, Lieferant, Art und erkannte Fälligkeiten mit Textstelle. Alles änderbar; „Stimmt“ je Beleg oder „Alle bestätigen“; „nur unsichere“ zeigt, was genauer anzusehen ist.\n• 4 Ablegen: bestätigte Belege kommen verschlüsselt in die Belege, angehakte Fälligkeiten als offene Verbindlichkeit (mit Fälligkeitsdatum). Gebucht wird nichts. Nicht Bestätigtes wird nicht abgelegt.\n• Lesbare Kopie: „Zusätzlich als lesbare Kopie speichern“ legt je Beleg eine normale, durchsuchbare PDF ab (Name z. B. 2026-11-12_Muster_Rechnung.pdf). Diese Kopien sind nicht verschlüsselt: nur eigenen Speicher wählen.\n• „Zurückholen“ nimmt die Ablage eines Stapels zurück (nur ungebuchte Belege) – danach lässt er sich neu prüfen.';
export const KOPIE_HINWEIS = 'Diese Kopien sind nicht verschlüsselt – Ordner nur auf eigenem Speicher wählen (z. B. SD-Karte, SSD, USB-Stick), nicht in einer fremden Cloud. Die verschlüsselte Ablage in BookLedgerPro bleibt davon unberührt.';

const deutsch = (d) => { const m = String(d || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${m[3]}.${m[2]}.${m[1]}` : '–'; };
const istPdf = (f) => /\.pdf$/i.test(f.name || '') || f.type === 'application/pdf';
const nachName = (a, b) => (a.webkitRelativePath || a.name).localeCompare(b.webkitRelativePath || b.name, 'de', { numeric: true });

// ================= Merker (Gerät): lesbare Kopie, schon abgelegte Stapel =================
const KOPIE_SCHLUESSEL = 'blpr_lesbare_kopie_v1', ABGELEGT_SCHLUESSEL = 'blpr_stapel_abgelegt_v1';
const lesen = (k, v) => { try { return { ...v, ...JSON.parse(localStorage.getItem(k) || '{}') }; } catch { return v; } };
const schreiben = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* nur Sitzung */ } };
export const kopieWahlLesen = () => lesen(KOPIE_SCHLUESSEL, { an: false, uhrzeit: false, ordner: null });
const kopieWahlSchreiben = (w) => schreiben(KOPIE_SCHLUESSEL, w);
/** Abgelegte Stapel: key → { name, am, belege: [ids], verbindlichkeiten: [ids] } (für „Zurückholen“ und „nicht erneut von selbst lesen“). */
export const abgelegteStapel = () => lesen(ABGELEGT_SCHLUESSEL, {});

// ================= Hintergrund-Lauf (ein Lauf zur Zeit) =================
let job = null;
const hoerer = new Set();
const melden = () => { hoerer.forEach((h) => { try { h(job); } catch { /* weiter */ } }); bannerZeichnen(); };
export const stapelJob = () => job;
export function stapelHoeren(h) { hoerer.add(h); return () => hoerer.delete(h); }

/** Startet das Lesen aller gewählten Stapel sofort im Hintergrund. quellen: [{ key, name, file, tresor?: { fach, id } }]. */
export function stapelStarten(quellen, vorher = new Map()) {
  if (job?.laeuft) { // läuft schon: neue Stapel hinten anstellen (nichts doppelt)
    for (const q of quellen) if (!job.quellen.some((x) => x.key === q.key)) job.quellen.push(q);
    melden(); return true;
  }
  const j = { quellen: [...quellen], analysen: new Map(vorher), fertig: vorher.size, belege: [...vorher.values()].reduce((n, a) => n + a.teile.length, 0), laeuft: true, text: '', stand: null, fehler: '', angehalten: false, uebernommen: false };
  job = j; melden();
  (async () => {
    const aufgabe = typeof window !== 'undefined' && window.ProHintergrund
      ? await window.ProHintergrund.beginnen({ art: 'stapel', titel: 'Stapel wird gelesen' }).catch(() => null) : null;
    j.aufgabe = aufgabe;
    try {
      for (let i = 0; i < j.quellen.length; i++) {
        const q = j.quellen[i];
        if (j.analysen.has(q.key)) continue;
        if (aufgabe?.signal?.aborted) { j.angehalten = true; j.fehler = `Angehalten bei Datei ${i + 1} von ${j.quellen.length} – gelesene Seiten sind gemerkt.`; break; }
        j.aktuell = q;
        try {
          const a = await stapelLesen(q.file, (t, st) => {
            j.stand = { seite: st?.seite || 0, n: st?.n || 0, datei: i + 1, dateien: j.quellen.length };
            j.text = `${st ? `Seite ${st.seite} von ${st.n}` : t}, Datei ${i + 1} von ${j.quellen.length}${j.quellen.length > 1 ? ` · ${q.name}` : ''}`;
            aufgabe?.stand(j.text, st?.seite || 0, st?.n || 0); melden();
          }, { aufgabe });
          j.analysen.set(q.key, a); j.fertig++; j.belege += a.teile.length; melden();
        } catch (e) {
          if (e?.name === 'StapelAbgebrochen') { j.angehalten = true; j.fehler = `Angehalten bei Datei ${i + 1} von ${j.quellen.length} – gelesene Seiten sind gemerkt. „Fortsetzen“ macht dort weiter.`; break; }
          j.fehler = `„${q.name}“: ${e?.message || 'nicht lesbar'}`; // nächste Datei trotzdem lesen
        }
      }
    } finally { aufgabe?.ende(); j.aufgabe = null; }
    j.laeuft = false; j.aktuell = null; j.text = ''; melden();
    if (j.fertig && typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(STAPEL_BEREIT, { detail: { belege: j.belege, stapel: j.fertig, gesamt: j.quellen.length, fehler: j.fehler } }));
  })();
  return true;
}
/** Abbrechen: hält vor der nächsten Seite an (Gelesenes bleibt verschlüsselt gemerkt). */
export function stapelLaufAbbrechen() { if (job?.aktuell) stapelAbbrechen(job.aktuell.file); job?.aufgabe?.abbrechen?.(); }
/** Fortsetzen: dieselben Dateien weiterlesen (die gemerkten Seiten werden übersprungen). */
export function stapelFortsetzen() {
  if (!job || job.laeuft) return false;
  const rest = job.quellen.filter((q) => !job.analysen.has(q.key));
  const alt = job; job = null;
  for (const q of rest) stapelAnalyseVergessen(q.file);
  return stapelStarten(alt.quellen, alt.analysen);
}

// ================= Meldung am Rand: Fortschritt und „n Belege bereit zum Prüfen“ =================
let _banner = null;
function bannerZeichnen() {
  if (typeof document === 'undefined') return;
  const offenFenster = !!document.querySelector('[data-stapel-pruefen]');
  if (!job || offenFenster || job.uebernommen) { _banner?.remove(); _banner = null; return; }
  if (!_banner) { _banner = el('div', { class: 'stapel-meldung', role: 'status', 'data-stapel-meldung': '' }); document.body.appendChild(_banner); }
  const kinder = job.laeuft
    ? [el('span', { class: 'stapel-meldung-text', 'data-stapel-meldung-stand': '', text: `Stapel: ${job.text || 'wird gelesen …'}` }),
      el('button', { type: 'button', class: 'btn btn-sm', 'data-stapel-meldung-abbrechen': '', text: 'Abbrechen', onClick: () => stapelLaufAbbrechen() })]
    : [el('span', { class: 'stapel-meldung-text', 'data-stapel-bereit': String(job.belege), text: job.belege ? `${job.belege} ${job.belege === 1 ? 'Beleg' : 'Belege'} bereit zum Prüfen` : (job.fehler || 'Stapel gelesen') }),
      job.angehalten ? el('button', { type: 'button', class: 'btn btn-sm', 'data-stapel-fortsetzen': '', text: 'Fortsetzen', onClick: () => stapelFortsetzen() }) : null,
      job.fertig ? el('button', { type: 'button', class: 'btn btn-sm btn-primary', 'data-stapel-meldung-pruefen': '', text: 'Prüfen', onClick: () => stapelOeffnen() }) : null,
      el('button', { type: 'button', class: 'btn btn-ghost btn-sm', 'aria-label': 'Meldung schließen', text: '×', onClick: () => { _banner?.remove(); _banner = null; } })];
  _banner.replaceChildren(...kinder.filter(Boolean));
}

// ================= Tresor-Eingang (nur App) =================
async function eingangPdfs() {
  try {
    const to = await import('./views/tresorordner.js');
    return (await to.eingangNeu()).filter((x) => /\.pdf$/i.test(x.eintrag.name || '') || x.eintrag.art === 'application/pdf');
  } catch { return []; }
}
async function eingangDatei(x) {
  const b = typeof window !== 'undefined' && window.BLPNative && window.BLPNative.tresor;
  const blob = await b.lesen(x.fach, x.eintrag.id);
  return new File([blob], x.eintrag.name || 'Stapel.pdf', { type: 'application/pdf', lastModified: x.eintrag.datum || Date.now() });
}

// ================= Das Fenster =================
const SCHRITTE = ['Wählen', 'Trennen', 'Einordnen', 'Ablegen'];

/** Öffnet „Stapel prüfen“. Mit fertigem Hintergrund-Lauf beginnt es bei Schritt 2 (Trennen). */
export function stapelOeffnen() {
  document.querySelector('[data-stapel-pruefen]')?.closest('.modal-overlay')?.remove();
  const S = { schritt: 0, k: 0, plaene: [], karten: [], kopie: kopieWahlLesen(), ergebnis: null, arbeit: '', fehler: '', hinweis: '', leser: null, nurUnsicher: false, alleZeigen: false };
  const overlay = el('div', { class: 'modal-overlay', role: 'presentation' });
  const koerper = el('div', { class: 'stapel-koerper' });
  const schritteEl = el('ol', { class: 'stapel-schritte', 'aria-label': 'Schritte' });
  const box = el('div', { class: 'modal modal-weit stapel-pruefen', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Stapel prüfen', 'data-stapel-pruefen': SCHRITTE[0] }, [
    el('div', { class: 'vorschau-kopf' }, [
      el('h2', { class: 'vorschau-titel', text: 'Stapel prüfen' }),
      el('details', { class: 'stapel-info' }, [el('summary', { 'aria-label': 'Stapel prüfen erklären', text: 'ⓘ' }), el('div', { class: 'stapel-info-text' }, STAPEL_HILFE.split('\n').map((z) => el('p', { text: z })))]),
      el('button', { class: 'btn btn-ghost btn-sm vorschau-x', type: 'button', 'aria-label': 'Fenster schließen', text: '✕', 'data-stapel-schliessen': '', onClick: () => zu() }),
    ]),
    schritteEl, koerper,
  ]);
  overlay.appendChild(box);
  const esc = (e) => { if (e.key === 'Escape' && !S.arbeit) zu(); };
  function zu() { S.leser?.schliessen(); overlay.remove(); document.removeEventListener('keydown', esc); abmelden(); bannerZeichnen(); }
  document.addEventListener('keydown', esc);
  document.body.appendChild(overlay);
  bannerZeichnen();

  const abmelden = stapelHoeren(() => {
    if (S.schritt === 0) { maleWaehlen(); if (job && !job.laeuft && job.fertig && !job.uebernommen) zuTrennen(); }
  });

  function schritteMalen() {
    box.dataset.stapelPruefen = SCHRITTE[S.schritt];
    schritteEl.replaceChildren(...SCHRITTE.map((s, i) => el('li', { class: i === S.schritt ? 'jetzt' : i < S.schritt ? 'fertig' : '', ...(i === S.schritt ? { 'aria-current': 'step' } : {}) },
      [el('b', { text: i < S.schritt ? '✓' : String(i + 1) }), el('span', { text: s })])));
  }

  // ---------- 1 Wählen ----------
  let eingang = [];
  const dazu = (files) => {
    const f = files.filter(istPdf).sort(nachName);
    if (!f.length) { S.hinweis = files.length ? 'Keine PDF dabei.' : ''; maleWaehlen(); return; }
    S.hinweis = '';
    stapelStarten(f.map((file) => ({ key: `d|${file.name}|${file.size}|${file.lastModified}`, name: file.webkitRelativePath || file.name, file })));
  };
  async function eingangStarten(liste) {
    const quellen = [];
    for (const x of liste) { try { const file = await eingangDatei(x); quellen.push({ key: `e|${x.eintrag.id}`, name: x.eintrag.name, file, tresor: { fach: x.fach, id: x.eintrag.id } }); } catch { /* nächste */ } }
    if (quellen.length) stapelStarten(quellen);
  }
  function maleWaehlen() {
    if (S.schritt !== 0) return;
    schritteMalen();
    const j = job, kinder = [];
    kinder.push(el('div', { class: 'btn-row stapel-wahl-knoepfe' }, [
      el('button', { type: 'button', class: 'btn btn-primary', 'data-stapel-pdf-waehlen': '', text: 'PDF wählen …', onClick: async () => dazu(await pickFiles('application/pdf,.pdf')) }),
      el('button', { type: 'button', class: 'btn', 'data-stapel-ordner-waehlen': '', text: 'Ordner wählen …', onClick: async () => dazu(await pickFiles('', { ordner: true })) }),
      el('button', { type: 'button', class: 'btn', 'data-trennblatt-drucken': '', text: 'Trennblatt drucken', onClick: () => trennblattDrucken() }),
    ]));
    const neueEingang = eingang.filter((x) => !abgelegteStapel()[`e|${x.eintrag.id}`] && !(j && j.quellen.some((q) => q.key === `e|${x.eintrag.id}`)));
    if (neueEingang.length) kinder.push(el('p', { class: 'small', 'data-stapel-eingang': String(neueEingang.length), text: `Aus dem Eingang: ${neueEingang.length} PDF – werden gelesen.` }));
    if (j) {
      const zeigen = S.alleZeigen ? j.quellen : j.quellen.slice(0, 8);
      kinder.push(el('h3', { class: 'stapel-zwischen' }, [`Gewählt (${j.quellen.length})`, j.quellen.length > 8 ? el('button', { type: 'button', class: 'text-link', text: S.alleZeigen ? ' weniger zeigen' : ' alle zeigen', onClick: () => { S.alleZeigen = !S.alleZeigen; maleWaehlen(); } }) : null]));
      kinder.push(el('ul', { class: 'stapel-liste' }, zeigen.map((q) => el('li', { class: 'stapel-zeile-text', text: `${j.analysen.has(q.key) ? '✓ ' : j.aktuell?.key === q.key ? '… ' : ''}${q.name}` }))));
      if (j.laeuft) kinder.push(el('p', { class: 'stapel-stand', role: 'status', 'data-stapel-stand': '' }, [el('span', { class: 'drehkreis-klein', 'aria-hidden': 'true' }), ` ${j.text || 'wird gelesen …'} `,
        el('button', { type: 'button', class: 'text-link', 'data-stapel-abbrechen': '', text: 'Abbrechen', onClick: () => stapelLaufAbbrechen() })]));
      if (j.laeuft) kinder.push(el('p', { class: 'muted small', text: 'Du kannst das Fenster schließen und weiterarbeiten – die Meldung kommt, wenn alles bereit ist.' }));
      if (j.fehler) kinder.push(el('p', { class: 'form-error', 'data-stapel-fehler': '', text: j.fehler }));
      if (!j.laeuft && j.angehalten) kinder.push(el('button', { type: 'button', class: 'btn', 'data-stapel-fortsetzen': '', text: 'Fortsetzen', onClick: () => stapelFortsetzen() }));
      if (!j.laeuft && j.fertig) kinder.push(el('div', { class: 'btn-row' }, [el('button', { type: 'button', class: 'btn btn-primary', 'data-stapel-weiter': '', text: `${j.belege} ${j.belege === 1 ? 'Beleg' : 'Belege'} prüfen ›`, onClick: () => zuTrennen() })]));
    }
    if (S.hinweis) kinder.push(el('p', { class: 'small', role: 'status', 'data-stapel-hinweis': '', text: S.hinweis }));
    // Zuletzt abgelegte Stapel: „Zurückholen“
    const abg = Object.entries(abgelegteStapel()).sort((a, b) => String(b[1].am).localeCompare(String(a[1].am))).slice(0, 5);
    if (abg.length) {
      kinder.push(el('h3', { class: 'stapel-zwischen', text: 'Zuletzt aufgeteilt' }));
      kinder.push(el('ul', { class: 'stapel-liste' }, abg.map(([key, v]) => el('li', { class: 'stapel-abgelegt' }, [
        el('span', { class: 'stapel-zeile-text', text: `${v.name} · ${v.belege.length} ${v.belege.length === 1 ? 'Beleg' : 'Belege'} · ${deutsch(v.am)}` }),
        el('button', { type: 'button', class: 'text-link', 'data-stapel-zurueckholen': key, text: 'Zurückholen', onClick: async () => { S.hinweis = await zurueckholen(key); maleWaehlen(); } }),
      ]))));
    }
    koerper.replaceChildren(el('section', { class: 'stapel-teil', 'data-stapel-schritt': 'waehlen' }, kinder));
  }
  function zuTrennen() {
    if (!job || job.laeuft || !job.fertig) return;
    job.uebernommen = true; bannerZeichnen();
    S.quellen = job.quellen.filter((q) => job.analysen.has(q.key));
    S.analysen = job.analysen; S.sicherIds = new Set();
    S.k = 0; S.plaene = []; S.schritt = 1; maleTrennen();
  }

  // ---------- 2 Trennen ----------
  function maleTrennen() {
    schritteMalen();
    S.leser?.schliessen(); S.leser = null;
    const q = S.quellen[S.k], a = S.analysen.get(q.key), n = a.seiten.length;
    const st = S.plaene[S.k]?.st || { schnitte: new Map(a.vorschlag.schnitte), weg: new Map(Object.entries(a.wegGrund || {}).map(([i, g]) => [Number(i), g])), drehung: {} };
    S.st = st;
    const teile = () => teileAusSchnitten(n, st.schnitte.keys(), new Set(st.weg.keys()));
    const teilVon = () => { const m = new Map(); teile().forEach((t, i) => t.forEach((s) => m.set(s, i))); return m; };
    const sicher = a.vorschlag.mitTrennblatt;
    const kopfCache = new Map();
    const belegKopf = (t) => { const s = teile()[t]; if (!s) return ''; const text = teilText(a, s); let v = kopfCache.get(text); if (!v) { v = belegVorschlag(text); kopfCache.set(text, v); }
      return [v.lieferant, v.datum ? deutsch(v.datum) : ''].filter(Boolean).join(' · '); };
    const unsichere = () => [...st.schnitte.entries()].filter(([, x]) => x === 'vorschlag').map(([i]) => i).sort((x, y) => x - y);
    const art = el('p', { class: 'stapel-art' });
    const artMalen = () => { const tl = teile(); art.className = `stapel-art ${sicher ? 'sicher' : 'vorschlag'}`; art.dataset.stapelArt = sicher ? 'sicher' : 'vorschlag'; art.dataset.stapelBelege = String(tl.length);
      art.textContent = `${n} Seiten · ${tl.length} ${tl.length === 1 ? 'Beleg' : 'Belege'} · ${sicher ? 'Trennblatt erkannt' : tl.length > 1 ? 'Vorschlag – bitte prüfen' : 'kein Belegbeginn erkannt'}`; };
    const umschalten = (i) => { if (st.schnitte.has(i)) st.schnitte.delete(i); else st.schnitte.set(i, 'hand'); neu(); };
    const weglassen = (i) => { if (st.weg.has(i)) st.weg.delete(i); else st.weg.set(i, 'von dir'); neu(); };
    let seiteJetzt = 0;
    const leser = pdfLeser({
      // zeilen als Getter: Korrekturen (stapelKorrigieren ersetzt a.seiten[i].zeilen) sind sofort im Leser sichtbar
      seiten: a.seiten.map((s, i) => ({ verhaeltnis: s.verhaeltnis || 1.414, miniatur: s.bild, get zeilen() { return a.seiten[i].zeilen; } })),
      zeichne: (i, c, b, g) => stapelSeiteZeichnen(q.file, i, c, b, g),
      drehung: st.drehung, onDrehen: (i, g) => { st.drehung[i] = g; },
      onSeite: (i) => { seiteJetzt = i; },
      onWort: (w, neuWort) => { stapelKorrigieren(q.file, a, w.seite, w.zeile, w.s, w.l, neuWort); },
      onAlleRichtig: () => { stapelAlleRichtig(q.file, a); },
      sprungmarken: () => teile().map((t, j) => ({ text: `Beleg ${j + 1}${belegKopf(j) ? ` · ${belegKopf(j)}` : ''}`, seite: t[0] })),
      seitenKlasse: (i) => { const t = teilVon().get(i); return `${st.weg.has(i) ? 'weg' : ''}${t !== undefined ? ` teil-${t % 2}` : ''}`; },
      kopfZusatz: () => {
        const tl = teile(), tv = teilVon(); let b = 0; for (let j = seiteJetzt; j >= 0; j--) { const t = tv.get(j); if (t !== undefined) { b = t; break; } }
        const u = unsichere();
        return el('span', { class: 'stapel-leser-kopf', 'data-stapel-leser-kopf': '' }, [el('b', { text: `Beleg ${Math.min(b + 1, tl.length)} von ${tl.length}` }),
          ...(u.length ? [' · ', el('span', { 'data-stapel-unsicher-zahl': String(u.length), text: `${u.length} unsicher` }), ' ',
            el('button', { type: 'button', class: 'text-link', 'data-stapel-naechste-unsicher': '', text: 'nächste unsichere', onClick: () => { const z = u.find((i) => i > seiteJetzt) ?? u[0]; if (z !== undefined) { leser.zuSeite(z, -60); seiteJetzt = z; } } })] : []),
          ...(st.weg.size ? [' · ', el('span', { 'data-stapel-weg-zahl': String(st.weg.size), text: `${st.weg.size} ${st.weg.size === 1 ? 'Seite' : 'Seiten'} weggelassen` })] : [])]);
      },
      vorSeite: (i) => {
        const x = st.schnitte.get(i), tv = teilVon(), t = tv.get(i), anfang = t !== undefined && teile()[t][0] === i;
        const kopf = anfang ? el('span', { class: 'stapel-briefkopf' }, [el('b', { 'data-stapel-beleg': String(t + 1), text: `Beleg ${t + 1}` }), belegKopf(t) ? ` · ${belegKopf(t)}` : '']) : null;
        if (i === 0) return kopf ? el('div', { class: 'stapel-spalt erster' }, [kopf]) : null;
        return el('div', { class: `stapel-spalt${x ? ` an ${x}` : ''}` }, [
          el('button', { type: 'button', class: 'stapel-schnitt', 'aria-pressed': String(!!x), disabled: st.weg.has(i) && !x, 'data-schnitt': String(i), 'data-schnitt-art': x || 'aus',
            'aria-label': x ? `Schnitt vor Seite ${i + 1} entfernen` : `Vor Seite ${i + 1} trennen`, title: x ? 'Tippen: Schnitt entfernen' : 'Tippen: hier trennen', onClick: () => umschalten(i) },
          [x ? (kopf || el('span', { class: 'stapel-briefkopf', text: 'Schnitt' })) : el('span', { class: 'stapel-spalt-text', text: 'hier trennen' })]),
          x === 'vorschlag' ? el('details', { class: 'stapel-grund' }, [el('summary', { 'aria-label': 'Warum hier getrennt?', text: 'ⓘ' }), el('span', { text: `Vorgeschlagen, weil: ${(a.vorschlag.gruende.get(i) || ['Belegbeginn erkannt']).join(', ')}. Tippen auf die Linie entfernt den Schnitt.` })]) : null,
          x === 'sicher' ? el('span', { class: 'stapel-spalt-art', text: 'Trennblatt' }) : null,
          !x ? kopf : null,
        ]);
      },
      seitenZusatz: (i) => el('span', { class: 'stapel-seite-knoepfe', 'data-stapel-seite': String(i) }, st.weg.has(i)
        ? [el('span', { class: 'stapel-weg', 'data-stapel-weg': '', text: st.weg.get(i) === 'von dir' ? 'weggelassen' : `weggelassen · ${st.weg.get(i)}` }),
          el('button', { type: 'button', class: 'btn btn-sm', 'data-seite-zurueck': String(i), text: '↶ Rückgängig', onClick: () => weglassen(i) })]
        : [a.beilage?.includes(i) ? el('span', { class: 'stapel-beilage', 'data-stapel-beilage': '', text: 'Beilage/Werbung?' }) : null,
          el('button', { type: 'button', class: 'btn btn-ghost btn-sm', 'aria-label': `Seite ${i + 1} weglassen`, title: 'Seite weglassen', 'data-seite-weglassen': String(i), text: '🗑', onClick: () => weglassen(i) })].filter(Boolean)),
    });
    S.leser = leser;
    function neu() { artMalen(); leser.auffrischen(); knoepfe(); }
    const knopfZeile = el('div', { class: 'modal-actions stapel-knoepfe' });
    function knoepfe() {
      const rest = S.quellen.length - S.k - 1;
      knopfZeile.replaceChildren(
        el('button', { type: 'button', class: 'btn', text: '‹ Zurück', onClick: () => { merken(); if (S.k > 0) { S.k--; maleTrennen(); } else { S.schritt = 0; S.leser?.schliessen(); S.leser = null; if (job) job.uebernommen = false; maleWaehlen(); } } }),
        rest > 0 ? el('button', { type: 'button', class: 'btn', 'data-stapel-rest': '', text: `Alle übrigen übernehmen (${rest})`, onClick: () => { merken(); for (let j = S.k + 1; j < S.quellen.length; j++) if (!S.plaene[j]) S.plaene[j] = planVorschlag(S.quellen[j]); zuEinordnen(); } }) : null,
        el('button', { type: 'button', class: 'btn btn-primary', 'data-stapel-weiter': '', text: rest > 0 ? 'Trennung stimmt – nächster Stapel ›' : 'Trennung stimmt – weiter zum Einordnen ›',
          onClick: () => { merken(); if (rest > 0) { S.k++; maleTrennen(); } else zuEinordnen(); } }),
      );
    }
    function merken() { S.plaene[S.k] = { q, a, st, teile: teile(), sicher }; }
    const kopfzeile = el('p', { class: 'stapel-unterzeile' }, [el('span', { class: 'stapel-name', title: q.name, text: `${S.quellen.length > 1 ? `Stapel ${S.k + 1} von ${S.quellen.length}: ` : ''}${q.name}` })]);
    koerper.replaceChildren(el('section', { class: 'stapel-teil', 'data-stapel-schritt': 'trennen' }, [kopfzeile, art, leser.element, knopfZeile]));
    artMalen(); knoepfe();
  }
  function planVorschlag(q) { const a = S.analysen.get(q.key); return { q, a, st: { schnitte: new Map(a.vorschlag.schnitte), weg: new Map(Object.entries(a.wegGrund || {}).map(([i, g]) => [Number(i), g])), drehung: {} }, teile: a.teile.length ? a.teile : [a.seiten.map((_, i) => i)], sicher: a.vorschlag.mitTrennblatt }; }

  // ---------- 3 Einordnen ----------
  function zuEinordnen() {
    S.leser?.schliessen(); S.leser = null;
    S.karten = [];
    S.plaene.forEach((p, pi) => {
      if (!p) return;
      p.teile.forEach((seiten, ti) => {
        const text = teilText(p.a, seiten), v = belegVorschlag(text);
        const k = { pi, ti, seiten, text, sicher: p.sicher, von: p.teile.length, quelle: p.q, _analyse: p.a, _drehung: p.st.drehung, ...v, stimmt: false,
          termine: v.termine.map((t) => ({ ...t, an: true })), scan: p.q.file.lastModified || Date.now() };
        k.name = lesbarName({ datum: k.datum, absender: k.lieferant, titel: k.art === 'Sonstiges' ? '' : k.art, scan: new Date(k.scan) });
        S.karten.push(k);
      });
    });
    S.schritt = 2; maleEinordnen();
  }
  function maleEinordnen() {
    schritteMalen();
    const karten = S.karten, bestaetigt = karten.filter((k) => k.stimmt).length, unsicherZahl = karten.filter((k) => belegUnsicher(k, k.sicher)).length;
    const liste = el('div', { class: 'stapel-karten' }, karten.map((k, nr) => (S.nurUnsicher && !belegUnsicher(k, k.sicher)) ? null : karte(k, nr)).filter(Boolean));
    const kopie = S.kopie;
    const kopieZeile = el('div', { class: 'stapel-kopie', 'data-stapel-kopie-zeile': '' }, [
      el('label', { class: 'check-row' }, [el('input', { type: 'checkbox', 'data-stapel-kopie': '', ...(kopie.an ? { checked: true } : {}), onChange: (e) => { S.kopie = { ...kopie, an: e.target.checked }; kopieWahlSchreiben(S.kopie); maleEinordnen(); } }), el('span', { text: 'Zusätzlich als lesbare Kopie speichern' })]),
      el('details', { class: 'stapel-grund' }, [el('summary', { 'aria-label': 'Lesbare Kopie', text: 'ⓘ' }), el('span', { text: `Je Beleg zusätzlich eine normale PDF (durchsuchbar, Name aus der Einordnung, z. B. 2026-11-12_Muster_Rechnung.pdf) – zum Wiederfinden auch ohne App. ${KOPIE_HINWEIS}` })]),
      kopie.an ? el('span', { class: 'stapel-kopie-ordner', 'data-stapel-kopie-ordnername': '', text: kopie.ordner ? `„${kopie.ordner}“` : (typeof window.showDirectoryPicker === 'function' ? 'kein Ordner gewählt' : 'Speichern je Datei') }) : null,
      kopie.an && typeof window.showDirectoryPicker === 'function' ? el('button', { type: 'button', class: 'text-link', 'data-stapel-kopie-ordner': '', text: kopie.ordner ? 'anderen Ordner …' : 'Ordner wählen …', onClick: async () => { try { await kopieOrdnerWaehlen(); S.kopie = kopieWahlLesen(); maleEinordnen(); } catch (e) { if (e?.name !== 'AbortError') { S.fehler = e?.message || 'Ordner nicht gewählt.'; maleEinordnen(); } } } }) : null,
      kopie.an ? el('label', { class: 'check-row' }, [el('input', { type: 'checkbox', 'data-stapel-kopie-uhrzeit': '', ...(kopie.uhrzeit ? { checked: true } : {}), onChange: (e) => { S.kopie = { ...kopie, uhrzeit: e.target.checked }; kopieWahlSchreiben(S.kopie); maleEinordnen(); } }), el('span', { text: 'Uhrzeit anhängen' })]) : null,
    ]);
    const ohneOrdner = S.kopie.an && typeof window.showDirectoryPicker === 'function' && !S.kopie.ordner;
    koerper.replaceChildren(el('section', { class: 'stapel-teil', 'data-stapel-schritt': 'einordnen' }, [
      el('div', { class: 'stapel-einordnen-kopf' }, [
        el('span', { 'data-stapel-zahl': '', text: `${karten.length} ${karten.length === 1 ? 'Beleg' : 'Belege'} · ${bestaetigt} bestätigt` }),
        el('label', { class: 'check-row stapel-unsicher' }, [el('input', { type: 'checkbox', 'data-stapel-nur-unsicher': '', ...(S.nurUnsicher ? { checked: true } : {}), onChange: (e) => { S.nurUnsicher = e.target.checked; maleEinordnen(); } }), el('span', { text: `nur unsichere (${unsicherZahl})` })]),
        el('button', { type: 'button', class: 'text-link', 'data-stapel-alle-stimmen': '', text: 'Alle bestätigen', onClick: () => { karten.forEach((k) => { k.stimmt = true; }); maleEinordnen(); } }),
      ]),
      liste, kopieZeile,
      S.fehler ? el('p', { class: 'form-error', text: S.fehler }) : null,
      el('div', { class: 'modal-actions stapel-knoepfe' }, [
        el('button', { type: 'button', class: 'btn', text: '‹ Zurück', onClick: () => { S.schritt = 1; S.k = Math.max(0, S.plaene.findIndex(Boolean)); maleTrennen(); } }),
        el('button', { type: 'button', class: 'btn btn-primary', 'data-stapel-ablegen': '', disabled: !bestaetigt || ohneOrdner, text: `Ablegen (${bestaetigt}) ›`, onClick: () => ablegenLos() }),
      ]),
    ]));
  }
  function karte(k, nr) {
    const setz = (teil) => { Object.assign(k, teil, { stimmt: false }); maleEinordnen(); };
    const feld = (name, label, eing) => el('label', {}, [el('span', { text: label }), eing]);
    const inp = (name, wert, art = 'text', bei) => { const i = el('input', { type: art, value: wert ?? '', 'data-feld': name, 'data-kein-mikro': '' }); i.addEventListener('change', () => bei(i.value)); return i; };
    const sel = el('select', { 'data-feld': 'art' }, [...new Set([k.art, ...BELEGARTEN])].map((b) => el('option', { value: b, ...(b === k.art ? { selected: true } : {}), text: b })));
    sel.addEventListener('change', () => setz({ art: sel.value }));
    return el('article', { class: `stapel-karte${k.stimmt ? ' stimmt' : ''}${belegUnsicher(k, k.sicher) ? ' unsicher' : ''}`, 'data-stapel-karte': String(nr + 1) }, [
      el('header', {}, [el('b', { text: `Beleg ${nr + 1}` }), el('small', { class: 'muted', text: ` · ${k.seiten.length} ${k.seiten.length === 1 ? 'Seite' : 'Seiten'}${S.plaene.filter(Boolean).length > 1 ? ` · ${k.quelle.name}` : ''}${k.sicher ? '' : ' · ohne Trennblatt getrennt'}` })]),
      el('div', { class: 'stapel-felder' }, [
        feld('name', 'Name', inp('name', k.name, 'text', (v) => setz({ name: nameSaeubern(v) }))),
        feld('datum', 'Datum', inp('datum', k.datum || '', 'date', (v) => setz({ datum: v || null }))),
        feld('betrag', 'Betrag (€)', inp('betrag', centText(k.betragCent), 'text', (v) => setz({ betragCent: textCent(v), betragHinweis: '' }))),
        feld('lieferant', 'Lieferant', inp('lieferant', k.lieferant, 'text', (v) => setz({ lieferant: v }))),
        feld('art', 'Art', sel),
      ]),
      k.betragHinweis ? el('p', { class: 'hint-error small', 'data-stapel-betrag': '', text: `Betrag bitte prüfen: ${k.betragHinweis}.` }) : null,
      k.konto ? el('p', { class: 'muted small', text: `Konto-Vorschlag: ${k.konto.nr} ${k.konto.name}` }) : null,
      el('div', { class: 'stapel-termine', 'data-stapel-termine': String(k.termine.length) }, k.termine.length ? k.termine.map((tm, ti) => el('div', { class: 'stapel-termin', 'data-stapel-termin': tm.datum }, [
        el('label', { class: 'check-row' }, [el('input', { type: 'checkbox', ...(tm.an ? { checked: true } : {}), onChange: (e) => { tm.an = e.target.checked; k.stimmt = false; maleEinordnen(); } }), el('span', { text: `${tm.titel}: ${deutsch(tm.datum)}` })]),
        inp('termin-' + ti, tm.datum, 'date', (v) => { tm.datum = v || tm.datum; k.stimmt = false; maleEinordnen(); }),
        el('q', { class: 'stapel-zitat', text: tm.zitat }),
        tm.an && !verbindlichkeitAusKarte(k, tm, k.name) ? el('small', { class: 'form-error', text: 'Für die Fälligkeit fehlen Lieferant, Datum oder Betrag.' }) : null,
      ])) : [el('small', { class: 'muted', text: 'Keine Fälligkeit erkannt.' })]),
      el('footer', {}, [el('button', { type: 'button', class: `btn btn-sm ${k.stimmt ? 'btn-primary' : ''}`, 'aria-pressed': String(k.stimmt), 'data-beleg-stimmt': String(nr + 1), text: k.stimmt ? '✓ Stimmt' : 'Stimmt', onClick: () => { k.stimmt = !k.stimmt; maleEinordnen(); } })]),
    ]);
  }

  // ---------- 4 Ablegen ----------
  async function ablegenLos() {
    const bestaetigt = S.karten.filter((k) => k.stimmt); if (!bestaetigt.length) return;
    S.schritt = 3; S.fehler = ''; schritteMalen();
    const stand = el('p', { class: 'stapel-stand', role: 'status', 'data-stapel-arbeit': '' });
    koerper.replaceChildren(el('section', { class: 'stapel-teil', 'data-stapel-schritt': 'ablegen' }, [stand]));
    const ergebnis = { belege: [], verbindlichkeiten: [], fehler: [], reste: [], kopien: null, stapel: new Map() };
    const lauf = 'st-' + Date.now().toString(36);
    try {
      // je Stapel einmal zerlegen – nur die bestätigten Teile
      const jeStapel = new Map();
      for (const k of bestaetigt) { const l = jeStapel.get(k.pi) || []; l.push(k); jeStapel.set(k.pi, l); }
      let nr = 0;
      for (const [pi, liste] of jeStapel) {
        const p = S.plaene[pi];
        stand.textContent = `Belege werden abgelegt … ${nr} von ${bestaetigt.length}`;
        const pdfs = await stapelTeilen(p.q.file, liste.map((k) => k.seiten), p.st.drehung);
        const merk = { name: p.q.name, am: new Date().toISOString(), belege: [], verbindlichkeiten: [], tresor: p.q.tresor || null };
        for (const [j, k] of liste.entries()) {
          try {
            const name = nameSaeubern(k.name || belegTeilName(p.q.name, k.ti + 1, k.von));
            const b = await saveBeleg(new File([pdfs[j].bytes], name, { type: 'application/pdf', lastModified: Date.now() }), { quelle: 'stapel', stapel: { name: p.q.name, teil: k.ti + 1, von: k.von, lauf, rest: pdfs[j].grund } });
            if (pdfs[j].grund) ergebnis.reste.push(name);
            if (k.text.trim()) await setBelegText(b.id, k.text);
            k.belegId = b.id; merk.belege.push(b.id); ergebnis.belege.push({ id: b.id, name });
            for (const tm of k.termine) {
              if (!tm.an) continue;
              const v = verbindlichkeitAusKarte(k, tm, name);
              if (!v) { ergebnis.fehler.push(`„${name}“: Fälligkeit ${deutsch(tm.datum)} nicht eingetragen – Lieferant, Datum oder Betrag fehlt.`); continue; }
              const r = await saveEingangsrechnung(v); merk.verbindlichkeiten.push(r.id); ergebnis.verbindlichkeiten.push(r.id);
            }
          } catch (e) { ergebnis.fehler.push(`„${k.name}“: ${e?.message || 'nicht abgelegt'}`); }
          nr++; stand.textContent = `Belege werden abgelegt … ${nr} von ${bestaetigt.length}`;
        }
        const alle = abgelegteStapel(); alle[p.q.key] = merk; schreiben(ABGELEGT_SCHLUESSEL, alle); ergebnis.stapel.set(p.q.key, merk);
        // ganz abgelegt: Eingang des Tresors vermerken, gemerkte Seiten freigeben
        if (liste.length === p.teile.length) {
          if (p.q.tresor) { try { await window.BLPNative.tresor.markieren(p.q.tresor.fach, p.q.tresor.id); } catch { /* Vermerk ist Beiwerk */ } }
          await stapelVergessen(p.q.file).catch(() => undefined);
        }
      }
      if (S.kopie.an) {
        stand.textContent = 'Lesbare Kopien werden gespeichert …';
        ergebnis.kopien = await kopienSchreiben(bestaetigt.filter((k) => k.belegId), ergebnis.fehler);
      }
    } catch (e) { ergebnis.fehler.push(e?.message || 'Ablegen nicht möglich.'); }
    if (typeof window !== 'undefined') window.__stapelErgebnis = { belege: ergebnis.belege, verbindlichkeiten: ergebnis.verbindlichkeiten, fehler: ergebnis.fehler, reste: ergebnis.reste, kopien: ergebnis.kopien }; // Probe
    S.ergebnis = ergebnis; maleErgebnis();
  }
  function maleErgebnis() {
    const r = S.ergebnis, nb = r.belege.length, nv = r.verbindlichkeiten.length;
    const offenRest = S.karten.length - S.karten.filter((k) => k.belegId).length;
    koerper.replaceChildren(el('section', { class: 'stapel-teil', 'data-stapel-schritt': 'ablegen' }, [
      el('p', { class: 'stapel-ergebnis', 'data-stapel-ergebnis': String(nb), text: `${nb} ${nb === 1 ? 'Beleg' : 'Belege'} abgelegt, ${nv} ${nv === 1 ? 'Fälligkeit' : 'Fälligkeiten'} eingetragen.` }),
      el('ul', { class: 'stapel-liste' }, r.belege.map((b) => el('li', { class: 'stapel-zeile-text', text: b.name }))),
      r.kopien ? el('p', { class: 'stapel-unterzeile', 'data-stapel-kopien': String(r.kopien.namen.length), text: `${r.kopien.namen.length} lesbare ${r.kopien.namen.length === 1 ? 'Kopie' : 'Kopien'}${r.kopien.ordner ? ` in „${r.kopien.ordner}“` : ''}${r.kopien.namen.length ? `: ${r.kopien.namen.slice(0, 3).join(', ')}${r.kopien.namen.length > 3 ? ' …' : ''}` : ''}` }) : null,
      ...r.fehler.map((f) => el('p', { class: 'form-error', text: f })),
      ...r.reste.map((n) => el('p', { class: 'form-error', 'data-stapel-rest': '', text: REST_SATZ(n) })),
      offenRest > 0 ? el('p', { class: 'stapel-unterzeile', text: `${offenRest} nicht bestätigte ${offenRest === 1 ? 'Beleg wurde' : 'Belege wurden'} nicht abgelegt.` }) : null,
      el('div', { class: 'modal-actions' }, [
        r.belege.length ? el('button', { type: 'button', class: 'btn', 'data-stapel-ergebnis-zurueck': '', text: 'Zurückholen', onClick: async () => {
          const meldung = []; for (const key of r.stapel.keys()) meldung.push(await zurueckholen(key, { fragen: false }));
          S.karten.forEach((k) => { k.belegId = null; k.stimmt = false; }); S.ergebnis = null; S.hinweis = meldung.join(' '); S.schritt = 2; maleEinordnen(); } }) : null,
        el('button', { type: 'button', class: 'btn btn-primary', 'data-stapel-fertig': '', text: 'Fertig', onClick: () => { if (job) { job = null; melden(); } zu(); } }),
      ]),
    ]));
  }

  // Start: fertiger Hintergrund-Lauf → gleich Schritt 2; sonst Wählen (und neue PDFs im Tresor-Eingang von selbst lesen)
  if (job && !job.laeuft && job.fertig) zuTrennen();
  else {
    maleWaehlen();
    eingangPdfs().then((liste) => {
      eingang = liste;
      const neu = liste.filter((x) => !abgelegteStapel()[`e|${x.eintrag.id}`] && !(job && job.quellen.some((q) => q.key === `e|${x.eintrag.id}`)));
      if (neu.length && S.schritt === 0) eingangStarten(neu);
      maleWaehlen();
    });
  }
  return { zu };
}

// ================= Zurückholen =================
/** Nimmt die Ablage eines Stapels zurück: ungebuchte Teile und ihre Fälligkeiten werden entfernt, der Stapel kann neu geprüft werden.
 *  Gebuchte Belege bleiben (GoBD) und werden genannt. Das Original (Datei, Tresor-Eingang) war nie verändert. */
export async function zurueckholen(key, { fragen = true } = {}) {
  const alle = abgelegteStapel(), m = alle[key]; if (!m) return '';
  if (fragen && typeof confirm === 'function' && !confirm(`„${m.name}“ zurückholen? Die ${m.belege.length} abgelegten Belege daraus werden wieder entfernt (gebuchte bleiben).`)) return '';
  const belege = await listBelege().catch(() => []);
  let weg = 0, bleiben = 0;
  for (const id of m.belege) { const b = belege.find((x) => x.id === id); if (!b) continue; if (b.buchungId) { bleiben++; continue; } await deleteBeleg(id); weg++; }
  for (const id of m.verbindlichkeiten || []) await deleteEingangsrechnung(id).catch(() => undefined);
  delete alle[key]; schreiben(ABGELEGT_SCHLUESSEL, alle);
  return `„${m.name}“ zurückgeholt: ${weg} ${weg === 1 ? 'Beleg' : 'Belege'} entfernt${bleiben ? `, ${bleiben} gebucht – bleiben` : ''}. Der Stapel lässt sich neu prüfen.`;
}

// ================= Trennblatt, lesbare Kopie =================
async function trennblattDrucken() {
  const url = new URL('assets/trennblatt-bookledgerpro.pdf', document.baseURI).href;
  if (window.BLPNative && window.BLPNative.speichern) { try { await window.BLPNative.speichern(url, 'Trennblatt BookLedgerPro.pdf'); return; } catch { /* unten öffnen */ } }
  window.open(url, '_blank', 'noopener');
}
let _ordner = null;
const ORDNER_DB = 'blpr-lesbare-kopie';
async function ordnerMerken(h) {
  try { await new Promise((ok) => { const r = indexedDB.open(ORDNER_DB, 1); r.onupgradeneeded = () => r.result.createObjectStore('o'); r.onsuccess = () => { try { const t = r.result.transaction('o', 'readwrite'); t.objectStore('o').put(h, 'ordner'); t.oncomplete = () => { r.result.close(); ok(); }; t.onerror = () => ok(); } catch { r.result.close(); ok(); } }; r.onerror = () => ok(); }); } catch { /* nur Sitzung */ }
}
async function ordnerLaden() {
  try { return await new Promise((ok) => { const r = indexedDB.open(ORDNER_DB, 1); r.onupgradeneeded = () => r.result.createObjectStore('o'); r.onsuccess = () => { const g = r.result.transaction('o').objectStore('o').get('ordner'); g.onsuccess = () => { r.result.close(); ok(g.result || null); }; g.onerror = () => ok(null); }; r.onerror = () => ok(null); }); } catch { return null; }
}
export async function kopieOrdnerWaehlen() {
  const h = await window.showDirectoryPicker({ id: 'blpr-lesbare-kopie', mode: 'readwrite' });
  _ordner = h; await ordnerMerken(h);
  const w = { ...kopieWahlLesen(), an: true, ordner: h.name }; kopieWahlSchreiben(w); return w;
}
async function kopieOrdnerOeffnen() {
  if (_ordner) return _ordner;
  const h = await ordnerLaden(); if (!h) return null;
  try { if (h.queryPermission && await h.queryPermission({ mode: 'readwrite' }) !== 'granted' && await h.requestPermission({ mode: 'readwrite' }) !== 'granted') return null; } catch { return null; }
  return (_ordner = h);
}
/** Lesbare Kopien schreiben: gemerkter Ordner (Browser mit Ordnerwahl), sonst je Datei „Speichern unter“ (App) bzw. Herunterladen. */
async function kopienSchreiben(karten, fehler) {
  const lib = await pdfLibLaden(), wahl = kopieWahlLesen(), namen = [];
  const ordner = typeof window.showDirectoryPicker === 'function' ? await kopieOrdnerOeffnen() : null;
  if (typeof window.showDirectoryPicker === 'function' && !ordner) { fehler.push(`Lesbare Kopien: der Ordner „${wahl.ordner || '?'}“ ist gerade nicht erreichbar – bitte neu wählen. In BookLedgerPro ist alles abgelegt.`); return { ordner: wahl.ordner, namen }; }
  const belegt = new Set();
  if (ordner) { try { for await (const [n] of ordner.entries()) belegt.add(n); } catch { /* nur innerhalb dieses Laufs eindeutig */ } }
  for (const k of karten) {
    try {
      const p = S_plaene(k);
      const { bytes: roh, grund: rest } = (await stapelTeilen(p.file, [k.seiten], p.drehung))[0];
      const zeilen = k.seiten.map((i) => (p.analyse.seiten[i]?.ocr ? p.analyse.seiten[i].zeilen : null));
      let bytes = await lesbareKopie(roh, { datum: k.datum, absender: k.lieferant, titel: k.art === 'Sonstiges' ? k.name.replace(/\.pdf$/i, '') : k.art, art: k.art,
        stichwoerter: [k.rechnungsnr, ...k.termine.filter((t) => t.an).map((t) => `Fällig ${deutsch(t.datum)}`)].filter(Boolean), scan: new Date(k.scan), uhrzeit: wahl.uhrzeit }, zeilen, lib);
      const d = await lib.PDFDocument.load(bytes, { updateMetadata: false }); d.setProducer('BookLedgerPro'); d.setCreator('BookLedgerPro · lesbare Kopie'); bytes = await d.save({ useObjectStreams: false });
      if (rest || window.WFPPdfRein.grundVon(bytes) !== '') fehler.push(REST_SATZ(k.name));
      const name = eindeutigerName(nameSaeubern(lesbarName({ datum: k.datum, absender: k.lieferant, titel: k.art === 'Sonstiges' ? '' : k.art, scan: new Date(k.scan), uhrzeit: wahl.uhrzeit })), belegt); belegt.add(name);
      if (ordner) { const h = await ordner.getFileHandle(name, { create: true }); const w = await h.createWritable(); await w.write(bytes); await w.close(); }
      else {
        const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
        try { if (window.BLPNative && window.BLPNative.speichern) await window.BLPNative.speichern(url, name); else { const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); } }
        finally { setTimeout(() => URL.revokeObjectURL(url), 30000); }
      }
      namen.push(name);
    } catch (e) { fehler.push(`Lesbare Kopie „${k.name}“: ${e?.message || 'nicht gespeichert'}`); }
  }
  if (typeof window !== 'undefined') window.__lesbareKopien = namen; // Probe
  return { ordner: ordner ? ordner.name : null, namen };
}
const REST_SATZ = (name) => `„${name}“: In dieser Datei können unsichtbar noch Teile anderer Seiten des Stapels stecken. Nur weitergeben, wenn das in Ordnung ist.`;
const S_plaene = (k) => ({ file: k.quelle.file, drehung: k._drehung || {}, analyse: k._analyse });
