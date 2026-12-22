// tests/smoke_eingaben.mjs — Getipptes bleibt, wenn sich das Fenster ändert (Tablet drehen, Bildschirm teilen, Leiste klappen). Echter Browser.
// ⚠ Das Umstellen von Systemschrift und Systemsprache ist Sache des Manifests (configChanges, tests/run.mjs) und hier nicht messbar.
import { probe } from './hilfe_browser.mjs';
const SEITE = `
import { setupVault } from './src/core/vault.js'; import { hydrateSettings, updateSettings, navigate } from './src/state.js'; import { renderShell } from './src/ui/shell.js';
await setupVault('probe-passwort-123'); await hydrateSettings(); await updateSettings({ nutzungsmodus: 'selbststaendig', einrichtungFertig: true });
window.__p = { navigate }; renderShell(document.getElementById('app'), {});`;
const FELDER = '#content input:not([type]),#content input[type=text],#content textarea';
await probe('Eingaben bleiben', '', SEITE, async ({ page, ok, start }) => {
  await start(); await page.waitForTimeout(400);
  const groesse = (w, h = 800) => page.setViewportSize({ width: w, height: h });
  for (const v of ['journal', 'customers', 'orders', 'employees', 'payables', 'settings']) {
    await groesse(1300); await page.evaluate((x) => window.__p.navigate(x), v); await page.waitForTimeout(250);
    const n = await page.evaluate((s) => { const f = [...document.querySelectorAll(s)].filter((x) => x.offsetParent && !x.readOnly); f.forEach((x, i) => { x.value = 'Tipp ' + i; x.dispatchEvent(new Event('input', { bubbles: true })); }); const z = f[f.length - 1]; z.focus(); z.setSelectionRange(2, 4); window.__feld = z; return f.length; }, FELDER);
    const stand = () => page.evaluate((s) => ({ n: [...document.querySelectorAll(s)].filter((x) => /^Tipp \d/.test(x.value)).length, fokus: document.activeElement === window.__feld, marke: window.__feld.selectionStart + '-' + window.__feld.selectionEnd, zu: document.querySelector('.app').classList.contains('nav-zu') }), FELDER);
    const gut = (x, zu) => x.n === n && x.fokus && x.marke === '2-4' && x.zu === zu;
    await groesse(800, 1300); await page.waitForTimeout(200); const hoch = await stand();
    await groesse(1300); await page.waitForTimeout(200); const quer = await stand();
    ok(`${v}: ${n} Felder, Schreibmarke und Fokus bleiben beim Drehen hin und zurück, die Leiste klappt mit`, n > 0 && gut(hoch, true) && gut(quer, false), JSON.stringify([n, hoch, quer]));
  }
  await page.evaluate(() => window.__p.navigate('journal')); await page.waitForTimeout(250);
  await page.locator('#content form input[type=text], #content form input:not([type])').first().fill('Tipp bleibt');
  await page.click('.nav-klapp');
  ok('Leiste von Hand einklappen: Getipptes bleibt', await page.evaluate((s) => document.querySelector('.app').classList.contains('nav-zu') && [...document.querySelectorAll(s)].some((x) => x.value === 'Tipp bleibt'), FELDER));
  await page.click('.nav-klapp');
  ok('… und wieder ausklappen; der Sicherungs-Knopf trägt seine Farbe', await page.waitForFunction(() => !document.querySelector('.app').classList.contains('nav-zu') && document.querySelectorAll('.app-nav').length === 1 && document.getElementById('nav-sicherung').dataset.sicherung, null, { timeout: 5000 }).then(() => true, () => false));
  // Gleich nach dem Zeichnen tippen: das Mikrofon hängt sich 30 ms später ans Feld und darf ihm den Fokus nicht nehmen
  const gleich = await page.evaluate(async () => {
    window.__p.navigate('dashboard'); window.__p.navigate('sbkimsuche'); const f = document.querySelector('[data-ue-frage]'); f.focus(); f.value = 'Gerüst'; f.setSelectionRange(2, 4);
    const vorher = !f.closest('[data-mikro-huelle]'); await new Promise((r) => setTimeout(r, 300));
    return { vorher, huelle: !!f.closest('[data-mikro-huelle]'), fokus: document.activeElement === f, marke: f.selectionStart + '-' + f.selectionEnd, wert: f.value };
  });
  ok('Suchfeld behält Fokus und Schreibmarke, wenn das Mikrofon dazukommt', gleich.vorher && gleich.huelle && gleich.fokus && gleich.marke === '2-4' && gleich.wert === 'Gerüst', JSON.stringify(gleich));
});
