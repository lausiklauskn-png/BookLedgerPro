// src/ui/spracherkennung.js — Spracherkennung fürs Mikrofon: Google (das bisherige Mikrofon der App) oder auf dem Gerät
// (Whisper), mit Stufen, gemeinsamer Ablage der KI-Modelle (nur Android-APK) und Testfeld. Nachtsitzung 01.12.2026,
// nach dem Vorbild Mein Mixarium (neu/spracherkennung.mjs) und der Bauregel Sage docs/BAUREGEL_WHISPER_ABLAGE.md.
//
// Die Rechnungen, das Laden, die Prüfsummen und die Ablage stehen im Sprach-Kern (src/vendor/sprachkern/, byte-gleich aus
// Mein Rezeptbuch, nur über tools/sprachkern-nachziehen.mjs); hier stehen nur Gruppe, Testfeld und die Wahl fürs Mikrofon.
// Entscheidungen:
//  · Ab Werk Google; „Auf dem Gerät“ erst wählbar, wenn eine Stufe da ist. ⚠ Wer sie gewählt hat, wird nie von selbst über Google gehört (HS-WPP
//    26.12.2026, wie Workflow PDF Pro 1.0.34): fehlt die Stufe, geht kein Mikrofon auf. Google nur mit einem Tipp: „Umschalten“ je Sprache oder „Diesmal
//    Google“ für eine Aufnahme. Darum entscheidet hoert() und nicht wegFuer() des Sprachkerns.
//  · transformers.js (4.3.2) kommt wie beim Bedeutungsmodell (src/sbkim/embed.js, 2.17.2) erst auf ausdrücklichen Wunsch
//    (Herunterladen) von jsDelivr; die Modelle von Hugging Face, mit festem Stand und SHA-256 (Kern). Nichts davon im Repo.
//  · Die Gruppe zeichnet sich selbst neu (kein paint() der ganzen Seite), damit ein laufender Test oder Download nicht verloren geht.
//  · Bedeutungsmodell (Sinn-Suche der Belege): ist eine Ablage gewählt, liegt e5-small in KI-Modelle/Bedeutungsmodelle und
//    embed.js liest es von dort (BEDEUTUNG_ABLAGE.bereit). Ohne Ablage alles wie bisher.
// Benannte Grenzen: Ablage nur in der Android-APK (Plugin „ModellAblage“); Windows und PWA halten Whisper im Speicher der WebView.

import { el } from './dom.js';
import { getLang } from './i18n.js';
import { getSettings, updateSettings } from '../state.js';
import { makeBrowserRecognizer, browserSpeechSupported } from '../ai/speech.js';
import { BEDEUTUNG_ABLAGE } from '../sbkim/embed.js';
import {
  STUFEN, STUFEN_FOLGE, stufenName, ladeGroesse, mb, speicherUrteil, urteilText, probesatz, trefferquote,
  stufeDa, belegt, stufeLaden, stufeLoeschen, erkenne, rechenStand, aufnehmen, geraetErkennung, freigebenImHintergrund, geladeneStufe,
  freigeben, ABLAGE,
} from '../vendor/sprachkern/spracherkennung.mjs';
import {
  nativAndroid, paket, holen, umziehen, vorhanden, entfernen, eintragen, andereApps, geladenVon, hfUrl, paketGroesse, mikroErlaubnis,
  weiterNachStart, WHISPER_ORDNER, BEDEUTUNG_ORDNER,
} from '../vendor/sprachkern/modellablage.mjs';
import { text, fuelle } from '../vendor/sprachkern/sprache.mjs';

export const APP_NAME = 'BookLedgerPro';
export const WEITER_SCHLUESSEL = 'blpr_srweiter';   // „Weiter nach der Mikrofon-Erlaubnis“ (localStorage, nur ein Ort)
const MODELL = { klein: 'Whisper base', mittel: 'Whisper small', gross: 'Whisper large-v3-turbo' };
const TEST_SPRACHEN = [['de-DE', 'Deutsch'], ['en-US', 'English'], ['ru-RU', 'Русский'], ['pl-PL', 'Polski'], ['uk-UA', 'Українська'],
  ['tr-TR', 'Türkçe'], ['fr-FR', 'Français'], ['es-ES', 'Español'], ['it-IT', 'Italiano'], ['ar-SA', 'العربية']];

const L = (de, en) => text(getLang(), de, en);
let nativ = null;
const ab = { gewaehlt: false, zu: false, ort: '', von: {} };
const da = { klein: false, mittel: false, gross: false }, platz = {};
let laedt = null;                 // { stufe, anteil }
let _stand = null;                // Zusage auf den ersten Stand
let _wurzel = null;               // Behälter der Gruppe in den Einstellungen
const T = { offen: false, sprache: '', nr: 0, eigen: null, laeuft: '', zeilen: [] };   // Testfeld
let aufn = null, goo = null;

/** Wahl aus den Einstellungen (verschlüsselt im Tresor): { weg: 'google'|'geraet', stufe, jeSprache }. */
export function wahlVon(s = getSettings()) {
  const e = (s && s.spracherkennung) || {};
  return { weg: e.weg === 'geraet' ? 'geraet' : 'google', stufe: STUFEN[e.stufe] ? e.stufe : 'mittel', jeSprache: { ...(e.jeSprache || {}) } };
}
async function wahlSichern(e) { try { await updateSettings({ spracherkennung: e }, { still: true }); } catch { /* Tresor zu */ } }
const gb = () => { const n = Number(globalThis.navigator && navigator.deviceMemory); return Number.isFinite(n) && n > 0 ? n : null; };
const irgendeine = () => STUFEN_FOLGE.some((x) => da[x]);
/** Speicher-Urteil in Klartext; in der App ohne das Wort „Browser“ (Leitfaden § 4: keine Web-Reste). */
const urteil = (stufe) => { const t = urteilText(speicherUrteil(stufe, gb()), gb(), getLang());
  return globalThis.window && window.BLPNative ? t.replace(' laut Browser', '').replace(' according to the browser', '').replace(/: der Browser nennt keinen Wert|: the browser does not tell/, ': ' + L('unbekannt', 'unknown')) : t; };

/** Beim Wählen der Ablage schreibt jede App in beide Ordner eine LIESMICH. Ist keiner der beiden zu sehen, ist die Ablage nicht erreichbar: das Plugin meldet
 *  bei abgezogener Karte nur „Datei nicht da“. */
async function ablageErreichbar() { try { for (const o of [BEDEUTUNG_ORDNER, WHISPER_ORDNER]) if ((await nativ.info(o))?.da) return true; } catch { /* nicht lesbar */ } return false; }
/** Stand aus Ablage und App-Speicher lesen (beim Start, nach Laden/Löschen/Umzug). */
export async function stand() {
  if (nativ) { try { const s = await nativ.stand(); ab.gewaehlt = !!s.gewaehlt; ab.ort = s.ort || ''; } catch { ab.gewaehlt = false; } }
  ABLAGE.basis = ab.gewaehlt ? nativ.url(WHISPER_ORDNER) + '/' : ''; ABLAGE.unter = {}; ABLAGE.groesse = {};
  if (ab.gewaehlt) for (const x of STUFEN_FOLGE) {
    const p = paket(x);
    try { if ((await vorhanden(nativ, p)) === 'ja') { ABLAGE.unter[x] = p.unter; ABLAGE.groesse[x] = paketGroesse(p); ab.von[x] = await geladenVon(nativ, p); } } catch { /* Ordner nicht lesbar */ }
  }
  for (const x of STUFEN_FOLGE) { da[x] = await stufeDa(x); platz[x] = da[x] ? await belegt(x) : 0; }
  const e = wahlVon();
  ab.zu = ab.gewaehlt && !await ablageErreichbar();
  // Die gewählte Stufe gibt es nicht mehr, eine andere schon: die nehmen. Nie auf Google umstellen, auch nicht, wenn gar keine da ist. Ablage gerade nicht
  // erreichbar (Karte abgezogen): die Wahl bleibt gespeichert, wie sie ist.
  if (e.weg === 'geraet' && !da[e.stufe] && !ab.zu) { const ers = STUFEN_FOLGE.find((x) => da[x]); if (ers) { e.stufe = ers; await wahlSichern(e); } }
}
/** Wer hört zu? 'google' | 'geraet' | 'fehlt' (Auf dem Gerät gewählt, aber keine Stufe da: es wird nichts aufgenommen) */
function hoert(code, e = wahlVon()) {
  if (e.weg !== 'geraet' || e.jeSprache[String(code || '').split('-')[0].toLowerCase()] === 'google') return 'google';
  return da[e.stufe] ? 'geraet' : 'fehlt';
}
/** Noch einmal nachsehen (Karte wieder drin?): 'da' | 'zu' | 'fehlt' */
export async function geraetNachsehen() { await stand(); zeichne(); return da[wahlVon().stufe] ? 'da' : ab.zu ? 'zu' : 'fehlt'; }
const standEinmal = () => (_stand || (_stand = stand().catch(() => {})));

/* ---------- Anzeige „Modell lädt / erkennt … N s“ mit drei drehenden Punkten (ohne Neuzeichnen) ---------- */
const DENK = new Map(); let denkUhr = null;
/** ort = Element, in das die Anzeige geschrieben wird; text leer = weg. */
export function denkt(ort, txt) {
  if (!ort) return;
  if (!txt) { DENK.delete(ort); if (ort.querySelector('.punkte')) ort.textContent = ''; ort.classList.remove('denkt'); }   // eine Fehlermeldung, die inzwischen dort steht, bleibt
  else DENK.set(ort, { text: txt, seit: (DENK.get(ort) || {}).seit || Date.now() });
  denkTakt();
  if (DENK.size && !denkUhr) denkUhr = setInterval(denkTakt, 500);
  if (!DENK.size && denkUhr) { clearInterval(denkUhr); denkUhr = null; }
}
function denkTakt() {
  for (const [ort, d] of DENK) {
    if (!ort.isConnected) { DENK.delete(ort); continue; }
    if (!ort.classList.contains('denkt')) { ort.classList.add('denkt'); ort.setAttribute('role', 'status'); ort.innerHTML = '<i class="punkte" aria-hidden="true"><b></b><b></b><b></b></i><span></span>'; }
    const s = ort.querySelector('span'); if (s) s.textContent = d.text + ' ' + Math.floor((Date.now() - d.seit) / 1000) + ' s';
  }
}

/* ---------- Aufnahme mit sicherem Ende ---------- */
/** Der gepinnte Sprachkern (aufnehmen) verschluckt einen Stopp, der kommt, bevor das Mikrofon offen ist: danach blieb es AN, und nichts wurde fertig
 *  (22.12.2026, Fund aus Workflow PDF Pro, Vorlage dort native/native-sprache.mjs). Hier beendet ein früher Stopp sofort (leerer Ton = „nichts gehört“),
 *  und ein Mikrofon, das dann noch aufgeht, wird im selben Augenblick geschlossen. Bis Ton ankommt, steht „Mikrofon startet …“. */
export function aufnehmenSicher(o = {}, anzeige = null) {
  const medien = globalThis.navigator && globalThis.navigator.mediaDevices; let zu = false, offen = false, ton = false, leer;
  const vorher = new Promise((gut) => { leer = () => gut({ audio: new Float32Array(0), rate: 16000, sek: 0 }); });
  let gezeigt = false; const uhr = setTimeout(() => { gezeigt = true; denkt(anzeige, L('Mikrofon startet …', 'Microphone is starting …')); }, 250);
  const da = () => { clearTimeout(uhr); if (gezeigt) { gezeigt = false; denkt(anzeige, ''); } };
  const kern = aufnehmen({ ...o,
    medien: medien && { getUserMedia: async (c) => { const strom = await medien.getUserMedia(c); if (zu) { strom.getTracks().forEach((s) => s.stop()); throw new DOMException('beendet', 'AbortError'); } offen = true; return strom; } },
    beiPegel: (p) => { if (!ton) { ton = true; da(); } if (o.beiPegel) o.beiPegel(p); } });
  kern.fertig.catch(() => {});   // nach einem frühen Stopp wartet niemand mehr darauf
  return { fertig: Promise.race([kern.fertig, vorher]).finally(da), stopp: () => { zu = true; if (offen) kern.stopp(); else leer(); } };
}

/* ---------- Für das Mikrofon der App (src/ui/mikro.js) ---------- */
/** Erkenner für „Auf dem Gerät“ mit der Form der Web Speech API, oder null (Google ist gewählt, dann gilt das bisherige Mikrofon).
 *  anzeige = Element für „Modell lädt / erkennt … N s“. Wirft 'not-allowed', wenn die Mikrofon-Erlaubnis fehlt, und KeinModell (grund 'zu' | 'fehlt'),
 *  wenn die gewählte Stufe nicht da ist: dann darf niemand anders zuhören, bis die Person es antippt. */
export async function geraetErkenner(code, anzeige) {
  await standEinmal();
  if (hoert(code) === 'fehlt') await stand();   // inzwischen geladen oder Karte wieder drin?
  const e = wahlVon(), weg = hoert(code, e);
  if (weg === 'google') return null;
  if (weg === 'fehlt') throw Object.assign(new Error('Keine Stufe da'), { name: 'KeinModell', grund: ab.zu ? 'zu' : 'fehlt' });
  if (!(await mikroErlaubnis({ wo: 'mikro', schluessel: WEITER_SCHLUESSEL, vorher: freigeben }))) throw Object.assign(new Error('not-allowed'), { name: 'NotAllowedError' });
  const phase = { laedt: L('Modell lädt …', 'Model is loading …'), erkennt: L('Modell erkennt …', 'Model is recognising …') };
  const K = geraetErkennung({ stufe: e.stufe, aufnahme: (o) => aufnehmenSicher(o, anzeige), beiPhase: (p) => denkt(anzeige, phase[p] || '') });
  const r = new K(); r.lang = code; return r;
}

/* ---------- Bedeutungsmodell aus der Ablage (embed.js fragt vor dem Laden) ---------- */
const cache = async () => { try { return await globalThis.caches.open('transformers-cache'); } catch { return null; } };
const bedeutungUrls = (p) => (d) => [hfUrl(p, d), `https://huggingface.co/${p.modell}/resolve/main/${d}`];   // embed.js lädt ohne Ablage von „main“
async function bedeutungUmziehen(c) { const p = paket('bedeutung'); return umziehen(nativ, p, { app: APP_NAME, cache: c || (await cache()), urls: bedeutungUrls(p) }); }
const MERK_ABLAGE = 'blpr_bedeutung_ablage';   // localStorage, nur ja/nein: das Modell lag zuletzt in der Ablage
/** 'ja' | 'nein' | 'zu' (gerade nicht erreichbar oder nicht mehr freigegeben) | '' (keine Ablage). „zu“ ändert nichts am Gemerkten. */
export async function bedeutungStand() {
  if (!nativ) return '';
  const merken = (an) => { try { if (an) localStorage.setItem(MERK_ABLAGE, '1'); else localStorage.removeItem(MERK_ABLAGE); } catch { /* privat */ } };
  try {
    if (!(await nativ.stand()).gewaehlt) { let da_ = false; try { da_ = localStorage.getItem(MERK_ABLAGE) === '1'; } catch { /* privat */ } return da_ ? 'zu' : ''; }
    const wo = await vorhanden(nativ, paket('bedeutung'));
    if (wo === 'ja') { merken(true); return 'ja'; }
    if (!await ablageErreichbar()) return 'zu';
    merken(false); return 'nein';
  } catch { return 'zu'; }
}
/** Liegt e5-small in der Ablage (übernommen, umgezogen oder dorthin geladen), kommt die Adresse zurück; sonst '' (embed.js wie bisher). */
export async function bedeutungBereit({ onProgress } = {}) {
  if (!nativ) return '';
  await stand(); if (!ab.gewaehlt) return '';
  const p = paket('bedeutung'), wo = await bedeutungStand();
  if (wo === 'zu') return '';
  if (wo !== 'ja' && (await bedeutungUmziehen()) === 'nichts') {
    await holen(nativ, p, { app: APP_NAME, quelle: (d) => fetch(hfUrl(p, d)),
      fortschritt: (a, g, t) => { if (typeof onProgress === 'function') try { onProgress({ geladen: g, gesamt: t }); } catch { /* Anzeige */ } } });
  }
  return nativ.url(BEDEUTUNG_ORDNER) + '/';
}

/** Beim Start der App: Ablage anbinden (nur APK), Hintergrund-Freigabe, Bedeutungsmodell aus der Ablage, „Weiter“ nach Neustart. */
export function spracherkennungStart(g = globalThis) {
  nativ = nativAndroid(g);
  if (nativ) {
    BEDEUTUNG_ABLAGE.bereit = bedeutungBereit;
    BEDEUTUNG_ABLAGE.stand = bedeutungStand;
    // Karte zwischen „Datei da“ und Prüfsumme abgezogen: das Plugin meldet eine leere Prüfsumme, der gepinnte Sprachkern hielte die Datei für falsch und
    // löschte sie, sobald die Karte wieder da ist. Leer heißt darum: nicht erreichbar.
    const roh = nativ.pruefsumme; nativ.pruefsumme = async (p) => { const h = await roh(p); if (!h) throw new Error('Ablage nicht erreichbar'); return h; };
  }
  try { freigebenImHintergrund(g.document); } catch { /* ohne DOM */ }
  try { const w = weiterNachStart({ schluessel: WEITER_SCHLUESSEL }); if (w && w.wo === 'testfeld') T.offen = true; } catch { /* privat */ }
  standEinmal();
}

/* ---------- Gruppe in den Einstellungen ---------- */
const knopf = (txt, attrs = {}, onClick) => el('button', { class: 'btn btn-sm', type: 'button', ...attrs, onClick }, txt);
const zeichne = () => { if (_wurzel && _wurzel.isConnected) _wurzel.replaceChildren(...inhalt()); };
const melde = (txt) => { const m = _wurzel && _wurzel.querySelector('[data-sr-meldung]'); if (m) m.textContent = txt; };

function stufeZeile(x) {
  const e = wahlVon(), u = speicherUrteil(x, gb()), n = stufenName(x, getLang()), jetzt = e.weg === 'geraet' && e.stufe === x;
  const marke = x === 'mittel' ? ' · ' + L('empfohlen', 'recommended') : u === 'knapp' ? ' · ' + L('knapp', 'tight') : u === 'zu-wenig' ? ' · ' + L('zu wenig Speicher', 'too little memory') : '';
  const unter = laedt && laedt.stufe === x ? fuelle(L('wird geladen: {0} %', 'loading: {0} %'), Math.round(laedt.anteil * 100))
    : da[x] && ABLAGE.unter[x] ? (ab.von[x] ? fuelle(L('vorhanden (von {0} geladen) · {1} MB', 'available (loaded by {0}) · {1} MB'), ab.von[x], mb(platz[x])) : fuelle(L('vorhanden · {0} MB', 'available · {0} MB'), mb(platz[x])))
      : da[x] ? fuelle(L('geladen · belegt {0} MB', 'loaded · uses {0} MB'), mb(platz[x])) : fuelle(L('{0} · Download {1} MB', '{0} · download {1} MB'), MODELL[x], mb(ladeGroesse(x)));
  const knoepfe = laedt && laedt.stufe === x ? [] : da[x]
    ? [jetzt ? el('span', { class: 'sr-an', 'data-sr-in-gebrauch': '' }, '✓ ' + L('in Gebrauch', 'in use')) : knopf(L('Nehmen', 'Use'), { 'data-sr-nehmen': x }, () => nehmen(x)),
      knopf('🗑', { 'data-sr-loeschen': x, 'aria-label': fuelle(L('{0} löschen', 'Delete {0}'), n), title: fuelle(L('{0} löschen', 'Delete {0}'), n) }, () => loeschen(x))]
    : [knopf(L('Herunterladen', 'Download'), { 'data-sr-laden': x, disabled: !!laedt, class: 'btn btn-sm' + (x === 'mittel' ? ' btn-primary' : '') }, () => laden(x))];
  return el('div', { class: 'sr-stufe', 'data-sr-stufe': x }, [
    el('div', { class: 'sr-stufe-text' }, [el('strong', {}, n), el('span', { class: 'sr-marke' + (u === 'knapp' || u === 'zu-wenig' ? ' sr-warn' : '') }, marke), el('small', { class: 'muted', 'data-sr-unter': '' }, unter)]),
    el('span', { class: 'sr-knoepfe' }, knoepfe),
  ]);
}

function inhalt() {
  const e = wahlVon(), code = (TEST_SPRACHEN.find(([c]) => c.startsWith(getLang())) || TEST_SPRACHEN[0])[0], k = code.split('-')[0];
  const wahl = el('div', { class: 'sr-wahl', role: 'radiogroup', 'aria-label': L('Spracherkennung', 'Speech recognition') }, [
    knopf('Google', { role: 'radio', 'aria-checked': String(e.weg !== 'geraet'), 'data-sr-weg': 'google' }, () => wegSetzen('google')),
    knopf(L('Auf dem Gerät', 'On the device'), { role: 'radio', 'aria-checked': String(e.weg === 'geraet'), 'data-sr-weg': 'geraet', disabled: !irgendeine() && e.weg !== 'geraet' }, () => wegSetzen('geraet')),
  ]);
  const teile = [
    el('div', { class: 'setting-label', text: L('Spracherkennung', 'Speech recognition') }),
    el('p', { class: 'muted small', 'data-sr-hilfe': '' }, L('Welche Erkennung schreibt, was du ins Mikrofon sprichst. Google: Der Ton geht zur Erkennung an Google (in der App über Androids Sprachfenster), das braucht Netz. Auf dem Gerät: Ein Whisper-Modell rechnet in diesem Gerät, ohne Netz; es wird einmal geladen. In den Arbeitsspeicher kommt es nur, wenn du sprichst. Ruhe geht nie an das Modell, weil Whisper sonst Sätze erfindet. Fehlt das Modell, nimmt das Mikrofon nichts auf und sagt es; an Google geht nur etwas, wenn du es antippst.',
      'Which recognition writes what you say into the microphone. Google: the audio goes to Google (in the app via Android’s speech window) and needs a network. On the device: a Whisper model computes on this device, offline; it is loaded once. It only goes into memory while you speak. Silence never goes to the model, because Whisper would invent sentences. If the model is missing, the microphone records nothing and says so; nothing goes to Google unless you tap it.')),
    wahl,
    irgendeine() ? null : e.weg === 'geraet' ? el('small', { class: 'sr-warn', 'data-sr-kein-modell': '' }, ab.zu
      ? L('Die Ablage ist gerade nicht erreichbar. Bis sie wieder da ist, nimmt das Mikrofon nichts auf.', 'The storage place cannot be reached right now. Until it is back, the microphone records nothing.')
      : L('Kein Modell da. Bis du eines lädst, nimmt das Mikrofon nichts auf.', 'No model here. Until you load one, the microphone records nothing.')) : el('small', { class: 'muted' }, L('„Auf dem Gerät“ wird wählbar, sobald eine Stufe da ist.', '“On the device” becomes available once a level is there.')),
    ...STUFEN_FOLGE.map(stufeZeile),
  ];
  if (nativ) {
    teile.push(el('div', { class: 'sr-stufe sr-ablage', 'data-sr-ablage-zeile': '' }, [
      el('div', { class: 'sr-stufe-text' }, [el('strong', {}, L('Ablage', 'Storage place')),
        el('small', { class: 'muted' }, ab.gewaehlt ? fuelle(L('„{0}“ auf {1}', '“{0}” on {1}'), WHISPER_ORDNER, ab.ort || '?') : L('Speicher dieser App', 'This app’s storage'))]),
      el('span', { class: 'sr-knoepfe' }, [knopf(ab.gewaehlt ? L('Ändern', 'Change') : L('Ablage wählen', 'Choose place'), { 'data-sr-ablage': '', disabled: !!laedt }, ablageWaehlen)]),
    ]));
    teile.push(el('p', { class: 'muted small sr-satz-kurz', 'data-sr-ablage-hinweis': '' }, ab.gewaehlt
      ? fuelle(L('Das Modell liegt in „{0}“ auf {1} und bleibt beim Deinstallieren erhalten. Löschen über den Mülleimer oder die Datei-App.', 'The model is in “{0}” on {1} and stays when the app is uninstalled. Delete it with the bin or the Files app.'), WHISPER_ORDNER, ab.ort || '?')
      : L('Lege einen Ordner „KI-Modelle“ an und wähle ihn. Alle Apps wählen denselben.', 'Create a folder “KI-Modelle” and choose it. All apps choose the same one.')));
  }
  if (e.weg === 'geraet') {
    const weg = hoert(code, e);
    teile.push(el('div', { class: 'sr-stufe' }, [
      el('div', { class: 'sr-stufe-text' }, [el('strong', {}, fuelle(L('Für {0}', 'For {0}'), (TEST_SPRACHEN.find(([c]) => c === code) || [code, code])[1])),
        el('small', { class: 'muted' }, weg === 'google' ? 'Google' : L('auf dem Gerät', 'on the device') + (weg === 'fehlt' ? ' · ' + L('kein Modell da', 'no model here') : ''))]),
      el('span', { class: 'sr-knoepfe' }, [knopf(L('Umschalten', 'Switch'), { 'data-sr-je-sprache': k }, async () => { const w = wahlVon(); w.jeSprache[k] = weg === 'google' ? 'geraet' : 'google'; await wahlSichern(w); zeichne(); })]),
    ]));
  }
  teile.push(el('div', { class: 'sr-stufe', 'data-sr-geraet': '' }, [el('div', { class: 'sr-stufe-text' }, [el('strong', {}, L('Dieses Gerät', 'This device')),
    el('small', { class: 'muted' }, urteil(e.stufe))])]));
  teile.push(el('div', { class: 'sr-stufe' }, [el('div', { class: 'sr-stufe-text' }, [el('strong', {}, L('Testfeld', 'Test field')),
    el('small', { class: 'muted' }, L('Denselben Satz zweimal sprechen: einmal für Google, einmal für Whisper', 'Say the same sentence twice: once for Google, once for Whisper'))]),
  el('span', { class: 'sr-knoepfe' }, [knopf(T.offen ? L('Zu', 'Close') : L('Öffnen', 'Open'), { 'data-sr-test': '', 'aria-expanded': String(T.offen) }, () => { T.offen = !T.offen; zeichne(); })])]));
  if (T.offen) teile.push(testfeld());
  teile.push(el('p', { class: 'small', 'data-sr-meldung': '', 'aria-live': 'polite' }));
  return teile.filter(Boolean);
}

/** Die Gruppe „Spracherkennung“ für die Einstellungen (zeichnet sich selbst neu). */
export function spracherkennungSection() {
  _wurzel = el('div', { class: 'setting sr-gruppe', 'data-spracherkennung': '' });
  _wurzel.replaceChildren(...inhalt());
  standEinmal().then(() => stand()).then(zeichne).catch(() => {});
  return _wurzel;
}

async function wegSetzen(w) {
  const e = wahlVon(); if (w === 'geraet' && !irgendeine()) return;
  e.weg = w; if (w === 'geraet' && !da[e.stufe]) e.stufe = STUFEN_FOLGE.find((x) => da[x]);
  await wahlSichern(e); zeichne();
}
async function nehmen(x) {
  const e = wahlVon(); e.stufe = x; e.weg = 'geraet'; await wahlSichern(e); zeichne();
  melde(fuelle(L('Spracherkennung: {0} auf dem Gerät', 'Speech recognition: {0} on the device'), stufenName(x, getLang())));
}
function fortschrittAnzeigen(x) {
  return (a, g, t) => {
    laedt.anteil = a;
    const z = _wurzel && _wurzel.querySelector(`[data-sr-stufe="${x}"] [data-sr-unter]`);
    if (z) z.textContent = fuelle(L('wird geladen: {0} % · {1} von {2} MB', 'loading: {0} % · {1} of {2} MB'), Math.round(a * 100), mb(g), mb(t));
  };
}
async function laden(x) {
  if (laedt || !STUFEN[x]) return;
  const u = speicherUrteil(x, gb());
  const frage = fuelle(ab.gewaehlt
    ? L('{0} laden? Lädt {1} MB von Hugging Face in den gewählten Ordner, falls die Stufe dort noch fehlt. Das geschieht einmal; danach geht es ohne Netz.', 'Load {0}? Downloads {1} MB from Hugging Face into the chosen folder if the level is not there yet. This happens once; afterwards it works offline.')
    : L('{0} laden? Lädt {1} MB von Hugging Face in den Speicher dieser App. Das geschieht einmal; danach geht es ohne Netz.', 'Load {0}? Downloads {1} MB from Hugging Face into this app’s storage. This happens once; afterwards it works offline.'),
  stufenName(x, getLang()), mb(ladeGroesse(x))) + '\n\n' + urteil(x) + (u === 'zu-wenig' ? ' · ' + L('Die Erkennung kann scheitern.', 'Recognition may fail.') : '');
  if (!globalThis.confirm(frage)) return;
  laedt = { stufe: x, anteil: 0 }; zeichne();
  try {
    let ergebnis = 'geladen';
    if (ab.gewaehlt) { const p = paket(x); ergebnis = await holen(nativ, p, { app: APP_NAME, fortschritt: fortschrittAnzeigen(x), quelle: (d) => fetch(hfUrl(p, d)) }); }
    else { await stufeLaden(x, { fortschritt: fortschrittAnzeigen(x) }); try { await navigator.storage?.persist?.(); } catch { /* darf nein sagen */ } }
    laedt = null; await stand(); const e = wahlVon(); if (e.weg !== 'geraet') { e.stufe = x; await wahlSichern(e); } zeichne();
    melde(ergebnis === 'vorhanden' ? fuelle(L('{0} lag schon im Ordner und ist übernommen.', '{0} was already in the folder and has been taken over.'), stufenName(x, getLang()))
      : fuelle(L('{0} ist geladen und geprüft.', '{0} is loaded and verified.'), stufenName(x, getLang())));
  } catch (f) {
    laedt = null; await stand(); zeichne();
    melde(f && f.name === 'PinFehler' ? L('Die geladene Datei stimmt nicht mit der Prüfsumme überein und wurde gelöscht.', 'The downloaded file does not match the checksum and was deleted.')
      : (wahlVon().weg === 'geraet' ? L('Laden hat nicht geklappt.', 'Loading failed.') : L('Laden hat nicht geklappt. Google bleibt.', 'Loading failed. Google remains.')) + ' (' + String((f && f.message) || f).slice(0, 80) + ')');
  }
}
async function loeschen(x) {
  const n = stufenName(x, getLang());
  if (ABLAGE.unter[x]) {
    const andere = await andereApps(nativ, WHISPER_ORDNER, APP_NAME).catch(() => []);
    if (!globalThis.confirm(andere.length ? fuelle(L('Wird auch von {0} benutzt. Trotzdem löschen?', 'Also used by {0}. Delete anyway?'), andere.join(', '))
      : fuelle(L('{0} löschen? Gibt {1} MB frei. Du kannst die Stufe später wieder laden.', 'Delete {0}? Frees {1} MB. You can load the level again later.'), n, mb(platz[x])))) return;
    if (geladeneStufe() === x) freigeben();
    await entfernen(nativ, paket(x), APP_NAME);
  } else {
    if (!globalThis.confirm(fuelle(L('{0} löschen? Gibt {1} MB frei. Du kannst die Stufe später wieder laden.', 'Delete {0}? Frees {1} MB. You can load the level again later.'), n, mb(platz[x])))) return;
    await stufeLoeschen(x);
  }
  await stand(); zeichne();
}

/* ---------- Gemeinsame Ablage (APK) ---------- */
async function ablageWaehlen() {
  if (!nativ || laedt) return;
  // Ein Arbeitsplatz (Klaus 2026-12-03): das gepinnte Plugin gibt bei neuer Wahl die alte Freigabe ungeprüft zurück. Braucht der
  // Tresor oder die Sicherung denselben Ordner, legt die Hülle ihn vorher beiseite und stellt ihn nach Abbruch wieder her.
  const tb = globalThis.BLPNative && globalThis.BLPNative.tresor;
  if (tb && tb.modellwahlVorher) await tb.modellwahlVorher().catch(() => {});
  let r;
  try { r = await nativ.wahl(); }
  catch (f) { const m = String((f && f.message) || f); if (!/abgebrochen|cancel/i.test(m)) melde(m); return; }
  finally { if (tb && tb.modellwahlNachher) await tb.modellwahlNachher().catch(() => {}); }
  ab.gewaehlt = true; ab.ort = r.ort || '';
  try { await eintragen(nativ, WHISPER_ORDNER, APP_NAME); await eintragen(nativ, BEDEUTUNG_ORDNER, APP_NAME); } catch { melde(L('In den Ordner lässt sich nicht schreiben.', 'Cannot write to the folder.')); return; }
  const c = await cache(); let um = 0;
  for (const x of STUFEN_FOLGE) {
    const p = paket(x), n = stufenName(x, getLang());
    try {
      const e = await umziehen(nativ, p, { app: APP_NAME, cache: c, fortschritt: (a, g, t) => melde(fuelle(L('{0} zieht um: {1} von {2} MB', 'Moving {0}: {1} of {2} MB'), n, mb(g), mb(t))) });
      if (e === 'umgezogen' || e === 'vorhanden') um++;
    } catch (f) { melde(f && f.name === 'PinFehler' ? L('Die Datei im App-Speicher stimmt nicht mit der Prüfsumme überein; sie bleibt dort.', 'The file in the app storage does not match the checksum; it stays there.') : L('Umzug hat nicht geklappt.', 'Moving failed.')); }
  }
  try { if ((await bedeutungUmziehen(c)) !== 'nichts') um++; } catch { /* bleibt im App-Speicher */ }
  freigeben(); await stand(); zeichne();
  melde(um ? fuelle(L('Ablage gewählt. {0} Modell(e) liegen jetzt dort.', 'Place chosen. {0} model(s) are there now.'), um)
    : L('Ablage gewählt. Im Speicher dieser App lag kein Modell zum Umziehen; was du ab jetzt herunterlädst, kommt in den Ordner.', 'Place chosen. There was no model in this app’s storage to move; what you download from now on goes into the folder.'));
}

/* ---------- Testfeld ---------- */
const tSprache = () => T.sprache || (TEST_SPRACHEN.find(([c]) => c.startsWith(getLang())) || TEST_SPRACHEN[0])[0];
const tSatz = () => (T.eigen != null ? T.eigen : probesatz(tSprache(), T.nr, 'kueche'));
function testfeld() {
  const sp = tSprache(), geladen = STUFEN_FOLGE.filter((x) => da[x]);
  const sel = el('select', { 'data-sr-test-sprache': '', 'aria-label': L('Sprache des Satzes', 'Language of the sentence') },
    TEST_SPRACHEN.map(([c, n]) => el('option', { value: c, ...(c === sp ? { selected: '' } : {}) }, n)));
  sel.addEventListener('change', () => { T.sprache = sel.value; T.nr = 0; T.zeilen = []; zeichne(); });
  const eigenFeld = T.eigen != null ? el('textarea', { class: 'sr-eigen', rows: '2', dir: 'auto', 'data-sr-eigen': '', 'data-kein-mikro': '', 'aria-label': L('Eigener Satz', 'Own sentence') }) : null;
  if (eigenFeld) { eigenFeld.value = T.eigen; eigenFeld.addEventListener('input', () => { T.eigen = eigenFeld.value; }); }
  const chip = (txt, w, an) => knopf(txt, { 'data-sr-satz': w, ...(an != null ? { 'aria-pressed': String(an) } : {}) }, () => {
    if (w === 'bsp') { T.eigen = null; T.nr = 0; } else if (w === 'anders') { T.eigen = null; T.nr++; } else if (T.eigen == null) T.eigen = '';
    T.zeilen = []; zeichne(); if (w === 'eigen') _wurzel.querySelector('[data-sr-eigen]')?.focus();
  });
  const los = T.laeuft
    ? [knopf(T.laeuft === 'google' ? L('Google hört zu …', 'Google is listening …') : T.laeuft === 'hoert' ? L('Whisper hört zu …', 'Whisper is listening …') : L('Erkennt …', 'Recognising …'), { disabled: true, 'data-sr-laeuft': T.laeuft }),
      ...(T.laeuft === 'hoert' || T.laeuft === 'google' ? [knopf(L('Fertig', 'Done'), { 'data-sr-test-stopp': '' }, () => { if (aufn) aufn.stopp(); if (goo) goo.stopp(); })] : [])]
    : [knopf('🎙 Google', { 'data-sr-test-los': 'google', disabled: !browserSpeechSupported() }, () => testLos('google')),
      knopf('🎙 Whisper', { 'data-sr-test-los': 'geraet', disabled: !geladen.length }, () => testLos('geraet'))];
  const reihenfolge = wahlVon().weg === 'geraet' ? [...geladen, 'google'] : ['google', ...geladen];
  return el('div', { class: 'sr-test', 'data-sr-testfeld': '' }, [
    el('div', { class: 'sr-kopf' }, [sel, el('span', { class: 'sr-chips' }, [chip(L('Beispiel', 'Example'), 'bsp', T.eigen == null), chip(L('Anderer Satz', 'Other sentence'), 'anders'), chip(L('Eigener Satz', 'Own sentence'), 'eigen', T.eigen != null)])]),
    eigenFeld || el('p', { class: 'sr-satz', dir: 'auto', 'data-sr-satz-text': '' }, '„' + tSatz() + '“'),
    el('p', { class: 'muted small' }, L('Tippe auf „Google“ und sprich den Satz, dann auf „Fertig“. Danach dasselbe mit „Whisper“. Es hört erst auf, wenn du „Fertig“ tippst.', 'Tap “Google” and speak the sentence, then “Done”. Then the same with “Whisper”. It only stops when you tap “Done”.')),
    el('div', { class: 'sr-los' }, los),
    el('div', { class: 'sr-denkt', 'data-sr-denkt': '' }),
    el('div', { class: 'sr-karten' }, reihenfolge.map((w) => ergebnisKarte(w, w === 'google' ? 'Google' : stufenName(w, getLang())))),
    el('p', { class: 'muted small' }, (geladen.length ? '' : L('Noch keine Stufe geladen: im Vergleich steht nur Google.', 'No level loaded yet: only Google is compared.') + ' ')
      + L('Nur gemessene Werte. Dauer: vom Ende des Sprechens bis zum Text. Trefferquote: Anteil der Wörter des Satzes, die richtig ankamen. Platz: was die Stufe im Speicher belegt.', 'Measured values only. Time: from the end of speaking to the text. Match rate: share of the sentence’s words that arrived correctly. Storage: what the level uses on the device.')),
  ]);
}
function ergebnisKarte(weg, name) {
  const r = T.zeilen.find((x) => x.weg === weg) || {};
  const zahl = (l, w) => el('span', { class: 'sr-zahl' }, [el('small', { class: 'muted' }, l + ' '), w]);
  const werte = [
    zahl(L('Dauer', 'Time'), r.ms != null ? (r.ms / 1000).toFixed(1).replace('.', getLang() === 'en' ? '.' : ',') + ' s' : '—'),
    zahl(L('Trefferquote', 'Match rate'), r.text != null && r.quote != null ? Math.round(r.quote * 100) + ' %' : '—'),
    r.kerne ? zahl(L('Kerne', 'Cores'), String(r.kerne) + (r.kerne === 1 ? ' · ' + L('mehr lässt das Gerät nicht zu', 'the device allows no more') : '')) : null,
    zahl(L('Platz', 'Storage'), weg === 'google' ? '—' : platz[weg] ? mb(platz[weg]) + ' MB' : '—'),
  ];
  return el('div', { class: 'sr-karte', 'data-sr-ergebnis': weg }, [
    el('strong', {}, name),
    el('p', { class: 'sr-text', dir: 'auto' }, r.text != null ? (r.text || '—') : (r.hinweis || L('noch nicht gesprochen', 'not spoken yet'))),
    el('div', { class: 'sr-zahlen' }, werte),
    r.text ? knopf(weg === 'google' ? L('Google nehmen', 'Use Google') : L('Diese Stufe nehmen', 'Use this level'), { 'data-sr-test-nehmen': weg }, async () => {
      const e = wahlVon(); if (weg === 'google') e.weg = 'google'; else { e.weg = 'geraet'; e.stufe = weg; } await wahlSichern(e); zeichne();
      melde(weg === 'google' ? L('Spracherkennung: Google', 'Speech recognition: Google') : fuelle(L('Spracherkennung: {0} auf dem Gerät', 'Speech recognition: {0} on the device'), stufenName(weg, getLang())));
    }) : null,
  ]);
}
/** Google über DENSELBEN Weg wie das Mikrofon der App (ai/speech.js makeBrowserRecognizer: Browser bzw. Androids Sprachfenster).
 *  Hört bis „Fertig“ (continuous, wo der Browser es kann). Dauer: von „Fertig“ bis zum Ende (ohne „Fertig“ — Sprachfenster — „—“). */
function googleEinmal(lang) {
  const rec = makeBrowserRecognizer({ lang }); if (!rec) return null;
  try { rec.continuous = true; } catch { /* nur Browser */ }
  let teile = [], fehler = '', stopp = 0;
  const z = new Promise((gut) => {
    rec.onresult = (e) => { const r = e.results || []; const neu = []; for (let i = 0; i < r.length; i++) { const a = r[i] && r[i][0]; if (a && a.transcript) neu.push(a.transcript); } if (neu.length) teile = neu; };
    rec.onerror = (e) => { fehler = String((e && e.error) || ''); };
    rec.onend = () => gut({ text: teile.join(' ').replace(/\s+/g, ' ').trim(), fehler, ms: stopp ? Date.now() - stopp : null });
  });
  try { rec.start(); } catch (f) { return { stopp: () => {}, z: Promise.resolve({ text: '', fehler: String((f && f.message) || f), ms: null }) }; }
  return { stopp: () => { stopp = Date.now(); try { rec.stop(); } catch { /* schon aus */ } }, z };
}
const ergebnisZeile = (weg, satz, k, r) => (!r.text ? { weg, hinweis: r.hinweis } : { weg, text: r.text, ms: r.ms, quote: trefferquote(satz, r.text, k).quote });
/** Nacheinander, nie gleichzeitig (unter Android hat das Mikrofon nur einer), jeder Schritt auf einen eigenen Tipp. */
export async function testLos(w) {
  if (T.laeuft) return;
  const satz = tSatz(), sp = tSprache(), k = sp.split('-')[0], stufen = STUFEN_FOLGE.filter((y) => da[y]);
  if (!String(satz).trim()) { melde(L('Bitte zuerst einen Satz eintragen.', 'Please enter a sentence first.')); return; }
  if (w === 'google') {
    goo = googleEinmal(sp); if (!goo) { melde(L('Google gibt es hier nicht.', 'Google is not available here.')); return; }
    T.laeuft = 'google'; zeichne();
    const r = await goo.z; goo = null;
    T.zeilen = T.zeilen.filter((x) => x.weg !== 'google').concat(ergebnisZeile('google', satz, k, r.text ? r : { hinweis: r.fehler || L('Google hat nichts erkannt', 'Google recognised nothing') }));
    T.laeuft = ''; zeichne(); return;
  }
  if (!stufen.length) return;
  if (!(await mikroErlaubnis({ wo: 'testfeld', schluessel: WEITER_SCHLUESSEL, vorher: freigeben }))) { melde(L('Ohne Mikrofon-Erlaubnis geht es nicht.', 'It does not work without microphone permission.')); return; }
  T.laeuft = 'hoert'; zeichne();
  aufn = aufnehmenSicher({ maxSek: 60, stilleEnde: Infinity });   // hört bis „Fertig“ (Luft holen beendet nichts)
  let ton;
  try { ton = await aufn.fertig; } catch (e) { T.laeuft = ''; aufn = null; zeichne(); melde(L('Kein Mikrofon-Zugang.', 'No microphone access.') + ' ' + String((e && e.message) || e).slice(0, 60)); return; }
  aufn = null; T.laeuft = 'rechnet'; zeichne();
  for (const x of stufen) {
    const n = stufenName(x, getLang()), ort = () => _wurzel && _wurzel.querySelector('[data-sr-denkt]');
    try {
      if (geladeneStufe() !== x) { denkt(ort(), fuelle(L('{0}: Modell lädt …', '{0}: model is loading …'), n)); await stufeLaden(x); }
      denkt(ort(), fuelle(L('{0}: Modell erkennt …', '{0}: model is recognising …'), n));
      const r = await erkenne(ton.audio, { stufe: x, sprache: sp }), rs = rechenStand();
      T.zeilen = T.zeilen.filter((y) => y.weg !== x).concat(r.stille ? { weg: x, hinweis: L('Nur Ruhe gehört, nichts erkannt', 'Only silence heard, nothing recognised') } : { ...ergebnisZeile(x, satz, k, r), kerne: rs.kerne });
    } catch (e) { T.zeilen = T.zeilen.filter((y) => y.weg !== x).concat({ weg: x, hinweis: L('Fehler beim Rechnen', 'Error while computing') + ': ' + String((e && e.message) || e).slice(0, 80) }); }
    denkt(ort(), ''); zeichne();
  }
  T.laeuft = ''; zeichne();
}
