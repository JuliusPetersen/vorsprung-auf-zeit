// Three slides for a board meeting, built from public/data.json. Usage: node scripts/build_pptx.cjs <apply_theme.js> [out.pptx] [2,3,1]
const fs = require("fs");
const path = require("path");
const pptxgen = require("pptxgenjs");
const { applyTheme } = require(path.resolve(process.argv[2]));

const ROOT = path.join(__dirname, "..");
const ZIEL = process.argv[3] || path.join(ROOT, "public/downloads/entscheidungsvorlage.pptx");
const FOLGE = (process.argv[4] || "1,2,3").split(",");
const d = JSON.parse(fs.readFileSync(path.join(ROOT, "public/data.json")));
const name = Object.fromEntries(d.angebote.map((a) => [a.id, a.name]));
const e = d.ergebnis;

const THEME = {
  name: "Vorsprung", headFontFace: "Arial", bodyFontFace: "Arial",
  colors: { dk1: "16233F", lt1: "FFFFFF", dk2: "4A5873", lt2: "EAF0F8", accent1: "257DE0", accent2: "A9BFDB", accent3: "D3233B", accent4: "F47230", accent5: "00B894", accent6: "6A4CE2", hlink: "1558B0", folHlink: "4A5873" },
};
const pres = new pptxgen();
const C = pres.SchemeColor;
pres.layout = "LAYOUT_WIDE";
pres.theme = { headFontFace: "Arial", bodyFontFace: "Arial" };
pres.title = "Vorsprung auf Zeit, Vorlage für den Vorstand";
pres.author = "Julius Petersen";
pres.lang = "de-DE";
pres.defineSlideMaster({
  title: "Titel und Inhalt", background: { color: C.background1 }, margin: [0.5, 0.5, 0.6, 0.5],
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.4, w: 12.1, h: 1.05, fontSize: 28, bold: true, color: C.text1, align: "left", valign: "top", margin: 0 }, text: "" } },
    { placeholder: { options: { name: "quelle", type: "body", x: 0.6, y: 6.88, w: 11.2, h: 0.36, fontSize: 10, color: C.text2, align: "left", valign: "top", margin: 0 }, text: "" } },
  ],
  slideNumber: { x: 12.2, y: 6.88, w: 0.5, h: 0.3, fontSize: 10, color: C.text2, align: "right", margin: 0 },
});

const NAMEN = { trade_republic: "Trade Republic", scalable: "Scalable" };
const monat = (s) => `${s.slice(5, 7)}/${s.slice(0, 4)}`;
const txt = (s, t, o) => s.addText(t, { isTextBox: true, margin: 0, color: C.text1, fontSize: 14, valign: "top", align: "left", ...o });

function folie1() {
  const s = pres.addSlide({ masterName: "Titel und Inhalt" });
  s.addText(`Von mindestens ${e.vorsprung_2021.length} Vorsprüngen gegenüber den Neobrokern sind ${e.aufgeholt.length} aufgeholt, mit ${e.neu.length} neuen sind es heute ${e.vorsprung_heute.length}`, { placeholder: "title" });
  // drawn as plain shapes: PowerPoint has no lane chart, and shapes also show up in mail and phone previews
  const X0 = 2.75, X1 = 6.75, Y0 = 2.28, H = 0.224;
  const x = (tag) => X0 + ((Date.parse(tag) - Date.parse(e.start)) / (Date.parse(e.stichtag) - Date.parse(e.start))) * (X1 - X0);
  for (let j = 2021; j <= 2026; j++) txt(s, String(j), { x: x(`${j}-01-01`), y: 1.98, w: 0.6, h: 0.24, fontSize: 11, color: C.text2, objectName: `Jahr ${j}` });
  d.spuren.forEach((sp, i) => {
    const y = Y0 + i * H, a = x(sp.von), b = x(sp.bis || e.stichtag), kurz = name[sp.id].replace(/ \(.*/, "");
    txt(s, kurz, { x: 0.6, y, w: 2.1, h: H, fontSize: 11, bold: !sp.bis, valign: "middle", objectName: `Angebot ${sp.id}` });
    s.addShape(pres.shapes.RECTANGLE, { x: a, y: y + 0.055, w: Math.max(b - a, 0.03), h: H - 0.11, fill: { color: sp.bis ? C.accent2 : C.accent1 }, objectName: `Balken ${sp.id}`, altText: `${kurz}: ${sp.bis ? `aufgeholt von ${NAMEN[sp.wer]} im ${monat(sp.bis)}` : "weder bei Trade Republic noch bei Scalable"}` });
    if (sp.bis) txt(s, `${NAMEN[sp.wer]} ${monat(sp.bis)}`, { x: X1 + 0.1, y, w: 1.75, h: H, fontSize: 11, color: C.text2, valign: "middle", objectName: `Aufgeholt ${sp.id}` });
  });
  for (const [i, [farbe, t]] of [[C.accent1, "weder bei Trade Republic noch bei Scalable"], [C.accent2, "von einem der beiden aufgeholt"]].entries()) {
    s.addShape(pres.shapes.RECTANGLE, { x: 0.6 + i * 4.1, y: 1.63, w: 0.28, h: 0.14, fill: { color: farbe }, objectName: `Legende ${i + 1}` });
    txt(s, t, { x: 0.98 + i * 4.1, y: 1.56, w: 3.6, h: 0.28, fontSize: 12, color: C.text2, valign: "middle", objectName: `Legendentext ${i + 1}` });
  }
  const punkte = [
    [String(e.vorsprung_heute.length), "Angebote haben heute weder Trade Republic noch Scalable. Sechs davon gehören zu Konto, Sparen und Kredit."],
    [String(e.allein.length), `davon haben auch comdirect und ING nicht oder nur teilweise: ${e.allein.map((i) => name[i].replace(/ \(.*/, "")).join(", ").replace(/, ([^,]*)$/, " und $1")}. Leasing kommt von Arval, das auch zu BNP Paribas gehört.`],
    ["2027", "will Trade Republic Kunden mit verwaltetem Altersvorsorgedepot Fachleute am Telefon bieten. Auf der Produktseite der Consorsbank steht dazu nichts."],
  ];
  punkte.forEach(([z, t], i) => {
    const y = [1.5, 2.92, 5.0][i];
    txt(s, z, { x: 8.95, y, w: 3.8, h: 0.62, fontSize: 36, bold: true, objectName: `Zahl ${i + 1}` });
    txt(s, t, { x: 8.95, y: y + 0.63, w: 3.8, h: 1.25, fontSize: 14, objectName: `Aussage ${i + 1}` });
  });
  s.addText(`Arbeitsprobe von Julius Petersen aus öffentlichen Quellen, ${e.gezaehlt_a} Angebote, Stand 29.12.2026. Verglichen wird, ob es ein Angebot gibt, nicht wie gut es ist.`, { placeholder: "quelle" });
  s.addNotes("Beginn der Messung ist der 1. Januar 2021. Mindestens heißt, dass vermittelte Angebote der Neobroker aus der Zeit davor übersehen sein können. Tagesgeld und Festgeld zählen nicht mit, weil Scalable beides seit September 2019 über Raisin vermittelt. CFD-Handel, Fremdwährungskonto, Leerverkäufe und die Trading-API stehen nicht im Hauptmenü der Bank und wurden nachgetragen. Geprüft sind auch alle 222 Seiten der Sitemap der Bank. Was nur nach dem Login sichtbar ist, fehlt.");
}

function folie2() {
  const s = pres.addSlide({ masterName: "Titel und Inhalt" });
  s.addText("Mit einem Rückruf für Riester-Umzüge anfangen, danach das Girokonto und die Apple-Aktie testen", { placeholder: "title" });
  const kopf = (t) => ({ text: t, options: { bold: true, color: C.background1, fill: { color: C.text1 }, fontSize: 14 } });
  const zeilen = [
    ["Rückruf für Riester-Umzüge", "Scalable zahlt Kunden die Wechselgebühr. In seiner eigenen Umfrage nennen Riester-Sparer aber öfter die Angst um Zulagen oder Steuervorteile (39 Prozent) als die Kosten (29). Ich vermute, dagegen hilft eher ein Gespräch.", "Der Hälfte vor dem Abschluss einen Rückruf anbieten. Bringen 100 Gespräche weniger als 17 zusätzliche Umzüge, wieder lassen. Angenommen sind 25 Euro je Gespräch und 150 Euro Wert je Umzug."],
    ["Girokonto, wenn der Orderpreis steigt", "Drei der elf Vorsprünge gibt es nur mit Girokonto, und das hat etwa jeder fünfte Kunde. Nach dem Rabattjahr steigt der Preis je Order über Tradegate von 0,95 auf mindestens 10,90 Euro.", "Der Hälfte das Konto anbieten. Bleiben von 100 neuen Kontokunden weniger als 12 zusätzlich, nicht ausbauen. Angenommen sind 20 Euro Kosten je Konto im Jahr."],
    ["Apple-Aktie erst nach 13 Monaten", "Bei 18 Orders im Jahr und wenn die Hälfte der Kunden weiter handelt, ist die Aktie nach 56 Monaten bezahlt, bei späterer Buchung nach 43.", "Beide Varianten per Zufall zeigen. Bringt die spätere Aktie weniger als 26 Prozent so viele Depots, bleibt es bei der sofortigen. Handeln 60 Prozent weiter, sind es 53."],
  ];
  s.addTable([["Entscheidung", "Warum", "Versuch und Grenze"].map(kopf),
    ...zeilen.map((z) => z.map((t, i) => ({ text: t, options: { bold: i === 0, color: C.text1, fontSize: 14 } })))],
  { x: 0.6, y: 1.65, w: 12.1, colW: [2.9, 4.7, 4.5], rowH: [0.42, 1.05, 1.05, 1.05], margin: [0.1, 0.14, 0.1, 0.14], valign: "top", border: { type: "solid", pt: 0.75, color: "C9D5E6" }, objectName: "Entscheidungen" });
  s.addShape(pres.shapes.RECTANGLE, { x: 0.6, y: 5.45, w: 12.1, h: 1.15, fill: { color: C.background2 }, objectName: "Fläche Gegenargument" });
  txt(s, [
    { text: "Was dagegen spricht  ", options: { bold: true } },
    { text: "Ein aufgeholter Vorsprung ist nicht wertlos. Bei neuen Finanzprodukten von Investmentbanken behielten die Erfinder trotz schneller Nachahmer mehr Marktanteil (Tufano 1989). Ob das bei Brokern gilt, ist offen. Das Premium-Programm der Bank setzt auf Kundenerlebnisse, und die misst das Register nicht." },
  ], { x: 0.85, y: 5.6, w: 11.6, h: 0.88, fontSize: 14, valign: "middle", objectName: "Gegenargument" });
  s.addText("Arbeitsprobe von Julius Petersen. Vorschläge von außen ohne interne Zahlen, keine Verbindung zu den genannten Anbietern, keine Anlageberatung. Stand 30.12.2026.", { placeholder: "quelle" });
  s.addNotes("Alle drei Vorschläge sind Versuche mit einer Grenze, die vorher feststeht. Die Rechnungen stehen im Excel-Register in den Blättern Rückruf und Rechnung und lassen sich dort mit internen Zahlen füllen. Vorschlag 1: 25 Euro je Gespräch und 150 Euro je Umzug sind Annahmen. 150 Euro zahlt Scalable im Höchstfall, wenn es die Gebühr des alten Anbieters übernimmt. Für die Consorsbank kann ein Umzug weniger wert sein, denn sie nimmt dafür nichts und erstattet im Standarddepot bis Ende 2030 die laufenden Kosten der ETFs. Bei 100 Euro müssen 100 Gespräche 25 zusätzliche Umzüge bringen. Die Umfrage hat Appinio Anfang November 2026 für Scalable gemacht, mit 500 Riester-Sparern. Darin sagen auch 71 Prozent, sie würden wechseln, wenn ein Anbieter Kündigung und Kosten übernimmt. Das spricht für den Service von Scalable. Dass ein Gespräch gegen die Angst besser hilft, ist meine Vermutung, darum der Versuch. Der Rückruf muss vor dem Abschluss kommen, weil mit dem neuen Vertrag der Bestandsschutz des alten endet. Zählen kann die Bank Kündigungen nur, wenn sie sie selbst weiterleitet. Umzüge zur Consorsbank sind ab Frühjahr 2027 möglich. Trade Republic hat am 15. Dezember 2026 Fachleute am Telefon angekündigt, für Kunden mit verwaltetem Depot zu 0,30 Prozent im Jahr. Vorschlag 2: 0,40 Mio. Girokonten bei 1,90 Mio. Kunden. 18 Orders im Jahr, davon eine ohne Gebühr als Freetrade, sind bei 9,95 Euro rund 170 Euro. Nimmt jeder fünfte das Angebot an, sind 12 von 100 Kontokunden 2,4 von 100 in der ganzen Gruppe. Dafür braucht es rund 6.900 Kunden je Gruppe. Vorschlag 3: 18 Orders im Jahr sind der Schnitt aus 33,8 Mio. Trades 2025 und 1,84 Mio. Depots. Annahmen sind, dass 50 von 100 Kunden nach dem Rabattjahr weiter handeln und 70 die spätere Aktie abholen. Neue Kunden zahlen im Eröffnungsmonat und zwölf Monate danach keine Ordergebühr, nur 0,95 Euro für den Handelsplatz. An UpTrade selbst nimmt die Bank 1,5 Prozent der Prämie und 9,95 Euro, wenn Kunden Aktien abgeben müssen. Dazu kommt eine Marge des Market Makers BNP Paribas Financial Markets, also aus dem eigenen Konzern. Ihre Höhe habe ich nicht gefunden. Diese Erträge fehlen in der Rechnung. Sie geht über fünf Jahre. Bei 10 statt 18 Orders im Jahr bringt mit diesen Annahmen keine der beiden Varianten Geld. Handeln nur 40 von 100 weiter, ist die sofortige Aktie nach fünf Jahren noch nicht bezahlt. Ende Dezember 2026 kostete die Aktie rund 323 Euro. Zinsen, Spread und Werbekosten fehlen. Im Blick behalten: Gespräche, die zur Anlageberatung werden, Kunden, für die der alte Vertrag besser ist, Ausfälle beim Dispo, Beschwerden.");
}

function folie3() {
  const s = pres.addSlide({ masterName: "Titel und Inhalt" });
  s.addText("Nur der Rückruf gibt noch 2027 eine Antwort, das Angebot für das Girokonto muss trotzdem bis Ende September stehen", { placeholder: "title" });
  const VON = Date.parse("2027-07-01"), BIS = Date.parse("2029-01-01"), X0 = 4.35, X1 = 10.9, Y0 = 2.2, H = 0.46;
  const x = (tag) => X0 + ((Date.parse(tag) - VON) / (BIS - VON)) * (X1 - X0);
  const FARBE = { vorbereiten: C.accent2, versuch: C.accent1, nachsehen: C.background2 };
  const legende = [["vorbereiten", "Vorbereiten"], ["versuch", "Versuch läuft"], ["nachsehen", "Geld angekommen?"]];
  legende.forEach(([k, t], i) => {
    s.addShape(pres.shapes.RECTANGLE, { x: 0.6 + i * 1.95, y: 1.66, w: 0.28, h: 0.14, fill: { color: FARBE[k] }, ...(k === "nachsehen" && { line: { color: THEME.colors.accent2, width: 1 } }), objectName: `Legende ${t}` });
    txt(s, t, { x: 0.98 + i * 1.95, y: 1.59, w: 1.6, h: 0.28, fontSize: 12, color: C.text2, valign: "middle", objectName: `Legendentext ${t}` });
  });
  s.addShape(pres.shapes.OVAL, { x: 6.72, y: 1.65, w: 0.17, h: 0.17, fill: { color: C.accent3 }, objectName: "Legende Entscheidung" });
  txt(s, "Entscheidung", { x: 7.0, y: 1.59, w: 1.6, h: 0.28, fontSize: 12, color: C.text2, valign: "middle", objectName: "Legendentext Entscheidung" });
  for (const [tag, t] of [["2027-07-01", "Juli 2027"], ["2028-01-01", "Januar 2028"], ["2028-07-01", "Juli 2028"]]) txt(s, t, { x: x(tag), y: 1.92, w: 1.3, h: 0.24, fontSize: 11, color: C.text2, objectName: `Zeit ${t}` });
  ["1", "2", "3"].forEach((nr, i) => {
    const phasen = d.plan.phasen.filter((p) => p.versuch === nr), y = Y0 + i * H, ende = phasen.find((p) => p.phase === "entscheidung");
    const wann = `${{ 10: "Oktober", 12: "Dezember" }[Number(ende.von.slice(5, 7))]} ${ende.von.slice(0, 4)}`;
    txt(s, phasen[0].name, { x: 0.6, y, w: 3.65, h: H, valign: "middle", bold: i === 0, objectName: `Versuch ${nr}` });
    for (const p of phasen) if (p !== ende) s.addShape(pres.shapes.RECTANGLE, { x: x(p.von), y: y + 0.13, w: x(p.bis) - x(p.von), h: 0.2, fill: { color: FARBE[p.phase] }, ...(p.phase === "nachsehen" && { line: { color: THEME.colors.accent2, width: 1 } }), objectName: `Phase ${nr} ${p.phase}`, altText: `${p.name}, ${p.phase}, ${p.von} bis ${p.bis}` });
    s.addShape(pres.shapes.OVAL, { x: x(ende.von) - 0.13, y: y + 0.1, w: 0.26, h: 0.26, fill: { color: C.accent3 }, line: { color: C.background1, width: 1.5 }, objectName: `Entscheidung ${nr}`, altText: `Entscheidung im ${wann}` });
    txt(s, wann, { x: 11.15, y, w: 1.6, h: H, valign: "middle", bold: i === 0, objectName: `Entscheidung wann ${nr}` });
  });
  const zeige = ["1", "2", "4", "7", "8", "9"].map((n) => d.plan.schritte.find((z) => z.nr === n));
  const kopf = (t) => ({ text: t, options: { bold: true, color: C.background1, fill: { color: C.text1 }, fontSize: 14 } });
  const datum = (t) => `${Number(t.slice(8))}.${Number(t.slice(5, 7))}.${t.slice(0, 4)}`;
  s.addTable([["Bis", "Schritt", "Wer"].map(kopf), ...zeige.map((z) => [datum(z.bis), z.schritt, z.wer].map((t) => ({ text: t, options: { color: C.text1, fontSize: 14, bold: z.wer === "Vorstand" } })))],
    { x: 0.6, y: 3.82, w: 12.1, colW: [1.4, 8.1, 2.6], rowH: 0.36, margin: [0.05, 0.14, 0.05, 0.14], valign: "middle", border: { type: "solid", pt: 0.75, color: "C9D5E6" }, objectName: "Nächste Schritte" });
  s.addText("Arbeitsprobe von Julius Petersen. Termine und Teams sind ein Vorschlag von außen. Alle zwölf Schritte stehen im Excel-Register im Blatt Termine. Stand 30.12.2026.", { placeholder: "quelle" });
  s.addNotes("Beim Riester-Umzug zählt der 30. September 2027. Der alte Vertrag lässt sich mit drei Monaten Frist zum Quartalsende kündigen, das Geld kommt dann zum Jahresende. Im Oktober steht fest, wie viele Umzüge rechtzeitig angestoßen sind, im Januar, bei wie vielen das Geld angekommen ist. Kommen bis dahin nicht genug Kunden zusammen, rund 550 je Gruppe, läuft der Versuch bis zum 31. Dezember weiter. Beim Girokonto zahlen die ersten Kunden der Apple-Aktion vom September 2026 ab Oktober 2027 die volle Ordergebühr. Ob sie zwölf Monate später noch handeln, sieht man im Oktober 2028. Bei der Apple-Aktie ist angenommen, dass es im September 2027 wieder eine Aktion gibt.");
}

(async () => {
  for (const f of FOLGE) ({ 1: folie1, 2: folie2, 3: folie3 })[f]();
  await pres.writeFile({ fileName: ZIEL });
  await applyTheme(ZIEL, THEME);
  console.log(path.basename(ZIEL), fs.statSync(ZIEL).size);
})();
