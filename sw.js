/* sw.js — App-Service-Worker (Offline-Shell-Cache).
 *
 * Browser-Lehre 4 ("SW-Cache + Updates brauchen File-Rename / Version-Bump"):
 * Der Cache-Name trägt eine VERSION. Bei jedem Deploy, der Shell-Logik ändert,
 * MUSS CACHE_VERSION erhöht werden (oder die betroffene Datei umbenannt, z.B.
 * journal.js -> journal-v2.js). Sonst liefert der SW veraltete Buchungslogik —
 * bei einer Buchhaltung inakzeptabel.
 *
 * Strategie:
 *  - install: Kern-Shell precachen, sofort aktiv werden (skipWaiting).
 *  - activate: alte Cache-Versionen löschen, Clients übernehmen.
 *  - fetch: Navigation -> network-first (fällt offline auf index.html zurück);
 *           statische Assets -> stale-while-revalidate (frisch beim nächsten Load).
 */

const CACHE_VERSION = 'v339';

/* ⚠ NUR EIGENE VORRAETE AUFRAEUMEN — `caches` gehoert dem URSPRUNG, nicht dem
 * Pfad. Auf lausiklauskn-png.github.io liegen rund zwanzig Apps; ein Filter,
 * der nur "ist nicht meiner" fragt, laesst ALLE fremden durch und loescht sie.
 * Gemessen am 2026-09-08 an zwei echten Apps
 * (Sage-Protokol/tests/vorrat_wirkung.mjs). Praefix ABGELESEN aus der
 * Vorrat-Konstante, nicht geraten. Muster aus Tomys-Hub/bookledger/sw.js.
 * Es muss BEIDES tun: fremde stehen lassen UND eigene alte weiter wegraeumen. */
const VORRAT_PRAEFIX = "blpr-";
const CACHE_NAME = `blpr-shell-${CACHE_VERSION}`;
/* Teilen aus anderen Apps (Klaus 2026-10-26, Schritt 2 V1 — Muster aus Workflow PDF): Android schickt geteilte
 * Dateien als POST an ./teilen-empfang (share_target im Manifest). Der Worker legt sie in einen eigenen Vorrat
 * und leitet auf ./?geteilt=1 weiter; die App holt sie dort ab (src/domain/teilenEmpfang.js) und leert ihn.
 * Der Vorrat ueberlebt ein neues CACHE_VERSION (BLEIBT). Name = GETEILT_VORRAT in src/domain/workflowPdf.js. */
const GETEILT_VORRAT = 'blpr-geteilt';
/* Eingebettete Apps (Workflow Calculate/Needs, Klaus 2026-10-26): eigener Vorrat, nicht in der Schale (8 MB), beim Oeffnen
 * oder ueber „Offline bereitlegen" gefuellt; ueberlebt ein neues CACHE_VERSION. Name = APPS_VORRAT in src/domain/eingebettet.js. Zahl erhoehen, wenn
 * mehrere Module der Apps zusammen neu sind (0.1.39: 2) – sonst liefe einmal alt neben neu. */
const APPS_VORRAT = 'blpr-apps-2';
/* Hilfe-Seite „Discovery“ (Klaus 2026-11-15; assets/discovery/, byte-gleich aus dem Datei-Organizer, Pin HERKUNFT.json dort):
 * rund 49 MB mit Filmen, Bildern und 15 Tonspuren — nicht in der Schale. Eigener Vorrat, gefuellt beim Abruf (und still beim ersten Oeffnen,
 * src/ui/discoveryKarte.js). Der Name traegt den Quell-Commit des Pins (tests/run.mjs haelt beides zusammen): gleicher Pin =
 * gleiche Bytes, also Vorrat zuerst ohne Nachladen; ein neuer Pin gibt einen neuen Vorrat, der alte wird beim Aktivieren
 * weggeraeumt. Ueberlebt ein neues CACHE_VERSION. */
const DISCOVERY_VORRAT = 'blpr-discovery-b3517cc';
/* Gemeinsamer Lesekern (09.12.2026; assets/lesekern/, byte-gleich aus Workflow PDF Pro, Pin assets/lesekern-herkunft.json): Modelle und
 * onnxruntime (~27 MB) im eigenen Vorrat, Vorrat zuerst, gefuellt beim ersten Gebrauch. Name = Kennung des Inhalts (`inhalt` im
 * Pin, aus den Pruefsummen; tests/run.mjs haelt beides zusammen), nicht der Commit: gleiche Dateien werden nie neu geladen. Ueberlebt ein neues CACHE_VERSION.
 * LESEKERN_VORHER: aeltere Namen mit GENAU diesem Inhalt; beim Aktivieren ziehen sie um. Bei neuem Inhalt leeren. */
const LESEKERN_VORRAT = 'blpr-lesekern-81a95e8b9e83';
const LESEKERN_VORHER = ['blpr-lesekern-66e0cf5', 'blpr-lesekern-7b3ac5b'];
const BLEIBT = [GETEILT_VORRAT, APPS_VORRAT, DISCOVERY_VORRAT, LESEKERN_VORRAT];

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/tokens.css',
  './assets/app.css',
  './assets/sbkim-blp.css',
  './assets/icon.svg',
  // Strichsymbole (Klaus 2026-10-26): PBP-Satz byte-1:1 + BLP-Fachsymbole, geladen von src/ui/icons.js.
  './assets/pb-icons.svg',
  './assets/blp-icons.svg',
  './src/ui/icons.js',
  './src/ui/strich.js',
  './src/ui/proAppGeben.js',
  './src/ui/woLiegtWas.js',
  // Vorschau-Hilfe „Pro-App-Verbund“ (Klaus 2026-11-09): Karte byte-gleich gepinnt (assets/pro-verbund.herkunft.json).
  './src/ui/verbundKarte.js',
  './assets/pro-verbund.html',
  // Hilfe-Seite „Discovery“ (Klaus 2026-11-15): nur Einstieg und Pin in der Schale; Seite, Film, Ton im DISCOVERY_VORRAT.
  './src/ui/discoveryKarte.js',
  './src/ui/rechtliches.js',
  './assets/discovery/HERKUNFT.json',
  './src/ui/belegVorschau.js',
  './src/ui/schlank.js',
  './src/ui/kopfTitel.js',
  './src/ui/updateFahne.js',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/maskable-512.png',
  './assets/icons/apple-touch-icon.png',
  './assets/icons/favicon-32.png',
  './assets/installieren.js?v=1',
  './assets/img/hero-lock.png',
  './assets/img/cover.webp',
  './assets/img/cover-640.webp',
  './assets/img/empty-journal.png',
  './assets/img/empty-documents.png',
  './assets/img/empty-customers.png',
  './assets/img/empty-orders.png',
  './assets/img/empty-employees.png',
  './assets/img/empty-reports.png',
  './assets/img/empty-network.png',
  './assets/img/onboard-key.png',
  './assets/img/onboard-shamir.png',
  './assets/img/onboard-backup.png',
  './src/main.js',
  './src/state.js',
  './src/domain/datenschutzStandard.js',
  './src/ai/namensvorschlag.js',
  './src/ui/namensvorschlag.js',
  './src/ui/mikro.js',
  './sbkim/25_pseudonym.js',
  './src/core/crypto.js',
  './src/core/shamir.js',
  './src/core/db.js',
  './src/core/proVerbund.js',
  './src/core/mandantenStore.js',
  './src/core/sandboxStore.js',
  './src/core/durability.js',
  './src/core/files.js',
  './src/core/scanPdf.js',
  './src/core/qr.js',
  './src/core/vault.js',
  './src/core/safebox.js',
  './src/core/backup.js',
  './src/core/backupOrdner.js',
  './src/core/tresorBelege.js',
  './src/domain/backupStrategie.js',
  './src/domain/arbeitsplatz.js',
  './src/domain/tresorordner.js',
  './src/domain/sicherungAnzeige.js',
  './src/ui/datensicherung.js',
  './src/ui/dom.js',
  './src/ui/i18n.js',
  './src/ui/geraetename.js',
  './src/ui/theme.js',
  './src/ui/mycel.js',
  './src/ui/mycelCanvas.js',
  './src/ui/empty.js',
  './src/ui/testmarke.js',
  './src/ui/lock.js',
  './src/ui/intro.js',
  './src/ui/shell.js',
  './src/domain/summary.js',
  './src/domain/geschaeftsjahr.js',
  './src/ui/views/dashboard.js',
  './src/ui/views/accounts.js',
  './src/ui/views/anlagen.js',
  './src/ui/views/kassenbuch.js',
  './src/ui/views/tagesabschluss.js',
  './src/ui/tresorFund.js',
  './src/ui/views/journal.js',
  './src/ui/views/reports.js',
  './src/ui/views/berichte.js',
  './src/domain/money.js',
  './src/domain/mandanten.js',
  './src/domain/accounts.js',
  './src/domain/bilanzierung.js',
  './src/domain/nutzungsmodus.js',
  './src/domain/workflowPdf.js',
  './src/domain/belegsuche.js',
  './src/domain/belegListe.js',
  './src/domain/teilenEmpfang.js',
  './src/domain/proUebergabe.js',
  './src/domain/rechnungsstelle.js',
  './src/domain/kalkulation.js',
  './src/domain/produktschemata.js',
  './src/domain/angebote.js',
  './src/domain/angebotUebernahme.js',
  './src/domain/nachkalkulation.js',
  './src/domain/kalibrierung.js',
  './src/domain/baukasten.js',
  './src/domain/angebote-store.js',
  './src/domain/vorgang.js',
  './src/domain/mailEml.js',
  './src/domain/belegPositionen.js',
  './src/domain/betragLeser.js',
  './src/domain/betragPruefung.js',
  './src/ui/betragDurchsicht.js',
  './src/domain/workflowPdfRundlauf.js',
  './src/domain/nachkalkulation-store.js',
  './src/domain/bilanz.js',
  './src/domain/audit.js',
  './src/domain/journal.js',
  './src/domain/shopbuchung.js',
  './src/domain/pruefung.js',
  './src/domain/rechtsregeln.js',
  './src/domain/taxes.js',
  './src/domain/store.js',
  './src/domain/documents.js',
  './src/domain/kiReinigung.js',
  './src/domain/importPlatz.js',
  './src/domain/belegPruefung.js',
  './src/domain/aufbewahrung.js',
  './src/domain/aufklaerung.js',
  './src/ai/extract.js',
  './src/vendor/sortierkern/erkennen.js',
  './src/vendor/sortierkern/kategorien.js',
  './src/vendor/alltagswoerter/alltagswoerter.js',
  './src/ai/categorize.js',
  './src/ai/kontoModell.js',
  './src/ai/kontoModellDaten.js',
  './src/ai/suggest.js',
  './src/ai/aiConfig.js',
  './src/ai/anbieter.js',
  './src/ai/vision.js',
  './src/ai/kiVorbereitung.js',
  './src/ai/mistral.js',
  './src/ai/maske.js',
  './src/ai/kiTor.js',
  './src/ai/fremdsprache.js',
  './src/ai/appMaske.js',
  './src/ai/waren.js',
  './src/netz/maske.js',
  './src/netz/namensmuster.js',
  './src/netz/waren.js',
  './src/netz/pseudonym.js',
  './src/netz/ner.js',
  './src/vendor/maskenkern/pro-copilot-vorbereiten.mjs',
  './src/vendor/maskenkern/ki-kern/maske.mjs',
  './src/vendor/maskenkern/ki-kern/ki-auftrag.mjs',
  './src/vendor/maskenkern/ki-kern/namensmuster.mjs',
  './src/vendor/maskenliste/maske.mjs',
  './src/vendor/maskenliste/ki-auftrag.mjs',
  './src/vendor/maskenliste/namensmuster.mjs',
  './src/ai/speech.js',
  './src/vendor/sprachkern/sprache.mjs',
  './src/vendor/sprachkern/spracherkennung.mjs',
  './src/vendor/sprachkern/modellablage.mjs',
  './src/ui/spracherkennung.js',
  './src/ai/berater.js',
  './src/ai/pseudonym.js',
  './src/ai/anker.js',
  './src/ai/ner.js',
  './src/ai/namensmuster.js',
  './src/ai/briefkasten.js',
  './src/ai/belegRichter.js',
  './src/ai/schluesselabgleich.js',
  './src/ui/schluesselabgleich.js',
  './src/domain/orders.js',
  './src/domain/besteller.js',
  './src/domain/invoicing.js',
  './src/domain/rechnung.js',
  './src/domain/erechnung.js',
  './src/domain/erechnungLesen.js',
  './src/domain/zugferd.js',
  './src/domain/bankimport.js',
  './src/domain/bankCsv.js',
  './src/domain/xlsxZeilen.js',
  './src/domain/portemonnaieImport.js',
  './src/domain/portemonnaie.js',
  './src/domain/portemonnaie-store.js',
  './src/vendor/portemonnaiekern/portemonnaiekern.mjs',
  './src/domain/steuermappe.js',
  './src/domain/steuermappe-store.js',
  './src/domain/auszugText.js',
  './src/domain/saldoRechnung.js',
  './src/domain/vorschau.js',
  './src/domain/bankschema.js',
  './src/domain/zahlungsabgleich.js',
  './src/domain/skonto.js',
  './src/domain/payables.js',
  './src/domain/payables-store.js',
  './src/domain/anlagen.js',
  './src/domain/anlagen-store.js',
  './src/domain/kassenbuch.js',
  './src/domain/tagesabschluss.js',
  './src/domain/tagesabschluss-store.js',
  './src/domain/anfangsbestand-store.js',
  './src/domain/umsatzsteuer.js',
  './src/domain/berichte.js',
  './src/domain/gdpdu.js',
  './src/domain/kleinfaelle.js',
  './src/domain/demodaten.js',
  './src/domain/demodaten-store.js',
  './src/domain/selbsttest.js',
  './src/ui/views/selbsttest.js',
  './src/core/zip.js',
  './src/domain/mahnwesen.js',
  './src/domain/eingangsverzug.js',
  './src/domain/liquiditaet.js',
  './src/domain/lohnbuchung.js',
  './src/domain/lohn-store.js',
  './src/domain/employees.js',
  './src/domain/costcenters.js',
  './src/domain/encstore.js',
  './src/domain/crm-store.js',
  './src/domain/kundenimport.js',
  './src/domain/importworkfloh.js',
  './src/domain/connect.js',
  './src/domain/export.js',
  './src/ai/taxAssist.js',
  './src/ui/views/documents.js',
  './src/ui/belegDialoge.js',
  './src/ui/views/payables.js',
  './src/ui/views/customers.js',
  './src/ui/views/orders.js',
  './src/ui/views/angebote.js',
  './src/ui/views/apps.js',
  './src/domain/eingebettet.js',
  // Scanner-Kern von Workflow PDF (Klaus 2026-10-26), byte-1:1: klein genug für die Schale; pdf-lib/fontkit/Noto und
  // das Scanic-Modell (vendor/scanic) kommen beim ersten Scannen in den Vorrat.
  './src/ui/scanner.js',
  './assets/wfpdf/scanner.js',
  './assets/wfpdf/scan-bild.js',
  './assets/wfpdf/blatt.js',
  './assets/wfpdf/zip.js',
  './assets/wfpdf/scanner.css?v=1',
  './assets/wfpdf/HERKUNFT.json',
  './apps/HERKUNFT.json',
  './src/ui/views/shopbuchung.js',
  './src/ui/views/nachkalkulation.js',
  './src/ui/views/employees.js',
  './src/ui/views/lohn.js',
  './src/ui/views/legal.js',
  './src/ui/views/network.js',
  './src/ui/views/safebox.js',
  './src/ui/views/tresorordner.js',
  './src/ui/tresorBefund.js',
  './src/ui/views/steuer.js',
  './src/ui/views/portemonnaie.js',
  './src/ui/views/anleitung.js',
  './src/sbkim/spore.js',
  './src/sbkim/identity.js',
  './src/sbkim/domainvector.js',
  './src/sbkim/signal.js',
  './src/sbkim/nodeProfile.js',
  './src/sbkim/peers.js',
  './src/sbkim/embed.js',
  './src/ui/modellFrage.js',
  './src/sbkim/match.js',
  './src/sbkim/hybridSearch.js',
  './src/sbkim/searchCorpus.js',
  './src/sbkim/kontoSynonyme.js',
  './src/ui/views/sbkimsuche.js',
  './src/domain/ueberall.js',
  './src/sbkim/netz.js',
  './src/ui/kontoFinden.js',
  './src/sbkim/wappen.js',
  './docs/TRANSPARENZ_ZWISCHENSTAND.html',
  // SBKIM Andock-Runtime + Auto-Lauschen (Stufe 2) — byte-identisch aus Sage.
  './sbkim/01_storage.js',
  './sbkim/02_spore.js',
  './sbkim/03_embedding.js',
  './sbkim/04_match.js',
  './sbkim/05_anastomose.js',
  './sbkim/05b_nostr_relay.js',
  './sbkim/07_apoptose.js',
  './sbkim/15_membran.js',
  './sbkim/16_siegel.js',
  './sbkim/siegel-inhalt.js',
  './sicherheit.html',
  './impressum.html',
  './datenschutz.html',
  './LICENSE',
  './sbkim/noble-secp256k1.js',
  './sbkim/17_floating_widget.js',
  // Nachzug 2026-07-30: diese drei fehlten in der Schale — offline war damit das
  // Netz-Panel („Mit dem Knotennetz verbinden") weg, obwohl index.html sie lädt.
  // Goldene Regel 1 dieses Repos ist offline-first; ohne sie hielt sie nur halb.
  './sbkim/21_spracheingabe.js',
  './sbkim/23_rendezvous.js',
  './sbkim/23_rendezvous_ui.js',
  './sbkim/sbkim-init.js',
  // Prüfung und Reinigung der Belege (Klaus 2026-10-14) — byte-1:1 aus Workflow PDF, mit der
  // Adresse, unter der sie geladen werden (der Vorrat vergleicht samt ?v=). pdf.js (1,5 MB) und die
  // Texterkennung (21 MB) stehen NICHT hier: der Worker legt sie beim ersten Prüfen ab.
  './assets/eingang.js?v=6',
  './assets/pro-pdf-rein.js',
  './assets/pruefer-formate.js?v=2',
  './assets/pruefer-mail.js?v=2',
  './assets/pruefer-anhang.js?v=6',
  './assets/reinigung.js?v=1',
];

/* Windows-App (Tauri, Adresse https://tauri.localhost): alle Dateien liegen im installierten Programm, ein Vorrat daneben hilft nichts. Er schadete:
 * beim zweiten Start liefen die Dateien der Huelle (native/…, nicht im Vorrat) ueber den Worker, und die App stand ohne Huelle da – kein Tresorordner,
 * kein Speichern (22.12.2026, Pruefung „installiert, zweiter Start“). Der Worker nimmt dort darum nichts mehr entgegen und legt nichts ab;
 * ein frueher angemeldeter wird beim naechsten Start durch diesen ersetzt. */
const IN_WINDOWS_APP = self.location.hostname === 'tauri.localhost';

self.addEventListener('install', (event) => {
  if (IN_WINDOWS_APP) { event.waitUntil(self.skipWaiting()); return; }
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

/* Vorrat mit gleichem Inhalt unter altem Namen weiterbenutzen. Scheitert es, laedt der Lesekern wie beim ersten Mal. */
async function lesekernUmziehen(keys) {
  for (const alt of LESEKERN_VORHER.filter((k) => keys.includes(k))) {
    const von = await caches.open(alt), nach = await caches.open(LESEKERN_VORRAT);
    for (const anfrage of await von.keys()) if (!(await nach.match(anfrage))) { const da = await von.match(anfrage); if (da) await nach.put(anfrage, da); }
  }
}

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => lesekernUmziehen(keys).catch(() => {}).then(() => keys))
      .then((keys) => Promise.all(keys.filter(k => k.startsWith(VORRAT_PRAEFIX) && k !== CACHE_NAME && !BLEIBT.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (IN_WINDOWS_APP) return;   // ohne respondWith geht die Anfrage direkt an das Programm
  const { request } = event;
  if (request.method === 'POST' && new URL(request.url).pathname.endsWith('/teilen-empfang')) {   // Teilen aus einer anderen App
    event.respondWith(teilenEmpfangen(request));
    return;
  }
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // nur eigene Assets
  // Update-Fähnchen (0.1.18, src/ui/updateFahne.js): version.json nennt die Fassung auf dem Server — NIE aus dem Vorrat,
  // sonst vergliche die Seite ihre Nummer mit einer alten Kopie und das Fähnchen käme nie. Ohne respondWith geht es ans Netz.
  if (url.pathname.endsWith('/version.json') && !url.pathname.includes('/apps/')) return;

  if (url.pathname.includes('/assets/discovery/') && !url.pathname.endsWith('/HERKUNFT.json')) {
    event.respondWith(discoveryAntwort(event));
    return;
  }

  if (url.pathname.includes('/assets/lesekern/')) {
    event.respondWith(caches.open(LESEKERN_VORRAT).then(async (cache) => {
      const cached = await cache.match(request, { ignoreSearch: true });
      if (cached) return cached;
      const res = await fetch(request).catch(() => null);
      if (res && res.ok && res.status === 200) await cache.put(request, res.clone()).catch(() => {});
      return res || new Response('', { status: 504 });
    }));
    return;
  }

  if (url.pathname.includes('/apps/') && !url.pathname.endsWith('/HERKUNFT.json')) {
    // Eingebettete App: Vorrat zuerst (offline), im Hintergrund frisch; ihre index.html (der Rahmen navigiert) netz-zuerst.
    event.respondWith(
      caches.open(APPS_VORRAT).then(async (cache) => {
        const cached = await cache.match(request);
        const network = fetch(request).then((res) => { if (res && res.ok) cache.put(request, res.clone()); return res; }).catch(() => null);
        if (request.mode === 'navigate') return (await network) || cached || new Response('', { status: 504 });
        return cached || (await network) || new Response('', { status: 504 });
      })
    );
    return;
  }

  if (request.mode === 'navigate') {
    // Navigationen netz-zuerst (immer aktuell). Offline: exakt angefragte, vorgecachte Seite
    // (z. B. der Transparenzbericht docs/…html) — sonst die App-Shell (index.html, SPA-Routen).
    event.respondWith(
      fetch(request).catch(async () => (await caches.match(request)) || caches.match('./index.html'))
    );
    return;
  }

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request);
      const network = fetch(request)
        .then((res) => { if (res && res.ok) cache.put(request, res.clone()); return res; })
        .catch(() => null);
      return cached || (await network) || new Response('', { status: 504 });
    })
  );
});

/* Discovery: Vorrat zuerst. Film und Ton fragen Browser in Stuecken ab (Range) — ein 206 laesst sich nicht ablegen, und ein
 * ganzes 200 auf eine Stueck-Anfrage spult nicht. Darum liegt immer die GANZE Datei im Vorrat, und Stuecke werden daraus
 * geschnitten. Fehlt sie noch: Stueck-Anfragen gehen ans Netz durch (der Film startet sofort), die ganze Datei kommt
 * daneben in den Vorrat; alles andere wartet auf die ganze Datei. */
const _discoveryLaeuft = new Map();
function discoveryHolen(adresse) {
  if (!_discoveryLaeuft.has(adresse)) {
    _discoveryLaeuft.set(adresse, (async () => {
      try {
        const res = await fetch(adresse);
        if (res && res.status === 200) { const c = await caches.open(DISCOVERY_VORRAT); await c.put(adresse, res.clone()); }
        return res;
      } catch (_) { return null; } finally { _discoveryLaeuft.delete(adresse); }
    })());
  }
  return _discoveryLaeuft.get(adresse);
}
async function discoveryAntwort(event) {
  const request = event.request;
  const adresse = request.url.split('#')[0].split('?')[0];
  const bereich = request.headers.get('range');
  const cache = await caches.open(DISCOVERY_VORRAT);
  let voll = await cache.match(adresse);
  if (!voll) {
    if (bereich) {
      event.waitUntil(discoveryHolen(adresse));
      return fetch(request).catch(() => new Response('', { status: 504 }));
    }
    const res = await discoveryHolen(adresse);
    if (!res) return new Response('', { status: 504 });
    if (res.status !== 200) return res;
    voll = (await cache.match(adresse)) || res;
  }
  if (!bereich) return voll;
  const buf = await voll.arrayBuffer();
  const g = buf.byteLength;
  const m = /^bytes=(\d*)-(\d*)$/.exec(bereich.trim());
  let a = -1, e = -1;
  if (m && (m[1] !== '' || m[2] !== '')) {
    if (m[1] === '') { a = Math.max(0, g - Number(m[2])); e = g - 1; }
    else { a = Number(m[1]); e = m[2] === '' ? g - 1 : Math.min(Number(m[2]), g - 1); }
  }
  if (a < 0 || a >= g || a > e) return new Response('', { status: 416, headers: { 'Content-Range': 'bytes */' + g } });
  return new Response(buf.slice(a, e + 1), { status: 206, statusText: 'Partial Content', headers: {
    'Content-Type': voll.headers.get('Content-Type') || 'application/octet-stream',
    'Content-Range': 'bytes ' + a + '-' + e + '/' + g, 'Content-Length': String(e - a + 1), 'Accept-Ranges': 'bytes' } });
}

async function teilenEmpfangen(r) {
  let n = 0;
  try {
    const fd = await r.formData();
    const c = await caches.open(GETEILT_VORRAT);
    for (const f of fd.getAll('dateien')) {
      if (!f || typeof f === 'string' || !f.size) continue;
      await c.put(new Request('./geteilt/' + Date.now() + '-' + (n++)), new Response(f, { headers: {
        'Content-Type': f.type || 'application/octet-stream', 'X-Name': encodeURIComponent(f.name || 'Datei') } }));
    }
  } catch (_) { return Response.redirect('./?geteilt=fehler', 303); }
  return Response.redirect('./?geteilt=' + (n ? '1' : '0'), 303);
}
