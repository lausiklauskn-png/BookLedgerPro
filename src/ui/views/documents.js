// src/ui/views/documents.js — Belege: Upload/Foto/Scanner/PDF (verschlüsselt),
// Texterkennung über Google Vision (EU), Kontierung über Mistral (EU, mit
// On-Device-Heuristik-Fallback). Respektiert den KI-Autonomie-Schalter.

import { el, mount } from '../dom.js';
import { t, tOpt } from '../i18n.js';
import { formatEuro } from '../../domain/money.js';
import { pickFile, pickFiles, formatBytes, readFileText, readFileBytes } from '../../core/files.js';
import { parseEingangsrechnung, eingangsrechnungExtraktion } from '../../domain/erechnungLesen.js';
import { extrahiereZugferdXml, kostPflichtfelder } from '../../domain/zugferd.js';
import { parseBankauszug, umsatzExtraktion, pruefeBankauszug } from '../../domain/bankimport.js';
import { leseAuszugText } from '../../domain/auszugText.js';
import { validiereBankauszug } from '../../domain/bankschema.js';
import { errateCsv, leseBankCsv, passtEinstellung, pruefeZuordnung, textAusBytes, istCsvText, DATUMSFORMEN } from '../../domain/bankCsv.js';
import { xlsxZeilen } from '../../domain/xlsxZeilen.js';
import { PM_BANK, istPortemonnaieMonat, lesePortemonnaieMonat, monatsEntwuerfe } from '../../domain/portemonnaieImport.js';
import { istSteuermappe } from '../../domain/steuermappe.js';
import { steuermappeAnnehmen, ergebnisText } from './steuer.js';
import { offenePosten, findeOffenePosten, findeKandidaten, zahlungsBuchungZeilen, findeSammelzuordnung, verteileSammelzahlung, sammelBuchungZeilen } from '../../domain/zahlungsabgleich.js';
import { skontoEntwurf } from '../../domain/skonto.js';
import { offeneVerbindlichkeiten, eingangsrechnungZeilen, extraktionZuEingangsrechnung, validateEingangsrechnung } from '../../domain/payables.js';
import { saveEingangsrechnung, listEingangsrechnungen, zahlungHinzufuegen } from '../../domain/payables-store.js';
import { listAuftraege, listKunden, auftragZahlungHinzufuegen } from '../../domain/crm-store.js';
import { loadAccounts, saveEntwurf } from '../../domain/store.js';
import { schonGebucht } from '../../domain/portemonnaie.js';
import { extractFromText } from '../../ai/extract.js';
import { categorize as categorizeAI, sendeVorbereitet } from '../../ai/mistral.js';
import { vorbereiten, verdeckeText, zurueck } from '../../ai/kiTor.js';
import { maskierungsBericht } from '../../ai/pseudonym.js';
import { ocr } from '../../ai/vision.js';
import { isOcrAktiv, getAiConfig, isMistralConfigured } from '../../ai/aiConfig.js';
import { belegKontierung } from '../../ai/belegRichter.js';
import { buildVorschlag } from '../../ai/suggest.js';
import { begruendeBuchung } from '../../ai/berater.js';
import { onDeviceBegruendung } from '../../domain/rechtsregeln.js';
import { saveBeleg, listBelege, deleteBeleg, getBelegBytes, getOriginalBytes, bytesToBase64, linkBeleg, aufbewahrungBis, istAufbewahrungspflichtig } from '../../domain/documents.js';
import { setBelegText, getBelegText, setBelegVektoren, getBelegVektoren } from '../../domain/documents.js';
import { setBelegPositionen, getBelegPositionen } from '../../domain/documents.js';
import { parseEml, mailAlsText, mailBelegName, absenderName, istMailDatei, MAIL_TYP } from '../../domain/mailEml.js';
import { belegPositionen } from '../../domain/belegPositionen.js';
import { angebotMarkeLesen } from '../../domain/workflowPdfRundlauf.js';
import { listAngebote, setzeAngebotVerweise } from '../../domain/angebote-store.js';
import { suchFrage, frageTreffer, vorbereitet, brauchtBedeutung, ausschnitt, zerlegen, besteNaehe, bedeutungsRang, kombiniere, brauchtVektoren, gleichesModell, eintragText, ZERLEGUNG, belegeFuerFrage, frageNachrichten, antwortTeile, FRAGE_TEXT_MAX } from '../../domain/belegsuche.js';
import { listBuchungen } from '../../domain/store.js';
import { modellHolen } from '../modellFrage.js';
import { loadEmbedder, modellStand, mitFristen, mitWachfrist, FRISTEN, ZEIT } from '../../sbkim/embed.js';
import { getSettings, navigate, updateSettings } from '../../state.js';
import { zeigeFeature, FEATURE } from '../../domain/nutzungsmodus.js';
import { emptyState } from '../empty.js';
import { icon } from '../icons.js';
import { gebenKnopf, gebenInApp } from '../proAppGeben.js';
import { belegVorschau } from '../belegVorschau.js';
import { betragDurchsicht } from '../betragDurchsicht.js';
import { belegGruppen, PRUEF_SYMBOL, gruppeZu, gruppeUmschalten, alleZu, alleAuf } from '../../domain/belegListe.js';
import { testMarke } from '../testmarke.js';
import { namenVorschlagBox } from '../namensvorschlag.js';
import { pruefStandVon, ungepruefte, belegDateienWaehlen, belegTyp, kiAnweisungZeilen, textNachWahl, ohneZeilen, PRUEF_STAND } from '../../domain/kiReinigung.js';
import { pruefeBeleg, pruefBericht, kiVermerke, vermerkeKiEntfernt, pruefKern, prueferMail } from '../../domain/belegPruefung.js';
import { belegFuersKi, pdfKopf, pdfTextebene } from '../../ai/kiVorbereitung.js';
import { herkunftVon, istEigenerScan, textebeneReicht, workflowScanAdresse, istAndroid } from '../../domain/workflowPdf.js';
import { geteilteDateienHolen } from '../../domain/teilenEmpfang.js';
import { pruefberichtZeigen, ungeprueftHalt, auffaelligHalt, kiReinigungHalt, textHalt, drehkreis, arbeitsAnzeige } from '../belegDialoge.js';
import { fotoZuScan } from '../../core/scanPdf.js';
import { scannen } from '../scanner.js';
import { platzPlan, mb } from '../../domain/importPlatz.js';
import { proMerkmale, proHash, proBelegKennung } from '../../domain/proUebergabe.js';
import { fileGet, getActiveDbName } from '../../core/db.js';
import { getSessionKey } from '../../core/vault.js';

let _host = null;
let _idx = {};
// Der Text der Schnellerfassung überlebt ein Neuzeichnen: ein Tipp auf einen Namensvorschlag
// speichert die Einstellungen, und die Ansicht wird neu gebaut (gefunden von smoke_handnamen).
let _schnellText = '';

// Transparenz-Bauteil: zeigt bei aktivem Datenschutz-Modus, was an die KI ging.
// Liefert null, wenn der Modus aus ist oder nichts maskiert wurde. Browser-UI.
async function pseudonymBadge(quelltext) {
  if (!quelltext) return null;
  let pseudo, map;
  try { ({ text: pseudo, map } = await verdeckeText(quelltext)); } catch { return null; }   // nicht sicher verdeckt: es ging nichts hinaus
  const bericht = maskierungsBericht(map);
  if (!bericht.gesamt) return null;
  const proTyp = Object.entries(bericht.proTyp)
    .map(([typ, n]) => `${n}× ${tOpt('pseudonym.typ.' + typ) || typ}`).join(', ');
  return el('details', { class: 'hinweis pseudonym-info' }, [
    el('summary', { class: 'small', text: `🛡 ${t('pseudonym.badge').replace('{n}', String(bericht.gesamt))} (${proTyp})` }),
    el('p', { class: 'muted small', text: t('pseudonym.previewHint') }),
    el('pre', { class: 'mono small pseudonym-preview', text: pseudo }),
  ]);
}

// Übergabe aus Androids Teilen-Liste oder „Öffnen mit" (Klaus 2026-10-26): die Shell merkt beim Start den
// Parameter ./?geteilt=… bzw. die Dateien aus launchQueue; die Belegseite holt sie beim Öffnen ab.
let _geteilt = null;      // '1' | '0' | 'fehler' | null
let _geteiltDateien = []; // aus launchQueue („Öffnen mit")
export function merkeGeteilt(param) { _geteilt = param; }
export function merkeGeteilteDateien(files) { _geteiltDateien = Array.from(files || []); }

let _seitenEinfuegen = false;
export async function mountDocuments(host) {
  _host = host;
  if (!_seitenEinfuegen && typeof document !== 'undefined') {
    _seitenEinfuegen = true;
    document.addEventListener('paste', (e) => {
      if (!_host || !_host.querySelector('.belege-ansicht') || !document.contains(_host)) return;
      const ziel = e.target;
      if (ziel && ziel.closest && ziel.closest('input, textarea, select, [contenteditable="true"], .modal, [role="dialog"]')) return;
      if (belegeAnnehmen(zwischenablageDateien(e.clipboardData))) e.preventDefault();
    });
  }
  const konten = await loadAccounts();
  _idx = {};
  for (const k of konten) _idx[k.nummer] = k;
  await repaint();
  await geteiltesAbholen();
}

// Geteilte Dateien aus dem Vorrat des Workers holen und einlesen — nie still: kam nichts an, steht es da.
async function geteiltesAbholen() {
  const g = _geteilt; _geteilt = null;
  const direkt = _geteiltDateien; _geteiltDateien = [];
  if (g === null && !direkt.length) return;
  let files = direkt;
  if (g !== null) {
    if (g === 'fehler') { _importStatus = { text: t('docs.teilenFehler') }; await repaint(); return; }
    files = files.concat(await geteilteDateienHolen());
  }
  if (!files.length) { _importStatus = { text: t('docs.teilenNichts') }; await repaint(); return; }
  await dateienEinlesen(files, { quelle: 'teilen' });
}

async function repaint(extra) {
  const [belege, visionBereit] = await Promise.all([listBelege(), isOcrAktiv().catch(() => false)]);
  // Befund Tablet 2026-10-29 abends (Klaus: „ich füge oben ein Objekt ein … und ich sehe unten erst das Ergebnis“): alle Knöpfe
  // oben in EINER Leiste, darunter die Ablagefläche und die Meldung, gleich darunter die Belege. Text erfassen, E-Rechnung und
  // Bankauszug gehen erst auf Knopfdruck auf (ein Bereich unter der Leiste); der Archiv-Kasten steht unter der Liste.
  const ansicht = el('section', { class: 'view belege-ansicht' }, [
    el('h1', { text: t('docs.title') }),
    neuImTresorHinweis(),
    betragDurchsicht(belege),
    belegWerkzeuge(),
    extra || null,
    belegSuche(belege),
    belegListe(belege, visionBereit),
    archivKarte(),
  ]);
  mount(_host, ansicht);
  // Der eben angekommene Beleg ist markiert und ins Bild gerollt (einmal je Einlesen).
  if (_neuRollen) {
    _neuRollen = false;
    const z = _host.querySelector('.beleg-neu');
    if (z && z.scrollIntoView) z.scrollIntoView({ block: 'nearest' });
  }
  // Strichgrafiken statt Emojis (Leitfaden § 5) — auch in später gezeichneten Teilen (Suchtreffer, Meldungen).
  // Neue Belege in die Bedeutungssuche aufnehmen (Klaus 2026-12-25, wählbar): „Selbst“ (ab Werk) wartet immer auf „Einordnen“,
  // „Automatisch“ holt sie still im Hintergrund nach.
  if (getSettings().bedeutungssuche === 'an') { if (vonSelbst()) setTimeout(() => stillEinordnen().catch(() => {}), 0); else einordnenAnbieten(belege); }
}
const vonSelbst = () => getSettings().bedeutungssuche === 'an' && getSettings().bedeutungEinordnen === 'auto';
let _neu = new Set(), _neuRollen = false;   // eben eingelesene Belege: markiert, der erste ins Bild gerollt

// „Selbst einordnen“: die Zeile nennt, was noch fehlt, und bietet „Einordnen“ an.
function einordnenAnbieten(belege) {
  const ziel = document.querySelector('[data-einordnen-platz]');
  if (!ziel || _ordnet) return;
  ziel.replaceChildren();
  lageSagen(belege);
}
/** laden: true = der Knopf nennt selbst die 118 MB; sonst rechnet er nur mit dem Modell, das schon da ist, und fragt, wenn es fehlt. */
function einordnenKnopf(text, { laden = false } = {}) {
  const ziel = document.querySelector('[data-einordnen-platz]'); if (!ziel) return;
  ziel.replaceChildren(el('button', { class: 'btn btn-sm btn-primary', type: 'button', 'data-einordnen': '', text, onClick: () => {
    ziel.replaceChildren(); bedeutungStarten(undefined, { laden }).then(() => neuSuchen()).catch(() => {});
  } }));
}

// 1 · „Neu im Tresorordner“ (Klaus 2026-10-28, nur Pro-App): eine Zeile über den Belegen, wenn andere Pro-Apps etwas
// hineingelegt haben, das noch nicht übernommen ist. Der Platz bleibt leer, bis die Zahl da ist (kein Springen ohne Grund).
function neuImTresorHinweis() {
  if (typeof window === 'undefined' || !window.BLPNative || !window.BLPNative.tresor) return null;
  const platz = el('div', { 'data-belege-tresor-neu': '' });
  // Klaus 2026-11-09: Belege aus dem Eingang (Workflow PDF Pro, Private Brain Pro …) mit einem Tipp oder von selbst übernehmen.
  (async () => {
    const m = await import('./tresorordner.js');
    const auto = await m.eingangAutomatisch();
    if (auto) {
      // Die Liste neu zeichnen (die neuen Belege stehen oben) und kurz sagen, was passiert ist.
      const { toast } = await import('../scanner.js');
      toast(t('tresor.eingangAutoFertig').replace('{n}', String(auto)));
      if (platz.isConnected) navigate('documents');
      return;
    }
    const eingang = await m.eingangNeu();
    const n = await m.neuImTresorordner();
    if (!platz.isConnected) return;
    const zeilen = [];
    if (eingang.length) {
      const quellen = [...new Set(eingang.map((x) => m.quelleName(x.eintrag)).filter(Boolean))].join(', ');
      zeilen.push(el('div', { class: 'card btn-row', role: 'status', 'data-belege-eingang': String(eingang.length) }, [
        el('span', { text: t(quellen ? 'tresor.eingangNeuVon' : 'tresor.eingangNeu').replace('{n}', String(eingang.length)).replace('{von}', quellen) }),
        el('button', { class: 'btn btn-primary', text: t('tresor.eingangUebernehmen'), 'data-belege-eingang-uebernehmen': '', onClick: async (ev) => {
          ev.currentTarget.disabled = true;
          try { await m.eingangUebernehmen(); navigate('documents'); }
          catch (e) { ev.currentTarget.disabled = false; ev.currentTarget.after(el('span', { class: 'small hint-error', text: String((e && e.message) || e) })); }
        } }),
      ]));
    }
    const rest = n - eingang.length;
    if (rest > 0) zeilen.push(el('div', { class: 'card btn-row', role: 'status' }, [
      el('span', { text: t('tresor.neuHinweis').replace('{n}', String(rest)) }),
      el('button', { class: 'btn', text: t('tresor.neuZeigen'), 'data-belege-tresor-zeigen': '', onClick: () => navigate('tresorordner') }),
    ]));
    platz.replaceChildren(...zeilen);
  })().catch(() => {});
  return platz;
}

// ---- Schnellerfassung aus Text ---------------------------------------------

// Bild oder PDF (eingefügt, hineingezogen, aus der Zwischenablage) → Beleg. Namenlose Zwischenablage-Bilder („image.png“)
// bekommen Datum und Uhrzeit. Text bleibt Text. Derselbe Weg wie „Belege hochladen“ (Platzfrage, verschlüsselt).
function belegDateien(liste) {
  const stempel = new Date().toISOString().slice(0, 16).replace('T', ' ').replace(':', '-');
  return Array.from(liste || []).filter((f) => f && f.size > 0 && /^(image\/|application\/pdf$)/.test(f.type || ''))
    .map((f, i) => (!f.name || /^image\.\w+$/i.test(f.name)
      ? new File([f], 'Eingefügt ' + stempel + (i ? '-' + (i + 1) : '') + '.' + ((f.type.split('/')[1] || 'png').replace('jpeg', 'jpg')), { type: f.type })
      : f));
}
function belegeAnnehmen(liste) {
  const fs = belegDateien(liste);
  if (!fs.length) return false;
  if (typeof window !== 'undefined') window.__blpSchnellDatei = fs.map((f) => f.name);   // Probe
  dateienEinlesen(fs, { quelle: 'einfuegen' }).catch(() => {});
  return true;
}
const mitDateien = (e) => !!(e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') >= 0);
const zwischenablageDateien = (cd) => (cd && cd.files && cd.files.length ? cd.files
  : Array.from((cd && cd.items) || []).filter((x) => x.kind === 'file').map((x) => x.getAsFile()).filter(Boolean));

function schnellerfassung() {
  const ta = el('textarea', { class: 'beleg-text', placeholder: t('docs.pastePlaceholder'), rows: '5' });
  const out = el('div', { class: 'vorschlag-slot' });
  // Namensvorschläge wie im Sende-Prüfer: VOR dem Senden, beim Tippen (verdecken erst nach einem Tipp).
  const namen = namenVorschlagBox(() => ta.value);
  let warte = null;
  ta.value = _schnellText;
  ta.addEventListener('input', () => { _schnellText = ta.value; clearTimeout(warte); warte = setTimeout(namen.aktualisiere, 400); });
  if (_schnellText) setTimeout(namen.aktualisiere, 0);
  // Befund Tablet 2026-10-29 (Klaus: „da müssen auch Bilder eingefügt werden können“): ein Bild oder PDF, eingefügt oder
  // hineingezogen (Galerie, Bildprogramm, Dateien-App), wird ein Beleg — derselbe Weg wie „Mehrere Belege hochladen“
  // (Prüfung, Platzfrage, verschlüsselt). Text bleibt Text. Namenlose Zwischenablage-Bilder („image.png“) bekommen Datum und Uhrzeit.
  ta.addEventListener('paste', (e) => { e.stopPropagation(); if (belegeAnnehmen(zwischenablageDateien(e.clipboardData))) e.preventDefault(); });
  ta.addEventListener('dragover', (e) => { if (mitDateien(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; ta.classList.add('ablage-aktiv'); } });
  ta.addEventListener('dragleave', () => ta.classList.remove('ablage-aktiv'));
  ta.addEventListener('drop', (e) => { ta.classList.remove('ablage-aktiv'); if (mitDateien(e) && belegeAnnehmen(e.dataTransfer.files)) { e.preventDefault(); e.stopPropagation(); } });
  const btn = el('button', {
    class: 'btn btn-primary', text: t('docs.analyze'),
    onClick: async () => {
      out.replaceChildren();
      const ex = extractFromText(ta.value);
      const frei = await kiTextFreigabe(ta.value);
      const kat = await categorizeAI(frei.kiText, _idx, { nurLokal: frei.nurLokal, eigenerName: getSettings().firma?.name });
      const res = buildVorschlag(ex, kat, _idx, { kleinunternehmer: getSettings().kleinunternehmer });
      if (!res.ok) { out.appendChild(el('p', { class: 'form-error', text: res.fehler })); return; }
      if (frei.hinweis) out.appendChild(el('p', { class: 'hinweis small', text: frei.hinweis }));
      out.appendChild(await vorschlagKarte(res.vorschlag, null, frei.kiText));
    },
  });
  return werkzeugFenster('text', t('docs.quickEntry'), t('docs.quickHint'), [
    ta,
    namen.box,
    el('div', { class: 'btn-row' }, [btn]),
    out,
  ]);
}

// Ein Bereich unter der Knopfleiste (Text erfassen, E-Rechnung, Bankauszug): Titel, ⓘ, „Schließen“. Immer nur einer offen.
function werkzeugFenster(art, titel, hinweis, teile) {
  return el('div', { class: 'card werkzeug-fenster', 'data-werkzeug-fenster': art }, [
    el('div', { class: 'werkzeug-kopf' }, [
      el('h2', { class: 'card-title', text: titel }),
      el('button', { class: 'btn btn-sm werkzeug-zu', type: 'button', 'data-werkzeug-zu': '', text: t('common.close'), onClick: () => werkzeugOeffnen(null) }),
    ]),
    el('p', { class: 'muted small', text: hinweis }),
    ...teile,
  ]);
}

// ---- Vorschlag-Karte (respektiert Autonomie) -------------------------------

async function vorschlagKarte(vorschlag, belegId, quelltext) {
  const autonomy = getSettings().aiAutonomy; // suggest | draft | auto
  const kleinunternehmer = getSettings().kleinunternehmer;
  const sachK = _idx[vorschlag.sachkonto], gegenK = _idx[vorschlag.gegenkonto];
  const kontierung = `${vorschlag.sachkonto} ${sachK ? sachK.name : ''} / Gegenkonto ${vorschlag.gegenkonto} ${gegenK ? gegenK.name : ''}`.replace(/\s+/g, ' ').trim();
  const beraterKontext = { beschreibung: vorschlag.beschreibung, konto: vorschlag.sachkonto, kontoName: sachK ? sachK.name : '', kontierung, text: quelltext || '', kleinunternehmer };
  const zeilenTxt = vorschlag.zeilen.map((z) =>
    el('div', { class: 'mono small', text: `${z.seite}  ${z.konto}  ${formatEuro(z.betrag)}` }));

  const card = el('div', { class: 'card vorschlag' }, [
    el('div', { class: 'vorschlag-head' }, [
      el('strong', { text: t('docs.proposal') }),
      el('span', { class: 'badge badge-entwurf', text: `${t('docs.confidence')} ${(vorschlag.confidence * 100).toFixed(0)} %` }),
    ]),
    el('div', { class: 'muted small', text: `${vorschlag.datum} · ${vorschlag.beschreibung}` }),
    el('div', { class: 'vorschlag-zeilen' }, zeilenTxt),
  ]);

  // Nicht-blockierende Hinweise (USt vergessen, Zukunftsdatum …) — Spielraum.
  const warnungen = vorschlag.warnungen || [];
  if (warnungen.length) {
    card.appendChild(el('div', { class: 'hinweis' }, [
      el('strong', { class: 'small', text: t('docs.hints') }),
      el('ul', { class: 'hinweis-liste' }, warnungen.map((w) => el('li', { class: 'small', text: w }))),
    ]));
  }

  // Transparenz: zeigt, welche/wie viele Identifikatoren bei aktivem Datenschutz-Modus
  // an die EU-KI maskiert gesendet wurden (deterministisch dieselbe Maskierung wie der
  // tatsächliche Versand in mistral.categorize). Klartext nur lokal in der Vorschau.
  const transparenz = vorschlag.kiGesendet ? await pseudonymBadge(quelltext) : null;   // ohne Schlüssel ging nichts hinaus
  if (transparenz) card.appendChild(transparenz);
  // Namen, die im Text stehen, aber noch nicht verdeckt werden — für den nächsten Versand.
  if (quelltext) { const nv = namenVorschlagBox(() => quelltext); card.appendChild(nv.box); await nv.aktualisiere(); }

  // Begründung/Notiz mit §-Bezug: on-device vorbefüllt (rein, kein Netz), per
  // Knopf über die KI (Mistral EU, opt-in) verfeinerbar. Wird mit dem Entwurf gespeichert.
  const fBegruendung = el('textarea', { class: 'beleg-text', rows: '2', placeholder: t('journal.begruendungPlaceholder') });
  fBegruendung.value = onDeviceBegruendung(beraterKontext);
  const beraterStatus = el('span', { class: 'muted small' });
  const beraterBtn = el('button', {
    class: 'btn btn-sm', type: 'button', text: t('journal.aiReason'),
    onClick: async () => {
      beraterStatus.textContent = '…';
      try {
        const r = await begruendeBuchung(beraterKontext);
        fBegruendung.value = r.text;
        beraterStatus.textContent = r.quelle === 'mistral' ? t('journal.aiReasonMistral') : t('journal.aiReasonLocal');
      } catch (e) { beraterStatus.textContent = String(e.message || e); }
    },
  });
  card.appendChild(el('label', { class: 'field' }, [el('span', { text: t('journal.begruendung') }), fBegruendung]));
  card.appendChild(el('div', { class: 'btn-row' }, [beraterBtn, beraterStatus]));

  // Konto-Vorschlag über den SBKIM-Richter (Beleg-OCR → Embedding → Vorfilter + Richter).
  // Opt-in (Modell/Netz), fail-soft, rein informativ — ändert die Buchung NICHT automatisch.
  if (quelltext) card.appendChild(sbkimRichterBlock(quelltext));

  const status = el('p', { class: 'muted small' });
  async function uebernehmen() {
    // belegRef geht in die Buchung (GoBD-Belegprinzip, Teil der Hash-Kette);
    // buchungId verlinkt zusätzlich rückwärts den Beleg.
    const entwurf = await saveEntwurf({ datum: vorschlag.datum, beschreibung: vorschlag.beschreibung, begruendung: fBegruendung.value.trim(), zeilen: vorschlag.zeilen, belegRef: belegId || null });
    if (!belegId) _schnellText = '';   // gebucht: die Schnellerfassung beginnt leer
    if (belegId) await linkBeleg(belegId, entwurf.id);
    status.textContent = t('docs.draftCreated');
    return entwurf;
  }

  // Ein unsicher gelesener Betrag legt nie von selbst einen Entwurf an (28.12.2026): erst der Tipp.
  if (autonomy === 'suggest' || vorschlag.betragUnsicher) {
    card.appendChild(el('div', { class: 'btn-row' }, [
      el('button', { class: 'btn btn-primary btn-sm', text: t('docs.accept'), onClick: async (e) => { e.target.setAttribute('disabled', ''); await uebernehmen(); } }),
    ]));
  } else {
    await uebernehmen();
    status.textContent = autonomy === 'auto' ? t('docs.autoDraft') : t('docs.draftCreated');
  }
  card.appendChild(status);
  card.appendChild(el('p', { class: 'muted small', text: t('docs.postManual') }));
  return card;
}

// ---- SBKIM-Richter: Konto-Vorschlag aus dem Belegtext ----------------------
// Schließt die Kette Beleg-OCR → semantische Anfrage → On-Device-Einbettung →
// SBKIM-Vorfilter + Richter (Mistral EU, opt-in, fail-soft) → SKR03-Konten.
// Opt-in wie die SBKIM-Suche: erst beim Klick wird das Embedding-Modell (einmalig,
// rund 118 MB, nach Rückfrage) geladen; der Richter nutzt — wenn hinterlegt — den Mistral-Schlüssel (EU).

function richterErgebnis(res) {
  if (!res || res.mode === 'leer' || res.mode === 'vorfilter-leer') {
    return el('p', { class: 'muted small', text: t('docs.richterEmpty') });
  }
  const wrap = el('div', {});
  if (res.mode === 'nur-vorfilter') wrap.appendChild(el('div', { class: 'hinweis small', text: t('docs.richterNoKey') }));
  else if (res.mode === 'fail-soft-vorfilter') wrap.appendChild(el('div', { class: 'hinweis warn small', text: t('docs.richterFailsoft').replace('%R%', res.reason || '') }));
  const treffer = res.treffer || [];
  if (!treffer.length) { wrap.appendChild(el('p', { class: 'muted small', text: t('docs.richterNone') })); return wrap; }
  wrap.appendChild(el('ul', { class: 'sbkimsuche-list' }, treffer.map((v) => el('li', v.ausgeschlossen ? { 'data-ausgeschlossen': v.ausgeschlossen } : {}, [
    el('strong', { text: (v.ausgeschlossen ? '⚠ ' : '') + v.label }),
    el('span', { class: 'muted small', text: v.ausgeschlossen ? ` · ${t('sbkim.ausgeschlossen')}` : ` · ${t('docs.richterScore')} ${Math.round((Number(v.score) || 0) * 100)} %` }),
    v.begruendung ? el('p', { class: 'muted small', text: v.begruendung }) : null,
  ].filter(Boolean)))));
  if (res.query) wrap.appendChild(el('p', { class: 'muted small', text: t('docs.richterQuery').replace('%Q%', res.query) }));
  return wrap;
}

function sbkimRichterBlock(quelltext) {
  const out = el('div', { class: 'vorschlag-slot' });
  const status = el('span', { class: 'muted small' });
  let busy = false;
  const btn = el('button', {
    class: 'btn btn-sm', type: 'button', text: t('docs.richterBtn'),
    onClick: async () => {
      if (busy) return;
      busy = true; btn.setAttribute('disabled', '');
      out.replaceChildren();
      const setStatus = (s) => { status.textContent = s; };
      try {
        setStatus(t('docs.richterLoading'));
        const embedder = await modellHolen({ onStatus: setStatus });
        if (!embedder) { setStatus(t('modell.nicht')); return; }
        const ex = extractFromText(quelltext);
        const cfg = await getAiConfig();
        setStatus(cfg.mistralKey ? t('docs.richterJudging') : t('docs.richterPrefiltering'));
        const res = await belegKontierung(quelltext, { vendor: ex.vendor, ustSatz: ex.ustSatz }, Object.values(_idx), {
          embedQuery: embedder.embedQuery, embedPassage: embedder.embedPassage,
          apiKey: cfg.mistralKey, provider: 'mistral', model: cfg.mistralModel,
          queryLabel: ex.vendor || 'Beleg', k: 5,
          onProgress: (d, total) => setStatus(t('docs.richterEmbedding').replace('%D%', String(d)).replace('%T%', String(total))),
        });
        setStatus('');
        out.appendChild(richterErgebnis(res));
      } catch (e) {
        setStatus(t('docs.richterError').replace('%E%', String((e && e.message) || e)));
      } finally { busy = false; btn.removeAttribute('disabled'); }
    },
  });
  return el('details', { class: 'richter-block' }, [
    el('summary', { class: 'small', text: t('docs.richterTitle') }),
    el('p', { class: 'muted small', text: t('docs.richterHint') }),
    el('div', { class: 'btn-row' }, [btn, status]),
    // TEMPORÄR: Browser-Test-Marke (co-located → fehlt der Knopf, fehlt die Marke).
    testMarke('beleg-richter', 'Konto vorschlagen (SBKIM-Richter)'),
    out,
  ]);
}

// ---- E-Rechnung (XRechnung XML) einlesen → Buchungsvorschlag ---------------

function eRechnungKarte() {
  const out = el('div', { class: 'vorschlag-slot' });
  const btn = el('button', {
    class: 'btn', text: t('docs.eInvoiceImport'),
    onClick: async () => {
      out.replaceChildren();
      const file = await pickFile('application/xml,text/xml,.xml,application/pdf,.pdf', null);
      if (!file) return;
      try {
        const istPdf = /pdf$/i.test(file.type) || /\.pdf$/i.test(file.name || '');
        let xml;
        if (istPdf) {
          xml = await extrahiereZugferdXml(await readFileBytes(file));
          if (!xml) { out.appendChild(el('p', { class: 'form-error', text: t('docs.zugferdNone') })); return; }
        } else {
          xml = await readFileText(file);
        }
        const p = parseEingangsrechnung(xml);
        if (!p.format) { out.appendChild(el('p', { class: 'form-error', text: p.fehler })); return; }
        const ex = eingangsrechnungExtraktion(p);
        // Der Lieferantenname stammt aus einer FREMDEN Datei und geht an die Kontierung (Mistral EU) —
        // dieselbe Prüfung wie beim OCR-Text (Klaus 2026-10-14: „E-Rechnung und Bank-Import nachziehen").
        const frei = await kiTextFreigabe(p.lieferant || '');
        const kat = await categorizeAI(frei.kiText, _idx, { nurLokal: frei.nurLokal });
        const res = buildVorschlag(ex, kat, _idx, { kleinunternehmer: getSettings().kleinunternehmer });
        if (!res.ok) { out.appendChild(el('p', { class: 'form-error', text: res.fehler })); return; }
        if (frei.hinweis) out.appendChild(el('p', { class: 'hinweis small', text: frei.hinweis }));
        out.appendChild(el('div', { class: 'muted small', text: `${p.format}${istPdf ? ' (ZUGFeRD/PDF)' : ''} · ${t('docs.eInvoiceFrom')} ${p.lieferant || '—'} · ${p.nummer || '—'}` }));
        const kosit = kostPflichtfelder(p);
        out.appendChild(el('div', { class: kosit.ok ? 'muted small' : 'form-error', text: kosit.ok ? `✓ ${t('docs.kositOk')}` : `⚠ ${t('docs.kositMissing')}: ${kosit.fehlende.join(', ')}` }));
        // R6/P2: Kreditoren-OP („auf Ziel" als Verbindlichkeit) nur, wenn das Feature gilt.
        if (zeigeFeature(getSettings(), FEATURE.VERBINDLICHKEITEN)) out.appendChild(verbindlichkeitErfassenZeile(p, kat));
        out.appendChild(await vorschlagKarte(res.vorschlag, null, frei.kiText));
      } catch (e) { out.appendChild(el('p', { class: 'form-error', text: String(e.message || e) })); }
    },
  });
  btn.setAttribute('data-werkzeug-datei', '');
  return werkzeugFenster('erechnung', t('docs.eInvoice'), t('docs.eInvoiceHint'), [el('div', { class: 'btn-row' }, [btn]), out]);
}

// Erfasst eine eingelesene Eingangsrechnung als OFFENE VERBINDLICHKEIT (Kreditor) und
// bucht sie „auf Ziel" (Aufwand + Vorsteuer an 1600) als Entwurf. Die offene Verbindlichkeit
// taucht danach im Bankimport-Zahlungsabgleich auf (Ausgangszahlung → Verbindlichkeit an Bank).
function verbindlichkeitErfassenZeile(p, kat) {
  const slot = el('div', {});
  const aufwand = (kat && /^[34]/.test(String(kat.konto)) && _idx[kat.konto]) ? kat.konto : '4980';
  const netto = p.netto != null ? p.netto : (p.brutto != null ? Math.round(p.brutto / (1 + (p.ustSatz || 0) / 100)) : null);
  const btn = el('button', {
    class: 'btn btn-sm', type: 'button', text: t('docs.payableCreate'),
    onClick: async () => {
      slot.replaceChildren();
      try {
        const rechnung = {
          kreditor: p.lieferant || '—',
          rechnungsnr: p.nummer || '',
          datum: p.datum || new Date().toISOString().slice(0, 10),
          positionen: netto != null ? [{ nettoCent: netto, ustSatz: p.ustSatz || 0, aufwandKonto: aufwand }] : [],
          bruttoCent: p.brutto != null ? p.brutto : undefined,
        };
        const { zeilen } = eingangsrechnungZeilen(rechnung);
        const entwurf = await saveEntwurf({
          datum: rechnung.datum,
          beschreibung: `${t('docs.payable')}: ${rechnung.kreditor} ${rechnung.rechnungsnr}`.trim(),
          zeilen,
        });
        await saveEingangsrechnung({ ...rechnung, buchungRef: entwurf.id });
        slot.appendChild(el('p', { class: 'muted small', text: t('docs.payableDone') }));
      } catch (e) { slot.appendChild(el('p', { class: 'form-error', text: String(e.message || e) })); }
    },
  });
  return el('div', { class: 'bank-row' }, [
    el('div', { class: 'btn-row' }, [
      el('span', { class: 'small muted', text: t('docs.payableHint') }), btn,
    ]),
    slot,
  ]);
}

// R3: Erfasst aus einem Foto/PDF-Beleg (OCR-Extraktion ai/extract) eine offene
// VERBINDLICHKEIT „auf Ziel" (Aufwand + Vorsteuer an 1600, Entwurf). Fehlende Felder
// werden nicht erfunden: ohne Lieferant/Datum wird ein Platzhalter/heute gesetzt — die
// Feinheiten lassen sich danach in der Verbindlichkeiten-Ansicht nacharbeiten.
function verbindlichkeitAusExtraktionZeile(ex, kat) {
  const slot = el('div', {});
  let gesehen = !ex.betragHinweis;   // unsicher gelesener Betrag: der erste Tipp zeigt ihn, erst der zweite legt an
  const aufwand = (kat && /^[34]/.test(String(kat.konto)) && _idx[kat.konto]) ? kat.konto : '4980';
  const btn = el('button', {
    class: 'btn btn-sm', type: 'button', text: t('docs.payableFromOcr'),
    onClick: async () => {
      slot.replaceChildren();
      try {
        const rechnung = extraktionZuEingangsrechnung(ex, { aufwandKonto: aufwand });
        if (!rechnung.kreditor) rechnung.kreditor = '—';
        if (!rechnung.datum) rechnung.datum = new Date().toISOString().slice(0, 10);
        const fehler = validateEingangsrechnung(rechnung);
        if (fehler.length) { slot.appendChild(el('p', { class: 'form-error', text: fehler.join(' ') })); return; }
        if (!gesehen) {
          gesehen = true; btn.textContent = t('betrag.trotzdem').replace('{b}', formatEuro(ex.betragBrutto));
          slot.appendChild(el('p', { class: 'hinweis small', 'data-betrag-unsicher': '', text: t('betrag.pruefen').replace('{g}', ex.betragHinweis) })); return;
        }
        const { zeilen } = eingangsrechnungZeilen(rechnung);
        const entwurf = await saveEntwurf({
          datum: rechnung.datum,
          beschreibung: `${t('docs.payable')}: ${rechnung.kreditor} ${rechnung.rechnungsnr}`.trim(),
          zeilen,
        });
        await saveEingangsrechnung({ ...rechnung, buchungRef: entwurf.id });
        slot.appendChild(el('p', { class: 'muted small', text: t('docs.payableDone') }));
      } catch (e) { slot.appendChild(el('p', { class: 'form-error', text: String(e.message || e) })); }
    },
  });
  return el('div', { class: 'bank-row' }, [
    el('div', { class: 'btn-row' }, [
      el('span', { class: 'small muted', text: t('docs.payableFromOcr') }), btn,
    ]),
    slot,
  ]);
}

// ---- Bankimport (MT940) → Buchungsvorschläge je Umsatz ---------------------

// Übersetzt die Prüf-Warnungen aus pruefeBankauszug() in einen kompakten Hinweis.
function bankPruefHinweis(pruef) {
  const zeilen = pruef.warnungen.map((w) => {
    if (w.code === 'saldo-differenz') return t('docs.bankWarnSaldo').replace('{betrag}', formatEuro(Math.abs(w.differenzCent)));
    if (w.code === 'unvollstaendige-umsaetze') return t('docs.bankWarnUnvollstaendig').replace('{anzahl}', String(w.anzahl));
    if (w.code === 'format-unbekannt') return t('docs.bankWarnFormat');
    if (w.code === 'keine-umsaetze') return t('docs.bankNone');
    return w.code;
  });
  return el('div', { class: 'hinweis warn small' }, [
    el('strong', { text: `⚠ ${t('docs.bankWarnTitel')} ` }),
    el('span', { text: zeilen.join(' · ') }),
  ]);
}

// Eine Schema-/Struktur-Meldung (Fehler ODER Warnung) lesbar machen.
// `{tag/detail/code}` → kompakte Zeile; vieles ist bereits sprechend (z. B. "max 16 Zeichen").
function schemaZeile(m) {
  const teil = m.detail || (m.tag ? `:${m.tag}:` : '') || m.code;
  return m.tag && m.detail ? `:${m.tag}: ${m.detail}` : teil;
}

// Übersetzt die Schema-/Struktur-Validierung (validiereBankauszug) in einen Hinweis:
// klare Verstöße als Fehler (rot), strittige Punkte als Hinweise (gelb), sonst ✓.
function bankSchemaHinweis(val) {
  if (val.fehler && val.fehler.length) {
    return el('div', { class: 'hinweis warn small' }, [
      el('strong', { text: `⚠ ${t('docs.bankSchemaFehlerTitel')} ` }),
      el('span', { text: val.fehler.map(schemaZeile).join(' · ') }),
    ]);
  }
  if (val.warnungen && val.warnungen.length) {
    return el('div', { class: 'hinweis small' }, [
      el('strong', { text: `${t('docs.bankSchemaHinweisTitel')} ` }),
      el('span', { text: val.warnungen.map(schemaZeile).join(' · ') }),
    ]);
  }
  return el('p', { class: 'muted small', text: t('docs.bankSchemaOk').replace('{format}', val.format || '—') });
}

// Zeigt die Umsätze eines gelesenen Auszugs (MT940, CAMT, CSV, Excel) mit Prüfung und Buchungsvorschlägen.
// `nochmal(antwort)` liest einen Text-Auszug mit bestätigten Vorzeichen der Kontostände neu.
async function auszugZeigen(out, parsed, schema, nochmal = null) {
  const { format, konto, umsaetze } = parsed;
  if (schema) out.appendChild(bankSchemaHinweis(schema));
  if (!umsaetze.length) { out.appendChild(el('p', { class: 'form-error', text: t('docs.bankNone') })); return; }
  // Offene Posten für den Zahlungsabgleich laden: Forderungen (aus Aufträgen,
  // richtung 'einnahme') + Verbindlichkeiten (Eingangsrechnungen, richtung 'ausgabe').
  let posten = [];
  try {
    const [auftraege, kunden, eingang] = await Promise.all([listAuftraege(), listKunden(), listEingangsrechnungen()]);
    const nameById = {}; for (const k of kunden) nameById[k.id] = k.name;
    posten = [...offenePosten(auftraege, { nameById }), ...offeneVerbindlichkeiten(eingang)];
  } catch { posten = []; }
  out.appendChild(el('div', { class: 'muted small', text: `${format || '—'} · ${t('docs.bankAccount')}: ${konto || '—'} · ${umsaetze.length} ${t('docs.bankTxns')}` }));
  // Plausibilitätsprüfung (Saldo-Abgleich / unvollständige Umsätze) als Hinweis.
  const pruef = pruefeBankauszug(parsed);
  const warn = pruef.warnungen.filter((w) => !(format === 'CSV' && w.code === 'format-unbekannt'));
  if (warn.length) out.appendChild(bankPruefHinweis({ ...pruef, warnungen: warn }));
  if (parsed.uebersprungen && parsed.uebersprungen.length) out.appendChild(el('p', { class: 'muted small', text: t('docs.csvUebersprungen').replace('{anzahl}', String(parsed.uebersprungen.length)) }));
  // Fehlt am Kontostand das Minus, entscheidet die Person: vorher lässt sich keine Zeile buchen (Klaus/HS-WPP 28.12.2026).
  if (nochmal && (parsed.saldoHergeleitet || parsed.saldoFrage)) {
    out.appendChild(vorzeichenFrage(parsed, async (antwort) => { out.replaceChildren(); await auszugZeigen(out, nochmal(antwort), schema, nochmal); }));
    for (const u of umsaetze) out.appendChild(umsatzRow(u, posten, { nurZeigen: true }));
    return;
  }
  // Kam dieselbe Zahlung schon über das Portemonnaie, die Monatsdatei oder einen früheren Auszug: fragen, nicht sperren (0.1.41).
  const journal = listBuchungen().catch(() => []);
  for (const u of umsaetze) schonDaZeigen(out.appendChild(umsatzRow(u, posten)), journal, { tage: [u.valuta, u.buchung], cent: u.richtung === 'einnahme' ? u.betragCent : -u.betragCent, bank: true });
}

/** Steht derselbe Betrag schon auf dem Geldkonto, sagt es die Zeile. Gesperrt wird nichts. */
const schonDaZeigen = (reihe, journal, was) => void journal.then((alle) => {
  const b = was.cent ? schonGebucht(was, alle) : null;
  if (b) reihe.insertBefore(el('p', { class: 'hint-error small', 'data-pm-schon': '', text: t('docs.pmSchonDa').replace('{was}', `${b.datum.slice(8)}.${b.datum.slice(5, 7)}. ${b.beschreibung || ''}`.trim() + (b.seq ? ` (Nr. ${b.seq})` : '')) }), reihe.firstChild);
});

// „Am Kontostand fehlt das Minus“: eine Lesart zum Bestätigen oder mehrere zur Wahl. Gebucht oder geändert wird dabei nichts.
function vorzeichenFrage(parsed, antworten) {
  const geld = (c) => (c < 0 ? '−' : '+') + formatEuro(Math.abs(c));
  const lage = (l) => t('docs.vzStand').replace('{alt}', geld(l.saldoStartCent)).replace('{neu}', geld(l.saldoEndeCent))
    + (l.umsaetze || []).map((u) => ` · ${u.valuta} ${geld(u.richtung === 'einnahme' ? u.betragCent : -u.betragCent)}`).join('');
  const knopf = (text, antwort, art, haupt) => el('button', { class: 'btn btn-sm' + (haupt ? ' btn-primary' : ''), type: 'button', 'data-vz-antwort': art, text, onClick: () => antworten(antwort) });
  const f = parsed.saldoFrage;
  return el('div', { class: 'card hinweis warn', role: 'status', 'data-vz-frage': f ? 'wahl' : 'bestaetigen' }, [
    el('strong', { class: 'small', text: t(f ? 'docs.vzFrage' : 'docs.vzHergeleitet') }),
    f ? null : el('p', { class: 'small', text: lage(parsed) }),
    el('div', { class: 'btn-row' }, f ? f.map((l) => knopf(lage(l), { startCent: l.saldoStartCent, endeCent: l.saldoEndeCent }, l.saldoEndeCent < 0 ? 'minus' : 'plus', false))
      : [knopf(t('docs.vzStimmt'), { startCent: parsed.saldoStartCent, endeCent: parsed.saldoEndeCent }, 'ja', true),
        knopf(t('docs.vzNein'), { startCent: parsed.saldoHergeleitet.start ? -parsed.saldoStartCent : parsed.saldoStartCent, endeCent: parsed.saldoHergeleitet.ende ? -parsed.saldoEndeCent : parsed.saldoEndeCent }, 'nein', false)]),
  ]);
}

// CSV/Excel: Spalten zuordnen (Klaus 2026-11-18) — geraten, berichtigt, gemerkt (Einstellung `bankCsvZuordnungen`, je Kopfzeile).
function csvZuordnungKarte(out, eingabe) {
  const gemerkt = (getSettings().bankCsvZuordnungen || []).find((e) => passtEinstellung(e, eingabe));
  const geraten = errateCsv(eingabe);
  const e = JSON.parse(JSON.stringify(gemerkt || geraten.einstellung));
  const kopf = geraten.kopf.length ? geraten.kopf : (geraten.beispiele[0] || []).map((_, i) => `${t('docs.csvSpalte')} ${i + 1}`);
  const ziel = el('div', {});
  const fehlerZeile = el('p', { class: 'form-error' });
  const beispiel = el('p', { class: 'mono small muted' });
  const vorschau = () => {
    const r = leseBankCsv(eingabe, e);
    const u = r.umsaetze[0];
    beispiel.textContent = u ? `${u.valuta} · ${u.richtung === 'einnahme' ? '+' : '−'}${formatEuro(u.betragCent)} · ${(u.gegen || u.zweck || '').slice(0, 60)} (${r.umsaetze.length} ${t('docs.bankTxns')})` : '—';
    fehlerZeile.textContent = pruefeZuordnung(e).map((c) => t('docs.csvFehler.' + c)).join(' · ');
  };
  const wahl = (feld) => {
    const s = el('select', { 'data-csv-feld': feld, 'aria-label': t('docs.csvFeld.' + feld) },
      [el('option', { value: '-1', text: '—' }), ...kopf.map((k, i) => el('option', { value: String(i), text: k || `${t('docs.csvSpalte')} ${i + 1}` }))]);
    s.value = String(e.zuordnung[feld] ?? -1);
    s.addEventListener('change', () => { e.zuordnung[feld] = Number(s.value); vorschau(); });
    return el('label', { class: 'small' }, [el('span', { text: t('docs.csvFeld.' + feld) + ' ' }), s]);
  };
  const auswahl = (wert, liste, setzen, name) => {
    const s = el('select', { 'aria-label': name }, liste.map((x) => el('option', { value: x, text: x })));
    s.value = wert; s.addEventListener('change', () => { setzen(s.value); vorschau(); });
    return el('label', { class: 'small' }, [el('span', { text: name + ' ' }), s]);
  };
  const einlesen = el('button', {
    class: 'btn btn-primary btn-sm', type: 'button', 'data-csv-einlesen': '', text: t('docs.csvEinlesen'),
    onClick: async () => {
      if (pruefeZuordnung(e).length) { vorschau(); return; }
      const liste = (getSettings().bankCsvZuordnungen || []).filter((x) => x.kennung !== e.kennung);
      try { await updateSettings({ bankCsvZuordnungen: [e, ...liste].slice(0, 20) }, { still: true }); } catch { /* gemerkt wird nur, wenn der Tresor offen ist */ }
      ziel.replaceChildren();
      await auszugZeigen(ziel, leseBankCsv(eingabe, e), null);
    },
  });
  vorschau();
  out.appendChild(el('div', { class: 'csv-zuordnung', 'data-csv-zuordnung': gemerkt ? 'gemerkt' : 'geraten' }, [
    el('p', { class: 'muted small', text: gemerkt ? t('docs.csvGemerkt') : t('docs.csvGeraten') }),
    el('div', { class: 'btn-row' }, ['datum', 'betrag', 'soll', 'haben', 'sh', 'text', 'gegen', 'saldo'].map(wahl)),
    el('div', { class: 'btn-row' }, [
      auswahl(e.datumsform, DATUMSFORMEN, (v) => { e.datumsform = v; }, t('docs.csvDatumsform')),
      auswahl(e.dezimal, [',', '.'], (v) => { e.dezimal = v; }, t('docs.csvDezimal')),
    ]),
    beispiel, fehlerZeile,
    el('div', { class: 'btn-row' }, [einlesen]),
    ziel,
  ]));
}

// Portemonnaie-Monat aus der Privaten Akte (Klaus 2026-11-18): je Posten ein Entwurf, Kasse bzw. Bank als Geldkonto.
function portemonnaieKarte(out, text) {
  const g = lesePortemonnaieMonat(text);
  if (!g.ok) { out.appendChild(el('p', { class: 'form-error', text: g.fehler.map((c) => t('docs.pmFehler.' + c)).join(' · ') })); return; }
  out.appendChild(el('p', { class: 'muted small', 'data-pm-monat': g.monat, text: `${t('docs.pmTitel')} ${g.monat} · ` + g.faecher.map((f) => `${f.name}: ${f.posten.length}`).join(' · ') }));
  if (g.warnungen.length) {
    out.appendChild(el('div', { class: 'hinweis warn small' }, [el('span', { text: g.warnungen.map((w) => t('docs.pmWarn.' + w.code).replace('{fach}', w.fach || '').replace('{betrag}', w.differenzCent != null ? formatEuro(Math.abs(w.differenzCent)) : '')).join(' · ') })]));
  }
  // Klaus 2026-11-18: nur die gewählten Fächer übernehmen (z. B. nur Bargeld, wenn die Bank schon über den Auszug kommt).
  const mitPosten = g.faecher.filter((f) => f.posten.length);
  const gewaehlt = new Set(mitPosten.map((f) => f.name));
  const liste = el('div', { 'data-pm-liste': '' });
  // Die Datei kennt die Kennungen des Abgleichs nicht (29.12.2026): Steht derselbe Betrag an dem Tag schon auf dem Geldkonto (abgeglichenes Portemonnaie, dieselbe Datei noch einmal), wird gewarnt.
  const journal = listBuchungen().catch(() => []);
  const schonDa = (reihe, e) => schonDaZeigen(reihe, journal, { tage: [e.datum], cent: e.posten.richtung === 'ein' ? e.posten.cent : -e.posten.cent, bank: e.geldkonto === PM_BANK });
  const zeichnen = () => {
    liste.replaceChildren();
    const { entwuerfe, uebersprungen } = monatsEntwuerfe(g, { faecher: [...gewaehlt] });
    if (uebersprungen.length) liste.appendChild(el('p', { class: 'muted small', text: t('docs.pmUmbuchungDoppelt').replace('{anzahl}', String(uebersprungen.length)) }));
    for (const e of entwuerfe) {
      if (e.art === 'umsatz') { schonDa(liste.appendChild(umsatzRow(e.umsatz, [], { gegenkonto: e.geldkonto, fach: e.fach })), e); continue; }
      const slot = el('div', {});
      schonDa(liste.appendChild(el('div', { class: 'bank-row', 'data-pm-umbuchung': '' }, [el('div', { class: 'btn-row' }, [
        el('span', { class: 'mono small', text: `${e.datum} · ${e.fach} · ${formatEuro(e.posten.cent)} · ${e.beschreibung} (${e.zeilen[0].konto} ${t('docs.pmAn')} ${e.zeilen[1].konto})` }),
        el('button', { class: 'btn btn-sm', type: 'button', text: t('docs.bankDraft'), onClick: async () => {
          slot.replaceChildren();
          try { await saveEntwurf({ datum: e.datum, beschreibung: e.beschreibung, zeilen: e.zeilen }); slot.appendChild(el('p', { class: 'muted small', text: t('docs.pmUmbuchungDone') })); }
          catch (x) { slot.appendChild(el('p', { class: 'form-error', text: String(x.message || x) })); }
        } }),
      ]), slot])), e);
    }
  };
  if (mitPosten.length > 1) {
    out.appendChild(el('div', { class: 'btn-row', 'data-pm-faecher': '' }, mitPosten.map((f) => {
      const box = el('input', { type: 'checkbox', checked: true, 'data-pm-fach': f.name, onChange: () => {
        if (box.checked) gewaehlt.add(f.name); else gewaehlt.delete(f.name);
        zeichnen();
      } });
      return el('label', { class: 'small' }, [box, el('span', { text: ` ${f.name} (${f.posten.length})` })]);
    })));
  }
  out.appendChild(liste);
  zeichnen();
}

function bankImportKarte() {
  const out = el('div', { class: 'vorschlag-slot' });
  const btn = el('button', {
    class: 'btn', text: t('docs.bankImport'),
    onClick: async () => {
      out.replaceChildren();
      const file = await pickFile('text/plain,text/csv,application/json,application/xml,text/xml,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,.sta,.940,.txt,.mt940,.xml,.csv,.json,.xlsx', null);
      if (!file) return;
      try {
        const bytes = await readFileBytes(file);
        // Excel (.xlsx = ZIP): erst Zeilen, dann dieselbe Spalten-Zuordnung wie bei CSV.
        if (bytes[0] === 0x50 && bytes[1] === 0x4b) { csvZuordnungKarte(out, (await xlsxZeilen(bytes)).zeilen); return; }
        if (bytes[0] === 0xd0 && bytes[1] === 0xcf) { out.appendChild(el('p', { class: 'form-error', text: t('docs.xlsAlt') })); return; }
        const roh = textAusBytes(bytes);
        if (istPortemonnaieMonat(roh)) { portemonnaieKarte(out, roh); return; }
        // Steuermappe der Familienakte (Klaus 2026-12-08): Jahresdatensatz, keine Buchung — auch kein Entwurf.
        if (istSteuermappe(roh)) {
          const r = await steuermappeAnnehmen(roh);
          out.appendChild(el('div', { class: 'btn-row', 'data-steuermappe-erkannt': String(r.jahr) }, [
            el('span', { class: 'muted small', text: ergebnisText(r) }),
            el('button', { class: 'btn btn-sm', type: 'button', text: t('docs.steuermappeOeffnen'), onClick: () => navigate('steuer') }),
          ]));
          return;
        }
        const parsed = parseBankauszug(roh);
        if (!parsed.umsaetze.length && istCsvText(roh)) { csvZuordnungKarte(out, roh); return; }
        // Struktur-/Schema-Validierung (SWIFT-Feldformate / ISO-20022-Nachrichten-Struktur)
        // VOR den Umsätzen anzeigen — auch wenn keine Umsätze geparst wurden.
        await auszugZeigen(out, parsed, validiereBankauszug(roh), parsed.format === 'text' ? (antwort) => leseAuszugText(roh, antwort) : null);
      } catch (e) { out.appendChild(el('p', { class: 'form-error', text: String(e.message || e) })); }
    },
  });
  btn.setAttribute('data-werkzeug-datei', '');
  return werkzeugFenster('bank', t('docs.bank'), t('docs.bankHint'), [el('div', { class: 'btn-row' }, [btn]), out]);
}

// Erfasst die (Teil-)Zahlung eines Bank-Umsatzes gegen den passenden offenen Posten:
// Verbindlichkeit → Eingangsrechnung, Forderung → Auftrag (markiert bei Ausgleich „bezahlt").
// `extra` erlaubt eine abweichende Ausgleichshöhe (z. B. inkl. Skonto) + Zusatzfelder.
async function zahlungVerbuchen(p, u, datum, extra = {}) {
  const zahlung = { betragCent: u.betragCent, datum, ref: u.zweck || null, ...extra };
  if (p.kind === 'verbindlichkeit') await zahlungHinzufuegen(p.id, zahlung);
  else await auftragZahlungHinzufuegen(p.id, zahlung);
}

// Sammelzahlungs-Panel (R2b): listet alle gleichgerichteten offenen Posten mit
// Checkboxen, die vorgeschlagene Kombination ist vorausgewählt. Die laufende Summe
// wird gegen den Zahlbetrag geprüft (passt / über / unter); beim Verbuchen wird der
// Betrag der Reihe nach verteilt (Restbildung beim letzten Posten) und EIN Entwurf
// mit je einer Zeile pro Rechnung erzeugt — manuell festschreiben (GoBD).
function sammelPanel(u, posten, vorschlag, slot) {
  const wrap = el('div', { class: 'sammel-panel' });
  const kandidaten = posten.filter((p) => p.richtung === u.richtung && (p.betragCent || 0) > 0);
  const gewaehlt = new Set((vorschlag.posten || []).map((p) => p.id));
  const status = el('p', { class: 'muted small' });

  const aktualisiere = () => {
    const auswahl = kandidaten.filter((p) => gewaehlt.has(p.id));
    const sum = auswahl.reduce((s, p) => s + (p.betragCent || 0), 0);
    const diff = sum - u.betragCent;
    let txt = `${t('docs.bankSammelSum')}: ${formatEuro(sum)} / ${formatEuro(u.betragCent)}`;
    if (Math.abs(diff) <= 2) txt += ` · ${t('docs.bankSammelFits')}`;
    else if (diff > 0) txt += ` · ${t('docs.bankSammelOver').replace('{betrag}', formatEuro(diff))}`;
    else txt += ` · ${t('docs.bankSammelUnder').replace('{betrag}', formatEuro(-diff))}`;
    status.textContent = txt;
  };

  const liste = el('div', { class: 'sammel-liste' }, kandidaten.map((p) => {
    const cb = el('input', { type: 'checkbox' });
    cb.checked = gewaehlt.has(p.id);
    cb.addEventListener('change', () => { if (cb.checked) gewaehlt.add(p.id); else gewaehlt.delete(p.id); aktualisiere(); });
    return el('label', { class: 'sammel-zeile' }, [
      cb,
      el('span', { class: 'mono small', text: `${p.referenz || p.id} · ${formatEuro(p.betragCent)} · ${(p.name || '').slice(0, 30)}` }),
    ]);
  }));

  const verbuchen = el('button', {
    class: 'btn btn-sm btn-primary', type: 'button', text: t('docs.bankSammelBook'),
    onClick: async () => {
      const auswahl = kandidaten.filter((p) => gewaehlt.has(p.id));
      if (auswahl.length < 2) { status.textContent = t('docs.bankSammelMin'); return; }
      const datum = u.valuta || new Date().toISOString().slice(0, 10);
      const { zuordnung, unverteiltCent } = verteileSammelzahlung(u.betragCent, auswahl);
      const bk = sammelBuchungZeilen({ richtung: u.richtung, valuta: datum }, zuordnung);
      if (!bk) { status.textContent = t('docs.bankSammelMin'); return; }
      slot.replaceChildren();
      try {
        await saveEntwurf({ datum: bk.datum, beschreibung: bk.beschreibung, zeilen: bk.zeilen });
        // Je Posten den zugeordneten (Teil-)Betrag als Zahlung erfassen.
        for (const z of zuordnung) {
          await zahlungVerbuchen(z.posten, u, bk.datum, { betragCent: z.betragCent, ref: u.zweck || null });
        }
        slot.appendChild(el('p', { class: 'muted small', text: t('docs.bankSammelDone').replace('{anzahl}', String(zuordnung.length)).replace('{betrag}', formatEuro(bk.summeCent)) }));
        if (unverteiltCent > 0) slot.appendChild(el('p', { class: 'muted small', text: t('docs.bankSammelRest').replace('{betrag}', formatEuro(unverteiltCent)) }));
      } catch (e) { slot.appendChild(el('p', { class: 'form-error', text: String(e.message || e) })); }
    },
  });

  aktualisiere();
  wrap.appendChild(el('p', { class: 'muted small', text: t('docs.bankSammelHint') }));
  wrap.appendChild(liste);
  wrap.appendChild(status);
  wrap.appendChild(el('div', { class: 'btn-row' }, [verbuchen]));
  return wrap;
}

function umsatzRow(u, posten = [], { gegenkonto = null, fach = '', nurZeigen = false } = {}) {
  const slot = el('div', {});
  const vz = (u.gegen || u.zweck || '').slice(0, 80);
  const info = el('span', { class: 'mono small', text: `${u.valuta} · ${fach ? fach + ' · ' : ''}${u.richtung === 'einnahme' ? '+' : '−'}${u.betragCent == null ? '?' : formatEuro(u.betragCent)} · ${vz}` });
  const knoepfe = [info];
  // Was nicht sicher gelesen ist, steht dabei (Text-Auszug: Grund aus dem Leser; CSV: die Saldo-Spalte passt nicht zum Vorzeichen).
  // Dass der ganze Auszug nicht aufgeht, steht schon oben; an der Zeile steht nur, was zu ihr gehört.
  const eigen = u.unsicher ? String(u.grund || '').split('; ').filter((x) => !/^(Saldo-Gegenrechnung stimmt nicht|keine Saldo-Gegenrechnung)/.test(x)).join('; ') : '';
  const zweifel = eigen || !u.pruefen ? eigen : u.pruefen ? t(u.pruefen === 'saldo' ? 'docs.csvSaldoPruefen' : 'docs.csvVorzeichenPruefen') : '';
  if (zweifel) knoepfe.push(el('span', { class: 'hint-error small', 'data-umsatz-zweifel': '', text: zweifel }));
  if (nurZeigen || u.betragCent == null) return el('div', { class: 'bank-row' }, [el('div', { class: 'btn-row' }, knoepfe)]);

  // Zahlungsabgleich: passt der Umsatz exakt zu einem offenen Posten (Rechnung)?
  const treffer = findeOffenePosten(u, posten);
  if (treffer) {
    const p = treffer.posten;
    knoepfe.push(el('button', {
      class: 'btn btn-sm btn-primary', type: 'button',
      text: `${t('docs.bankMatch')} ${p.referenz || ''}`.trim(),
      onClick: async () => {
        slot.replaceChildren();
        const bk = zahlungsBuchungZeilen(u, p);
        try {
          await saveEntwurf({ datum: bk.datum, beschreibung: bk.beschreibung, zeilen: bk.zeilen });
          // Vollständige Zahlung als Zahlung erfassen (Rest → 0 markiert automatisch „bezahlt").
          await zahlungVerbuchen(p, u, bk.datum);
          const msg = p.kind === 'verbindlichkeit' ? t('docs.bankMatchPaid') : t('docs.bankMatchDone');
          slot.appendChild(el('p', { class: 'muted small', text: `${msg} (${p.referenz || ''})` }));
        } catch (e) { slot.appendChild(el('p', { class: 'form-error', text: String(e.message || e) })); }
      },
    }));
  } else {
    // Kein exakter Treffer: Skonto ODER Teilzahlung auf einen offenen Posten anbieten.
    const kand = findeKandidaten(u, posten).find((k) => k.art === 'teilzahlung' || k.art === 'skonto');
    if (kand && kand.art === 'skonto') {
      // Skonto: Posten KOMPLETT ausgleichen inkl. USt-/Vorsteuer-Korrektur nach §17 UStG
      // (Buchungs-ENTWURF, manuell festschreiben — Korrektheit vor Bequemlichkeit).
      const p = kand.posten;
      const datum = u.valuta || new Date().toISOString().slice(0, 10);
      const entwurf = skontoEntwurf({
        richtung: u.richtung,
        offenCent: kand.offenCent,
        zahlungCent: kand.gezahltCent,
        saetze: p.saetze,
        referenz: p.referenz,
        name: p.name,
        datum,
      });
      if (entwurf) {
        knoepfe.push(el('button', {
          class: 'btn btn-sm', type: 'button',
          text: `${t('docs.bankSkonto')} ${p.referenz || ''}`.trim(),
          title: entwurf.begruendung,
          onClick: async () => {
            slot.replaceChildren();
            try {
              await saveEntwurf({ datum: entwurf.datum, beschreibung: entwurf.beschreibung, begruendung: entwurf.begruendung, zeilen: entwurf.zeilen });
              // Posten gilt als ausgeglichen (Bank + Skonto = offener Betrag).
              await zahlungVerbuchen(p, u, entwurf.datum, { betragCent: kand.offenCent, bankCent: kand.gezahltCent, skontoCent: entwurf.skontoBruttoCent });
              slot.appendChild(el('p', { class: 'muted small', text: t('docs.bankSkontoDone').replace('{betrag}', formatEuro(entwurf.skontoBruttoCent)) }));
              slot.appendChild(el('p', { class: 'muted small', text: t('docs.bankSkontoUst').replace('{netto}', formatEuro(entwurf.nettoSkontoCent)).replace('{ust}', formatEuro(entwurf.ustSkontoCent)) }));
            } catch (e) { slot.appendChild(el('p', { class: 'form-error', text: String(e.message || e) })); }
          },
        }));
      }
    } else if (kand) {
      // Teilzahlung: nur den gezahlten Betrag verbuchen, der Rest bleibt offen.
      const p = kand.posten;
      knoepfe.push(el('button', {
        class: 'btn btn-sm', type: 'button',
        text: `${t('docs.bankPartial')} ${p.referenz || ''}`.trim(),
        onClick: async () => {
          slot.replaceChildren();
          const bk = zahlungsBuchungZeilen(u, p);
          try {
            await saveEntwurf({ datum: bk.datum, beschreibung: bk.beschreibung, zeilen: bk.zeilen });
            await zahlungVerbuchen(p, u, bk.datum);
            slot.appendChild(el('p', { class: 'muted small', text: t('docs.bankPartialDone').replace('{rest}', formatEuro(kand.restCent || 0)) }));
          } catch (e) { slot.appendChild(el('p', { class: 'form-error', text: String(e.message || e) })); }
        },
      }));
    }
  }

  // Sammelzahlung (R2b): deckt eine Zahlung mehrere offene Rechnungen ab? Dann eine
  // Mehrfach-Auswahl anbieten (explizite Bestätigung statt automatischer Zuordnung).
  const sammel = findeSammelzuordnung(u, posten);
  if (sammel.length) {
    knoepfe.push(el('button', {
      class: 'btn btn-sm', type: 'button', text: t('docs.bankSammel'),
      onClick: () => { slot.replaceChildren(); slot.appendChild(sammelPanel(u, posten, sammel[0], slot)); },
    }));
  }

  // Fallback / Alternative: normaler Buchungsvorschlag über Kategorisierung.
  knoepfe.push(el('button', {
    class: 'btn btn-sm', type: 'button', text: t('docs.bankDraft'),
    onClick: async () => {
      slot.replaceChildren();
      const ex = umsatzExtraktion(u);
      // Verwendungszweck und Gegenpartei schreibt der ABSENDER einer Zahlung — fremder Text, der an
      // die Kontierung geht. Dieselbe Prüfung wie beim OCR-Text (Klaus 2026-10-14).
      const frei = await kiTextFreigabe(u.zweck || u.gegen || '');
      const kat = await categorizeAI(frei.kiText, _idx, { nurLokal: frei.nurLokal });
      kat.richtung = u.richtung; // Kontoauszug bestimmt die Richtung verbindlich
      const res = buildVorschlag(ex, kat, _idx, { kleinunternehmer: getSettings().kleinunternehmer, ...(gegenkonto ? { gegenkonto } : {}) });
      if (!res.ok) { slot.appendChild(el('p', { class: 'form-error', text: res.fehler })); return; }
      if (frei.hinweis) slot.appendChild(el('p', { class: 'hinweis small', text: frei.hinweis }));
      // Der Zweck geht in Begründung und Richter nur bereinigt weiter (vorher nur u.zweck, ohne Gegenpartei).
      slot.appendChild(await vorschlagKarte(res.vorschlag, null, u.zweck ? frei.kiText : ''));
    },
  }));

  return el('div', { class: 'bank-row' }, [el('div', { class: 'btn-row' }, knoepfe), slot]);
}

// ---- Upload (Datei / Foto / PDF) + Beleg-Liste -----------------------------

// Ein Foto wird beim Ablegen zum Scan-PDF (Klaus 2026-10-14: „Ja, Scan + Original behalten",
// „wie bei Workflow PDF"). Das Original liegt unverändert und verschlüsselt am selben Beleg.
// Lässt sich kein Scan bauen, wird das Foto wie bisher abgelegt — und das wird gesagt.
async function belegAblegen(file, typ, quelle, mail, uebergabe, proKontext) {
  const art = file.type || typ || '';
  if (/^image\//.test(art)) {
    try {
      const sc = await fotoZuScan(file, { qualitaet: (getSettings() || {}).scanQualitaet });
      const pdf = new File([sc.pdf], sc.name, { type: 'application/pdf' });
      const b = await saveBeleg(pdf, { original: file, originalTyp: art, scan: sc, quelle, mail, uebergabe, proKontext });
      return { scan: true, sicher: sc.sicher, grund: sc.grund, id: b && b.id };
    } catch (e) {
      const b = await saveBeleg(file, { typ, quelle, mail, uebergabe, proKontext });
      return { scan: false, grund: String((e && e.message) || e), id: b && b.id };
    }
  }
  // PDF: die Marke im Kopf sagt, ob es ein eigener Scan aus Workflow PDF ist (keine Datei-Prüfung, D12).
  let herkunft, angebot = null;
  if (art === 'application/pdf' || /\.pdf$/i.test(file.name || '')) {
    try {
      const bytes = await readFileBytes(file);
      const kopf = await pdfKopf(bytes);
      herkunft = herkunftVon(kopf);
      angebot = await angebotZuPdf(kopf, bytes);
    } catch { herkunft = undefined; angebot = null; }
  }
  const b = await saveBeleg(file, { typ, herkunft, quelle, mail, angebot: angebot ? { id: angebot.id, nummer: angebot.nummer } : undefined, uebergabe, proKontext });
  if (angebot && b && b.id) {
    try { await setzeAngebotVerweise(angebot.id, { wfpdfBelegId: b.id, wfpdfBelegName: b.name || file.name || '', wfpdfZurueckAm: new Date().toISOString() }); }
    catch { /* der Beleg steht; der Vermerk am Angebot ist Beiwerk */ }
  }
  return { scan: false, eigen: herkunft === 'workflow-pdf', angebot: angebot ? angebot.nummer : null, id: b && b.id };
}

// Rückweg aus Workflow PDF (Klaus 2026-10-26, „beides“): trägt ein PDF die Marke eines BLP-Angebots (Keywords
// `blp-angebot=…` — Workflow PDF setzt beim festen Export nur Title/Producer/Creator — oder die Fußzeile in der
// Textebene), wird der Beleg diesem Angebot zugeordnet. Nur die Textebene wird gelesen, wenn das PDF von Workflow PDF
// oder BookLedgerPro stammt; fremde PDFs bleiben unangetastet. Das Angebot muss es hier geben, sonst nichts.
async function angebotZuPdf(kopf, bytes) {
  const k = kopf || {};
  let marke = angebotMarkeLesen('', k.keywords);
  if (!marke && /^(Workfloh PDF|BookLedgerPro)/.test(String(k.producer || ''))) {
    try { const tb = await pdfTextebene(bytes); marke = angebotMarkeLesen(tb && tb.text, ''); } catch { marke = null; }
  }
  if (!marke) return null;
  const alle = await listAngebote();
  const a = alle.find((x) => x.id === marke.id) || (marke.nummer ? alle.find((x) => x.nummer === marke.nummer) : null) || null;
  return a ? { id: a.id, nummer: a.nummer || marke.nummer || '' } : null;
}

// Textebene eines PDFs sofort am Beleg merken (eigener Scan oder Mail-Anhang, Klaus 2026-10-26): Wort-/Bedeutungssuche
// und die Positionen (Steuer-Plan S1) — ohne KI, nichts verlässt das Gerät. @returns true, wenn Text gemerkt wurde
async function textebeneMerken(id, file, proKontext) {
  try {
    const tb = await pdfTextebene(await readFileBytes(file));
    const text = tb ? String(tb.text || '').trim() : '';
    if (typeof window !== 'undefined') window.__blpScanText = { zeichen: text.length, seiten: tb && tb.seiten };   // Probe
    if (!text) return false;
    await textMerken(id, text, proKontext);
    await positionenMerken(id, text, proKontext);
    return true;
  } catch (e) { if (typeof window !== 'undefined') window.__blpScanText = { fehler: String((e && e.message) || e) }; return false; }
}
async function positionenMerken(id, text, proKontext) {
  try { const pos = belegPositionen(text); await setBelegPositionen(id, pos, proKontext); if (typeof window !== 'undefined') window.__blpPositionen = { id, anzahl: pos.positionen.length, stimmt: pos.stimmt }; }   // Probe
  catch { /* Positionen sind Beiwerk */ }
}

// Eine geteilte Mail (.eml, Klaus 2026-10-26: „nur für die Ablage … Rechnungsanhänge differenziert auslesen"):
// die Mail selbst wird ein Beleg (Original verschlüsselt, Kopf + Text durchsuchbar), jeder PDF-/Bild-Anhang ein eigener
// Beleg mit Verweis auf die Mail; PDF-Anhänge mit Textebene bekommen Text und Positionen sofort. Keine KI dabei.
async function mailEinlesen(file, quelle, uebergabe, proKontext) {
  const bytes = await readFileBytes(file);
  const m = parseEml(bytes);
  const von = absenderName(m.kopf.von), betreff = m.kopf.betreff || '', datum = (m.kopf.datum || '').slice(0, 10);
  const eml = new File([bytes], mailBelegName(m), { type: MAIL_TYP });
  const mailBeleg = await saveBeleg(eml, { typ: MAIL_TYP, quelle: quelle || 'mail', mail: { von, betreff, datum, anhaenge: m.anhaenge.length }, uebergabe, proKontext });
  await textMerken(mailBeleg.id, mailAlsText(m), proKontext);
  let anhaenge = 0, gelesen = 0;
  const uebergangen = [];
  for (const [nummer, a] of m.anhaenge.entries()) {
    const typ = belegTyp(a.name, a.typ);
    if (!typ || typ === MAIL_TYP || a.inline) { uebergangen.push(a.name); continue; }
    const f = new File([a.bytes], a.name, { type: typ });
    const anhangVertrag = uebergabe ? { ...uebergabe,
      id: 'anlage-' + await proHash(new TextEncoder().encode(JSON.stringify([uebergabe.quelle, uebergabe.id, nummer]))),
      name: f.name, mime: f.type, groesse: f.size, sha256: await proHash(await f.arrayBuffer()), bezug: uebergabe.id } : undefined;
    const r = await belegAblegen(f, typ, quelle || 'mail', { von, betreff, datum, mailId: mailBeleg.id }, anhangVertrag, proKontext);
    anhaenge++;
    if (r.id && typ === 'application/pdf' && await textebeneMerken(r.id, f, proKontext)) gelesen++;
  }
  if (m.uebergangen) uebergangen.push(`+${m.uebergangen}`);
  return { id: mailBeleg.id, belege: 1 + anhaenge, anhaenge, gelesen, uebergangen, betreff, von };
}

/** Derselbe Beleg-/Scan-/Mailweg, aber eine verlässliche Rückgabe erst nach dauerhaftem Original.
 * Kein Kontieren, keine externe KI und keine native Übernahmemarke in diesem Schritt. */
export async function proDateiAufnehmen(file, wert) {
  const proKontext = { db: getActiveDbName(), key: getSessionKey() };
  if (!proKontext.key) throw new Error('Bitte die Ablage von BookLedgerPro entsperren.');
  const m = await proMerkmale(file, wert);
  const typ = belegTyp(file.name, file.type);
  if (!typ) throw new Error('BookLedgerPro nimmt PDF, Bilder und E-Mails (.eml) an.');
  const r = typ === MAIL_TYP ? await mailEinlesen(file, 'pro-verbund', m, proKontext) : await belegAblegen(file, typ, 'pro-verbund', undefined, m, proKontext);
  if (!r?.id || r.id !== await proBelegKennung(m)) throw new Error('Der Beleg wurde nicht passend gespeichert.');
  const rec = await fileGet(r.id);
  const bytes = rec?.originalDaten ? await getOriginalBytes(r.id) : await getBelegBytes(r.id);
  if (proKontext.db !== getActiveDbName() || proKontext.key !== getSessionKey()) throw new Error('Tresor oder Mandant hat gewechselt. Die Empfangsbestätigung bleibt offen.');
  if (!rec?.proUebergabe || JSON.stringify(rec.proUebergabe) !== JSON.stringify(m) || !bytes || await proHash(bytes) !== m.sha256) throw new Error('Der gespeicherte Originalbeleg konnte nicht bestätigt werden.');
  _neu.add(r.id); _neuRollen = true;
  _importStatus = { text: 'Pro-Übergabe dauerhaft als Beleg aufgenommen. Bitte den Beleg wie gewohnt prüfen und einordnen.' };
  return { id: m.id, quelle: m.quelle, ziel: 'bookledgerpro', sha256: m.sha256, groesse: m.groesse, belegId: r.id, stand: 'im-eingang' };
}

// „X Dateien, Y MB, frei Z" — und fragen, wenn es nicht passt oder eine Datei sehr groß ist.
async function platzFrage(nehmen) {
  let est = null;
  try { est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null; } catch { est = null; }
  const plan = platzPlan(nehmen, est);
  const frei = plan.frei == null ? t('docs.platzUnbekannt') : mb(plan.frei);
  const zeile = t('docs.platzZeile').replace('{n}', String(plan.anzahl)).replace('{y}', mb(plan.bytes)).replace('{b}', mb(plan.bedarf)).replace('{z}', frei);
  if (typeof window !== 'undefined') window.__blpPlatz = { ...plan, zeile };   // Probe
  const gross = plan.gross.map((g) => '· ' + g.pfad + ' (' + mb(g.size) + ')');
  if (plan.passt === false || gross.length) {
    const teile = [zeile];
    if (plan.passt === false) teile.push(t('docs.platzPasstNicht'));
    if (gross.length) teile.push(t('docs.platzGross'), ...gross.slice(0, 8), ...(gross.length > 8 ? ['… +' + (gross.length - 8)] : []));
    teile.push('', t('docs.platzWeiter'));
    if (!confirm(teile.join('\n'))) return { weiter: false, zeile };
  }
  return { weiter: true, zeile, gross: plan.gross };
}

let _importStatus = null;   // {text, liste?} — überlebt das Neuzeichnen

function belegWerkzeuge() {
  const add = async (accept, capture) => {
    const file = await pickFile(accept, capture);
    if (!file) return;
    try {
      const r = await belegAblegen(file);
      _importStatus = r.scan ? { text: r.sicher ? t('docs.scanSicher') : t('docs.scanGanz').replace('{grund}', r.grund || '') }
        : (r.grund ? { text: t('docs.scanNicht').replace('{grund}', r.grund) } : _importStatus);
      await repaint();
    }
    catch (e) { alert(String(e.message || e)); }
  };
  // Viele auf einmal oder ein ganzer Ordner (Klaus 2026-10-14). Jeder Beleg wird einzeln
  // verschlüsselt abgelegt — OHNE Prüfung beim Einlesen (geprüft wird auf Knopfdruck, wie in
  // Workflow PDF #111). Was übersprungen wird, steht beim Namen da.
  const viele = async (ordner) => {
    const files = await pickFiles('image/*,application/pdf,.pdf', { ordner });
    if (!files.length) return;
    await dateienEinlesen(files);
  };
  const status = [];
  if (_importStatus) {
    status.push(el('p', { class: 'small', 'data-import-status': '', text: _importStatus.text }));
    if (_importStatus.uebersprungen && _importStatus.uebersprungen.length) {
      status.push(el('details', { class: 'small', 'data-import-uebersprungen': '' }, [
        el('summary', { text: t('docs.importUebersprungen').replace('{n}', String(_importStatus.uebersprungen.length)) }),
        el('ul', { class: 'hinweis-liste' }, _importStatus.uebersprungen.map((p) => el('li', { text: p }))),
      ]));
    }
    if (_importStatus.fehler && _importStatus.fehler.length) {
      status.push(el('div', { class: 'form-error small', 'data-import-fehler': '' }, [
        el('p', { text: t('docs.importFehler').replace('{n}', String(_importStatus.fehler.length)) }),
        el('ul', { class: 'hinweis-liste' }, _importStatus.fehler.map((f) => el('li', { text: f }))),
      ]));
    }
  } else status.push(el('p', { class: 'small', 'data-import-status': '' }));
  // V2 (Klaus 2026-10-26): Workflow PDF zum Scannen öffnen — Android: die Pro-App (Rückfall Web-Fassung),
  // sonst die Web-Fassung in einem neuen Fenster. Zurück kommt der Scan über Teilen (Android) oder Datei wählen.
  // In der App (Befund Tablet 2026-10-28: der Link tat nichts): Workflow PDF Pro über Android starten (BlpTresor.appOeffnen,
  // feste Paketliste), sonst ehrlich sagen, dass es fehlt. Pro-Umbau 6 (Klaus 2026-10-29): zuerst der Intent
  // de.familyprojekt.workflowpdf.pro.SCANNEN (BlpTresor.scanStarten, Scanner geht sofort auf); eine ältere Workflow PDF Pro ohne ihn
  // wird nur gestartet. Zurück kommt der Scan wie bisher über Teilen → BookLedgerPro.
  const tresorBr = typeof window !== 'undefined' && window.BLPNative && window.BLPNative.tresor;
  const scanDirekt = tresorBr && tresorBr.scanStarten;
  const appStart = tresorBr && tresorBr.appOeffnen;
  const wfKnopf = (scanDirekt || appStart)
    ? el('button', { class: 'btn', type: 'button', 'data-workflow-scan': 'app', text: t('docs.workflowScan'), title: t('docs.workflowScanApp'),
      onClick: async () => {
        try {
          const r = scanDirekt ? await scanDirekt() : (await appStart('workflow-pdf-pro'), { weg: 'app' });
          _importStatus = { text: r && r.weg === 'direkt' ? t('docs.workflowScanDirekt') : t('docs.workflowScanGestartet') };
        }
        catch (e) { _importStatus = { text: /APP_FEHLT/.test(String((e && (e.code || e.message)) || e)) ? t('docs.workflowScanFehlt') : t('docs.workflowScanFehler') }; }
        if (typeof window !== 'undefined') window.__blpWfScan = _importStatus.text;   // Probe
        await repaint();
      } })
    : el('a', {
      class: 'btn', 'data-workflow-scan': '', href: workflowScanAdresse({ android: istAndroid(navigator.userAgent) }),
      target: istAndroid(navigator.userAgent) ? '_self' : '_blank', rel: 'noopener', text: t('docs.workflowScan'), title: t('docs.workflowScanHint'),
    });
  const werkzeugKnopf = (art, text) => el('button', { class: 'btn', type: 'button', 'data-werkzeug': art, 'aria-expanded': String(_werkzeug === art), text, onClick: () => werkzeugOeffnen(art, { datei: art !== 'text' }) });
  return el('div', { class: 'card beleg-werkzeuge', 'data-beleg-werkzeuge': '' }, [
    el('div', { class: 'btn-row beleg-knoepfe' }, [
      // 📷 Scannen (Klaus 2026-10-26): der Scanner-Kern von Workflow PDF, eingebaut — Ecken, gerade ziehen, Filter,
      // Texterkennung, PDF mit Textebene → als Beleg, Text sofort suchbar. „Foto aufnehmen“ bleibt der stille Weg.
      el('button', { class: 'btn btn-primary', 'data-scan-start': '', text: t('docs.scannen'), title: t('docs.scannenHint'), onClick: () => scannerStarten() }),
      el('button', { class: 'btn', text: t('docs.camera'), onClick: () => add('image/*', 'environment') }),
      wfKnopf,
      el('button', { class: 'btn', text: t('docs.uploadMehrere'), 'data-import-viele': '', onClick: () => viele(false) }),
      el('button', { class: 'btn', text: t('docs.ordner'), 'data-import-ordner': '', onClick: () => viele(true) }),
      // Stapel prüfen (09.12.2026): ein gescannter Stapel → Belege; Lesen, Trennen und Vorschläge laufen im Hintergrund.
      el('button', { class: 'btn', text: t('docs.stapel'), title: t('docs.stapelHint'), 'data-stapel-start': '', onClick: async () => (await import('../stapelPruefen.js')).stapelOeffnen() }),
      werkzeugKnopf('text', t('docs.werkzeugText')),
      werkzeugKnopf('erechnung', t('docs.werkzeugERechnung')),
      werkzeugKnopf('bank', t('docs.bankImport')),
    ]),
    ablageFlaeche(),
    ...status,
    el('div', { class: 'werkzeug-platz', 'data-werkzeug-platz': '' }, [werkzeugInhalt(_werkzeug)]),
  ]);
}

// Was ein Werkzeug-Knopf aufmacht. Text erfassen behält seinen Text über ein Neuzeichnen (_schnellText).
let _werkzeug = null;
function werkzeugInhalt(art) {
  return art === 'text' ? schnellerfassung() : art === 'erechnung' ? eRechnungKarte() : art === 'bank' ? bankImportKarte() : null;
}
function werkzeugOeffnen(art, { datei = false } = {}) {
  _werkzeug = _werkzeug === art ? null : art;
  const platz = document.querySelector('[data-werkzeug-platz]');
  if (!platz) return;
  const inhalt = werkzeugInhalt(_werkzeug);
  platz.replaceChildren(...(inhalt ? [inhalt] : []));
  for (const k of document.querySelectorAll('[data-werkzeug]')) k.setAttribute('aria-expanded', String(k.dataset.werkzeug === _werkzeug));
  if (!inhalt) return;
  // E-Rechnung und Bankauszug: die Dateiwahl geht gleich auf (noch im selben Tipp, sonst blockt der Browser sie).
  if (datei) { const b = inhalt.querySelector('[data-werkzeug-datei]'); if (b) b.click(); }
  else { const ta = inhalt.querySelector('textarea'); if (ta) ta.focus(); }
}

// Die Ablagefläche (Klaus: „ich will da einen Beleg reinziehen … per Copy-Paste oder per Maus reinziehen“). Hineinziehen,
// Strg+V, am Tablet lange drücken → „Einfügen“ (darum bearbeitbar, aber ohne Tastatur: inputmode none), oder der Knopf
// „Einfügen“ (liest die Zwischenablage, wo das Gerät es erlaubt). Text wird hier nicht angenommen — dafür „Text erfassen“.
function ablageFlaeche() {
  const satz = el('span', { class: 'ablage-satz', text: t('docs.ablage') });
  const flaeche = el('div', { class: 'beleg-ablage', 'data-beleg-ablage': '', contenteditable: 'true', inputmode: 'none', spellcheck: 'false',
    role: 'textbox', 'aria-label': t('docs.ablage'), tabindex: '0' }, [icon('pb-import'), satz]);
  const zuruecksetzen = () => { if (flaeche.childNodes.length !== 2 || !flaeche.contains(satz)) flaeche.replaceChildren(icon('pb-import'), satz); };
  flaeche.addEventListener('beforeinput', (e) => { if (e.inputType !== 'insertFromPaste' && e.inputType !== 'insertFromDrop') e.preventDefault(); });
  flaeche.addEventListener('input', zuruecksetzen);
  flaeche.addEventListener('paste', (e) => {
    e.preventDefault(); e.stopPropagation();
    if (!belegeAnnehmen(zwischenablageDateien(e.clipboardData))) ablageMeldung(t('docs.ablageKeinBild'));
  });
  flaeche.addEventListener('dragover', (e) => { if (mitDateien(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; flaeche.classList.add('ablage-aktiv'); } });
  flaeche.addEventListener('dragleave', () => flaeche.classList.remove('ablage-aktiv'));
  flaeche.addEventListener('drop', (e) => {
    flaeche.classList.remove('ablage-aktiv'); e.preventDefault(); e.stopPropagation();
    if (!mitDateien(e) || !belegeAnnehmen(e.dataTransfer.files)) ablageMeldung(t('docs.ablageKeinBild'));
  });
  const einfuegen = el('button', { class: 'btn btn-sm', type: 'button', 'data-ablage-einfuegen': '', text: t('docs.ablageKnopf'), onClick: ausZwischenablage });
  return el('div', { class: 'ablage-zeile' }, [flaeche, einfuegen]);
}
function ablageMeldung(text) {
  _importStatus = { text };
  const st = document.querySelector('[data-import-status]'); if (st) st.textContent = text;
}
// „Einfügen“-Knopf: die Zwischenablage lesen (Bilder, PDF). Verweigert das Gerät es, sagt die Meldung den anderen Weg.
async function ausZwischenablage() {
  const cb = typeof navigator !== 'undefined' && navigator.clipboard;
  if (!cb || !cb.read) { ablageMeldung(t('docs.ablageNichtErlaubt')); return; }
  try {
    const dateien = [];
    for (const item of await cb.read()) {
      const typ = item.types.find((x) => /^(image\/|application\/pdf$)/.test(x));
      if (typ) { const b = await item.getType(typ); dateien.push(new File([b], 'image.' + (typ.split('/')[1] || 'png'), { type: typ })); }
    }
    if (!belegeAnnehmen(dateien)) ablageMeldung(t('docs.ablageKeinBild'));
  } catch { ablageMeldung(t('docs.ablageNichtErlaubt')); }
}

// Der Archiv-Kasten unter der Liste: was mit den Belegen geschieht (verschlüsselt, Workflow PDF). Nur Erklärung.
function archivKarte() {
  return el('div', { class: 'card beleg-archiv', 'data-beleg-archiv': '' }, [
    el('h2', { class: 'card-title', text: t('docs.archive') }),
    el('p', { class: 'muted small', text: t('docs.archiveHint') + ' ' + t('docs.workflowScanHint') }),
  ]);
}

// 📷 Scannen mit dem eingebauten Scanner-Kern (src/ui/scanner.js). Das fertige PDF (Marke „Workfloh PDF · Scannen“)
// geht durch dateienEinlesen wie jede Datei: Stand „eigen“, Text aus der Textebene gleich am Beleg gemerkt.
async function scannerStarten(dateien) {
  _importStatus = { text: t('docs.scannerLaedt') }; const st = document.querySelector('[data-import-status]'); if (st) st.textContent = _importStatus.text;
  try {
    await scannen({ titel: t('docs.scannenTitel'), fertigText: t('docs.scanFertig'), dateien, qualitaet: (getSettings() || {}).scanQualitaet, fertig: async (file) => { await dateienEinlesen([file], { quelle: 'scanner' }); } });
    _importStatus = { text: '' }; const st2 = document.querySelector('[data-import-status]'); if (st2) st2.textContent = '';
  } catch (e) {
    _importStatus = { text: t('docs.scannerFehlt').replace('{e}', String((e && e.message) || e)) };
    const st2 = document.querySelector('[data-import-status]'); if (st2) st2.textContent = _importStatus.text;
  }
}

// Viele Dateien auf einmal (Mehrfach-Auswahl, Ordner, Teilen, „Öffnen mit"). Jeder Beleg wird einzeln
// verschlüsselt abgelegt — OHNE Prüfung beim Einlesen (geprüft wird auf Knopfdruck, wie in Workflow PDF
// #111). Was übersprungen wird, steht beim Namen da. `quelle` = 'teilen' für Dateien aus der Teilen-Liste.
async function dateienEinlesen(files, { quelle } = {}) {
  {
    const { nehmen, ueberspringen } = belegDateienWaehlen(files);
    const platz = await platzFrage(nehmen);
    if (!platz.weiter) {
      _importStatus = { text: platz.zeile + ' — ' + t('docs.platzAbgebrochen') };
      if (typeof window !== 'undefined') window.__blpImport = { abgelegt: 0, uebersprungen: ueberspringen, fehler: [], abgebrochen: true };   // Probe
      await repaint(); return;
    }
    const fehler = [], ohneScan = [];
    _neu = new Set();
    let n = 0, scans = 0, ganz = 0;
    let eigen = 0, gelesen = 0, mails = 0, mailAnhaenge = 0;
    const angebote = [];   // Rundlauf Workflow PDF: zugeordnete Angebotsnummern
    const mailUebergangen = [];
    for (let i = 0; i < nehmen.length; i++) {
      _importStatus = { text: t('docs.importLaeuft').replace('{i}', String(i + 1)).replace('{n}', String(nehmen.length)) };
      const st = document.querySelector('[data-import-status]');
      if (st) st.textContent = _importStatus.text;
      try {
        if (nehmen[i].typ === MAIL_TYP || istMailDatei(nehmen[i].file.name, nehmen[i].typ)) {
          const mr = await mailEinlesen(nehmen[i].file, quelle);
          n += mr.belege; mails++; mailAnhaenge += mr.anhaenge; gelesen += mr.gelesen;
          mailUebergangen.push(...mr.uebergangen.map((x) => `${mr.betreff || 'Mail'}: ${x}`));
          continue;
        }
        const r = await belegAblegen(nehmen[i].file, nehmen[i].typ, quelle); n++;
        if (r && r.id) _neu.add(r.id);
        if (r.eigen) eigen++;
        if (r.angebot) angebote.push(r.angebot);
        // Eigener Scan (Marke „Workfloh PDF · Scannen“, aus dem eingebauten Scanner oder geteilt): der erkannte Text aus der
        // Textebene wird gleich am Beleg gemerkt (verschlüsselt) → Wort- und Bedeutungssuche (Klaus 2026-10-26). Keine KI
        // dabei; vor einer Kontierung prüft kiTextFreigabe den Text wie bisher. Die Textebene IST die Texterkennung — jedes
        // Wort zählt (kein Mindestmaß wie vor Vision); ohne Textebene holt „Text aus dem PDF übernehmen“ ihn später.
        if (r.eigen && r.id && await textebeneMerken(r.id, nehmen[i].file)) gelesen++;
        if (r.scan) { scans++; if (!r.sicher) ganz++; } else if (r.grund) ohneScan.push(`${nehmen[i].pfad}: ${r.grund}`);
      } catch (e) { fehler.push(`${nehmen[i].pfad}: ${String((e && e.message) || e)}`); }
    }
    const zusatz = (scans ? ' ' + t('docs.scanAnzahl').replace('{n}', String(scans)).replace('{g}', String(ganz)) : '')
      + (eigen ? ' ' + t('docs.eigeneScans').replace('{n}', String(eigen)) : '')
      + (gelesen ? ' ' + t('docs.scanTextGemerkt').replace('{n}', String(gelesen)) : '')
      + (mails ? ' ' + t('docs.mailAbgelegt').replace('{m}', String(mails)).replace('{a}', String(mailAnhaenge)) : '')
      + (angebote.length ? ' ' + t('docs.angebotZugeordnet').replace('{n}', String(angebote.length)) : '');
    const vorsatz = quelle === 'teilen' ? t('docs.teilenEmpfangen').replace('{n}', String(nehmen.length + ueberspringen.length)) + ' · ' : '';
    _importStatus = {
      text: vorsatz + platz.zeile + ' · ' + t('docs.importFertig').replace('{n}', String(n)) + zusatz,
      uebersprungen: ueberspringen.map((u) => u.pfad),
      fehler: fehler.concat(ohneScan.map((x) => t('docs.scanNicht').replace('{grund}', x))),
      uebergangen: mailUebergangen,
    };
    if (typeof window !== 'undefined') window.__blpImport = { abgelegt: n, uebersprungen: ueberspringen, fehler, scans, ganz, ohneScan, eigen, gelesen, mails, mailAnhaenge, mailUebergangen, angebote, quelle: quelle || null };   // Probe
    _neuRollen = _neu.size > 0;
    await repaint();
  }
}

// ---- Prüfung auf Knopfdruck (Klaus 2026-10-14) ------------------------------

const _pruefLaeuft = new Set();   // Kennungen, die gerade geprüft werden
let _pruefStapel = null;          // {i, n, name} beim „Alle ungeprüften prüfen", sonst null
let _pruefStapelErgebnis = null;  // Satz nach dem letzten Stapel

async function pruefeEinen(b, { zeigen = true } = {}) {
  _pruefLaeuft.add(b.id);
  await repaint();
  let p;
  try { p = await pruefeBeleg(b.id); }
  catch (e) { _pruefLaeuft.delete(b.id); await repaint(); alert(String((e && e.message) || e)); return null; }
  finally { _pruefLaeuft.delete(b.id); }
  await repaint();
  if (zeigen) await berichtOeffnen(b, p);
  return p;
}

async function berichtOeffnen(b, vorhanden) {
  const p = vorhanden || await pruefBericht(b.id);
  const E = await pruefKern().catch(() => null);
  const ki = await kiVermerke(b.id);
  await pruefberichtZeigen(b.name, p, E, ki, {
    erneut: async () => { await pruefeEinen(b); },
  });
}

// Prüfen über eine Auswahl (Befund Tablet 2026-10-28, wie Workflow PDF Pro): Haken an den Zeilen, „Ungeprüfte wählen“ hakt die
// ungeprüften an, „Prüfen (N)“ prüft genau die gewählten — Beleg für Beleg, in der App als Hintergrundaufgabe.
const _wahl = new Set();
async function gewaehltePruefen(belege) {
  const liste = (belege || []).filter((b) => _wahl.has(b.id) && ['offen', 'eigen'].includes(pruefStandVon(b)));
  if (!liste.length || _pruefStapel) return;
  let w = 0, u = 0, gemacht = 0;
  const aufgabe = typeof window !== 'undefined' && window.ProHintergrund
    ? await window.ProHintergrund.beginnen({ art: 'pruefen', titel: t('docs.pruefenTitel') }).catch(() => null) : null;
  try {
    for (let i = 0; i < liste.length; i++) {
      if (aufgabe?.signal?.aborted) break;
      _pruefStapel = { i: i + 1, n: liste.length, name: liste[i].name };
      aufgabe?.stand(t('docs.pruefenLaeuft').replace('{i}', String(i + 1)).replace('{n}', String(liste.length)), i, liste.length);
      const p = await pruefeEinen(liste[i], { zeigen: false });
      _wahl.delete(liste[i].id); gemacht++;
      if (p && p.stand === PRUEF_STAND.WARNUNG) w++;
      if (!p || p.stand === PRUEF_STAND.UNGEPRUEFT) u++;
    }
  } finally { aufgabe?.ende(); }
  _pruefStapel = null;
  if (gemacht < liste.length) { _pruefStapelErgebnis = t('docs.pruefenAngehalten').replace('{i}', String(gemacht)).replace('{n}', String(liste.length)); await repaint(); return; }
  _pruefStapelErgebnis = t('docs.pruefenFertig').replace('{n}', String(liste.length)).replace('{w}', String(w)).replace('{u}', String(u));
  await repaint();
}

function pruefKnopf(b) {
  const stand = pruefStandVon(b);
  if (!stand) return el('span', { class: 'muted small', text: '—' });
  if (_pruefLaeuft.has(b.id)) return el('span', { class: 'small pruef-laeuft', 'data-pruefung': 'laeuft', role: 'status', title: t('beleg.laeuft'), 'aria-label': t('beleg.laeuft') }, [drehkreis()]);
  const text = { offen: t('beleg.offen'), eigen: t('beleg.eigen'), warnung: t('beleg.warnung'), sauber: t('beleg.sauber'), ungeprueft: t('beleg.ungeprueft') }[stand];
  const nachholen = stand === 'offen' || stand === 'eigen';
  // Flache Zeile (Leitfaden § 5): nur das kleine Zustandssymbol, der Satz steht im title/aria-label.
  const knopf = el('button', {
    class: 'zustand-knopf zustand-' + stand, type: 'button', title: text, 'aria-label': text,
    'data-pruefung': stand,
    ...(nachholen ? { 'data-pruef-nachholen': '' } : { 'data-pruef-bericht': '' }),
    onClick: () => (nachholen ? pruefeEinen(b) : berichtOeffnen(b)),
  }, [icon(PRUEF_SYMBOL[stand] || 'blp-offen')]);
  const teile = [knopf];
  if (b.kiEntfernt && b.kiEntfernt.anzahl) {
    teile.push(el('button', { class: 'zustand-knopf zustand-gereinigt', type: 'button', 'data-ki-gereinigt': '', title: t('beleg.gereinigt'), 'aria-label': t('beleg.gereinigt'), onClick: () => berichtOeffnen(b) }, [icon('blp-ki')]));
  }
  return el('span', { class: 'zustand-zelle' }, teile);
}

function pruefLeiste(belege) {
  const offen = ungepruefte(belege);
  const teile = [];
  if (_pruefStapel) {
    // Drehkreis + Balken: man sieht, DASS es läuft und WIE WEIT (Klaus 2026-10-14).
    teile.push(el('div', { class: 'pruef-stapel', 'data-pruef-stapel': 'laeuft', role: 'status' }, [
      el('div', { class: 'small pruef-laeuft' }, [drehkreis(),
        t('docs.pruefenLaeuft').replace('{i}', String(_pruefStapel.i)).replace('{n}', String(_pruefStapel.n))]),
      el('progress', { max: String(_pruefStapel.n), value: String(_pruefStapel.i - 1), 'data-pruef-balken': '' }),
      el('div', { class: 'muted small', text: _pruefStapel.name || '' }),
    ]));
  } else {
    const gew = belege.filter((b) => _wahl.has(b.id) && ['offen', 'eigen'].includes(pruefStandVon(b))).length;
    if (offen.length) teile.push(el('button', { class: 'btn btn-sm', type: 'button', 'data-pruef-alle': '', 'data-pruef-wahl-ungeprueft': '',
      text: t('docs.ungeprueftWaehlen').replace('{n}', String(offen.length)), onClick: () => { for (const b of offen) _wahl.add(b.id); repaint(); } }));
    if (_wahl.size) teile.push(el('button', { class: 'btn btn-sm', type: 'button', 'data-wahl-aufheben': '', text: t('docs.wahlAufheben'),
      onClick: () => { _wahl.clear(); repaint(); } }));
    if (gew) teile.push(el('button', { class: 'btn btn-sm btn-primary', type: 'button', 'data-pruef-gewaehlt': String(gew),
      text: t('docs.gewaehltePruefen').replace('{n}', String(gew)), onClick: () => gewaehltePruefen(belege) }));
  }
  if (!_pruefStapel && _pruefStapelErgebnis) teile.push(el('span', { class: 'muted small', 'data-pruef-stapel': 'fertig', text: _pruefStapelErgebnis }));
  return teile.length ? el('div', { class: 'btn-row pruef-leiste' }, teile) : null;
}

// Belegliste für Hunderte (Leitfaden § 5, Klaus 2026-10-28): eine flache Zeile je Beleg — Zustandssymbol, gekürzter Name,
// Datum, Größe, Verknüpfung, ⋯ für alle Knöpfe. Eine Mail ist eine Gruppe, ihre Anhänge darunter aufklappbar; „Alle zu/auf“.
const GRUPPEN_KEY = 'blpr_belege_gruppen';
function gruppenMerk() { try { return JSON.parse(localStorage.getItem(GRUPPEN_KEY) || 'null') || alleAuf(); } catch { return alleAuf(); } }
function gruppenSetzen(m) { try { localStorage.setItem(GRUPPEN_KEY, JSON.stringify(m)); } catch { /* nur Komfort */ } }

// Datum in der Liste: heute mit Uhrzeit („heute 17:07“ — Klaus: „gerade erst importiert mit Uhrzeit … dann könnte ich das vergleichen“).
function datumKurz(iso) {
  const s = String(iso || ''); if (!s) return '';
  const d = new Date(s); if (isNaN(d)) return s.slice(0, 10);
  const heute = new Date();
  if (d.toDateString() === heute.toDateString()) return t('docs.heute') + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  return s.slice(0, 10);
}
function zeitVoll(iso) { const d = new Date(String(iso || '')); return isNaN(d) ? String(iso || '') : d.toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' }); }

function belegZeile(b, visionBereit, { anhangVon = null, gruppe = null, zu = false } = {}) {
  const unter = [
    ...(b.original ? [el('div', { class: 'muted small zeile-unter', 'data-scan': b.scan && b.scan.sicher ? 'sicher' : 'ganz',
      text: (b.scan && b.scan.sicher ? t('docs.scanMarkeSicher') : t('docs.scanMarkeGanz')) + ' · ' + t('docs.originalLiegtBei') })] : []),
    mailZeile(b), angebotZeile(b), positionenZeile(b),
  ].filter(Boolean);
  // Einzeilig und gekürzt (Befund Tablet 2026-10-28: Zeilen brachen 3–4-zeilig); voller Text per Maus (title) oder Tipp (.voll).
  for (const u of unter) if (!u.title) u.title = u.textContent || '';
  const klapp = gruppe && gruppe.anhaenge.length ? el('button', {
    class: 'gruppe-klapp', type: 'button', 'data-gruppe-klapp': b.id, 'aria-expanded': zu ? 'false' : 'true',
    title: t(zu ? 'docs.liste.aufklappen' : 'docs.liste.zuklappen'), 'aria-label': t(zu ? 'docs.liste.aufklappen' : 'docs.liste.zuklappen'),
    onClick: () => { gruppenSetzen(gruppeUmschalten(gruppenMerk(), b.id)); repaint(); },
  }, [icon('blp-pfeil'), el('span', { class: 'gruppe-zahl', text: String(gruppe.anhaenge.length) })]) : null;
  const name = el('div', { class: 'zeile-name' }, [
    klapp,
    anhangVon ? icon('blp-anhang', 'zeile-anhang-ic') : null,
    el('span', { class: 'beleg-name', title: b.name + ' · ' + (b.mediaType || ''), text: b.name }),
    _neu.has(b.id) ? el('span', { class: 'neu-marke', 'data-neu': '', text: t('docs.neu') }) : null,
  ].filter(Boolean));
  return el('tr', {
    class: 'beleg-zeile' + (anhangVon ? ' beleg-anhang' : '') + (gruppe && gruppe.anhaenge.length ? ' beleg-gruppe' : '') + (_neu.has(b.id) ? ' beleg-neu' : ''),
    'data-beleg-zeile': b.id, ...(anhangVon ? { 'data-anhang-von': anhangVon } : {}), ...(anhangVon && zu ? { hidden: true } : {}),
  }, [
    el('td', { class: 'pruef-zelle', 'data-beleg-id': b.id }, [
      el('input', { type: 'checkbox', class: 'beleg-wahl', 'data-beleg-wahl': b.id, 'aria-label': t('docs.wahlEiner').replace('{n}', b.name || ''),
        ...(_wahl.has(b.id) ? { checked: true } : {}), onChange: (e) => { if (e.target.checked) _wahl.add(b.id); else _wahl.delete(b.id); repaint(); } }),
      pruefKnopf(b)]),
    // Tipp auf den Namen → Vorschau mit dem Dokument, Löschen und Weitergeben (Befund Tablet 2026-10-29).
    el('td', { class: 'name-zelle', 'data-vorschau-oeffnen': b.id, title: t('docs.vorschau.oeffnen'),
      onClick: (e) => { if (!e.target.closest('button,a,input,summary,details')) belegVorschau(b, { loeschen: () => belegLoeschen(b), angaben: unter.map((u) => u.textContent) }); } }, [name, ...unter]),
    el('td', { class: 'muted small mono datum-zelle', title: zeitVoll(b.createdAt), text: datumKurz(b.createdAt) }),
    el('td', { class: 'num muted small groesse-zelle', text: formatBytes(b.size) }),
    el('td', { class: 'link-zelle' }, b.buchungId ? [el('span', { class: 'link-marke', title: t('docs.verknuepft'), 'aria-label': t('docs.verknuepft'), 'data-verknuepft': '' }, [icon('pb-link')])] : []),
    el('td', { class: 'actions' }, [el('div', { class: 'zeilen-knoepfe' }, [gebenKnopf(b), zeilenMenue(b, visionBereit)])]),
  ]);
}

// ⋯-Menü einer Zeile: alle Knöpfe (Texterkennung, Original, Löschen) und die Angaben, die nicht in die Zeile passen.
function zeilenMenue(b, visionBereit) {
  const liste = el('div', { class: 'zeilen-menue-liste', role: 'menu' }, [
    el('div', { class: 'muted small zeilen-menue-info', 'data-menue-info': '' }, [
      el('div', { text: b.name }),
      el('div', { text: (b.mediaType || '') + ' · ' + formatBytes(b.size) }),
      el('div', { title: t('docs.keepUntil'), text: t('docs.keepUntil') + ': ' + aufbewahrungBis(b.createdAt) }),
    ]),
    belegAktionen(b, visionBereit),
  ]);
  const d = el('details', { class: 'zeilen-menue', 'data-zeilen-menue': b.id }, [
    el('summary', { class: 'zeilen-menue-knopf', title: t('docs.liste.mehr'), 'aria-label': t('docs.liste.mehr') }, [icon('blp-mehr')]),
    liste,
  ]);
  d.addEventListener('toggle', () => {
    // Die Liste liegt auf eigener Ebene (app.css); solange ein Menü fest am Fenster hängt, nicht – sonst hinge es an der Liste
    d.closest('.beleg-liste-karte')?.toggleAttribute('data-menue-offen', !!document.querySelector('details.zeilen-menue[open]'));
    if (!d.open) { liste.removeAttribute('style'); return; }
    for (const x of document.querySelectorAll('details.zeilen-menue[open]')) if (x !== d) x.open = false;
    menueLegen(d.querySelector('summary'), liste);
  });
  return d;
}
// Befund Tablet 2026-10-29 abends (Klaus: „ich kann es erst nach Scrollen sehen … der Container müsste sich selber erweitern“): das Menü
// hängt nicht mehr in der Tabellenkarte (die schnitt es ab), sondern liegt fest am Fenster, so hoch wie seine Einträge — unter dem ⋯,
// oder darüber, wenn unten kein Platz ist. Nur wenn es höher als das ganze Fenster ist, rollt es in sich.
function menueLegen(knopf, liste) {
  if (!knopf || typeof innerHeight === 'undefined') return;
  const r = knopf.getBoundingClientRect(), rand = 8;
  liste.style.position = 'fixed'; liste.style.maxHeight = (innerHeight - 2 * rand) + 'px'; liste.style.overflowY = 'auto';
  liste.style.top = '0px'; liste.style.left = '0px'; liste.style.right = 'auto';
  const w = liste.offsetWidth, h = liste.offsetHeight;
  let top = r.bottom + 2;
  if (top + h > innerHeight - rand) top = r.top - 2 - h >= rand ? r.top - 2 - h : Math.max(rand, innerHeight - rand - h);
  liste.style.top = Math.round(top) + 'px';
  liste.style.left = Math.round(Math.max(rand, Math.min(innerWidth - rand - w, r.right - w))) + 'px';
}
if (typeof document !== 'undefined') {
  // Fest am Fenster heißt: beim Rollen der Seite rückt das Menü mit seinem ⋯ mit; ist das ⋯ aus dem Bild, geht es zu.
  document.addEventListener('scroll', (e) => {
    for (const x of document.querySelectorAll('details.zeilen-menue[open]')) {
      if (e.target instanceof Node && x.contains(e.target)) continue;
      const k = x.querySelector('summary'), r = k.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) { x.open = false; continue; }
      menueLegen(k, x.querySelector('.zeilen-menue-liste'));
    }
  }, true);
  document.addEventListener('click', (e) => {
    for (const x of document.querySelectorAll('details.zeilen-menue[open]')) if (!x.contains(e.target)) x.open = false;
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') for (const x of document.querySelectorAll('details.zeilen-menue[open]')) x.open = false; });
}

function belegListe(belege, visionBereit) {
  if (!belege.length) return emptyState('empty-documents.png', t('docs.empty'));
  const merk = gruppenMerk();
  const gruppen = belegGruppen(belege, MAIL_TYP);
  const rows = [];
  for (const g of gruppen) {
    const zu = g.anhaenge.length ? gruppeZu(merk, g.beleg.id) : false;
    rows.push(belegZeile(g.beleg, visionBereit, { gruppe: g, zu }));
    for (const a of g.anhaenge) rows.push(belegZeile(a, visionBereit, { anhangVon: g.beleg.id, zu }));
  }
  const mitGruppen = gruppen.some((g) => g.anhaenge.length);
  const alleSindZu = mitGruppen && gruppen.filter((g) => g.anhaenge.length).every((g) => gruppeZu(merk, g.beleg.id));
  const kopf = el('div', { class: 'liste-kopf' }, [
    el('span', { class: 'muted small', 'data-belege-zahl': String(belege.length), text: t('docs.liste.zahl').replace('{n}', String(belege.length)) }),
    mitGruppen ? el('button', { class: 'btn btn-sm', type: 'button', 'data-gruppen-alle': alleSindZu ? 'auf' : 'zu',
      text: t(alleSindZu ? 'docs.liste.alleAuf' : 'docs.liste.alleZu'), onClick: () => { gruppenSetzen(alleSindZu ? alleAuf() : alleZu()); repaint(); } }) : null,
  ]);
  return el('div', { class: 'card no-pad beleg-liste-karte' }, [
    pruefLeiste(belege),
    kopf,
    el('table', { class: 'table beleg-liste' + (gebenInApp() ? ' geben-app' : ' geben-pwa') }, [
      el('thead', {}, el('tr', {}, [
        el('th', { class: 'pruef-zelle', title: t('docs.pruefung'), 'aria-label': t('docs.pruefung') }), el('th', { text: t('docs.name') }),
        el('th', { class: 'datum-zelle', text: t('docs.date') }), el('th', { class: 'num groesse-zelle', text: t('docs.size') }),
        el('th', { class: 'link-zelle' }), el('th', { class: 'actions' }),
      ])),
      el('tbody', {}, rows),
    ]),
  ]);
}

// Herkunft aus einer geteilten Mail (Klaus 2026-10-26): am Mail-Beleg „📧 Mail von … · n Anhänge", am Anhang „📎 aus Mail …".
function angebotZeile(b) {
  if (!b.angebot || !b.angebot.id) return null;
  return el('div', { class: 'muted small', 'data-angebot-beleg': b.angebot.id, text: t('docs.angebotZeile').replace('{nr}', b.angebot.nummer || '—') });
}
function mailZeile(b) {
  if (b.mediaType === MAIL_TYP) {
    const m = b.mail || {};
    return el('div', { class: 'muted small', 'data-mail': 'mail', text: t('docs.mailVon').replace('{von}', m.von || '—').replace('{n}', String(m.anhaenge || 0)) });
  }
  if (b.mail && b.mail.mailId) {
    return el('div', { class: 'muted small', 'data-mail': 'anhang', text: t('docs.mailAnhang').replace('{betreff}', b.mail.betreff || '—').replace('{von}', b.mail.von || '—') });
  }
  return null;
}

// Positionen (Steuer-Plan S1, Klaus 2026-10-26): „n Positionen · Summe stimmt" — ein Tipp klappt die Tabelle auf.
function positionenZeile(b) {
  if (!b.positionenAnzahl) return null;
  const wrap = el('div', { class: 'small', 'data-positionen': String(b.positionenAnzahl) });
  const knopf = el('button', { class: 'btn btn-link btn-sm', type: 'button', 'data-positionen-zeigen': '',
    text: t('docs.positionen').replace('{n}', String(b.positionenAnzahl)) + (b.positionenStimmt === true ? t('docs.positionenStimmt') : b.positionenStimmt === false ? t('docs.positionenWeicht') : '') });
  let offen = null;
  knopf.addEventListener('click', async () => {
    if (offen) { offen.remove(); offen = null; return; }
    const pos = await getBelegPositionen(b.id);
    if (!pos) return;
    offen = el('div', { class: 'positionen' }, [
      el('table', { class: 'table small', 'data-positionen-tabelle': '' }, [
        el('thead', {}, el('tr', {}, [el('th', { text: t('docs.posBezeichnung') }), el('th', { class: 'num', text: t('docs.posMenge') }), el('th', { class: 'num', text: t('docs.posEinzel') }), el('th', { class: 'num', text: t('docs.posBetrag') }), el('th', { text: t('docs.posUst') })])),
        el('tbody', {}, pos.positionen.map((p) => el('tr', {}, [
          el('td', {}, [p.beschreibung, p.hinweis ? el('div', { class: 'hint-error', 'data-position-hinweis': '', text: p.hinweis }) : null]), el('td', { class: 'num', text: String(p.menge).replace('.', ',') }),
          el('td', { class: 'num', text: p.einzelpreisCent != null ? formatEuro(p.einzelpreisCent) : '' }),
          el('td', { class: 'num', text: formatEuro(p.betragCent) }), el('td', { text: p.ustSatz != null ? p.ustSatz + ' %' : (p.kz || '') }),
        ]))),
      ]),
      el('p', { class: 'muted small', text: t('docs.posSumme').replace('{s}', formatEuro(pos.summeCent)).replace('{r}', pos.erkannteSummeCent != null ? formatEuro(pos.erkannteSummeCent) : '—') + ' ' + t('docs.posHinweis') }),
      ...(pos.hinweise || []).map((h) => el('p', { class: 'hint-error small', 'data-positionen-hinweis': '', text: t('betrag.pruefen').replace('{g}', h) })),
    ]);
    wrap.appendChild(offen);
  });
  wrap.appendChild(knopf);
  return wrap;
}

function belegAktionen(b, visionBereit) {
  const wrap = el('div', { class: 'btn-row' });
  wrap.appendChild(gebenKnopf(b, { imMenue: true }));
  // Texterkennung: mit Vision für Bilder und PDFs; ein PDF mit Textebene (z. B. ein Scan aus Workflow PDF)
  // braucht keine Vision — der Knopf steht dann auch ohne Schlüssel (Klaus 2026-10-26).
  const pdf = b.mediaType === 'application/pdf';
  if ((visionBereit && /^(image\/|application\/pdf)/.test(b.mediaType)) || pdf) {
    wrap.appendChild(el('button', {
      class: 'btn btn-sm', text: pdf && !visionBereit ? t('docs.textebene') : t('docs.ocr'), 'data-texterkennung': '',
      onClick: () => visionExtraktion(b),
    }));
    // TEMPORÄR: Browser-Test-Marke für den Scan→OCR→Vorschlag-Pfad (co-located am OCR-Knopf).
    wrap.appendChild(testMarke('beleg-ocr', 'Texterkennung (Vision EU)'));
  }
  if (b.original) {
    wrap.appendChild(el('button', {
      class: 'btn btn-sm', type: 'button', 'data-original-laden': '', text: t('docs.originalLaden'),
      onClick: async () => {
        const bytes = await getOriginalBytes(b.id);
        if (!bytes) { alert(t('docs.originalFehlt')); return; }
        const url = URL.createObjectURL(new Blob([bytes], { type: b.original.mediaType || 'application/octet-stream' }));
        const a = el('a', { href: url, download: b.original.name || 'Foto' });
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        if (typeof window !== 'undefined') window.__blpOriginal = { name: b.original.name, groesse: bytes.length };   // Probe
      },
    }));
  }
  // „Original speichern …“ mit dem echten Namen (gemeinsamer Tresor-Plan 2026-11-03, Punkt 6). In der App geht der Tipp an
  // Androids Speichern-Dialog; liegt das Ziel im Tresorordner, fragt die App nach (native/blp-native.js).
  wrap.appendChild(el('button', {
    class: 'btn btn-sm', type: 'button', 'data-beleg-speichern': b.id, text: t('docs.speichern'),
    onClick: async () => {
      const bytes = await getBelegBytes(b.id);
      if (!bytes) { alert(t('docs.geben.fehlt')); return; }
      const url = URL.createObjectURL(new Blob([bytes], { type: b.mediaType || 'application/octet-stream' }));
      const a = el('a', { href: url, download: b.name || 'Beleg' });
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    },
  }));
  wrap.appendChild(el('button', { class: 'btn btn-sm', text: t('common.delete'), onClick: () => belegLoeschen(b) }));
  return wrap;
}

// Löschen mit denselben Regeln überall (⋯-Menü und Vorschau): verknüpft → nicht löschbar (GoBD), sonst Rückfrage mit Frist.
async function belegLoeschen(b) {
  if (b.buchungId) { alert(t('docs.deleteLinked')); return false; }
  const frist = istAufbewahrungspflichtig(b) ? `\n\n${t('docs.deleteRetention')} ${aufbewahrungBis(b.createdAt)}` : '';
  if (!confirm(t('docs.confirmDelete') + frist)) return false;
  await deleteBeleg(b.id); await repaint();
  return true;
}

// Der OCR-Text (oder ein eingefügter Text) geht als Nächstes an die Kontierung (Mistral EU).
// Steht darin eine Anweisung an eine KI, hält es EINMAL an (Klaus 2026-10-14: „Ja, einmal
// anhalten"). Ohne Mistral-Schlüssel geht nichts hinaus — dann gibt es auch keinen Halt.
// ⚠ Fehlt die Prüfliste, geht NICHTS an die KI (fail-closed) — es wird gesagt.
async function kiTextFreigabe(text) {
  let mistral = false;
  try { mistral = await isMistralConfigured(); } catch { mistral = false; }
  if (!mistral) return { kiText: text, nurLokal: false };
  let PM;
  try { PM = await prueferMail(); }
  catch { return { kiText: text, nurLokal: true, hinweis: t('beleg.prueflisteFehlt') }; }
  const zeilen = kiAnweisungZeilen(PM.pruefeMail(String(text || '')));
  if (!zeilen.length) return { kiText: text, nurLokal: false };
  const wahl = await textHalt(zeilen);
  if (typeof window !== 'undefined') window.__blpTextHalt = { zeilen, wahl };   // Probe
  return textNachWahl(text, zeilen, wahl);
}

// Texterkennung eines Belegs (Klaus 2026-10-14). Bis hierher ging die ORIGINALDATEI an die OCR
// (PDF samt unsichtbarem Text, Foto samt EXIF). Jetzt, in dieser Reihenfolge:
//   1. noch nie geprüft → einmal fragen („Jetzt prüfen" / „Ohne Prüfung weiter");
//      auffällig → einmal anhalten.
//   2. reinigen: PDF als gezeichnete Seitenbilder, versteckter Text zugedeckt; Foto neu gezeichnet.
//      Versteckter Text gefunden → einmal anhalten („Ohne ihn senden" / „Abbrechen").
//   3. der bisherige Hinweis, dass etwas das Gerät verlässt (confirm).
//   4. OCR je Seitenbild; danach der Vermerk am Beleg (was nicht mitging).
//   5. der erkannte Text → Halt bei einer Anweisung an eine KI → Kontierung.
// Abbrechen heißt an jeder Stelle: nichts geht hinaus, nichts wird vermerkt.
async function visionExtraktion(b) {
  try {
    const stand = pruefStandVon(b);
    let p = null;
    // Eigener Scan aus Workflow PDF (D12): kein Halt „noch nie geprüft" — er stammt direkt vom Papier.
    if (stand === PRUEF_STAND.OFFEN) {
      const w = await ungeprueftHalt(b.name);
      if (!w) return;
      if (w === 'pruefen') p = await pruefeEinen(b, { zeigen: false });
    } else if (stand === PRUEF_STAND.WARNUNG) p = await pruefBericht(b.id);
    if (p && p.stand === PRUEF_STAND.WARNUNG) {
      const E = await pruefKern().catch(() => null);
      if (!(await auffaelligHalt(b.name, p, E))) { alert(t('beleg.abgebrochen')); return; }
    }

    const bytes = await getBelegBytes(b.id);
    // Textebene zuerst (Klaus 2026-10-26): trägt das PDF seinen Text schon (Scan aus Workflow PDF mit
    // „Durchsuchbar", Rechnung aus einem Programm), wird nichts gezeichnet, nichts gesendet, kein Vision —
    // der Text geht direkt in die Prüfung auf KI-Anweisungen und die Kontierung.
    if (b.mediaType === 'application/pdf') {
      let tb = null;
      try { tb = await pdfTextebene(bytes); } catch { tb = null; }
      if (tb && textebeneReicht(tb.text)) {
        if (typeof window !== 'undefined') window.__blpTextebene = { seiten: tb.seiten, gesamt: tb.gesamt, zeichen: tb.text.length, eigen: istEigenerScan(b) };   // Probe
        const hinweis = (istEigenerScan(b) ? t('beleg.textebeneEigen') : t('beleg.textebene'))
          + (tb.gesamt > tb.seiten ? ' ' + t('beleg.seitenMax').replace('{m}', String(tb.seiten)).replace('{g}', String(tb.gesamt)) : '');
        await textMerken(b.id, tb.text);
        await textZuVorschlag(b, tb.text, hinweis);
        return;
      }
      const vision = await isOcrAktiv().catch(() => false);
      if (!vision) { alert(t('docs.textebeneFehlt')); return; }
    }
    let arbeit = arbeitsAnzeige(t('beleg.arbeitVorbereiten'));
    let r;
    try {
      r = await belegFuersKi(bytes, b.mediaType, {
        onSeite: (i, n) => arbeit.setzen(t('beleg.arbeitSeite').replace('{i}', String(i)).replace('{n}', String(n))),
      });
    } finally { arbeit.weg(); }
    const versteckt = r.liste.filter((e) => e.grund !== 'meta');
    if (versteckt.length && !(await kiReinigungHalt(b.name, versteckt))) { alert(t('beleg.abgebrochen')); return; }
    const mehr = r.gesamt > r.seiten ? '\n\n' + t('beleg.seitenMax').replace('{m}', String(r.seiten)).replace('{g}', String(r.gesamt)) : '';
    if (!confirm(t('docs.confirmOcrSauber').replace('{n}', String(r.bilder.length)) + mehr)) return; // Daten gehen an die OCR (EU)

    const teile = [];
    arbeit = arbeitsAnzeige(t('beleg.arbeitOcr').replace('{i}', '1').replace('{n}', String(r.bilder.length)));
    try {
      for (let i = 0; i < r.bilder.length; i++) {
        arbeit.setzen(t('beleg.arbeitOcr').replace('{i}', String(i + 1)).replace('{n}', String(r.bilder.length)));
        const u = r.bilder[i];
        teile.push(await ocr({ base64: u.slice(u.indexOf(',') + 1), mimeType: (/^data:([^;]+);/.exec(u) || [, 'image/jpeg'])[1] }));
      }
    } finally { arbeit.weg(); }
    await vermerkeKiEntfernt(b.id, r.liste, 'Texterkennung');
    const text = teile.join('\n\n').trim();
    if (!text) { alert(t('docs.ocrNoText')); await repaint(); return; }
    await textMerken(b.id, text);
    await textZuVorschlag(b, text, null);
  } catch (e) {
    alert(t('docs.ocrError') + ' ' + String(e.message || e));
  }
}

// Schritt 5: der erkannte Text (OCR oder Textebene) → Halt bei einer Anweisung an eine KI → Kontierung →
// Vorschlag. Gilt für beide Wege gleich (Klaus 2026-10-26: die Textprüfung bleibt auch für eigene Scans).
async function textZuVorschlag(b, text, hinweis) {
  const ex = extractFromText(text);
  const frei = await kiTextFreigabe(text);
  const arbeit = arbeitsAnzeige(t('beleg.arbeitKontierung'));
  let kat;
  try { kat = await categorizeAI(frei.kiText, _idx, { nurLokal: frei.nurLokal, eigenerName: getSettings().firma?.name }); }   // Mistral EU, sonst Heuristik
  finally { arbeit.weg(); }
  if (hinweis) hinweis += ' ' + t(!kat.gesendet ? 'beleg.kiNichts' : getSettings().datenschutzModus === 'aus' ? 'beleg.kiOffen' : 'beleg.kiVerdeckt');
  const res = buildVorschlag(ex, kat, _idx);
  if (!res.ok) { alert(res.fehler); await repaint(); return; }
  // R3: Aus dem OCR-Beleg lässt sich entweder direkt buchen (Buchungsvorschlag) ODER eine
  // offene VERBINDLICHKEIT „auf Ziel" erfassen (Kreditor, erscheint im Zahlungsabgleich).
  await repaint(el('div', {}, [
    hinweis ? el('p', { class: 'muted small', 'data-textebene-hinweis': '', text: hinweis }) : null,
    frei.hinweis ? el('p', { class: 'hinweis small', text: frei.hinweis }) : null,
    zeigeFeature(getSettings(), FEATURE.VERBINDLICHKEITEN) ? verbindlichkeitAusExtraktionZeile(ex, kat) : null,
    await vorschlagKarte(res.vorschlag, b.id, frei.kiText),
  ]));
}

// ───────────────────────── 🔎 Suche über Belege: Wörter und Bedeutung (Klaus 2026-10-26, A1/A2) ─────────────────────────
// Der erkannte Text liegt verschlüsselt am Beleg (setBelegText); die Suche liest ihn hier entschlüsselt in einen
// Sitzungs-Zwischenspeicher. Bedeutung: dasselbe e5-Modell wie die SBKIM-Suche (einmaliger Opt-in, 118 MB), Vektoren je
// Abschnitt verschlüsselt am Beleg (setBelegVektoren). Nichts verlässt das Gerät; keine KI.
let _frage = '';
let _texte = new Map();      // id → { stand, text }
let _vektoren = new Map();   // id → { stand, zerlegung, anzahl, stuecke }
const _nurRam = new Map();   // id → textStand: eingeordnet, aber der Speicher des Geräts ist voll – gilt, solange die App offen ist
const _kaputt = new Set();   // Belege, deren gespeicherte Vektoren unbrauchbar waren: nie benutzt, werden neu gerechnet
let _embedder = null;
let _bedeutungZustand = { stand: 'aus', text: '' };   // aus | laedt | ordnet | bereit | fehler
let _ordnetLauf = 0;
let _letzteTreffer = [], _letzteFrage = '';   // fertig gesuchte Treffer und die Frage dazu
let _ordnet = false;         // ein Einordnen läuft (auf Tipp oder still)
let _vorbereitet = new Map();   // id → { name, text, v } (Vergleichsform für die Wortsuche, einmal gerechnet)
const _ohneErfolg = new Set();   // Belege, die sich nicht einordnen ließen: in dieser Sitzung nicht noch einmal versuchen
let _suchNr = 0;             // nur die letzte Frage zählt
let _neuSuchen = null;
const neuSuchen = () => { if (_neuSuchen && _frage.trim()) _neuSuchen(); };
// Der Oberfläche den Vortritt lassen: nach 24 ms Rechnen am Stück einmal zurückgeben
const takt = () => { let seit = performance.now(); return async () => { if (performance.now() - seit > 24) { await new Promise((r) => setTimeout(r, 0)); seit = performance.now(); } }; };

async function textMerken(id, text, proKontext) {
  try { const m = await setBelegText(id, text, proKontext); _texte.set(id, { stand: m.textStand, text: String(text || '') }); _vektoren.delete(id); _ohneErfolg.delete(id); }
  catch { /* Tresor zu oder Beleg weg: Suche bleibt ohne diesen Text */ }
  if (proKontext && (proKontext.db !== getActiveDbName() || proKontext.key !== getSessionKey())) return;
  if (vonSelbst()) stillEinordnen().catch(() => {});
}

async function textVon(b) {
  const z = _texte.get(b.id);
  if (z && z.stand === b.textStand) return z.text;
  const text = (b.textZeichen || 0) > 0 ? await getBelegText(b.id).catch(() => '') : '';
  _texte.set(b.id, { stand: b.textStand, text });
  return text;
}

async function vektorenVon(b) {
  const z = _vektoren.get(b.id);
  if (nurImRam(b)) return z ? z.stuecke : [];
  if (!gleichesModell(b)) return [];   // nie zwei Modelle vergleichen
  if (z && z.stand === b.textStand && z.zerlegung === b.vektorZerlegung && z.anzahl === b.vektorAnzahl) return z.stuecke;
  const stuecke = (b.vektorAnzahl || 0) > 0 ? await getBelegVektoren(b.id).catch(() => []) : [];
  if ((b.vektorAnzahl || 0) > 0 && !stuecke.length && getSessionKey()) _kaputt.add(b.id);
  _vektoren.set(b.id, { stand: b.textStand, zerlegung: b.vektorZerlegung, anzahl: b.vektorAnzahl, stuecke });
  return stuecke;
}

const nurImRam = (b) => _nurRam.has(b.id) && _nurRam.get(b.id) === b.textStand;
/** Muss dieser Beleg (noch einmal) eingeordnet werden? */
const mussRechnen = (b) => (brauchtVektoren(b) && !nurImRam(b)) || (_kaputt.has(b.id) && (b.textZeichen || 0) > 0);
const zeitAus = (e) => !!e && e.code === ZEIT;
/** Ein Rechenschritt mit dem Modell. Antwortet es nicht (Frist in embed.js), wird es EINMAL frisch vom Gerät geladen und der Schritt wiederholt, nie aus dem Netz. */
async function mitModell(rechnen) {
  try { return await rechnen(_embedder); } catch (e) {
    if (!zeitAus(e)) throw e;
    _embedder = null;
    if (await modellWo() !== 'da') throw e;
    await embedderHolen(() => {}, undefined);
    try { return await rechnen(_embedder); } catch (e2) { if (zeitAus(e2)) _embedder = null; throw e2; }
  }
}

async function embedderHolen(setStatus, onProgress, neu = false) {
  if (_embedder) return _embedder;
  // Probe-Haken (nur Tests): ein gestellter Embedder statt des 118-MB-Modells aus dem Netz. Ein gestellter Lader
  // (window.__blpLadeStub) spielt den Fortschritt vor, wie transformers.js ihn meldet.
  if (typeof window !== 'undefined' && window.__blpLadeStub) { _embedder = mitFristen(await window.__blpLadeStub({ onStatus: setStatus, onProgress })); return _embedder; }
  if (typeof window !== 'undefined' && window.__blpEmbedderStub) { _embedder = mitFristen(window.__blpEmbedderStub); return _embedder; }
  _embedder = await loadEmbedder({ onStatus: setStatus, onProgress, neu });
  return _embedder;
}

/** Ordnet einen Beleg ein. true = fertig. Zwischen den Abschnitten kommt die Oberfläche dran; `warten` hält das stille Einordnen beim Bedienen an. */
async function belegEinordnen(b, { warten = null, gilt = () => true } = {}) {
  const id = b.id;
  if (!b || !_embedder || !mussRechnen(b)) return false;
  const text = await textVon(b);
  const stuecke = [], atmen = takt();
  for (const s of zerlegen(text)) {
    if (warten) await warten(); else await atmen();
    if (!gilt()) return false;
    stuecke.push({ text: s, vec: await mitModell((m) => m.embedPassage(s)) });
  }
  if (!stuecke.length) { _ohneErfolg.add(id); return false; }   // Text nicht lesbar (z. B. Tresor gesperrt): nichts Leeres speichern
  if (!gilt()) return false;
  let m;
  try { m = await setBelegVektoren(id, stuecke, ZERLEGUNG, b.textStand); }
  catch (e) {
    if (!/quota/i.test(`${e && e.name} ${e && e.message}`)) throw e;
    _nurRam.set(id, b.textStand); _vektoren.set(id, { stuecke }); _kaputt.delete(id); _ohneErfolg.delete(id);   // Speicher voll: diese Sitzung geht es aus dem Arbeitsspeicher
    return true;
  }
  _nurRam.delete(id); _kaputt.delete(id); _ohneErfolg.delete(id);
  _vektoren.set(id, { stand: b.textStand, zerlegung: m.vektorZerlegung, anzahl: m.vektorAnzahl, stuecke });
  return true;
}

// Bedient die Person gerade? Dann ruht das stille Einordnen (ebenso bei anderen Hintergrundaufgaben, z. B. Sichern, Stapel lesen).
let _bedient = -1e9, _lauscht = false;
function lauschen() {
  if (_lauscht || typeof window === 'undefined') return; _lauscht = true;
  for (const a of ['pointerdown', 'keydown', 'input', 'wheel', 'touchmove']) window.addEventListener(a, () => { _bedient = performance.now(); }, { capture: true, passive: true });
}
async function ruhigWarten() {
  do await new Promise((r) => setTimeout(r, performance.now() - _bedient < 1200 ? 300 : 0));
  while (performance.now() - _bedient < 1200 || (window.ProHintergrund?.aktiv?.() || 0) > 0);
}
// Jedes Mal nachsehen, nie merken: die Karte mit dem Modell kann inzwischen abgezogen sein, dann holte das Laden 118 MB ungefragt aus dem Netz.
const modellWo = async () => (_embedder || (typeof window !== 'undefined' && (window.__blpEmbedderStub || window.__blpLadeStub)) ? 'da' : modellStand());
let _ablageZu = false;
/** Kein Modell greifbar: fehlt es, „Modell laden“; liegt es in der gerade nicht erreichbaren Ablage, „Nachsehen“ (lädt nichts) und daneben „Modell neu laden“. */
function modellAnbieten(wo, noch = false) {
  _ablageZu = wo === 'zu';
  if (wo !== 'zu') { zustandSetzen('wartet', t('docs.suche.modellFehlt')); einordnenKnopf(t('docs.suche.modellLaden'), { laden: true }); return; }
  zustandSetzen('wartet', t(noch ? 'docs.suche.ablageZuNoch' : 'docs.suche.ablageZu'));
  const ziel = document.querySelector('[data-einordnen-platz]'); if (!ziel) return;
  const los = (neu) => { ziel.replaceChildren(); bedeutungStarten(undefined, { neu, noch: true, laden: neu }).then(() => { if (_embedder) neuSuchen(); }).catch(() => {}); };
  ziel.replaceChildren(el('button', { class: 'btn btn-sm btn-primary', type: 'button', 'data-ablage-nachsehen': '', text: t('docs.suche.nachsehen'), onClick: () => los(false) }), ' ',
    el('button', { class: 'btn btn-sm', type: 'button', 'data-modell-neu': '', text: t('docs.suche.modellNeu'), onClick: () => los(true) }));
}
// Karte wieder drin: beim Zurückkommen in die App nachsehen, aber nur, wenn die Ablage zuletzt nicht erreichbar war
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible' || !_ablageZu || !getSessionKey() || await modellWo() !== 'da') return;
  _ablageZu = false; if (vonSelbst()) stillEinordnen().catch(() => {}); else einordnenAnbieten(await listBelege());
  neuSuchen();
});

/** „Automatisch einordnen“: neue Belege still nachholen. Kein Balken, keine Mitteilung; fehlt das Modell, wird nichts ungefragt geladen. */
async function stillEinordnen() {
  if (_ordnet || !vonSelbst()) return;
  const offen = async () => (await listBelege()).filter((b) => mussRechnen(b) && !_ohneErfolg.has(b.id));
  _ordnet = true; const lauf = ++_ordnetLauf, schluessel = getSessionKey(), db = getActiveDbName();
  const gilt = () => lauf === _ordnetLauf && vonSelbst() && getSessionKey() === schluessel && getActiveDbName() === db;
  let fertig = 0;
  try {
    lauschen();
    if (!(await offen()).length) { await bereitMelden(); return; }
    const wo = await modellWo(); if (wo !== 'da') { modellAnbieten(wo); return; }
    if (!_embedder) await embedderHolen(() => {}, undefined);
    while (gilt()) {   // was währenddessen dazukommt, nimmt der nächste Durchgang mit
      const liste = await offen(); if (!liste.length) break;
      for (let i = 0; i < liste.length && gilt(); i++) {
        zustandSetzen('still', t('docs.suche.nochStill').replace('{n}', String(liste.length - i)));
        try { if (await belegEinordnen(liste[i], { warten: ruhigWarten, gilt })) fertig++; else if (gilt()) _ohneErfolg.add(liste[i].id); }
        catch (e) { if (zeitAus(e) || !_embedder) throw e; if (!/inzwischen geändert/.test(String(e && e.message))) _ohneErfolg.add(liste[i].id); }
      }
    }
    if (gilt()) await bereitMelden();
  } catch (e) { fehlerSagen(e); }
  finally { _ordnet = false; }
  if (fertig && gilt()) neuSuchen();
}
async function bereitMelden() {
  lageSagen(await listBelege());
}
/** Sagt, wie weit das Einordnen ist, und bietet an, was fehlt. „Bereit“ steht nur mit einer Zahl da und nie, wenn etwas fehlt oder gar nichts eingeordnet ist. */
function lageSagen(belege) {
  const mitText = belege.filter((b) => b.textZeichen > 0), offen = mitText.filter(mussRechnen), fehl = offen.filter((b) => _ohneErfolg.has(b.id)).length, satz = (k, n) => t('docs.suche.' + k).replace('{n}', String(n));
  if (!mitText.length) { zustandSetzen('wartet', t('docs.suche.keinText')); return; }
  if (fehl) {
    zustandSetzen(fehl === mitText.length ? 'fehler' : 'wartet', satz('nichtGelesen', mitText.length).replace('{f}', String(fehl)) + (offen.length > fehl ? ' ' + satz('nochNicht', offen.length - fehl) : ''));
    einordnenKnopf(t('docs.suche.erneut')); return;
  }
  if (offen.length) {
    zustandSetzen('wartet', satz(offen.some((b) => b.vektorAnzahl > 0 && !gleichesModell(b)) ? 'neuesModell' : 'nochNicht', offen.length));
    einordnenKnopf(t('docs.suche.einordnen')); return;
  }
  const ohneText = belege.length - mitText.length, ram = mitText.filter(nurImRam).length;
  zustandSetzen('bereit', satz('bedeutungBereit', mitText.length) + (ohneText ? ' · ' + satz('ohneText', ohneText) : '') + (ram ? ' · ' + satz('speicherVoll', ram) : ''));
}
/** Das Modell ließ sich nicht laden oder antwortet nicht: sagen und „Erneut versuchen“ anbieten (lädt nichts aus dem Netz, was schon da ist). */
function fehlerSagen(e) {
  zustandSetzen('fehler', zeitAus(e) ? t('docs.suche.modellStumm') : t('docs.suche.bedeutungFehler').replace('{e}', String((e && e.message) || e)));
  einordnenKnopf(t('docs.suche.erneut'));
}

// Ladefortschritt des Modells (Befund Tablet 2026-10-28): Balken + Prozent + MB, solange die Größe bekannt ist, sonst Drehkreis.
const MB = (b) => (b / 1048576).toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
function zustandInhalt() {
  const z = _bedeutungZustand, teile = [];
  if (z.stand === 'laedt' || z.stand === 'ordnet') {
    const p = z.fortschritt;
    if (p && p.gesamt > 0) {
      const q = Math.max(0, Math.min(1, p.geladen / p.gesamt));
      teile.push(el('progress', { max: '100', value: String(Math.round(q * 100)), 'data-bedeutung-balken': '', class: 'bedeutung-balken' }));
      teile.push(el('span', { 'data-bedeutung-prozent': String(Math.round(q * 100)), text: ` ${Math.round(q * 100)} % · ${MB(p.geladen)} von ${MB(p.gesamt)} MB · ` }));
    } else teile.push(drehkreis());
  }
  teile.push(el('span', { text: z.text }));
  return teile;
}
function zustandSetzen(stand, text, fortschritt = null) {
  _bedeutungZustand = { stand, text: text || '', fortschritt };
  for (const e of document.querySelectorAll('[data-bedeutung-zustand]')) { e.dataset.bedeutungZustand = stand; e.replaceChildren(...zustandInhalt()); }
  if (typeof window !== 'undefined') window.__blpBedeutung = { ..._bedeutungZustand };
}
const laedtMit = () => { let text = t('docs.suche.bedeutungLaedt'), p = null;
  return { status: (x) => { text = t('docs.suche.bedeutungLaedt') + ' ' + x; zustandSetzen('laedt', text, p); },
    fortschritt: (f) => { p = f; zustandSetzen('laedt', text, p); } }; };

/** Modell laden (einmalig, opt-in) und alle Belege mit Text im Hintergrund einordnen. */
async function bedeutungStarten(belege, { neu = false, noch = false, laden = false } = {}) {
  const lauf = ++_ordnetLauf;
  _ordnet = true; _ohneErfolg.clear();   // ausdrücklich verlangt: auch die gescheiterten noch einmal
  try {
    if (!_embedder && !laden) { const wo = await modellWo(); if (wo !== 'da') { modellAnbieten(wo, noch); return; } }   // nie ungefragt 118 MB
    if (!_embedder) { zustandSetzen('laedt', t('docs.suche.bedeutungLaedt')); const l = laedtMit(); await embedderHolen(l.status, l.fortschritt, neu); }
    _ablageZu = false;
    const offen = (belege || await listBelege()).filter(mussRechnen);
    // Pro-Umbau 4 (Leitfaden § 3): in der Android-App als Hintergrundaufgabe — läuft weiter, wenn die App nicht zu sehen
    // ist; „Abbrechen“ in der Mitteilung hält nach dem laufenden Beleg an. PWA/Basic: kein ProHintergrund, Lauf wie bisher.
    const aufgabe = offen.length && typeof window !== 'undefined' && window.ProHintergrund
      ? await window.ProHintergrund.beginnen({ art: 'einordnen', titel: t('docs.suche.bedeutungTitel') }).catch(() => null) : null;
    try {
      for (let i = 0; i < offen.length; i++) {
        if (lauf !== _ordnetLauf) return;
        if (aufgabe?.signal?.aborted) {
          _ordnet = false; einordnenAnbieten(await listBelege());   // „Einordnen“ wieder anbieten
          zustandSetzen('wartet', t('docs.suche.bedeutungAbgebrochen').replace('{i}', String(i)).replace('{n}', String(offen.length)));
          return;
        }
        const satz = t('docs.suche.bedeutungOrdnet').replace('{i}', String(i + 1)).replace('{n}', String(offen.length));
        zustandSetzen('ordnet', satz);
        aufgabe?.stand(satz, i, offen.length);
        try { await belegEinordnen(offen[i]); }
        catch (e) { if (zeitAus(e) || !_embedder) throw e; if (!/inzwischen geändert/.test(String(e && e.message))) _ohneErfolg.add(offen[i].id); }
      }
    } finally { aufgabe?.ende(); }
    if (lauf !== _ordnetLauf) return;
    _ordnet = false; await bereitMelden();   // nennt auch, was währenddessen dazukam
    if (vonSelbst() && _bedeutungZustand.stand !== 'bereit') setTimeout(() => stillEinordnen().catch(() => {}), 0);
  } catch (e) {
    if (e && e.code === 'ABLAGE_ZU') modellAnbieten('zu', noch);
    else fehlerSagen(e);
  } finally { if (lauf === _ordnetLauf) _ordnet = false; }
}

/** Erst stehen die Wort-Treffer da, dann kommt immer auch die Bedeutung dazu – egal, was die Wörter fanden (Klaus 2026-12-25). */
async function sucheAusfuehren(frage, ziel) {
  const nr = ++_suchNr, gilt = () => nr === _suchNr, f = suchFrage(frage), atmen = takt();
  if (!frage.trim()) { _letzteTreffer = []; _letzteFrage = ''; ziel._stand = ''; ziel.replaceChildren(); return; }
  const s = getSettings();
  // Frisch lesen: nach dem Einordnen im Hintergrund tragen die Belege neue Zählwerte (vektorAnzahl), ohne Neuzeichnen.
  const belege = await listBelege();
  const treffer = [];
  // 1) Wörter in Belegtexten (und im Namen)
  for (const b of belege) {
    const text = await textVon(b);
    let v = _vorbereitet.get(b.id);
    if (!v || v.name !== b.name || v.text !== text) _vorbereitet.set(b.id, v = { name: b.name, text, v: vorbereitet(b.name, text) });
    const w = frageTreffer(v.v, f);
    if (w) treffer.push({ id: b.id, art: 'wort', typ: 'beleg', name: b.name, stufe: w.stufe, stelle: ausschnitt(text || b.name, f.fund) });
    await atmen(); if (!gilt()) return;
  }
  // 2) A2: Buchungen, Kunden, Aufträge (Wortsuche)
  if (s.belegsucheWeit !== false) {
    const [buchungen, kunden, auftraege] = await Promise.all([listBuchungen().catch(() => []), listKunden().catch(() => []), listAuftraege().catch(() => [])]);
    for (const [art, liste] of [['buchung', buchungen], ['kunde', kunden], ['auftrag', auftraege]]) {
      for (const e of liste) {
        const text = eintragText(art, e);
        if (frageTreffer(vorbereitet(text, ''), f)) treffer.push({ id: e.id, art: 'wort', typ: art, name: (art === 'buchung' ? (e.beschreibung || e.datum) : art === 'kunde' ? e.name : (e.titel || e.nr)) || '', stelle: ausschnitt(text, f.fund) });
        await atmen(); if (!gilt()) return;
      }
    }
  }
  // 3) Bedeutung – nur eingeschaltet, nie für reine Nummern; das Modell wird hier nie ungefragt aus dem Netz geholt
  const mit = s.bedeutungssuche === 'an' && brauchtBedeutung(f);
  await trefferZeigen(ziel, kombiniere(treffer, []), { gilt, sucht: mit });
  let bedeutung = [], schwach = false;
  if (mit && gilt()) {
    try {
      if (!_embedder) {
        const wo = await modellWo(); if (wo === 'da') { const vorher = _bedeutungZustand; const l = laedtMit(); await embedderHolen(l.status, l.fortschritt); if (_bedeutungZustand.stand === 'laedt') zustandSetzen(vorher.stand, vorher.text); }
        else modellAnbieten(wo);
      }
      if (_embedder && gilt()) {
        const q = await mitWachfrist(FRISTEN.suche, () => mitModell((m) => m.embedQuery(frage.trim())));
        const kand = [];
        for (const b of belege) {
          if (!(b.vektorAnzahl > 0) && !nurImRam(b)) continue;
          const best = besteNaehe(q, await vektorenVon(b));
          if (best) kand.push({ id: b.id, typ: 'beleg', name: b.name, naehe: best.naehe, stelle: best.stueck.slice(0, 160) });
          await atmen(); if (!gilt()) return;
        }
        const r = bedeutungsRang(kand);
        bedeutung = r.treffer; schwach = r.schwach;
        if (_bedeutungZustand.stand === 'fehler' && !_ordnet) einordnenAnbieten(belege);   // es geht wieder: die Zeile stimmt nicht mehr
        if (_kaputt.size && !_ordnet) { if (vonSelbst()) setTimeout(() => stillEinordnen().catch(() => {}), 0); else einordnenAnbieten(belege); }
      }
    } catch (e) { bedeutung = []; if (zeitAus(e)) _embedder = null; if (!_ordnet && _bedeutungZustand.stand !== 'fehler') fehlerSagen(e); }
  }
  if (!gilt()) return;
  const alle = kombiniere(treffer, bedeutung, { schwach });
  _letzteTreffer = alle; _letzteFrage = frage.trim();
  await trefferZeigen(ziel, alle, { gilt, schwach, anbieten: s.bedeutungssuche !== 'an' && brauchtBedeutung(f) });
  if (gilt() && typeof window !== 'undefined') window.__blpSuche = { frage, woerter: f.woerter, wort: treffer.length, bedeutung: bedeutung.length, schwach, treffer: alle.map((x) => ({ id: x.id, typ: x.typ, art: x.art, naehe: x.naehe })) };
}

const ZEILEN = 40;   // so viele Treffer auf einmal; hunderte Zeilen am Stück hielten ein Tablet spürbar an
function weitereZeigen(ziel, alle, ab) {
  const knopf = el('button', { class: 'text-link suche-angebot', type: 'button', 'data-suche-weitere': '', text: t('docs.suche.weitere').replace('{n}', String(alle.length - ab)), onClick: () => {
    knopf.remove(); ziel.querySelector('.suche-liste')?.append(...alle.slice(ab, ab + ZEILEN).map(trefferZeile));
    if (alle.length > ab + ZEILEN) weitereZeigen(ziel, alle, ab + ZEILEN);
  } });
  ziel.querySelector('.suche-liste')?.after(knopf);
}
/** Zeichnet die Treffer. Bleibt die Reihe gleich, bleiben auch die Zeilen stehen; nie umgeordnet, solange ein Finger oder die Maustaste darauf liegt. */
async function trefferZeigen(ziel, alle, { gilt, schwach = false, sucht = false, anbieten = false }) {
  const reihe = alle.map((x) => [x.typ, x.id, x.art, x.stelle].join('|')).join('\n');
  while (ziel._unten) { await new Promise((r) => setTimeout(r, 60)); if (!gilt()) return; }
  const kopfText = alle.length ? t('docs.suche.treffer').replace('{n}', String(alle.length)) + (schwach ? ' · ' + t('docs.suche.bedeutungSchwach') : '') : sucht ? '' : t('docs.suche.keineTreffer');
  let kopf = ziel.querySelector('[data-suche-kopf]');
  if (!kopf || ziel._stand !== reihe) {
    kopf = el('p', { class: 'muted small', 'data-suche-kopf': '' });
    ziel.replaceChildren(kopf, ...(alle.length ? [el('ul', { class: 'suche-liste' }, alle.slice(0, ZEILEN).map(trefferZeile))] : []));
    if (alle.length > ZEILEN) weitereZeigen(ziel, alle, ZEILEN);
    ziel._stand = reihe;
  }
  kopf.replaceChildren(el('span', { text: kopfText }), ...(sucht ? [el('span', { 'data-suche-sucht': '', text: (kopfText ? ' · ' : '') + t('docs.suche.suchtBedeutung') })] : []));
  kopf.toggleAttribute('data-suche-leer', !alle.length && !sucht);
  ziel.querySelector('[data-bedeutung-angebot]')?.remove();
  if (anbieten) ziel.appendChild(el('button', { class: 'text-link suche-angebot', type: 'button', 'data-bedeutung-angebot': '', text: t('docs.suche.angebot'), onClick: () => document.querySelector('[data-bedeutung-schalter="aus"]')?.click() }));
}
function trefferZeile(x) {
  return el('li', { 'data-treffer': x.id, 'data-art': x.art, 'data-typ': x.typ }, [
    el('span', { class: 'suche-typ', text: t('docs.suche.art.' + x.typ) + (x.art === 'bedeutung' ? ' · 🧠 ' + Math.round(x.naehe * 100) + ' %' : '') }),
    el('button', { class: 'btn btn-sm', type: 'button', text: x.name || '—', onClick: () => {
      const zeile = document.querySelector(`[data-beleg-id="${x.id}"]`);
      if (zeile) { const tr = zeile.closest('tr'); if (tr.hidden) for (const z of document.querySelectorAll(`[data-anhang-von="${tr.dataset.anhangVon}"]`)) z.hidden = false; tr.scrollIntoView({ block: 'center' }); tr.classList.add('suche-markiert'); }
      else if (x.typ === 'buchung') navigate('journal'); else if (x.typ === 'kunde') navigate('customers'); else if (x.typ === 'auftrag') navigate('orders');
    } }),
    el('span', { class: 'muted small suche-stelle', text: x.stelle || '' }),
  ]);
}

let _sucheAb = null;
const _sucheEnde = () => { _sucheAb?.abort(); _sucheAb = new AbortController(); return _sucheAb.signal; };   // nur eine Suchkarte lauscht
function belegSuche(_belege) {
  const s = getSettings();
  const input = el('input', { type: 'search', class: 'beleg-text', placeholder: t('docs.suche.platzhalter'), value: _frage, 'data-mikro-key': 'belegsuche', 'data-belegsuche': '', 'aria-label': t('docs.suche.titel') });
  const ziel = el('div', { class: 'suche-treffer', 'data-suche-treffer': '' });
  let warte = null;
  const los = () => { _frage = input.value; clearTimeout(warte); warte = setTimeout(() => sucheAusfuehren(_frage, ziel).catch(() => {}), 250); };
  _neuSuchen = () => sucheAusfuehren(_frage, ziel).catch(() => {});
  ziel.addEventListener('pointerdown', () => { ziel._unten = true; });
  const losgelassen = () => { if (ziel._unten) setTimeout(() => { ziel._unten = false; }, 150); };   // erst nach dem Tipp selbst
  const signal = _sucheEnde();
  for (const a of ['pointerup', 'pointercancel']) document.addEventListener(a, losgelassen, { capture: true, signal });
  input.addEventListener('input', los);
  input.addEventListener('change', los);
  const an = s.bedeutungssuche === 'an';
  const zustand = el('span', { class: 'muted small bedeutung-zustand', 'data-bedeutung-zustand': _bedeutungZustand.stand }, an ? zustandInhalt() : []);
  // Schalter direkt am Suchfeld (Leitfaden § 1.5: Suche + Bedeutung nebeneinander), flach, role=switch.
  const schalter = el('button', { class: 'schalter-knopf', type: 'button', role: 'switch', 'aria-checked': an ? 'true' : 'false', 'data-bedeutung-schalter': an ? 'an' : 'aus',
    title: (an ? t('docs.suche.bedeutungAus') : t('docs.suche.bedeutungAn')).replace(/^\S+\s/u, ''), 'data-kein-strich': '', onClick: async () => {
    if (!an) {
      if (!confirm(t('docs.suche.bedeutungFrage'))) return;
      await updateSettings({ bedeutungssuche: 'an' }, { still: true });
      const lauf = bedeutungStarten(undefined, { laden: true });   // Einschalten ist der Tipp: die vorhandenen Belege kommen gleich dran
      await repaint();
      lauf.then(() => neuSuchen()).catch(() => {});
    } else { _ordnetLauf++; await updateSettings({ bedeutungssuche: 'aus' }, { still: true }); _ordnet = false; zustandSetzen('aus', ''); await repaint(); }
  } }, [icon('blp-bedeutung'), el('span', { class: 'schalter-name', text: t('docs.suche.bedeutung') }), el('span', { class: 'schalter-bahn', 'aria-hidden': 'true' }, [el('span', { class: 'schalter-punkt' })])]);
  // Klaus 2026-12-25: „dass man wählen kann zwischen selbst einordnen und zwischen automatisch einordnen“
  const wahl = an ? el('div', { class: 'segmented suche-einordnen', role: 'radiogroup', 'aria-label': t('docs.suche.neueBelege'), 'data-einordnen-wahl': s.bedeutungEinordnen === 'auto' ? 'auto' : 'selbst' },
    ['selbst', 'auto'].map((w) => el('button', { class: 'seg' + ((s.bedeutungEinordnen === 'auto') === (w === 'auto') ? ' active' : ''), type: 'button', role: 'radio', 'aria-checked': String((s.bedeutungEinordnen === 'auto') === (w === 'auto')),
      'data-einordnen-art': w, title: t('docs.suche.' + w + 'Hilfe'), text: t('docs.suche.' + w), onClick: async () => {
        if (getSettings().bedeutungEinordnen === w) return;
        if (w === 'selbst' && _ordnet && _bedeutungZustand.stand === 'still') { _ordnetLauf++; _ordnet = false; }
        await updateSettings({ bedeutungEinordnen: w }, { still: true }); await repaint();
      } }))) : null;
  const weit = el('label', { class: 'small' }, [el('input', { type: 'checkbox', 'data-suche-weit': '' }), ' ' + t('docs.suche.weit')]);
  // A3 (Klaus: „wenn mit KI, dann mit Anonymisierung"): Frage an die gefundenen Belege, nur mit Mistral-Schlüssel.
  const frageZiel = el('div', { class: 'frage-ziel', 'data-frage-ziel': '' });   // bleibt stehen, wenn die Treffer neu gezeichnet werden
  const frageKnopf = el('button', { class: 'btn btn-sm', type: 'button', 'data-frage-belege': '', hidden: true, text: t('docs.frage.knopf'), onClick: () => frageAnBelege(input.value, frageZiel).catch((e) => alert(String((e && e.message) || e))) });
  isMistralConfigured().then((ja) => { if (ja) frageKnopf.hidden = false; }).catch(() => {});
  const cb = weit.querySelector('input'); cb.checked = s.belegsucheWeit !== false;
  cb.addEventListener('change', async () => { await updateSettings({ belegsucheWeit: cb.checked }, { still: true }); los(); });
  if (_frage) setTimeout(los, 0);
  return el('div', { class: 'card suche-karte', 'data-belegsuche-karte': '' }, [
    el('h2', { class: 'small', text: t('docs.suche.titel') }),
    el('div', { class: 'suche-kopf' }, [el('div', { class: 'suche-feld' }, [input]), schalter]),   // Mikrofon-Leiste hängt in .suche-feld
    el('div', { class: 'suche-zeile' }, [wahl, zustand, el('span', { 'data-einordnen-platz': '' }), weit, frageKnopf]),
    frageZiel,
    el('p', { class: 'muted small', text: t('docs.suche.hinweis') }),
    ziel,
  ]);
}

// ───────────── A3: Frage an die Belege (Mistral EU) — nur pseudonymisiert, mit Vorschau und Halt ─────────────
// Klaus (2026-10-26): „wenn mit KI, dann mit Anonymisierung". Weg: die besten Treffer der Suche (höchstens 5 Belege mit
// Text) → jeder Text pseudonymisiert (Stammdaten-Anker, Muster, „Weitere Namen") → Prüfung auf Anweisungen an eine KI
// (kiTextFreigabe, Halt) → Vorschau „Das sieht die KI" mit Senden/Abbrechen → Mistral → Antwort, Platzhalter wieder
// aufgelöst (nur auf dem Gerät), Verweise [n] als Sprung zum Beleg. Ohne Schlüssel gibt es den Knopf nicht.
async function frageAnBelege(frage, ziel) {
  const f = String(frage || '').trim();
  if (!f) { alert(t('docs.frage.leer')); return; }
  ziel.replaceChildren();   // die Vorschau der vorigen Frage weg, bevor gerechnet wird – sonst ließe sie sich noch senden
  // Nur Belege zu DIESER Frage: rechnet die Suche noch (oder wurde eben weitergetippt), erst zu Ende suchen – nie die Treffer der vorigen nehmen
  for (let i = 0; i < 4 && _letzteFrage !== f && _neuSuchen; i++) { _frage = frage; await _neuSuchen(); }
  if (_letzteFrage !== f) return;
  const kand = belegeFuerFrage(_letzteTreffer);
  if (!kand.length) { alert(t('docs.frage.keineBelege')); return; }
  const alle = await listBelege();
  const belege = [];
  let nr = 0;
  for (const k of kand) {
    const b = alle.find((x) => x.id === k.id);
    if (!b) continue;
    const text = await textVon(b);
    if (!text) continue;
    nr++;
    belege.push({ nummer: nr, id: b.id, name: b.name, text });
  }
  if (!belege.length) { alert(t('docs.frage.keineBelege')); return; }
  // Halt bei Anweisungen an eine KI — über alle Texte zusammen (einmal anhalten, wie bei der Kontierung).
  const gesamt = belege.map((b) => b.text).join('\n\n');
  const frei = await kiTextFreigabe(gesamt);
  if (frei.nurLokal) { alert(frei.hinweis || t('docs.frage.nurLokal')); return; }
  if (frei.kiText !== gesamt) {
    // Der Halt nimmt ganze Zeilen heraus (ohneZeilen): dieselben Zeilen je Beleg entfernen, Reihenfolge und Rest unverändert.
    const bleibt = new Set(frei.kiText.split('\n').map((z) => z.trim()));
    const weg = gesamt.split('\n').map((z) => z.trim()).filter((z) => z && !bleibt.has(z));
    for (const b of belege) b.text = ohneZeilen(b.text, weg);
  }
  // Verdecken: Frage, Dateinamen und Texte zusammen, eine Zuordnung für alle (ai/kiTor.js). Geht das nicht sicher, wird nichts gesendet.
  let v;
  try { v = await vorbereiten(frageNachrichten(f, belege)); } catch (e) { alert(t('docs.frage.fehler').replace('{e}', String((e && e.message) || e))); return; }
  // Vorschau je Beleg — genau das, was hinausginge (Angaben in der Reihenfolge der Nachricht: Frage, dann je Beleg Name und Text).
  const zahl = (x) => new Set(x.match(/\[\[[A-Z][A-Z0-9_]*_\d+\]\]/g) || []).size;
  belege.forEach((b, i) => { b.kiName = v.daten[1 + 2 * i]; b.kiText = v.daten[2 + 2 * i]; b.verdeckt = zahl(b.kiName + b.kiText); });
  const karten = belege.map((b) => el('details', { class: 'hinweis pseudonym-info', open: b.nummer === 1 ? '' : null }, [
    el('summary', { class: 'small', text: `[${b.nummer}] ${b.kiName} · ${t('pseudonym.vorschau').replace('{n}', String(b.verdeckt))}` }),
    el('pre', { class: 'mono small pseudonym-preview', text: b.kiText + (b.text.length > FRAGE_TEXT_MAX ? ' …' : '') }),
  ]));
  const antwortSlot = el('div', { class: 'frage-antwort', 'data-frage-antwort': '' });
  const vorschau = el('div', { class: 'card frage-vorschau', 'data-frage-vorschau': '' }, [
    el('h3', { class: 'small', text: t('docs.frage.vorschauTitel') }),
    el('p', { class: 'muted small', text: t('docs.frage.vorschauText').replace('{n}', String(belege.length)) }),
    el('p', { class: 'mono small', text: t('docs.frage.frage') + ' ' + v.daten[0] }),
    ...karten,
    el('div', { class: 'suche-zeile' }, [
      el('button', { class: 'btn btn-primary btn-sm', type: 'button', 'data-frage-senden': '', text: t('docs.frage.senden'), onClick: async () => {
        vorschau.querySelectorAll('button').forEach((x) => x.setAttribute('disabled', ''));
        antwortSlot.replaceChildren(el('p', { class: 'muted small', text: t('docs.frage.wartet') }));
        try {
          if (typeof window !== 'undefined') window.__blpFrage = { belege: belege.map((b) => ({ nummer: b.nummer, id: b.id, verdeckt: b.verdeckt })), gesendet: v.nachrichten[1].content };
          const klar = zurueck(await sendeVorbereitet(v, { maxTokens: 500 }), v);
          antwortSlot.replaceChildren(
            el('h3', { class: 'small', text: t('docs.frage.antwortTitel') }),
            el('p', { 'data-frage-text': '' }, antwortTeile(klar, belege).map((x) => x.verweis
              ? el('button', { class: 'btn btn-sm', type: 'button', 'data-frage-verweis': String(x.verweis), text: `[${x.verweis}] ${x.name}`, onClick: () => { const z = document.querySelector(`[data-beleg-id="${x.id}"]`); if (z) { z.closest('tr').scrollIntoView({ block: 'center' }); z.closest('tr').classList.add('suche-markiert'); } } })
              : el('span', { text: x.text }))),
            el('p', { class: 'muted small', text: t('docs.frage.antwortHinweis') }),
          );
        } catch (e) { antwortSlot.replaceChildren(el('p', { class: 'hinweis small', text: t('docs.frage.fehler').replace('{e}', String((e && e.message) || e)) })); }
        finally { vorschau.querySelectorAll('button').forEach((x) => x.removeAttribute('disabled')); }
      } }),
      el('button', { class: 'btn btn-sm', type: 'button', 'data-frage-abbrechen': '', text: t('common.cancel'), onClick: () => { vorschau.remove(); antwortSlot.remove(); } }),
    ]),
    antwortSlot,
  ]);
  ziel.replaceChildren(vorschau);
}
