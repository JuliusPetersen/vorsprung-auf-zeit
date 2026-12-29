// Pure functions over data.json. No DOM access, so Node can test them.

export const NAMEN = {
  consorsbank: "Consorsbank", trade_republic: "Trade Republic", scalable: "Scalable",
  comdirect: "comdirect", ing: "ING",
};
export const NEOBROKER = ["trade_republic", "scalable"];
const MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August",
  "September", "Oktober", "November", "Dezember"];

/** "2022-09" counts as the first of that month. */
export const ersterTag = (d) => (d.length === 10 ? d : d.length === 7 ? `${d}-01` : `${d}-01-01`);

export function datumText(d) {
  const [j, m, t] = d.split("-");
  if (!m) return j;
  return t ? `${Number(t)}. ${MONATE[m - 1]} ${j}` : `${MONATE[m - 1]} ${j}`;
}

export function monatText(d) {
  return `${MONATE[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
}

/** Slider position to day: 0 is 1 January 2021, i is the last day of month i, never after the reference date. */
export function reglertag(i, stichtag) {
  if (i === 0) return "2021-01-01";
  const d = new Date(Date.UTC(2021, i, 0)).toISOString().slice(0, 10);
  return d > stichtag ? stichtag : d;
}

/** Offers that only the Consorsbank had on the given day. */
export function vorsprungAm(spuren, tag) {
  return spuren.filter((s) => s.von <= tag && (!s.bis || s.bis > tag));
}

/** Is `s` a real calendar date in the form YYYY-MM-DD? */
export function istDatum(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s ?? "")) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** What is wrong with an entry typed in by the reader? Empty string when it is fine. */
export function eintragsfehler(e, heute) {
  if (!istDatum(e?.datum) || e.datum < "2021-01-01" || e.datum > heute) return `Bitte ein Datum zwischen 1. Januar 2021 und ${datumText(heute)} wählen.`;
  if (!Object.hasOwn(NAMEN, e.anbieter)) return "Bitte einen Anbieter wählen.";
  if (typeof e.text !== "string" || e.text.trim().length < 3 || e.text.length > 160) return "Bitte 3 bis 160 Zeichen schreiben.";
  if (e.quelle && !/^https?:\/\/[^\s]+\.[^\s]+$/.test(e.quelle)) return "Der Link muss mit https:// anfangen.";
  return "";
}

/** Everything that happened after `seit`, sorted into the blocks of the briefing. `ergaenzt` are the reader's own entries. */
export function bewegungen(data, seit, ergaenzt = []) {
  const name = Object.fromEntries(data.angebote.map((a) => [a.id, a]));
  const spur = Object.fromEntries(data.spuren.map((s) => [s.id, s]));
  const out = { weg: [], neobroker: [], angekuendigt: [], eigene: [], direktbanken: [] };
  const eintrag = (r, text) => ({ anbieter: r.anbieter, text, datum: r.datum, quelle: r.quelle });

  for (const r of data.register) {
    if (!r.datum || r.vor_2021 === "ja" || !["ja", "teilweise"].includes(r.status)) continue;
    if (ersterTag(r.datum) <= seit) continue;
    const e = eintrag(r, name[r.id].name);
    if (r.anbieter === "consorsbank") out.eigene.push(e);
    else if (!NEOBROKER.includes(r.anbieter)) out.direktbanken.push(e);
    else if (spur[r.id]?.bis === ersterTag(r.datum) && spur[r.id].wer === r.anbieter) out.weg.push(e);
    else out.neobroker.push(e);
  }
  for (const m of [...data.meldungen, ...ergaenzt]) {
    if (ersterTag(m.datum) <= seit) continue;
    const e = eintrag(m, m.text);
    if (m.anbieter === "consorsbank") out.eigene.push(m.art === "ankuendigung" ? { ...e, text: `${m.text} (angekündigt)` } : e);
    else if (m.art === "ankuendigung") out.angekuendigt.push(e);
    else if (NEOBROKER.includes(m.anbieter)) out.neobroker.push(e);
    else out.direktbanken.push(e);
  }
  for (const k of Object.keys(out)) out[k].sort((a, b) => ersterTag(a.datum).localeCompare(ersterTag(b.datum)));
  return out;
}

export const BLOECKE = [
  ["weg", "Vorsprung verloren"],
  ["neobroker", "Sonst neu bei den Neobrokern"],
  ["angekuendigt", "Angekündigt"],
  ["eigene", "Eigene Schritte"],
  ["direktbanken", "Neu bei comdirect und ING"],
];

export function kurzfassung(data, seit, b) {
  if (seit >= data.ergebnis.stichtag) return `Das Register endet am ${datumText(data.ergebnis.stichtag)}. Danach stehen hier nur Punkte, die selbst ergänzt wurden.`;
  const heute = vorsprungAm(data.spuren, data.ergebnis.stichtag).length;
  const damals = vorsprungAm(data.spuren, seit).length;
  const weg = b.weg.length === 0 ? "Seitdem ist kein Vorsprung weggefallen."
    : b.weg.length === 1 ? `Seitdem ist ein Vorsprung weggefallen: ${b.weg[0].text}.`
      : `Seitdem sind ${b.weg.length} Vorsprünge weggefallen: ${b.weg.map((e) => e.text).join(", ")}.`;
  const zahl = damals === heute
    ? `Weiterhin gibt es ${heute} Angebote, die weder Trade Republic noch Scalable hat.`
    : `Heute gibt es ${heute} Angebote, die weder Trade Republic noch Scalable hat. Damals waren es ${damals}.`;
  return `${weg} ${zahl}`;
}

/** Plain text for a board paper. */
export function absatz(data, seit, { quellen = true, ergaenzt = [] } = {}) {
  const b = bewegungen(data, seit, ergaenzt);
  const zeilen = [`Wettbewerb seit dem ${datumText(seit)}`, `Stand des Registers ${datumText(data.ergebnis.stichtag)}`, "", kurzfassung(data, seit, b)];
  for (const [k, titel] of BLOECKE) {
    if (!b[k].length) continue;
    zeilen.push("", titel);
    for (const e of b[k]) {
      const wer = k === "eigene" ? "" : `${NAMEN[e.anbieter]}: `;
      zeilen.push(`- ${wer}${e.text}, ${datumText(e.datum)}${quellen && e.quelle ? `\n  ${e.quelle}` : ""}`);
    }
  }
  return zeilen.join("\n");
}

/** New customers pay no order fee in the opening month and the twelve months after it, only 0.95 euros for the trading venue. */
export const RABATTMONATE = 13;

/**
 * Order fees against the cost of the free share, per new account.
 * kosten: euros per share, orders: per customer and year, preis: fee per order after the discount,
 * bleiben: of 100 new customers, how many keep trading, abholen: how many collect the share if it is booked after the discount.
 */
// group sizes are rounded up, otherwise the test would be weaker than stated
export const aufgerundet = (n) => { const stufe = n < 100 ? 1 : n < 1000 ? 50 : 100; return Math.ceil(n / stufe) * stufe; };

// the bank gives one order without a fee after the 10th, 100th and 250th order of a calendar year
export const mitGebuehr = (orders) => orders - [10, 100, 250].filter((n) => orders > n).length;

export function aktienrechnung({ kosten, orders: alle, preis, bleiben, abholen }) {
  const orders = mitGebuehr(alle);
  const danach = (bleiben / 100) * (orders / 12) * preis;
  const nachJahren = (jahre, k) => danach * (jahre * 12 - RABATTMONATE) - k;
  const variante = (k) => ({
    kosten: k,
    monate: k === 0 ? RABATTMONATE : danach > 0 ? Math.ceil(RABATTMONATE + k / danach - 1e-9) : null,
    nach5: nachJahren(5, k),
  });
  const sofort = variante(kosten), spaeter = variante((kosten * Math.max(bleiben, abholen)) / 100);
  return {
    sofort, spaeter,
    // of 100 customers, how many have to keep trading so that a share booked at once is paid after three years
    noetig3: orders * preis > 0 ? Math.ceil((kosten / ((orders / 12) * preis * (36 - RABATTMONATE))) * 100 - 1e-9) : null,
    // with the later booking, how many new accounts per 100 of today are enough for the same result after five years
    mindestens: spaeter.nach5 > 0 ? Math.max(0, Math.ceil((sofort.nach5 / spaeter.nach5) * 100 - 1e-9)) : null,
  };
}

/** Customers needed per group to see a change from `anteil` by `unterschied` (both 0 to 1), 5 % error, 80 % power. */
export function gruppengroesse(anteil, unterschied) {
  const neu = anteil + unterschied;
  return Math.ceil((1.959964 + 0.841621) ** 2 * (anteil * (1 - anteil) + neu * (1 - neu)) / unterschied ** 2);
}

/**
 * The call offer for customers who move an old Riester contract. kosten: euros per call, wert: euros per finished move,
 * fertig: of 100 started moves, how many are finished today, annahme: of 100 customers, how many take the call.
 */
export function rueckruf({ kosten, wert, fertig, annahme }) {
  const noetig = wert > 0 ? grenze(kosten, wert) : null;
  if (noetig === null || noetig > 100 - fertig) return { noetig, gruppe: null, moeglich: false };
  const unterschied = (noetig / 100) * (annahme / 100);
  return { noetig, gruppe: unterschied > 0 ? gruppengroesse(fertig / 100, unterschied) : null, moeglich: true };
}

/** Where a day sits between two days, 0 to 100. */
export const lage = (tag, von, bis) => ((Date.parse(tag) - Date.parse(von)) / (Date.parse(bis) - Date.parse(von))) * 100;

/** How many of 100 have to react so that `kosten` per head pay off at `wert` per success. */
export const grenze = (kosten, wert) => Math.ceil((kosten / wert) * 100 - 1e-9);
