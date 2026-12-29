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

/** Everything that happened after `seit`, sorted into the blocks of the briefing. */
export function bewegungen(data, seit) {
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
  for (const m of data.meldungen) {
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
export function absatz(data, seit, { quellen = true } = {}) {
  const b = bewegungen(data, seit);
  const zeilen = [`Wettbewerb seit dem ${datumText(seit)}`, `Stand ${datumText(data.ergebnis.stichtag)}`, "", kurzfassung(data, seit, b)];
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
