// Aus lausiklauskn-png/Private-Akte (src/haushalt/rechnen.ts, src/haushalt/gleich.ts, src/haushalt/gleich-akte.ts, src/abgleich.ts). Nie von Hand ändern, nur über tools/portemonnaie-nachziehen.mjs.
// ---------- src/haushalt/rechnen.ts ----------
const RECHNEN = (() => {
/** Haushaltsbuch, Rechenteil (Runde 1, 24.12.2026). Rein: ohne Tresor, ohne Oberfläche, ohne App-Namen – später unverändert für die Familienakte.
 *  Cent mit Vorzeichen (+ rein, − raus), Tage „JJJJ-MM-TT“, Monate „JJJJ-MM“.
 *
 *  Kontostand = letzter ANKER (eingegebener oder vom Auszug bestätigter Stand) plus alles, was danach dazukam. Ein neuer Anker ändert nichts an den
 *  Buchungen; was sich nicht erklären lässt, ist „nicht zugeordnet“ und wird von selbst kleiner, wenn man die fehlenden Buchungen nachträgt. */
const BAR = "bar";





                                                   



                                              
                              
                                              



                                                                                             


const FAECHER_START         = [
  { id: "lebensmittel", name: "Lebensmittel" }, { id: "haushalt", name: "Haushalt & Drogerie" }, { id: "wohnen", name: "Wohnen & Energie" },
  { id: "vertraege", name: "Verträge & Versicherungen" }, { id: "auto", name: "Auto & Fahrten" }, { id: "gesundheit", name: "Gesundheit" },
  { id: "kleidung", name: "Kleidung" }, { id: "freizeit", name: "Freizeit & Essen gehen" }, { id: "anschaffungen", name: "Anschaffungen" }, { id: "sonstiges", name: "Sonstiges" },
];
const SONSTIGES = "sonstiges";

// ---------- Tage ----------
const zwei = (n        ) => String(n).padStart(2, "0");
const monatVon = (tag        ) => tag.slice(0, 7);
const monatPlus = (m        , n        ) => { const i = Number(m.slice(0, 4)) * 12 + Number(m.slice(5, 7)) - 1 + n; return `${Math.floor(i / 12)}-${zwei(((i % 12) + 12) % 12 + 1)}`; };
const letzterTag = (m        ) => `${m}-${zwei(new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0)).getUTCDate())}`;
const tagPlus = (tag        , n        ) => { const d = new Date(`${tag}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const tageZwischen = (a        , b        ) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
const istTag = (t         )              => typeof t === "string" && /^\d{4}-\d{2}-\d{2}$/.test(t) && !Number.isNaN(Date.parse(`${t}T12:00:00Z`)) && new Date(`${t}T12:00:00Z`).toISOString().slice(0, 10) === t;
/** Tag im Monat; den 31. gibt es im Februar nicht – dann der letzte Tag. */
const tagIm = (m        , tag        ) => { const l = letzterTag(m); return `${m}-${zwei(Math.min(Math.max(1, tag), Number(l.slice(8))))}`; };

// ---------- Stand ----------
const ankerFolge = (a         ) => [...a].sort((x, y) => x.am.localeCompare(y.am) || x.zeit.localeCompare(y.zeit));
/** Kommt diese Buchung zu diesem Stand noch dazu? Am selben Tag zählt, was danach eingetragen wurde. Eine vorgemerkte Kartenzahlung fehlt im Auszug noch. */
function zaehltNach(b                                                        , a       )          {
  const am = (a.auszug && b.gebucht) || b.am;
  if (am !== a.am) return am > a.am || (!!a.auszug && b.stand === "vorgemerkt" && b.am >= tagPlus(a.am, -10));
  return b.angelegt > a.zeit || (!!a.auszug && b.stand === "vorgemerkt");
}
const summe = (l           ) => l.reduce((s, b) => s + b.cent, 0);
/** Stand eines Orts am Ende des Tages `bis`. Ohne Anker (Bestand von vor 0.9.69): `start` plus alles, wie bisher. */
function standAm(alle           , wo        , anker         , bis        , start = 0)         {
  const eigene = alle.filter((b) => b.wo === wo), folge = ankerFolge(anker);
  if (!folge.length) return start + summe(eigene.filter((b) => b.am <= bis));
  const a = folge.filter((x) => x.am <= bis).pop();
  if (a) return a.cent + summe(eigene.filter((b) => b.am <= bis && zaehltNach(b, a)));
  // vor dem ersten Anker: rückwärts gerechnet
  return folge[0].cent - summe(eigene.filter((b) => b.am > bis && !zaehltNach(b, folge[0])));
}
/** Je nachgetragenem Stand der Rest, den keine Buchung erklärt. Der erste Anker ist der Start und erklärt sich selbst. */
function nichtZugeordnet(alle           , wo        , anker         , start                = null)                                      {
  const eigene = alle.filter((b) => b.wo === wo), folge = ankerFolge(anker), aus                                      = [];
  folge.forEach((a, i) => {
    if (!i && start === null) return;
    const vorher = i ? folge[i - 1] : null;
    const erklaert = (vorher ? vorher.cent : start ) + summe(eigene.filter((b) => (!vorher || zaehltNach(b, vorher)) && !zaehltNach(b, a)));
    if (a.cent !== erklaert) aus.push({ am: a.am, cent: a.cent - erklaert });
  });
  return aus;
}

// ---------- Regelmäßig ----------
/** Fällige Tage einer Regel in (nach, bis] – `nach` selbst nicht: was am Tag des Eintragens fällig ist, steckt im geschätzten Stand. */
function faellig(r       , nach        , bis        )           {
  const aus           = [], von = nach > r.ab ? nach : r.ab, ende = r.bis && r.bis < bis ? r.bis : bis;
  for (let m = monatVon(von); m <= monatVon(ende); m = monatPlus(m, 1)) {
    if (r.takt > 1 && ((Number(m.slice(5, 7)) - (r.monat || 1)) % r.takt + r.takt) % r.takt) continue;
    const t = tagIm(m, r.tag); if (t > von && t <= ende) aus.push(t);
  }
  return aus;
}
const regelSchluessel = (id        , tag        ) => `${id}:${monatVon(tag)}`;
/** Buchungen aus „Regelmäßig“ bis `heute`, Stand „geschätzt“. Ersetzte (`regel` an einer echten Buchung) und weggenommene (`weg`) fehlen. */
function erzeugen(regeln         , echte           , weg                     , heute        )            {
  const ersetzt = new Set(echte.map((b) => b.regel).filter(Boolean)            );
  return regeln.flatMap((r) => faellig(r, r.ab, heute).filter((t) => !ersetzt.has(regelSchluessel(r.id, t)) && !weg.has(regelSchluessel(r.id, t)))
    .map((t) => ({ id: `regel:${regelSchluessel(r.id, t)}`, wo: r.wo, am: t, cent: r.cent, titel: r.name, gegen: "", angelegt: `${t}T00:00:00.000Z`, stand: "geschaetzt"         , fach: r.fach, regel: regelSchluessel(r.id, t), erzeugt: true })));
}
/** Was in diesem Monat noch kommt (nur Anzeige, nie im Stand). */
function erwartet(regeln         , echte           , weg                     , heute        , monat        ) {
  const ersetzt = new Set(echte.map((b) => b.regel).filter(Boolean)            );
  return regeln.flatMap((r) => faellig(r, heute, letzterTag(monat)).filter((t) => monatVon(t) === monat && !ersetzt.has(regelSchluessel(r.id, t)) && !weg.has(regelSchluessel(r.id, t)))
    .map((t) => ({ regel: r.id, am: t, name: r.name, cent: r.cent }))).sort((a, b) => a.am.localeCompare(b.am));
}
/** Anteil im Monat: Jährliches durch zwölf. */
const jeMonat = (r                              ) => Math.round(r.cent / r.takt);

/** Ab wann gilt eine geänderte Regel, damit jeder Monat genau einmal zählt? War sie diesen Monat schon dran (oder ist schon bezahlt), ab dem nächsten; sonst noch in diesem. */
function regelAb(alt       , echte           , weg                  , heute        )         {
  const jetzt = monatVon(heute), dran = [...faellig(alt, alt.ab, heute).map(monatVon), ...[...echte.map((b) => b.regel || ""), ...weg].filter((s) => s.startsWith(`${alt.id}:`)).map((s) => s.slice(-7))].filter((m) => m >= jetzt).sort().pop();
  const ab = letzterTag(dran || monatPlus(jetzt, -1)); return ab > alt.ab ? ab : alt.ab;
}

// ---------- Fächer und Monat ----------
/** Zusammengelegte Fächer führen auf ihr Ziel; Unbekanntes ist „Sonstiges“. */
function fachZiel(faecher        , id                    )         {
  let f = faecher.find((x) => x.id === id);
  for (let i = 0; f && f.ziel && i < 20; i++) f = faecher.find((x) => x.id === f .ziel);
  return f && !f.ziel ? f.id : SONSTIGES;
}
function monatsBlick(alle           , faecher        , monat        , fachVon                                    ) {
  const im = alle.filter((b) => monatVon(b.am) === monat && !b.umbuchung), je                                              = {};
  for (const f of faecher) if (!f.ziel) je[f.id] = { cent: 0, n: 0 };
  let ein = 0, aus = 0;
  for (const b of im) {
    if (b.cent > 0) { ein += b.cent; continue; }
    aus -= b.cent; const f = fachZiel(faecher, fachVon(b)); je[f] = je[f] || { cent: 0, n: 0 }; je[f].cent -= b.cent; je[f].n++;
  }
  return { ein, aus, uebrig: ein - aus, faecher: je };
}

// ---------- Abgleich mit dem Kontoauszug ----------

const FUELL = new Set("gmbh mbh ohg gbr und der die das von fuer für kartenzahlung karte girocard visa mastercard debit lastschrift basislastschrift sepa einkauf ausgabe einnahme gutschrift ueberweisung überweisung dauerauftrag markt filiale sagt danke de eu www com zahlung abschlag beitrag rechnung ag kg se co eg ev ug am im an in zu ab ga ec st nr ta vn bic iban ref".split(" "));
const woerter = (t        ) => t.toLocaleLowerCase("de").normalize("NFC").split(/[^\p{L}\p{N}&]+/u).map((w) => w.replace(/^&+|&+$/g, "")).filter((w) => w.length >= 2 && !/^\d+$/.test(w) && !FUELL.has(w));
// Auch „dm“, „H&M“, „o2“ sind Namen: zwei Zeichen reichen, gleich sein müssen sie dann ganz.
/** Klingt nach demselben Laden/Empfänger: ein Wort gleich oder ein Anfang des anderen (Bank-Texte sind oft abgeschnitten), ab vier Buchstaben. */
function aehnlich(a        , b        )          {
  const x = woerter(a), y = woerter(b);
  return x.some((p) => y.some((q) => p === q || (Math.min(p.length, q.length) >= 4 && (p.startsWith(q) || q.startsWith(p)))));
}
/** Sagt der Titel überhaupt, worum es geht? „Ausgabe“, „Einkauf“, „Kartenzahlung“ passen zu jedem Laden. */
const nichtssagend = (t        ) => !woerter(t).length;

/** Welche Zeile des Auszugs ist eine Buchung, die schon dasteht (von Hand, vom Bon, geschätzt)? Jede Zeile und jede Buchung höchstens einmal.
 *  `sicher` = zusammenführen; sonst fragt die App. Passt der Name nicht, wird nie still zusammengeführt. */
function abgleichen(umsaetze          , offene           )         {
  const alle                                 = [];
  umsaetze.forEach((u, i) => {
    const text = `${u.gegen} ${u.titel}`;
    for (const b of offene) {
      if (Math.sign(b.cent) !== Math.sign(u.cent)) continue;
      const tage = tageZwischen(b.am, u.am), gleich = b.cent === u.cent, holen = !!u.umbuchung && !!b.umbuchung, name = holen || aehnlich(`${b.gegen} ${b.titel}`, text);
      if (b.erzeugt) {
        if (Math.abs(tage) > 10) continue;
        if (!(name && Math.abs(b.cent - u.cent) <= Math.abs(b.cent) * 0.5) && !(gleich && Math.abs(tage) <= 5)) continue;
        alle.push({ umsatz: i, buchung: b.id, sicher: name, wert: (name ? 100 : 0) + (gleich ? 50 : 0) - Math.abs(tage) });
      } else {
        if (!gleich || tage < -1 || tage > 10) continue;
        const sicher = !!u.umbuchung === !!b.umbuchung && (name || nichtssagend(`${b.gegen} ${b.titel}`)); // Abheben und Ausgabe sind nie still dasselbe
        alle.push({ umsatz: i, buchung: b.id, sicher, wert: (name ? 100 : sicher ? 60 : 0) + 50 - Math.abs(tage) });
      }
    }
  });
  const u = new Set        (), v = new Set        (), aus         = [];
  for (const p of alle.sort((a, b) => b.wert - a.wert || a.umsatz - b.umsatz)) { if (u.has(p.umsatz) || v.has(p.buchung)) continue; u.add(p.umsatz); v.add(p.buchung); aus.push({ umsatz: p.umsatz, buchung: p.buchung, sicher: p.sicher }); }
  return aus;
}
/** Welche Zeilen einer Datei sind neu? Gezählt wird je Schlüssel: zwei gleiche Einkäufe am selben Tag bleiben zwei, dieselbe Datei noch einmal bringt nichts.
 *  `gegen` (Empfänger) entscheidet mit: viele Banken schreiben bei jeder Karte denselben Zweck. Gleich zuerst, dann gleicher Anfang oder leer (jedes Format schreibt ihn anders); zwei verschiedene Läden bleiben zwei, auch am selben Ort. */
function neueZeilen(schluessel          , vorhandene          , gegen           = [], gegenDa           = [])           {
  const frei = new Set(vorhandene.keys()), alt = new Set        (), anfang = (p        , q        ) => { const x = woerter(p)[0], y = woerter(q)[0]; return !!x && !!y && (x.startsWith(y) || y.startsWith(x)); }, norm = (t         ) => (t || "").toLocaleLowerCase("de").replace(/[^\p{L}\p{N}]/gu, "");
  for (const genau of [true, false]) schluessel.forEach((s, i) => { if (alt.has(i)) return;
    for (const j of frei) { if (vorhandene[j] !== s) continue; const a = norm(gegen[i]), b = norm(gegenDa[j]);
      if (genau ? a === b : !a || !b || a.startsWith(b) || b.startsWith(a) || anfang(gegen[i], gegenDa[j])) { frei.delete(j); alt.add(i); break; } } });
  return schluessel.flatMap((_, i) => (alt.has(i) ? [] : [i]));
}
return { BAR, FAECHER_START, SONSTIGES, monatVon, monatPlus, letzterTag, tagPlus, tageZwischen, istTag, tagIm, zaehltNach, standAm, nichtZugeordnet, faellig, regelSchluessel, erzeugen, erwartet, jeMonat, regelAb, fachZiel, monatsBlick, woerter, aehnlich, abgleichen, neueZeilen };
})();
// ---------- src/haushalt/gleich.ts ----------
const GLEICH = (() => {
/** Abgleich zweier Geräte, Rechenteil (0.9.75, Klaus 29.12.2026: „Mach mit dem Abgleich Handy und Tablet weiter“). Rein: ohne Netz, ohne Tresor, ohne App-Namen.
 *
 *  Beide Geräte führen dasselbe Buch als „Dinge“ (eine Buchung, ein Konto, ein Fach …) mit Feldern. Zu jedem Feld gehört, wann und auf welchem Gerät es zuletzt gesetzt wurde. Zusammengeführt
 *  wird Feld für Feld, das jüngere gewinnt – so bleibt das Fach vom Tablet und der Bon vom Handy an derselben Buchung. Die Reihenfolge ist egal, zweimal schadet nie: am Ende steht auf beiden
 *  Geräten dasselbe. Es gibt keine Päckchen, die verloren gehen könnten: jedes Gerät hat immer das ganze Buch. */



/** Wie die Dinge auf diesem Gerät gerade aussehen. */


/** Gleicher Inhalt ergibt immer denselben Text, egal in welcher Reihenfolge die Felder entstanden. */
const fest = (w         )         => w === undefined || w === null ? "null" : Array.isArray(w) ? `[${w.map(fest).join(",")}]` : typeof w === "object" ? `{${Object.keys(w          ).filter((k) => (w                           )[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${fest((w                           )[k])}`).join(",")}}` : JSON.stringify(w);
const leer = (w         ) => w === undefined || w === null;

/** Was hier seit dem letzten Mal geändert wurde, bekommt einen Zeitstempel. Wer eine Änderung schon gesehen hat und danach etwas anderes einträgt, ist immer der Jüngere – auch wenn seine Uhr nachgeht.
 *  `ganz(ding)`: fehlende Felder gelten als gelöscht. Dinge, die ganz fehlen, sagen nichts aus (ein geleerter Speicher löscht nie das andere Gerät). */
function merken(heft      , flach       , geraet        , zeit                          )         {
  let n = 0;
  for (const [id, neu] of Object.entries(flach)) { const alt = (heft[id] = heft[id] || {});
    for (const f of new Set([...Object.keys(alt), ...Object.keys(neu)])) { const a = alt[f], w = leer(neu[f]) ? null : neu[f]; if (fest(a ? a[0] : null) === fest(w)) continue; alt[f] = [structuredClone(w), Math.max(zeit(id), a ? a[1] + 1 : 0), geraet]; n++; } }
  return n;
}
const juenger = (a      , b      ) => a[1] !== b[1] ? a[1] > b[1] : a[2] !== b[2] ? a[2] > b[2] : fest(a[0]) > fest(b[0]);
/** Das Heft des anderen Geräts dazunehmen. */
function mischen(heft      , fern      )         {
  let n = 0;
  for (const [id, d] of Object.entries(fern)) { if (!d || typeof d !== "object") continue; const hier = (heft[id] = heft[id] || {}); for (const [f, x] of Object.entries(d)) if (Array.isArray(x) && Number.isFinite(x[1]) && typeof x[2] === "string" && (!hier[f] || juenger(x, hier[f]))) { hier[f] = [x[0] ?? null, x[1], x[2]]; n++; } }
  return n;
}
const wert = (d                  , f        )          => d?.[f]?.[0] ?? undefined;
const offenAus = (d      )                          => Object.fromEntries(Object.entries(d).filter(([, x]) => !leer(x[0])).map(([f, x]) => [f, x[0]]));

// ---------- Buchungen, die beide Geräte für sich angelegt haben ----------

const tageZw = (a         , b         ) => Math.abs(Math.round((Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) / 86400000));
const laden = (t         ) => String(t ?? "").toLocaleLowerCase("de").replace(/[^\p{L}\d]+/gu, " ").trim();
const HALBE_STUNDE = 1800000;
/** In welcher Buchung eine andere aufgegangen ist, auch über mehrere Schritte. */
function wurzel(heft      , id        )         { const da = new Set        (); let x = id; for (;;) { const n = wert(heft[x], "_weg") ? String(wert(heft[x], "_in") || "") : ""; if (!n || !heft[n] || da.has(n)) return x; da.add(x); x = n; } }
/** Dieselbe Zahlung von beiden Geräten: die Bank meldet sie auf Handy und Tablet, derselbe Auszug wird zweimal eingelesen, der Bon liegt hier und die Mitteilung dort. Eindeutiges wird eine Buchung, Fragliches
 *  eine Frage (`vielleicht`). Regeln:
 *   - Jede Buchung merkt sich, von welchen Geräten sie schon eine Meldung in sich trägt (`von`; `_m:<Gerät>`, wenn ein Gerät seine Mitteilung nur an eine fremde Buchung gehängt hat). Zusammen gehen nur welche ohne gemeinsames Gerät: zwei gleiche Zahlungen, die EIN Gerät gezählt hat, bleiben zwei,
 *     auch wenn die zweite erst Tage später kommt.
 *   - Worüber die App schon fragt (`vielleicht`) oder was der Nutzer getrennt hat (`zwei`: die Kennungen der anderen), geht nie still zusammen.
 *   - Es bleibt immer die Buchung mit der kleineren Kennung. Beide Geräte rechnen darum dasselbe, egal welches zuerst kommt.
 *   - `_hand` sagt, dass der Nutzer es war: „weg“ (herausgenommen), „ja“ (gehört zusammen). Hat er hier etwas geändert oder herausgenommen, das drüben gerade in einer anderen aufging, gilt das für die andere.
 *   - Was der Nutzer herausgenommen hat, kommt über das andere Gerät nicht wieder (Mitteilung: höchstens eine halbe Stunde auseinander; sonst ist es vielleicht ein neuer Einkauf und bleibt sichtbar). */
function zwillinge(heft      , geraet        , jetzt        )         {
  let n = 0; const alle            = Object.entries(heft).filter(([id]) => id.startsWith("z:")).map(([id, d]) => ({ id, d, v: offenAus(d) })).sort((a, b) => (a.id < b.id ? -1 : 1)), nach = new Map(alle.map((z) => [z.id, z])), von = new Map(alle.map((z) => [z.id, new Set([String(z.v._geraet || "")])]));
  const setzen = (z         , f        , w         ) => { if (w === null || w === undefined) delete z.v[f]; else z.v[f] = w; if (fest(wert(z.d, f)) === fest(w)) return; z.d[f] = [w ?? null, Math.max(jetzt, (z.d[f]?.[1] || 0) + 1), geraet]; n++; };
  const lebt = (z         ) => !z.v._weg, liste = (w         ) => (Array.isArray(w) ? w.map(String) : []), zwei = (a         , b         ) => liste(a.v.zwei).includes(b.id) || liste(b.v.zwei).includes(a.id), getrennt = (a         , b         ) => a.v.vielleicht === b.id || b.v.vielleicht === a.id || zwei(a, b);
  const fremd = (a         , b         ) => ![...von.get(a.id) ].some((g) => von.get(b.id) .has(g)), umb = (z         ) => !!(z.v.zurKasse || z.v.vomKonto), haelfte = (z         , p = z.v.paar) => (p ? alle.find((x) => x !== z && lebt(x) && x.v.paar === p && !!x.v.portemonnaie !== !!z.v.portemonnaie) : undefined);
  const dazu = (a         , b         ) => { for (const g of von.get(b.id) ) von.get(a.id) .add(g); };
  /** Von Hand Geändertes: das Feld ist jünger als die Buchung selbst. Es geht vor, egal welche der beiden bleibt. */
  const geaendert = (z         , f        ) => !!z.d[f] && !!z.d._seit && z.d[f][1] > z.d._seit[1], mitnehmen = (a         , b         ) => { for (const f of ["title", "fach", "am", "amountCents", "wofuer", "artikel"]) if ((geaendert(b, f) || !a.d[f]) && !leer(b.v[f]) && (!geaendert(a, f) || b.d[f][1] > a.d[f][1]) && fest(a.v[f]) !== fest(b.v[f])) { setzen(a, f, b.v[f]); a.d[f][1] = Math.max(a.d[f][1], b.d[f][1]); } };
  // Zwei Geräte haben zugleich verschieden herum entschieden (A in B, B in A): eine von beiden bleibt
  for (const z of alle) { if (!z.v._weg || !z.v._in) continue; const da = [z.id]; let x = String(z.v._in); while (heft[x] && wert(heft[x], "_weg") && wert(heft[x], "_in") && !da.includes(x)) { da.push(x); x = String(wert(heft[x], "_in")); } if (x === z.id && da.every((i) => i >= z.id)) { setzen(z, "_weg", null); setzen(z, "_in", null); setzen(z, "_hand", null); } }
  // Schon Aufgegangenes belegt den Platz seines Geräts. Haben zwei Geräte zugleich verschieden entschieden und steckt nun zweimal dasselbe Gerät in einer Buchung, kommt eine wieder heraus.
  for (const z of alle) if (z.v._weg && z.v._in) { const w = nach.get(wurzel(heft, z.id)); if (!w || w === z) continue; if (z.v._hand === "weg") { setzen(z, "_hand", "gilt"); if (lebt(w)) { const h = haelfte(w); for (const y of [w, h]) if (y) { setzen(y, "_weg", 1); setzen(y, "_hand", "weg"); } } } if (lebt(w)) mitnehmen(w, z); if (z.v._hand || fremd(w, z)) dazu(w, z); else { setzen(z, "_weg", null); setzen(z, "_in", null); } }
  for (const z of alle) for (const f of Object.keys(z.v)) if (f.startsWith("_m:")) von.get(z.id) .add(f.slice(3));
  for (const z of alle) if (lebt(z) && String(z.v.vielleicht || "").startsWith("z:")) { const w = wurzel(heft, String(z.v.vielleicht)); if (w !== z.v.vielleicht) setzen(z, "vielleicht", w === z.id ? null : w); }
  /** Zwei werden eine; zurück kommt die, die bleibt: sie behält, was sie hat, und bekommt, was ihr fehlt. Eine Abhebung hat zwei Hälften (Konto und Bargeld), die gehen mit. */
  const eine = (x         , y         )          => {
    const [a, b] = x.id < y.id ? [x, y] : [y, x], bonNeu = !a.v._bon && b.v._bon, ha = haelfte(a), hb = haelfte(b), frage = b.v.vielleicht;
    for (const [f, w] of Object.entries(b.v)) if (!f.startsWith("_") && f !== "vielleicht" && f !== "zwei" && leer(a.v[f])) setzen(a, f, w);
    // Die Zeile vom Auszug und die eigene Buchung dazu: Name und Tag des Einkaufs bleiben, wie sie waren
    if (a.v._quelle === "Kontoauszug" && b.v._quelle !== "Kontoauszug") { if (b.v.title && !/^(?:ausgabe|einkauf|einnahme)$/i.test(String(b.v.title))) { setzen(a, "bankText", a.v.title); setzen(a, "title", b.v.title); } if (b.v.am) setzen(a, "am", b.v.am); }
    mitnehmen(a, b);
    if (bonNeu) { setzen(a, "_bon", true); if (laden(a.v.title) === laden(a.v.gegen) && b.v.title) setzen(a, "title", b.v.title); }
    setzen(b, "_weg", 1); setzen(b, "_in", a.id); dazu(a, b);
    for (const z of alle) { if (z.v.vielleicht === b.id) setzen(z, "vielleicht", z === a ? null : a.id); if (z !== a && liste(z.v.zwei).includes(b.id)) setzen(z, "zwei", [...new Set(liste(z.v.zwei).map((i) => (i === b.id ? a.id : i)))].sort()); }
    if (a.v.vielleicht === a.id) setzen(a, "vielleicht", null);
    const getr = [...new Set([...liste(a.v.zwei), ...liste(b.v.zwei)])].filter((i) => i !== a.id && i !== b.id).sort(); if (getr.length) setzen(a, "zwei", getr);
    if (frage && frage !== a.id && !a.v.vielleicht && !getr.includes(String(frage))) { const w = nach.get(String(frage)); if (!w || (lebt(w) && w !== a)) setzen(a, "vielleicht", frage); }
    if (hb && hb !== ha && !hb.v._weg) { if (ha && !getrennt(ha, hb) && fremd(ha, hb)) setzen(eine(ha, hb), "paar", a.v.paar); else if (!ha) setzen(hb, "paar", a.v.paar); }
    return a;
  };
  const weg = (tot         , z         ) => { const h = haelfte(z); setzen(z, "_weg", 1); setzen(z, "_in", tot.id); dazu(tot, z); if (h) setzen(h, "_weg", 1); };
  const betrag = (z         ) => `${z.v.richtung}|${z.v.amountCents}`, um = (z         ) => Number(z.v.gemeldetUm) || 0;
  for (const [art, schl] of [
    ["auszug", (z         ) => (z.v.schluessel && (z.v._quelle === "Kontoauszug" || z.v.stand === "bestaetigt") ? `${z.v.konto}|${z.v.schluessel}|${laden(z.v.bankGegen ?? z.v.gegen)}` : null)],
    ["mitteilung", (z         ) => (z.v.gemeldet !== undefined ? `${z.v.konto}|${betrag(z)}|${z.v.am}|${laden(z.v.gemeldet)}` : null)],
  ]                                                  ) {
    const gruppen = new Map                   (); for (const z of alle) { if (z.v._weg && z.v._in) continue; const k = schl(z); if (k) gruppen.set(k, [...(gruppen.get(k) || []), z]); }
    const darf = (tot         , z         ) => (art === "auszug" ? Date.parse(String(z.v._seit)) <= tot.d._weg[1] : um(tot) > 0 && um(z) > 0 && Math.abs(um(tot) - um(z)) <= HALBE_STUNDE);
    for (const g of gruppen.values()) { if (g.length < 2) continue; const plaetze            = [];
      for (const z of g.sort((a, b) => um(a) - um(b) || (a.id < b.id ? -1 : 1))) {
        const p = plaetze.map((x, i) => ({ x, i })).filter(({ x }) => fremd(x, z) && !getrennt(x, z) && (lebt(x) === lebt(z) || darf(lebt(x) ? z : x, lebt(x) ? x : z))).sort((a, b) => Math.abs(um(a.x) - um(z)) - Math.abs(um(b.x) - um(z)) || a.i - b.i)[0];
        if (!p) plaetze.push(z); else if (lebt(p.x) && lebt(z)) plaetze[p.i] = eine(p.x, z); else if (lebt(p.x)) { weg(z, p.x); plaetze[p.i] = z; } else if (lebt(z)) weg(p.x, z); else dazu(p.x, z); } }
  }
  const ort = (z         ) => (z.v.portemonnaie ? "bar" : String(z.v.konto || "")), gleicher = new Map                   ();
  for (const z of alle) if (lebt(z)) { const k = `${ort(z)}|${betrag(z)}`; gleicher.set(k, [...(gleicher.get(k) || []), z]); }
  for (const l of gleicher.values()) { if (l.length < 2) continue;
    // Mitteilung hier, Bon dort: gleicher Betrag, höchstens ein Tag, auf beiden Seiten nur eine Möglichkeit
    const m = l.filter((z) => z.v.gemeldet !== undefined && !z.v._bon), b = l.filter((z) => z.v._bon && z.v.gemeldet === undefined && !z.v.portemonnaie && z.v._quelle !== "Kontoauszug"), passt = (x         , y         ) => lebt(x) && lebt(y) && fremd(x, y) && !zwei(x, y) && tageZw(x.v.am, y.v.am) <= 1; // auch, worüber schon gefragt wird, ist eine Möglichkeit
    for (const x of m) { const y = b.filter((q) => passt(x, q)); if (y.length === 1 && m.filter((q) => passt(q, y[0])).length === 1 && !getrennt(x, y[0])) eine(x, y[0]); }
    // Sieht nach derselben aus, sicher ist es nicht: die App fragt. Bei einer Abhebung nur an der Hälfte auf dem Konto, die im Bargeld geht mit.
    for (const [i, x] of l.entries()) for (const y of l.slice(i + 1)) { if (!lebt(x) || !lebt(y) || x.v._geraet === y.v._geraet || getrennt(x, y) || x.v.vielleicht || y.v.vielleicht || umb(x) !== umb(y) || (umb(x) && x.v.portemonnaie && haelfte(x) && haelfte(y))) continue; const bank = [x, y].filter((q) => q.v._quelle === "Kontoauszug" || q.v.stand === "bestaetigt").length;
      const frage = bank === 2 ? false : bank === 1 ? tageZw(x.v.am, y.v.am) <= 10 : (x.v._bon && y.v._bon && x.v.am === y.v.am) || (tageZw(x.v.am, y.v.am) <= 1 && (x.v._bon || y.v._bon || x.v.gemeldet !== undefined || y.v.gemeldet !== undefined)) || (x.v.am === y.v.am && laden(x.v.title) === laden(y.v.title));
      if (frage) setzen(y, "vielleicht", x.id); } }
  return n;
}
return { fest, merken, mischen, wert, offenAus, wurzel, zwillinge };
})();
// ---------- src/haushalt/gleich-akte.ts ----------
const AKTE = (() => {
/** Abgleich zweier Geräte, Anschluss an das Register (0.9.75): aus den Datensätzen des Haushaltsbuchs werden Dinge mit weltweit eindeutigen Kennungen, und zurück. Die laufenden Nummern des Registers
 *  („ZAHLUNG-0007“) gibt es auf jedem Gerät für sich, darum trägt jeder Datensatz dazu `gid`. Bons und Auszüge selbst gehen nicht mit: nur, dass es einen gibt (`_bon`).
 *    k:<gid> Konto · z:<gid> Buchung · f:<id> Fach · r:<id> Regelmäßiges · a:bar|<gid> eingegebene Stände · b:kopf|gelernt|namen|liste|weg */
const { BAR } = RECHNEN;
const { fest, offenAus, wert, wurzel } = GLEICH;



const lebt = (r      ) => r.status !== "archiviert";
const istKonto = (r      ) => r.recordType === "object" && !!r.data.bankkonto;
const istZahlung = (r      ) => r.recordType === "payment" && !!(r.data.portemonnaie || r.data.bank);
/** Monat vorn: so liegt ein Monat zusammen, und nur der geänderte geht hinaus. */
const neueGid = (jetzt = new Date()) => `${jetzt.toISOString().slice(0, 7).replace("-", "")}-${crypto.randomUUID()}`;
const teilVonDing = (id        ) => (id.startsWith("z:") && /^z:\d{6}-/.test(id) ? id.slice(2, 8) : "kern");
/** Nur auf diesem Gerät gültig: die Kennung der Mitteilung in Android und der Hinweis, dass der Bon anderswo liegt. `urheber`, `aufgegangen`, `vonHand` stehen im Heft als `_geraet`, `_in`, `_hand`; am Datensatz stehen sie,
 *  damit nichts verloren geht, wenn die App zwischen dem Register und dem Heft endet. */
const HIER = new Set(["urheber", "aufgegangen", "vonHand", "gid", "konto", "vielleicht", "schluessel", "meldung", "bonFern"]);
const schluesselRest = (s         ) => { const t = String(s || ""), i = t.indexOf("|"); return i < 0 ? t : t.slice(i + 1); };

/** Fehlt noch eine Kennung, oder steht dieselbe zweimal da (Backup vom anderen Gerät eingelesen)? */
function gidFehlt(records        )          { const da = new Set        (); for (const r of records) { if (!lebt(r) || !(istKonto(r) || istZahlung(r))) continue; const g = String(r.data.gid || ""); if (!g || da.has(g)) return true; da.add(g); } return false; }
function gidSetzen(akte                                         , buch      )       {
  const da = new Map              (), ersatz = new Map                ();
  for (const r of akte.records) { if (!lebt(r) || !(istKonto(r) || istZahlung(r))) continue; const g = String(r.data.gid || ""), alt = g ? da.get(g) : undefined;
    if (alt) { r.status = "archiviert"; ersatz.set(r.id, alt.id); for (const b of akte.relations) if (b.fromId === r.id && !akte.relations.some((x) => x.fromId === alt.id && x.toId === b.toId && x.relationType === b.relationType)) b.fromId = alt.id; continue; }
    if (!g) r.data.gid = neueGid(new Date(Date.parse(r.createdAt) || Date.now())); da.set(String(r.data.gid), r); }
  if (ersatz.size) { for (const r of akte.records) if (typeof r.data.konto === "string" && ersatz.has(r.data.konto)) r.data.konto = ersatz.get(r.data.konto); for (const r of buch.regelmaessig) r.wo = ersatz.get(r.wo) || r.wo; for (const [a, b] of ersatz) if (buch.anker[a]) { buch.anker[b] = buch.anker[b] || buch.anker[a]; delete buch.anker[a]; } }
}

/** So sieht das Buch auf diesem Gerät aus. Was vor dem Verbinden schon herausgenommen war, geht niemanden an. Was danach kam und gleich wieder wegging, muss das andere Gerät wissen: es hat vielleicht dieselbe Zahlung gemeldet. */
function flachAus(records        , relations         , buch      , heft      , geraet        )        {
  const aus        = {}, schonDa = Object.keys(heft).length > 0, dabei = Number(heft[`g:${geraet}`]?.name?.[1]) || Infinity, gid = new Map                (), beleg = new Set(relations.filter((r) => r.fromType === "payment" && r.toType === "document" && r.relationType !== "Kontoauszug").map((r) => r.fromId));
  for (const r of records) if (r.data.gid && (istKonto(r) || istZahlung(r))) gid.set(r.id, String(r.data.gid));
  const lebend = new Set(records.filter((r) => lebt(r) && gid.has(r.id)).map((r) => gid.get(r.id) ));
  for (const r of records) { const g = gid.get(r.id); if (!g) continue; const konto = istKonto(r), id = `${konto ? "k" : "z"}:${g}`; if (!lebt(r) && ((!heft[id] && !(Date.parse(r.createdAt) >= dabei)) || lebend.has(g))) continue;
    const d = r.data, f                          = {}; for (const [k, w] of Object.entries(d)) if (!HIER.has(k) && !k.startsWith("_") && w !== undefined && w !== null) f[k] = w;
    if (!konto) { if (d.bank) { const k = gid.get(String(d.konto || "")); if (!k) continue; f.konto = k; } if (d.schluessel) f.schluessel = schluesselRest(d.schluessel);
      const v = String(d.vielleicht || ""); if (v) { const x = v.startsWith("regel:") ? v : gid.has(v) ? `z:${gid.get(v)}` : null; if (x) f.vielleicht = x; } if (beleg.has(r.id) || d.bonFern) f._bon = true; }
    f._quelle = r.source || null; f._seit = r.createdAt; f._geraet = wert(heft[id], "_geraet") ?? (schonDa ? d.urheber : undefined) ?? geraet;
    // Dieses Gerät hat seine eigene Mitteilung an diese Buchung gehängt: es hat hier seinen Platz, auch wenn die Buchung vom anderen kommt
    for (const [k, x] of Object.entries(heft[id] || {})) if (k.startsWith("_m:") && x[0]) f[k] = 1; if (d.meldung && f._geraet !== geraet) f[`_m:${geraet}`] = 1;
    if (!lebt(r)) { f._weg = 1; const ein = wert(heft[id], "_in") ?? d.aufgegangen, hand = wert(heft[id], "_weg") ? wert(heft[id], "_hand") : d.vonHand ? "ja" : d.aufgegangen ? undefined : "weg"; if (ein) f._in = ein; if (hand) f._hand = hand; } aus[id] = f; }
  if (!buch.id) return aus;
  for (const x of buch.faecher) aus[`f:${x.id}`] = { ...x, id: undefined };
  const regeln = new Set        (); for (const x of buch.regelmaessig) { const wo = x.wo === BAR ? BAR : gid.get(x.wo); if (!wo) continue; regeln.add(x.id); aus[`r:${x.id}`] = { ...x, id: undefined, wo }; }
  for (const id of Object.keys(heft)) if (id.startsWith("r:") && !regeln.has(id.slice(2)) && !wert(heft[id], "_weg")) aus[id] = { ...offenAus(heft[id]), _weg: 1 };
  aus["b:kopf"] = { start: buch.start, reihe: buch.faecher.map((x) => x.id) }; aus["b:gelernt"] = { ...buch.gelernt }; aus["b:namen"] = { ...buch.namen }; if (heft["b:liste"] || Object.keys(buch.liste || {}).length) aus["b:liste"] = { ...buch.liste }; aus["b:weg"] = Object.fromEntries(buch.weg.map((x) => [x, 1]));
  const orte = new Map                ([[BAR, BAR], ...records.filter((r) => istKonto(r) && gid.has(r.id)).map((r) => [r.id, gid.get(r.id) ]                    )]);
  for (const [wo, g] of orte) { const l = buch.anker[wo] || []; if (l.length || heft[`a:${g}`]) aus[`a:${g}`] = Object.fromEntries(l.map((a) => [a.zeit, a])); }
  return aus;
}

/** „Neu anfangen“ zurücknehmen: das Alte kommt wieder, und was inzwischen dazukam (vom anderen Gerät oder hier), bleibt daneben stehen. */
function neuanfangZurueck(buch                                                                             , alt                                                                                                                                                                  )       {
  const da = new Set(alt.regelmaessig.map((x) => x.id)); buch.regelmaessig = [...alt.regelmaessig, ...buch.regelmaessig.filter((x) => !da.has(x.id))]; buch.weg = [...new Set([...alt.weg, ...buch.weg])]; buch.start = alt.start || buch.start;
  buch.anker = Object.fromEntries([...new Set([...Object.keys(alt.anker), ...Object.keys(buch.anker)])].map((wo) => [wo, [...new Map([...(alt.anker[wo] || []), ...(buch.anker[wo] || [])].map((a) => [a.zeit, a])).values()].sort((x, y) => x.zeit.localeCompare(y.zeit))]));
  buch.gesehen = { ...alt.gesehen, ...buch.gesehen }; buch.offen = { ...Object.fromEntries(Object.entries(alt.offen).filter(([k]) => !buch.gesehen[k])), ...buch.offen };
}

/** Das zusammengeführte Heft in das Register dieses Geräts. Angefasst wird nur, was abweicht. Gibt die neu dazugekommenen Buchungen zurück. */
function anwenden({ akte, buch, jetzt, neu, verknuepfen }       , heft      , flach       )           {
  const nach = new Map              (), frisch           = []; for (const r of akte.records) if (r.data.gid && (istKonto(r) || istZahlung(r)) && (lebt(r) || !nach.has(String(r.data.gid)))) nach.set(String(r.data.gid), r);
  const ohneLeere = (f                          = {}) => Object.fromEntries(Object.entries(f).filter(([, w]) => w !== null && w !== undefined)), anders = (id        ) => fest(offenAus(heft[id])) !== fest(ohneLeere(flach[id])), dinge = (art        ) => Object.keys(heft).filter((id) => id.startsWith(`${art}:`)).sort(), roh = (id        ) => Object.fromEntries(Object.entries(offenAus(heft[id])).filter(([k]) => !k.startsWith("_")));
  const satzFuer = (id        , art                      )              => { const g = id.slice(2), weg = !!wert(heft[id], "_weg"); let r = nach.get(g);
    if (!r) { if (weg) return null; r = neu(art, { ...roh(id), gid: g }, String(wert(heft[id], "_quelle") || "Portemonnaie")); r.createdAt = String(wert(heft[id], "_seit") || r.createdAt); nach.set(g, r); if (art === "payment") frisch.push(r.id); }
    r.status = weg ? "archiviert" : "aktiv"; r.updatedAt = jetzt; return r; };
  for (const id of dinge("k")) if (anders(id)) { const r = satzFuer(id, "object"); if (r) r.data = { ...roh(id), gid: id.slice(2) }; }
  const zahlungen = dinge("z").filter(anders); for (const id of zahlungen) satzFuer(id, "payment"); // erst alle da, dann die Verweise aufeinander
  for (const id of zahlungen) { const r = nach.get(id.slice(2)); if (!r) continue; const d                          = { ...roh(id), gid: id.slice(2) }, alt = r.data;
    if (alt.meldung) d.meldung = alt.meldung; if (d.bank) { const k = nach.get(String(d.konto)); d.konto = k ? k.id : alt.konto ?? ""; if (d.schluessel) d.schluessel = `${String(d.konto).replace(/\s/g, "").slice(-8)}|${d.schluessel}`; }
    const v = String(d.vielleicht || ""); if (v && !v.startsWith("regel:")) { const x = nach.get(v.slice(2)); if (x) d.vielleicht = x.id; else delete d.vielleicht; }
    if (wert(heft[id], "_bon") && !akte.relations.some((x) => x.fromId === r.id && x.toType === "document" && x.relationType !== "Kontoauszug")) d.bonFern = true;
    const von = wert(heft[id], "_geraet"), ein = wert(heft[id], "_weg") && wert(heft[id], "_in"); if (von) d.urheber = von; if (ein) d.aufgegangen = ein; if (ein && wert(heft[id], "_hand") === "ja") d.vonHand = 1; r.data = d; }
  // In einer anderen aufgegangen: was hier daran hing (Bon, Auszug, Kennung der Mitteilung), geht zur bleibenden Buchung
  for (const id of zahlungen) { const ziel = wurzel(heft, id), r = nach.get(id.slice(2)), z = ziel !== id ? nach.get(ziel.slice(2)) : undefined; if (!r || !z || lebt(r)) continue; if (r.data.meldung && !z.data.meldung) z.data.meldung = r.data.meldung;
    for (const b of akte.relations.filter((x) => x.fromId === r.id && x.toType === "document")) { verknuepfen(z.id, b.toId, b.relationType); if (b.relationType !== "Kontoauszug") delete z.data.bonFern; } }
  const ort = (g         ) => (g === BAR ? BAR : nach.get(String(g))?.id);
  if (dinge("f").some(anders) || ["b:kopf", "b:gelernt", "b:namen", "b:liste", "b:weg"].some((id) => heft[id] && anders(id))) {
    const f = new Map(dinge("f").map((id) => [id.slice(2), { ...roh(id), id: id.slice(2) }                   ])), reihe = (wert(heft["b:kopf"], "reihe")                        ) || [];
    buch.faecher = [...reihe.map((x) => f.get(x)).filter((x)            => !!x), ...[...f.values()].filter((x) => !reihe.includes(x.id))]; buch.start = (wert(heft["b:kopf"], "start")                 ) || null;
    buch.gelernt = roh("b:gelernt")                          ; buch.namen = roh("b:namen")                          ; if (heft["b:liste"]) buch.liste = roh("b:liste")                          ; buch.weg = Object.keys(offenAus(heft["b:weg"] || {})); }
  if (dinge("r").some(anders)) buch.regelmaessig = [...buch.regelmaessig.filter((x) => !heft[`r:${x.id}`]), ...dinge("r").filter((id) => !wert(heft[id], "_weg")).map((id) => ({ ...roh(id), id: id.slice(2), wo: ort(wert(heft[id], "wo")) || "" })                    )];
  for (const id of dinge("a")) if (anders(id)) { const wo = ort(id.slice(2)); if (wo) buch.anker[wo] = (Object.values(offenAus(heft[id]))           ).sort((x, y) => x.zeit.localeCompare(y.zeit)); if (wo && !buch.anker[wo].length) delete buch.anker[wo]; }
  return frisch;
}
/** Würde `anwenden` hier überhaupt etwas ändern? Vieles im Heft geht dieses Gerät nichts an (Namen der Geräte, Herausgenommenes, das es nie hatte). Ohne diese Frage schriebe jede Runde das ganze Register. */
function aendertHier(akte                                         , buch      , heft      , flach       )          {
  const da = structuredClone({ records: akte.records.filter((r) => istKonto(r) || istZahlung(r)), relations: akte.relations.filter((r) => r.fromType === "payment") }), b = structuredClone(buch), bild = () => fest([da.records.map((r) => [r.id, r.status, r.data]), da.relations.map((r) => [r.fromId, r.toId, r.relationType]), b]), vor = bild(); let n = 0;
  anwenden({ akte: da, buch: b, jetzt: "", neu: (art, data, source) => { const r       = { id: `neu-${n++}`, recordType: art, status: "aktiv", createdAt: "", updatedAt: "", source, data }; da.records.push(r); return r; }, verknuepfen: (von, dok, wort) => { if (!da.relations.some((x) => x.fromId === von && x.toId === dok && x.relationType === wort)) da.relations.push({ fromType: "payment", fromId: von, toType: "document", toId: dok, relationType: wort }); } }, heft, flach);
  return bild() !== vor;
}
return { istKonto, istZahlung, neueGid, teilVonDing, gidFehlt, gidSetzen, flachAus, neuanfangZurueck, anwenden, aendertHier };
})();
// ---------- src/abgleich.ts ----------
const ABGLEICH = (() => {
// Handy und Tablet abgleichen (0.9.75, Klaus 29.12.2026): das Haushaltsbuch über den Briefkasten auf dem eigenen Server (Repo Datei-Post, `briefkasten.mjs`).
//  - Der Server sieht nur Verschlüsseltes, Größen, Zeiten und Adressen. Der lange Schlüssel entsteht auf dem ersten Gerät und verlässt es nur verschlüsselt an das zweite.
//  - Verbinden: vier Ziffern führen die Geräte zusammen, eine Prüfzahl auf beiden zeigt, dass niemand dazwischen sitzt (Schlüsseltausch P-256; das erste Gerät legt seinen Schlüssel vorher fest).
//  - Eigener Code (0.9.77, Klaus 29.12.2026: „dann kann er sich einen eigenen PIN erstellen … mit dem Windows-Rechner dasselbe“): aus Name und Code entsteht der Schlüssel zu einer „Tür“ auf dem Server,
//    dahinter liegt nur der verschlüsselte lange Schlüssel. Auch er verfällt nach sieben Tagen; jedes verbundene Gerät legt ihn alle zwei Tage neu hin. Falsche Versuche zählt der Server.
//  - Der Server ist wählbar (`server` in der Ablage); ohne Angabe der von Family-Projekt.
//  - Jedes Gerät hat immer das ganze Buch. Es liegt in Teilen (je Monat einer) auf dem Server; geschrieben wird ein Teil nur auf den Stand, den man gelesen hat.
//  - Zusammengeführt wird in src/haushalt/gleich.ts, ins Register geschrieben in src/haushalt.ts (`abgleichen`).
const { fest, mischen, wert } = GLEICH;
const { teilVonDing } = AKTE;

const SERVER = "https://dateien.family-projekt.de";
const DB = "blpr_portemonnaie_bookledgerpro", FORMAT = "private-akte-abgleich-1", enc = new TextEncoder(), dec = new TextDecoder();

                                                 
                                                                                                                



const hex = (b                          ) => [...new Uint8Array(b               )].map((x) => x.toString(16).padStart(2, "0")).join(""), unhex = (s        ) => Uint8Array.from(s.match(/../g) || [], (h) => parseInt(h, 16));
const b64 = (b                          ) => { let s = ""; for (const x of new Uint8Array(b               )) s += String.fromCharCode(x); return btoa(s); }, unb64 = (s        ) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const zufall = (n        ) => crypto.getRandomValues(new Uint8Array(n)), sha = async (t        ) => hex(await crypto.subtle.digest("SHA-256", enc.encode(t)));
class Satz extends Error { art        ; constructor(text        , art = "") { super(text); this.art = art; } }

// ---------- Ablage auf dem Gerät ----------
const db = () => new Promise             ((ja, nein) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore("a"); r.onsuccess = () => ja(r.result); r.onerror = () => nein(r.error); });
async function tx   (art                    , tun                                      )             { const d = await db(); try { return await new Promise   ((ja, nein) => { const t = d.transaction("a", art), r = tun(t.objectStore("a")); t.oncomplete = () => ja(r.result); t.onerror = t.onabort = () => nein(t.error); }); } finally { d.close(); } }
                                                                                                                       let huelle                = null;
const huelleSetzen = (h        ) => { huelle = h; }, ablageLoeschen = (kennung        ) => tx("readwrite", (s) => s.delete(kennung));
let ort = ""; // eigener Server der jetzigen Verbindung; leer = der von Family-Projekt
const laden = async ()                              => { const a = await huelle .auf(await tx("readonly", (s) => s.get(huelle .kennung())))                      ; if (a) ort = a.server || ""; return a; }, sichern = async (a        ) => { const z = await huelle .zu(a); return tx("readwrite", (s) => s.put(z, huelle .kennung())); }, vergessen = () => tx("readwrite", (s) => s.delete(huelle .kennung()));

// ---------- Schlüssel ----------
const hkdf = async (geheim            , wozu        , bytes = 32) => new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: enc.encode(FORMAT), info: enc.encode(wozu) }, await crypto.subtle.importKey("raw", geheim                , "HKDF", false, ["deriveBits"]), bytes * 8));

async function bund(geheim            )                {
  return { fach: hex(await hkdf(geheim, "fach", 16)), token: hex(await hkdf(geheim, "token")), inhalt: await crypto.subtle.importKey("raw", await hkdf(geheim, "inhalt")                , "AES-GCM", false, ["encrypt", "decrypt"]), namen: await crypto.subtle.importKey("raw", await hkdf(geheim, "namen")                , { name: "HMAC", hash: "SHA-256" }, false, ["sign"]) };
}
/** Auf dem Gerät liegt der lange Schlüssel hinter einem zweiten, den der Browser nie herausgibt. */
async function einschliessen(geheim            )                                                 { const riegel = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]), iv = zufall(12); return { riegel, schluessel: { iv, ct: await crypto.subtle.encrypt({ name: "AES-GCM", iv }, riegel, geheim                ) } }; }
const aufschliessen = async (a        ) => new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: a.schluessel.iv                 }, a.riegel, a.schluessel.ct));
const teilName = async (b      , teil        ) => hex(await crypto.subtle.sign("HMAC", b.namen, enc.encode(teil))).slice(0, 32);
const strom = async (b            , s                                         ) => new Uint8Array(await new Response(new Blob([b            ]).stream().pipeThrough(s                                                           )).arrayBuffer());
async function verpacken(b      , name        , inhalt        )                      { const iv = zufall(12), ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv                , additionalData: enc.encode(`${FORMAT}|${b.fach}|${name}`) }, b.inhalt, await strom(enc.encode(inhalt), new CompressionStream("gzip"))                ), aus = new Uint8Array(12 + ct.byteLength); aus.set(iv); aus.set(new Uint8Array(ct), 12); return aus; }
async function auspacken(b      , name        , roh            )                  { return dec.decode(await strom(new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: roh.slice(0, 12)                , additionalData: enc.encode(`${FORMAT}|${b.fach}|${name}`) }, b.inhalt, roh.slice(12)                )), new DecompressionStream("gzip"))); }

// ---------- Netz ----------
const adresse = () => (globalThis                                    ).__blpAbgleichServer || ort || SERVER;
const SAETZE                         = { bereich: "Diese Einladung gilt für Rezeptbuch und Mixarium. Für die Akte brauchst du eine eigene.", weg: "Dieser Server braucht zuerst ein Update.", gesperrt: "Zu viele Versuche. Bitte in einer Viertelstunde noch einmal.", code: "Dieser Zugangscode gilt nicht.", zu_viele: "Mit diesem Zugangscode sind schon zu viele Abgleiche eingerichtet.", voll: "Auf dem Server ist kein Platz mehr.", fach: "Auf dem Server liegt dieser Abgleich nicht mehr. Bitte hier beenden und neu verbinden.", token: "Der Server erkennt dieses Gerät nicht. Bitte später noch einmal.", raum: "Diese Zahl gilt nicht (mehr). Bitte auf dem anderen Gerät eine neue holen.", belegt: "Der Server ist gerade ausgelastet. Bitte gleich noch einmal." };
async function ruf(pfad        , o                                                                                         = {})                    {
  const ende = new AbortController(), uhr = setTimeout(() => ende.abort(), 30000);
  try { const r = await fetch(`${adresse()}/api/briefkasten${pfad}`, { method: o.method || "GET", signal: ende.signal, cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer", headers: { ...(o.json ? { "content-type": "application/json" } : {}), ...o.kopf }, body: o.bytes ? (o.bytes            ) : o.json ? JSON.stringify(o.json) : undefined });// Der Inhalt gehört mit in die Frist: bleibt er mittendrin stehen, hinge sonst alles
    const inhalt = await r.arrayBuffer(); return new Response(r.status === 204 || r.status === 304 ? null : inhalt, { status: r.status, headers: r.headers }); }
  catch { throw new Satz("Der Server ist gerade nicht zu erreichen.", "netz"); } finally { clearTimeout(uhr); }
}
async function antwort   (r          )             { const d = await r.json().catch(() => ({}))                       ; if (!r.ok) throw new Satz(SAETZE[d.fehler || ""] || "Der Server hat das nicht angenommen.", d.fehler || String(r.status)); return d     ; }
const mitFach = (b      ) => ({ "x-fach-token": b.token });

// ---------- Zugangscode (wie `ableiten` in Datei-Post, Zweck „akte“) ----------
const CODE = /^[23456789A-HJKMNP-Z]{12}$/;
function codeForm(t        )                { const s = String(t || "").toUpperCase().replace(/[\s\-_.]/g, ""); return CODE.test(s) ? s : null; }
async function codeKennung(code        )                  { const k = await crypto.subtle.importKey("raw", enc.encode(code), "PBKDF2", false, ["deriveBits"]), b = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode("datei-post:akte"), iterations: 600000 }, k, 512)); return hex(b.slice(32)); }

/** Eingefügt wird ein Zugangscode oder eine ganze Einladung (`https://…/#einladung=CODE`, auch mitten in einer Nachricht); die nennt den Server gleich mit. */
function zugangLesen(t        )                                          { const m = /(https?:\/\/[^\s#]+)#einladung=([A-Za-z0-9-]+)/.exec(String(t || "")), c = codeForm(m ? m[2] : t); return c ? { code: c, server: (m && serverForm(m[1])) || "" } : null; }
/** Adresse eines eigenen Servers: nur https, ohne Pfad. */
function serverForm(t        )                { const s = String(t || "").trim(); if (!s) return null; try { const u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(s) ? s : `https://${s}`), hier = /^(?:localhost|127\.0\.0\.1)$/.test(u.hostname); return !u.username && (u.protocol === "https:" || (u.protocol === "http:" && hier)) && (hier || u.hostname.includes(".")) ? u.origin : null; } catch { return null; } }

// ---------- Eigener Code ----------
/** Groß und klein, Leerzeichen und Striche zählen nicht: am Handy schreibt die Tastatur sie von selbst. */
const personForm = (t        ) => String(t || "").normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
function eigenerCode(t        )                { const s = String(t || "").normalize("NFC").replace(/[\s\-_.]/g, "").toLowerCase(); return s.length >= 10 && new Set(s).size >= 5 && !"01234567890123456789 abcdefghijklmnopqrstuvwxyz qwertzuiopasdfghjklyxcvbnm qwertyuiopasdfghjklzxcvbnm".includes(s) ? s : null; }
function codeVorschlag()         { const z = "23456789abcdefghjkmnpqrstuvwxyz", aus           = []; while (aus.length < 12) { const x = zufall(1)[0] ; if (x < 248) aus.push(z[x % 31] ); } return aus.join("").replace(/(.{4})(?=.)/g, "$1-"); }
const HAEUSER                          = [["private-akte", `${FORMAT}|eigener-code`], ["familienakte", "familienakte|eigener-code"]];
async function tuerSchluessel(person        , code        , salz        )                      { const k = await crypto.subtle.importKey("raw", enc.encode(`${personForm(person)}\n${code}`), "PBKDF2", false, ["deriveBits"]); return new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salz), iterations: 600000 }, k, 256)); }
/** Den langen Schlüssel hinter die Tür legen (neu oder wieder). */
async function tuerLegen(t            , geheim            )                { const b = await bund(t), n = await teilName(b, "schluessel"), { teile } = await antwort                                   (await ruf(`/tuer/${b.fach}`, { kopf: mitFach(b) })); const r = await ruf(`/tuer/${b.fach}/teil/${n}`, { method: "PUT", bytes: await verpacken(b, n, JSON.stringify({ v: 1, geheim: hex(geheim) })), kopf: { ...mitFach(b), "x-stand": String(teile[n] || 0), "content-type": "application/octet-stream" } }); if (r.status !== 409) await antwort(r); }
const hinterRiegel = async (a                        , t            )                                       => { const iv = zufall(12); return { iv, ct: await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv                 }, a.riegel, t                ), am: Date.now() }; };
const tuerVon = async (a        ) => new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: a.tuer .iv                 }, a.riegel, a.tuer .ct));
const TUER_NEU = 2 * 86400000, SCHWACH = "Dein Code braucht mindestens zehn Zeichen, nicht nur eine Reihe wie 1234567890. Tippe auf „Vorschlag“, wenn dir keiner einfällt.", DOPPELT = "Diesen Namen mit diesem Code gibt es schon. Ist es dein anderes Gerät, dann wähle „Weiteres Gerät“. Sonst nimm bitte einen anderen Code.";

// ---------- Verbinden ----------
const paar = () => crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, false, ["deriveBits"]);
const pkText = async (k               ) => b64(await crypto.subtle.exportKey("raw", k.publicKey));
const gemeinsam = async (meins               , pk        ) => crypto.subtle.importKey("raw", await hkdf(new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: await crypto.subtle.importKey("raw", unb64(pk)                , { name: "ECDH", namedCurve: "P-256" }, false, []) }, meins.privateKey, 256)), "verbinden")                , "AES-GCM", false, ["encrypt", "decrypt"]);
const zusageVon = (pk        , z        ) => sha(`${FORMAT}|zusage|${pk}|${z}`), pruefzahl = async (pkA        , z        , pkB        ) => String(parseInt((await sha(`${FORMAT}|pruefzahl|${pkA}|${z}|${pkB}`)).slice(0, 12), 16) % 10000).padStart(4, "0");
const warte = (ms        ) => new Promise((r) => setTimeout(r, ms));

function abgleichBauen(haushalt          ) {
  let laeuft                       = null, nochmal = false, verbindung                           = null;
  const lage = (a                    )       => a ? { an: true, haus: a.haus || "", tuer: !!a.tuer, server: a.server || "", name: a.name, zuletzt: a.zuletzt, fehler: a.fehler, laeuft: !!laeuft, geraete: Object.keys(a.heft).filter((id) => id.startsWith("g:") && !wert(a.heft[id], "_weg")).map((id) => (id === `g:${a.geraet}` ? `${a.name} (dieses)` : String(wert(a.heft[id], "name") || "Gerät"))).sort() } : { an: false, name: "", zuletzt: 0, fehler: "", laeuft: false, geraete: [] };
  const teileVon = (h      ) => { const aus                       = {}; for (const [id, d] of Object.entries(h)) (aus[teilVonDing(id)] = aus[teilVonDing(id)] || {})[id] = d; return aus; };

  /** Alle Teile vom Server, die hier noch nicht in diesem Stand bekannt sind. Unlesbares (leer, halb geschrieben) zählt als fehlend: dieses Gerät schreibt seinen Teil neu, das andere bringt seinen dazu. */
  async function holen(b      , bekannt                 )                                                                                        {
    const { teile } = await antwort                                   (await ruf(`/${b.fach}`, { kopf: mitFach(b) })), fern         = [], geholt                  = {}, kaputt           = [];
    await Promise.all(Object.entries(teile).filter(([n, s]) => bekannt[n]?.stand !== s).map(async ([n]) => { const r = await ruf(`/${b.fach}/teil/${n}`, { kopf: mitFach(b) }); if (r.status === 404) return; if (!r.ok) await antwort(r); const stand = Number(r.headers.get("x-stand"));
      try { const inhalt = await auspacken(b, n, new Uint8Array(await r.arrayBuffer())), h = JSON.parse(inhalt)        ; geholt[n] = { stand, inhalt: await sha(inhalt) }; fern.push(h); } catch { geholt[n] = { stand, inhalt: "" }; kaputt.push(n); } }));
    return { fern, geholt, da: new Set(Object.keys(teile)), kaputt };
  }

  async function runde()                {
    const a = await laden(); if (!a) return lage(undefined); const b = await bund(await aufschliessen(a));
    // Änderungen von hier bekommen ihre Zeit, auch ohne Netz
    const vor = await haushalt.abgleichen(a.heft, a.geraet, a.vorrat || [], a.erst, a.leeren, a.register); a.heft = vor.heft; a.register = vor.stand; if (a.vorrat) { delete a.vorrat; delete a.leeren; a.erst = false; } const ich = `g:${a.geraet}`; if (wert(a.heft[ich], "name") !== a.name || wert(a.heft[ich], "_weg")) mischen(a.heft, { [ich]: { name: [a.name, Date.now(), a.geraet], _weg: [null, Date.now(), a.geraet] } }); await sichern(a);
    let neu = 0, anders = vor.anders;
    try {
      for (let versuch = 0; ; versuch++) {
        const { fern, geholt, da, kaputt } = await holen(b, a.teile); for (const n of Object.keys(a.teile)) if (!da.has(n)) delete a.teile[n]; // fehlt dort etwas, geht es noch einmal hin
        if (fern.length) { const r = await haushalt.abgleichen(a.heft, a.geraet, fern, a.erst, false, a.register); a.heft = r.heft; a.register = r.stand; neu += r.neu; anders = anders || r.anders; } a.erst = false; Object.assign(a.teile, geholt); const kernName = await teilName(b, "kern"), kernNeu = fern.find((h) => Object.keys(h).some((id) => teilVonDing(id) === "kern")); if (kernNeu) a.kern = kernNeu; else if (!da.has(kernName) || kaputt.includes(kernName)) delete a.kern; await sichern(a);
        // Hinaus geht nur, was dort anders ist
        let streit = false; const hinaus                        = a.kern ? [[kernName, { ...a.kern, [ich]: { ...a.kern[ich], ...a.heft[ich] } }]] : [];
        for (const [n, h] of hinaus) { const inhalt = fest(h), s = await sha(inhalt); if (a.teile[n]?.inhalt === s) continue;
          const r = await ruf(`/${b.fach}/teil/${n}`, { method: "PUT", bytes: await verpacken(b, n, inhalt), kopf: { ...mitFach(b), "x-stand": String(a.teile[n]?.stand || 0), "content-type": "application/octet-stream" } }); if (r.status === 409) { streit = true; if (a.teile[n]) a.teile[n].stand = -1; continue; }
          a.teile[n] = { stand: (await antwort                   (r)).stand, inhalt: s }; a.kern = h; }
        if (!streit) break; if (versuch > 5) throw new Satz("Das andere Gerät schreibt gerade.", "streit"); await warte(200 + Math.random() * 600);
      }
      a.zuletzt = Date.now(); a.fehler = ""; await sichern(a);
      if (a.tuer && Date.now() - a.tuer.am > TUER_NEU) try { await tuerLegen(await tuerVon(a), await aufschliessen(a)); a.tuer.am = Date.now(); await sichern(a); } catch (e) { if (e instanceof Satz && (e.art === "fach" || e.art === "beendet")) { delete a.tuer; await sichern(a); } } // der Code wurde woanders geändert; sonst beim nächsten Mal
    } catch (e) {
      const s = e instanceof Satz ? e : new Satz("Der Abgleich ist gestört.", "unbekannt");
      if (s.art === "beendet") { await vergessen(); gemeldet({ ...lage(undefined), fehler: "beendet" }, neu, anders); return { ...lage(undefined), fehler: "beendet" }; }
      a.fehler = s.message; await sichern(a); gemeldet(lage(a), neu, anders); return lage(a);
    }
    gemeldet(lage(a), neu, anders); return lage(a);
  }
  const gemeldet = (l      , neu        , anders         ) => { globalThis.dispatchEvent?.(new CustomEvent("blpr:portemonnaie", { detail: { ...l, laeuft: false, neu, anders } })); };
  /** Nie zwei Runden zugleich, auch nicht aus zwei Fenstern. Kommt während einer Runde etwas dazu, folgt gleich noch eine. */
  const allein =    (tun                  )             => { const l = (globalThis.navigator                         )?.locks; return l ? l.request("blpr-portemonnaie", tun)               : tun(); };
  const jetzt = ()                => { if (laeuft) { nochmal = true; return laeuft; } laeuft = allein(runde).finally(() => { laeuft = null; if (nochmal) { nochmal = false; void jetzt(); } }); return laeuft; };
  const anlegen = async (geheim            , name        , erst         , dazu                  = {}) => { await sichern({ fach: (await bund(geheim)).fach, ...(await einschliessen(geheim)), geraet: hex(zufall(8)), name: name.trim().slice(0, 40) || "Gerät", heft: {}, teile: {}, erst, zuletzt: 0, fehler: "", ...dazu }); };

  /** Eine Tür mit eigenem Code vor das Fach stellen. */
  const tuerBauen = async (b      , geheim            , person        , code        )                      => { const t = await tuerSchluessel(person, code, HAEUSER[0] [1]), tb = await bund(t); try { await antwort(await ruf(`/${b.fach}/tuer`, { method: "POST", json: { fach: tb.fach, token: tb.token }, kopf: mitFach(b) })); } catch (e) { throw e instanceof Satz && e.art === "doppelt" ? new Satz(DOPPELT, "doppelt") : e; } await tuerLegen(t, geheim); return t; };
  const codePruefen = (person        , code        ) => { if (!personForm(person)) throw new Satz("Bitte deinen Namen eingeben."); const c = eigenerCode(code); if (!c) throw new Satz(SCHWACH, "schwach"); return c; };

  return {
    codeForm, zugangLesen, serverForm, eigenerCode, codeVorschlag, jetzt,
    async heft()                       { return (await laden())?.heft || null; },
    async lage()                { return lage(await laden().catch(() => undefined)); },
    /** Erstes Gerät: mit der Einladung (oder dem Zugangscode) aus der Datei-Post ein Fach auf dem Server anlegen. `eigen`: Name und selbst gewählter Code für die weiteren Geräte. */
    async beginnen(eingabe        , name        , eigen                                   , server = "")                {
      const z = zugangLesen(eingabe); if (!z) throw new Satz("Die Einladung ist nicht vollständig. Der Zugangscode darin hat zwölf Zeichen, zum Beispiel 7K4M-P2QX-9TRB."); const c = eigen && codePruefen(eigen.person, eigen.code), geheim = zufall(32), b = await bund(geheim); if (await laden()) throw new Satz("Dieses Gerät ist schon verbunden."); ort = z.server || server; const hier = ort === SERVER ? "" : ort;
      await antwort(await ruf("/faecher", { method: "POST", json: { kennung: await codeKennung(z.code), bereich: "akten", fach: b.fach, token: b.token } }));
      let t                    = null; if (eigen && c) try { t = await tuerBauen(b, geheim, eigen.person, c); } catch (e) { await ruf(`/${b.fach}`, { method: "DELETE", kopf: mitFach(b) }).catch(() => {}); throw e; }
      await anlegen(geheim, name, false, hier ? { server: hier } : {}); if (t) { const a = (await laden()) ; a.tuer = await hinterRiegel(a, t); await sichern(a); } return jetzt();
    },
    /** Weiteres Gerät: mit demselben Namen und demselben Code. `leeren` wie bei `beitreten`. */
    async verbinden(eigen                                  , name        , leeren = false, server = "")                {
      const c = codePruefen(eigen.person, eigen.code); if (await laden()) throw new Satz("Dieses Gerät ist schon verbunden."); ort = server; const hier = server === SERVER ? "" : server;
      let teile                                = null, tb       , haus = ""; for (const [h, salz] of HAEUSER) { tb = await bund(await tuerSchluessel(eigen.person, c, salz)); try { teile = (await antwort                                   (await ruf(`/tuer/${tb.fach}`, { kopf: mitFach(tb) }))).teile; haus = h; break; } catch (e) { if (!(e instanceof Satz && (e.art === "fach" || e.art === "beendet"))) throw e; } } if (!teile) throw new Satz("Name oder Code stimmt nicht. Beides muss genauso sein wie auf dem ersten Gerät.", "fach");
      const n = await teilName(tb, "schluessel"); if (!teile[n]) throw new Satz("Dein erstes Gerät war länger als eine Woche nicht da. Bitte dort das Portemonnaie öffnen, dann hier noch einmal.", "leer");
      const r = await ruf(`/tuer/${tb.fach}/teil/${n}`, { kopf: mitFach(tb) }); if (!r.ok) await antwort(r); const d = JSON.parse(await auspacken(tb, n, new Uint8Array(await r.arrayBuffer())))                                 ; if (d.v !== 1 || !/^[0-9a-f]{64}$/.test(d.geheim)) throw new Satz("Das andere Gerät hat eine neuere Fassung. Bitte beide Geräte aktualisieren.");
      const mb = await bund(unhex(d.geheim)), { fern, kaputt, da } = await holen(mb, {}); if (!da.has(await teilName(mb, "kern"))) throw new Satz("Dein erstes Gerät war länger als eine Woche nicht da. Bitte dort das Portemonnaie öffnen und „Jetzt abgleichen“ antippen, dann hier noch einmal.", "leer"); if (kaputt.length) throw new Satz("Das Buch vom anderen Gerät war nicht ganz zu holen. Hier ist nichts geändert, bitte noch einmal verbinden.");
      await anlegen(unhex(d.geheim), name, true, { vorrat: fern, leeren, haus, ...(hier ? { server: hier } : {}) }); return jetzt();
    },
    /** Schon verbunden: einen eigenen Code festlegen oder ändern. Der alte gilt danach nicht mehr; verbundene Geräte bleiben verbunden. */
    codeSetzen: (eigen                                  ) => allein(async () => { const c = codePruefen(eigen.person, eigen.code), a = await laden(); if (!a) throw new Satz("Der Abgleich ist nicht eingerichtet."); const geheim = await aufschliessen(a), t = await tuerBauen(await bund(geheim), geheim, eigen.person, c);
      if (a.tuer) { const alt = await bund(await tuerVon(a)); await ruf(`/tuer/${alt.fach}`, { method: "DELETE", kopf: mitFach(alt) }).catch(() => {}); } a.tuer = await hinterRiegel(a, t); await sichern(a); return lage(a); }),
    /** Erstes Gerät: Zahl zeigen, auf das zweite warten, Prüfzahl zeigen, nach „Ja“ den Schlüssel übergeben. */
    async einladen(zeige                          , frage                                    )                   {
      // Vorher einmal alles vom Server nachlesen: das neue Gerät holt gleich das ganze Buch, da darf nichts fehlen oder unlesbar sein
      await allein(async () => { const x = await laden(); if (x) { x.teile = {}; await sichern(x); } }); const vorher = await jetzt(); if (vorher.fehler) throw new Satz(vorher.fehler === "beendet" ? "Der Abgleich wurde auf dem anderen Gerät beendet." : vorher.fehler);
      const a = await laden(); if (!a) throw new Satz("Der Abgleich ist nicht eingerichtet."); const geheim = await aufschliessen(a), b = await bund(geheim), v = (verbindung = { ende: false }), ich = await paar(), pk = await pkText(ich), z = hex(zufall(32)), r = `/${b.fach}/raum`;
      const { nummer, sekunden } = await antwort                                      (await ruf(r, { method: "POST", json: { zusage: await zusageVon(pk, z) }, kopf: mitFach(b) })), bis = Date.now() + sekunden * 1000; zeige(nummer);
      try { let gast = ""; while (!gast) { if (v.ende) return false; if (Date.now() > bis) throw new Satz("Die Zahl ist abgelaufen. Bitte noch einmal.", "raum"); await warte(1500); if (v.ende) return false; gast = (await antwort                       (await ruf(r, { kopf: mitFach(b) }))).pk || ""; }
        await antwort(await ruf(r, { method: "PUT", json: { pk, zufall: z }, kopf: mitFach(b) })); if (!(await frage(await pruefzahl(pk, z, gast))) || v.ende) { await ruf(r, { method: "DELETE", kopf: mitFach(b) }).catch(() => {}); return false; }
        const iv = zufall(12), ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv                 }, await gemeinsam(ich, gast), enc.encode(JSON.stringify({ v: 1, geheim: hex(geheim) })))); await antwort(await ruf(r, { method: "PUT", json: { paket: b64(new Uint8Array([...iv, ...ct])) }, kopf: mitFach(b) })); return true;
      } catch (e) { if (v.ende) return false; throw e; } finally { if (v.ende) await ruf(r, { method: "DELETE", kopf: mitFach(b) }).catch(() => {}); }
    },
    /** Zweites Gerät: Zahl eingeben, Prüfzahl vergleichen, Schlüssel empfangen. `leeren`: das eigene Buch wird ersetzt (nach der Frage in der Oberfläche), erst wenn das andere ganz da ist.
     *  Zwei Schritte: erst die Zusage holen, dann den eigenen Schlüssel schicken. Kennt der Server beides zugleich, könnte er sich eine passende Prüfzahl ausrechnen. */
    async beitreten(nummer        , name        , frage                                    , leeren = false, server = "")                       {
      if (await laden()) throw new Satz("Dieses Gerät ist schon verbunden."); ort = server === SERVER ? "" : server; const hier = ort;
      if (!/^\d{4}$/.test(nummer)) throw new Satz("Bitte die vier Ziffern vom anderen Gerät eingeben."); const v = (verbindung = { ende: false }), ich = await paar(), pk = await pkText(ich), r = `/raum/${nummer}`, { gast, zusage } = await antwort                                  (await ruf(r, { method: "POST", json: {} })), kopf = { "x-gast": gast }, bis = Date.now() + 300000;
      await antwort(await ruf(r, { method: "PUT", json: { pk }, kopf }));
      const hole = async    (was                                                                                     )                    => { for (;;) { if (v.ende) return null; if (Date.now() > bis) throw new Satz("Es kam keine Antwort. Bitte noch einmal.", "raum"); const x = was(await antwort(await ruf(r, { kopf }))); if (x) return x; await warte(1500); } };
      const weg = () => ruf(r, { method: "DELETE", kopf }).catch(() => {});
      try { const er = await hole((d) => (d.pk && d.zufall ? { pk: d.pk, z: d.zufall } : null)); if (!er) { await weg(); return null; } if (await zusageVon(er.pk, er.z) !== zusage) { await weg(); throw new Satz("Die Verbindung war nicht sicher und wurde abgebrochen."); }
        if (!(await frage(await pruefzahl(er.pk, er.z, pk)))) { await weg(); return null; } const paket = await hole((d) => d.paket); if (!paket) { await weg(); return null; }
        const roh = unb64(paket), d = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: roh.slice(0, 12)                 }, await gemeinsam(ich, er.pk), roh.slice(12)                )))                                 ; await weg(); if (d.v !== 1 || !/^[0-9a-f]{64}$/.test(d.geheim)) throw new Satz("Das andere Gerät hat eine neuere Fassung. Bitte beide Geräte aktualisieren.");
        const { fern, kaputt } = await holen(await bund(unhex(d.geheim)), {}); if (!fern.length || kaputt.length) throw new Satz("Das Buch vom anderen Gerät war nicht ganz zu holen. Hier ist nichts geändert, bitte noch einmal verbinden.");
        await anlegen(unhex(d.geheim), name, true, { vorrat: fern, leeren, ...(hier ? { server: hier } : {}) }); return jetzt();
      } catch (e) { if (e instanceof Satz && e.art === "raum" && Date.now() < bis) throw new Satz("Auf dem anderen Gerät wurde abgebrochen."); throw e; }
    },
    abbrechen() { if (verbindung) verbindung.ende = true; },
    /** Nur dieses Gerät abmelden, oder den Abgleich für alle beenden (dann ist auf dem Server nichts mehr). Die Buchungen bleiben überall. */
    beenden: (alle         ) => allein(async () => { let a = await laden(); if (!a) return; const b = await bund(await aufschliessen(a));
      if (alle && a.tuer) { const t = await bund(await tuerVon(a)); await ruf(`/tuer/${t.fach}`, { method: "DELETE", kopf: mitFach(t) }).catch(() => {}); }
      if (alle) { const r = await ruf(`/${b.fach}`, { method: "DELETE", kopf: mitFach(b) }); if (!r.ok && r.status !== 404 && r.status !== 410) await antwort(r); }
      else for (let i = 0; i < 4; i++) { if ((await runde()).fehler || !(a = await laden()) || !a.kern) break; // was hier noch neu ist, geht vorher hinaus
        const n = await teilName(b, "kern"), h = a.kern; h[`g:${a.geraet}`] = { ...h[`g:${a.geraet}`], _weg: [1, Date.now(), a.geraet] }; const r = await ruf(`/${b.fach}/teil/${n}`, { method: "PUT", bytes: await verpacken(b, n, fest(h)), kopf: { ...mitFach(b), "x-stand": String(a.teile[n]?.stand || 0), "content-type": "application/octet-stream" } }).catch(() => null); if (r?.status !== 409) break; }
      await vergessen(); }),
  };
}
return { SERVER, huelleSetzen, codeForm, zugangLesen, serverForm, eigenerCode, codeVorschlag, abgleichBauen, ablageLoeschen };
})();
export const { BAR, FAECHER_START, SONSTIGES, monatVon, monatPlus, letzterTag, tagPlus, tageZwischen, istTag, tagIm, zaehltNach, standAm, nichtZugeordnet, faellig, regelSchluessel, erzeugen, erwartet, jeMonat, regelAb, fachZiel, monatsBlick, woerter, aehnlich, abgleichen, neueZeilen } = RECHNEN;
export const { fest, merken, mischen, wert, offenAus, wurzel, zwillinge } = GLEICH;
export const { teilVonDing } = AKTE;
export const { SERVER, huelleSetzen, codeForm, zugangLesen, serverForm, eigenerCode, codeVorschlag, abgleichBauen, ablageLoeschen } = ABGLEICH;
