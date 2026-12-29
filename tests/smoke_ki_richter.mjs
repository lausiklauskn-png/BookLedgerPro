// tests/smoke_ki_richter.mjs — der KI-Richter der Netz-Fenster (Kanon-Module 04/23) sendet in BookLedgerPro nichts und ist nicht zu sehen, auch
// nicht mit früher gesetztem Schalter und Schlüssel. Echte Kanon-Dateien, echter sbkim-init.js, alle Anfragen nach draußen abgefangen.
import { probe } from './hilfe_browser.mjs';
const S = (f) => `<script src="./${f}"></script>`;
const KOPF = '<link rel="stylesheet" href="./assets/sbkim-blp.css">';
const SEITE = `
import { mitPlatzhalterRest } from './src/ai/berater.js';
for (const f of ['sbkim/01_storage.js', 'sbkim/20_schluessel_safe.js', 'sbkim/04_match.js', 'assets/pruefer-mail.js', 'sbkim/23_rendezvous.js', 'sbkim/23_rendezvous_ui.js', 'sbkim/sbkim-init.js'])
  await new Promise((ok, no) => { const s = document.createElement('script'); s.src = './' + f; s.onload = ok; s.onerror = no; document.body.append(s); });
window.__p = { mitPlatzhalterRest };`;
await probe('KI-Richter der Netz-Fenster', KOPF, SEITE, async ({ page, ok, start }) => {
  const raus = [];
  await page.route((u) => u.hostname !== '127.0.0.1', (r) => { raus.push(r.request().url() + ' ' + (r.request().postData() || '')); return r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }); });
  // Seit Sage f3947f0 sperrt Modul 04 ohne Namensliste auch selbst. Hier ist diese Sperre offen: Die Abschaltung von BookLedgerPro muss allein halten.
  await page.addInitScript(() => { window.SAGE_KI_MASKE_AUS = true; });
  await start(); await page.waitForFunction(() => document.getElementById('sbkim-rdv-panel'), null, { timeout: 10000 });
  const KI = /anthropic|openai|mistral|generativelanguage|openrouter|Kowalzik/;
  const sichtbar = () => page.evaluate(() => { const p = document.getElementById('sbkim-rdv-panel'), alle = [...p.querySelectorAll('button,select,input,a')].filter((e) => e.checkVisibility()); return { ki: alle.filter((e) => /KI-Richter|AI judge|Schlüssel holen/.test(e.textContent) || (e.type === 'password' && /KI/.test(e.placeholder))).length, frage: !!alle.find((e) => e.id === 'sbkim-rdv-q'), n: alle.length }; });
  await page.evaluate(() => window.SbkimRendezvousUI.show());
  const s = await sichtbar();
  ok('Mycel-Fenster offen, Frage-Feld da, KI-Richter-Zeile nicht zu sehen', s.frage && s.n > 5 && s.ki === 0, JSON.stringify(s));
  for (const provider of ['', 'anthropic', 'openai', 'mistral', 'gemini']) {
    const text = await page.evaluate(async (provider) => {
      const t = window.SbkimRendezvousUI._test; t.setKi({ on: true, key: 'alter-schluessel', provider });
      t.renderAnswer({ nodeName: 'Probe' }, { results: [{ label: 'Miete Lena Kowalzik', score: 0.9 }, { label: 'Strom', score: 0.8 }], tookMs: 100, bestaetigt: true }, 'Was zahlt Lena Kowalzik?');
      await new Promise((r) => setTimeout(r, 350)); return t.outText();
    }, provider);
    ok(`früherer Schalter und Schlüssel (${provider || 'Vorgabe'}): nichts gesendet, die Antwort bleibt lesbar`, !raus.some((x) => KI.test(x)) && /Miete Lena Kowalzik/.test(text), raus.join(' | ').slice(0, 300) + text);
  }
  ok('Schalter noch einmal an: Zeile bleibt verborgen', (await (async () => { await page.evaluate(() => { window.SbkimRendezvousUI._test.setKi({ on: false }); window.SbkimRendezvousUI._test.toggleKi(); }); return sichtbar(); })()).ki === 0);
  const direkt = await page.evaluate(async () => {
    const m = window.SbkimMatch, k = [{ label: 'Lena Kowalzik', text: 'Lena Kowalzik' }]; const aus = {};
    aus.hybrid = await m.hybridMatch('Kowalzik', k, { apiKey: 'x', provider: 'mistral' }).then((v) => v.available, (e) => e.name);
    aus.judged = await m.queryLocalJudged('Kowalzik', 3, { apiKey: 'x', provider: 'mistral' }).then(() => 'ok', (e) => e.name);
    aus.erklaeren = await Promise.resolve().then(() => m.explainMatchLLM({ overall: 1 }, 'x')).then(() => 'ok', (e) => e.name); return aus;
  });
  ok('auch direkt gerufen sendet keine der drei Funktionen', direkt.hybrid === false && !raus.some((x) => KI.test(x)), JSON.stringify(direkt) + raus.join(' | ').slice(0, 300));
  // Eingebettete Apps (28.12.2026): Angebotsplaner und Bedarfsanalyse laden dieselben Kanon-Module über ihren eigenen Anschluss. Echte Seiten, im Rahmen und im eigenen Fenster.
  const basis = page.url().replace(/__probe\.html.*/, '');
  const rahmen = async (ziel, wo) => {
    await ziel.waitForFunction(() => window.SbkimMatch && window.SbkimRendezvousUI && document.getElementById('sbkim-rdv-panel'), null, { timeout: 30000 });
    raus.length = 0;
    const zeile = await ziel.evaluate(() => {
      window.SbkimRendezvousUI.show(); const p = document.getElementById('sbkim-rdv-panel'), alle = [...p.querySelectorAll('button,select,input,a')], da = alle.filter((e) => e.checkVisibility());
      const ki = (l) => l.filter((e) => /KI-Richter|AI judge|Schlüssel holen/.test(e.textContent) || (e.type === 'password' && /KI/.test(e.placeholder))).length;
      return { vorhanden: ki(alle), sichtbar: ki(da), n: da.length };
    });
    ok(`${wo}: Mycel-Fenster offen, KI-Richter-Zeile nicht zu sehen`, zeile.vorhanden > 0 && zeile.sichtbar === 0 && zeile.n > 5, JSON.stringify(zeile));
    const text = await ziel.evaluate(async () => {
      const t = window.SbkimRendezvousUI._test, m = window.SbkimMatch, k = [{ label: 'Miete Lena Kowalzik', text: 'Miete Lena Kowalzik' }]; let aus = '';
      const vec = new Float32Array(384); vec[0] = 1; window.SbkimEmbedding = { ...window.SbkimEmbedding, isReady: () => true, init: async () => {}, ladeVomGeraet: async () => true, embedQuery: async () => vec };   // gestellt, das Modell lädt hier nicht
      const corpus = [{ label: 'Miete Lena Kowalzik', text: 'Miete Lena Kowalzik', passageVec: vec }]; let finalisten = 0;
      for (const provider of ['', 'anthropic', 'openai', 'mistral', 'gemini', 'openrouter']) {
        t.setKi({ on: true, key: 'alter-schluessel', provider });
        t.renderAnswer({ nodeName: 'Probe' }, { results: [{ label: 'Miete Lena Kowalzik', score: 0.9 }, { label: 'Strom', score: 0.8 }], tookMs: 100, bestaetigt: true }, 'Was zahlt Lena Kowalzik?');
        await new Promise((r) => setTimeout(r, 250)); aus = t.outText();
        const opt = { apiKey: 'x', ...(provider ? { provider } : {}) };
        await m.hybridMatch('Kowalzik', k, opt).catch(() => {}); finalisten += await m.queryLocalJudged('Kowalzik', 3, { ...opt, corpus }).then((r) => r.candidates.length, () => 0);
      }
      await Promise.resolve().then(() => m.explainMatchLLM({ overall: 1 }, 'x')).catch(() => {}); return aus + ' finalisten=' + finalisten;
    });
    ok(`${wo}: mit Schalter, Schlüssel und jedem Anbieter geht nichts an eine KI, die Antwort bleibt lesbar`, !raus.some((x) => KI.test(x)) && /Miete Lena Kowalzik/.test(text) && /finalisten=6/.test(text), raus.filter((x) => KI.test(x)).join(' | ').slice(0, 500) + ' · ' + text.slice(-120));
  };
  for (const [app, name] of [['calculate', 'Angebotsplaner'], ['needs', 'Bedarfsanalyse']]) {
    await page.evaluate((src) => { document.querySelectorAll('iframe').forEach((f) => f.remove()); const f = document.createElement('iframe'); f.src = src; f.style.cssText = 'width:1200px;height:700px'; document.body.append(f); }, `./apps/${app}/index.html`);
    let f; for (let i = 0; i < 100 && !(f = page.frames().find((x) => x.url().includes(`/apps/${app}/`))); i++) await new Promise((r) => setTimeout(r, 50));
    await rahmen(f, name + ' im Rahmen');
    const eigen = await page.context().browser().newPage({ viewport: { width: 1300, height: 800 } });
    await eigen.route((u) => u.hostname !== '127.0.0.1', (r) => { raus.push(r.request().url() + ' ' + (r.request().postData() || '')); return r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }); });
    await eigen.addInitScript(() => { window.SAGE_KI_MASKE_AUS = true; }); await eigen.goto(`${basis}apps/${app}/index.html`); await rahmen(eigen, name + ' im eigenen Fenster'); await eigen.close();
  }
  ok('Platzhalter-Rest erkannt, gewöhnliche Klammern nicht', await page.evaluate(() => ['Honorar für [[PERSON_7]]', 'an [PERSON_1] gezahlt', '[[NAME_12]'].every(window.__p.mitPlatzhalterRest) && ['Miete [1]', '§ 4 Abs. 5 [EStG]', 'Beleg RE_2026', '[Entwurf 7]'].every((x) => !window.__p.mitPlatzhalterRest(x))));
});
