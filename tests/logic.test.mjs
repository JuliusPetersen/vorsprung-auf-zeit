import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as L from "../public/logic.js";

const data = JSON.parse(readFileSync(new URL("../public/data.json", import.meta.url)));
const { ergebnis, spuren } = data;
const ids = (list) => list.map((s) => s.id).sort();

test("browser and Python agree on the leads at both ends", () => {
  assert.deepEqual(ids(L.vorsprungAm(spuren, ergebnis.start)), [...ergebnis.vorsprung_2021].sort());
  assert.deepEqual(ids(L.vorsprungAm(spuren, ergebnis.stichtag)), [...ergebnis.vorsprung_heute].sort());
});

test("a lead ends on the day the first neobroker starts", () => {
  const joint = spuren.find((s) => s.id === "A13");
  assert.equal(joint.bis, "2026-12-08");
  assert.ok(ids(L.vorsprungAm(spuren, "2026-12-07")).includes("A13"));
  assert.ok(!ids(L.vorsprungAm(spuren, "2026-12-08")).includes("A13"));
});

test("slider runs from 1 January 2021 over month ends to the reference date", () => {
  assert.equal(L.reglertag(0, ergebnis.stichtag), ergebnis.start);
  assert.equal(L.reglertag(1, ergebnis.stichtag), "2021-01-31");
  assert.equal(L.reglertag(38, ergebnis.stichtag), "2024-02-29");
  assert.equal(L.reglertag(72, ergebnis.stichtag), ergebnis.stichtag);
});

test("dates are shown at the precision we have", () => {
  assert.equal(L.datumText("2026-12-08"), "8. Dezember 2026");
  assert.equal(L.datumText("2022-09"), "September 2022");
  assert.equal(L.datumText("2027"), "2027");
});

test("bad dates are refused", () => {
  for (const s of ["", null, "2026-02-30", "29.12.2026", "2026-13-01", "abc"]) assert.equal(L.istDatum(s), false, String(s));
  assert.equal(L.istDatum("2024-02-29"), true);
});

test("briefing since 1 November 2026 holds the known events", () => {
  const b = L.bewegungen(data, "2026-11-01");
  assert.deepEqual(b.weg.map((e) => e.text), ["Gemeinschaftsdepot"]);
  assert.ok(b.angekuendigt.some((e) => e.text.includes("persönlicher Betreuung")));
  assert.ok(b.eigene.some((e) => e.text === "Wero"));
  assert.ok(Object.values(b).flat().every((e) => L.ersterTag(e.datum) > "2026-11-01"));
});

test("lead count before and after matches the lost and new leads in between", () => {
  for (const seit of ["2021-01-01", "2023-01-01", "2024-06-30", "2025-12-31", "2026-08-31"]) {
    const vorher = L.vorsprungAm(spuren, seit).length;
    const neu = spuren.filter((s) => s.von > seit).length;
    const weg = L.bewegungen(data, seit).weg.length;
    assert.equal(vorher + neu - weg, ergebnis.vorsprung_heute.length, seit);
  }
});

test("callback: limit and group size, and when it cannot pay off", () => {
  const vorgabe = { kosten: 25, wert: 150, fertig: 50, annahme: 50 };
  assert.deepEqual(L.rueckruf(vorgabe), { noetig: 17, gruppe: 536, moeglich: true }); // 25 / 150 = 16.7 of 100
  assert.equal(L.rueckruf({ ...vorgabe, wert: 100 }).noetig, 25);
  assert.equal(L.rueckruf({ ...vorgabe, fertig: 90 }).moeglich, false); // only 10 of 100 are lost today
  assert.equal(L.rueckruf({ ...vorgabe, wert: 0 }).moeglich, false);
  assert.equal(L.rueckruf({ ...vorgabe, annahme: 0 }).gruppe, null);
  assert.equal(L.rueckruf({ ...vorgabe, kosten: 0 }).gruppe, null);
});

test("group sizes are rounded up", () => {
  assert.deepEqual([64, 244, 536, 1000, 6806].map(L.aufgerundet), [64, 250, 550, 1000, 6900]);
});

test("free share: default case, checked by hand", () => {
  const r = L.aktienrechnung({ kosten: 300, orders: 18, preis: 9.95, bleiben: 50, abholen: 70 });
  // 17 of 18 orders carry a fee (one free trade): nothing for 13 months, afterwards 0.5 x 17 / 12 x 9.95 = 7.0479 a month
  assert.deepEqual([10, 11, 18, 101, 251].map(L.mitGebuehr), [10, 10, 17, 99, 248]);
  assert.equal(r.sofort.monate, 56); // 13 + 300 / 7.0479 = 55.6
  assert.equal(r.spaeter.kosten, 210);
  assert.equal(r.spaeter.monate, 43); // 13 + 210 / 7.0479 = 42.8
  assert.equal(r.sofort.nach5.toFixed(2), "31.25");
  assert.equal(r.spaeter.nach5.toFixed(2), "121.25");
  assert.equal(r.noetig3, 93);
  assert.equal(r.mindestens, 26);
});

test("free share: edge cases stay honest", () => {
  const basis = { kosten: 300, orders: 18, preis: 9.95, bleiben: 50, abholen: 70 };
  assert.equal(L.aktienrechnung({ ...basis, bleiben: 0 }).sofort.monate, null);
  assert.equal(L.aktienrechnung({ ...basis, orders: 0 }).noetig3, null);
  assert.equal(L.aktienrechnung({ ...basis, kosten: 0 }).sofort.monate, L.RABATTMONATE);
  assert.ok(L.aktienrechnung({ ...basis, orders: 6 }).noetig3 > 100);
  assert.equal(L.aktienrechnung({ ...basis, orders: 6 }).mindestens, null);
  // whoever keeps trading also collects the share
  assert.equal(L.aktienrechnung({ ...basis, bleiben: 90 }).spaeter.kosten, 270);
  // paid means paid: the balance is negative one month earlier
  const { sofort } = L.aktienrechnung(basis);
  const stand = (m) => 7.0479 * (m - 13) - 300;
  assert.ok(stand(sofort.monate) >= 0 && stand(sofort.monate - 1) < 0);
});

test("own entries are checked and land in the right block", () => {
  const heute = "2027-02-10", gut = { datum: "2027-01-01", anbieter: "scalable", text: "Altersvorsorgedepot gestartet", quelle: "" };
  assert.equal(L.eintragsfehler(gut, heute), "");
  for (const falsch of [{ datum: "2027-02-11" }, { datum: "2020-12-31" }, { anbieter: "toString" }, { text: "x" }, { text: "y".repeat(161) }, { quelle: "javascript:alert(1)" }])
    assert.notEqual(L.eintragsfehler({ ...gut, ...falsch }, heute), "", JSON.stringify(falsch));
  const b = L.bewegungen(data, "2026-12-30", [gut, { ...gut, anbieter: "consorsbank" }, { ...gut, anbieter: "ing" }]);
  assert.deepEqual([b.neobroker.length, b.eigene.length, b.direktbanken.length, b.weg.length], [1, 1, 1, 0]);
  const text = L.absatz(data, "2026-12-30", { ergaenzt: [gut] });
  assert.match(text, /Das Register endet am 29\. Dezember 2026/);
  assert.match(text, /- Scalable: Altersvorsorgedepot gestartet, 1\. Januar 2027/);
  assert.doesNotMatch(text, /Weiterhin gibt es/);
});

test("text version says so when nothing happened, and can leave out links", () => {
  const leer = L.absatz(data, ergebnis.stichtag);
  assert.match(leer, /Das Register endet am 29\. Dezember 2026/);
  assert.match(L.absatz(data, "2026-12-20"), /kein Vorsprung weggefallen/);
  assert.doesNotMatch(leer, /\n- /);
  assert.doesNotMatch(L.absatz(data, "2026-06-30", { quellen: false }), /https?:/);
  assert.match(L.absatz(data, "2026-06-30"), /https?:/);
});
