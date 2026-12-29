import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { aktienrechnung, datumText, grenze, gruppengroesse, mitGebuehr, rueckruf } from "../public/logic.js";

const lies = (p) => readFileSync(new URL(`../public/${p}`, import.meta.url), "utf8");
const { ergebnis: e, register, spuren, angebote, meldungen, plan } = JSON.parse(lies("data.json"));
const html = lies("index.html");
const text = html.replace(/<(script|style)[\s\S]*?<\/\1>/g, "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ");
const csv = (p) => readFileSync(new URL(`../data/${p}`, import.meta.url), "utf8").trim().split(/\r?\n/).slice(1)
  .map((z) => z.match(/("([^"]*)"|[^,]*)(,|$)/g).slice(0, 4).map((f) => f.replace(/,$/, "").replace(/^"|"$/g, "")));
const hat = (s) => assert.ok(text.includes(s), `fehlt im Text: ${s}`);
const WORT = ["null", "ein", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zwölf"];
const gross = (w) => w[0].toUpperCase() + w.slice(1);

test("headline numbers in the text match the data", () => {
  hat(`Von mindestens ${e.vorsprung_2021.length} Vorsprüngen der Consorsbank sind ${e.aufgeholt.length} aufgeholt`);
  hat(`${gross(WORT[e.neu.length])} neue sind dazugekommen, heute sind es ${e.vorsprung_heute.length}`);
  assert.equal(e.vorsprung_2021.length - e.aufgeholt.length + e.neu.length, e.vorsprung_heute.length);
});

test("2026 lost the most leads of any year", () => {
  const jahre = {};
  for (const s of spuren) if (s.bis) jahre[s.bis.slice(0, 4)] = (jahre[s.bis.slice(0, 4)] ?? 0) + 1;
  hat(`2026 sind ${WORT[jahre[2026]]} Vorsprünge weggefallen. So viele waren es in keinem Jahr davor`);
  for (const [j, n] of Object.entries(jahre)) if (j !== "2026") assert.ok(n < jahre[2026]);
});

test("direct bank and reverse numbers match", () => {
  hat(`Von den ${WORT[e.vorsprung_heute.length]} Angeboten hat comdirect ${WORT[e.banken.comdirect.ja.length]} auch, die ING ${WORT[e.banken.ing.ja.length]}`);
  assert.deepEqual(e.allein.map((i) => angebote.find((a) => a.id === i).name.replace(/ \(.*/, "")), ["UpTrade", "Überschuss-Sparen", "Autoleasing", "Leerverkäufe"]);
  hat(`Gegen comdirect und ING bleiben ${WORT[e.allein.length]}`);
  hat(`Bei ${WORT[e.gezaehlt_b]} Angeboten waren die Neobroker vorn. ${gross(WORT[e.gegenrichtung.ja.length])}s davon`);
  assert.deepEqual(e.gegenrichtung.teilweise, ["B02"]);
  hat(`${gross(WORT[e.gegenrichtung.nein.length])} hat sie nicht. Bei ${WORT[e.gegenrichtung.unklar.length]} habe ich`);
});

test("rules section adds up", () => {
  hat(`So bleiben ${e.gezaehlt_a}. Bei ${e.beide} davon haben beide`);
  hat(`bei ${e.einer} einer von beiden, bei ${e.keiner} keiner`);
  assert.equal(e.beide + e.einer + e.keiner, e.gezaehlt_a);
});

test("every counted cell has a source and every link is https", () => {
  for (const r of register) {
    if (r.status === "ja" || r.status === "nein" || r.status === "teilweise") assert.ok(r.quelle, `${r.id} ${r.anbieter}`);
    for (const q of [r.quelle, r.quelle_2]) if (q) assert.match(q, /^https:\/\//);
  }
  for (const m of meldungen) assert.match(m.quelle, /^https:\/\//);
});

test("number of double-checked entries is right, and every lead rests on checked ones", () => {
  const offen = register.filter((r) => r.geprueft !== "ja");
  hat(`${register.length - offen.length} der ${register.length} Angaben`);
  hat(`${gross(WORT[offen.length])} ließen sich nicht prüfen, ${WORT[offen.filter((r) => r.status === "unklar").length]} davon stehen als unklar`);
  const kern = new Set([...e.vorsprung_2021, ...e.vorsprung_heute]);
  assert.deepEqual(register.filter((r) => kern.has(r.id) && r.geprueft !== "ja").map((r) => r.id + r.anbieter), []);
});

test("limits in the proposals come from the same calculation", () => {
  const vorgabe = Object.fromEntries(["kosten", "orders", "preis", "bleiben", "abholen"].map((k) => [k, Number(html.match(new RegExp(`id="r-${k}"[^>]*value="([^"]+)"`))[1])]));
  hat(`weniger als ${aktienrechnung(vorgabe).mindestens} Prozent so viele Depots`);
  hat(`Sind es 60 Prozent, liegt die Grenze bei ${aktienrechnung({ ...vorgabe, bleiben: 60 }).mindestens}`);
  assert.ok(aktienrechnung({ ...vorgabe, bleiben: 40 }).sofort.nach5 < 0);
  assert.equal(aktienrechnung({ ...vorgabe, orders: 10 }).mindestens, null);
  hat("Bei 10 Orders bringt keine der beiden Varianten in fünf Jahren Geld");
  hat(`bringt rund ${Math.round((mitGebuehr(vorgabe.orders) * vorgabe.preis) / 10) * 10} Euro Gebühren im Jahr`);
  hat(`Ist ein Umzug nur 100 Euro wert, sind es ${grenze(25, 100)}`);
  assert.equal(Math.round(gruppengroesse(0.5, 0.024) / 100) * 100, 6800);
  assert.equal(Math.round(gruppengroesse(0.5, 0.085) / 100) * 100, 500);
  hat(`müssen 100 Gespräche mindestens ${grenze(25, 150)} zusätzliche Umzüge bringen`);
  hat(`müssen von 100 neuen Kontokunden mindestens ${grenze(20, mitGebuehr(vorgabe.orders) * vorgabe.preis)} zusätzlich bleiben`);
});

test("schedule: only the callback is decided in 2027, and steps match the phases", () => {
  const ende = Object.fromEntries(plan.phasen.filter((p) => p.phase === "entscheidung").map((p) => [p.versuch, p.von]));
  assert.deepEqual(Object.keys(ende).filter((v) => ende[v].startsWith("2027")), ["1"]);
  hat("Nur der Rückruf gibt noch 2027 eine Antwort");
  const letzte = (v) => plan.schritte.filter((s) => s.versuch === v && /^Über/.test(s.schritt)).at(-1).bis;
  for (const v of ["1", "2", "3"]) assert.equal(letzte(v), ende[v]);
  // the old contract ends with three months' notice to the end of a quarter
  assert.equal(plan.phasen.find((p) => p.versuch === "1" && p.phase === "versuch").bis, "2027-09-30");
  hat("Umzüge, deren Kündigung bis zum 30. September beim alten Anbieter liegt");
  for (const s of plan.schritte) assert.ok(![0, 6].includes(new Date(s.bis).getUTCDay()), `Wochenende: ${datumText(s.bis)}`);
  assert.deepEqual(plan.schritte.map((s) => s.bis), plan.schritte.map((s) => s.bis).sort());
});

test("callback calculator on the page starts with the numbers in the text", () => {
  const v = Object.fromEntries(["kosten", "wert", "fertig", "annahme"].map((k) => [k, Number(html.match(new RegExp(`id="t-${k}"[^>]*value="([^"]+)"`))[1])]));
  const r = rueckruf(v);
  hat(`Kostet ein Gespräch ${v.kosten} Euro und ist ein Umzug der Bank ${v.wert} Euro wert, müssen 100 Gespräche mindestens ${r.noetig}`);
  hat(`braucht es rund ${Math.round(r.gruppe / 100) * 100} Kunden je Gruppe`);
});

test("coverage table: every entry is mapped or has a reason, and the counts in the text are right", () => {
  const zeilen = csv("abdeckung.csv"), ids = new Set(angebote.filter((a) => a.liste === "A").map((a) => a.id));
  for (const [, eintrag, zu, grund] of zeilen) assert.ok(zu ? ids.has(zu) : grund, eintrag);
  assert.deepEqual([...ids].filter((i) => !zeilen.some((z) => z[2] === i)), []);
  const drin = zeilen.filter((z) => z[2]).length;
  hat(`habe ich ${zeilen.length} Einträge einzeln zugeordnet`);
  hat(`alle ${zeilen.filter((z) => z[0] === "Sitemap").length} Seiten aus der Sitemap der Bank`);
  hat(`${drin} gehören zu einem der ${ids.size} Angebote. Bei den anderen ${zeilen.length - drin} steht`);
  const spaet = ["A29", "A30", "A31", "A32"], ohne = (l) => l.filter((i) => !spaet.includes(i)).length;
  hat(`wären es ${ohne(e.vorsprung_2021)} frühere und ${ohne(e.vorsprung_heute)} heutige Vorsprünge`);
});

test("page keeps its promises: noindex, author, independence, no foreign requests", () => {
  assert.match(html, /name="robots" content="noindex/);
  assert.match(html, /linkedin\.com\/in\/julius-petersen-is/);
  hat("Es besteht keine Verbindung zu BNP Paribas");
  assert.doesNotMatch(html + lies("style.css"), /(src|url\()\s*=?\s*["']?https?:/);
});
