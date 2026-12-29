// Two slides for a board meeting, built from public/data.json. Usage: node scripts/build_pptx.cjs <apply_theme.js> [out.pptx] [2,1]
const fs = require("fs");
const path = require("path");
const pptxgen = require("pptxgenjs");
const { applyTheme } = require(path.resolve(process.argv[2]));

const ROOT = path.join(__dirname, "..");
const ZIEL = process.argv[3] || path.join(ROOT, "public/downloads/entscheidungsvorlage.pptx");
const FOLGE = (process.argv[4] || "1,2").split(",");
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
  s.addText(`Von ${e.vorsprung_2021.length} Vorsprüngen gegenüber den Neobrokern sind ${e.aufgeholt.length} aufgeholt, mit ${e.neu.length} neuen sind es heute ${e.vorsprung_heute.length}`, { placeholder: "title" });
  // drawn as plain shapes: PowerPoint has no lane chart, and shapes also show up in mail and phone previews
  const X0 = 2.75, X1 = 6.75, Y0 = 2.3, H = 0.248;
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
    [String(e.allein.length), `davon haben auch comdirect und ING nicht oder nur teilweise: ${e.allein.map((i) => name[i].replace(/ \(.*/, "")).join(", ").replace(/, ([^,]*)$/, " und $1")}.`],
    ["2027", "bietet Trade Republic im Altersvorsorgedepot Fachleute am Telefon und im Chat, für 0,30 Prozent im Jahr. Auf der Produktseite der Consorsbank steht dazu nichts."],
  ];
  punkte.forEach(([z, t], i) => {
    const y = 1.62 + i * 1.72;
    txt(s, z, { x: 8.95, y, w: 3.8, h: 0.62, fontSize: 36, bold: true, objectName: `Zahl ${i + 1}` });
    txt(s, t, { x: 8.95, y: y + 0.63, w: 3.8, h: 0.95, fontSize: 14, objectName: `Aussage ${i + 1}` });
  });
  s.addText("Arbeitsprobe von Julius Petersen aus öffentlichen Quellen, 27 Angebote, Stand 29.12.2026. Verglichen wird, ob es ein Angebot gibt, nicht wie gut es ist. Festgeld ist der zehnte aufgeholte Balken. Es zählt nicht zu den 14, weil sein Beginn vor 2021 nicht sicher belegt ist.", { placeholder: "quelle" });
  s.addNotes("Beginn der Messung ist der 1. Januar 2021. Festgeld ist erst ab September 2022 sicher belegt. Gab es das schon Anfang 2021, waren es 15 Vorsprünge und 10 davon sind aufgeholt. Der Vorsprung bei Festgeld zählt bei den vier Verlusten 2026 mit.");
}

function folie2() {
  const s = pres.addSlide({ masterName: "Titel und Inhalt" });
  s.addText("Vorschlag: UpTrade nach vorn stellen und Fachleute für die Altersvorsorge ans Telefon holen", { placeholder: "title" });
  const kopf = (t) => ({ text: t, options: { bold: true, color: C.background1, fill: { color: C.text1 }, fontSize: 14 } });
  const zeilen = [
    ["UpTrade in die erste Reihe stellen", "Einziges Angebot für Anleger, das ich in dieser Form bei keinem der vier Wettbewerber gefunden habe.", "Wie viele Kunden halten mindestens eine der mehr als 100 passenden Aktien? Wie viele haben UpTrade seit September genutzt?"],
    ["Fachleute für das Altersvorsorgedepot ans Telefon holen", "Trade Republic hat das am 15. Dezember 2026 für 0,30 Prozent im Jahr angekündigt. Auf der Produktseite der Consorsbank steht dazu nichts.", "Welche Fragen kommen heute am Telefon an, und welche darf der Service ohne Anlageberatung beantworten?"],
    ["Konto und Kredit daran messen, ob Kunden bleiben", "Dispo, Ratenkredit und Baufinanzierung haben comdirect und ING auch. Einen höheren Orderpreis erklären sie kaum.", "Bleiben Depotkunden mit Girokonto länger, und handeln sie mehr?"],
  ];
  s.addTable([["Entscheidung", "Warum", "Vorher intern prüfen"].map(kopf),
    ...zeilen.map((z) => z.map((t, i) => ({ text: t, options: { bold: i === 0, color: C.text1, fontSize: 15 } })))],
  { x: 0.6, y: 1.65, w: 12.1, colW: [3.3, 4.5, 4.3], rowH: [0.45, 1.0, 1.3, 0.75], margin: [0.1, 0.14, 0.1, 0.14], valign: "top", border: { type: "solid", pt: 0.75, color: "C9D5E6" }, objectName: "Entscheidungen" });
  s.addShape(pres.shapes.RECTANGLE, { x: 0.6, y: 5.45, w: 12.1, h: 1.15, fill: { color: C.background2 }, objectName: "Fläche Gegenargument" });
  txt(s, [
    { text: "Was dagegen spricht  ", options: { bold: true } },
    { text: "Ein aufgeholter Vorsprung ist nicht wertlos. Bei neuen Finanzprodukten von Investmentbanken behielten die Erfinder trotz schneller Nachahmer mehr Marktanteil (Tufano 1989). Ob das bei Brokern gilt, ist offen. Das Premium-Programm der Bank setzt auf Kundenerlebnisse, und die misst das Register nicht." },
  ], { x: 0.85, y: 5.6, w: 11.6, h: 0.88, fontSize: 14, valign: "middle", objectName: "Gegenargument" });
  s.addText("Arbeitsprobe von Julius Petersen. Vorschläge von außen ohne interne Zahlen, keine Verbindung zu den genannten Anbietern, keine Anlageberatung. Stand 29.12.2026.", { placeholder: "quelle" });
  s.addNotes("Die drei Vorschläge sind Annahmen von außen. Jede Zeile nennt die interne Zahl, die vor einer Entscheidung vorliegen sollte.");
}

(async () => {
  for (const f of FOLGE) (f === "1" ? folie1 : folie2)();
  await pres.writeFile({ fileName: ZIEL });
  await applyTheme(ZIEL, THEME);
  console.log(path.basename(ZIEL), fs.statSync(ZIEL).size);
})();
