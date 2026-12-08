// src/ui/datensicherung.js
// Gemeinsame Datensicherungs-UX (BAUPLAN Block 1/Schritt 3): prominente Backup-/
// Restore-Aktionen, Drag-and-drop-Restore und die Einstellungs-Sektion für die
// `backupStrategie` (Download vs. gemerkter Zielordner). Wird von der App-Shell, dem
// Dashboard (prominente Karte) und den Einstellungen genutzt — eine Quelle, kein Duplikat.
//
// Datendurabilität ist Pflicht-Feature #1 (CLAUDE.md Regel #2). Die reine Ziel-/
// Strategie-Logik liegt node-getestet in `domain/backupStrategie.js`; dieses Modul ist
// die DOM-/IndexedDB-Verdrahtung (statisch geprüft, kein Headless-Browser).

import { el } from './dom.js';
import { t } from './i18n.js';
import { getSettings, updateSettings } from '../state.js';
import { exportBackupSmart, readBackup, importSnapshot } from '../core/backup.js';
import { pickFile, readFileText, supportsDirectoryPicker, pickDirectory } from '../core/files.js';
import { merkeBackupOrdner, ladeBackupOrdner, vergissBackupOrdner } from '../core/backupOrdner.js';
import { BACKUP_STRATEGIEN, normalizeBackupStrategie, istBackupDatei } from '../domain/backupStrategie.js';
import { BACKUP_ORDNER, backupOrdnerPfad } from '../domain/arbeitsplatz.js';

/** „Wohin sicherst du?“ in der App (Klaus 2026-12-03): die Hülle kennt Speicher und festen Backup-Ordner. Sonst null (PWA, Windows,
 *  ältere Hülle) – dann gilt der bisherige Weg. */
function nativSicherung() {
  const b = typeof window !== 'undefined' && window.BLPNative && window.BLPNative.tresor;
  return b && typeof b.sicherungsOrt === 'function' && typeof b.sicherungSpeichern === 'function' ? b : null;
}
/** Ohne gewählten Speicher fragt „Jetzt sichern“ zuerst danach (ein eingesteckter anderer Speicher zuerst angeboten). Abbruch →
 *  wie bisher über das Speichern-Fenster (nie blockieren, Regel #2). */
async function ortSicherstellen(n) {
  const ort = await n.sicherungsOrt().catch(() => null);
  if (!ort || ort.gewaehlt) return;
  const liste = await n.speicher().catch(() => []);
  const v = vorschlagSpeicher(liste);
  await n.sicherungsOrtWaehlen(v ? v.id : '').catch(() => null);
}
/** Welcher Speicher zuerst angeboten wird (Klaus' Gerätetest 08.12.: Tresor und Sicherung landeten auf derselben SD-Karte): ein eingesteckter
 *  anderer Speicher ohne Tresor, sonst irgendeiner ohne Tresor (auch das Gerät), sonst ein anderer Speicher, sonst keiner (Android fragt). */
export function vorschlagSpeicher(liste) {
  const l = (liste || []).filter(Boolean);
  return l.find((v) => v.extern && !v.tresor) || l.find((v) => !v.tresor) || l.find((v) => v.extern) || null;
}
/** Knöpfe je Speicher; der Speicher mit dem Tresor ist markiert. */
function speicherKnoepfe(liste, waehlen) {
  return (liste.length ? liste : [{ id: '', name: t('backup.speicherAndere') }]).map((v) =>
    el('button', { class: 'btn btn-sm', 'data-backup-speicher-knopf': v.id || '', ...(v.tresor ? { 'data-backup-speicher-tresor': '' } : {}),
      text: t('backup.speicherKnopf').replace('{name}', v.name || '?') + (v.tresor ? ' · ' + t('backup.speicherMitTresor') : ''), onClick: waehlen(v.id || '') }));
}
/** Pfad mit dem Namen des Speichers („SD-Karte/…“) statt der Kennung („Speicher 3039-3234/…“), wenn die Hülle ihn kennt. */
export function pfadMitName(pfad, liste) {
  const m = /^Speicher ([^/]+)(\/.*)?$/.exec(String(pfad || ''));
  const v = m && (liste || []).find((x) => x && String(x.id).toUpperCase() === m[1].toUpperCase() && x.name);
  return v ? v.name + (m[2] || '') : String(pfad || '');
}
function ortText(ort, liste = [], schluessel = 'backup.ortAktuell') {
  if (!ort || !ort.gewaehlt) return '○ ' + t('backup.ortKeiner');
  return (ort.erreichbar === false ? '○ ' : '● ') + t(schluessel).replace('{pfad}', pfadMitName(ort.pfad, liste) || BACKUP_ORDNER);
}

// Nach einer Sicherung/Wiederherstellung aufzurufen (z. B. Durabilitäts-Banner/Ansicht
// auffrischen). Die Shell registriert ihren refreshDurability hier.
let _onAfter = () => {};
export function onDatensicherungAktion(fn) { _onAfter = typeof fn === 'function' ? fn : () => {}; }

// ---- Aktionen ---------------------------------------------------------------

/** Backup jetzt: Passwort abfragen → strategie-bewusst exportieren → Ergebnis melden. */
export async function backupJetzt() {
  const pwd = prompt(t('lock.password'));
  if (!pwd) return;
  try {
    const n = nativSicherung();
    if (n) await ortSicherstellen(n);
    const r = await exportBackupSmart(pwd, getSettings().backupStrategie);
    if (r.ziel === 'ordner') {
      alert(t('backup.savedFolder').replace('{ordner}', r.ordner).replace('{name}', r.name)
        + (r.gleicherDatentraeger ? '\n\n' + t('backup.gleicherDatentraeger') : ''));
    } else {
      alert(t('backup.savedDownload').replace('{name}', r.name));
    }
    _onAfter();
  } catch (e) { alert(String((e && e.message) || e)); }
}

/** Wiederherstellen aus einer konkreten Datei (auch per Drag-and-drop). */
export async function restoreAusDatei(file) {
  if (!file) return;
  let text;
  try { text = await readFileText(file); }
  catch (e) { alert(String((e && e.message) || e)); return; }

  // Freundlicher Vorfilter, BEVOR das Passwort abgefragt wird (reine Heuristik).
  if (!istBackupDatei({ name: file.name, text }) && !confirm(t('backup.notBackupConfirm'))) return;

  const pwd = prompt(t('lock.password'));
  if (!pwd) return;
  try {
    const snap = await readBackup(pwd, text);
    const res = await importSnapshot(snap, 'merge');
    const ueb = res.uebersprungen ? res.uebersprungen.records + res.uebersprungen.files : 0;
    alert(t('backup.restoreOk').replace('{records}', String(res.records)).replace('{files}', String(res.files))
      + (ueb ? ' ' + t('backup.restoreSchonDa').replace('{n}', String(ueb)) : ''));
    _onAfter();
  } catch (e) { alert(String((e && e.message) || e)); }
}

/** Wiederherstellen über Dateiauswahl. */
export async function restoreWaehlen() {
  const file = await pickFile('.json,.blpr.json,application/json');
  if (file) await restoreAusDatei(file);
}

// ---- Prominente Karte (Dashboard) + Drag-and-drop ---------------------------

/**
 * Prominente „Datensicherung"-Karte: gut sichtbare Backup-/Restore-Knöpfe plus eine
 * Drag-and-drop-Zone für Restore (eine Sicherungsdatei hineinziehen). Gibt ein DOM-
 * Element zurück; mehrfach instanziierbar.
 */
export function datensicherungKarte() {
  const nativ = nativSicherung();
  const hinweis = el('span', { class: 'muted small', 'data-backup-karte-ort': '', text: nativ ? '' : t('backup.cardHint') });
  const knoepfe = el('div', { class: 'btn-row' }, [
    el('button', { class: 'btn btn-primary', text: t('backup.now'), onClick: async () => { await backupJetzt(); if (nativ) ortZeigen(); } }),
    el('button', { class: 'btn', text: t('backup.restore'), onClick: restoreWaehlen }),
  ]);
  const wahl = el('div', { class: 'btn-row', 'data-backup-karte-speicher': '', hidden: true });
  const zone = el('div', {
    class: 'card backup-card', 'data-dropzone': '1',
    'aria-label': t('backup.cardTitle'),
  }, [
    el('div', { class: 'backup-card-head' }, [
      el('strong', { class: 'card-title', text: '🛟 ' + t('backup.cardTitle') }),
      hinweis,
    ]),
    knoepfe,
    wahl,
    nativ ? el('p', { class: 'muted small', 'data-backup-erklaerung': '', text: t('backup.wohinErklaerung').replace('{ordner}', BACKUP_ORDNER) }) : null,
    el('p', { class: 'muted small backup-drop-hint', text: t('backup.dropHint') }),
  ].filter(Boolean));

  // App (Klaus' Gerätetest 08.12.: „Kann man hier den Ordner der Datensicherung ändern?“): wohin gesichert wird, steht in der Karte,
  // und der Speicher lässt sich hier wählen – bei gleichem Datenträger wie der Tresor heißt der Knopf „Anderen Speicher wählen“.
  async function ortZeigen() {
    let ort = {}, liste = [];
    try { ort = (await nativ.sicherungsOrt()) || {}; } catch { ort = {}; }
    try { liste = (await nativ.speicher()) || []; } catch { liste = []; }
    const gleich = !!(ort.gewaehlt && ort.gleicherDatentraeger);
    hinweis.textContent = ortText(ort, liste, 'backup.ortKarte') + (gleich ? ' · ' + t('backup.gleichKurz') : '');
    hinweis.classList.toggle('warn-text', gleich);
    hinweis.toggleAttribute('data-backup-gleich', gleich);
    const alt = knoepfe.querySelector('[data-backup-karte-waehlen]'); if (alt) alt.remove();
    knoepfe.appendChild(el('button', { class: 'btn' + (gleich ? ' btn-warn' : ''), 'data-backup-karte-waehlen': gleich ? 'anders' : '',
      text: gleich ? t('backup.anderenSpeicher') : t('backup.speicherWaehlen'),
      onClick: () => { wahl.hidden = !wahl.hidden; } }));
    const waehlen = (id) => async () => {
      let fehler = '';
      try { await nativ.sicherungsOrtWaehlen(id); } catch (e) { fehler = String((e && (e.code || e.message)) || e); }
      wahl.hidden = true;
      await ortZeigen();
      if (fehler) hinweis.textContent = /SICHERUNG_IM_TRESOR/.test(fehler) ? t('backup.imTresor') : fehler;
    };
    wahl.replaceChildren(...speicherKnoepfe(liste, waehlen));
  }
  if (nativ) ortZeigen();

  // Drag-and-drop-Restore: eine Datei in die Karte ziehen → wiederherstellen.
  const enter = (e) => { e.preventDefault(); zone.classList.add('drag-over'); };
  const leave = (e) => { e.preventDefault(); zone.classList.remove('drag-over'); };
  zone.addEventListener('dragover', enter);
  zone.addEventListener('dragenter', enter);
  zone.addEventListener('dragleave', leave);
  zone.addEventListener('drop', async (e) => {
    e.preventDefault();
    zone.classList.remove('drag-over');
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) await restoreAusDatei(file);
  });
  return zone;
}

// ---- Einstellungs-Sektion (Strategie + gemerkter Ordner) --------------------

/**
 * Einstellungs-Sektion für die Datensicherung: Strategie (Download/Ordner),
 * Zielordner-Wahl (nur wenn File System Access verfügbar) und die Standard-Knöpfe.
 */
export function backupEinstellungen() {
  const host = el('div', { class: 'setting', 'data-backup-einstellungen': '' });
  const apiDa = supportsDirectoryPicker();
  const nativ = nativSicherung();

  const seg = (current, onPick) => el('div', { class: 'segmented' },
    BACKUP_STRATEGIEN.map((val) => el('button', {
      class: 'seg' + (current === val ? ' active' : ''),
      text: t('backup.strategie.' + val),
      onClick: () => onPick(val),
    })));

  // App: „Wohin sicherst du?“ – ein Knopf je Speicher, der Ordner ist fest. Kein Kasten im Kasten: Zeilen in derselben Sektion.
  const renderNativ = async () => {
    let ort = {}, liste = [];
    try { ort = (await nativ.sicherungsOrt()) || {}; } catch { ort = {}; }
    try { liste = (await nativ.speicher()) || []; } catch { liste = []; }
    const meldung = host.querySelector('[data-backup-meldung]');
    const waehlen = (id) => async () => {
      let r = null, fehler = '';
      try { r = await nativ.sicherungsOrtWaehlen(id); } catch (e) { fehler = String((e && (e.code || e.message)) || e); }
      await renderNativ();
      const m = fehler ? (/SICHERUNG_IM_TRESOR/.test(fehler) ? t('backup.imTresor') : fehler) : '';
      if (m) host.querySelector('[data-backup-meldung]').textContent = m;
      return r;
    };
    host.replaceChildren(...[
      el('div', { class: 'setting-label', text: t('settings.backup.title') }),
      el('p', { class: 'small', 'data-backup-frage': '', text: t('backup.wohin') }),
      el('p', { class: 'small', 'data-backup-ort': '', text: ortText(ort, liste) }),
      ort.gewaehlt && ort.erreichbar === false ? el('p', { class: 'small', 'data-backup-nicht-erreichbar': '', text: t('backup.ortFehlt') }) : null,
      ort.gewaehlt && ort.gleicherDatentraeger ? el('p', { class: 'small', 'data-backup-gleich': '', text: t('backup.gleicherDatentraeger') }) : null,
      el('div', { class: 'btn-row', 'data-backup-speicher': '' }, speicherKnoepfe(liste, waehlen)),
      el('p', { class: 'muted small', 'data-backup-erklaerung': '', text: t('backup.wohinErklaerung').replace('{ordner}', BACKUP_ORDNER) }),
      el('div', { class: 'btn-row' }, [
        el('button', { class: 'btn' + (ort.gewaehlt ? ' btn-primary' : ''), text: t('backup.now'), onClick: async () => { await backupJetzt(); renderNativ(); } }),
        el('button', { class: 'btn', text: t('backup.restore'), onClick: restoreWaehlen }),
      ]),
      el('p', { class: 'small', role: 'status', 'data-backup-meldung': '', text: meldung ? meldung.textContent : '' }),
    ].filter(Boolean));
  };

  const render = async () => {
    const s = getSettings();
    const strategie = normalizeBackupStrategie(s.backupStrategie);
    let ordnerName = null;
    try { const h = await ladeBackupOrdner(); ordnerName = h ? h.name : null; } catch { ordnerName = null; }
    const anzeige = ordnerName ? (backupOrdnerPfad(ordnerName) ? `${ordnerName}/${BACKUP_ORDNER}` : ordnerName) : null;

    const kinder = [
      el('div', { class: 'setting-label', text: t('settings.backup.title') }),
      seg(strategie, async (v) => { await updateSettings({ backupStrategie: v }); render(); }),
      el('p', { class: 'muted small', text: t('settings.backup.hint') }),
    ];

    // Ordner-Strategie gewählt: Zielordner-Verwaltung bzw. Fallback-Hinweis.
    if (strategie === 'ordner') {
      if (!apiDa) {
        kinder.push(el('p', { class: 'muted small', text: t('backup.noApiHint') }));
      } else {
        kinder.push(el('div', { class: 'backup-folder' }, [
          el('span', { class: 'muted small', 'data-backup-ort': '', text: anzeige
            ? t('backup.folderCurrent').replace('{ordner}', anzeige)
            : t('backup.folderNone') }),
          el('div', { class: 'btn-row' }, [
            el('button', {
              class: 'btn btn-sm', text: ordnerName ? t('backup.folderChange') : t('backup.folderPick'),
              onClick: async () => {
                const h = await pickDirectory();
                if (h) { await merkeBackupOrdner(h); render(); }
              },
            }),
            ordnerName ? el('button', {
              class: 'btn btn-sm btn-ghost', text: t('backup.folderForget'),
              onClick: async () => { await vergissBackupOrdner(); render(); },
            }) : null,
          ]),
        ]));
        kinder.push(el('p', { class: 'muted small', 'data-backup-erklaerung': '', text: t('backup.wohinErklaerung').replace('{ordner}', BACKUP_ORDNER) }));
      }
    }

    kinder.push(el('div', { class: 'btn-row' }, [
      el('button', { class: 'btn', text: t('backup.now'), onClick: backupJetzt }),
      el('button', { class: 'btn', text: t('backup.restore'), onClick: restoreWaehlen }),
    ]));

    host.replaceChildren(...kinder.filter(Boolean));
  };

  if (nativ) renderNativ(); else render();
  return host;
}
