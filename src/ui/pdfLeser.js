// src/ui/pdfLeser.js — PDF-Leser als EIN senkrechtes Scrollband (Vorlage: Familienakte app/pdf-leser.tsx, Bausitzung L; Klaus 09.12.:
// „wie ein PDF-Reader … durchscrollen … nichts Überflüssiges“). Seiten groß, gezeichnet werden nur Seiten nahe der Sicht (flüssig bei
// 100+ Seiten). Kopf in EINER Zeile: Miniaturen · Wortsuche („3 von 17“, Enter = nächster, Treffer gelb) · „Seite [37] von 120“ ·
// „Springen …“ · Zoom − / + / Breite. Doppeltipp und Spreizen zoomen; Drehen je Seite um 90°. Unsichere Wörter der Texterkennung
// gelb unterstrichen: Tipp → Feld zum Ändern, ✓ (stimmt), × (zu); Zähler + „nächstes“ + „Alle als richtig“.
// Ohne Framework: der Aufrufer gibt Funktionen hinein (vorSeite, seitenZusatz, kopfZusatz, seitenKlasse) und ruft `auffrischen()`.
import { el } from './dom.js';

const ZOOM_MIN = 0.25, ZOOM_MAX = 3;
const klein = (t) => String(t).toLocaleLowerCase('de').normalize('NFC');

/** Wortsuche über die erkannten Zeilen aller Seiten (ohne Groß/Klein). Rein. */
export function suchen(seiten, wort) {
  const w = klein(String(wort || '').trim()); if (w.length < 2) return [];
  const out = [];
  seiten.forEach((s, i) => (s.zeilen || []).forEach((z, j) => { const t = klein(z.text); let k = t.indexOf(w); while (k >= 0) { out.push({ seite: i, zeile: j, start: k, laenge: w.length }); k = t.indexOf(w, k + w.length); } }));
  return out;
}
/** Rahmen eines Treffers in % der (ungedrehten) Seite. Rein. */
export function trefferRahmen(z, start, laenge) {
  const x = z.x ?? 4, w = z.w ?? 92, h = z.h ?? 2.4, n = Math.max(1, z.text.length);
  return { x: x + w * start / n, y: z.y, w: Math.max(1.2, w * laenge / n), h };
}
/** Rahmen in % auf eine um `grad` gedrehte Seite. Rein. */
export function gedreht(r, grad) {
  const d = ((grad % 360) + 360) % 360;
  if (d === 90) return { x: 100 - r.y - r.h, y: r.x, w: r.h, h: r.w };
  if (d === 180) return { x: 100 - r.x - r.w, y: 100 - r.y - r.h, w: r.w, h: r.h };
  if (d === 270) return { x: r.y, y: 100 - r.x - r.w, w: r.h, h: r.w };
  return r;
}
/** Alle unsicheren Wörter der Reihe nach. Rein. */
export const unsichereWoerter = (seiten) => seiten.flatMap((x, seite) => (x.zeilen || []).flatMap((z, zeile) => (z.unsicher || []).map((u) => ({ seite, zeile, s: u.s, l: u.l }))));
const gleich = (a, b) => !!a && a.seite === b.seite && a.zeile === b.zeile && a.s === b.s;
const pct = (r) => `left:${r.x}%;top:${r.y}%;width:${r.w}%;height:${r.h}%`;

/**
 * @param o {{ seiten: Array<{verhaeltnis:number, miniatur?:string, zeilen?:Array}>, zeichne:(i,c,breite,grad)=>Promise,
 *   drehung?:Object, onDrehen?:(i,grad)=>void, sprungmarken?:()=>Array<{text,seite}>, vorSeite?:(i)=>Node|null, seitenKlasse?:(i)=>string,
 *   seitenZusatz?:(i)=>Node|null, kopfZusatz?:()=>Node|null, onSeite?:(i)=>void, onWort?:(w, neu)=>void, onAlleRichtig?:()=>void }}
 */
export function pdfLeser(o) {
  const seiten = o.seiten, n = seiten.length, drehung = o.drehung || {};
  let zoom = null, jetzt = 0, wort = '', aktiv = 0, offen = null, treffer = [], leisteAuf = typeof window === 'undefined' || window.innerWidth > 700;
  const nah = new Set();
  const band = el('div', { class: 'pl-band', 'data-leser-band': '' });
  const leiste = el('nav', { class: 'pl-leiste', 'aria-label': 'Miniaturen', 'data-leser-miniaturen': '' });
  const zusatz = el('div', { class: 'pl-zusatz', 'data-leser-zusatz': '' });
  const pruefZeile = el('div', { class: 'pl-zusatz pl-pruefen', 'data-leser-unsicher-zeile': '' });
  const seitenEl = [], platzEl = [], canvasEl = [], ebeneEl = [], knopfEl = [], miniEl = [];
  const bandBreite = () => band.clientWidth || 800;
  const vorgabe = () => (bandBreite() >= 900 ? 0.55 : 1);
  const z = () => zoom ?? vorgabe();
  const dpr = () => Math.min(2, window.devicePixelRatio || 1);

  // ----- Kopf -----
  const suchFeld = el('input', { type: 'search', placeholder: 'Suchen', 'aria-label': 'Wort suchen', enterkeyhint: 'search', 'data-leser-suche': '', 'data-kein-mikro': '' });
  const trefferKnopf = el('button', { type: 'button', class: 'pl-trefferzahl', 'data-leser-treffer': '0', hidden: true, onClick: () => naechster(1) });
  const vorKnopf = el('button', { type: 'button', class: 'btn btn-ghost btn-sm', 'aria-label': 'Voriger Treffer', 'data-leser-voriger': '', text: '▲', hidden: true, onClick: () => naechster(-1) });
  const nachKnopf = el('button', { type: 'button', class: 'btn btn-ghost btn-sm', 'aria-label': 'Nächster Treffer', 'data-leser-naechster': '', text: '▼', hidden: true, onClick: () => naechster(1) });
  const seiteFeld = el('input', { inputmode: 'numeric', value: '1', 'aria-label': 'Seite springen', 'data-leser-seite': '', 'data-kein-mikro': '' });
  const marken = el('select', { class: 'pl-marken', 'aria-label': 'Springen zu', 'data-leser-marke': '' });
  const kopf = el('div', { class: 'pl-kopf', role: 'toolbar', 'aria-label': 'Seiten' }, [
    el('button', { type: 'button', class: 'btn btn-ghost btn-sm', 'aria-pressed': String(leisteAuf), 'aria-label': 'Miniaturen', title: 'Miniaturen', text: '▦', 'data-leser-leiste': '',
      onClick: (e) => { leisteAuf = !leisteAuf; e.currentTarget.setAttribute('aria-pressed', String(leisteAuf)); leiste.hidden = !leisteAuf; } }),
    el('label', { class: 'pl-suche' }, [suchFeld]), trefferKnopf, vorKnopf, nachKnopf,
    el('label', { class: 'pl-seitenfeld' }, [el('span', { class: 'pl-wort', text: 'Seite ' }), seiteFeld, el('span', { class: 'pl-wort', text: ' von ' }), el('span', { text: String(n) })]),
    marken,
    el('span', { class: 'pl-zoom' }, [
      el('button', { type: 'button', class: 'btn btn-ghost btn-sm', 'aria-label': 'Kleiner', text: '−', 'data-leser-kleiner': '', onClick: () => zoomSetzen(z() / 1.25) }),
      el('button', { type: 'button', class: 'btn btn-ghost btn-sm', 'aria-label': 'Größer', text: '+', 'data-leser-groesser': '', onClick: () => zoomSetzen(z() * 1.25) }),
      el('button', { type: 'button', class: 'btn btn-ghost btn-sm', 'aria-label': 'An Breite anpassen', title: 'An Breite anpassen', text: '↔', 'data-leser-breite': '', onClick: () => zoomSetzen(1) }),
    ]),
  ]);
  leiste.hidden = !leisteAuf;
  suchFeld.addEventListener('input', () => { wort = suchFeld.value; aktiv = 0; trefferNeu(); if (treffer.length) zeigeTreffer(0); });
  suchFeld.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); naechster(e.shiftKey ? -1 : 1); } });
  seiteFeld.addEventListener('focus', () => seiteFeld.select());
  seiteFeld.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const k = Number(seiteFeld.value.replace(/\D/g, '')); if (k >= 1) zuSeite(k - 1); seiteFeld.blur(); } });
  seiteFeld.addEventListener('blur', () => { seiteFeld.value = String(jetzt + 1); });
  marken.addEventListener('change', () => { if (marken.value !== '') zuSeite(Number(marken.value)); marken.value = ''; });

  // ----- Seiten -----
  for (let i = 0; i < n; i++) {
    const c = el('canvas', { 'aria-hidden': 'true' }); canvasEl[i] = c;
    const ebene = el('div', { class: 'pl-ebene' }); ebeneEl[i] = ebene;
    const kn = el('div', { class: 'pl-knoepfe' }); knopfEl[i] = kn;
    const sec = el('section', { class: 'pl-seite', 'data-leser-seite-nr': String(i), 'aria-label': `Seite ${i + 1} von ${n}` }, [
      seiten[i].miniatur ? el('img', { class: 'pl-vorbild', src: seiten[i].miniatur, alt: '' }) : null, c, ebene, el('span', { class: 'pl-nr', 'aria-hidden': 'true', text: String(i + 1) }), kn]);
    seitenEl[i] = sec;
    platzEl[i] = el('div', { class: 'pl-platz' }, [el('div', { class: 'pl-vor' }), sec]);
    band.appendChild(platzEl[i]);
    miniEl[i] = el('button', { type: 'button', 'aria-label': `Seite ${i + 1}`, 'data-leser-miniatur': String(i), onClick: () => zuSeite(i) },
      [seiten[i].miniatur ? el('img', { src: seiten[i].miniatur, alt: '', loading: 'lazy' }) : el('span'), el('small', { text: String(i + 1) })]);
    leiste.appendChild(miniEl[i]);
  }
  const wurzel = el('div', { class: 'pdf-leser', 'data-pdf-leser': '' }, [kopf, zusatz, pruefZeile, el('div', { class: 'pl-koerper' }, [leiste, band])]);

  // Größe und Zeichnen
  let zeichneZeit = null;
  function masse() {
    const b = Math.round(bandBreite() * z());
    for (let i = 0; i < n; i++) {
      const d = ((drehung[i] || 0) % 360 + 360) % 360; const v = d % 180 ? 1 / seiten[i].verhaeltnis : seiten[i].verhaeltnis;
      seitenEl[i].style.width = b + 'px'; seitenEl[i].style.height = Math.round(b * v) + 'px';
      const bild = seitenEl[i].querySelector('.pl-vorbild'); if (bild) bild.style.transform = d ? `rotate(${d}deg) scale(${d % 180 ? seiten[i].verhaeltnis : 1})` : '';
      if (miniEl[i].querySelector('img')) miniEl[i].querySelector('img').style.transform = d ? `rotate(${d}deg)` : '';
    }
    clearTimeout(zeichneZeit); zeichneZeit = setTimeout(() => { for (const i of nah) zeichnen(i, true); }, 180);
  }
  const gezeichnet = new Map(); // i → "breite|grad"
  function zeichnen(i, neu = false) {
    const c = canvasEl[i], d = ((drehung[i] || 0) % 360 + 360) % 360;
    const breite = Math.min(2400, Math.round(bandBreite() * z() * dpr()));
    const k = breite + '|' + d; if (!neu && gezeichnet.get(i) === k) return; gezeichnet.set(i, k);
    o.zeichne(i, c, breite, d).then(() => { if (gezeichnet.get(i) === k) c.classList.add('fertig'); }).catch(() => undefined);
  }
  function freigeben(i) { const c = canvasEl[i]; c.width = c.height = 0; c.classList.remove('fertig'); gezeichnet.delete(i); }
  let io = null;
  if (typeof IntersectionObserver !== 'undefined') {
    io = new IntersectionObserver((e) => { for (const x of e) { const i = Number(x.target.dataset.leserSeiteNr); if (x.isIntersecting) { nah.add(i); zeichnen(i); } else { nah.delete(i); freigeben(i); } } }, { root: band, rootMargin: '150% 0px' });
    seitenEl.forEach((s) => io.observe(s));
  }
  let rechne = 0;
  band.addEventListener('scroll', () => {
    if (rechne) return;
    rechne = requestAnimationFrame(() => {
      rechne = 0; const oben = band.scrollTop + band.clientHeight * 0.3; let i = 0;
      for (let k = 0; k < n; k++) { if (platzEl[k].offsetTop + seitenEl[k].offsetTop - platzEl[0].offsetTop <= oben) i = k; else break; }
      if (i !== jetzt) { jetzt = i; seiteFeld.value = String(i + 1); miniEl.forEach((m, k) => m.classList.toggle('jetzt', k === i)); o.onSeite?.(i); }
    });
  });
  function obenVon(i) { return seitenEl[i].offsetTop + platzEl[i].offsetTop - platzEl[0].offsetTop; }
  function zuSeite(i, versatz = 0) {
    i = Math.max(0, Math.min(n - 1, i));
    band.scrollTo({ top: Math.max(0, obenVon(i) - 8 + versatz), behavior: 'auto' });
    jetzt = i; seiteFeld.value = String(i + 1); o.onSeite?.(i);
  }
  function zoomSetzen(neu) { zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, Math.round(neu * 100) / 100)); const s = jetzt; masse(); zuSeite(s); }
  const doppel = () => zoomSetzen(z() > vorgabe() * 1.3 ? vorgabe() : Math.min(ZOOM_MAX, vorgabe() * 2));
  band.addEventListener('dblclick', (e) => { if (e.target.closest('button,input,select,a,label,form')) return; doppel(); });
  const finger = new Map(); let spreiz = null, tipp = 0;
  const abstand = () => { const p = [...finger.values()]; return p.length < 2 ? 0 : Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y); };
  band.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch') return; finger.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (finger.size === 2) spreiz = { d: abstand(), z: z() }; });
  band.addEventListener('pointermove', (e) => { if (!finger.has(e.pointerId)) return; finger.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (spreiz && spreiz.d > 0) { zoom = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, spreiz.z * abstand() / spreiz.d)); masse(); } });
  const hoch = (e) => { if (e.pointerType !== 'touch') return; finger.delete(e.pointerId); if (finger.size < 2) { if (!spreiz && !e.target.closest('button,input,select,a,label,form')) { const t = Date.now(); if (t - tipp < 320) { doppel(); tipp = 0; } else tipp = t; } if (!finger.size) spreiz = null; } };
  band.addEventListener('pointerup', hoch); band.addEventListener('pointercancel', (e) => { finger.delete(e.pointerId); if (!finger.size) spreiz = null; });

  // ----- Suche -----
  function trefferNeu() {
    treffer = suchen(seiten, wort);
    const an = wort.trim().length >= 2;
    trefferKnopf.hidden = !an; trefferKnopf.dataset.leserTreffer = String(treffer.length);
    trefferKnopf.textContent = treffer.length ? `${aktiv + 1} von ${treffer.length}` : '0 Treffer';
    vorKnopf.hidden = nachKnopf.hidden = treffer.length < 2;
    ebenen();
  }
  function zeigeTreffer(k) {
    const t = treffer[k]; if (!t) return; const zl = seiten[t.seite].zeilen?.[t.zeile]; if (!zl) return;
    const r = gedreht(trefferRahmen(zl, t.start, t.laenge), drehung[t.seite] || 0);
    zuSeite(t.seite, seitenEl[t.seite].clientHeight * r.y / 100 - band.clientHeight * 0.3);
  }
  function naechster(r) { if (!treffer.length) return; aktiv = (aktiv + r + treffer.length) % treffer.length; trefferNeu(); zeigeTreffer(aktiv); }

  // ----- Ebenen: Treffer, unsichere Wörter, Wortfeld -----
  function ebenen() {
    const unsichere = o.onWort ? unsichereWoerter(seiten) : [];
    for (let i = 0; i < n; i++) {
      const s = seiten[i], d = drehung[i] || 0, kinder = [];
      treffer.forEach((t, k) => { if (t.seite !== i) return; const zl = s.zeilen?.[t.zeile]; if (!zl) return;
        kinder.push(el('mark', { class: 'pl-treffer' + (k === aktiv ? ' aktiv' : ''), style: pct(gedreht(trefferRahmen(zl, t.start, t.laenge), d)), 'data-leser-markierung': k === aktiv ? 'aktiv' : 'treffer' })); });
      if (o.onWort) (s.zeilen || []).forEach((zl, j) => (zl.unsicher || []).forEach((u) => {
        const w = { seite: i, zeile: j, s: u.s, l: u.l };
        kinder.push(el('button', { type: 'button', class: 'pl-unsicher' + (gleich(offen, w) ? ' offen' : ''), style: pct(gedreht(trefferRahmen(zl, u.s, u.l), d)),
          'aria-label': `Unsicher erkannt: ${zl.text.slice(u.s, u.s + u.l)} – prüfen`, 'data-leser-unsicher': `${i}-${j}-${u.s}`, onClick: () => wortOeffnen(w) }));
      }));
      if (offen && offen.seite === i) {
        const zl = s.zeilen?.[offen.zeile];
        if (zl) {
          const r = gedreht(trefferRahmen(zl, offen.s, offen.l), d), alt = zl.text.slice(offen.s, offen.s + offen.l);
          const feld = el('input', { value: alt, 'aria-label': 'Erkanntes Wort', 'data-leser-wort': '', 'data-kein-mikro': '' });
          const f = el('form', { class: 'pl-wortfeld', style: `left:${Math.min(r.x, 60)}%;top:${Math.min(r.y + r.h + 0.5, 90)}%`, 'data-leser-wortfeld': '',
            onSubmit: (e) => { e.preventDefault(); const v = feld.value.trim(); wortFertig(v && v !== alt ? v : null); } }, [
            feld,
            el('button', { type: 'submit', class: 'btn btn-sm', 'aria-label': 'Stimmt', title: 'Stimmt (mit Änderung übernehmen)', text: '✓', 'data-leser-wort-stimmt': '' }),
            el('button', { type: 'button', class: 'btn btn-ghost btn-sm', 'aria-label': 'Schließen', text: '×', 'data-leser-wort-zu': '', onClick: () => { offen = null; ebenen(); } }),
          ]);
          kinder.push(f); setTimeout(() => feld.focus(), 0);
        }
      }
      ebeneEl[i].replaceChildren(...kinder);
    }
    pruefZeile.hidden = !unsichere.length;
    pruefZeile.replaceChildren(...(unsichere.length ? [
      el('span', { 'data-leser-unsicher-zahl': String(unsichere.length), text: `${unsichere.length} ${unsichere.length === 1 ? 'unsicheres Wort' : 'unsichere Wörter'}` }),
      el('button', { type: 'button', class: 'text-link', 'data-leser-unsicher-naechstes': '', text: 'nächstes', onClick: () => naechstesUnsicheres() }),
      o.onAlleRichtig ? el('button', { type: 'button', class: 'text-link', 'data-leser-alle-richtig': '', text: 'Alle als richtig', onClick: () => { offen = null; o.onAlleRichtig(); ebenen(); } }) : null,
    ] : []));
  }
  function wortOeffnen(w) { offen = w; ebenen(); }
  function wortFertig(neu) { const w = offen; offen = null; if (w && o.onWort) o.onWort(w, neu); ebenen(); }
  function naechstesUnsicheres() {
    const u = unsichereWoerter(seiten); if (!u.length) return;
    const k = offen ? u.findIndex((w) => gleich(offen, w)) : -1;
    const w = k >= 0 ? u[(k + 1) % u.length] : u.find((x) => x.seite >= jetzt) || u[0];
    const zl = seiten[w.seite].zeilen?.[w.zeile];
    if (zl) { const r = gedreht(trefferRahmen(zl, w.s, w.l), drehung[w.seite] || 0); zuSeite(w.seite, seitenEl[w.seite].clientHeight * r.y / 100 - band.clientHeight * 0.3); }
    wortOeffnen(w);
  }

  /** Spalte, Klassen, Zusatzknöpfe und Kopf neu (nach Schnitt/Weglassen/Drehen) – Seitenbilder bleiben. */
  function auffrischen() {
    for (let i = 0; i < n; i++) {
      const vor = o.vorSeite ? o.vorSeite(i) : null; platzEl[i].firstChild.replaceChildren(...(vor ? [vor] : []));
      seitenEl[i].className = 'pl-seite ' + (o.seitenKlasse?.(i) || '');
      miniEl[i].className = (i === jetzt ? 'jetzt ' : '') + (o.seitenKlasse?.(i) || '');
      const zus = o.seitenZusatz ? o.seitenZusatz(i) : null;
      knopfEl[i].replaceChildren(...[o.onDrehen ? el('button', { type: 'button', class: 'btn btn-ghost btn-sm', 'aria-label': `Seite ${i + 1} drehen`, title: 'Um 90° drehen', text: '↻', 'data-leser-drehen': String(i),
        onClick: () => { const d = ((drehung[i] || 0) + 90) % 360; o.onDrehen(i, d); masse(); zeichnen(i, true); ebenen(); } }) : null, zus].filter(Boolean));
    }
    const m = o.sprungmarken ? o.sprungmarken() : [];
    marken.hidden = m.length < 2;
    marken.replaceChildren(el('option', { value: '', text: 'Springen …' }), ...m.map((x) => el('option', { value: String(x.seite), text: x.text })));
    zusatz.replaceChildren(...[o.kopfZusatz ? o.kopfZusatz() : null].filter(Boolean));
    ebenen();
  }
  if (typeof ResizeObserver !== 'undefined') { let alt = 0; new ResizeObserver(() => { const b = bandBreite(); if (Math.abs(b - alt) > 4) { alt = b; masse(); } }).observe(band); }
  setTimeout(() => { masse(); auffrischen(); }, 0);
  return { element: wurzel, zuSeite, auffrischen, ebenen, jetzt: () => jetzt, schliessen: () => { io?.disconnect(); for (let i = 0; i < n; i++) freigeben(i); } };
}
