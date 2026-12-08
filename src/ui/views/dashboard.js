// src/ui/views/dashboard.js — Übersicht mit echten Jahres-Kennzahlen.

import { el, mount } from '../dom.js';
import { t } from '../i18n.js';
import { formatEuro, formatCents, parseEuroToCents } from '../../domain/money.js';
import { navigate, getSettings, updateSettings } from '../../state.js';
import { zeigeFeature, FEATURE, zeigeAnsicht, istUnternehmermodus } from '../../domain/nutzungsmodus.js';
import { startKacheln, normalizeRuecklageProzent } from '../../domain/startKacheln.js';
import { getTagesabschluss } from '../../domain/tagesabschluss-store.js';
import { getMandantId } from '../../core/vault.js';
import { loadAccounts, listBuchungen, verifyAuditChain } from '../../domain/store.js';
import { listBelege } from '../../domain/documents.js';
import { listKunden, listAuftraege } from '../../domain/crm-store.js';
import { listEingangsrechnungen } from '../../domain/payables-store.js';
import { verzugReport, verzugAmpel, VERZUG_AMPEL } from '../../domain/eingangsverzug.js';
import { forderungReport, forderungAmpel, FORDERUNG_AMPEL } from '../../domain/mahnwesen.js';
import { liquiditaetsVorschau, liquiditaetsVerlauf, liquiditaetsAmpel, deckungsluecke, liquiditaetsReichweite, groessteFaellige, geldbestand, normalizeHorizont, normalizeReserveCent, LIQUIDITAET_HORIZONT_OPTIONEN, LIQUIDITAET_AMPEL } from '../../domain/liquiditaet.js';
import { dashboardKennzahlen } from '../../domain/summary.js';
import { wirtschaftsjahrVon } from '../../domain/geschaeftsjahr.js';
import { MycelDivider } from '../mycel.js';
import { datensicherungKarte } from '../datensicherung.js';

let _steuermappenGeholt = false;
export async function mountDashboard(host) {
  // Beim Start (erste Übersicht der Sitzung, nur App): Steuermappen aus dem Tresor-Eingang von selbst abholen (Klaus 08.12.). Still, wirft nie.
  if (!_steuermappenGeholt && typeof window !== 'undefined' && window.BLPNative && window.BLPNative.tresor) {
    _steuermappenGeholt = true;
    import('./tresorordner.js').then((m) => m.steuermappenAbholen()).catch(() => {});
  }
  mount(host, el('section', { class: 'view' }, [el('h1', { text: t('nav.dashboard') }), el('p', { class: 'muted', text: '…' })]));

  const s = getSettings();
  const wjBeginn = s.wirtschaftsjahrBeginn || '01-01';
  const heute = new Date().toISOString().slice(0, 10);
  const jahr = wirtschaftsjahrVon(heute, wjBeginn);
  const zeigePayables = zeigeAnsicht(s, 'payables');
  const [konten, buchungen, belege, kunden, auftraege, audit, eingangsrechnungen] = await Promise.all([
    loadAccounts(), listBuchungen(), listBelege().catch(() => []),
    listKunden().catch(() => []), listAuftraege().catch(() => []), verifyAuditChain().catch(() => ({ ok: true, count: 0 })),
    zeigePayables ? listEingangsrechnungen().catch(() => []) : Promise.resolve([]),
  ]);
  const idx = {};
  for (const k of konten) idx[k.nummer] = k;
  const k = dashboardKennzahlen(buchungen, idx, jahr, wjBeginn);
  // Startseite für Betriebe (Klaus 2026-11-09): Umsatzsteuer · Rücklage · Kasse heute — oben, nur außerhalb von Privat.
  const betrieb = istUnternehmermodus(s);
  const sk = betrieb ? startKacheln(buchungen, idx, heute, { ustAn: zeigeFeature(s, FEATURE.UMSATZSTEUER),
    vaZeitraum: s.vaZeitraum, wjBeginn, ruecklageProzent: s.ruecklageProzent }) : null;
  const zeigeKasse = betrieb && zeigeAnsicht(s, 'kassenbuch');
  const kasseHeute = zeigeKasse ? await getTagesabschluss(heute).catch(() => null) : null;

  const kpi = (label, value, cls) => el('div', { class: 'kpi ' + (cls || '') }, [
    el('div', { class: 'kpi-value', text: value }),
    el('div', { class: 'kpi-label', text: label }),
  ]);

  const datumDe = (iso) => iso ? iso.split('-').reverse().join('.') : '';
  // Kachel statt Knopf (role=button): ein großes Feld, keine 32-px-Knopfregel; Enter/Leertaste wie ein Tipp.
  const kachel = (label, value, unter, cls, attrs, onClick) => {
    const node = el('div', { role: 'button', tabindex: '0', class: 'kpi start-kachel ' + (cls || ''), ...attrs, onClick }, [
      el('div', { class: 'kpi-value', text: value }),
      el('div', { class: 'kpi-label', text: label }),
      unter ? el('div', { class: 'kpi-label small', text: unter }) : null,
    ]);
    node.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } });
    return node;
  };
  const betriebKacheln = () => {
    if (!sk) return null;
    const ust = sk.ust;
    const r = sk.ruecklage;
    return el('div', { class: 'kpi-grid start-kacheln', 'data-start-kacheln': '' }, [
      ust ? kachel(
        ust.erstattung ? t('start.ustErstattung').replace('{zeitraum}', ust.label) : t('start.ust').replace('{zeitraum}', ust.label),
        formatEuro(Math.abs(ust.zahllastCent)),
        ust.faelligAm ? t('start.ustFaellig').replace('{datum}', datumDe(ust.faelligAm)) : t('start.ustJahr'),
        ust.erstattung ? 'kpi-pos' : '', { 'data-start-ust': '' }, () => navigate('reports')) : null,
      kachel(t('start.ruecklage'), formatEuro(r.summeCent),
        t('start.ruecklageUnter').replace('{prozent}', String(r.prozent)), '', { 'data-start-ruecklage': '', title: t('start.ruecklageTitel') },
        async () => {
          const ein = window.prompt(t('start.ruecklageFrage'), String(r.prozent));
          if (ein == null) return;
          await updateSettings({ ruecklageProzent: normalizeRuecklageProzent(String(ein).replace(',', '.')) });
          mountDashboard(host);
        }),
      zeigeKasse ? kachel(t('start.kasseHeute'), kasseHeute ? t('start.kasseErledigt') : t('start.kasseOffen'),
        kasseHeute ? formatEuro(kasseHeute.einnahmeCent) : t('start.kasseZaehlen'), kasseHeute ? 'kpi-pos' : '',
        { 'data-start-kasse': kasseHeute ? 'erledigt' : 'offen' }, () => navigate('kassenbuch')) : null,
    ]);
  };

  // Überfällige FORDERUNGEN (Mahnwesen) auf einen Blick — Spiegel zur Verbindlichkeiten-
  // KPI, aber aus Gläubigersicht (dokumentierte Dashboard-Intention A1: „Kennzahl
  // überfällige Forderungen, Summe + Anzahl"). Reine Logik mahnwesen.forderungReport/
  // forderungAmpel (node-getestet). Nur sichtbar, wenn das Mahnwesen im Nutzungskontext
  // aktiv ist (Privat blendet es aus) UND etwas überfällig ist. Klick → Berichte
  // (Mahnwesen-Karte). Bucht nichts.
  const forderungKarte = () => {
    if (!zeigeFeature(s, FEATURE.MAHNWESEN)) return null;
    const { uebersicht } = forderungReport(auftraege, {
      zielTage: s.zahlungszielTage,
      basiszinsProzent: s.verzugBasiszinsProzent,
    });
    if (!uebersicht.ueberfaelligAnzahl) return null;
    const ampel = forderungAmpel(uebersicht);
    const ampelCls = ampel === FORDERUNG_AMPEL.KRITISCH ? 'kpi-neg' : '';
    return el('div', { class: 'card' }, [
      el('h2', { class: 'card-title', text: t('dashboard.overdueReceivablesTitle') }),
      el('div', { class: 'kpi-grid small-kpi' }, [
        kpi(t('dashboard.overdueReceivablesCount'), `${uebersicht.ueberfaelligAnzahl} / ${uebersicht.anzahl}`, ampelCls),
        kpi(t('dashboard.overdueReceivablesSum'), formatEuro(uebersicht.ueberfaelligCent), ampelCls),
        kpi(t('dashboard.overdueReceivablesClaim'), formatEuro(uebersicht.zinsRisikoCent)),
      ]),
      el('div', { class: 'btn-row' }, [
        el('button', { class: 'btn', text: t('nav.reports'), onClick: () => navigate('reports') }),
      ]),
    ]);
  };

  // Block 3 — eigene Zahlungsdisziplin: überfällige Verbindlichkeiten auf einen Blick.
  // Reine Logik eingangsverzug.verzugReport/verzugAmpel (node-getestet). Nur sichtbar im
  // Firmen-/Vereins-Kontext (FEATURE/Ansicht „payables") UND wenn etwas überfällig ist —
  // sonst kein Lärm auf der Übersicht. Klick → Verbindlichkeiten-Ansicht. Bucht nichts.
  const verzugKarte = () => {
    if (!zeigePayables) return null;
    const { uebersicht } = verzugReport(eingangsrechnungen, {
      basiszinsProzent: s.verzugBasiszinsProzent,
    });
    if (!uebersicht.ueberfaelligAnzahl) return null;
    const ampel = verzugAmpel(uebersicht);
    const ampelCls = ampel === VERZUG_AMPEL.KRITISCH ? 'kpi-neg' : '';
    return el('div', { class: 'card' }, [
      el('h2', { class: 'card-title', text: t('dashboard.overduePayablesTitle') }),
      el('div', { class: 'kpi-grid small-kpi' }, [
        kpi(t('dashboard.overduePayablesCount'), `${uebersicht.ueberfaelligAnzahl} / ${uebersicht.anzahl}`, ampelCls),
        kpi(t('dashboard.overduePayablesSum'), formatEuro(uebersicht.ueberfaelligCent), ampelCls),
        kpi(t('dashboard.overduePayablesRisk'), formatEuro(uebersicht.zinsRisikoCent)),
      ]),
      el('div', { class: 'btn-row' }, [
        el('button', { class: 'btn', text: t('nav.payables'), onClick: () => navigate('payables') }),
      ]),
    ]);
  };

  // Liquiditätsvorschau (bald fällig) — vorausschauender Gegenpol zu den Überfälligkeits-
  // KPIs: erwartete Eingänge (bald fällige Forderungen) gegen Ausgänge (bald fällige
  // Verbindlichkeiten) in den nächsten Tagen + Netto. Reine Logik liquiditaetsVorschau
  // (node-getestet), gefüttert aus denselben angereicherten Posten wie die Überfälligkeits-
  // Karten. Ein reines Firmen-/Vereins-Thema: nur sichtbar, wenn die jeweilige Quelle im
  // Nutzungskontext sichtbar ist (Privat blendet beide aus). Bucht nichts.
  const liquiditaetKarte = () => {
    const zeigeForderungen = zeigeAnsicht(s, 'orders');
    if (!zeigeForderungen && !zeigePayables) return null;
    const forderungen = zeigeForderungen
      ? forderungReport(auftraege, { zielTage: s.zahlungszielTage }).angereichert : [];
    const verbindlichkeiten = zeigePayables
      ? verzugReport(eingangsrechnungen, {}).angereichert : [];
    // Aktueller Geldbestand (Kasse + Bank) aus den festgeschriebenen Buchungen → erlaubt eine
    // PROJEKTION (Bestand + Eingänge − Ausgänge) statt nur Eingänge-vs-Ausgänge.
    const geldbestandCent = geldbestand(buchungen, konten).gesamtCent;
    // Wählbares Zeitfenster (Setting liquiditaetHorizontTage, auf eine kuratierte Option geklemmt).
    const horizontTage = normalizeHorizont(s.liquiditaetHorizontTage);
    const v = liquiditaetsVorschau({ forderungen, verbindlichkeiten, horizontTage, geldbestandCent });
    if (!v.eingehendAnzahl && !v.ausgehendAnzahl) return null; // nichts bald fällig → kein Lärm
    // Verlauf/Tiefpunkt: der projizierte Saldo am Fenster-ENDE kann reichen, obwohl der
    // laufende Saldo zwischendurch ins Minus rutscht (Reihenfolge der Fälligkeiten). Der
    // Tiefpunkt macht genau diese sonst unsichtbare Delle sichtbar (node-getestet).
    const verlauf = liquiditaetsVerlauf({ forderungen, verbindlichkeiten, horizontTage, geldbestandCent });
    // Deckungslücke: rutscht der laufende Saldo zwischendurch unter die Schwelle, ist das der bis
    // dahin fehlende Betrag — auch dann, wenn der End-Saldo (und damit die Ampel) wieder positiv
    // ist. Die Schwelle ist die gewünschte Mindestreserve (Puffer); ohne Reserve = echte
    // Unterdeckung (Saldo < 0). Gerätelokal/verschlüsselt im Setting liquiditaetReserveCent.
    const reserveCent = normalizeReserveCent(s.liquiditaetReserveCent);
    const luecke = deckungsluecke(verlauf, { reserveCent });
    // Reichweite („Runway"): bis zu welchem Datum hält der laufende Saldo die Schwelle? Der
    // FRÜHESTE Engpass — die intuitive Antwort auf „reicht das Geld?". Nur aussagekräftig, wenn
    // es im Fenster überhaupt Ausgänge gibt (sonst kann der Saldo nicht unter die Schwelle
    // fallen → „reicht" wäre trivial). Der „heute schon unter Schwelle"-Fall (sofort) deckt
    // bereits die Ampel/Deckungslücke ab.
    const reichweite = liquiditaetsReichweite(verlauf, { reserveCent, heute });
    // Treiber: die größten einzelnen Posten hinter den Summen — beantwortet „woran liegt das?"
    // (welche Forderung lohnt sich einzutreiben, welche Verbindlichkeit steht groß an). Reine
    // Logik groessteFaellige (node-getestet), gefüttert aus denselben angereicherten Posten.
    const treiber = groessteFaellige({ forderungen, verbindlichkeiten, horizontTage });
    const ampel = liquiditaetsAmpel(v);
    const projCls = ampel === LIQUIDITAET_AMPEL.KRITISCH ? 'kpi-neg' : ampel === LIQUIDITAET_AMPEL.OK ? 'kpi-pos' : '';
    const kacheln = [];
    kacheln.push(kpi(t('dashboard.liquidityBalance'), formatEuro(v.geldbestandCent)));
    if (zeigeForderungen) kacheln.push(kpi(t('dashboard.liquidityIncoming'), formatEuro(v.eingehendCent), 'kpi-pos'));
    if (zeigePayables) kacheln.push(kpi(t('dashboard.liquidityOutgoing'), formatEuro(v.ausgehendCent)));
    if (zeigeForderungen && zeigePayables) kacheln.push(kpi(t('dashboard.liquidityNet'), formatEuro(v.nettoCent), v.nettoCent >= 0 ? 'kpi-pos' : 'kpi-neg'));
    kacheln.push(kpi(t('dashboard.liquidityProjected').replace('{tage}', String(v.horizontTage)), formatEuro(v.projiziertCent), projCls));
    // Umschalter für das Zeitfenster — persistiert das Setting und rendert das Dashboard neu.
    const horizontWahl = el('div', { class: 'segmented' }, LIQUIDITAET_HORIZONT_OPTIONEN.map((tage) =>
      el('button', {
        class: 'seg' + (tage === v.horizontTage ? ' active' : ''),
        text: t('dashboard.liquidityHorizonDays').replace('{tage}', String(tage)),
        onClick: async () => {
          if (tage === v.horizontTage) return;
          await updateSettings({ liquiditaetHorizontTage: tage });
          mountDashboard(host); // neu zeichnen mit dem gewählten Fenster
        },
      }),
    ));
    // Mindestreserve (Puffer): freier Euro-Betrag, unter den der laufende Saldo nicht fallen
    // soll. 0/leer = keine Reserve (Lücke warnt erst bei echtem Minus). Persistiert + neu zeichnen.
    const reserveInput = el('input', {
      type: 'text', inputmode: 'decimal', style: 'width:8rem',
      value: reserveCent > 0 ? formatCents(reserveCent) : '',
      placeholder: t('dashboard.liquidityReservePlaceholder'),
      onChange: async (e) => {
        const cent = normalizeReserveCent(parseEuroToCents(e.target.value));
        if (cent === reserveCent) return;
        await updateSettings({ liquiditaetReserveCent: cent });
        mountDashboard(host);
      },
    });
    return el('div', { class: 'card' }, [
      el('h2', { class: 'card-title', text: t('dashboard.liquidityTitle') }),
      el('p', { class: 'muted small', text: t('dashboard.liquidityHint').replace('{tage}', String(v.horizontTage)) }),
      el('div', { class: 'setting' }, [
        el('span', { class: 'muted small', text: t('dashboard.liquidityHorizonLabel') }),
        horizontWahl,
      ]),
      el('div', { class: 'setting' }, [
        el('span', { class: 'muted small', text: t('dashboard.liquidityReserveLabel') }),
        reserveInput,
      ]),
      el('div', { class: 'kpi-grid small-kpi' }, kacheln),
      ampel === LIQUIDITAET_AMPEL.KRITISCH
        ? el('p', { class: 'muted small', text: t('dashboard.liquidityWarnNegative') })
        : ampel === LIQUIDITAET_AMPEL.WARNUNG
          ? el('p', { class: 'muted small', text: t('dashboard.liquidityWarnTight') })
          : null,
      // Reichweite („Runway") als Klartext-Bilanz: „reicht über N Tage" bzw. „reicht bis {datum}".
      // Nur wenn es Ausgänge gibt (sonst kann das Geld nicht knapp werden) und der Bestand bekannt
      // ist; der „heute schon knapp"-Fall (sofort) bleibt der Ampel/Deckungslücke überlassen.
      (v.ausgehendAnzahl > 0 && reichweite.bekannt && !reichweite.sofort)
        ? (reichweite.reicht
            ? el('p', { class: 'muted small', text: t('dashboard.liquidityRunwayOk').replace('{tage}', String(v.horizontTage)) })
            : el('p', {
                class: reichweite.negativ ? 'small hint-error' : 'muted small',
                text: t('dashboard.liquidityRunwayUntil').replace('{datum}', reichweite.datum),
              }))
        : null,
      // Tiefpunkt-Hinweis nur, wenn der laufende Saldo zwischendurch UNTER den End-Saldo
      // fällt (sonst ist der Endwert bereits das Tiefste — keine neue Information).
      (verlauf.tiefpunktCent != null && verlauf.endeCent != null && verlauf.tiefpunktCent < verlauf.endeCent && verlauf.tiefpunktDatum)
        ? el('p', { class: 'muted small', text: t('dashboard.liquidityLowHint').replace('{datum}', verlauf.tiefpunktDatum).replace('{betrag}', formatEuro(verlauf.tiefpunktCent)) })
        : null,
      // Deckungslücke — der konkrete Engpass-Betrag + Stichdatum. Rutscht der Saldo echt ins
      // Minus (negativ), wird prominent gewarnt (hint-error); unterschreitet er „nur" die
      // gewünschte Mindestreserve (positiv, aber unter Puffer), genügt ein milderer Hinweis.
      // Ohne gesetzte Reserve greift die Lücke wie bisher erst bei echtem Minus.
      (luecke.unterdeckung && luecke.datum)
        ? el('p', {
            class: luecke.negativ ? 'small hint-error' : 'muted small',
            text: (luecke.reserveCent > 0
              ? t('dashboard.liquidityReserveGapHint')
                  .replace('{reserve}', formatEuro(luecke.reserveCent))
                  .replace('{datum}', luecke.datum)
                  .replace('{betrag}', formatEuro(luecke.lueckeCent))
              : t('dashboard.liquidityGapHint')
                  .replace('{datum}', luecke.datum)
                  .replace('{betrag}', formatEuro(luecke.lueckeCent))),
          })
        : null,
      // Treiber-Drill-down: die größten anstehenden Bewegungen, je Zeile Wer/Referenz/Datum
      // links, vorzeichenbehafteter Betrag rechts (Eingang +/grün, Ausgang −/rot). Reine Anzeige
      // über report-line (bestehendes Layout); bucht nichts.
      treiber.length
        ? el('div', {}, [
            el('p', { class: 'muted small', text: t('dashboard.liquidityDriversLabel') }),
            ...treiber.map((d) => {
              const wer = [d.name, d.referenz].filter(Boolean).join(' · ')
                || t(d.richtung === 'ein' ? 'dashboard.liquidityDriverIn' : 'dashboard.liquidityDriverOut');
              return el('div', { class: 'report-line' }, [
                el('span', { class: 'small', text: `${wer} · ${d.faelligAm}` }),
                el('span', {
                  class: d.richtung === 'ein' ? 'kpi-pos small' : 'kpi-neg small',
                  text: (d.richtung === 'ein' ? '+' : '−') + formatEuro(d.betragCent),
                }),
              ]);
            }),
          ])
        : null,
    ]);
  };

  mount(host, el('section', { class: 'view' }, [
    // Startseite ohne „Willkommen“ und ohne Werbesatz (Leitfaden § 4, Klaus 2026-10-28); das Geschäftsjahr steht in der Kopfleiste.
    el('div', { class: 'dash-head' }, [el('h1', { text: t('nav.dashboard') })]),
    betriebKacheln(),

    // R6/P2: USt-Zahllast-KPI nur bei USt-Ausweis; Kunden/Aufträge-KPIs nur, wenn die
    // jeweilige Ansicht im Nutzungskontext sichtbar ist (Privat blendet beide aus).
    el('div', { class: 'kpi-grid' }, [
      kpi(t('reports.surplus'), formatEuro(k.ueberschuss), k.ueberschuss >= 0 ? 'kpi-pos' : 'kpi-neg'),
      zeigeFeature(s, FEATURE.UMSATZSTEUER) ? kpi(t('reports.zahllast'), formatEuro(k.ustZahllast)) : null,
      kpi(t('reports.income'), formatEuro(k.ertrag)),
      kpi(t('reports.expense'), formatEuro(k.aufwand)),
    ]),

    el('div', { class: 'kpi-grid small-kpi' }, [
      kpi(t('dashboard.posted'), String(k.festgeschrieben)),
      kpi(t('dashboard.drafts'), String(k.entwuerfe)),
      kpi(t('nav.documents'), String(belege.length)),
      zeigeAnsicht(s, 'customers') ? kpi(t('nav.customers'), String(kunden.length)) : null,
      zeigeAnsicht(s, 'orders') ? kpi(t('nav.orders'), String(auftraege.length)) : null,
    ]),

    forderungKarte(),
    verzugKarte(),
    liquiditaetKarte(),

    MycelDivider(),

    el('div', { class: 'card' }, [
      el('div', { class: 'report-line' }, [
        el('span', { text: t('reports.audit') }),
        el('span', { class: audit.ok ? 'badge badge-ok' : 'badge badge-storno', text: (audit.ok ? t('reports.auditOk') : t('reports.auditFail')) + ` (${audit.count})` }),
      ]),
      getMandantId() ? el('div', { class: 'report-line' }, [
        el('span', { text: t('dashboard.mandant') }),
        el('code', { class: 'mono small', text: getMandantId() }),
      ]) : null,
    ]),

    // Knöpfe nur zu Ansichten, die der Modus zeigt (Privat: kein Journal, keine Auswertung).
    el('div', { class: 'btn-row' }, [
      zeigeAnsicht(s, 'journal') ? el('button', { class: 'btn btn-primary', text: t('journal.new'), onClick: () => navigate('journal') }) : null,
      el('button', { class: 'btn' + (zeigeAnsicht(s, 'journal') ? '' : ' btn-primary'), text: t('docs.quickEntry'), onClick: () => navigate('documents') }),
      zeigeAnsicht(s, 'reports') ? el('button', { class: 'btn', text: t('nav.reports'), onClick: () => navigate('reports') }) : null,
    ]),

    // Prominente Datensicherung (Schritt 3): Backup/Restore + Drag-and-drop —
    // Datendurabilität ist Pflicht-Feature #1, also gut sichtbar auf der Übersicht.
    datensicherungKarte(),
  ]));
}
