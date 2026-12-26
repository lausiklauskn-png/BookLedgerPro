// tools/native/test-native.mjs — Probe der Android-Hülle ohne Android (Schritt A, Klaus 2026-10-26).
// Prüft: das Web-Paket (nur Laufzeit-Dateien, byte-gleich, eine benannte Abweichung), die Verdrahtung Manifest ⟷ PWA,
// die Namen der Brücke und den Klebstoff native/blp-native.js in einer gestellten WebView (vm, Plugins gestellt).
// Rückgabe 0 = alles grün, 1 = mindestens eine rote Zeile.

import { tresorAnschluss } from './tresor-anschluss-pruefen.mjs';
import { readFileSync, existsSync, readdirSync, statSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import vm from 'node:vm';
import { prepareWeb, indexAnpassen, istLaufzeit, root, ANKER, LAUFZEIT_DATEIEN, LAUFZEIT_ORDNER } from './prepare-web.mjs';
import { pruefen as bedienungPruefen } from './bedienung-nachziehen.mjs';

let gruen = 0, rot = 0;
const ok = (name, bed, info = '') => { if (bed) { gruen++; console.log('  ✓ ' + name); } else { rot++; console.log('  ✗ ' + name + (info ? '  → ' + info : '')); } };
const sha = (b) => createHash('sha256').update(b).digest('hex');
const lies = (p) => readFileSync(join(root, p));

console.log('— Web-Paket (tools/native/prepare-web.mjs)');
ok('istLaufzeit: App-Dateien ja, Tests/Doku/Briefe/Werkzeuge/Geheimnis nein',
  ['index.html', 'sw.js', 'src/main.js', 'assets/tokens.css', 'apps/calculate/index.html', 'vendor/pdfjs/pdf.min.js', 'sbkim/spore.json'].every(istLaufzeit)
  && ['tests/run.mjs', 'docs/PULS.md', 'BRIEF_SITZUNG_ANDROID-TRESORORDNER.md', 'tools/native/prepare-web.mjs', 'sbkim/.node-secret.json',
      'android/app/build.gradle', 'package.json', '.github/workflows/ci.yml', 'CLAUDE.md'].every((p) => !istLaufzeit(p)));
{ // 23.12.2026: jede Datei, auf die ein Knopf der App oder die Vorratsliste zeigt, liegt auch im Paket (der Transparenzbericht hinter „Recht & Doku“ fehlte)
  const ziele = [...lies('src/ui/views/legal.js').toString('utf8').matchAll(/href: '((?!https?:)[^'#]+)'/g)].map((m) => m[1]), liste = lies('sw.js').toString('utf8').match(/const CORE_ASSETS = \[[\s\S]*?\n\];/)[0];
  const vorrat = [...liste.matchAll(/^\s*'\.\/([^'?]+)/gm)].map((m) => m[1]), fehlt = [...ziele, ...vorrat].filter((p) => !istLaufzeit(p));
  ok('Paket enthält alle Dateien hinter Knöpfen in „Recht & Doku“ und in der Vorratsliste', ziele.length > 0 && vorrat.length > 200 && fehlt.length === 0, fehlt.join()); }
{ const s = lies('tools/native/verify-signed-install.py').toString('utf8'), roh = s.match(/adb\('shell', 'input', '(?:tap|swipe)'/g) || [];
  ok('Prüfung der signierten App schreibt jeden Tipp und jedes Wischen mit Ziel und Stelle ins Protokoll', roh.length === 2 && /print\(f'  Tipp auf \{ziel\} bei \{x\},\{y\}'/.test(s) && /print\(f'  Wischen /.test(s), roh.length); }
let wirft = false; try { indexAnpassen('<html></html>', 'x'); } catch { wirft = true; }
ok('indexAnpassen wirft ohne Anker (nicht raten)', wirft);
wirft = false; try { indexAnpassen(ANKER + ANKER, 'x'); } catch { wirft = true; }
ok('indexAnpassen wirft bei doppeltem Anker', wirft);
{ const pin = JSON.parse(lies('native/fenster-herkunft.json')), pfade = Object.keys(pin.dateien);
  ok('FensterRaender, TastaturHilfe und TastenStreifen: byte-gleich mit dem Pin (Workflow PDF Pro)', pfade.length === 6 && pfade.filter((p) => /TastenStreifen(?:Test)?\.java$/.test(p)).length === 2 && pfade.filter((p) => /TastaturHilfe(?:Test)?\.java$/.test(p)).length === 2 && /^[0-9a-f]{40}$/.test(pin.commit) && pfade.every((p) => sha(lies(p)) === pin.dateien[p]));
  const main = lies('android/app/src/main/java/de/familyprojekt/bookledgerpro/MainActivity.java').toString('utf8'), sb = JSON.parse(lies('capacitor.config.json')).plugins.SystemBars;
  ok('nur EIN Weg setzt den Abstand: FensterRaender nach super.onCreate, Capacitors eigener aus', /super\.onCreate\(state\);\s*de\.familyprojekt\.fenster\.FensterRaender\.anInhalt\(this\);/.test(main) && sb && sb.insetsHandling === 'disable');
  ok('Tasten-Streifen: beim Start nach dem Abstand und bei jedem Umschalten nach Capacitor',
    /FensterRaender\.anInhalt\(this\);[^\n]*\n\s*de\.familyprojekt\.fenster\.TastenStreifen\.anwenden\(this\);/.test(main) && /super\.onConfigurationChanged\(neu\);[^\n]*\n\s*de\.familyprojekt\.fenster\.TastenStreifen\.anwenden\(this\);/.test(main));
  ok('Tastatur-Hilfe: sieht jeden Tipp, gibt ihn unverändert weiter und entsteht erst mit der fertigen WebView',
    /dispatchTouchEvent\(android\.view\.MotionEvent e\) \{\s*if \(tastaturHilfe != null\) tastaturHilfe\.beruehrt\(e\);[^\n]*\s*return super\.dispatchTouchEvent\(e\);/.test(main)
    && main.indexOf('new de.familyprojekt.fenster.TastaturHilfe(this, bridge.getWebView())') > main.indexOf('bridge.setWebViewClient(')); }
{ const quelle = readFileSync(join(root, 'index.html'), 'utf8'), aus = indexAnpassen(quelle, 'x'); const vp = (h) => (h.match(/<meta name="viewport" content="([^"]*)"/) || [])[1];
  ok('App: ohne viewport-fit=cover (die Hülle hält die Seite aus den Systemleisten); die Web-App behält es', vp(aus) === 'width=device-width, initial-scale=1' && /viewport-fit=cover/.test(vp(quelle)), vp(aus)); }
const beleg = await prepareWeb();
const www = join(root, 'www');
const html = readFileSync(join(www, 'index.html'), 'utf8');
const nativSha = sha(lies('native/blp-native.js')).slice(0, 16);
ok('index.html: Klebstoff genau einmal, vor der Service-Worker-Anmeldung, mit Fingerabdruck', html.split('native/blp-native.js').length === 2
  && html.indexOf('native/blp-native.js?v=' + nativSha) > 0 && html.indexOf('native/blp-native.js') < html.indexOf(ANKER)
  && html.indexOf('native/blp-native.js') < html.indexOf('src/main.js'));
// Benannte Abweichungen: gemeinsame Bedien-Bausteine (Leitfaden § 1.6) und der Klebstoff, sonst nichts.
ok('index.html: Bedien-Bausteine (pro-bedienung.css/.js) vor dem Klebstoff, mit Fingerabdruck', html.includes('native/pro-bedienung.js?v=' + sha(lies('native/pro-bedienung.js')).slice(0, 16))
  && html.includes('native/pro-bedienung.css?v=' + sha(lies('native/pro-bedienung.css')).slice(0, 16)) && html.indexOf('native/pro-bedienung.js') < html.indexOf('native/blp-native.js'));
ok('index.html: Hintergrundaufgabe (pro-hintergrund.js) direkt nach pro-bedienung.js, vor dem Klebstoff', html.includes('native/pro-hintergrund.js?v=' + sha(lies('native/pro-hintergrund.js')).slice(0, 16))
  && html.indexOf('native/pro-bedienung.js') < html.indexOf('native/pro-hintergrund.js') && html.indexOf('native/pro-hintergrund.js') < html.indexOf('native/blp-native.js'));
ok('index.html: Scanner-Baustein (pro-scanner.css/.js) geladen', html.includes('native/pro-scanner.js?v=') && html.includes('native/pro-scanner.css?v='));
ok('index.html: Überall suchen und Chefcode (pro-ueberall.css/.js, pro-chefcode.js; Pro-Umbau 13) geladen', ['pro-ueberall.css', 'pro-ueberall.js', 'pro-chefcode.js'].every((n) => html.includes('native/' + n + '?v=')));
ok('index.html: sonst byte-gleich mit der Quelle (nur viewport-fit=cover fehlt)', html.replace(/<link rel="stylesheet" href="native\/pro-bedienung\.css\?v=[0-9a-f]{16}">\n {2}<script src="native\/pro-bedienung\.js\?v=[0-9a-f]{16}"><\/script>\n {2}<script src="native\/pro-hintergrund\.js\?v=[0-9a-f]{16}"><\/script>\n {2}<script src="native\/pro-geraet\.js\?v=[0-9a-f]{16}"><\/script>\n {2}<link rel="stylesheet" href="native\/pro-scanner\.css\?v=[0-9a-f]{16}">\n {2}<script src="native\/pro-scanner\.js\?v=[0-9a-f]{16}"><\/script>\n {2}<link rel="stylesheet" href="native\/pro-ueberall\.css\?v=[0-9a-f]{16}">\n {2}<script src="native\/pro-ueberall\.js\?v=[0-9a-f]{16}"><\/script>\n {2}<script src="native\/pro-chefcode\.js\?v=[0-9a-f]{16}"><\/script>\n {2}/, '').replace(/<script src="native\/blp-native\.js\?v=[0-9a-f]{16}"><\/script>\n {2}/, '') === lies('index.html').toString('utf8').replace('initial-scale=1, viewport-fit=cover"', 'initial-scale=1"'));
const alle = (dir) => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? alle(p) : [p.slice(www.length + 1)]; });
const imPaket = alle(www).filter((p) => p !== 'native-bundle.json').sort();
const fremd = imPaket.filter((p) => !(LAUFZEIT_DATEIEN.includes(p) || LAUFZEIT_ORDNER.some((o) => p.startsWith(o)) || ['native/blp-native.js', 'native/pro-bedienung.js', 'native/pro-bedienung.css', 'native/pro-hintergrund.js', 'native/pro-geraet.js', 'native/pro-scanner.js', 'native/pro-scanner.css', 'native/pro-ueberall.js', 'native/pro-ueberall.css', 'native/pro-chefcode.js'].includes(p)));
ok('im Paket liegt nur Laufzeit (keine Tests, Doku, Briefe, Werkzeuge)', fremd.length === 0, fremd.slice(0, 5).join(', '));
ok('kein privater Knoten-Schlüssel, keine versteckte Datei im Paket', !imPaket.some((p) => /(^|\/)\./.test(p)));
const abweichend = imPaket.filter((p) => p !== 'index.html' && !p.startsWith('native/') && sha(readFileSync(join(www, p))) !== sha(lies(p)));
ok('jede übrige Datei byte-gleich mit dem Repo (' + (imPaket.length - 2) + ' Dateien)', abweichend.length === 0, abweichend.slice(0, 5).join(', '));
ok('Beleg native-bundle.json nennt jede Datei mit SHA-256 und genau eine Abweichung', beleg.dateien.length === imPaket.length
  && beleg.dateien.every((d) => sha(readFileSync(join(www, d.pfad))) === d.sha256) && beleg.abweichungen.length === 1);
ok('src/, assets/, apps/, vendor/, sbkim/ sind dabei', ['src/main.js', 'sw.js', 'manifest.webmanifest'].every((p) => imPaket.includes(p))
  && LAUFZEIT_ORDNER.every((o) => imPaket.some((p) => p.startsWith(o))));

console.log('— Verdrahtung Hülle ⟷ PWA');
const cap = JSON.parse(lies('capacitor.config.json'));
const gradle = lies('android/app/build.gradle').toString('utf8');
ok('Paketname de.familyprojekt.bookledgerpro (Klaus: Frage 3), webDir www', cap.appId === 'de.familyprojekt.bookledgerpro' && cap.webDir === 'www'
  && gradle.includes('applicationId "de.familyprojekt.bookledgerpro"') && gradle.includes('namespace = "de.familyprojekt.bookledgerpro"'));
ok('Service-Worker in der Hülle erlaubt, kein Klartext-Netz, kein Fern-Debugging', cap.android.resolveServiceWorkerRequests === true && cap.android.allowMixedContent === false && cap.android.webContentsDebuggingEnabled === false);
const man = JSON.parse(lies('manifest.webmanifest'));
const pwaMime = new Set(man.share_target.params.files[0].accept.filter((a) => a.includes('/')));
const am = lies('android/app/src/main/AndroidManifest.xml').toString('utf8');
const send = am.slice(am.indexOf('android.intent.action.SEND"'), am.indexOf('android.intent.action.VIEW"'));
const sendMime = new Set([...send.matchAll(/android:mimeType="([^"]+)"/g)].map((m) => m[1]));
ok('Teilen-Arten nativ = share_target der PWA (' + [...pwaMime].join(', ') + ')', pwaMime.size === sendMime.size && [...pwaMime].every((m) => sendMime.has(m)), [...sendMime].join(', '));
ok('„Öffnen mit" (VIEW, nur content:) für dieselben Arten', /action\.VIEW"[\s\S]*?scheme="content"[\s\S]*?message\/rfc822/.test(am));
ok('keine Sicherung des App-Speichers durch Android (Buchhaltungsdaten), kein Klartext', am.includes('android:allowBackup="false"') && am.includes('android:usesCleartextTraffic="false"'));
const fp = lies('android/app/src/main/res/xml/file_paths.xml').toString('utf8');
// Kamera (Befund Tablet 2026-10-28): Capacitor legt das Foto unter getExternalFilesDir(Pictures) an — genau dieser eine Pfad dazu.
ok('FileProvider gibt nur den Teilen-Zwischenspeicher, den Update-Ordner und den Kamera-Ordner Pictures/ frei', /<cache-path name="share" path="share\/"/.test(fp) && /<cache-path name="update" path="update\/" \/>/.test(fp)
  && /<external-files-path name="camera_capture" path="Pictures\/" \/>/.test(fp) && !/<external-path|<files-path|<root-path|<external-cache-path/.test(fp)
  && (fp.match(/<(cache|external-files)-path /g) || []).length === 3);
// Updates vom eigenen Server (2026-10-28): Plugin angemeldet, Recht zum Installieren-Fenster, Prüfbibliothek, gleicher Schlüssel wie Windows.
ok('Updates: BlpUpdatesPlugin angemeldet, REQUEST_INSTALL_PACKAGES, eddsa, gleicher öffentlicher Schlüssel wie Windows',
  lies('android/app/src/main/java/de/familyprojekt/bookledgerpro/MainActivity.java').toString('utf8').includes('registerPlugin(BlpUpdatesPlugin.class);')
  && am.includes('android.permission.REQUEST_INSTALL_PACKAGES"') && lies('android/app/build.gradle').toString('utf8').includes('"net.i2p.crypto:eddsa:0.3.0"')
  && (lies('android/app/src/main/java/de/familyprojekt/bookledgerpro/UpdateFeed.java').toString('utf8').match(/SCHLUESSEL = "([^"]+)"/) || [])[1]
     === (lies('windows/engine/src/DesktopUpdates.java').toString('utf8').match(/SCHLUESSEL = "([^"]+)"/) || [])[1]);
// Tafel-Evolution, benannt (01.12.2026): bis 0.1.19 hieß es hier „kein Mikrofon-Recht“ — Androids Sprachfenster braucht keins. Whisper auf
// dem Gerät nimmt in der Seite selbst auf (getUserMedia); dafür braucht die App RECORD_AUDIO. Gefragt wird erst beim ersten Whisper-Mikrofon.
ok('Spracheingabe: BlpSpeechPlugin angemeldet, Androids Sprachfenster sichtbar (queries)', lies('android/app/src/main/java/de/familyprojekt/bookledgerpro/MainActivity.java').toString('utf8').includes('registerPlugin(BlpSpeechPlugin.class);')
  && am.includes('android.speech.action.RECOGNIZE_SPEECH'));
{
  const ma = lies('android/app/src/main/java/de/familyprojekt/bookledgerpro/MainActivity.java').toString('utf8');
  const pl = lies('android/app/src/main/java/de/familyprojekt/bookledgerpro/ModellAblagePlugin.java').toString('utf8');
  const gr = lies('android/app/build.gradle').toString('utf8');
  ok('Whisper: RECORD_AUDIO und MODIFY_AUDIO_SETTINGS im Manifest', am.includes('android.permission.RECORD_AUDIO') && am.includes('android.permission.MODIFY_AUDIO_SETTINGS'));
  ok('Ablage: ModellAblagePlugin angemeldet, androidx.webkit im Bau', ma.includes('registerPlugin(ModellAblagePlugin.class);') && /androidx\.webkit:webkit:/.test(gr));
  ok('Ablage: Plugin „ModellAblage“ mit Erlaubnis „mikrofon“, Schreibkanal MxAblageSchreiben, Lesen unter /_modellablage/',
    pl.includes('@CapacitorPlugin(name = "ModellAblage"') && pl.includes('alias = "mikrofon"') && pl.includes('"MxAblageSchreiben"') && pl.includes('PFAD = "/_modellablage/"'));
  ok('Ablage: kein zweiter WebViewClient im Plugin; die MainActivity fängt /_modellablage/ in IHREM Client ab und isoliert',
    !pl.split('\n').filter((z) => !/^\s*(\/\/|\*|\/\*)/.test(z)).join('\n').includes('setWebViewClient') && /shouldInterceptRequest[\s\S]{0,400}ablage\.abfangen\(request\)[\s\S]{0,300}ablage\.isolieren\(request, w\)/.test(ma));
  ok('Ablage: COEP credentialless auf jeder eigenen HTML-Seite (Rahmen), COOP nur Hauptseite', pl.includes('"Cross-Origin-Embedder-Policy", "credentialless"') && /if \(r\.isForMainFrame\(\)\) k\.put\("Cross-Origin-Opener-Policy"/.test(pl));
  ok('Ablage: kein call.getLong (Capacitor gibt Integer für kleine Zahlen)', !pl.includes('call.getLong('));
}
const java = (n) => lies('android/app/src/main/java/de/familyprojekt/bookledgerpro/' + n + '.java').toString('utf8');
const mainA = java('MainActivity');
ok('MainActivity meldet beide Brücken an', mainA.includes('registerPlugin(BlpIncomingPlugin.class)') && mainA.includes('registerPlugin(BlpFilesPlugin.class)'));
ok('fremde Adressen nie im App-Fenster (Link-Schutz)', /"localhost"\.equals\(uri\.getHost\(\)\)/.test(mainA) && /return true;\s*}\s*}\);/.test(mainA));
const nativJs = lies('native/blp-native.js').toString('utf8');
ok('Namen der Brücken stimmen (BlpIncoming, BlpFiles)', java('BlpIncomingPlugin').includes('name="BlpIncoming"') && java('BlpFilesPlugin').includes('name = "BlpFiles"')
  && nativJs.includes('P.BlpIncoming') && nativJs.includes('P.BlpFiles'));
ok('Eingang nimmt nur content:-Adressen aus dem Intent (nie aus JS)', java('IncomingFiles').includes('"content".equals(uri.getScheme())') && !java('BlpIncomingPlugin').includes('getString("uri")'));

console.log('— Klebstoff native/blp-native.js in einer gestellten WebView');
function welt({ nativ = true, batch = null, chunk = 4, webviewQueue = false, dateien = null, bestaetigen = true, inhalt = null } = {}) {
  const log = [];
  const listener = [];
  const daten = new Map();
  if (batch && batch.files) for (const f of batch.files) daten.set(f.id, Buffer.from(f.inhalt));
  let gelesen = new Map();
  const Eingang = {
    pending: async () => { log.push('pending'); const b = batch; return b ? { id: b.id, files: b.files?.map(({ id, name, mime }) => ({ id, name, mime })), problem: b.problem } : { empty: true }; },
    read: async ({ batch: id, id: fid, offset }) => {
      const roh = daten.get(fid); const stueck = roh.subarray(offset, offset + chunk);
      gelesen.set(fid, offset + stueck.length);
      return { data: stueck.toString('base64'), done: offset + stueck.length >= roh.length };
    },
    acknowledge: async (a) => { log.push('ack:' + a.id + ':' + a.discard); batch = null; },
    history: async () => ({ receipts: [] }), discardArchived: async () => {},
    addListener: (n, f) => { listener.push(f); },
  };
  const Dateien = dateien ? dateien(log) : { save: async (a) => { log.push(['save', a]); return { saved: true }; }, share: async (a) => { log.push(['share', a]); return { shared: true }; } };
  const angehaengt = [];
  const doc = {
    documentElement: { setAttribute: (k, v) => log.push('attr:' + k + '=' + v) },
    body: { appendChild: (d) => angehaengt.push(d) },
    createElement: () => { const d = { setAttribute() {}, style: {}, remove() {} }; Object.defineProperty(d, 'textContent', { set(v) { log.push('hinweis:' + v); } }); return d; },
    _klick: [], addEventListener(t, f, cap) { if (t === 'click') this._klick.push([f, cap]); },
  };
  class FR { readAsDataURL(b) { b.arrayBuffer().then((ab) => { this.result = 'data:' + (b.type || '') + ';base64,' + Buffer.from(ab).toString('base64'); this.onload(); }); } }
  const ctx = {
    console, Promise, Uint8Array, Date, Error, JSON, Object, String, Array, Math,
    File, Blob, FileReader: FR, DOMException,
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    setTimeout: () => 0,
    navigator: {}, document: doc,
    fetch: async (href) => ({ blob: async () => new Blob(inhalt === null ? [Buffer.from('Sicherung ' + href)] : [inhalt], { type: 'application/json' }) }),
    confirm: (frage) => { log.push('frage:' + frage); return bestaetigen; },
    Capacitor: nativ ? { isNativePlatform: () => true, Plugins: { BlpIncoming: Eingang, BlpFiles: Dateien } } : undefined,
  };
  ctx.window = ctx;
  // Wie neuere Android-WebViews: ein eigenes launchQueue, das nie etwas liefert (nur lesbar, wie in Chromium).
  if (webviewQueue) Object.defineProperty(ctx, 'launchQueue', { get: () => ({ setConsumer() { /* liefert nie */ } }), configurable: true, enumerable: true });
  vm.createContext(ctx);
  vm.runInContext(nativJs, ctx);
  return { ctx, log, listener, doc, angehaengt, gelesen };
}
const warte = () => new Promise((r) => setTimeout(r, 20));

const aus = welt({ nativ: false });
ok('im Browser (ohne Capacitor) tut der Klebstoff nichts', !('launchQueue' in aus.ctx) && !aus.ctx.navigator.share && aus.doc._klick.length === 0 && !aus.ctx.BLPNative);

const inhaltA = 'Rechnung %PDF-1.7 ' + 'x'.repeat(10), inhaltB = 'From: a@b\r\n\r\nHallo';
const w = welt({ batch: { id: 'B1', files: [{ id: 'f1', name: 'Rechnung.pdf', mime: 'application/pdf', inhalt: inhaltA }, { id: 'f2', name: 'Mail.eml', mime: 'message/rfc822', inhalt: inhaltB }] } });
ok('in der App: launchQueue steht bereit, bevor src/ui/shell.js es fragt', 'launchQueue' in w.ctx && typeof w.ctx.launchQueue.setConsumer === 'function');
let erhalten = null;
w.ctx.launchQueue.setConsumer(async (p) => { erhalten = await Promise.all(p.files.map((h) => h.getFile())); });
await warte(); await warte();
ok('Teilen: beide Dateien kommen als File an (Name, Art, Inhalt Byte für Byte, in Stücken gelesen)', erhalten && erhalten.length === 2
  && erhalten[0].name === 'Rechnung.pdf' && erhalten[0].type === 'application/pdf' && erhalten[1].name === 'Mail.eml'
  && Buffer.from(await erhalten[0].arrayBuffer()).toString() === inhaltA && Buffer.from(await erhalten[1].arrayBuffer()).toString() === inhaltB);
const ackIdx = w.log.findIndex((x) => x === 'ack:B1:false');
ok('erst übergeben, dann quittiert — archiviert, nicht gelöscht (Rückweg)', ackIdx > 0 && !w.log.includes('ack:B1:true'));

// Befund am Tablet (2026-10-28): die WebView hatte ein eigenes, totes launchQueue — der Klebstoff schaltete sich ab.
const wv = welt({ webviewQueue: true, batch: { id: 'B3', files: [{ id: 'f3', name: 'Mail.eml', mime: 'message/rfc822', inhalt: inhaltB }] } });
let wvErhalten = null;
wv.ctx.launchQueue.setConsumer(async (q) => { wvErhalten = await Promise.all(q.files.map((h) => h.getFile())); });
await warte(); await warte();
ok('WebView mit eigenem launchQueue: der App-Eingang gilt trotzdem, die geteilte Mail kommt an und wird quittiert',
  wvErhalten && wvErhalten.length === 1 && wvErhalten[0].name === 'Mail.eml' && wv.log.includes('ack:B3:false'));

const p = welt({ batch: { id: 'B2', problem: true } });
let gerufen = false;
p.ctx.launchQueue.setConsumer(() => { gerufen = true; });
await warte(); await warte();
ok('kaputte Übergabe: nichts eingelesen, Hinweis gezeigt, Eintrag verworfen', !gerufen && p.log.includes('ack:B2:true') && p.angehaengt.length === 1);

const s = welt();
const datei = new File([Buffer.from('%PDF angebot')], 'Angebot.workfloh.json', { type: 'application/json' });
ok('Teilen hinaus: canShare nur für genau eine Datei', s.ctx.navigator.canShare({ files: [datei] }) && !s.ctx.navigator.canShare({ files: [datei, datei] }) && !s.ctx.navigator.canShare({ text: 'x' }));
await s.ctx.navigator.share({ files: [datei], title: 'Angebot' });
const geteilt = s.log.find((x) => Array.isArray(x) && x[0] === 'share');
ok('… navigator.share gibt Name, Art, Titel und den Inhalt an Androids Teilen', geteilt && geteilt[1].name === 'Angebot.workfloh.json' && geteilt[1].mime === 'application/json'
  && geteilt[1].title === 'Angebot' && Buffer.from(geteilt[1].data, 'base64').toString() === '%PDF angebot');

let verhindert = false, gestoppt = false;
const a = { href: 'blob:https://localhost/123', getAttribute: (k) => (k === 'download' ? 'BLP-Sicherung-2026-10-26.json' : null) };
const ereignis = { target: { closest: (sel) => (sel === 'a[download]' ? a : null) }, preventDefault() { verhindert = true; }, stopImmediatePropagation() { gestoppt = true; } };
ok('Speichern: ein Zuhörer in der Erfassungsphase (fängt auch a.click() aus downloadBlob)', s.doc._klick.length === 1 && s.doc._klick[0][1] === true);
s.doc._klick[0][0](ereignis);
await warte(); await warte();
const gespeichert = s.log.find((x) => Array.isArray(x) && x[0] === 'save');
ok('… Tipp auf <a download> geht an Androids Speichern-Dialog (Name, Art, Inhalt), der Browser-Weg ist gesperrt', verhindert && gestoppt && gespeichert
  && gespeichert[1].name === 'BLP-Sicherung-2026-10-26.json' && gespeichert[1].mime === 'application/json'
  && Buffer.from(gespeichert[1].data, 'base64').toString() === 'Sicherung blob:https://localhost/123');
const ohne = { target: { closest: () => null }, preventDefault() { throw new Error('nein'); }, stopImmediatePropagation() {} };
let ruhig = true; try { s.doc._klick[0][0](ohne); } catch { ruhig = false; }
ok('… gewöhnliche Tipps bleiben unberührt', ruhig);

// Befund SD-Karte 2026-11-03: Sicherungen mit 0 Byte, offen neben dem Tresor (gemeinsamer Plan, Punkte 4/5).
const tippe = async (w, name) => {
  const a2 = { href: 'blob:https://localhost/9', getAttribute: (k) => (k === 'download' ? name : null) };
  w.doc._klick[0][0]({ target: { closest: (sel) => (sel === 'a[download]' ? a2 : null) }, preventDefault() {}, stopImmediatePropagation() {} });
  await warte(); await warte(); await warte();
};
const hinweise = (w) => w.log.filter((x) => typeof x === 'string' && x.startsWith('hinweis:')).map((x) => x.slice(8));
const leer = welt({ inhalt: '' });
await tippe(leer, 'leer.json');
ok('Speichern: leerer Inhalt geht gar nicht erst an den Dialog (keine 0-Byte-Datei), Satz „Die Datei ist leer“',
  !leer.log.some((x) => Array.isArray(x) && x[0] === 'save') && hinweise(leer).some((h) => /leer – nichts gespeichert/.test(h)));
const kaputt = welt({ dateien: (log) => ({ save: async (a) => { log.push(['save', a]); throw Object.assign(new Error('SAVE_FAILED'), { code: 'SAVE_FAILED' }); } }) });
await tippe(kaputt, 'bookledgerpro-backup.blpr.json');
ok('Speichern scheitert (SAVE_FAILED): klarer Satz „wieder gelöscht“, kein „Gespeichert“', hinweise(kaputt).some((h) => /wieder gelöscht/.test(h)) && !hinweise(kaputt).some((h) => /^Gespeichert/.test(h)));
const liegen = welt({ dateien: (log) => ({ save: async (a) => { log.push(['save', a]); throw new Error('SAVE_FAILED_EMPTY_LEFT'); } }) });
await tippe(liegen, 'x.blpr.json');
ok('… ließ sich die leere Datei nicht löschen: Name und „von Hand löschen“', hinweise(liegen).some((h) => /„x\.blpr\.json“ \(0 Byte\).*von Hand löschen/.test(h)));
const imTresor = (bestaetigen) => welt({ bestaetigen, dateien: (log) => ({
  save: async (a) => { log.push(['save', a]); return { saved: true, imTresor: true }; },
  saveZuruecknehmen: async () => { log.push('zuruecknehmen'); return { entfernt: true }; } }) });
const nein = imTresor(false);
await tippe(nein, 'bookledgerpro-backup.blpr.json');
ok('Speichern in den Tresorordner: Rückfrage nennt Datei und den verschlüsselten Ort „BookLedgerPro/Sicherung“',
  nein.log.some((x) => typeof x === 'string' && /^frage:„bookledgerpro-backup\.blpr\.json“ liegt jetzt im Tresorordner/.test(x) && /BookLedgerPro\/Sicherung/.test(x)));
ok('… „Abbrechen“ nimmt genau diese Datei wieder heraus und sagt es', nein.log.includes('zuruecknehmen') && hinweise(nein).some((h) => /Wieder entfernt/.test(h)));
const ja = imTresor(true);
await tippe(ja, 'b.json');
ok('… „OK“ lässt sie liegen (nichts zurückgenommen), Meldung „im Tresorordner“', !ja.log.includes('zuruecknehmen') && hinweise(ja).some((h) => /im Tresorordner/.test(h)));
const ausserhalb = welt({ dateien: (log) => ({ save: async (a) => { log.push(['save', a]); return { saved: true, imTresor: false }; }, saveZuruecknehmen: async () => { log.push('zuruecknehmen'); return {}; } }) });
await tippe(ausserhalb, 'c.json');
ok('… außerhalb des Tresors keine Rückfrage', !ausserhalb.log.some((x) => typeof x === 'string' && x.startsWith('frage:')) && !ausserhalb.log.includes('zuruecknehmen'));
const filesJava = lies('android/app/src/main/java/de/familyprojekt/bookledgerpro/BlpFilesPlugin.java').toString('utf8');
const savedRumpf = filesJava.slice(filesJava.indexOf('private void saved('), filesJava.indexOf('saveZuruecknehmen'));
ok('BlpFilesPlugin (nur gelesen, Android nicht gebaut): Inhalt vor dem Dialog in den Zwischenspeicher, nicht nur im RAM',
  /out\.write\(bytes\); out\.getFD\(\)\.sync\(\);[\s\S]*startActivityForResult\(call, intent, "saved"\)/.test(filesJava.slice(filesJava.indexOf('public void save('), filesJava.indexOf('private void loeschen'))) && !/private byte\[\] pending/.test(filesJava));
ok('… nach gescheitertem Schreiben und bei verlorenem Inhalt wird die angelegte Datei gelöscht (DocumentsContract.deleteDocument)',
  /DocumentsContract\.deleteDocument/.test(filesJava) && (savedRumpf.match(/loeschen\(uri\)/g) || []).length >= 2 && /catch \(Exception error\) \{\s*datei\.delete\(\);\s*loeschen\(uri\);/.test(savedRumpf));
ok('… leerer Inhalt wird abgewiesen, Tresor-Erkennung über NativeUtil.imTresor und den gemerkten Baum', /bytes\.length == 0\) \{ call\.reject\("FILE_EMPTY"\)/.test(filesJava)
  && /NativeUtil\.imTresor\(baumId, DocumentsContract\.getDocumentId\(uri\)\)/.test(filesJava) && /BlpTresorPlugin\.PREFS/.test(filesJava));

console.log('— Tresorordner (Schritt C): gemeinsames Paket und Brücke');
const { pruefen: tresorPruefen } = await import('./tresor-nachziehen.mjs');
const tresorFehler = tresorPruefen();
// Gemeinsame Bedien-Bausteine aller Pro-Apps (Leitfaden, Klaus 2026-10-28): Quelle Private Brain Pro, hier nur Kopie.
const bedienFehler = bedienungPruefen();
ok('Bedien-Bausteine (native/pro-bedienung.js/.css) byte-gleich mit Private Brain Pro (Herkunft gepinnt)', bedienFehler.length === 0, bedienFehler.join('; '));
ok('Paket de.familyprojekt.tresor byte-gleich mit Workflow PDF Pro (Herkunft gepinnt, VaultCrypto-Rumpf)', tresorFehler.length === 0, tresorFehler.join('; '));
const plugin = lies('android/app/src/main/java/de/familyprojekt/bookledgerpro/BlpTresorPlugin.java').toString('utf8');
const mainAct = lies('android/app/src/main/java/de/familyprojekt/bookledgerpro/MainActivity.java').toString('utf8');
// Tablet-Probe 2026-10-28: „Sperren“ öffnete sofort wieder mit dem gemerkten Schlüssel.
ok('Plugin: von Hand gesperrt bleibt gesperrt (gemerkter Schlüssel öffnet erst nach Entsperren oder Neustart)',
  /&& !vonHandGesperrt\) entsperrenGemerkt\(\)/.test(plugin) && /schliessen\(\);\s*vonHandGesperrt = true;/.test(plugin)
  && /uebernehmen\(TresorOrdner t, boolean merken\)[^{]*\{\s*schliessen\(\);\s*vonHandGesperrt = false;/.test(plugin));
ok('MainActivity meldet BlpTresorPlugin an', mainAct.includes('registerPlugin(BlpTresorPlugin.class);'));
// Pro-Umbau 4: gemeinsame Hintergrundaufgabe (Leitfaden § 3)
ok('Hintergrundaufgabe: Plugin angemeldet, Dienst „dataSync“ nicht exportiert, Rechte da', mainAct.includes('registerPlugin(de.familyprojekt.hintergrund.ProHintergrundPlugin.class);')
  && /<service android:name="de\.familyprojekt\.hintergrund\.ProHintergrundDienst" android:exported="false" android:foregroundServiceType="dataSync" \/>/.test(am)
  && ['FOREGROUND_SERVICE', 'FOREGROUND_SERVICE_DATA_SYNC', 'POST_NOTIFICATIONS'].every((r) => am.includes('android.permission.' + r + '"')));
ok('Passwort nur im nativen Dialog: das Plugin liest kein Passwort aus der WebView', !/getString\("pass/i.test(plugin) && !/getString\("kennwort/i.test(plugin) && /InputType\.TYPE_TEXT_VARIATION_PASSWORD/.test(plugin));
ok('Plugin löscht nichts im Ordner (kein deleteDocument/loeschen), schreibt nur über TresorOrdner', !/deleteDocument|\.loeschen\(/.test(plugin) && /offen\.ablegen\(/.test(plugin));
ok('App schreibt als bookledgerpro; Merken im Android-Schlüsselspeicher (AES-GCM, an Kennung gebunden)', /APP = Fach\.BOOKLEDGER_APP/.test(plugin) && /AndroidKeyStore/.test(plugin) && /geraetAad\(t\.id\(\)\)/.test(plugin));
const nat = lies('native/blp-native.js').toString('utf8');
ok('Klebstoff: kein Passwort geht durch JavaScript (anlegen/entsperren/ändern ohne Passwort-Feld)', !/passwort\s*:/i.test(nat) && /T\.anlegen\(\{ merken: !!merken \}\)/.test(nat) && /T\.entsperren\(\{ merken: !!merken \}\)/.test(nat));
const w4 = welt();
ok('ohne Tresor-Plugin: BLPNative.tresor ist null (Web-App zeigt die Ansicht nicht)', w4.ctx.BLPNative && w4.ctx.BLPNative.tresor === null);

// Befund Tablet 2026-10-29: Teilen aus einer anderen App startete BookLedgerPro ein zweites Mal im Fenster der sendenden App.
{
  const m = java('MainActivity'), p = java('BlpIncomingPlugin');
  ok('Teilen: zweite Kopie reicht an das offene Fenster weiter (uebernehmen) und schließt sich erst nach dem Speichern',
    m.includes('andere.uebernehmen(anfrage') && m.includes('setIntent(new Intent(Intent.ACTION_MAIN)') && m.includes('bridge.getWebView().stopLoading()')
    && p.includes('void annehmen(Intent intent,Runnable fertig)') && /notifyListeners\("available",new JSObject\(\)\);if\(fertig!=null\)fertig\.run\(\);/.test(p));
  ok('Teilen bei laufender App: zurück zur sendenden App (moveTaskToBack), Kaltstart bleibt offen',
    m.includes('moveTaskToBack(true)') && m.includes('protected void onNewIntent(Intent intent)') && p.includes('a.zurueckNehmen()?a::zurueckZumSender:null'));
}
// Befund Tablet 2026-10-29 (Absturz-Dialog): Ausfall der Anzeige lädt neu statt abzustürzen; Rücksprung nur bei echter neuer Anfrage.
{
  const m = java('MainActivity');
  ok('Anzeige ausgefallen → onRenderProcessGone true + recreate (kein Absturz der App)', /onRenderProcessGone[\s\S]{0,600}recreate[\s\S]{0,80}return true;/.test(m));
  ok('Rücksprung nur bei echter neuer Anfrage (nicht beim Start durch BridgeActivity.load)', m.includes('intent != getIntent()'));
}
// Befund Tablet 2026-10-29 spät: die APK hatte größere Schrift als die PWA (WebView übernimmt Androids Systemschrift).
ok('Schrift wie die PWA: WebView textZoom fest 100 (größer nur über „A··A“)', /setTextZoom\(100\)/.test(java('MainActivity')));
{ // Emulator-Probe: gilt der Abruf des Fensterinhalts? Gestelltes adb: Fehlercode mit vollständiger Datei, abgebrochene Datei, alte Datei ohne neuen Abruf.
  const d = mkdtempSync(join(tmpdir(), 'blp-adb-')), xml = "<?xml version='1.0'?><hierarchy rotation=\"0\"><node/></hierarchy>";
  writeFileSync(join(d, 'adb'), `#!/bin/sh
F="${d}/fenster.xml"
case "$*" in
  *"rm -f"*) rm -f "$F";;
  *uiautomator*) [ "$FALL" = nichts ] && exit 137; if [ "$FALL" = halb ]; then printf '%s' "<?xml version='1.0'?><hierarchy><node" > "$F"; else printf '%s' '${xml.replace(/'/g, "'\\''")}' > "$F"; fi; echo "UI hierchary dumped"; [ "$FALL" = gut ] && exit 0; exit 137;;
  *cat*) cat "$F";;
esac
`, { mode: 0o755 });
  const lauf = (FALL) => { writeFileSync(join(d, 'fenster.xml'), xml); const aus = execFileSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(join(root, 'tools/native'))}); m = __import__('umstellungen-pruefen'); print('ERGEBNIS', len(m.fenster_lesen('x.xml')))`], { env: { ...process.env, PATH: d + ':' + process.env.PATH, FALL, PYTHONDONTWRITEBYTECODE: '1' }, encoding: 'utf8' }); return Number(/ERGEBNIS (\d+)/.exec(aus)[1]); };
  const e = { gut: lauf('gut'), code: lauf('code'), halb: lauf('halb'), nichts: lauf('nichts') };
  ok('Emulator-Probe liest den Fensterinhalt trotz Fehlercode, nimmt aber keine halbe und keine alte Datei', e.gut === xml.length && e.code === xml.length && e.halb === 0 && e.nichts === 0, JSON.stringify(e));
  // Fremdes Fenster in jedem Abruf: nur wenn Android die App als vorderes Fenster nennt, wird sie neu geholt; sonst bleibt die Messung leer (rot).
  const APP = 'de.familyprojekt.bookledgerpro.debug', knoten = (p) => `<?xml version='1.0'?><hierarchy rotation="0"><node text="x" package="${p}" class="android.widget.Button" clickable="true" bounds="[0,63][500,200]" /></hierarchy>`;
  writeFileSync(join(d, 'app.xml'), knoten(APP)); writeFileSync(join(d, 'fremd.xml'), knoten('com.android.systemui'));
  writeFileSync(join(d, 'adb'), `#!/bin/sh
case "$*" in
  *"am start"*) echo x >> "${d}/geholt";;
  *"dumpsys window"*) echo "  mCurrentFocus=Window{1 u0 $VORN/x.MainActivity}";;
  *"rm -f"*) :;;
  *uiautomator*) echo ok;;
  *cat*) if [ -e "${d}/geholt" ] || [ "$FALL" = gut ]; then cat "${d}/app.xml"; else cat "${d}/fremd.xml"; fi;;
esac
`, { mode: 0o755 });
  const teile = (FALL, VORN) => { rmSync(join(d, 'geholt'), { force: true }); const aus = execFileSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(join(root, 'tools/native'))}); m = __import__('umstellungen-pruefen'); k, t, n = m.app_teile(6, 0); print('ERGEBNIS', len(t), n)`], { env: { ...process.env, PATH: d + ':' + process.env.PATH, FALL, VORN, PYTHONDONTWRITEBYTECODE: '1' }, encoding: 'utf8' }); return { e: /ERGEBNIS (.*)/.exec(aus)[1], sagt: /gesehen \['com\.android\.systemui'\], vorn Window/.test(aus) }; };
  const g = teile('gut', APP), f = teile('fremd', APP), a = teile('fremd', 'com.android.launcher3');
  ok('Emulator-Probe: fremdes Fenster wird benannt; die App kommt nur neu nach vorn, wenn Android sie als vorn meldet, sonst bleibt es rot', g.e === '1 1' && !g.sagt && f.e === '1 4' && f.sagt && a.e === '0 6' && a.sagt, JSON.stringify({ g, f, a }));
  const pruef = readFileSync(join(root, 'tools/native/verify-signed-install.py'), 'utf8'), um = readFileSync(join(root, 'tools/native/umstellungen-pruefen.py'), 'utf8');
  ok('beide Emulator-Proben lesen über fenster.py, keine ruft uiautomator selbst', [pruef, um].every((x) => x.includes('from fenster import fenster_lesen') && !/['"]uiautomator['"]/.test(x)) && /for versuch in range\(3\):\s+t = fenster_lesen/.test(pruef));
  rmSync(d, { recursive: true, force: true });
}
// Windows-Engine: Maven Central drosselt Bau-Rechner (HTTP 429); jede feste Abhängigkeit kommt zuerst über den Spiegel, mit festem Fingerabdruck
{ const bau = lies('windows/engine/build.mjs').toString('utf8'), von = (/dep\.url\.replace\('([^']+)','(https:\/\/maven-central\.storage-download\.googleapis\.com\/maven2\/)'\)/.exec(bau) || [])[1], deps = JSON.parse(lies('windows/engine/dependencies.json')).dependencies;
  ok('Windows-Engine: jede Abhängigkeit hat einen Weg über den Spiegel und wird am Fingerabdruck geprüft', !!von && deps.length > 0 && deps.every((d) => d.url.startsWith(von) && /^[0-9a-f]{64}$/.test(d.sha256)) && /if\(sha\(bytes\)!==dep\.sha256\)throw/.test(bau)); }
// Halbes Inhaltsverzeichnis im Tresorordner (26.12.2026): eigene Datei, damit die Gegenprobe sie allein laufen lassen kann
for (const [name, gut, info] of tresorAnschluss(root)) ok(name, gut, info);
console.log(`\n${gruen} grün · ${rot} ROT`);
process.exit(rot ? 1 : 0);
