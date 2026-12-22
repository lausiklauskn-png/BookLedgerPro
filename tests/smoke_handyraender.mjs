// tests/smoke_handyraender.mjs — liegt Bedienung unter den Android-Tasten, der Wischleiste oder der Statuszeile? Echter Browser mit gestellten
// Systemrändern (CDP Emulation.setSafeAreaInsetsOverride): Drei-Tasten-Leiste hoch und quer (rechts und links), Wischgesten, Tablet, dazu
// ältere WebViews (nur Capacitors --safe-area-inset-*). Gemessen wird jedes bedienbare Element, nach dem Rollen ans Ende.
// ⚠ Kein echtes Gerät: ob Android die Ränder meldet, zeigt hier nur der Emulator-Job.
import { nurInDerApp, auslassen } from './hilfe_app.mjs';
import { probe } from './hilfe_browser.mjs';
import { mkdirSync } from 'node:fs'; import { readFile } from 'node:fs/promises'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const SEITE = `
import { setupVault } from './src/core/vault.js'; import { hydrateSettings, updateSettings, navigate } from './src/state.js'; import { renderShell } from './src/ui/shell.js';
import { saveBeleg, setBelegText, listBelege } from './src/domain/documents.js'; import { saveKunde } from './src/domain/crm-store.js';
import { ungeprueftHalt, textHalt, fremdHalt, arbeitsAnzeige } from './src/ui/belegDialoge.js'; import { belegVorschau } from './src/ui/belegVorschau.js'; import { stapelOeffnen } from './src/ui/stapelPruefen.js';
import { verbundOeffnen } from './src/ui/verbundKarte.js'; import { discoveryOeffnen } from './src/ui/discoveryKarte.js'; import { kontoFindenDialog } from './src/ui/kontoFinden.js';
import * as scanner from './src/ui/scanner.js'; import { showIntro } from './src/ui/intro.js'; import { showLockScreen } from './src/ui/lock.js';
await setupVault('probe-passwort-123'); await hydrateSettings(); await updateSettings({ nutzungsmodus: 'berater', einrichtungFertig: true });
await saveKunde({ name: 'Mara Mustermann', adresse: 'Musterweg 1' });
for (let i = 0; i < 25; i++) { const b = await saveBeleg(new File([new TextEncoder().encode('Zeile ' + i)], 'beleg-' + i + '.txt', { type: 'text/plain' })); if (!i) await setBelegText(b.id, 'Miete 1,00 EUR'); }
const beleg = (await listBelege())[0], app = () => document.getElementById('app');
window.__p = { navigate, shell: () => renderShell(app(), {}), oeffnen: {
  'Menü': () => document.querySelector('.nav-toggle').click(), 'Farbwahl': () => document.querySelector('[data-thema-knopf]').click(), 'Schriftgröße': () => document.querySelector('[data-schrift-knopf]').click(),
  'Rückfrage': () => { ungeprueftHalt('beleg.pdf'); }, 'Fremdsprachiger Text': () => { fremdHalt([Array.from({ length: 60 }, (_, i) => 'Line ' + i + ' of a long invoice').join('\\n')]); setTimeout(() => { document.querySelector('[data-fremd-halt] details').open = true; }, 50); }, 'Halt mit langem Text': () => { textHalt(Array.from({ length: 60 }, (_, i) => 'Zeile ' + i + ' mit einer Anweisung')); }, 'Arbeitsleiste': () => { arbeitsAnzeige('Seite 1 von 3 wird vorbereitet'); },
  'Belegvorschau': () => { belegVorschau(beleg); }, 'Stapel prüfen': () => { stapelOeffnen(); }, 'Pro-App-Verbund': () => { verbundOeffnen(); }, 'Discovery': () => { discoveryOeffnen(); }, 'Konto finden': () => { kontoFindenDialog({}); },
  'Scanner': () => { scanner.scannen({}).catch(() => {}); }, 'Scanner-Dialog': async () => { await scanner.scannerBereit(); scanner.scanFrage('Frage', 'Text', 'Ja', 'Nein'); }, 'Scanner-Meldung': async () => { await scanner.scannerBereit(); scanner.toast('Gespeichert'); },
  'Startbild': () => { showIntro(app()); }, 'Anmeldung': () => { showLockScreen(app()); },
} };
window.__p.shell();
try { await window.SbkimWidget.init({ slots: ['lebt', 'verkehr', 'fremd', 'siegel'], allowedOrigins: ['https://example.org'] }); window.__p.widget = true; } catch (e) { window.__p.widgetFehler = String(e); }
try { window.SbkimRendezvousUI.init({ nodeName: 'Probe', dbSuffix: 'probe', corner: 'bl' }); window.__p.rdv = true; } catch (e) { window.__p.rdvFehler = String(e); }
Object.assign(window.__p.oeffnen, {
  'SBKIM in der Ecke': () => {}, 'Mycel-Fenster': () => { window.SbkimRendezvousUI.show(); },
  'Hinweis der Hülle': () => { const d = document.createElement('div'); d.dataset.probe = ''; d.textContent = 'Hinweis'; d.style.cssText = window.__p.hinweisCss; document.body.append(d); },
  'Scanner-Auswahl der Hülle': () => { const d = document.createElement('div'); d.className = 'pros'; d.dataset.probe = ''; d.innerHTML = '<div class="pros-liste">' + '<button class="pros-geraet">Gerät</button>'.repeat(30) + '</div>'; document.body.append(d); },
  'Fenster der Membran (gestellt)': () => { const d = document.createElement('div'); d.id = 'sbkim-membran-modal'; d.dataset.probe = ''; d.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center'; d.innerHTML = '<div role="dialog" style="max-height:98vh;max-width:98vw;overflow:auto"><button>Zu</button></div>'; delete d.dataset.probe; document.body.append(d); },
  'App im Vollbild': () => { window.__p.navigate('calculate'); setTimeout(() => document.querySelector('[data-apps-vollbild]')?.click(), 60); },
});`;
const KOPF = '<link rel="stylesheet" href="./assets/sbkim-blp.css"><link rel="stylesheet" href="./native/pro-scanner.css"><script src="./sbkim/17_floating_widget.js"></script><script src="./sbkim/23_rendezvous_ui.js"></script>';
const ANSICHTEN = ['dashboard', 'journal', 'documents', 'accounts', 'reports', 'berichte', 'steuer', 'kassenbuch', 'payables', 'orders', 'angebote', 'customers', 'employees', 'lohn', 'anlagen', 'nachkalkulation', 'sbkimsuche', 'network', 'safebox', 'selbsttest', 'anleitung', 'legal', 'about', 'settings', 'calculate'];
const OHNE = ['Startbild', 'Anmeldung', 'Farbwahl', 'Schriftgröße'];   // diese gehören zur Seite, nicht zu einer Überlagerung
// Was nach dem Öffnen da sein muss (sonst: „nichts geöffnet“ = ROT)
const DA = { 'Menü': '.app.nav-open .app-nav', 'Farbwahl': '.thema-popover', 'Arbeitsleiste': '.arbeits-leiste', 'Pro-App-Verbund': '.verbund-overlay iframe', 'Discovery': '.verbund-overlay iframe', 'Scanner': '.scan', 'Scanner-Dialog': '.scan-dlg', 'Scanner-Meldung': '#toasts .toast',
  'Startbild': '.intro-screen', 'Anmeldung': '.lock-screen', 'SBKIM in der Ecke': '#sbkim-rdv-btn', 'Mycel-Fenster': '#sbkim-rdv-panel', 'Hinweis der Hülle': '[data-probe]', 'Scanner-Auswahl der Hülle': '.pros', 'Fenster der Membran (gestellt)': '#sbkim-membran-modal', 'App im Vollbild': '.app-rahmen.vollbild' };
const LAGEN = [
  { name: 'Handy hoch, drei Tasten', w: 412, h: 892, o: 32, u: 48, l: 0, r: 0 },
  { name: 'Handy quer, Tasten rechts', w: 892, h: 412, o: 24, u: 0, l: 0, r: 48 },
  { name: 'Handy quer, Tasten links', w: 892, h: 412, o: 24, u: 0, l: 48, r: 0 },
  { name: 'Handy hoch, Wischgesten', w: 412, h: 892, o: 32, u: 24, l: 0, r: 0 },
  { name: 'Tablet quer, drei Tasten', w: 1280, h: 800, o: 24, u: 48, l: 0, r: 0 },
  { name: 'Handy hoch, Tastatur offen', w: 412, h: 420, o: 32, u: 0, l: 0, r: 0 },
  { name: 'Handy quer, Tastatur offen', w: 892, h: 200, o: 24, u: 0, l: 0, r: 48 },
  { name: 'Handy hoch, ältere WebView (nur --safe-area-inset-*)', w: 412, h: 892, o: 32, u: 48, l: 0, r: 0, alt: true },
];
// Bedienbares, das in einen Systemrand ragt. Fest liegende Teile zählen immer; rollende Inhalte unten erst am Ende ihres Rollwegs.
const MESSEN = ({ o, u, l, r, nurFest }) => {
  const W = innerWidth, H = innerHeight, aus = [];
  const oben = (e) => { for (let x = e; x && x !== document.body; x = x.parentElement) if (getComputedStyle(x).position === 'sticky' && x.getBoundingClientRect().top < 1) return x; return null; };
  const fest = (e) => { for (let x = e; x && x !== document.body; x = x.parentElement) if (getComputedStyle(x).position === 'fixed') return x; return null; };
  if (!nurFest) { document.scrollingElement.scrollTop = 1e7; }
  for (const x of document.querySelectorAll('*')) if (x.scrollHeight > x.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(x).overflowY)) x.scrollTop = 1e7;
  for (const e of document.querySelectorAll('button,a[href],input,select,textarea,summary,iframe,[role=button],[role=switch],[data-probe]')) {
    if (e.closest('[hidden]') || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
    let q = e.getBoundingClientRect(); if (q.width < 3 || q.height < 3) continue;
    const f = fest(e); if (nurFest && !f) continue;
    const nurInhalt = e.matches('.app-frame') && !document.querySelector('.app-rahmen.vollbild');   // rollt mit der Seite, liegt unter der Kopfleiste
    let a = { l: q.left, r: q.right, t: q.top, b: q.bottom };   // sichtbarer Teil: was ein rollender Kasten abschneidet, zählt nicht
    for (let x = e.parentElement; x && x !== document.body; x = x.parentElement) { const s = getComputedStyle(x); if (/auto|scroll|hidden|clip/.test(s.overflowX + s.overflowY)) { const k = x.getBoundingClientRect(), t = k.top + x.clientTop, li = k.left + x.clientLeft; a = { l: Math.max(a.l, li), r: Math.min(a.r, li + x.clientWidth), t: Math.max(a.t, t), b: Math.min(a.b, t + x.clientHeight) }; } if (s.position === 'fixed') break; }
    if (a.r - a.l < 3 || a.b - a.t < 3 || a.r <= 0 || a.l >= W || a.b <= 0 || a.t >= H) continue;
    const wo = [a.b > H - u + 1 && u ? 'unten ' + Math.round(a.b - (H - u)) : '', a.l < l - 1 ? 'links ' + Math.round(l - a.l) : '', a.r > W - r + 1 && r ? 'rechts ' + Math.round(a.r - (W - r)) : '', (f || oben(e)) && !nurInhalt && a.t < o - 1 ? 'oben ' + Math.round(o - a.t) : ''].filter(Boolean);
    if (wo.length) aus.push(`${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/)[0] : ''} „${(e.getAttribute('aria-label') || e.textContent || e.name || '').trim().slice(0, 28)}“ ${wo.join(', ')} px`);
  }
  return [...new Set(aus)];
};
// Erreichbar: jedes bedienbare Teil einer Überlagerung lässt sich ganz in den freien Bereich rollen (nichts abgeschnitten).
const ERREICHBAR = ({ o, u, l, r }) => {
  const aus = [], fest = (e) => { for (let x = e; x && x !== document.body; x = x.parentElement) if (getComputedStyle(x).position === 'fixed') return x; return null; };
  for (const e of document.querySelectorAll('button,a[href],input,select,textarea,summary,[role=button],[role=switch]')) {
    const f = fest(e); if (!f || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
    const zu = []; for (let x = e.parentElement; x; x = x.parentElement) if (/hidden|clip/.test(getComputedStyle(x).overflowY)) zu.push([x, x.scrollTop]);
    e.scrollIntoView({ block: 'center', inline: 'center' }); for (const [x, t] of zu) x.scrollTop = t;   // versteckter Überlauf rollt für Finger nicht
    const q = e.getBoundingClientRect(); if (q.width < 3 || q.height < 3 || q.right < 0 || q.height > innerHeight / 2) continue;
    if (q.top < o - 1 || q.bottom > innerHeight - u + 1 || q.left < l - 1 || q.right > innerWidth - r + 1) aus.push(`${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''} „${(e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 28)}“ nicht erreichbar (${Math.round(q.left)},${Math.round(q.top)}–${Math.round(q.right)},${Math.round(q.bottom)})`);
  }
  return aus;
};
const WURZEL = process.env.BLP_WURZEL || join(dirname(fileURLToPath(import.meta.url)), '..'), OHNE_HUELLE = nurInDerApp(WURZEL, 'native/blp-native.js');
const HUELLE = OHNE_HUELLE ? '' : await readFile(join(WURZEL, 'native/blp-native.js'), 'utf8');
const HINWEIS_CSS = (HUELLE.match(/d\.style\.cssText = '(position:fixed;[^']*)'/) || [])[1] || '';
const BILDER = process.env.FOTOS;
await probe('Handy-Ränder', KOPF, SEITE, async ({ page, ok, start }) => {
  await start(); if (BILDER) mkdirSync(BILDER, { recursive: true });
  const cdp = await page.context().newCDPSession(page);
  const lage = async (x) => {
    await page.setViewportSize({ width: x.w, height: x.h });
    const e = x.alt ? { o: 0, u: 0, l: 0, r: 0 } : x;
    await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: e.o, bottom: e.u, left: e.l, right: e.r } });
    await page.evaluate((v) => { for (const [n, w] of [['top', v.o], ['bottom', v.u], ['left', v.l], ['right', v.r]]) document.documentElement.style[v.alt ? 'setProperty' : 'removeProperty'](`--safe-area-inset-${n}`, w + 'px'); }, { alt: !!x.alt, ...x });
  };
  await lage(LAGEN[0]);
  ok('Selbst-Riegel: der Browser meldet die gestellten Ränder', await page.evaluate(() => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;padding-bottom:env(safe-area-inset-bottom)'; document.body.append(d); const p = getComputedStyle(d).paddingBottom; d.remove(); return p; }) === '48px');
  ok(`Selbst-Riegel: Lampenleiste, Mycel-Knopf${OHNE_HUELLE ? '' : ' und Hinweis der Hülle'} sind dabei`, (OHNE_HUELLE || HINWEIS_CSS) && await page.evaluate((c) => { window.__p.hinweisCss = c; return !!(window.__p.widget && window.__p.rdv && document.getElementById('sbkim-widget') && document.getElementById('sbkim-rdv-btn')); }, HINWEIS_CSS), await page.evaluate(() => (window.__p.widgetFehler || '') + ' ' + (window.__p.rdvFehler || '')));
  const TEILE = await page.evaluate(() => Object.keys(window.__p.oeffnen));
  const [teil, von] = (process.env.TEIL || '1/1').split('/').map(Number);   // TEIL=2/3 = jede dritte Lage, für gleichzeitige Läufe
  for (const x of LAGEN.filter((_, i) => i % von === teil - 1)) {
    console.log('\n' + x.name); await lage(x); await page.evaluate(() => window.__p.shell()); await page.waitForTimeout(400);
    const schlecht = {};
    for (const v of ANSICHTEN) {
      await page.evaluate((n) => window.__p.navigate(n), v); await page.waitForTimeout(90);
      const m = [...await page.evaluate(MESSEN, { ...x, nurFest: true }), ...await page.evaluate(MESSEN, { ...x, nurFest: false })];
      if (m.length) schlecht[v] = [...new Set(m)].slice(0, 4);
      if (BILDER && v === 'documents') await page.screenshot({ path: `${BILDER}/${x.w}x${x.h}-${x.l ? 'links' : x.r ? 'rechts' : 'unten' + x.u}-belege.png` });
    }
    ok(`${ANSICHTEN.length} Ansichten: nichts Bedienbares unter den Systemleisten`, !Object.keys(schlecht).length, JSON.stringify(schlecht));
    await page.evaluate(() => window.__p.navigate('customers')); await page.waitForTimeout(200);
    for (const n of TEILE) {
      if (n === 'Menü' && x.w > 640) continue;
      if (OHNE_HUELLE && /der Hülle$/.test(n)) { auslassen(n); continue; }
      await page.evaluate((k) => window.__p.oeffnen[k](), n); await page.waitForTimeout(n.startsWith('Scanner') ? 500 : 260);
      const m = await page.evaluate(MESSEN, { ...x, nurFest: !OHNE.includes(n) });
      if (!OHNE.includes(n)) m.push(...await page.evaluate(ERREICHBAR, x));
      const da = await page.evaluate((w) => !w || [...document.querySelectorAll(w)].some((e) => e.getBoundingClientRect().width > 20), DA[n] || (OHNE.includes(n) ? '' : '.modal-overlay .modal'));
      ok(n, !m.length && da, m.slice(0, 5).join(' | ') || 'nichts geöffnet');
      if (BILDER && ['Rückfrage', 'Stapel prüfen', 'Scanner', 'Menü'].includes(n)) await page.screenshot({ path: `${BILDER}/${x.w}x${x.h}-${x.l ? 'links' : x.r ? 'rechts' : 'unten' + x.u}-${n.replace(/\W/g, '')}.png` });
      await page.evaluate(() => { document.querySelectorAll('.verbund-overlay .verbund-kopf button').forEach((b) => b.click()); document.querySelectorAll('.modal-overlay,.verbund-overlay,.scan,.scan-dlg-grund,#toasts,.arbeits-leiste,.thema-popover,.pros,[data-probe],#sbkim-membran-modal').forEach((e) => e.remove()); document.body.className = ''; window.SbkimRendezvousUI.hide?.(); document.querySelector('.app')?.classList.remove('nav-open'); });
      if (['Startbild', 'Anmeldung'].includes(n)) { await page.evaluate(() => window.__p.shell()); await page.waitForTimeout(400); }
    }
  }
});
