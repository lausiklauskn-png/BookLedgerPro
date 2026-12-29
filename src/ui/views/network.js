// src/ui/views/network.js — Mycel (SBKIM). Pro-Umbau 11 (Klaus 2026-10-30, Ja zu m8/m11): oben ein einfacher Kasten in Alltagssprache —
// verbinden (Kanon-Fenster von Modul 23), Gerätename, „Anderen antworten“ an/aus, das Siegel und die verbundenen Programme. Alles für
// Fachleute (Identität, Spore, SIGNAL.json, fremde Spore prüfen, Briefkasten) liegt hinter „Für Entwickler“ und bleibt unverändert.
// Die LIVE-Registrierung im Hub + Handshake bleiben der menschlich vermittelte Schritt (Modul 09) — fremde Repos werden NICHT verändert.

import { el, mount } from '../dom.js';
import { t } from '../i18n.js';
import { navigate } from '../../state.js';
import { downloadJson } from '../../core/files.js';
import { identityExists, createIdentity, loadIdentity, importIdentity, replaceIdentity } from '../../sbkim/identity.js';
import { buildSpore, verifySpore } from '../../sbkim/spore.js';
import { demoVector } from '../../sbkim/domainvector.js';
import { buildSignal } from '../../sbkim/signal.js';
import { NODE_PROFILE, KEYWORDS, CANONICAL_NODE_ID } from '../../sbkim/nodeProfile.js';
import { getGeraetename, setGeraetename, displayNodeName, shortKennung } from '../geraetename.js';
import { PEERS, checkAllPeers } from '../../sbkim/peers.js';
import { buildPassageText, buildCapText, buildNeedsText, embedTexts, EMBED_MODEL } from '../../sbkim/embed.js';
import { netzStand, netzAn, netzSchalten, mycelFensterOeffnen, antwortenAn, antwortenAus, imEigenenNetz, ANTWORT_BEENDET } from '../../sbkim/netz.js';
import { listBelege, getBelegText } from '../../domain/documents.js';
import { listBuchungen } from '../../domain/store.js';
import { SiegelWappenGross } from '../mycel.js';
import { toast } from '../scanner.js';

let _host = null;
let _antwortMeldung = '';
let _ausschnittWunsch = false;   // „Mit Ausschnitt antworten“ (Pro-Umbau 13), nur für diese Sitzung
// Netz gewechselt oder ausgeschaltet (auch im Mycel-Fenster): das Antworten hat aufgehört, die Seite sagt es.
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener(ANTWORT_BEENDET, () => { _ausschnittWunsch = false; _antwortMeldung = t('net.antwortenBeendet'); toast(_antwortMeldung); neuWennDa(); });
  window.addEventListener('blp-netz-schalter', () => neuWennDa());
}
function neuWennDa() { setTimeout(() => { if (_host && _host.isConnected && _host.querySelector('[data-net-einfach]')) repaint(); }, 0); }

/** Erkannter Text je Beleg (verschlüsselt am Beleg, hier nur im Speicher) — für Antworten mit Ausschnitt. */
async function belegTexte(belege) {
  const m = new Map();
  for (const b of belege) if ((b.textZeichen || 0) > 0) { const t0 = await getBelegText(b.id).catch(() => ''); if (t0) m.set(b.id, t0); }
  return m;
}
async function antwortenStarten(meldung, mitAusschnitt) {
  // Quelle für den ersten Bau UND jeden Neubau (Pro-Umbau 14 A2): neue oder geänderte Belege kommen von selbst dazu.
  const laden = async () => {
    const belege = await listBelege().catch(() => []);
    const buchungen = new Map((await listBuchungen().catch(() => [])).map((b) => [b.id, b]));
    return { belege, buchungen, texte: mitAusschnitt ? await belegTexte(belege) : null };
  };
  const r = await antwortenAn({ laden, onStatus: (art, i, n) => { meldung.textContent = art === 'korpus' ? t('net.antwortenBaut').replace('{i}', String(i)).replace('{n}', String(n)) : t('net.antwortenMeldet'); } });
  _antwortMeldung = r.ok && r.ohneModell ? t('net.antwortenOhneModell') : r.ok ? t(mitAusschnitt ? 'net.ausschnittAnText' : 'net.antwortenAnText').replace('{n}', String(r.anzahl || 0)).replace('{a}', String(r.abschnitte || 0)) : t('net.antwortenFehler').replace('{r}', r.reason || '');
  return r;
}

/** Kasten „Chefcode“ (gemeinsamer Baustein der Pro-Apps, nur in der App geladen). Fällt das eigene Netz weg, sind Ausschnitte aus. */
function chefcodeKasten() {
  const C = typeof window !== 'undefined' ? window.ProChefcode : null;
  if (!C || !window.ProBedienung) return null;
  const k = C.kasten({ beiWechsel: () => { repaint(); } });
  k.element.id = 'blpChefcode'; k.element.classList.add('card');
  return k.element;
}

export async function mountNetwork(host) {
  _host = host;
  await repaint();
}

async function repaint() {
  const exists = await identityExists();
  const ident = exists ? await loadIdentity() : null;
  const chefcode = chefcodeKasten();
  mount(_host, el('section', { class: 'view' }, [
    el('h1', { text: t('net.title') }),
    einfachCard(ident),
    ...(chefcode ? [el('p', { class: 'small', 'data-net-chefcode-test': '', text: t('net.chefcodeTest') }), chefcode] : []),
    programmeCard(),
    el('details', { class: 'card net-entwickler', 'data-net-entwickler': '' }, [
      el('summary', { class: 'card-title', text: t('net.entwickler') }),
      el('div', { class: 'banner banner-warn', text: t('net.andockNote') }),
      identityCard(ident),
      ident ? deployCard(ident) : null,
      ident ? embeddingCard(ident) : null,
      briefkastenCard(),
      toolsCard(),
      verifyCard(),
    ]),
  ]));
}

// Der einfache Kasten (m8): verbinden · Gerätename · anderen antworten · Siegel.
function einfachCard(ident) {
  const st = netzStand();
  const gn = el('input', { type: 'text', maxlength: '40', autocomplete: 'off', 'data-sbkim-geraetename': '', 'data-net-geraetename': '', value: getGeraetename(),
    placeholder: t('net.geraetenamePlaceholder'), 'aria-label': t('net.geraetename'),
    onInput: (e) => { setGeraetename(e.target.value.slice(0, 40)); try { window.dispatchEvent(new CustomEvent('sbkim:geraetename-changed')); } catch { /* fail-soft */ } } });
  const meldung = el('p', { class: 'muted small', role: 'status', 'data-net-antwort-status': '', text: _antwortMeldung });
  // Netz-Schalter (0.1.37, ab Werk aus): ohne ihn verbindet sich nichts, auch nicht beim Öffnen.
  const netz = el('input', { type: 'checkbox', role: 'switch', 'data-net-an': '' });
  netz.checked = st.an;
  netz.addEventListener('change', async () => { netz.disabled = true; await netzSchalten(netz.checked); repaint(); });
  const schalter = el('input', { type: 'checkbox', role: 'switch', 'data-net-antworten': '' });
  schalter.checked = st.antwortet;
  if (!st.antwortet && !(st.an && st.eigen)) schalter.disabled = true;   // geantwortet wird nur im eigenen Netz
  schalter.addEventListener('change', async () => {
    if (!schalter.checked) { antwortenAus(); _antwortMeldung = t('net.antwortenAusText'); return repaint(); }
    if (!window.confirm(t('net.antwortenFrage'))) { schalter.checked = false; return; }
    schalter.disabled = true;
    await antwortenStarten(meldung, _ausschnittWunsch && imEigenenNetz());
    repaint();
  });
  // Pro-Umbau 13 (Klaus' Plan Schritt 2): Antworten mit Ausschnitt — nur im eigenen Netz (Chefcode), ab Werk aus.
  const ausschnitt = el('input', { type: 'checkbox', role: 'switch', 'data-net-ausschnitt': '' });
  ausschnitt.checked = st.mitAusschnitt || (_ausschnittWunsch && st.eigen);
  if (!(st.an && st.eigen)) ausschnitt.disabled = true;
  ausschnitt.addEventListener('change', async () => {
    if (ausschnitt.checked && !window.confirm(t('net.ausschnittFrage'))) { ausschnitt.checked = false; return; }
    _ausschnittWunsch = ausschnitt.checked;
    if (!netzStand().antwortet) return repaint();   // wirkt beim nächsten „Anderen antworten“
    ausschnitt.disabled = true;
    await antwortenStarten(meldung, _ausschnittWunsch && imEigenenNetz());
    repaint();
  });
  const siegel = el('button', { class: 'net-siegel', type: 'button', 'data-net-siegel': '', title: t('siegel.leiste'), 'aria-label': t('siegel.leiste'),
    onClick: () => { const b = document.getElementById('sbkim-siegel-badge'); if (b) b.click(); else document.querySelector('[data-nav-siegel]')?.click(); } }, [SiegelWappenGross()]);
  return el('div', { class: 'card net-einfach', 'data-net-einfach': '' }, [
    el('div', { class: 'net-kopf' }, [
      siegel,
      el('div', { class: 'net-kopf-text' }, [
        el('h2', { class: 'card-title', text: t('net.einfachTitel') }),
        el('p', { class: 'net-kurz', 'data-net-kurz': '', text: t('net.kurz') }),
        el('p', { class: 'muted small', 'data-net-sbkim': '', text: t('net.laeuftMit') + (ident ? ' · ' + t('net.kennung') + ' ' + shortKennung(ident.id) : '') }),
      ]),
    ]),
    el('details', { class: 'ue-mehr' }, [el('summary', { text: t('ue.mehrDazu') }), el('p', { class: 'small', text: t('net.mehr1') }), el('p', { class: 'small', text: t('net.mehr2') })]),
    el('label', { class: 'field net-schalter' }, [el('span', { text: t('net.an') }), netz]),   // „field“: hier hängt der ⓘ des Kastens
    el('p', { class: 'muted small', 'data-net-an-erklaerung': '', text: t('net.anErklaerung') }),
    el('p', { class: 'muted small', 'data-net-test-erklaerung': '', text: t('net.testErklaerung') }),
    el('div', { class: 'btn-row' }, [
      el('button', { class: 'btn btn-primary', type: 'button', 'data-net-verbinden': '', disabled: st.an ? null : '', text: t('net.verbinden'),
        onClick: () => { if (!mycelFensterOeffnen()) { _antwortMeldung = t('net.fensterFehlt'); repaint(); } } }),
      el('button', { class: 'btn', type: 'button', 'data-net-ueberall': '', text: t('ue.titel'), onClick: () => navigate('sbkimsuche') }),
    ]),
    el('label', { class: 'field' }, [el('span', { text: t('net.geraetename') }), gn]),
    el('p', { class: 'net-kurz', 'data-net-eigen-test': '', text: t('net.eigenTest') }),
    el('label', { class: 'ue-ki-zeile' }, [schalter, el('span', { text: t('net.antworten') })]),
    el('label', { class: 'ue-ki-zeile', 'data-net-ausschnitt-zeile': '' }, [ausschnitt, el('span', { text: t('net.ausschnitt') })]),
    st.an && st.eigen ? null : el('p', { class: 'small', 'data-net-ausschnitt-hinweis': '', text: t(st.an ? 'net.nurEigen' : 'net.erstAn') }),
    meldung,
  ]);
}

// Die verbundenen Programme (Klaus: „die Apps aus der Menüleiste von BookLedgerPro und die Pro-Apps“).
function programmeCard() {
  const nativ = typeof window !== 'undefined' && window.BLPNative && window.BLPNative.tresor;
  const zeile = (name, wie, knopf) => el('li', { class: 'ue-zeile', 'data-net-programm': name }, [el('strong', { text: name }), el('span', { class: 'muted small', text: wie }), knopf].filter(Boolean));
  const oeffnen = (app) => nativ && typeof nativ.appOeffnen === 'function'
    ? el('button', { class: 'btn btn-sm', type: 'button', text: t('net.oeffnen'), onClick: () => nativ.appOeffnen(app).catch(() => {}) }) : null;
  return el('div', { class: 'card', 'data-net-programme': '' }, [
    el('h2', { class: 'card-title', text: t('net.programme') }),
    el('ul', { class: 'ue-ul' }, [
      zeile(t('nav.calculate'), t('net.wieEingebettet'), el('button', { class: 'btn btn-sm', type: 'button', text: t('net.oeffnen'), onClick: () => navigate('calculate') })),
      zeile(t('nav.needs'), t('net.wieEingebettet'), el('button', { class: 'btn btn-sm', type: 'button', text: t('net.oeffnen'), onClick: () => navigate('needs') })),
      zeile('Workflow PDF Pro', nativ ? t('net.wieTresor') : t('net.wieNurApp'), oeffnen('workflow-pdf-pro')),
      zeile('Private Brain Pro', nativ ? t('net.wieTresor') : t('net.wieNurApp'), oeffnen('private-brain')),
      zeile(t('net.andere'), t('net.wieNetz'), null),
    ]),
  ]);
}

// Briefkasten/Verkehr: prüft live, ob die angeschlossenen Knoten erreichbar sind
// (deren öffentliche SIGNAL.json). Opt-in per Knopf (kein Auto-Netz). Offline-first:
// Fehler → „nicht erreichbar", nie ein Absturz. Nur Lesen, keine Geheimnisse.
function briefkastenCard() {
  const out = el('div', { class: 'report-line-group' });
  const summary = el('p', { class: 'muted small' });
  const check = async (btn) => {
    if (!netzAn()) { out.replaceChildren(); summary.textContent = t('ue.netzAus'); return; }   // aus heißt aus, auch hier (tests/smoke_abrufe.mjs)
    summary.textContent = t('net.bkChecking');
    out.replaceChildren();
    if (btn) btn.disabled = true;
    try {
      const { rows, summary: sum } = await checkAllPeers();
      summary.textContent = t('net.bkSummary').replace('%R%', sum.reachable).replace('%T%', sum.total);
      out.replaceChildren(...rows.map((r) => el('div', { class: 'report-line' }, [
        el('span', {}, [
          el('span', { class: 'mycel-dot', style: `display:inline-block;margin-right:.4rem;background:${r.reachable ? '#2ecc71' : 'var(--text-muted)'}` }),
          el('strong', { text: r.name }),
        ]),
        el('span', { class: 'muted small', text: r.reachable ? `seq ${r.seq ?? '—'} · ${r.headline || t('net.bkReachable')}` : t('net.bkOffline') }),
      ])));
    } catch {
      summary.textContent = t('net.bkOffline');
    } finally { if (btn) btn.disabled = false; }
  };
  const btn = el('button', { class: 'btn', text: t('net.bkCheck'), onClick: () => check(btn) });
  return el('div', { class: 'card' }, [
    el('h2', { class: 'card-title', text: t('net.briefkasten') }),
    el('p', { class: 'muted small', text: t('net.bkIntro').replace('%N%', PEERS.length) }),
    el('div', { class: 'btn-row' }, [btn]),
    summary,
    out,
  ]);
}

// Verweise auf die vollständigen, eigenständigen SBKIM-Seiten (im Repo unter sbkim/,
// auf GitHub Pages direkt erreichbar). Bewusst getrennt von der App-Shell.
function toolsCard() {
  const link = (href, label) => el('a', {
    class: 'btn', href, target: '_blank', rel: 'noopener',
  }, label);
  return el('div', { class: 'card' }, [
    el('h2', { class: 'card-title', text: t('net.tools') }),
    el('p', { class: 'muted small', text: t('net.toolsIntro') }),
    el('div', { class: 'btn-row' }, [
      link('./sbkim/mycelknoten.html', t('net.openNode')),
      link('./sbkim/andock.html', t('net.openAndock')),
    ]),
    el('p', { class: 'muted small', text: t('net.toolsWarn') }),
  ]);
}

function identityCard(ident) {
  if (!ident) {
    const importTa = el('textarea', { class: 'beleg-text', rows: '5', placeholder: t('net.importPlaceholder') });
    const importOut = el('div', { class: 'muted small' });
    return el('div', { class: 'card' }, [
      el('h2', { class: 'card-title', text: t('net.identity') }),
      el('img', { class: 'empty-illu', src: './assets/img/empty-network.png', alt: '', loading: 'lazy' }),
      el('p', { class: 'muted small', text: t('net.intro') }),
      el('div', { class: 'btn-row' }, [el('button', {
        class: 'btn btn-primary', text: t('net.create'),
        onClick: async () => { await createIdentity(); await repaint(); },
      })]),
      el('h3', { class: 'card-title', style: 'margin-top:1rem', text: t('net.import') }),
      el('p', { class: 'muted small', text: t('net.importIntro') }),
      importTa,
      el('div', { class: 'btn-row' }, [el('button', {
        class: 'btn', text: t('net.importBtn'),
        onClick: async () => {
          importOut.replaceChildren();
          let parsed;
          try { parsed = JSON.parse(importTa.value); } catch { importOut.textContent = 'JSON?'; return; }
          try {
            await importIdentity({ privJwk: parsed.privJwk, pubJwk: parsed.pubJwk });
            await repaint();
          } catch (e) { importOut.textContent = t('net.importErr') + e.message; }
        },
      })]),
      importOut,
    ]);
  }
  const canonical = ident.id === CANONICAL_NODE_ID;
  // Gerätename (frei wählbar) — reine Anzeige, IMMER mit der Kennung gezeigt.
  const baseName = NODE_PROFILE.nodeName;
  const kennung = shortKennung(ident.id);
  const nameLine = el('code', { class: 'mono small', text: displayNodeName(baseName) + ' · ' + kennung });
  const gnInput = el('input', {
    id: 'geraetename', type: 'text', minlength: '0', autocomplete: 'off',
    value: getGeraetename(),
    placeholder: t('net.geraetenamePlaceholder'),
    'aria-label': t('net.geraetename'),
    onInput: (e) => {
      const v = e.target.value.slice(0, 40);
      setGeraetename(v);
      nameLine.textContent = displayNodeName(baseName) + ' · ' + kennung;
      // Kopplung: der Rendezvous-Announce (sbkim-init.js) hört darauf und
      // konfiguriert seinen Anzeige-Namen neu (fail-soft).
      try { window.dispatchEvent(new CustomEvent('sbkim:geraetename-changed')); } catch (_e) { /* fail-soft */ }
    },
  });
  const children = [
    el('h2', { class: 'card-title', text: t('net.identity') }),
    el('div', { class: 'report-line' }, [el('span', { text: t('net.displayName') }), nameLine]),
    el('div', { class: 'report-line' }, [el('span', { text: t('net.nodeId') }), el('code', { class: 'mono small', text: ident.id })]),
    el('div', { class: 'report-line' }, [el('span', { text: 'publicKey.x' }), el('code', { class: 'mono small', text: ident.x })]),
    el('label', { class: 'field' }, [el('span', { text: t('net.geraetename') }), gnInput]),
    el('p', { class: 'muted small', text: t('net.geraetenameHint') }),
  ];
  if (canonical) {
    children.push(el('p', { class: 'muted small', text: t('net.idCanonical') }));
  } else {
    // Diese App-Identität weicht von der registrierten/committeten Spore ab → der Knoten
    // „wandert". Anbieten, den kanonischen Schlüssel (sbkim/.node-secret.json) zu importieren.
    const replaceTa = el('textarea', { class: 'beleg-text', rows: '5', placeholder: t('net.importPlaceholder') });
    const replaceOut = el('div', { class: 'muted small' });
    children.push(
      el('div', { class: 'banner banner-warn', text: t('net.idMismatch').replace('%ID%', CANONICAL_NODE_ID) }),
      el('h3', { class: 'card-title', style: 'margin-top:1rem', text: t('net.replace') }),
      el('p', { class: 'muted small', text: t('net.replaceIntro') }),
      replaceTa,
      el('div', { class: 'btn-row' }, [el('button', {
        class: 'btn btn-primary', text: t('net.replaceBtn'),
        onClick: async () => {
          replaceOut.replaceChildren();
          let parsed;
          try { parsed = JSON.parse(replaceTa.value); } catch { replaceOut.textContent = 'JSON?'; return; }
          try {
            const res = await replaceIdentity({ privJwk: parsed.privJwk, pubJwk: parsed.pubJwk });
            if (res.id !== CANONICAL_NODE_ID) { replaceOut.textContent = t('net.replaceWrong'); }
            await repaint();
          } catch (e) { replaceOut.textContent = t('net.importErr') + e.message; }
        },
      })]),
      replaceOut,
    );
  }
  return el('div', { class: 'card' }, children);
}

function deployCard(ident) {
  const status = el('p', { class: 'muted small' });
  const sporeBtn = el('button', {
    class: 'btn', text: t('net.downloadSpore'),
    onClick: async () => {
      const spore = await buildSpore(ident.keys, {
        ...NODE_PROFILE,
        domainVector: demoVector(KEYWORDS),
      });
      downloadJson('spore.json', spore);
      status.textContent = t('net.deployHint');
    },
  });
  const signalBtn = el('button', {
    class: 'btn', text: t('net.downloadSignal'),
    onClick: () => {
      downloadJson('SIGNAL.json', buildSignal({ nodeId: ident.id, seq: 1, headline: 'BookLedgerPro-Knoten vorbereitet (verified-spore-Andock).', forNodes: ['*'] }));
      status.textContent = t('net.deployHint');
    },
  });
  return el('div', { class: 'card' }, [
    el('h2', { class: 'card-title', text: t('net.spore') }),
    el('p', { class: 'muted small', text: t('net.deployIntro') }),
    el('div', { class: 'btn-row' }, [sporeBtn, signalBtn]),
    status,
  ]);
}

// Echter Domänen-Vektor → verified-match. Opt-in (Sage-gesegnet: einmaliges Modell-Laden
// ≠ Betriebs-CDN): lädt transformers.js + e5-small EINMALIG, bettet den passage:-Text ein
// (mean-pool + L2=1), baut + RE-SIGNIERT die Spore mit dem echten Vektor (ohne _demo) und
// bietet sie zum Download. Nichts wird automatisch geladen; Modell-Gewichte nie ins Repo.
function embeddingCard(ident) {
  // Frei editierbares Domänen-Textfeld (Default = Profil-Text; eigener/KI-Text einfügbar).
  // cap/needs bleiben aus dem Profil (Vorauswahl). e5 braucht das „passage: "-Präfix — fehlt es,
  // wird es beim Einbetten ergänzt.
  const passageTa = el('textarea', { class: 'beleg-text', rows: '4', spellcheck: 'false' });
  passageTa.value = buildPassageText(NODE_PROFILE);
  const status = el('p', { class: 'muted small' });
  const out = el('div', { class: 'muted small' });
  const btn = el('button', {
    class: 'btn', text: t('net.embedBtn'),
    onClick: async () => {
      if (!window.confirm(t('net.embedConfirm'))) return;
      btn.setAttribute('disabled', '');
      out.replaceChildren();
      try {
        // Drei Vektoren in EINEM Modell-Laden: Domäne (frei editierbar) + Angebot (cap) + Bedarf (needs).
        const onStatus = (s) => { status.textContent = s; };
        let domText = (passageTa.value || '').trim() || buildPassageText(NODE_PROFILE);
        if (!/^passage:/i.test(domText)) domText = 'passage: ' + domText;
        const [dom, cap, needs] = await embedTexts(
          [domText, buildCapText(NODE_PROFILE), buildNeedsText(NODE_PROFILE)],
          { onStatus },
        );
        const spore = await buildSpore(ident.keys, {
          ...NODE_PROFILE, embeddingModel: EMBED_MODEL,
          domainVector: dom.vector, capVector: cap.vector, needsVector: needs.vector,
        });
        const v = await verifySpore(spore);
        if (!v.valid) { status.textContent = t('net.embedInvalid'); return; }
        downloadJson('spore.json', spore);
        status.textContent = t('net.embedDone').replace('%L2%', dom.l2.toFixed(4));
        out.appendChild(el('p', { class: 'mono small', text: `domain L2 ${dom.l2.toFixed(4)} · cap L2 ${cap.l2.toFixed(4)} · needs L2 ${needs.l2.toFixed(4)} (3 Schichten signiert)` }));
        out.appendChild(el('p', { class: 'muted small', text: t('net.embedNext') }));
      } catch (e) {
        status.textContent = t('net.embedFail').replace('%E%', String((e && e.message) || e));
      } finally { btn.removeAttribute('disabled'); }
    },
  });
  return el('div', { class: 'card' }, [
    el('h2', { class: 'card-title', text: t('net.embedTitle') }),
    el('p', { class: 'muted small', text: t('net.embedIntro') }),
    el('label', { class: 'field' }, [el('span', { class: 'muted small', text: t('net.embedTextLabel') }), passageTa]),
    el('div', { class: 'btn-row' }, [btn]),
    status,
    out,
  ]);
}

function verifyCard() {
  const ta = el('textarea', { class: 'beleg-text', rows: '5', placeholder: t('net.verifyPlaceholder') });
  const out = el('div', { class: 'muted small' });
  const btn = el('button', {
    class: 'btn', text: t('net.verifyBtn'),
    onClick: async () => {
      out.replaceChildren();
      let spore;
      try { spore = JSON.parse(ta.value); } catch { out.textContent = 'JSON?'; return; }
      const res = await verifySpore(spore);
      const line = (label, ok) => el('div', { text: `${ok ? '✔' : '✗'} ${label}` });
      out.appendChild(el('strong', { text: res.valid ? t('net.valid') : t('net.invalid') }));
      out.appendChild(line('Pflichtfelder', res.checks.fields));
      out.appendChild(line('id == SHA256(pubkey)', res.checks.id));
      out.appendChild(line('Signatur', res.checks.signature));
      out.appendChild(line('Manipulationsprobe', res.checks.tamper));
      if (res.errors.length) out.appendChild(el('p', { class: 'form-error', text: res.errors.join(' · ') }));
    },
  });
  return el('div', { class: 'card' }, [
    el('h2', { class: 'card-title', text: t('net.verify') }),
    ta,
    el('div', { class: 'btn-row' }, [btn]),
    out,
  ]);
}
