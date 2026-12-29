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

test("text version says so when nothing happened, and can leave out links", () => {
  const leer = L.absatz(data, ergebnis.stichtag);
  assert.match(leer, /kein Vorsprung weggefallen/);
  assert.doesNotMatch(leer, /\n- /);
  assert.doesNotMatch(L.absatz(data, "2026-06-30", { quellen: false }), /https?:/);
  assert.match(L.absatz(data, "2026-06-30"), /https?:/);
});
