// src/ui/views/tresorordner.js — Ansicht „Tresorordner“ (Schritt C/C2, Klaus 2026-10-27).
// Nur in der Android-App sichtbar (window.BLPNative.tresor). Der gemeinsame Ordner aller Pro-Apps: eigenes Fach
// (automatische Sicherung, Belege), Eingangsfach (von Private Brain Pro / Workflow PDF Pro), fremde Fächer nur lesend.
// Passwörter tippt man im nativen Dialog, nie hier. Suche über die Inhaltsverzeichnisse: Wortsuche wie bei den Belegen,
// Bedeutungssuche nur, wenn sie in den Einstellungen an ist (Vektoren bleiben im Speicher dieser Sitzung, nie im Netz).
//
// DOM/Brücke: in tests/smoke_tresorordner.mjs mit gestellter Brücke im echten Browser geprüft; die reine Logik
// (Suche, Sicherungsformat, Fälligkeit) node-getestet in tests/run.mjs. Am Gerät nicht gemessen.

import { el, mount } from '../dom.js';
import { t } from '../i18n.js';
import { getSettings, navigate } from '../../state.js';
import { woLiegtWas } from '../woLiegtWas.js';
import { FAECHER, eintraegeSuchen, oeffenbar, istSicherung, sicherungLesen, fehlerText, bedeutungsText, uebernehmbar, neueEintraege, unterordnerGruppen, appFuer, ordnerArt, imPapierkorb, istMailEintrag, mailAnsicht, groesseText, oeffnenAuftrag } from '../../domain/tresorordner.js';
import { cosinus } from '../../domain/belegsuche.js';
import { importSnapshot } from '../../core/backup.js';
import { proDateiAufnehmen } from './documents.js';
import { proAltVertrag, proMerkmale } from '../../domain/proUebergabe.js';
import { jahrAusBezug } from '../../domain/steuermappe.js';
import { steuermappeAnnehmen } from './steuer.js';
import { proAusgaenge, proBestaetigung } from '../../core/proVerbund.js';
import { belegeInsFach } from '../../core/tresorBelege.js';
import { parseEml } from '../../domain/mailEml.js';
import { icon } from '../icons.js';
import { bedeutungGrund } from '../tresorFund.js';
import { zeile as befundZeile, suchKnopf as befundSuchKnopf } from '../tresorBefund.js';

let _host = null, _zustand = null, _faecher = [], _frage = '', _meldung = '', _teile = null, _laeuft = false;
const _wahl = new Map();          // 4 · Mehrfach-Übernahme: 'fach|id' → {fach, eintrag}
let _alleOffen = null;            // 2 · „Alle auf / Alle zu“: null = Vorgabe (Eingang offen)
// Von Hand auf-/zugeklappte Fächer und Unterordner bleiben so, wenn die Ansicht neu zeichnet (z. B. beim Öffnen einer Mail).
const _klapp = new Map();
function klappbar(key, vorgabe, node) {
  if (_klapp.has(key)) node.open = _klapp.get(key); else if (vorgabe) node.open = true;
  node.addEventListener('toggle', () => _klapp.set(key, node.open));
  return node;
}
let _proAusgang = [];
const _vektoren = new Map();   // Eintrags-Kennung → Vektor (nur RAM)
// Bausitzung J: geöffnete Mail ('fach|id') und ihr gelesener Inhalt (nur RAM, nur für diese Ansicht).
let _mailOffen = '', _mailDaten = null;

const brueckeVon = () => (typeof window !== 'undefined' && window.BLPNative && window.BLPNative.tresor) || null;
export function tresorordnerVerfuegbar() { return !!brueckeVon(); }

export async function mountTresorordner(host) {
  _host = host; _frage = ''; _meldung = ''; _teile = null; _wahl.clear(); _mailOffen = ''; _mailDaten = null;
  await neuLaden();
}

async function neuLaden() {
  const b = brueckeVon();
  if (!b) { _zustand = null; return zeichnen(); }
  try { _zustand = await b.zustand(); } catch (e) { _zustand = { problem: String(e && e.message || e) }; }
  _faecher = [];
  _proAusgang = _zustand?.kennung ? await proAusgaenge(_zustand.kennung).catch(() => []) : [];
  if (_zustand && _zustand.offen) {
    for (const f of FAECHER) {
      try {
        const r = await b.verzeichnis(f.fach);
        _faecher.push({ ...f, eintraege: (r.eintraege || []).filter((e) => !imPapierkorb(e)), papierkorb: r.papierkorb || (r.eintraege || []).filter(imPapierkorb), marken: new Set(r.marken || []) });
      } catch (e) { _faecher.push({ ...f, eintraege: [], papierkorb: [], marken: new Set(), problem: fehlerText(e) }); }
    }
  }
  // Verschwundene Dateien (in ihrer App gelöscht, Papierkorb geleert) hinterlassen keinen Rest in der Bedeutungssuche.
  const da = new Set(_faecher.flatMap((f) => f.eintraege.map((e) => f.fach + '|' + e.id)));
  for (const k of [..._vektoren.keys()]) if (!da.has(k)) _vektoren.delete(k);
  zeichnen();
}

async function tun(fn) {
  if (_laeuft) return;
  _laeuft = true; _meldung = '';
  try { const r = await fn(); if (r && r.abgebrochen) _meldung = ''; }
  catch (e) { _meldung = fehlerText(e); }
  finally { _laeuft = false; }
  await neuLaden();
}

const knopf = (text, onClick, extra = {}) => el('button', { class: 'btn' + (extra.primaer ? ' btn-primary' : ''), text, onClick, ...(extra.attr || {}) });
const datum = (ms) => { try { return new Date(ms).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' }); } catch { return ''; } };
const groesse = groesseText;

function merkenFeld() {
  const box = el('input', { type: 'checkbox', 'data-tresor-merken': '' });
  return { box, label: el('label', { class: 'small' }, [box, ' ', t('tresor.merken')]) };
}

// Klaus 08.12.: ein Haken „Entsperrt lassen“ statt „Auf diesem Gerät vergessen“ – gesperrt wie offen an derselben Stelle (unter dem Ordner).
// Offen: Haken = gemerkt; aus → das Gerät vergisst das Passwort, der Tresor bleibt jetzt offen und fragt erst beim nächsten Start.
// Ohne entsperrtLassen in der Hülle (älter) gibt es den Haken im offenen Zustand nicht.
function entsperrtLassenFeld(b, z) {
  if (!b.entsperrtLassen) return null;
  const box = el('input', { type: 'checkbox', 'data-tresor-merken': '', checked: !!z.gemerkt, onChange: () => tun(async () => {
    const r = await b.entsperrtLassen(box.checked);
    _meldung = box.checked ? t('tresor.merkenAn') : t('tresor.merkenAus');
    return r;
  }) });
  return el('div', {}, [el('label', { class: 'small' }, [box, ' ', t('tresor.merken')]),
    el('p', { class: 'muted small', 'data-tresor-merken-erklaerung': '', text: t('tresor.merkenHinweis') })]);
}

function statusKarte() {
  const b = brueckeVon(), z = _zustand || {};
  const kinder = [el('h2', { class: 'card-title', text: t('tresor.titel') }), el('p', { class: 'muted small', text: t('tresor.intro') })];
  // Klaus 2026-11-04: „nur den Speicher wählen“ (neue Hülle); ältere Hülle wie bisher.
  const einrichten = b.einrichten ? knopf(t('ta.einrichten'), () => tun(() => b.einrichten(!!z.gemerkt)), { primaer: true, attr: { 'data-tresor-einrichten': '' } }) : null;
  if (!z.gewaehlt) {
    kinder.push(el('p', { class: 'muted small', 'data-tresor-waehlen-hinweis': '', text: t(einrichten ? 'ta.einrichtenHinweis' : 'tresor.waehlenHinweis') }),
      el('div', { class: 'btn-row' }, [einrichten || knopf(t('tresor.waehlen'), () => tun(() => b.ordnerWaehlen()), { primaer: true, attr: { 'data-tresor-waehlen': '' } })]));
  } else if (z.erreichbar === false) {
    kinder.push(el('p', { 'data-tresor-problem': '', text: fehlerText(z.problem) }),
      el('div', { class: 'btn-row' }, [knopf(t('tresor.nochmal'), () => tun(async () => null)), knopf(t('tresor.andererOrdner'), () => tun(() => b.ordnerWaehlen()))]));
  } else if (!z.vorhanden) {
    // Gemeinsamer Plan 2026-11-03: kein zweiter, leerer Tresor ohne ausdrückliche Rückfrage. Zuerst sagen, was los ist,
    // und den richtigen Ordner anbieten; „neu anlegen“ ist der zweite Knopf und fragt noch einmal.
    const m = merkenFeld();
    const art = ordnerArt(z.pfad || z.ordner);
    const name = String(z.ordner || '').split('/').filter(Boolean).pop() || '';
    kinder.push(el('p', { text: t('tresor.ordner').replace('{ordner}', z.ordner || '') }));
    if (z.istFachOrdner) kinder.push(el('p', { 'data-tresor-problem': '', text: fehlerText('TRESOR_ORDNER_IST_FACH') }));
    else if (art === 'verwaltung') kinder.push(el('p', { 'data-tresor-problem': 'verwaltung', text: t('tresor.ordnerIstVerwaltung') }));
    else if (art === 'fach') kinder.push(el('p', { 'data-tresor-problem': 'fach', text: t('tresor.ordnerIstFachName').replace('{ordner}', name) }));
    kinder.push(el('p', { 'data-tresor-kein-tresor': '', text: t('tresor.keinTresor') }),
      el('div', { class: 'btn-row' }, [
        einrichten,
        knopf(t('tresor.waehlenMitTresor'), () => tun(() => b.ordnerWaehlen()), { primaer: !einrichten, attr: { 'data-tresor-waehlen': '' } }),
      ].filter(Boolean)));
    // Im Verwaltungs- oder einem Fach-Ordner nie einen neuen Tresor anbieten.
    if (!z.istFachOrdner && !art) {
      kinder.push(el('details', { 'data-tresor-neu-anlegen': '' }, [
        el('summary', { class: 'small', text: t('tresor.neuAnlegen') }),
        el('p', { class: 'muted small', text: t('tresor.anlegenHinweis') }), m.label,
        el('div', { class: 'btn-row' }, [
          knopf(t('tresor.anlegen'), () => tun(async () => {
            if (!confirm(t('tresor.neuAnlegenFrage').replace('{ordner}', z.ordner || ''))) return { abgebrochen: true };
            return b.anlegen(m.box.checked);
          }), { attr: { 'data-tresor-anlegen': '' } }),
        ]),
      ]));
    }
  } else if (!z.offen) {
    const m = merkenFeld();
    const teile = el('textarea', { rows: '5', 'data-tresor-teile': '', 'data-kein-mikro': '', placeholder: 'FPT1-…' });
    kinder.push(el('p', { text: t('tresor.ordner').replace('{ordner}', z.ordner || '') }), m.label,
      el('p', { class: 'muted small', 'data-tresor-merken-erklaerung': '', text: t('tresor.merkenHinweis') }),
      el('div', { class: 'btn-row' }, [
        knopf(t('tresor.entsperren'), () => tun(() => b.entsperren(m.box.checked)), { primaer: true, attr: { 'data-tresor-entsperren': '' } }),
        knopf(t('tresor.andererOrdner'), () => tun(() => b.ordnerWaehlen())),
        knopf(t('tresor.zurueck'), () => navigate('dashboard'), { attr: { 'data-tresor-zurueck': '' } }),
      ]),
      el('details', { 'data-tresor-vergessen': '' }, [el('summary', { class: 'btn btn-sm', text: t('tresor.vergessen') }),
        el('p', { class: 'muted small', text: t('tresor.vergessenHinweis') }), teile,
        el('div', { class: 'btn-row' }, [knopf(t('tresor.wiederherstellen'), () => tun(() => b.wiederherstellen(teile.value.split(/\n+/).map((s) => s.trim()).filter(Boolean))), { attr: { 'data-tresor-wiederherstellen': '' } })])]));
  } else {
    const letzte = b.letzteSicherung() || {};
    const ersatz = z.ersatz || {};
    kinder.push(el('p', { 'data-tresor-offen': '', text: t('tresor.offen').replace('{ordner}', z.ordner || '') }),
      entsperrtLassenFeld(b, z),
      z.fachProblem ? el('p', { 'data-tresor-problem': 'fach-schluessel', text: fehlerText(z.fachProblem) }) : null,
      befundZeile(),   // unlesbares Verzeichnis einer anderen App: ruhige Zeile, sonst leer
      el('p', { class: 'muted small', 'data-tresor-letzte': '', text: letzte.zeit ? t('tresor.letzteSicherung').replace('{zeit}', datum(letzte.zeit)) : t('tresor.nochKeineSicherung') }),
      ersatz.vorhanden ? el('p', { class: 'muted small', text: t('tresor.ersatzDa').replace('{zeit}', datum(ersatz.angelegt)) })
        : el('p', { 'data-tresor-ohne-ersatz': '', text: t('tresor.ersatzFehlt') }),
      el('div', { class: 'btn-row' }, [
        knopf(t('tresor.jetztSichern'), () => tun(async () => { const r = await b.sichern(); _meldung = r && r.gesichert ? t('tresor.gesichert') : (r && r.grund === 'unveraendert' ? t('tresor.unveraendert') : fehlerText(r && r.fehler)); return { abgebrochen: false }; }), { primaer: true, attr: { 'data-tresor-sichern': '' } }),
        knopf(t('tresor.belegeKopieren'), () => tun(async () => {
          const r = await belegeInsFach(b);
          _meldung = r.gesperrt ? t('tresor.belegeGesperrt') : t('tresor.belegeErgebnis').replace('{neu}', String(r.neu)).replace('{schon}', String(r.schon)).replace('{fehler}', String(r.fehler));
        }), { attr: { 'data-tresor-belege': '' } }),
        knopf(t('tresor.ersatzErstellen'), () => tun(async () => { const r = await b.ersatzErstellen(); _teile = r.teile; }), { attr: { 'data-tresor-ersatz': '' } }),
        knopf(t('tresor.passwortAendern'), () => tun(() => b.passwortAendern())),
        knopf(t('tresor.sperren'), () => tun(() => b.sperren(false)), { attr: { 'data-tresor-sperren': '' } }),
      ].filter(Boolean)));
  }
  if (_meldung) kinder.push(el('p', { role: 'status', 'data-tresor-meldung': '', text: _meldung }));
  if (_teile) kinder.push(ersatzKarte(_teile));
  return el('div', { class: 'card', 'data-tresor-status': '' }, kinder.filter(Boolean));
}

function ersatzKarte(teile) {
  const text = teile.map((s, i) => `${i + 1}. ${s}`).join('\n');
  return el('div', { class: 'card', 'data-tresor-ersatz-teile': '' }, [
    el('h3', { text: t('tresor.ersatzTitel') }),
    el('p', { class: 'small', text: t('tresor.ersatzHinweis') }),
    el('pre', { class: 'small', style: 'white-space:pre-wrap;word-break:break-all', text }),
    el('div', { class: 'btn-row' }, [
      knopf(t('tresor.ersatzSpeichern'), () => {
        const a = el('a', { href: URL.createObjectURL(new Blob([text + '\n'], { type: 'text/plain' })), download: 'tresorordner-ersatzschluessel.txt' });
        document.body.appendChild(a); a.click(); a.remove();
      }),
      knopf(t('tresor.ersatzFertig'), () => { _teile = null; zeichnen(); }),
    ]),
  ]);
}

async function bedeutungsTreffer(frage) {
  if (getSettings().bedeutungssuche !== 'an' || !frage.trim()) return [];
  const emb = await (await import('../../sbkim/embed.js')).embedderWennDa();
  const q = await emb.embedQuery(frage);
  const aus = [];
  for (const f of _faecher) for (const e of f.eintraege) {
    const key = f.fach + '|' + e.id;
    if (!_vektoren.has(key)) _vektoren.set(key, await emb.embedPassage(bedeutungsText(e)));
    aus.push({ fach: f.fach, eintrag: e, naehe: cosinus(q, _vektoren.get(key)) });
  }
  aus.sort((a, b) => b.naehe - a.naehe);
  return aus.filter((x) => x.naehe >= 0.8).slice(0, 12);
}

async function uebernehmen(fach, e) { return uebernehmenViele([{ fach, eintrag: e }]); }

// 4 · Erst alle Quellen lesen, anschließend je Original dauerhaft speichern und erst dann quittieren.
// Ein späterer Fehler lässt schon gespeicherte Belege bestehen; stabile Kennungen machen den erneuten Versuch sicher.
async function uebernehmenViele(liste, { weiter = true } = {}) {
  const b = brueckeVon(), dateien = [], z = await b.zustand();
  let mappen = 0;
  if (!z?.offen || !z.kennung) throw new Error('Bitte den zugehörigen Pro-Tresor verbinden und entsperren.');
  for (const x of liste) {
    try { dateien.push(await b.lesen(x.fach, x.eintrag.id)); }
    catch (e) { throw new Error(t('tresor.uebernehmenFehler').replace('{name}', x.eintrag.name || '') + ' ' + fehlerText(e)); }
  }
  for (const [i, x] of liste.entries()) {
    let vertrag;
    try { vertrag = JSON.parse(x.eintrag.auszug || ''); } catch { /* bestehender Eintrag ohne Vertrag */ }
    const kanonisch = vertrag?.vertrag === 'familienakte-uebergabe/1';
    if (kanonisch) {
      if (x.fach !== 'eingang-bookledgerpro' || !b.uebergabeBeschreibung || !z.uebergaben) throw new Error('Bitte BookLedgerPro aktualisieren, um diese Pro-Übergabe zu prüfen.');
      vertrag = await b.uebergabeBeschreibung(z.kennung, x.eintrag.id);
    } else vertrag = await proAltVertrag(z.kennung, x.fach, x.eintrag, dateien[i]);
    const mappe = istSteuermappeDatei(dateien[i], vertrag);
    if (mappe) mappen++;
    const quittung = mappe ? await steuermappeAufnehmen(dateien[i], vertrag) : await proDateiAufnehmen(dateien[i], vertrag);
    const aktuell = await b.zustand();
    if (!aktuell?.offen || aktuell.kennung !== z.kennung) throw new Error('Der Pro-Tresor hat gewechselt. Der gespeicherte Beleg bleibt erhalten; die Bestätigung ist noch offen.');
    if (kanonisch) {
      const r = await b.uebergabeQuittieren(z.kennung, x.eintrag.id, quittung.sha256);
      if (r?.stand !== 'im-eingang') throw new Error('Beleg gespeichert; Rückmeldung noch offen. Bitte erneut übernehmen.');
    }
    else await abgelegtVermerken(b, x.fach, x.eintrag);
  }
  _wahl.clear();
  if (weiter) navigate(mappen === liste.length ? 'steuer' : 'documents');
  return liste.length;
}

// Bausitzung J, Punkt 2: Vermerk „abgelegt“ für die Quell-App – Private Brain liest ihn, um die Mail „immer zu behalten“.
// Vertrag Sitzung I (Privat-Brain-Pro docs/MAIL-AUFBEWAHRUNG.md, 09.12.2026): der Vermerk ist die Marke dieser App
// (Tresorordner/marken/bookledgerpro/<fach>--<id der Zeile>.json). Private Brain liest marken(slug, app) aller Apps; markiert =
// Stern, nie automatisch gelöscht, auch aus dem Papierkorb geholt. Gilt für uuid- (fpt1) und PB-Kennungen („app“).
export const ABGELEGT_VERMERK = 'marke: Tresorordner/marken/bookledgerpro/<fach>--<id>.json';
async function abgelegtVermerken(b, fach, eintrag) {
  await b.markieren(fach, eintrag.id);
}

// Steuermappe der Familienakte (Klaus 2026-12-08): Übergabe mit `bezug: "steuermappe-<jahr>"` (oder ein älterer Eintrag
// namens steuermappe-<jahr>.json) wird kein Beleg, sondern ergänzt den Jahresdatensatz unter „Steuer“. Prüfsumme wie
// bei jeder Übergabe; das Jahr der Datei muss zum Bezug passen. Die Quittung hat dieselbe Form wie beim Beleg.
export function istSteuermappeDatei(file, vertrag) {
  if (jahrAusBezug(vertrag && vertrag.bezug) != null) return true;
  return /^steuermappe-\d{4}\.json$/i.test(String((file && file.name) || ''));
}
async function steuermappeAufnehmen(file, vertrag) {
  const m = await proMerkmale(file, vertrag);
  const jahr = jahrAusBezug(m.bezug) ?? Number((/^steuermappe-(\d{4})\.json$/i.exec(file.name) || [])[1]);
  await steuermappeAnnehmen(await file.text(), { jahr });
  return { id: m.id, quelle: m.quelle, ziel: 'bookledgerpro', sha256: m.sha256, groesse: m.groesse, belegId: null, stand: 'im-eingang' };
}

// 3 · „In ‹App› öffnen“: startet die andere Pro-App (feste Liste in Java). Bei einer Mail geht ein Auftrag mit (Bausitzung J):
// welche Datei, welche Message-ID – Private Brain springt dann zur richtigen Mail. Die Message-ID kennt BLP nur, wenn die Mail
// im gemeinsamen Format liegt (dann aus der Datei gelesen); bei heutigen Zeilen bleibt sie leer, id/verweis helfen weiter.
async function inAppOeffnen(app, f, e) {
  let auftrag = '';
  if (f && e && istMailEintrag(e)) {
    const key = f.fach + '|' + e.id;
    let mid = _mailDaten && _mailDaten.key === key && _mailDaten.m ? (_mailDaten.m.kopf.messageId || '') : '';
    if (!mid && oeffenbar(e)) {
      try { mid = parseEml(new Uint8Array(await (await brueckeVon().lesen(f.fach, e.id)).arrayBuffer())).kopf.messageId || ''; } catch { /* dann ohne Message-ID */ }
    }
    auftrag = oeffnenAuftrag(e, mid);
  }
  try { await brueckeVon().appOeffnen(app.app, auftrag || undefined); }
  catch (e) { _meldung = /APP_FEHLT/.test(String((e && (e.code || e.message)) || e)) ? t('tresor.appFehlt').replace('{app}', app.name) : fehlerText(e); zeichnen(); }
}

async function ansehen(fach, e) {
  const datei = await brueckeVon().lesen(fach, e.id);
  await navigator.share({ files: [datei], title: e.name });
}

// „Speichern unter …“ mit dem echten Namen aus dem verschlüsselten Verzeichnis (gemeinsamer Plan, Punkt 6). In der App geht
// der Tipp an Androids Speichern-Dialog (native/blp-native.js); liegt das Ziel im Tresorordner, fragt die App nach.
async function speichernUnter(fach, e) {
  const datei = await brueckeVon().lesen(fach, e.id);
  const url = URL.createObjectURL(datei);
  const a = el('a', { href: url, download: e.name || datei.name || 'Datei' });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

async function einspielen(fach, e, mitEinstellungen) {
  if (!confirm(mitEinstellungen ? t('tresor.einspielenErsetzenFrage') : t('tresor.einspielenFrage'))) return;
  const datei = await brueckeVon().lesen(fach, e.id);
  const s = sicherungLesen(await datei.text());
  const r = await importSnapshot(s, mitEinstellungen ? 'replace' : 'merge');
  const ueb = r.uebersprungen ? r.uebersprungen.records + r.uebersprungen.files : 0;
  _meldung = t('tresor.eingespielt').replace('{records}', String(r.records)).replace('{files}', String(r.files))
    + (ueb ? ' ' + t('backup.restoreSchonDa').replace('{n}', String(ueb)) : '');
}

function eintragZeile(f, e, ausschnittText) {
  const uebernommen = f.marken && f.marken.has(e.id);
  const knoepfe = [];
  if (oeffenbar(e) && istSicherung(e)) {
    knoepfe.push(knopf(t('tresor.einspielen'), () => tun(() => einspielen(f.fach, e, false)), { attr: { 'data-tresor-einspielen': '' } }));
    knoepfe.push(knopf(t('tresor.einspielenErsetzen'), () => tun(() => einspielen(f.fach, e, true))));
  } else if (oeffenbar(e)) {
    if (f.fach !== 'bookledgerpro') knoepfe.push(knopf(uebernommen ? t('tresor.nochmalUebernehmen') : t('tresor.uebernehmen'), () => tun(() => uebernehmen(f.fach, e)), { attr: { 'data-tresor-uebernehmen': e.id } }));
    if (navigator.share) knoepfe.push(knopf(t('tresor.ansehen'), () => tun(() => ansehen(f.fach, e))));
    knoepfe.push(knopf(t('tresor.speichern'), () => tun(() => speichernUnter(f.fach, e)), { attr: { 'data-tresor-speichern': e.id } }));
    // Eine Mail aus Private Brain (gemeinsames Format) lässt sich zusätzlich dort an der richtigen Stelle öffnen.
    const app = istMailEintrag(e) && f.fach !== 'bookledgerpro' && !f.eingang ? appFuer(f, e) : null;
    if (app && brueckeVon().appOeffnen) knoepfe.push(knopf(t('tresor.inAppOeffnen').replace('{app}', app.name), () => inAppOeffnen(app, f, e), { attr: { 'data-tresor-app': app.app } }));
  } else {
    const app = appFuer(f, e);
    if (app && brueckeVon().appOeffnen) knoepfe.push(knopf(t('tresor.inAppOeffnen').replace('{app}', app.name), () => inAppOeffnen(app, f, e), { attr: { 'data-tresor-app': app.app } }));
    else knoepfe.push(el('span', { class: 'muted small', text: t('tresor.nurInApp') }));
  }
  // 4 · Auswahl für die Mehrfach-Übernahme (nur, was BookLedgerPro übernehmen kann).
  const key = f.fach + '|' + e.id;
  const wahl = uebernehmbar(f, e) ? el('input', { type: 'checkbox', 'data-tresor-wahl': e.id, 'aria-label': t('tresor.waehlenEintrag').replace('{name}', e.name || ''),
    checked: _wahl.has(key) ? true : null, onChange: (ev) => { if (ev.target.checked) _wahl.set(key, { fach: f.fach, eintrag: e }); else _wahl.delete(key); wahlLeiste(); } }) : null;
  const mail = istMailEintrag(e), offen = mail && _mailOffen === key;
  // 1 · Eine Mail öffnet sich per Tipp auf ihren Namen direkt hier (Kopf, Text, Anhänge) – auch wenn sie im Postfach gelöscht ist.
  const name = mail ? el('button', { type: 'button', class: 'tresor-mail-name', 'data-tresor-mail-oeffnen': e.id, 'aria-expanded': offen ? 'true' : 'false',
      style: 'all:unset;cursor:pointer;font-weight:600;overflow-wrap:anywhere;text-decoration:underline;text-underline-offset:3px', text: e.name,
      onClick: () => mailUmschalten(f, e) })
    : el('strong', { text: e.name, style: 'overflow-wrap:anywhere' });
  return el('li', { class: 'tresor-eintrag', style: 'overflow-wrap:anywhere;min-width:0', 'data-tresor-eintrag': e.id, 'data-fach': f.fach }, [
    el('div', {}, [wahl, wahl ? ' ' : null, name, ' ', el('span', { class: 'muted small', text: `${datum(e.datum)} · ${groesse(e.groesse)}` }),
      uebernommen ? el('span', { class: 'badge', 'data-tresor-uebernommen': '', text: ' ✓ ' + t(istMailEintrag(e) ? 'tresor.mailAbgelegt' : 'tresor.uebernommen') }) : null]),
    offen ? null : ausschnittText ? el('div', { class: 'muted small', text: ausschnittText }) : null,
    offen ? mailKasten(f, e, knoepfe) : knoepfe.length ? el('div', { class: 'btn-row' }, knoepfe) : null,
  ]);
}

function erklaerKnopf(satz) {
  const k = el('button', { type: 'button', class: 'erklaer-knopf', 'data-tresor-mail-info': '', 'aria-expanded': 'false', 'aria-label': t('common.erklaerungAuf'), title: t('common.erklaerungAuf') }, [icon('pb-info')]);
  k.addEventListener('click', (ev) => { ev.preventDefault(); const auf = k.getAttribute('aria-expanded') !== 'true'; satz.hidden = !auf; k.setAttribute('aria-expanded', String(auf));
    const tt = t(auf ? 'common.erklaerungZu' : 'common.erklaerungAuf'); k.title = tt; k.setAttribute('aria-label', tt); });
  return k;
}

async function mailUmschalten(f, e) {
  const key = f.fach + '|' + e.id;
  if (_mailOffen === key) { _mailOffen = ''; _mailDaten = null; return zeichnen(); }
  _mailOffen = key; _mailDaten = { key, laedt: oeffenbar(e) };
  zeichnen();
  if (!oeffenbar(e)) return;
  try {
    const datei = await brueckeVon().lesen(f.fach, e.id);
    const m = parseEml(new Uint8Array(await datei.arrayBuffer()));
    if (_mailOffen === key) _mailDaten = { key, m };
  } catch (err) {
    if (_mailOffen !== key) return;
    if (/TRESOR_EINTRAG_FEHLT/.test(String((err && (err.code || err.message)) || err))) { _mailOffen = ''; _mailDaten = null; _meldung = fehlerText(err); return neuLaden(); }
    _mailDaten = { key, fehler: fehlerText(err) };
  }
  zeichnen();
}

// Kasten der geöffneten Mail: Kopf, Text, Anhänge, darunter dieselben Knöpfe wie an der Zeile.
function mailKasten(f, e, knoepfe) {
  const d = _mailDaten && _mailDaten.key === f.fach + '|' + e.id ? _mailDaten : {};
  const v = mailAnsicht(e, d.m || null);
  // Erklärung nur hinter ⓘ (in Listen-Zeilen greift schlank.js nicht, darum hier selbst, gleiche Klasse wie dort).
  const hinweis = v.ganz ? null : el('p', { class: 'muted small', 'data-tresor-mail-nur-auszug': '', hidden: true, text: t('tresor.mailNurAuszug') });
  const zeile = (wer, wert) => wert ? el('div', { class: 'small', style: 'overflow-wrap:anywhere' }, [el('span', { class: 'muted', text: wer + ': ' }), wert]) : null;
  return el('div', { class: 'card', 'data-tresor-mail': e.id, 'data-mail-ganz': v.ganz ? '1' : '0', style: 'min-width:0;margin-top:6px' }, [
    el('h3', { class: 'card-title', style: 'overflow-wrap:anywhere' }, [v.betreff || e.name, v.ganz ? null : ' ', v.ganz ? null : erklaerKnopf(hinweis)]),
    hinweis,
    zeile(t('tresor.mailVon'), v.von), zeile(t('tresor.mailAn'), v.an), zeile(t('tresor.mailDatum'), datum(Date.parse(v.datum) || e.datum)),
    d.laedt ? el('p', { class: 'muted small', text: '…' }) : null,
    d.fehler ? el('p', { 'data-tresor-problem': '', text: t('tresor.mailNichtLesbar') + ' ' + d.fehler }) : null,
    el('div', { 'data-tresor-mail-text': '', style: 'white-space:pre-wrap;overflow-wrap:anywhere;max-height:50vh;overflow:auto;margin:8px 0' }, [v.text || '']),
    v.ganz ? el('div', { 'data-tresor-mail-anhaenge': String(v.anhaenge.length) }, v.anhaenge.length
      ? [el('div', { class: 'small muted', text: t('tresor.mailAnhaenge').replace('{n}', String(v.anhaenge.length)) }),
        el('ul', { class: 'tresor-liste' }, v.anhaenge.map((a) => el('li', { class: 'small', style: 'overflow-wrap:anywhere' }, `${a.name} · ${groesseText(a.groesse)}`)))]
      : [el('div', { class: 'small muted', text: t('tresor.mailKeineAnhaenge') })]) : null,
    el('div', { class: 'btn-row' }, [...knoepfe, knopf(t('common.close'), () => mailUmschalten(f, e), { attr: { 'data-tresor-mail-zu': '' } })]),
  ]);
}

function suchKarte(ergebnis) {
  const feld = el('input', { type: 'search', value: _frage, placeholder: t('tresor.suchen'), 'data-tresor-suche': '', 'aria-label': t('tresor.suchen') });
  const los = () => { _frage = feld.value; zeichnen(true); };
  feld.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') los(); });
  return el('div', { class: 'card' }, [
    el('div', { class: 'btn-row' }, [feld, knopf(t('tresor.suchenKnopf'), los)]),
    ergebnis,
  ]);
}

function zeichnen(suchen = false) {
  if (!_host) return;
  const b = brueckeVon();
  if (!b) return mount(_host, el('div', { class: 'card' }, [el('h2', { class: 'card-title', text: t('tresor.titel') }), el('p', { text: t('tresor.nurApp') })]));
  const teile = [statusKarte()];
  // Hilfe „Wo liegt was?“ (gemeinsamer Plan): offen, solange kein Tresor verbunden ist.
  const z = _zustand || {};
  teile.push(woLiegtWas({ offen: !z.gewaehlt || (z.erreichbar !== false && !z.vorhanden) }));
  if (_zustand && _zustand.offen) {
    if (_proAusgang.length) teile.push(el('div', { class: 'card', 'data-pro-ausgang': '' }, [
      el('h3', { text: 'Pro-Übergaben' }),
      ..._proAusgang.map(a => el('div', {}, [
        el('p', { text: `${a.vertrag.name} → ${{ familienakte: 'Familienakte Pro', 'workflow-pdf-pro': 'Workflow PDF Pro', 'private-brain': 'Private Brain Pro' }[a.vertrag.ziel] || a.vertrag.ziel}: ${a.stand === 'im-eingang' ? 'vom Ziel im Eingang bestätigt' : a.stand === 'weitergegeben' ? 'weitergegeben – Zielbestätigung offen' : 'noch offen – Beleg erneut weitergeben'}` }),
        a.entryId ? knopf('Zielbestätigung prüfen', () => tun(async () => { await proBestaetigung(b, a); })) : null,
      ])),
      befundSuchKnopf(),
    ]));
    const ergebnis = el('div', { 'data-tresor-treffer': '' });
    teile.push(suchKarte(ergebnis));
    if (_frage.trim()) {
      const woerter = eintraegeSuchen(_faecher, _frage);
      const liste = el('ul', { class: 'tresor-liste' }, woerter.map((x) => eintragZeile(_faecher.find((f) => f.fach === x.fach), x.eintrag, x.ausschnitt)));
      ergebnis.appendChild(el('p', { class: 'muted small', text: t('tresor.treffer').replace('{n}', String(woerter.length)) }));
      ergebnis.appendChild(liste);
      if (suchen && getSettings().bedeutungssuche === 'an') {
        const bed = el('div', { 'data-tresor-bedeutung': '' }, [el('p', { class: 'muted small', text: t('tresor.bedeutungLaeuft') })]);
        ergebnis.appendChild(bed);
        bedeutungsTreffer(_frage).then((tr) => {
          const schon = new Set(woerter.map((x) => x.fach + '|' + x.eintrag.id));
          const neu = tr.filter((x) => !schon.has(x.fach + '|' + x.eintrag.id));
          mount(bed, el('div', {}, [el('p', { class: 'muted small', text: t('tresor.bedeutungTreffer').replace('{n}', String(neu.length)) }),
            el('ul', { class: 'tresor-liste' }, neu.map((x) => eintragZeile(_faecher.find((f) => f.fach === x.fach), x.eintrag, '🧠 ' + (x.eintrag.auszug || ''))))]));
        }).catch((e) => mount(bed, el('p', { class: 'small', 'data-ohne-modell': e?.code || '', text: bedeutungGrund(e) })));
      }
    }
    // 1 · Neu im Tresorordner: was BookLedgerPro übernehmen kann und noch nicht übernommen hat.
    const neu = neueEintraege(_faecher);
    if (neu.length) {
      teile.push(el('div', { class: 'card', 'data-tresor-neu': String(neu.length) }, [
        el('h3', { text: t('tresor.neuTitel').replace('{n}', String(neu.length)) }),
        el('ul', { class: 'tresor-liste' }, neu.slice(0, 20).map((x) => eintragZeile(_faecher.find((f) => f.fach === x.fach), x.eintrag, x.eintrag.auszug))),
        el('div', { class: 'btn-row' }, [knopf(t('tresor.alleNeuUebernehmen').replace('{n}', String(neu.length)), () => tun(() => uebernehmenViele(neu)), { primaer: true, attr: { 'data-tresor-alle-neu': '' } })]),
      ]));
    }
    // 2 · Fächer als Baum (Fach › Unterordner › Einträge), „Alle auf / Alle zu“.
    teile.push(el('div', { class: 'btn-row', 'data-tresor-baum-knoepfe': '' }, [
      knopf(t('tresor.alleAuf'), () => { _alleOffen = true; _klapp.clear(); zeichnen(); }, { attr: { 'data-tresor-alle-auf': '' } }),
      knopf(t('tresor.alleZu'), () => { _alleOffen = false; _klapp.clear(); zeichnen(); }, { attr: { 'data-tresor-alle-zu': '' } }),
    ]));
    const offenVorgabe = (f) => (_alleOffen === null ? (f.eingang ? true : null) : (_alleOffen ? true : null));
    for (const f of _faecher) {
      const gruppen = unterordnerGruppen(f.eintraege);
      const liste = (eintraege) => [el('ul', { class: 'tresor-liste' }, eintraege.slice(0, 50).map((e) => eintragZeile(f, e, e.auszug))),
        eintraege.length > 50 ? el('p', { class: 'muted small', text: t('tresor.mehr').replace('{n}', String(eintraege.length - 50)) }) : null];
      teile.push(klappbar(f.fach, offenVorgabe(f), el('details', { class: 'card', 'data-tresor-fach': f.fach }, [
        el('summary', { text: `${f.ordner} · ${f.eintraege.length}` + (f.eigen ? ' · ' + t('tresor.eigenesFach') : f.eingang ? ' · ' + t('tresor.eingangFach') : ' · ' + t('tresor.nurLesen')) }),
        f.problem ? el('p', { 'data-tresor-problem': '', text: f.problem }) : null,
        ...gruppen.flatMap((g) => g.ordner === '' ? liste(g.eintraege)
          : [klappbar(f.fach + '/' + g.ordner, _alleOffen !== false, el('details', { class: 'tresor-unter', 'data-tresor-unter': g.ordner }, [
              el('summary', { text: `${g.ordner} · ${g.eintraege.length}` }), ...liste(g.eintraege)]))]),
        papierkorbKasten(f),
      ])));
    }
    // 4 · Leiste für die Auswahl: erscheint, sobald etwas gewählt ist.
    teile.push(el('div', { class: 'card tresor-wahl-leiste', 'data-tresor-wahl-leiste': '', hidden: true }));
  }
  mount(_host, el('div', { class: 'tresorordner', 'data-tresorordner': '' }, teile));
  wahlLeiste();
}

// Papierkorb eines fremden Fachs (Private Brain, 7 Tage): nur eingeklappt, nur Name und Datum, keine Knöpfe.
function papierkorbKasten(f) {
  const pk = f.papierkorb || [];
  if (!pk.length) return null;
  return el('details', { class: 'tresor-unter', 'data-tresor-papierkorb': String(pk.length) }, [
    el('summary', { text: `${t('tresor.papierkorb')} · ${pk.length}` }),
    el('ul', { class: 'tresor-liste' }, pk.slice(0, 50).map((e) => el('li', { class: 'tresor-eintrag muted', style: 'overflow-wrap:anywhere;min-width:0' }, [
      el('span', { text: e.name, style: 'overflow-wrap:anywhere' }), ' ', el('span', { class: 'small', text: datum(e.datum) })]))),
  ]);
}

function wahlLeiste() {
  const leiste = _host && _host.querySelector('[data-tresor-wahl-leiste]');
  if (!leiste) return;
  leiste.hidden = _wahl.size === 0;
  leiste.replaceChildren(...(_wahl.size ? [el('div', { class: 'btn-row' }, [
    el('span', { class: 'small', text: t('tresor.ausgewaehlt').replace('{n}', String(_wahl.size)) }),
    knopf(t('tresor.auswahlUebernehmen').replace('{n}', String(_wahl.size)), () => tun(() => uebernehmenViele([..._wahl.values()])), { primaer: true, attr: { 'data-tresor-auswahl-uebernehmen': '' } }),
    knopf(t('tresor.auswahlAufheben'), () => { _wahl.clear(); zeichnen(); }),
  ])] : []));
  // Checkboxen in Such- und Fach-Liste gleich halten (derselbe Eintrag kann zweimal stehen).
  for (const box of _host.querySelectorAll('[data-tresor-wahl]')) {
    const li = box.closest('[data-tresor-eintrag]'); const key = li && (li.dataset.fach + '|' + li.dataset.tresorEintrag);
    if (key) box.checked = _wahl.has(key);
  }
}

/** 1 · Zahl der neuen Einträge im Tresorordner (für Belege und Einstellungen). 0 ohne Brücke, gesperrt oder bei Fehler. */
export async function neuImTresorordner() {
  const b = brueckeVon(); if (!b) return 0;
  try {
    const z = await b.zustand(); if (!z || !z.offen) return 0;
    const faecher = [];
    for (const f of FAECHER) {
      if (f.eigen) continue;
      try { const r = await b.verzeichnis(f.fach); faecher.push({ ...f, eintraege: r.eintraege || [], marken: new Set(r.marken || []) }); } catch { /* Fach fehlt */ }
    }
    return neueEintraege(faecher).length;
  } catch { return 0; }
}

// ---- Eingang automatisch übernehmen (Klaus 2026-11-09: „Ja, bau das mit dem automatischen Übernehmen ein“) -----------
// Nur das Fach „Eingang-BookLedgerPro“ — dort legen Workflow PDF Pro, Private Brain Pro und Familienakte ab, was ausdrücklich
// an BookLedgerPro geht. Fremde Fächer (z. B. die Akten der Familienakte) werden nie von selbst übernommen. Derselbe Weg
// wie „Übernehmen“ von Hand: lesen, Prüfsumme, dauerhaft speichern, dann quittieren. Übernommen wird als Beleg, gebucht
// wird nichts (der Buchungsvorschlag kommt wie immer).
export const EINGANG_FACH = 'eingang-bookledgerpro';
const APP_NAMEN = { 'workflow-pdf-pro': 'Workflow PDF Pro', 'private-brain': 'Private Brain Pro', familienakte: 'Familienakte', 'private-brain-v3': 'Private Brain V3', 'private-akte': 'Private Akte' };
export function quelleName(e) {
  let q = e && e.schreiber;
  try { const v = JSON.parse((e && e.auszug) || ''); if (v && v.quelle) q = v.quelle; } catch { /* kein Vertrag */ }
  return APP_NAMEN[q] || q || '';
}

/** Neue, noch nicht übernommene Einträge im Eingang von BookLedgerPro. [] ohne Brücke, gesperrt oder bei Fehler. */
export async function eingangNeu() {
  const b = brueckeVon(); if (!b) return [];
  try {
    const z = await b.zustand(); if (!z || !z.offen) return [];
    const f = FAECHER.find((x) => x.fach === EINGANG_FACH);
    const r = await b.verzeichnis(EINGANG_FACH);
    return neueEintraege([{ ...f, eintraege: r.eintraege || [], marken: new Set(r.marken || []) }]);
  } catch { return []; }
}

let _eingangLaeuft = false;
/** Übernimmt alle neuen Einträge des Eingangs als Belege. Gibt die Zahl zurück (0, wenn nichts oder schon ein Lauf läuft). */
export async function eingangUebernehmen() {
  if (_eingangLaeuft) return 0;
  _eingangLaeuft = true;
  try {
    const neu = await eingangNeu();
    return neu.length ? await uebernehmenViele(neu, { weiter: false }) : 0;
  } finally { _eingangLaeuft = false; }
}

/** Steuermappen im Eingang (Klaus 08.12.: „automatisch in BLP ankommen“): beim Öffnen von „Steuer“ und beim Start von selbst übernehmen,
 *  unabhängig vom Haken „eingangAutomatisch“ (eine Mappe wird kein Beleg und nichts wird gebucht). Wirft nie; gibt die Zahl zurück. */
export async function steuermappenAbholen() {
  if (_eingangLaeuft) return 0;
  _eingangLaeuft = true;
  try {
    const neu = (await eingangNeu()).filter((x) => {
      let v = null; try { v = JSON.parse(x.eintrag.auszug || ''); } catch { v = null; }
      return istSteuermappeDatei({ name: x.eintrag.name }, v);
    });
    return neu.length ? await uebernehmenViele(neu, { weiter: false }) : 0;
  } catch { return 0; } finally { _eingangLaeuft = false; }
}

/** Mit Einstellung „eingangAutomatisch“: übernimmt beim Öffnen von selbst. Wirft nie (Fehler → 0, der Hinweis bleibt). */
export async function eingangAutomatisch() {
  if (!getSettings().eingangAutomatisch) return 0;
  try { return await eingangUebernehmen(); } catch { return 0; }
}
