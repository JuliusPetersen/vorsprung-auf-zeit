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
  s.addText("Vorschlag: die Apple-Aktie erst nach 13 Monaten buchen, Fachleute am Telefon zuerst für Riester-Umzüge", { placeholder: "title" });
  const kopf = (t) => ({ text: t, options: { bold: true, color: C.background1, fill: { color: C.text1 }, fontSize: 14 } });
  const zeilen = [
    ["Apple-Aktie erst buchen, wenn Kunden bleiben", "Eine Aktie kostete zum Start rund 300 Euro. Bei 18 Orders im Jahr und wenn die Hälfte der Kunden nach dem Rabattjahr weiter handelt, ist sie nach 54 Monaten bezahlt, bei späterer Buchung nach 42.", "Bei der nächsten Aktion beide Varianten per Zufall zeigen. Bringt die spätere Aktie weniger als 37 Prozent so viele Depots, bleibt es bei der sofortigen. Handeln 60 Prozent weiter, liegt die Grenze bei 58."],
    ["Fachleute am Telefon zuerst für Riester-Umzüge", "Nach dem Umzug geht es nicht zurück in die alte Förderung, da hilft ein Gespräch. Für den Umzug nimmt die Bank nichts. Verdienen kann sie vor allem an anderen Geschäften.", "Der Hälfte einen Rückruf anbieten. Bringen 100 Gespräche weniger als 13 zusätzliche Umzüge, wieder lassen. Dabei ist ein Umzug mit 200 Euro bewertet, das ist eine Annahme."],
    ["Girokonto anbieten, wenn der Orderpreis steigt", "Drei der elf Vorsprünge gibt es nur mit Girokonto. Das hat etwa jeder fünfte Kunde. Nach dem Rabattjahr steigt der Preis je Order über Tradegate von 0,95 auf mindestens 10,90 Euro.", "Der Hälfte das Konto anbieten. Bleiben von 100 neuen Kontokunden weniger als 12 zusätzlich, nicht ausbauen."],
  ];
  s.addTable([["Entscheidung", "Warum", "Versuch und Grenze"].map(kopf),
    ...zeilen.map((z) => z.map((t, i) => ({ text: t, options: { bold: i === 0, color: C.text1, fontSize: 14 } })))],
  { x: 0.6, y: 1.65, w: 12.1, colW: [2.9, 4.7, 4.5], rowH: [0.42, 1.05, 1.05, 1.05], margin: [0.1, 0.14, 0.1, 0.14], valign: "top", border: { type: "solid", pt: 0.75, color: "C9D5E6" }, objectName: "Entscheidungen" });
  s.addShape(pres.shapes.RECTANGLE, { x: 0.6, y: 5.45, w: 12.1, h: 1.15, fill: { color: C.background2 }, objectName: "Fläche Gegenargument" });
  txt(s, [
    { text: "Was dagegen spricht  ", options: { bold: true } },
    { text: "Ein aufgeholter Vorsprung ist nicht wertlos. Bei neuen Finanzprodukten von Investmentbanken behielten die Erfinder trotz schneller Nachahmer mehr Marktanteil (Tufano 1989). Ob das bei Brokern gilt, ist offen. Das Premium-Programm der Bank setzt auf Kundenerlebnisse, und die misst das Register nicht." },
  ], { x: 0.85, y: 5.6, w: 11.6, h: 0.88, fontSize: 14, valign: "middle", objectName: "Gegenargument" });
  s.addText("Arbeitsprobe von Julius Petersen. Vorschläge von außen ohne interne Zahlen, keine Verbindung zu den genannten Anbietern, keine Anlageberatung. Stand 29.12.2026.", { placeholder: "quelle" });
  s.addNotes("Alle drei Vorschläge sind Versuche mit einer Grenze, die vorher feststeht. Die Rechnung steht im Excel-Register im Blatt Rechnung und lässt sich dort mit internen Zahlen füllen. Vorschlag 1: 18 Orders im Jahr sind der Schnitt aus 33,8 Mio. Trades 2025 und 1,84 Mio. Depots. Annahmen sind, dass 50 von 100 Kunden nach dem Rabattjahr weiter handeln und 70 die spätere Aktie abholen. Neue Kunden zahlen im Eröffnungsmonat und zwölf Monate danach keine Ordergebühr, nur 0,95 Euro für den Handelsplatz. Wer im September 2026 anfing, zahlt erst ab Oktober 2027 mindestens 9,95 Euro Ordergebühr. An UpTrade selbst nimmt die Bank 1,5 Prozent der Prämie und 9,95 Euro, wenn Kunden Aktien abgeben müssen. Dazu kommt eine Marge des Market Makers BNP Paribas Financial Markets, also aus dem eigenen Konzern. Ihre Höhe habe ich nicht gefunden. Diese Erträge fehlen in der Rechnung. Bei 10 statt 18 Orders im Jahr bringt mit diesen Annahmen keine der beiden Varianten in fünf Jahren Geld. Die Rechnung geht über fünf Jahre. Handeln nur 40 von 100 weiter, ist die sofortige Aktie dann noch nicht bezahlt. Ende Dezember 2026 kostete die Aktie rund 323 Euro. Zinsen, Spread und Werbekosten fehlen. Vorschlag 2: 25 Euro je Gespräch und 200 Euro je Umzug sind Annahmen. Trade Republic bietet Fachleute am Telefon in einer Vermögensverwaltung für 0,30 Prozent im Jahr an. Auf 1.800 Euro, die höchste geförderte Einzahlung, sind das 5,40 Euro. Bei der Consorsbank sind Umzüge ab Frühjahr 2027 möglich. Vorschlag 3: 0,40 Mio. Girokonten bei 1,90 Mio. Kunden. 18 Orders zu 9,95 Euro sind rund 180 Euro im Jahr, 20 Euro Kosten je Girokonto sind eine Annahme. Nimmt jeder fünfte das Angebot an, sind 12 von 100 Kontokunden 2,4 von 100 in der ganzen Gruppe. Dafür braucht es rund 6.800 Kunden je Gruppe. Die 200 Euro je Umzug können zu hoch sein, weil die Bank im Standarddepot die laufenden Kosten der ETFs erstattet. Im Blick behalten: Beschwerden, Kunden, die bei UpTrade ihre Aktien abgeben mussten, Gespräche, die zur Anlageberatung werden, Ausfälle beim Dispo.");
}

(async () => {
  for (const f of FOLGE) (f === "1" ? folie1 : folie2)();
  await pres.writeFile({ fileName: ZIEL });
  await applyTheme(ZIEL, THEME);
  console.log(path.basename(ZIEL), fs.statSync(ZIEL).size);
})();
